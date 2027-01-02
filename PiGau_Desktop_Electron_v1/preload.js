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
  // v18 Workspace Context + Excel/PowerPoint + macOS speech fallback
  pickFolder: () => ipcRenderer.invoke('pigau:pickFolder'),
  readFolder: (folderPath) => ipcRenderer.invoke('pigau:readFolder', folderPath),
  createExcelReport: (payload) => ipcRenderer.invoke('pigau:createExcelReport', payload),
  createPptxReport: (payload) => ipcRenderer.invoke('pigau:createPptxReport', payload),
  sayMac: (text) => ipcRenderer.invoke('pigau:sayMac', text),
});

// Added in v10
