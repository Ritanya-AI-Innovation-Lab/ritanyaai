import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
const port = Number(process.env.PORT || 4183)
const url = 'http://127.0.0.1:' + port + '/'
async function available() {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(2000) })
    return r.ok && (await r.text()).includes('Ritanya QC')
  } catch {
    return false
  }
}
if (!(await available())) {
  if (!existsSync('node_modules/mongodb/package.json') || !existsSync('dist/index.html')) {
    const run = (command) => {
      if (spawnSync(command, { shell: true, stdio: 'inherit' }).status !== 0) process.exit(1)
    }
    run('npm ci')
    run('npm run build')
  }
  process.env.PORT = String(port)
  await import('../server/main.mjs')
  await delay(650)
}
console.log('Ritanya QC · ' + url)
if (process.platform === 'win32')
  spawn('explorer.exe', [url], { windowsHide: true, stdio: 'ignore', detached: true }).unref()
