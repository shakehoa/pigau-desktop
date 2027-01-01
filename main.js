const { app, BrowserWindow, ipcMain, dialog, globalShortcut, systemPreferences, shell, desktopCapturer } = require('electron');
const { execFile, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let win = null;

const MAC_APPS = {
  excel: 'Microsoft Excel', word: 'Microsoft Word', powerpoint: 'Microsoft PowerPoint',
  capcut: 'CapCut', safari: 'Safari', chrome: 'Google Chrome', notes: 'Notes',
  calculator: 'Calculator', finder: 'Finder', zalo: 'Zalo', telegram: 'Telegram',
  zoom: 'zoom.us', slack: 'Slack', discord: 'Discord', notion: 'Notion',
  spotify: 'Spotify', mail: 'Mail', calendar: 'Calendar', photos: 'Photos',
  preview: 'Preview', textedit: 'TextEdit', vscode: 'Visual Studio Code',
  blender: 'Blender', sketchup: 'SketchUp', settings: 'System Settings',
};

const WIN_APPS = {
  excel: 'EXCEL.EXE', word: 'WINWORD.EXE', powerpoint: 'POWERPNT.EXE',
  capcut: 'CapCut.exe', notes: 'notepad.exe', calculator: 'calc.exe',
  finder: 'explorer.exe', chrome: 'chrome.exe', zalo: 'Zalo.exe',
  telegram: 'Telegram.exe', zoom: 'Zoom.exe', blender: 'blender.exe',
};

const APP_PATTERNS = [
  [/\b(excel|exel|excell)\b/i, 'excel'],
  [/\b(word|winword)\b/i, 'word'],
  [/\b(power\s*point|ppt|pptx)\b/i, 'powerpoint'],
  [/\b(cap\s*cut|capcut)\b/i, 'capcut'],
  [/\b(blender)\b/i, 'blender'],
  [/\b(sketch\s*up|sketchup)\b/i, 'sketchup'],
  [/\b(safari)\b/i, 'safari'],
  [/\b(chrome|chorme)\b/i, 'chrome'],
  [/\b(zalo)\b/i, 'zalo'],
  [/\b(telegram|tele)\b/i, 'telegram'],
  [/\b(zoom)\b/i, 'zoom'],
  [/\b(slack)\b/i, 'slack'],
  [/\b(discord)\b/i, 'discord'],
  [/\b(notion)\b/i, 'notion'],
  [/\b(spotify)\b/i, 'spotify'],
  [/\b(mail|email)\b/i, 'mail'],
  [/\b(calendar|lịch)\b/i, 'calendar'],
  [/\b(photos?|ảnh)\b/i, 'photos'],
  [/\b(preview)\b/i, 'preview'],
  [/\b(textedit)\b/i, 'textedit'],
  [/\b(vs\s*code|vscode)\b/i, 'vscode'],
  [/\b(notes?|ghi chú|notepad)\b/i, 'notes'],
  [/\b(calculator|calc|máy tính)\b/i, 'calculator'],
  [/\b(finder|explorer|tệp|thư mục)\b/i, 'finder'],
  [/\b(settings?|cài đặt)\b/i, 'settings'],
];

function ensureDirs() {
  const base = path.join(os.homedir(), 'Documents', 'PiGau');
  for (const s of ['Anh', 'Video', 'Du_an', path.join('Cho_dang', 'TikTok'), 'Scripts']) {
    try { fs.mkdirSync(path.join(base, s), { recursive: true }); } catch (_) {}
  }
  return base;
}

function osascript(script) {
  return new Promise((resolve) => {
    execFile('osascript', ['-e', script], { timeout: 15000 }, (err, stdout, stderr) => {
      if (err) resolve({ ok: false, error: (stderr || err.message || 'Lỗi AppleScript').trim() });
      else resolve({ ok: true, out: (stdout || '').trim() });
    });
  });
}

function openNativeApp(key) {
  const isMac = process.platform === 'darwin';
  const target = isMac ? MAC_APPS[key] : WIN_APPS[key];
  if (!target) return Promise.resolve({ ok: false, message: `Chưa hỗ trợ mở "${key}".` });
  return new Promise((resolve) => {
    if (isMac) {
      execFile('open', ['-a', target], (err) => {
        resolve(err
          ? { ok: false, message: `Chưa cài hoặc không tìm thấy ${target} trên máy Mac.` }
          : { ok: true, message: `Đã mở ${target}.` });
      });
    } else {
      try {
        const c = spawn('cmd.exe', ['/c', 'start', '', target], { detached: true, stdio: 'ignore' });
        c.unref();
        resolve({ ok: true, message: `Đã gọi mở ${target}.` });
      } catch (e) {
        resolve({ ok: false, message: e.message });
      }
    }
  });
}

async function confirm(message) {
  const res = await dialog.showMessageBox(win, {
    type: 'question',
    buttons: ['Thực thi ngay', 'Hủy'],
    defaultId: 0,
    cancelId: 1,
    title: 'PiGau Desktop',
    message,
  });
  return res.response === 0;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1080,
    height: 740,
    minWidth: 860,
    minHeight: 600,
    title: 'PiGau Desktop',
    backgroundColor: '#F4F9F8',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => { win = null; });
}

app.whenReady().then(() => {
  ensureDirs();
  createWindow();
  globalShortcut.register('CommandOrControl+Shift+G', () => {
    if (!win) createWindow();
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  globalShortcut.register('CommandOrControl+Shift+X', () => {
    if (win) win.webContents.send('pigau:kill');
  });
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('pigau:openExternal', async (_e, url) => {
  if (/^https?:\/\//i.test(String(url || ''))) await shell.openExternal(String(url));
  return { ok: true };
});

ipcMain.handle('pigau:checkPermissions', () => {
  const isMac = process.platform === 'darwin';
  let accessibility = !isMac;
  let screen = isMac ? 'unknown' : 'granted';
  if (isMac) {
    try { accessibility = systemPreferences.isTrustedAccessibilityClient(false); } catch (_) {}
    try { screen = systemPreferences.getMediaAccessStatus('screen'); } catch (_) {}
  }
  return { platform: process.platform, hostname: os.hostname(), accessibility, screen, screenGranted: screen === 'granted', baseDir: ensureDirs() };
});

ipcMain.handle('pigau:requestAccessibility', async () => {
  if (process.platform === 'darwin') {
    systemPreferences.isTrustedAccessibilityClient(true);
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
  }
  return { ok: true };
});

ipcMain.handle('pigau:openScreenSettings', async () => {
  if (process.platform === 'darwin') {
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
  }
  return { ok: true };
});

ipcMain.handle('pigau:captureScreen', async () => {
  try {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1280, height: 720 } });
    if (!sources.length || sources[0].thumbnail.isEmpty()) {
      return { ok: false, message: 'Hãy bật quyền Ghi màn hình (Screen Recording) cho PiGau Desktop rồi mở lại app.' };
    }
    return { ok: true, dataUrl: sources[0].thumbnail.toDataURL(), size: sources[0].thumbnail.getSize() };
  } catch (e) {
    return { ok: false, message: e.message };
  }
});

ipcMain.handle('pigau:runCommand', async (_e, rawText) => {
  const text = String(rawText || '').trim();
  if (!text) return { ok: false, message: 'Hãy nhập lệnh trước.' };
  const baseDir = ensureDirs();
  const isMac = process.platform === 'darwin';

  if (/vẽ nhà|ve nha|khối nhà|nhà 3d|house|blender script/i.test(text)) {
    if (!(await confirm('Tạo file Python dựng khối nhà 3D và mở trong Blender?'))) return { ok: false, message: 'Đã hủy.' };
    const pyPath = path.join(baseDir, 'Scripts', 'pigau_house_3d.py');
    const code = `import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.15))
slab = bpy.context.active_object; slab.scale = (8, 12, 0.3); slab.name = "San_Nha"
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 2.0))
body = bpy.context.active_object; body.scale = (7.4, 11.4, 3.4); body.name = "Tang_1"
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=6.5, depth=2.6, location=(0, 0, 5.0))
roof = bpy.context.active_object; roof.rotation_euler[2] = 0.785398; roof.scale = (1.0, 1.45, 1.0); roof.name = "Mai_Nha"
print("PiGau: Da dung khoi nha 3D thanh cong!")
`;
    fs.writeFileSync(pyPath, code, 'utf-8');
    if (isMac) execFile('open', ['-a', 'Blender', '--args', '--python', pyPath], (err) => { if (err) shell.showItemInFolder(pyPath); });
    else shell.showItemInFolder(pyPath);
    return { ok: true, message: `Đã tạo ${pyPath} và gọi mở Blender dựng khối nhà 3D.` };
  }

  if (/gửi email|gui email|soạn mail|soan mail|viết mail|draft email/i.test(text)) {
    if (!isMac) return { ok: false, message: 'Tạo nháp Apple Mail hiện hỗ trợ trên macOS.' };
    if (!(await confirm('Mở sẵn bản nháp Email thật trong Apple Mail (chưa tự gửi)?'))) return { ok: false, message: 'Đã hủy.' };
    const subj = 'Bản nháp từ PiGau Desktop';
    const body = text.replace(/"/g, '\"');
    const r = await osascript(`tell application "Mail" to make new outgoing message with properties {subject:"${subj}", content:"${body}", visible:true}
tell application "Mail" to activate`);
    return r.ok ? { ok: true, message: 'Đã mở bản nháp thật trong Apple Mail.' } : { ok: false, message: r.error };
  }

  if (/kịch bản|kich ban|ghi chú|ghi chu|create note/i.test(text)) {
    if (!isMac) return { ok: false, message: 'Tạo ghi chú Apple Notes hiện hỗ trợ trên macOS.' };
    if (!(await confirm('Tạo ghi chú kịch bản thật trong Apple Notes?'))) return { ok: false, message: 'Đã hủy.' };
    const safe = text.replace(/"/g, '\"');
    const r = await osascript(`tell application "Notes" to make new note at folder "Notes" with properties {name:"Kịch bản PiGau", body:"<h1>Kịch bản PiGau</h1><p>${safe}</p><p>1. Mở đầu (3s): Thu hút vấn đề<br>2. Thân bài (20s): Nội dung chính<br>3. Kết (5s): Kêu gọi hành động</p>"}`);
    if (r.ok) execFile('open', ['-a', 'Notes']);
    return r.ok ? { ok: true, message: 'Đã tạo ghi chú thật trong Apple Notes.' } : { ok: false, message: r.error };
  }

  if (/tiktok|thư mục video|thu muc video|cho dang/i.test(text)) {
    const dir = path.join(baseDir, 'Cho_dang', 'TikTok');
    await shell.openPath(dir);
    return { ok: true, message: `Đã mở thư mục ${dir}.` };
  }

  if (/tạo tài liệu|tao tai lieu|tạo file word|create doc/i.test(text)) {
    const docPath = path.join(baseDir, 'Du_an', `PiGau_Doc_${Date.now()}.txt`);
    fs.writeFileSync(docPath, `PiGau Desktop — Tài liệu tạo tự động\n\nYêu cầu: ${text}\n`, 'utf-8');
    await shell.openPath(docPath);
    return { ok: true, message: `Đã tạo và mở file ${docPath}.` };
  }

  for (const [rx, key] of APP_PATTERNS) {
    if (rx.test(text)) {
      const name = (isMac ? MAC_APPS[key] : WIN_APPS[key]) || key;
      if (!(await confirm(`Mở ứng dụng "${name}"?`))) return { ok: false, message: 'Đã hủy.' };
      return openNativeApp(key);
    }
  }

  return { ok: false, message: `Chưa có công thức tự động cho lệnh "${text}". Thử: "mở Excel", "mở Blender", "vẽ nhà 3D", "viết kịch bản video", "gửi email", "thư mục TikTok".` };
});
