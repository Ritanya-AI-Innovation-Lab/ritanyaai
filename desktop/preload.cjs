const { contextBridge, ipcRenderer } = require('electron')
const state = ipcRenderer.sendSync('rqc:boot')
contextBridge.exposeInMainWorld('ritanyaDesktop', {
  locked: state.locked,
  reason: state.reason,
  prefs: state.prefs,
  savePreference: (name, value) => ipcRenderer.send('rqc:pref', name, value),
  selectLicense: () => ipcRenderer.invoke('rqc:select'),
  activate: (credentials) => ipcRenderer.invoke('rqc:activate', credentials),
  restart: () => ipcRenderer.send('rqc:restart'),
})
