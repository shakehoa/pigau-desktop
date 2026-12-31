const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pigauNative', {
  isElectron: true,
  platform: process.platform,
  openApp: (appKey) => ipcRenderer.invoke('pigau:openApp', appKey),
  listAllowedApps: () => ipcRenderer.invoke('pigau:listAllowedApps'),
});
