const { app, BrowserWindow, ipcMain, dialog, globalShortcut, systemPreferences, shell, desktopCapturer, session } = require('electron');
const { execFile, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let win = null;

const AI_PROVIDERS = [
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com', domain: 'chatgpt.com', authDomains: ['chatgpt.com', 'openai.com'] },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com', domain: 'google.com', authDomains: ['google.com'] },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai', domain: 'claude.ai', authDomains: ['claude.ai', 'anthropic.com'] },
  { id: 'copilot', name: 'Copilot', url: 'https://copilot.microsoft.com', domain: 'microsoft.com', authDomains: ['copilot.microsoft.com', 'microsoft.com', 'live.com'] },
  { id: 'perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai', domain: 'perplexity.ai', authDomains: ['perplexity.ai'] },
  { id: 'grok', name: 'Grok', url: 'https://grok.com', domain: 'grok.com', authDomains: ['grok.com', 'x.com'] },
  { id: 'deepseek', name: 'DeepSeek', url: 'https://chat.deepseek.com', domain: 'deepseek.com', authDomains: ['deepseek.com'] },
];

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

function cleanChromeUA() {
  const base = app.userAgentFallback || '';
  return base
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*PiGau Desktop\/[^\s]+/gi, '')
    .replace(/\s*pigau-desktop\/[^\s]+/gi, '')
    .trim();
}

function setupAiPartitions() {
  const ua = cleanChromeUA();
  for (const p of AI_PROVIDERS) {
    const ses = session.fromPartition(`persist:pigau_${p.id}`);
    if (ua) ses.setUserAgent(ua);
  }
}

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
    width: 1200,
    height: 780,
    minWidth: 900,
    minHeight: 620,
    title: 'PiGau Desktop',
    backgroundColor: '#F4F9F8',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => { win = null; });
}

// Clean UA & allow OAuth popups (Google/Apple/Microsoft email login) inside embedded webviews
app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() === 'webview') {
    const ua = cleanChromeUA();
    if (ua) contents.setUserAgent(ua);
    contents.setWindowOpenHandler(({ url }) => {
      // Allow login popups (OAuth / email verification) within Electron session
      if (/^https?:\/\//i.test(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
            webPreferences: {
              nodeIntegration: false,
              contextIsolation: true,
            },
          },
        };
      }
      return { action: 'deny' };
    });
  }
});

app.whenReady().then(() => {
  app.userAgentFallback = cleanChromeUA();
  setupAiPartitions();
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

ipcMain.handle('pigau:checkAiSessions', async () => {
  const results = {};
  for (const p of AI_PROVIDERS) {
    try {
      const ses = session.fromPartition(`persist:pigau_${p.id}`);
      const cookies = await ses.cookies.get({});
      const authLike = cookies.filter((c) => {
        const d = (c.domain || '').toLowerCase();
        const name = (c.name || '').toLowerCase();
        const inDomain = p.authDomains.some((ad) => d.endsWith(ad));
        if (!inDomain) return false;
        return /session|token|auth|sid|login|__secure-next-auth|sessionkey|sapisid|__session|ds_token/i.test(name);
      });
      results[p.id] = {
        cookieCount: cookies.length,
        hasSession: authLike.length > 0,
      };
    } catch (_) {
      results[p.id] = { cookieCount: 0, hasSession: false };
    }
  }
  return results;
});

ipcMain.handle('pigau:clearAiSession', async (_e, id) => {
  const p = AI_PROVIDERS.find((x) => x.id === id);
  if (!p) return { ok: false, message: 'Không tìm thấy nhà cung cấp.' };
  try {
    const ses = session.fromPartition(`persist:pigau_${p.id}`);
    await ses.clearStorageData();
    await ses.clearCache();
    return { ok: true, message: `Đã xóa phiên đăng nhập cục bộ của ${p.name}.` };
  } catch (e) {
    return { ok: false, message: e.message };
  }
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
    const body = text.replace(/"/g, '\\"');
    const r = await osascript(`tell application "Mail" to make new outgoing message with properties {subject:"${subj}", content:"${body}", visible:true}
tell application "Mail" to activate`);
    return r.ok ? { ok: true, message: 'Đã mở bản nháp thật trong Apple Mail.' } : { ok: false, message: r.error };
  }

  if (/kịch bản|kich ban|ghi chú|ghi chu|create note/i.test(text)) {
    if (!isMac) return { ok: false, message: 'Tạo ghi chú Apple Notes hiện hỗ trợ trên macOS.' };
    if (!(await confirm('Tạo ghi chú kịch bản thật trong Apple Notes?'))) return { ok: false, message: 'Đã hủy.' };
    const safe = text.replace(/"/g, '\\"');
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
