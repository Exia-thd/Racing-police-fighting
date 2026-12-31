// Chụp bảng ảnh xem trước: node tools/sheet.mjs out.jpg a.glb b.glb (đường dẫn tính từ raw/)
import p from 'puppeteer-core'; import { createServer } from 'vite';
const [, , out, ...f] = process.argv, s = await createServer({ configFile: false, root: '.', publicDir: false, appType: 'mpa', server: { port: 4311 }, optimizeDeps: { noDiscovery: true }, logLevel: 'error' }); await s.listen();
const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'], defaultViewport: { width: 1920, height: 330 * Math.ceil(f.length / 4) } });
const g = await b.newPage(); g.on('pageerror', e => console.log(e.message)); g.on('console', m => m.type() == 'error' && console.log(m.text()));
await g.goto('http://localhost:4311/tools/sheet.html?f=' + f.join(',')); await g.waitForFunction('document.title=="xong"', { timeout: 60000 }).catch(e => console.log(e.message)); await g.screenshot({ path: out, type: 'jpeg', quality: 85 }); await b.close(); await s.close(); process.exit(0);
