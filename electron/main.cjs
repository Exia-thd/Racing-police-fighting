const { app, BrowserWindow, Menu, ipcMain, protocol, net } = require('electron');
const path = require('path'), { pathToFileURL } = require('url');
// --game-offscreen: cho kiểm thử tự động, cửa sổ nằm ngoài màn hình, không giành chuột và bàn phím, lưu vào thư mục riêng (RPF_DATA).
const OFF = process.argv.includes('--game-offscreen'), DIST = path.join(__dirname, '..', 'dist');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
if (OFF) { app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); if (process.env.RPF_DATA) app.setPath('userData', process.env.RPF_DATA); }
// Địa chỉ cố định app://game để tiến độ lưu không mất giữa các lần mở và các bản sau.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
function serve(req) {
  const file = path.normalize(path.join(DIST, decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html'));
  if (!file.startsWith(DIST + path.sep)) return new Response('Forbidden', { status: 403 });
  return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('Not found', { status: 404 }));
}
let win = null;
function create() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 600, show: false, fullscreen: !OFF, icon: path.join(__dirname, 'icon.png'), title: 'Racing Police Fighting', backgroundColor: '#0b0a09', webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: !OFF, additionalArguments: OFF ? ['--rpf-test'] : [], preload: path.join(__dirname, 'preload.cjs') } });
  if (OFF) { win.setFocusable(false); win.setSkipTaskbar(true); win.setPosition(0, 6000); win.once('ready-to-show', () => win.showInactive()); } else win.once('ready-to-show', () => { win.show(); win.setFullScreen(true); win.focus(); });
  win.webContents.on('before-input-event', (_e, i) => { if (i.type === 'keyDown' && !i.isAutoRepeat && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://game/')) e.preventDefault(); });
  win.loadURL('app://game/index.html');
}
// Bấm đúp hai lần thì chỉ đưa cửa sổ đang có lên trước.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { protocol.handle('app', serve); ipcMain.on('quit', () => app.quit()); create(); });
  app.on('window-all-closed', () => app.quit());
}
