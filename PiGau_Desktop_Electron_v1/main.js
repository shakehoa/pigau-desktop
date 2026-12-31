const { app, BrowserWindow, ipcMain, dialog, globalShortcut, systemPreferences } = require('electron');
const { execFile, spawn } = require('child_process');
const path = require('path');

let mainWindow = null;

// Strict safe allowlist (Zero arbitrary command execution)
const MAC_APPS = {
  excel: 'Microsoft Excel',
  word: 'Microsoft Word',
  powerpoint: 'Microsoft PowerPoint',
  capcut: 'CapCut',
  safari: 'Safari',
  chrome: 'Google Chrome',
  notes: 'Notes',
  calculator: 'Calculator',
  finder: 'Finder',
};

const WIN_APPS = {
  excel: 'EXCEL.EXE',
  word: 'WINWORD.EXE',
  powerpoint: 'POWERPNT.EXE',
  capcut: 'CapCut.exe',
  notepad: 'notepad.exe',
  notes: 'notepad.exe',
  calculator: 'calc.exe',
  explorer: 'explorer.exe',
  finder: 'explorer.exe',
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'PiGau Universal AI Hub',
    backgroundColor: '#F4F9F8',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(async () => {
  if (process.platform === 'darwin' && systemPreferences.askForMediaAccess) {
    try { await systemPreferences.askForMediaAccess('microphone'); } catch (_) {}
  }

  createWindow();

  // Global hotkey to summon PiGau instantly from anywhere
  globalShortcut.register('CommandOrControl+Shift+G', () => {
    if (!mainWindow) createWindow();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Safe native app launcher IPC with explicit user confirmation
ipcMain.handle('pigau:openApp', async (_event, rawKey) => {
  const key = String(rawKey || '').trim().toLowerCase();
  const isMac = process.platform === 'darwin';
  const isWin = process.platform === 'win32';
  const target = isMac ? MAC_APPS[key] : (isWin ? WIN_APPS[key] : null);

  if (!target) {
    return { ok: false, message: `Ứng dụng "${key}" không nằm trong danh sách an toàn (allowlist).` };
  }

  const res = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    buttons: ['Cho phép mở', 'Hủy'],
    defaultId: 0,
    cancelId: 1,
    title: 'PiGau Security Check',
    message: `Cho phép PiGau mở ứng dụng "${target}"?`,
  });

  if (res.response !== 0) {
    return { ok: false, message: `Bạn đã từ chối mở ${target}.` };
  }

  return new Promise((resolve) => {
    if (isMac) {
      execFile('open', ['-a', target], (err) => {
        if (err) resolve({ ok: false, message: `Không tìm thấy hoặc chưa cài ${target} trên máy Mac.` });
        else resolve({ ok: true, message: `Đã mở ${target}!` });
      });
    } else if (isWin) {
      try {
        const child = spawn('cmd.exe', ['/c', 'start', '', target], { detached: true, stdio: 'ignore' });
        child.unref();
        resolve({ ok: true, message: `Đã gửi lệnh mở ${target}!` });
      } catch (e) {
        resolve({ ok: false, message: `Không mở được ${target}: ${e.message}` });
      }
    } else {
      resolve({ ok: false, message: 'Hệ điều hành chưa hỗ trợ mở tự động.' });
    }
  });
});

ipcMain.handle('pigau:listAllowedApps', () => {
  return process.platform === 'darwin' ? Object.keys(MAC_APPS) : Object.keys(WIN_APPS);
});
