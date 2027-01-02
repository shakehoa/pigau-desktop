const { app, BrowserWindow, ipcMain, dialog, globalShortcut, systemPreferences, shell, desktopCapturer } = require('electron');
const { execFile, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let mainWindow = null;
let agentHalted = false;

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
  zalo: 'Zalo',
  telegram: 'Telegram',
  zoom: 'zoom.us',
  slack: 'Slack',
  discord: 'Discord',
  notion: 'Notion',
  spotify: 'Spotify',
  music: 'Music',
  photos: 'Photos',
  mail: 'Mail',
  calendar: 'Calendar',
  preview: 'Preview',
  textedit: 'TextEdit',
  vscode: 'Visual Studio Code',
  blender: 'Blender',
  sketchup: 'SketchUp',
  settings: 'System Settings',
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
  chrome: 'chrome.exe',
  zalo: 'Zalo.exe',
  telegram: 'Telegram.exe',
  zoom: 'Zoom.exe',
  spotify: 'Spotify.exe',
  blender: 'blender.exe',
};

function ensurePiGauFolders() {
  const base = path.join(os.homedir(), 'Documents', 'PiGau');
  for (const sub of ['Anh', 'Video', 'Du_an', path.join('Cho_dang', 'TikTok'), 'Scripts']) {
    try { fs.mkdirSync(path.join(base, sub), { recursive: true }); } catch (_) {}
  }
  return base;
}

function launchBlenderWithScript(pyPath) {
  const macBin = '/Applications/Blender.app/Contents/MacOS/Blender';
  if (process.platform === 'darwin' && fs.existsSync(macBin)) {
    const child = spawn(macBin, ['--python', pyPath], { detached: true, stdio: 'ignore' });
    child.unref();
    return true;
  }
  if (process.platform === 'darwin') {
    execFile('open', ['-a', 'Blender', '--args', '--python', pyPath], (err) => {
      if (err) shell.showItemInFolder(pyPath);
    });
    return true;
  }
  shell.showItemInFolder(pyPath);
  return false;
}

function runOsascript(script) {
  return new Promise((resolve) => {
    execFile('osascript', ['-e', script], { timeout: 15000 }, (err, stdout, stderr) => {
      if (err) resolve({ ok: false, message: (stderr || err.message || 'Lỗi AppleScript').trim() });
      else resolve({ ok: true, output: (stdout || '').trim() });
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'PiGau Universal AI Hub — Desktop Agent v8',
    backgroundColor: '#F4F9F8',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (/^https?:\/\//i.test(url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}


// PiGau v10: Real OAuth callback handler (pigau://oauth-callback?oauth=ok&provider=google)
try {
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('pigau', process.execPath, [path.resolve(process.argv[1])]);
  } else {
    app.setAsDefaultProtocolClient('pigau');
  }
} catch (_) {}

function handleDeepLink(rawUrl) {
  if (!rawUrl || !String(rawUrl).startsWith('pigau://')) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('pigau:oauthComplete', String(rawUrl));
  }
}

app.on('open-url', (event, url) => {
  event.preventDefault();
  handleDeepLink(url);
});

const gotSingleLock = app.requestSingleInstanceLock();
if (gotSingleLock) {
  app.on('second-instance', (_event, argv) => {
    const deep = (argv || []).find((a) => String(a).startsWith('pigau://'));
    if (deep) handleDeepLink(deep);
    else if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(async () => {
  ensurePiGauFolders();
  if (process.platform === 'darwin' && systemPreferences.askForMediaAccess) {
    try { await systemPreferences.askForMediaAccess('microphone'); } catch (_) {}
  }
  createWindow();

  globalShortcut.register('CommandOrControl+Shift+G', () => {
    if (!mainWindow) createWindow();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  // Global Kill Switch for Desktop Agent
  globalShortcut.register('CommandOrControl+Shift+X', () => {
    agentHalted = true;
    if (mainWindow) mainWindow.webContents.send('pigau:killSwitch');
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => { globalShortcut.unregisterAll(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('pigau:openExternal', async (_event, url) => {
  if (/^https?:\/\//i.test(String(url || ''))) {
    await shell.openExternal(String(url));
    return { ok: true };
  }
  return { ok: false };
});

// Check real macOS Accessibility & Screen Recording permissions
ipcMain.handle('pigau:checkPermissions', () => {
  const isMac = process.platform === 'darwin';
  let accessibility = false;
  let screen = 'unknown';
  let mic = 'unknown';
  if (isMac) {
    try { accessibility = systemPreferences.isTrustedAccessibilityClient(false); } catch (_) {}
    try { screen = systemPreferences.getMediaAccessStatus('screen'); } catch (_) {}
    try { mic = systemPreferences.getMediaAccessStatus('microphone'); } catch (_) {}
  } else {
    accessibility = true;
    screen = 'granted';
    mic = 'granted';
  }
  return {
    platform: process.platform,
    hostname: os.hostname(),
    accessibility,
    screenGranted: screen === 'granted',
    screenStatus: screen,
    micStatus: mic,
    workspaceDir: ensurePiGauFolders(),
  };
});

ipcMain.handle('pigau:requestAccessibility', async () => {
  if (process.platform !== 'darwin') return { ok: true };
  try {
    const trusted = systemPreferences.isTrustedAccessibilityClient(true);
    if (!trusted) {
      await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
    }
    return { ok: true, trusted };
  } catch (e) {
    return { ok: false, message: e.message };
  }
});

ipcMain.handle('pigau:openScreenSettings', async () => {
  if (process.platform === 'darwin') {
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
  }
  return { ok: true };
});

// Real screen capture for Computer Use loop (requires user to grant Screen Recording on macOS)
ipcMain.handle('pigau:captureScreen', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1280, height: 720 },
    });
    if (!sources || !sources.length) {
      return { ok: false, message: 'Chưa lấy được hình màn hình. Hãy cấp quyền Ghi màn hình (Screen Recording) trong Cài đặt hệ thống.' };
    }
    const img = sources[0].thumbnail;
    if (img.isEmpty()) {
      return { ok: false, message: 'Ảnh màn hình trống — hãy bật quyền Ghi màn hình cho PiGau Hub rồi mở lại app.' };
    }
    return {
      ok: true,
      name: sources[0].name,
      dataUrl: img.toDataURL(),
      size: img.getSize(),
    };
  } catch (e) {
    return { ok: false, message: 'Không chụp được màn hình: ' + e.message };
  }
});

// Safe Allowlist Native App Launcher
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
  if (res.response !== 0) return { ok: false, message: `Bạn đã từ chối mở ${target}.` };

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

// REAL macOS Automation Recipes (Always gated by explicit Approval Dialog!)
ipcMain.handle('pigau:runAutomation', async (_event, recipe, payload = {}) => {
  agentHalted = false;
  const baseDir = ensurePiGauFolders();
  const r = String(recipe || '').trim();
  const isMac = process.platform === 'darwin';

  const titles = {
    notes_create: 'Tạo ghi chú kịch bản thật trong Apple Notes',
    mail_draft: 'Tạo bản nháp email thật trong Apple Mail (không tự gửi)',
    blender_house: 'Tạo script Python dựng khối nhà 3D và mở trong Blender',
    blender_room: 'Tạo script Python dựng phòng/gian triển lãm 3D theo kích thước và mở trong Blender',
    word_create_doc: 'Tạo file tài liệu tiếng Việt và mở thẳng trong Microsoft Word',
    open_tiktok_folder: 'Mở thư mục PiGau/Cho_dang/TikTok',
  };

  if (!titles[r]) {
    return { ok: false, message: `Tác vụ "${r}" chưa nằm trong allowlist an toàn.` };
  }

  const confirm = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    buttons: ['Cho phép thực thi', 'Hủy'],
    defaultId: 0,
    cancelId: 1,
    title: 'PiGau Desktop Agent — Approval Gate',
    message: `Cho phép PiGau thực hiện: ${titles[r]}?`,
  });
  if (confirm.response !== 0 || agentHalted) {
    return { ok: false, message: 'Đã hủy tác vụ theo yêu cầu của bạn.' };
  }

  if (r === 'open_tiktok_folder') {
    const dir = path.join(baseDir, 'Cho_dang', 'TikTok');
    await shell.openPath(dir);
    return { ok: true, message: `Đã mở thư mục ${dir}!` };
  }

  if (r === 'notes_create') {
    const title = String(payload.title || 'Kịch bản video PiGau').replace(/"/g, '\"');
    const body = String(payload.body || 'Mở đầu (3s): Vấn đề cần giải quyết\nThân bài (20s): Demo thực tế\nKết bài (5s): Kêu gọi hành động').replace(/"/g, '\"').replace(/\n/g, '<br>');
    if (!isMac) return { ok: false, message: 'Apple Notes chỉ hỗ trợ trên macOS.' };
    const out = await runOsascript(`tell application "Notes" to make new note at folder "Notes" with properties {name:"${title}", body:"<h1>${title}</h1><p>${body}</p>"}`);
    if (out.ok) {
      execFile('open', ['-a', 'Notes']);
      return { ok: true, message: 'Đã tạo ghi chú kịch bản thật trong Apple Notes!' };
    }
    return { ok: false, message: 'Không tạo được ghi chú: ' + out.message };
  }

  if (r === 'mail_draft') {
    const to = String(payload.to || '').replace(/"/g, '\"');
    const subject = String(payload.subject || 'Bản nháp từ PiGau Hub').replace(/"/g, '\"');
    const content = String(payload.content || 'Xin chào,\nĐây là email nháp do PiGau tạo sẵn để bạn kiểm tra trước khi gửi.').replace(/"/g, '\"').replace(/\n/g, '\r');
    if (!isMac) return { ok: false, message: 'Apple Mail chỉ hỗ trợ trên macOS.' };
    const recipientLine = to ? `make new to recipient at end of to recipients with properties {address:"${to}"}` : '';
    const script = `
      tell application "Mail"
        set newMsg to make new outgoing message with properties {subject:"${subject}", content:"${content}", visible:true}
        tell newMsg
          ${recipientLine}
        end tell
        activate
      end tell`;
    const out = await runOsascript(script);
    return out.ok
      ? { ok: true, message: 'Đã mở sẵn bản nháp Email trong Apple Mail — bạn kiểm tra rồi bấm Gửi!' }
      : { ok: false, message: 'Không tạo được bản nháp Mail: ' + out.message };
  }

  if (r === 'word_create_doc') {
    const rawTitle = String(payload.title || 'Tai_lieu_PiGau').trim();
    const safeName = rawTitle.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 48) || 'Tai_lieu_PiGau';
    const docDir = path.join(baseDir, 'Du_an');
    try { fs.mkdirSync(docDir, { recursive: true }); } catch (_) {}
    const docPath = path.join(docDir, `${safeName}_${Date.now().toString().slice(-4)}.doc`);
    const bodyText = String(payload.content || '').trim();
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const htmlBody = bodyText
      .split(/\n{2,}/)
      .map((para) => `<p style="margin:0 0 10pt 0;line-height:1.45;">${esc(para).replace(/\n/g, '<br>')}</p>`)
      .join('\n');
    const wordHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="vi">
<head>
<meta charset="utf-8">
<title>${esc(rawTitle)}</title>
<style>
  @page { size: A4; margin: 2.2cm; }
  body { font-family: "Times New Roman", Arial, serif; font-size: 12.5pt; color: #111; }
  h1 { font-size: 16pt; margin: 0 0 14pt 0; text-align: center; }
</style>
</head>
<body>
${htmlBody}
</body>
</html>`;
    fs.writeFileSync(docPath, '\uFEFF' + wordHtml, 'utf-8');
    if (isMac) {
      execFile('open', ['-a', 'Microsoft Word', docPath], (err) => {
        if (err) shell.openPath(docPath);
      });
      return { ok: true, filePath: docPath, message: `Đã tạo tài liệu và mở thẳng trong Microsoft Word: ${docPath}` };
    }
    await shell.openPath(docPath);
    return { ok: true, filePath: docPath, message: `Đã tạo tài liệu Word tại ${docPath}!` };
  }

  if (r === 'blender_room') {
    const w = Math.max(1, Number(payload.w) || 8);
    const d = Math.max(1, Number(payload.d) || 4);
    const h = Math.max(1, Number(payload.h) || 3);
    const t = 0.18;
    const pyPath = path.join(baseDir, 'Scripts', `pigau_room_${w}x${d}x${h}.py`);
    const blenderPy = `# PiGau Crash-Proof 3D Exhibition Room (${w}m x ${d}m x ${h}m) for Blender 4.x/4.5
import bpy, math

def make_mat(name, rgba):
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = rgba
    return mat

# Remove default objects safely (zero context-sensitive mode_set calls!)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

mat_floor = make_mat("San_Xam", (0.78, 0.80, 0.82, 1.0))
mat_wall = make_mat("Tuong_Trang", (0.95, 0.94, 0.92, 1.0))
mat_plinth = make_mat("Buc_Trung_Bay", (0.90, 0.88, 0.84, 1.0))

def add_box(name, loc, scale, mat):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    return obj

add_box("San_Trien_Lam", (0, 0, -0.05), (${w}, ${d}, 0.1), mat_floor)
add_box("Tuong_Sau", (0, ${d}/2 - ${t}/2, ${h}/2), (${w}, ${t}, ${h}), mat_wall)
add_box("Tuong_Trai", (-${w}/2 + ${t}/2, 0, ${h}/2), (${t}, ${d}, ${h}), mat_wall)
add_box("Tuong_Phai", (${w}/2 - ${t}/2, 0, ${h}/2), (${t}, ${d}, ${h}), mat_wall)
add_box("Buc_1", (-${w}*0.22, ${d}*0.12, 0.45), (0.9, 0.9, 0.9), mat_plinth)
add_box("Buc_2", (${w}*0.22, ${d}*0.12, 0.45), (0.9, 0.9, 0.9), mat_plinth)

bpy.ops.object.light_add(type='AREA', location=(0, 0, ${h} - 0.2))
light = bpy.context.active_object
light.name = "Den_Trien_Lam"
light.data.energy = 1200
light.data.size = min(${w}, ${d}) * 0.6

bpy.ops.object.camera_add(location=(0, -(${d}*1.35), ${h}*0.62), rotation=(math.radians(78), 0, 0))
cam = bpy.context.active_object
cam.name = "Camera_Chinh"
bpy.context.scene.camera = cam

print("PiGau: Da dung xong phong trien lam ${w}x${d}x${h}m!")
`;
    fs.writeFileSync(pyPath, blenderPy, 'utf-8');
    if (isMac) {
      launchBlenderWithScript(pyPath);
      return { ok: true, message: `Đã tạo script và mở Blender dựng phòng triển lãm ${w}×${d}×${h}m (sàn, 3 vách, 2 bục trưng bày, đèn, camera)!` };
    }
    shell.showItemInFolder(pyPath);
    return { ok: true, message: `Đã tạo script dựng phòng triển lãm ${w}×${d}×${h}m tại ${pyPath}!` };
  }

  if (r === 'blender_house') {
    const pyPath = path.join(baseDir, 'Scripts', 'pigau_house_massing.py');
    const blenderPy = `# PiGau Auto-Generated 3D House Massing Script
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
# Floor slab (8m x 12m)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.15))
slab = bpy.context.active_object
slab.scale = (8, 12, 0.3)
slab.name = "San_Nha"
# Ground floor walls
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 2.0))
body = bpy.context.active_object
body.scale = (7.4, 11.4, 3.4)
body.name = "Khoi_Tang_1"
# Pitched roof block
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=6.5, depth=2.6, location=(0, 0, 5.0))
roof = bpy.context.active_object
roof.rotation_euler[2] = 0.785398
roof.scale = (1.0, 1.45, 1.0)
roof.name = "Mai_Nha"
print("PiGau: Da dung khoi nha 3D co ban thanh cong!")
`;
    fs.writeFileSync(pyPath, blenderPy, 'utf-8');
    if (isMac) {
      launchBlenderWithScript(pyPath);
      return { ok: true, message: `Đã tạo script và mở Blender dựng khối nhà 3D!` };
    }
    shell.showItemInFolder(pyPath);
    return { ok: true, message: `Đã tạo script dựng khối nhà 3D tại ${pyPath}!` };
  }

  return { ok: false, message: 'Không rõ tác vụ.' };
});

ipcMain.handle('pigau:listAllowedApps', () => {
  return process.platform === 'darwin' ? Object.keys(MAC_APPS) : Object.keys(WIN_APPS);
});


// === v18: Native macOS Speech Fallback (never silent!) ===
ipcMain.handle('pigau:sayMac', async (_event, text) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!clean) return { ok: false };
  if (process.platform === 'darwin') {
    try {
      execFile('say', ['-v', 'Linh', clean], (err) => {
        if (err) execFile('say', [clean], () => {});
      });
      return { ok: true };
    } catch (_) {}
  }
  return { ok: false };
});

// === v18: Safe Local Folder Picker & Document Reader (zero cloud upload of raw files!) ===
const TEXT_EXTS = new Set(['.txt', '.md', '.csv', '.tsv', '.json', '.html', '.htm', '.xml', '.doc', '.docx', '.rtf', '.py', '.js', '.ts', '.svg']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.heic']);
const VISION_DOC_EXTS = new Set(['.pdf', '.ai', '.eps', '.psd']);
const SHEET_EXTS = new Set(['.xlsx', '.xls']);

function readFileTextLocal(fullPath, ext) {
  const { execFileSync } = require('child_process');
  try {
    if (ext === '.docx' || ext === '.rtf' || ext === '.doc') {
      if (process.platform === 'darwin') {
        try {
          const out = execFileSync('textutil', ['-convert', 'txt', '-stdout', fullPath], { timeout: 6000, maxBuffer: 4 * 1024 * 1024 });
          return out.toString('utf-8').trim();
        } catch (_) {}
      }
      return fs.readFileSync(fullPath, 'utf-8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }
    if (ext === '.xlsx' || ext === '.xls') {
      // Zero-dep quick XML text pull for .xlsx sharedStrings/cells
      if (ext === '.xlsx' && process.platform !== 'win32') {
        try {
          const out = execFileSync('unzip', ['-p', fullPath, 'xl/sharedStrings.xml'], { timeout: 5000, maxBuffer: 4 * 1024 * 1024 });
          const txt = out.toString('utf-8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          if (txt) return txt;
        } catch (_) {}
      }
      return '';
    }
    const raw = fs.readFileSync(fullPath, 'utf-8');
    if (ext === '.html' || ext === '.htm' || ext === '.xml' || ext === '.svg') {
      return raw.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }
    return raw.trim();
  } catch (_) {
    return '';
  }
}

function makeVisionPayload(fullPath, ext, fileName) {
  const { execFileSync } = require('child_process');
  const tmpDir = os.tmpdir();
  try {
    if (ext === '.pdf') {
      const buf = fs.readFileSync(fullPath);
      if (buf.length <= 4.5 * 1024 * 1024) {
        return { name: fileName, mimeType: 'application/pdf', base64: buf.toString('base64') };
      }
      if (process.platform === 'darwin') {
        // Large PDF -> QuickLook thumbnail preview JPEG
        execFileSync('qlmanage', ['-t', '-s', '1280', '-o', tmpDir, fullPath], { timeout: 8000, stdio: 'ignore' });
        const thumb = path.join(tmpDir, path.basename(fullPath) + '.png');
        if (fs.existsSync(thumb)) {
          const b64 = fs.readFileSync(thumb).toString('base64');
          try { fs.unlinkSync(thumb); } catch (_) {}
          return { name: fileName, mimeType: 'image/png', base64: b64 };
        }
      }
      return null;
    }
    if (IMAGE_EXTS.has(ext)) {
      if (process.platform === 'darwin' && (ext === '.heic' || fs.statSync(fullPath).size > 1.8 * 1024 * 1024)) {
        const outJpg = path.join(tmpDir, 'pg_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6) + '.jpg');
        execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '72', '-Z', '1280', fullPath, '--out', outJpg], { timeout: 8000, stdio: 'ignore' });
        if (fs.existsSync(outJpg)) {
          const b64 = fs.readFileSync(outJpg).toString('base64');
          try { fs.unlinkSync(outJpg); } catch (_) {}
          return { name: fileName, mimeType: 'image/jpeg', base64: b64 };
        }
      }
      const buf = fs.readFileSync(fullPath);
      if (buf.length <= 3.5 * 1024 * 1024) {
        const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : (ext === '.gif' ? 'image/gif' : 'image/jpeg'));
        return { name: fileName, mimeType: mime, base64: buf.toString('base64') };
      }
      return null;
    }
    if (ext === '.ai' || ext === '.eps' || ext === '.psd') {
      if (process.platform === 'darwin') {
        try {
          execFileSync('qlmanage', ['-t', '-s', '1280', '-o', tmpDir, fullPath], { timeout: 8000, stdio: 'ignore' });
          const thumb = path.join(tmpDir, path.basename(fullPath) + '.png');
          if (fs.existsSync(thumb)) {
            const b64 = fs.readFileSync(thumb).toString('base64');
            try { fs.unlinkSync(thumb); } catch (_) {}
            return { name: fileName, mimeType: 'image/png', base64: b64 };
          }
        } catch (_) {}
      }
      // PDF-compatible .ai fallback
      if (ext === '.ai') {
        const buf = fs.readFileSync(fullPath);
        if (buf.slice(0, 4).toString('ascii') === '%PDF' && buf.length <= 4 * 1024 * 1024) {
          return { name: fileName, mimeType: 'application/pdf', base64: buf.toString('base64') };
        }
      }
      return null;
    }
  } catch (_) {}
  return null;
}

function scanFolderLocal(folderPath, depth = 0, acc = null) {
  const state = acc || { files: [], visionItems: [], combinedText: '' };
  if (depth > 2 || state.files.length >= 30) return state;
  let entries = [];
  try { entries = fs.readdirSync(folderPath, { withFileTypes: true }); } catch (_) { return state; }
  for (const ent of entries) {
    if (state.files.length >= 30) break;
    if (ent.name.startsWith('.')) continue;
    const full = path.join(folderPath, ent.name);
    if (ent.isDirectory()) {
      scanFolderLocal(full, depth + 1, state);
      continue;
    }
    if (!ent.isFile()) continue;
    const ext = path.extname(ent.name).toLowerCase();
    let statSize = 0;
    try { statSize = fs.statSync(full).size; } catch (_) {}
    if (statSize > 25 * 1024 * 1024) continue;

    if (TEXT_EXTS.has(ext) || SHEET_EXTS.has(ext)) {
      const txt = readFileTextLocal(full, ext).slice(0, 6000);
      if (txt) {
        state.files.push({ name: ent.name, ext, size: statSize, kind: 'text', preview: txt.slice(0, 180) });
        if (state.combinedText.length < 24000) state.combinedText += `\n--- FILE: ${ent.name} ---\n${txt}\n`;
        continue;
      }
    }
    if ((IMAGE_EXTS.has(ext) || VISION_DOC_EXTS.has(ext)) && state.visionItems.length < 8) {
      const vp = makeVisionPayload(full, ext, ent.name);
      if (vp) {
        state.files.push({ name: ent.name, ext, size: statSize, kind: 'vision', preview: 'Sẽ đọc bằng AI Vision/OCR' });
        state.visionItems.push(vp);
        continue;
      }
    }
    // Always record unsupported files transparently so user knows what was inside
    state.files.push({ name: ent.name, ext, size: statSize, kind: 'meta', preview: 'Chỉ ghi nhận tên/dung lượng' });
  }
  return state;
}

ipcMain.handle('pigau:pickFolder', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Chọn thư mục tài liệu cho PiGau đọc (PDF, JPG, PNG, AI, DOCX, XLSX...)',
    properties: ['openDirectory'],
  });
  if (res.canceled || !res.filePaths || !res.filePaths[0]) return { ok: false, canceled: true };
  const folderPath = res.filePaths[0];
  try {
    const scanned = scanFolderLocal(folderPath);
    return {
      ok: true,
      folderPath,
      folderName: path.basename(folderPath),
      files: scanned.files,
      visionItems: scanned.visionItems,
      combinedText: scanned.combinedText.trim(),
    };
  } catch (e) {
    return { ok: false, message: 'Không đọc được thư mục: ' + e.message };
  }
});

ipcMain.handle('pigau:readFolder', async (_event, folderPath) => {
  try {
    const scanned = scanFolderLocal(String(folderPath || ''));
    return {
      ok: true,
      folderPath,
      folderName: path.basename(folderPath),
      files: scanned.files,
      visionItems: scanned.visionItems,
      combinedText: scanned.combinedText.trim(),
    };
  } catch (e) {
    return { ok: false, message: 'Không đọc được thư mục: ' + e.message };
  }
});

// === v19: Real Zero-Dependency .XLSX Excel Workbook Export (TRUE columns A,B,C,D on Mac & Windows!) ===
function colLetter(n) {
  let s = '';
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

ipcMain.handle('pigau:createExcelReport', async (_event, payload = {}) => {
  const baseDir = ensurePiGauFolders();
  const outDir = path.join(baseDir, 'Du_an');
  try { fs.mkdirSync(outDir, { recursive: true }); } catch (_) {}
  const safeName = String(payload.title || 'Bao_cao_PiGau').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 48) || 'Bao_cao_PiGau';
  const xlsxPath = path.join(outDir, `${safeName}_${Date.now().toString().slice(-4)}.xlsx`);
  const rows = Array.isArray(payload.rows) && payload.rows.length
    ? payload.rows
    : [['Mục', 'Nội dung'], ...String(payload.content || '').split(/\n+/).filter(Boolean).map((ln, i) => [String(i + 1), ln])];

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pigau-xlsx-'));
  try {
    const mk = (p) => fs.mkdirSync(path.join(tmpDir, p), { recursive: true });
    mk('_rels'); mk('xl'); mk('xl/_rels'); mk('xl/worksheets');

    fs.writeFileSync(path.join(tmpDir, '[Content_Types].xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`);

    fs.writeFileSync(path.join(tmpDir, '_rels/.rels'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`);

    fs.writeFileSync(path.join(tmpDir, 'xl/workbook.xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Bao_cao" sheetId="1" r:id="rId1"/></sheets>
</workbook>`);

    fs.writeFileSync(path.join(tmpDir, 'xl/_rels/workbook.xml.rels'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`);

    const sheetRows = rows.map((r, rIdx) => {
      const cells = (Array.isArray(r) ? r : [r]).map((val, cIdx) => {
        const ref = `${colLetter(cIdx)}${rIdx + 1}`;
        return `<c r="${ref}" t="inlineStr"><is><t>${xmlEsc(val)}</t></is></c>`;
      }).join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    }).join('');

    fs.writeFileSync(path.join(tmpDir, 'xl/worksheets/sheet1.xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRows}</sheetData>
</worksheet>`);

    const { execFileSync } = require('child_process');
    if (process.platform === 'win32') {
      execFileSync('powershell.exe', ['-NoProfile', '-Command', `Compress-Archive -Path '${tmpDir}\\*' -DestinationPath '${xlsxPath}' -Force`], { timeout: 10000 });
    } else {
      execFileSync('zip', ['-rq', xlsxPath, '.'], { cwd: tmpDir, timeout: 10000 });
    }
    if (process.platform === 'darwin') {
      execFile('open', ['-a', 'Microsoft Excel', xlsxPath], (err) => {
        if (err) shell.openPath(xlsxPath);
      });
    } else {
      await shell.openPath(xlsxPath);
    }
    return { ok: true, filePath: xlsxPath, message: `Đã xuất file Excel chuẩn (.xlsx) và mở trực tiếp: ${xlsxPath}` };
  } catch (e) {
    return { ok: false, message: 'Lỗi tạo Excel: ' + e.message };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }
});

// === v18: Real Zero-Dependency PowerPoint Export (.pptx OOXML zipped via system zip!) ===
function xmlEsc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function makeSlideXml(title, bullets) {
  const bXml = (bullets || []).slice(0, 6).map(b =>
    `<a:p><a:pPr lvl="0"/><a:r><a:rPr lang="vi-VN" sz="1800" dirty="0"><a:solidFill><a:srgbClr val="1E293B"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>• ${xmlEsc(b)}</a:t></a:r></a:p>`
  ).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="F4F9F8"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="609600" y="457200"/><a:ext cx="7924800" cy="914400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="vi-VN" sz="2800" b="1" dirty="0"><a:solidFill><a:srgbClr val="155963"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>${xmlEsc(title)}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Body"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="609600" y="1524000"/><a:ext cx="7924800" cy="4572000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${bXml || '<a:p><a:r><a:t></a:t></a:r></a:p>'}</p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

ipcMain.handle('pigau:createPptxReport', async (_event, payload = {}) => {
  const baseDir = ensurePiGauFolders();
  const outDir = path.join(baseDir, 'Du_an');
  try { fs.mkdirSync(outDir, { recursive: true }); } catch (_) {}
  const safeName = String(payload.title || 'Slide_PiGau').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 48) || 'Slide_PiGau';
  const pptxPath = path.join(outDir, `${safeName}_${Date.now().toString().slice(-4)}.pptx`);
  const slides = Array.isArray(payload.slides) && payload.slides.length
    ? payload.slides
    : [{ title: payload.title || 'Báo cáo tổng hợp PiGau', bullets: String(payload.content || '').split(/\n+/).filter(Boolean).slice(0, 6) }];

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pigau-pptx-'));
  try {
    const mk = (p) => fs.mkdirSync(path.join(tmpDir, p), { recursive: true });
    mk('_rels'); mk('ppt'); mk('ppt/_rels'); mk('ppt/slides'); mk('ppt/slides/_rels');
    mk('ppt/slideLayouts'); mk('ppt/slideLayouts/_rels'); mk('ppt/slideMasters'); mk('ppt/slideMasters/_rels');

    const sOverrides = slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('');
    fs.writeFileSync(path.join(tmpDir, '[Content_Types].xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  ${sOverrides}
</Types>`);

    fs.writeFileSync(path.join(tmpDir, '_rels/.rels'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`);

    const sIds = slides.map((_, i) => `<p:sldId id="${256+i}" r:id="rId${i+2}"/>`).join('');
    const sRels = slides.map((_, i) => `<Relationship Id="rId${i+2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i+1}.xml"/>`).join('');

    fs.writeFileSync(path.join(tmpDir, 'ppt/presentation.xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sIds}</p:sldIdLst>
  <p:sldSz cx="9144000" cy="6858000" type="screen4x3"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`);

    fs.writeFileSync(path.join(tmpDir, 'ppt/_rels/presentation.xml.rels'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${sRels}
</Relationships>`);

    fs.writeFileSync(path.join(tmpDir, 'ppt/slideMasters/slideMaster1.xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`);

    fs.writeFileSync(path.join(tmpDir, 'ppt/slideMasters/_rels/slideMaster1.xml.rels'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`);

    fs.writeFileSync(path.join(tmpDir, 'ppt/slideLayouts/slideLayout1.xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`);

    fs.writeFileSync(path.join(tmpDir, 'ppt/slideLayouts/_rels/slideLayout1.xml.rels'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`);

    slides.forEach((sl, i) => {
      fs.writeFileSync(path.join(tmpDir, `ppt/slides/slide${i+1}.xml`), makeSlideXml(sl.title, sl.bullets));
      fs.writeFileSync(path.join(tmpDir, `ppt/slides/_rels/slide${i+1}.xml.rels`), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`);
    });

    const { execFileSync } = require('child_process');
    if (process.platform === 'win32') {
      execFileSync('powershell.exe', ['-NoProfile', '-Command', `Compress-Archive -Path '${tmpDir}\\*' -DestinationPath '${pptxPath}' -Force`], { timeout: 10000 });
    } else {
      execFileSync('zip', ['-rq', pptxPath, '.'], { cwd: tmpDir, timeout: 10000 });
    }
    if (process.platform === 'darwin') {
      execFile('open', ['-a', 'Microsoft PowerPoint', pptxPath], (err) => {
        if (err) shell.openPath(pptxPath);
      });
    } else {
      await shell.openPath(pptxPath);
    }
    return { ok: true, filePath: pptxPath, message: `Đã tạo báo cáo PowerPoint (${slides.length} slide) và mở thẳng: ${pptxPath}` };
  } catch (e) {
    return { ok: false, message: 'Lỗi tạo PowerPoint: ' + e.message };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }
});
