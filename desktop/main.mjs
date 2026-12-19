import { app, BrowserWindow, session, dialog, ipcMain, shell, Menu } from 'electron'
import { join } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { localLicensing, atomicWrite } from './licensing.mjs'
import { headers, serveAsset } from '../server/web.mjs'

const smoke = process.argv.includes('--rqc-smoke')
const root = app.getAppPath()
const data = join(app.getPath('userData'), 'quality')
const key = join(root, 'desktop', 'issuer.pub')
const prefsFile = join(data, 'preferences.json')
const secret = randomBytes(32).toString('hex')
let win,
  server,
  desktopAdministrator,
  origin,
  selected,
  activated = false
const prefs = {}
const allowed = { lang: ['bn', 'hi', 'en'], theme: ['system', 'light', 'dark'], site: ['dhaka', 'la'] }
function remember(name, value) {
  if (Object.hasOwn(allowed, name) && allowed[name].includes(value)) prefs[name] = value
}
function trusted(e) {
  return (
    win &&
    !win.isDestroyed() &&
    e.sender === win.webContents &&
    e.senderFrame === win.webContents.mainFrame &&
    e.senderFrame.url.startsWith(origin + '/')
  )
}
function register(store, state) {
  async function mayActivate(event) {
    if (!trusted(event)) return false
    if (state.locked || state.info.until <= Date.now()) return true
    const [cookie] = await win.webContents.session.cookies.get({ url: origin, name: 'ritanya' })
    return desktopAdministrator(cookie?.value)
  }
  ipcMain.on('rqc:boot', (e) => {
    e.returnValue = trusted(e) ? { locked: state.locked, reason: state.reason, prefs } : null
  })
  ipcMain.on('rqc:pref', (e, name, value) => {
    if (!trusted(e)) return
    remember(name, value)
    atomicWrite(prefsFile, JSON.stringify(prefs))
  })
  ipcMain.handle('rqc:select', async (e) => {
    if (!(await mayActivate(e))) throw Error('Administrator required')
    selected = undefined
    const { filePaths, canceled } = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'Ritanya QC', extensions: ['lic'] }],
    })
    if (canceled) return null
    try {
      selected = store.read(filePaths[0])
      return selected.info
    } catch {
      return { invalid: true }
    }
  })
  ipcMain.handle('rqc:activate', async (e, credentials) => {
    if (!(await mayActivate(e)) || !selected || activated) return false
    try {
      const result = store.activate(selected.token, credentials)
      selected = undefined
      activated = !result.locked
      return activated
    } catch {
      return false
    }
  })
  ipcMain.on('rqc:restart', (e) => {
    if (!trusted(e) || !activated) return
    app.relaunch()
    app.quit()
  })
}
async function start() {
  const store = localLicensing(data, readFileSync(key))
  const state = store.current()
  if (existsSync(prefsFile)) {
    try {
      for (const [name, value] of Object.entries(JSON.parse(readFileSync(prefsFile, 'utf8'))))
        remember(name, value)
    } catch {}
  }
  register(store, state)
  if (state.locked) {
    // Serve only static activation assets. Neither SQLite nor the inspection API is opened.
    server = createServer((req, res) => {
      headers(res)
      if (
        req.method !== 'GET' ||
        req.headers.host !== '127.0.0.1:' + req.socket.localPort ||
        req.headers['x-ritanya-desktop'] !== secret
      ) {
        res.writeHead(403)
        return res.end()
      }
      return serveAsset(req.url.split('?')[0], res)
    })
    server.listen(0, '127.0.0.1')
  } else {
    Object.assign(process.env, {
      PORT: '0',
      RQC_MODE: 'enterprise',
      RQC_CONTAINER: '0',
      RQC_DATA: data,
      RQC_LICENSE: state.entitlement,
      RQC_PUBLIC_KEY: key,
      RQC_USERS: state.users,
      RQC_DESKTOP_SECRET: secret,
    })
    delete process.env.RQC_CONTAINER_PORT
    delete process.env.RQC_EXTERNAL_HOST
    ;({ server, desktopAdministrator } = await import('../server/main.mjs'))
  }
  if (!server.listening) await once(server, 'listening')
  origin = 'http://127.0.0.1:' + server.address().port
  const ses = session.fromPartition('ritanya-desktop')
  ses.setPermissionRequestHandler((contents, permission, cb, details) => {
    cb(
      contents === win?.webContents &&
        contents.getURL().startsWith(origin + '/') &&
        permission === 'media' &&
        details.mediaTypes?.length === 1 &&
        details.mediaTypes[0] === 'video',
    )
  })
  ses.setPermissionCheckHandler(
    (wc, permission, asking, details) =>
      wc === win?.webContents && asking === origin && permission === 'media' && details.mediaType === 'video',
  )
  ses.webRequest.onBeforeSendHeaders((details, cb) => {
    if (!details.url.startsWith(origin + '/')) return cb({ cancel: true })
    cb({ requestHeaders: { ...details.requestHeaders, 'X-Ritanya-Desktop': secret } })
  })
  win = new BrowserWindow({
    width: 1400,
    height: 940,
    minWidth: 740,
    minHeight: 560,
    show: false,
    backgroundColor: '#101f2f',
    title: 'Ritanya QC',
    icon: join(root, 'desktop', 'icon.png'),
    webPreferences: {
      session: ses,
      preload: join(root, 'desktop', 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: !app.isPackaged,
      webviewTag: false,
    },
  })
  const contents = win.webContents
  contents.on('will-navigate', (event, url) => {
    if (!url.startsWith(origin + '/')) event.preventDefault()
  })
  contents.on('will-redirect', (event) => event.preventDefault())
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url).catch(() => {})
    return { action: 'deny' }
  })
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  if (!smoke && (app.isPackaged || !process.argv.includes('--test-hidden')))
    win.once('ready-to-show', () => win.show())
  await win.loadURL(origin + '/')
  if (smoke) {
    const ok = await contents.executeJavaScript(`new Promise(resolve=>{
      let remaining=100
      const check=()=>{
        if(document.querySelector('${state.locked ? '.activation' : '.desktop-login'}')) resolve(true)
        else if(--remaining<=0)resolve(false)
        else setTimeout(check,75)
      };check()
    })`)
    console.log('Desktop smoke', state.locked ? 'activation' : 'licensed sign-in', ok ? 'ready' : 'failed')
    app.exit(ok && state.locked === !process.argv.includes('--expect-login') ? 0 : 1)
  }
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    }
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => {
    server?.close()
    server?.closeAllConnections()
  })
  app
    .whenReady()
    .then(start)
    .catch((err) => {
      if (smoke || !app.isPackaged) console.error(err)
      if (!smoke)
        dialog.showErrorBox(
          'Ritanya QC',
          'Startup failed. Check your local storage, account configuration and installation files.',
        )
      app.exit(1)
    })
}
