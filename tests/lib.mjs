// Mở game trong Chrome ẩn dùng GPU thật. Không khoá chuột, không bật cửa sổ.
import p from 'puppeteer-core';
let live; setTimeout(async () => { console.log('QUÁ GIỜ'); await live?.close().catch(() => {}); process.exit(2); }, +(process.env.HAN ?? 100000)).unref();
import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path'; import { execSync, spawn } from 'node:child_process';
const cpuNow = async () => { const f = () => os.cpus().reduce((a, c) => { const t = Object.values(c.times).reduce((x, y) => x + y, 0); return [a[0] + t - c.times.idle, a[1] + t]; }, [0, 0]); const a = f(); await new Promise(r => setTimeout(r, 900)); const b = f(); return (b[0] - a[0]) / (b[1] - a[1]) * 100; };
/** Tải của máy trước khi mở game: CPU %, GPU %. Có chương trình khác chạy nặng thì số đo không đáng tin. */
export const load = async () => { const c = await cpuNow(); let g = -1; try { g = +execSync('nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits').toString(); } catch {} return { cpu: Math.round(c), gpu: g }; };
export async function quiet(max = 40) { const t = Date.now(); let l; do { l = await load(); if (l.cpu < 35 && l.gpu < 20) break; await sleep(1500); } while (Date.now() - t < max * 1000); const ok = l.cpu < 35 && l.gpu < 20; console.log(ok ? 'máy rảnh' : 'MÁY BẬN, số đo chỉ tham khảo', JSON.stringify(l)); return ok; }
export const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Mở bản exe ngoài vùng màn hình, tiến độ lưu vào thư mục tạm. */
async function exe(w, h, extra = []) {
  const port = +(process.env.PORT ?? 9333), data = fs.mkdtempSync(path.join(os.tmpdir(), 'rpf-')), c = spawn(process.env.EXE, ['--game-offscreen', '--mute-audio', `--remote-debugging-port=${port}`, ...extra], { env: { ...process.env, RPF_DATA: data }, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(250); try { const b = await p.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: { width: w, height: h }, protocolTimeout: 90000 }); if ((await b.pages()).length) { b.close = async () => { b.disconnect(); c.kill(); }; return b; } b.disconnect(); } catch {} }
  c.kill(); throw Error('không nối được vào bản exe');
}
export async function open(q = '', { w = 1920, h = 1080, uncapped = false } = {}) {
  const b = process.env.EXE ? await exe(w, h, uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []) : await p.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--mute-audio', `--window-size=${w},${h}`, ...(uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])], defaultViewport: { width: w, height: h }, protocolTimeout: 90000 });
  live = b; const g = process.env.EXE ? (await b.pages())[0] : await b.newPage(), errors = []; g.on('pageerror', e => { errors.push(e.message); console.log('LỖI', e.message.slice(0, 1500)); }); g.on('console', m => { if (/ReferenceError|TypeError|SyntaxError/.test(m.text())) { console.log('HỎNG', m.text().slice(0, 600)); b.close().finally(() => process.exit(3)); return; } if (['error', 'warn'].includes(m.type()) && !/X3595|X4122|X4008|X4000|404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 1800)); } }); g.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) console.log(r.status(), r.url()); });
  if (process.env.EXE) await g.waitForFunction('window.__g', { timeout: 80000, polling: 100 }); // chờ lần mở đầu xong, chuyển trang giữa chừng sẽ huỷ các lượt tải
  await g.goto((process.env.EXE ? 'app://game/index.html' : process.env.GAME_URL ?? 'http://localhost:4300/') + q); await g.waitForFunction('window.__g || /^Lỗi/.test(document.getElementById("msg")?.textContent)', { timeout: 80000, polling: 100 }); return { b, g, errors };
}
