const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pigau', {
  platform: process.platform,
  runCommand: (text) => ipcRenderer.invoke('pigau:runCommand', text),
  openExternal: (url) => ipcRenderer.invoke('pigau:openExternal', url),
  checkPermissions: () => ipcRenderer.invoke('pigau:checkPermissions'),
  requestAccessibility: () => ipcRenderer.invoke('pigau:requestAccessibility'),
  openScreenSettings: () => ipcRenderer.invoke('pigau:openScreenSettings'),
  captureScreen: () => ipcRenderer.invoke('pigau:captureScreen'),
  onKill: (cb) => ipcRenderer.on('pigau:kill', () => cb && cb()),
});
