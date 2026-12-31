import { Stage, QS } from './stage';
import { Bot, Game, type Level } from './game';
import type { Input } from './drive';
import { json, progress } from './assets';
import { $, Hud, Menu, Save, panel, result } from './ui';
const Q = new URLSearchParams(location.search), FREE: Omit<Level, 'map' | 'seed'> = { n: 0, kind: 'free', cops: 14, heat: 5, rivals: 0, skill: 0, nodes: 3, need: 0, limit: 0, stars: [0, 0], copTop: .9, cool: 9, bustTime: 3 };
async function boot() {
  const st = new Stage($<HTMLCanvasElement>('view')), save = new Save(), hud = new Hud(), load = $('load');
  st.adapt = !Q.has('codinh'); st.dpr = +(Q.get('dpr') ?? 1); st.ql = Q.has('q') ? Math.max(0, Math.min(3, +Q.get('q')! || 0)) : save.q; (Q.get('off') ?? '').split(',').forEach(x => x && st.off.add(x));
  progress.on = () => { $('msg').textContent = `Đang tải ${progress.done}/${progress.total}`; $('prog').style.width = progress.done / progress.total * 100 + '%'; };
  const [tune, M, { levels }] = await Promise.all([json('tuning'), json('maps'), json('levels'), st.cars()]) as [any, any, { levels: Level[] }, unknown], maps = M.maps.map((m: any) => ({ ...M.base, ...m })) as any[];
  let g!: Game, bot: Bot | null = null, mode: 'menu' | 'play' | 'pause' | 'end' = 'menu', frozen = false, busy = false, endT = 0, showPerf = Q.has('auto');
  const K = new Set<string>(), key = (...c: string[]) => c.some(k => K.has(k)) ? 1 : 0, human = (): Input => ({ gas: key('KeyW', 'ArrowUp'), brake: key('KeyS', 'ArrowDown'), steer: key('KeyA', 'ArrowLeft') - key('KeyD', 'ArrowRight'), hand: !!key('Space'), nitro: !!key('ShiftLeft', 'ShiftRight', 'Mouse0') });
  const make = (L: Level) => { g = new Game(st.world, tune, L); st.snap(g); st.shake = 0; endT = 0; acc = 0; };
  /** Mở map (nếu khác map đang có) rồi bày màn chơi. */
  async function enter(L: Level) { if (busy) return false; busy = true; try { if (st.C !== maps[L.map]) { progress.done = progress.total = 0; load.querySelector('h1')!.textContent = maps[L.map].name; load.classList.remove('off'); load.hidden = false; await new Promise(f => setTimeout(f, 60)); await st.open(maps[L.map]); } make(L); st.camera(g, 1); st.dress(g); st.city.update(st.cam, true); st.draw(.016); if (QS[st.ql].cube) st.pc.shoot(st.r, st.scene, true); st.draw(.016); load.classList.add('off'); ft.length = 0; return true; } finally { busy = false; } }
  async function play(n: number) { const L = levels[n - 1]; if (!(await enter(L))) return; menu.hide(); panel(null); bot = null; mode = 'play'; hud.start(L); }
  async function free(m: number) { if (!(await enter({ ...FREE, map: m, seed: 7 + m * 31 }))) return; g.wait = 0; menu.hide(); panel(null); bot = null; mode = 'play'; hud.start(g.L); }
  function home() { panel(null); mode = 'menu'; const m = st.C ? maps.indexOf(st.C) : 0; make({ ...FREE, map: m, seed: 7 + m * 31 }); g.chase.on = false; g.wait = 0; bot = new Bot(g, .8); menu.show(m); }
  function finish() { mode = 'end'; const L = g.L, win = g.state === 'win'; if (win && L.n && !bot) save.win(L.n, g.stars); const again = (): [string, () => void] => ['Chơi lại', () => L.n ? play(L.n) : free(L.map)]; panel({ title: win ? 'Qua màn' : 'Thua rồi', why: g.why, stars: win ? g.stars : 0, info: result(g, L.n ? save.stars[L.n - 1] : 0), btn: [...(win && L.n && L.n < 100 ? [['Màn tiếp', () => play(L.n + 1)] as [string, () => void]] : []), again(), ['Danh sách màn', home]] }); }
  function pause() { if (mode === 'pause') { panel(null); mode = 'play'; last = performance.now(); return; } if (mode !== 'play') return; mode = 'pause'; K.clear(); panel({ title: 'Tạm dừng', btn: [['Chơi tiếp', pause], ['Chơi lại', () => g.L.n ? play(g.L.n) : free(g.L.map)], ['Danh sách màn', home]] }); }
  const quality = (q: number) => { st.ql = save.q = q; save.write(); $<HTMLSelectElement>('qual').value = String(q); st.size(); };
  const menu = new Menu(maps, levels, save, play, free); $<HTMLSelectElement>('qual').value = String(st.ql); $('qual').onchange = e => quality(+(e.target as HTMLSelectElement).value);
  const desk = (window as any).desktopApp as { quit(): void; test: boolean } | undefined; if (desk) { $('quit').hidden = false; $('quit').onclick = () => desk.quit(); }
  addEventListener('keydown', e => { if (e.code === 'F1' || (mode === 'play' && /^(Space|Arrow)/.test(e.code))) e.preventDefault(); if (e.repeat) return; if (e.code === 'F1') { showPerf = !showPerf; $('perf').hidden = !showPerf; } if (e.code === 'Escape' && performance.now() - freed > 300) pause(); if (mode !== 'play') return; grab(); K.add(e.code); if (e.code === 'KeyC') st.view = (st.view + 1) % 3; if (e.code === 'KeyR' && g.wait <= 0 && g.state === 'run') { g.rescue(); st.snap(g); } if (e.code === 'KeyH') $('keys').hidden = !$('keys').hidden; if (/^Digit[1234]$/.test(e.code)) quality(+e.code[5] - 1); });
  // Chuột lúc lái: xoay nhìn quanh, trái nitro, phải nhìn sau, lăn kéo camera. Giữ con trỏ trong game để xoay được mãi; bản chạy thử tự động thì không giữ.
  let freed = 0; const view = $('view'), test = navigator.webdriver || !!desk?.test, grab = () => { if (test || mode !== 'play' || document.pointerLockElement || !document.hasFocus()) return; try { (view.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* vừa bấm Esc thì trình duyệt chưa cho giữ lại, lần bấm sau sẽ được */ } };
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play') { freed = performance.now(); pause(); } });
  addEventListener('mousemove', e => { if (mode === 'play') st.turn(e.movementX, e.movementY); }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', e => { if (mode === 'play') st.look2.zoom = Math.max(.75, Math.min(2.2, st.look2.zoom * (e.deltaY > 0 ? 1.1 : .91))); }, { passive: true });
  addEventListener('mousedown', e => { if (mode !== 'play') return; grab(); if (e.button === 0) K.add('Mouse0'); if (e.button === 2) st.look2.back = true; }); addEventListener('mouseup', e => { if (e.button === 0) K.delete('Mouse0'); if (e.button === 2) st.look2.back = false; });
  setInterval(() => { document.body.classList.toggle('lai', mode === 'play'); if (mode !== 'play' && document.pointerLockElement) document.exitPointerLock(); }, 100);
  addEventListener('keyup', e => K.delete(e.code)); addEventListener('blur', () => { K.clear(); if (mode === 'play' && !bot) pause(); }); addEventListener('resize', () => st.size());
  const H = 1 / 120, sim = (dt: number) => { g.step(dt, bot ? bot.input(dt) : human()); st.effects(g, dt); };
  const ft: number[] = []; let last = performance.now(), acc = 0, pt = 0, clock = 0;
  function frame(now: number) { requestAnimationFrame(frame); if (frozen || busy || !st.C || !g) { last = now; return; } const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw); ft.push(raw * 1000); if (ft.length > 240) ft.shift(); if (ft.length > 60 && document.hasFocus()) st.balance(raw, ft.slice(-60).reduce((x, y) => x + y, 0) / 60);
    const a = performance.now(); if (mode !== 'pause') { acc += dt; while (acc >= H) { sim(H); acc -= H; } st.t += dt; } st.camera(g, dt); st.dress(g); st.draw(dt); if (mode !== 'menu') hud.draw(g, st.cyaw); clock = performance.now() - a;
    if (mode === 'play' && g.state !== 'run' && (endT += dt) > 1.1) finish();
    if (showPerf && now - pt > 400) { pt = now; const s = [...ft].sort((x, y) => x - y), m = ft.reduce((x, y) => x + y, 0) / ft.length, i = st.r.info; $('perf').hidden = false; $('perf').textContent = `FPS ${(1000 / m).toFixed(0)}   1% thấp ${(1000 / s[Math.floor(s.length * .99)]).toFixed(0)}\nCPU ${clock.toFixed(1)} ms\nlượt vẽ ${i.render.calls}\ntam giác ${(i.render.triangles / 1e6).toFixed(2)} triệu\nđồ họa ${QS[st.ql].name} ${Math.round(st.post.scene.width * st.fine)}x${Math.round(st.post.scene.height * st.fine)}`; } }
  // ?map=3 mở sẵn map đó; ?auto cho máy lái giữa vòng vây để đo FPS.
  const m0 = Q.has('map') ? Math.max(0, Math.min(9, +Q.get('map')! || 0)) : Math.floor((save.next - 1) / 10);
  const chaseRun = async (m: number, cops = 8) => { await enter({ ...FREE, map: m, seed: 7 + m * 31, kind: 'survive', need: 1e9, cops, bustTime: 1e9 }); g.wait = 0; bot = new Bot(g, 1); menu.hide(); panel(null); mode = 'play'; hud.start(g.L); };
  if (Q.has('auto')) await chaseRun(m0, +(Q.get('cop') ?? 8)); else { await enter({ ...FREE, map: m0, seed: 7 + m0 * 31 }); home(); }
  requestAnimationFrame(n => { last = n; frame(n); });
  (window as any).__g = { st, save, menu, maps, levels, ft, sim, play, free, home, pause, chaseRun, QS, get g() { return g; }, get me() { return g.me; }, get chase() { return g.chase; }, get r() { return st.r; }, get mode() { return mode; }, get cpu() { return clock; }, set: (q: number) => { st.ql = q; st.size(); }, freeze: (b: boolean) => { frozen = b; }, setBot: (b: boolean, k = 1) => { bot = b ? new Bot(g, k) : null; }, place: (x: number, z: number, y: number) => { g.me.place(x, z, y); st.snap(g); } };
}
boot().catch(e => { $('load').hidden = false; $('load').classList.remove('off'); $('msg').textContent = 'Lỗi: ' + e.message; console.error(e); });
