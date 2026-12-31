// Máy tự đánh nhau khi xuống xe: tỷ lệ thắng theo số sao, người đứng yên phải thua, trận dưới 40 giây, không ai kẹt trong tường hay trong xe.
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import { createServer } from 'vite';
// Mỗi mức sao một tiến trình cho nhanh; thêm số sao vào sau lệnh để chạy riêng mức đó.
if (!process.argv[2]) { const codes = await Promise.all([1, 2, 3, 4, 5].map(h => new Promise(done => { const c = spawn(process.execPath, [import.meta.filename, h]); let o = ''; c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', x => { console.log(o.trimEnd()); done(x); }); }))); const n = codes.filter(Boolean).length; console.log(n ? `HỎNG ở ${n} mức sao` : 'TẤT CẢ ĐẠT'); process.exit(n ? 1 : 0); }
const only = +process.argv[2], read = f => JSON.parse(fs.readFileSync(f, 'utf8')), M = read('public/data/maps.json'), T = read('public/data/tuning.json');
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { World } = await s.ssrLoadModule('/src/world.ts'), { Game, Bot } = await s.ssrLoadModule('/src/game.ts'), { FightBot, STAND, carGap, BACKUP } = await s.ssrLoadModule('/src/fight.ts');
const N = +(process.env.VAN ?? 40), H = 1 / 120, IDLE = { gas: 0, brake: 0, steer: 0, hand: true, nitro: false }, worlds = M.maps.map(m => new World({ ...M.base, ...m }));
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'ĐẠT ' : 'HỎNG', n, x); if (!v) bad++; };

/** Một trận: xe dừng giữa phố, cảnh sát kéo tới, người chơi xuống xe. */
function bout(heat, k, skill) {
  const map = k % 10, g = new Game(worlds[map], T, { n: 0, map, kind: 'survive', need: 1e9, cops: 2 + heat, heat, rivals: 0, skill: 0, nodes: 3, limit: 0, stars: [0, 0], copTop: .9, cool: 9, bustTime: 1e9, seed: 100 + k * 13 }); g.wait = 0;
  const run = new Bot(g, .9); for (let n = 0; n < 120 * (2 + k % 7 * .8); n++) g.step(H, run.input(H)); // chạy trốn một đoạn cho mỗi trận một chỗ khác nhau
  let t = 0; while (!g.chase.cops.some(c => Math.hypot(c.x - g.me.x, c.z - g.me.z) < 9 && c.speed < 2) && t < 30) { g.step(H, IDLE); t += H; }
  if (!g.exit()) return { stuck: true }; const f = g.foot, bot = skill === null ? null : new FightBot(f, skill, 7 + k); let wall = 0, inCar = 0, far = 0, on = 0;
  for (t = 0; g.foot && g.state === 'run' && t < 60; t += H) {
    g.step(H, IDLE, bot ? bot.input(H) : STAND); on = Math.max(on, f.foes.filter(o => o.act === 'swing').length);
    for (const p of [f.me, ...f.foes]) { if (g.w.near(p.x, p.z).some(b => p.x > b.x0 + .05 && p.x < b.x1 - .05 && p.z > b.z0 + .05 && p.z < b.z1 - .05)) wall++; for (const c of [g.me, ...g.chase.cops]) if (!p.climb && carGap(c, p.x, p.z).d < -.25) inCar++; if (!isFinite(p.x + p.z)) far++; }
  }
  if (process.env.SOI && g.foot && g.state === 'run') { const c = g.me, S = Math.sin(c.yaw), Q = Math.cos(c.yaw), L = p => ((p.x - c.x) * Q - (p.z - c.z) * S).toFixed(1) + ',' + ((p.x - c.x) * S + (p.z - c.z) * Q).toFixed(1); console.log('KẸT trận', k, 'mình', L(f.me), f.me.act, f.me.climb, 'cần', f.need, 'mở', f.open, 'tới', f.reach(c), 'xe quanh', f.cars().map(o => L(o) + '@' + (o.yaw - c.yaw).toFixed(1)).join(' '), 'tường', JSON.stringify(g.w.near(c.x, c.z).map(b => L({ x: b.x0, z: b.z0 }) + '..' + L({ x: b.x1, z: b.z1 }))), 'địch', f.foes.map(o => L(o) + o.act).join(' ')); }
  return { win: g.state === 'run' && !g.foot, t, why: g.why, men: f.foes.length, hp: Math.round(f.me.hp), wall, inCar, far, on };
}
const mean = l => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), rows = {};
for (const heat of [only]) for (const [name, skill] of [['khá', .7], ['thường', .45], ['đứng yên', null]]) {
  const R = Array.from({ length: N }, (_, k) => bout(heat, k, skill)), P = R.filter(r => !r.stuck), w = P.filter(r => r.win), c = rows[`${heat} sao, ${name}`] = { van: P.length, thang: Math.round(w.length / P.length * 100) + '%', giay: +mean(P.map(r => r.t)).toFixed(1), lau: +Math.max(...P.map(r => r.t)).toFixed(1), nguoi: +mean(P.map(r => r.men)).toFixed(1), mau: Math.round(mean(w.map(r => r.hp))), ket: R.length - P.length };
  const why = P.filter(r => r.wall || r.inCar || r.far); if (why.length) ok(`${heat} sao ${name}: không ai kẹt`, false, JSON.stringify(why.slice(0, 3))); if (P.some(r => r.t > 40)) ok(`${heat} sao ${name}: trận dưới 40 giây`, false, String(c.lau));
  if (P.some(r => r.on > (heat >= 3 ? 2 : 1))) ok(`${heat} sao: số người ra đòn cùng lúc`, false); if (R.length - P.length > N * .1) ok(`${heat} sao: mở được cửa`, false, c.ket + ' lần kẹt');
  const rate = w.length / P.length; if (skill === null) ok(`${heat} sao: đứng yên luôn thua`, rate === 0); if (skill === .7 && heat <= 2) ok(`${heat} sao: máy đánh khá thắng phần lớn`, rate >= .8, c.thang); if (skill === .7 && heat > 2) ok(`${heat} sao: vẫn có cửa thắng`, rate >= .3, c.thang); if (skill === .45 && heat === 5) ok('5 sao: không phải lúc nào cũng thắng', rate < .9, c.thang);
}
console.table(rows);
// Chạy tự do yên ắng: xuống xe đi dạo rồi lên lại được, không có đồng hồ.
if (only === 1) { const g = new Game(worlds[0], T, { n: 0, map: 0, kind: 'free', need: 0, cops: 14, heat: 5, rivals: 0, skill: 0, nodes: 3, limit: 0, stars: [0, 0], copTop: .9, cool: 9, bustTime: 3, seed: 7 }); g.wait = 0; g.chase.calm = 1e9; ok('chạy tự do: xuống xe', g.exit()); const f = g.foot; for (let k = 0; k < 240; k++) g.step(H, IDLE, { ...STAND, x: 1 }); ok('đi được và không rời xe quá xa', Math.hypot(f.me.x - g.me.x, f.me.z - g.me.z) > 4 && f.clock === BACKUP); const bot = new FightBot(f, 1); for (let k = 0; k < 1200 && g.foot; k++) g.step(H, IDLE, bot.input(H)); ok('lên lại xe', !g.foot && g.state === 'run'); for (let k = 0; k < 240; k++) g.step(H, { ...IDLE, hand: false, gas: 1 }); ok('lên xe rồi lái tiếp', g.me.speed > 10, String(Math.round(g.me.speed)) + ' m/s'); }
console.log(bad ? 'HỎNG ' + bad : 'ĐẠT'); await s.close(); process.exit(bad ? 1 : 0);
