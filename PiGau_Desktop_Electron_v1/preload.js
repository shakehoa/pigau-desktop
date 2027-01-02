const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pigauNative', {
  isElectron: true,
  platform: process.platform,
  openApp: (appKey) => ipcRenderer.invoke('pigau:openApp', appKey),
  openExternal: (url) => ipcRenderer.invoke('pigau:openExternal', url),
  listAllowedApps: () => ipcRenderer.invoke('pigau:listAllowedApps'),
  // v8 Desktop Agent (Computer Use + macOS Automation)
  checkPermissions: () => ipcRenderer.invoke('pigau:checkPermissions'),
  requestAccessibility: () => ipcRenderer.invoke('pigau:requestAccessibility'),
  openScreenSettings: () => ipcRenderer.invoke('pigau:openScreenSettings'),
  captureScreen: () => ipcRenderer.invoke('pigau:captureScreen'),
  runAutomation: (recipe, payload) => ipcRenderer.invoke('pigau:runAutomation', recipe, payload),
  onKillSwitch: (cb) => ipcRenderer.on('pigau:killSwitch', () => cb && cb()),
});

// Added in v10
