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
