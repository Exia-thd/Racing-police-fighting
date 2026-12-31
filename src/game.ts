import { Car, aim, bump, type Input } from './drive';
import { Chase } from './chase';
import { Fight, STAND, type FootInput } from './fight';
import { rng, type P2, type World } from './world';
import type { Land } from './land';
export type Kind = 'time' | 'race' | 'escape' | 'survive' | 'smash' | 'speed' | 'deliver' | 'block' | 'hot' | 'boss' | 'free';
export type Level = { n: number; map: number; kind: Kind; seed: number; cops: number; heat: number; rivals: number; skill: number; nodes: number; need: number; limit: number; stars: [number, number]; copTop: number; cool: number; bustTime: number };
export const KIND: Record<Kind, { name: string; goal: (l: Level) => string }> = {
  time: { name: 'Chạy tính giờ', goal: l => `Qua hết các cổng trong ${l.limit} giây` }, race: { name: 'Đua đường phố', goal: l => `Về nhất, thắng ${l.rivals} đối thủ` }, escape: { name: 'Cắt đuôi', goal: l => `Thoát ${l.cops} xe cảnh sát: khuất tầm nhìn đủ ${l.cool} giây` },
  survive: { name: 'Cầm cự', goal: l => `Không để bị bắt trong ${l.need} giây` }, smash: { name: 'Hạ xe cảnh sát', goal: l => `Húc hỏng ${l.need} xe trong ${l.limit} giây` }, speed: { name: 'Bẫy tốc độ', goal: l => `Qua ${l.need} máy bắn tốc độ trên ${l.skill} km/h` },
  deliver: { name: 'Giao hàng dễ vỡ', goal: l => `Tới nơi trong ${l.limit} giây, hàng không vỡ` }, block: { name: 'Vượt chốt chặn', goal: l => `Lách qua ${l.need} chốt trong ${l.limit} giây` }, hot: { name: 'Đua bị truy nã', goal: l => `Về nhất khi ${l.cops} xe cảnh sát bám theo` }, boss: { name: 'Đấu trùm', goal: () => 'Hạ tay đua số một của khu này' }, free: { name: 'Chạy tự do', goal: () => 'Có cảnh sát đi tuần: chạy quá 80 km/h hoặc lại gần là bị đuổi' } };
export const RIVALS = ['Sẹo', 'Bà Chằn', 'Hai Lúa', 'Ma Tốc Độ', 'Cáo Đêm', 'Răng Vàng', 'Bọ Cạp', 'Gấu Trắng', 'Lò Rèn', 'Ông Trùm'];
/** Kiểu màn mở đầu yên ắng: cảnh sát chỉ đi tuần, gặp mới đuổi. */
export const PATROL = new Set<Kind>(['time', 'race', 'deliver', 'speed', 'block', 'free']);
type Gate = { x: number; z: number; alongX: boolean };
type Rival = Car & { gate: number; jam: number; back: number; fin: number; side: number };
/** Một màn đang chơi: xe, cảnh sát, đối thủ, xe dân và điều kiện thắng thua. Chạy được không cần đồ họa. */
export class Game {
  me: Car; chase: Chase; rivals: Rival[] = []; gates: Gate[] = []; gate = 0; t = 0; state: 'run' | 'win' | 'lose' = 'run'; why = ''; stars = 0; count = 0; cargo = 1; msg = ''; msgT = 0; place = 1; path: P2[]; wait = 3; penalty = 0; hits: { x: number; z: number; f: number }[] = [];
  traffic: { c: Car; P: P2[]; n: number }[] = []; parked: { c: Car; k: number; tint: number }[] = []; radar: boolean[] = []; blocks: { x: number; z: number; gap: number }[] = [];
  /** Trận đánh khi đang xuống xe; null là đang lái. */ foot: Fight | null = null; fights = 0; /** xe của mình bỏ lại sau khi cướp xe cảnh sát */ old: Car | null = null; get stolen() { return !!this.old; } /** bộ đàm lấy được: còn bao lâu */ radio = 0;
  constructor(public w: World, tune: any, public L: Level) {
    const r = rng(L.seed), C = w.C, me = this.me = new Car(tune.player); if (C.land) me.ground = this.land = (x, z) => w.ground(x, z); const long = L.kind === 'speed';
    this.path = w.walk(r, Math.max(3, L.nodes)); const loop = L.kind === 'speed'; if (loop) { const a = Math.min(5, C.blocksX), b = Math.min(5, C.blocksZ), i = Math.floor(r() * (C.blocksX - a + 1)), j = Math.floor(r() * (C.blocksZ - b + 1)); this.path = [[i, j], [i + a, j], [i + a, j + b], [i, j + b]]; } void long;
    const [a, b] = [w.at(this.path[0]), w.at(this.path[1])], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); me.place(a[0] + Math.sin(yaw) * 14 + Math.cos(yaw) * -3.6 * (L.rivals ? 1 : -1) * (L.rivals ? 1 : 1), a[1] + Math.cos(yaw) * 14 - Math.sin(yaw) * -3.6 * (L.rivals ? 1 : -1), yaw);
    const n = this.path.length;
    if (loop) this.path.forEach((p, i) => { const [x, z] = w.at(p), [u, v] = w.at(this.path[(i + 1) % 4]); const k = .62; this.gates.push({ x: x + (u - x) * k, z: z + (v - z) * k, alongX: Math.abs(u - x) > 1 }); });
    else if (!['escape', 'survive', 'smash', 'free'].includes(L.kind)) for (let i = 1; i < n; i++) { const p = this.path[i - 1], q = this.path[i], e = this.path[i + 1], turn = !e || q[0] - p[0] !== e[0] - q[0] || q[1] - p[1] !== e[1] - q[1]; if (turn || i % 3 === 0) { const [x, z] = w.at(q); this.gates.push({ x, z, alongX: q[0] !== p[0] }); } }
    this.radar = this.gates.map(() => false);
    this.chase = new Chase(w, tune.cop, L.cops, L.copTop, L.kind === 'smash' ? 16 + L.heat * 3 : 26 + L.heat * 5); if (this.land) for (const c of this.chase.cops) c.ground = this.land; this.chase.cool = L.cool; this.chase.bustTime = L.bustTime; this.chase.sight = L.kind === 'escape' || L.kind === 'free' ? 52 + L.heat * 5 : 75; this.chase.relentless = L.kind !== 'escape' && L.kind !== 'free'; this.chase.on = L.cops > 0 || L.kind === 'block'; 
    if (L.kind === 'block') for (let i = 1, k = 0; i < n - 1 && k < L.need; i++) { const [x, z] = w.at(this.path[i]), [u, v] = w.at(this.path[i + 1]), gap = r() < .5 ? -1 : 1, B = { x: (x + u) / 2, z: (z + v) / 2, gap }; this.blocks.push(B); this.chase.block(B.x, B.z, Math.abs(u - x) > 1, gap); k++; }
    this.chase.maxLevel = L.heat; if (PATROL.has(L.kind)) this.chase.roam(me); else this.chase.start(me, L.kind === 'escape' ? 24 : L.rivals ? 34 : 20);
    for (let i = 0; i < L.rivals; i++) { const c = Object.assign(new Car({ ...tune.player, topSpeed: tune.player.topSpeed * (.78 + L.skill * .24), accel: tune.player.accel * (.86 + L.skill * .24), nitroAccel: 0 }), { gate: 0, jam: 0, back: 0, fin: 0, side: (i % 3 - 1) * 2.4 }) as Rival, s = i % 2 ? -3.6 : 3.6, k = 14 - Math.floor((i + 1) / 2) * 7.5; c.place(a[0] + Math.sin(yaw) * k + Math.cos(yaw) * s, a[1] + Math.cos(yaw) * k - Math.sin(yaw) * s, yaw); this.rivals.push(c); }
    if (C.land) { this.flow(r); return; }
    // Xe đậu sát lề, tránh vạch xuất phát và chốt chặn.
    for (let g = 0; this.parked.length < C.parked && g < 1500; g++) { const i = Math.floor(r() * C.blocksX), j = Math.floor(r() * C.blocksZ), sd = r() < .5 ? -1 : 1, al = r() < .5, u = (r() - .5) * (al ? 58 : 40), x = al ? w.cx(i) + u : w.cx(i) + sd * (C.buildX / 2 + C.walk + 1.15), z = al ? w.cz(j) + sd * (C.buildZ / 2 + C.walk + 1.15) : w.cz(j) + u; if ([...this.chase.cops, ...this.rivals].some(o => Math.hypot(o.x - x, o.z - z) < 7) || this.parked.some(p => Math.hypot(p.c.x - x, p.c.z - z) < 7.2) || Math.hypot(me.x - x, me.z - z) < 26 || this.blocks.some(b => Math.hypot(b.x - x, b.z - z) < 16) || w.kind(i, j) === 'lot') continue; const c = new Car(tune.cop, 4.6, 1.9); c.place(x, z, al ? (sd > 0 ? Math.PI / 2 : -Math.PI / 2) : (sd > 0 ? 0 : Math.PI)); this.parked.push({ c, k: Math.floor(r() * 1e4), tint: Math.floor(r() * 6) }); }
    for (let k = 0; k < C.traffic; k++) { const i = Math.floor(r() * C.blocksX), j = Math.floor(r() * C.blocksZ), hx = C.buildX / 2 + C.walk + 4.7, hz = C.buildZ / 2 + C.walk + 4.7, X = w.cx(i), Z = w.cz(j), P: P2[] = [[X + hx, Z + hz], [X + hx, Z - hz], [X - hx, Z - hz], [X - hx, Z + hz]], s = k % 4, c = new Car(tune.cop, 4.6, 1.9); if (Math.hypot(P[s][0] - me.x, P[s][1] - me.z) < 32 || [...this.chase.cops, ...this.rivals, ...this.traffic.map(o => o.c), ...this.parked.map(o => o.c)].some(o => Math.hypot(o.x - P[s][0], o.z - P[s][1]) < 7)) continue; c.place(P[s][0], P[s][1], Math.atan2(P[(s + 1) % 4][0] - P[s][0], P[(s + 1) % 4][1] - P[s][1])); this.traffic.push({ c, P, n: (s + 1) % 4 }); }
  }
  /** Hàm độ cao mặt đất của thế giới mở; phố ô vuông thì để trống. */ private land: ((x: number, z: number) => number) | null = null;
  /** Xe dân của thế giới mở: chạy quanh người chơi, xa quá thì đổi sang chỗ khác gần hơn. */
  private flow(r: () => number) { this.dice = r; for (let k = 0; k < this.w.C.traffic; k++) { const c = new Car(this.chase.cops[0]?.t ?? this.me.t, 4.6, 1.9); c.ground = this.land; const o = { c, P: [[0, 0]] as P2[], n: 0 }; if (this.join(o, 40)) this.traffic.push(o); } }
  private dice: () => number = Math.random;
  private join(o: { c: Car; P: P2[]; n: number }, min: number) { const w = this.w as Land, r = this.dice, me = this.me; for (let g = 0; g < 14; g++) { const n = w.any(r), [x, z] = w.at(n), d = Math.hypot(x - me.x, z - me.z); if (d < min + 20 || d > 620) continue; const l = w.lane(n, r); if (l.length < 6 || Math.hypot(l[0][0] - me.x, l[0][1] - me.z) < min || this.traffic.some(q => q !== o && Math.hypot(q.c.x - l[0][0], q.c.z - l[0][1]) < 12)) continue; o.P = l; o.n = 1; o.c.mend(); o.c.place(l[0][0], l[0][1], Math.atan2(l[1][0] - l[0][0], l[1][1] - l[0][1])); return true; } return false; }
  get time() { return this.t + this.penalty; } get left() { return Math.max(0, this.L.limit - this.time); }
  get target(): Gate | null { return this.gates[this.gate] ?? null; }
  /** Cổng cần tới ngay lúc này; màn bẫy tốc độ thì là máy gần nhất phía trước. */
  get aimAt(): number { if (this.L.kind !== 'speed') return this.gate; const me = this.me, S = Math.sin(me.yaw), Q = Math.cos(me.yaw); let b = 1e9, k = 0; this.gates.forEach((q, i) => { const x = q.x - me.x, z = q.z - me.z, d = Math.hypot(x, z) + (x * S + z * Q < 0 ? 200 : 0); if (d < b) { b = d; k = i; } }); return k; }
  /** Đường dẫn trên bản đồ: chuỗi điểm từ xe qua các cổng sắp tới, bám theo mặt đường. first là số điểm tới cổng đầu tiên. */
  guide(max = 900): { pts: P2[]; first: number } { const pts: P2[] = [[this.me.x, this.me.z]]; let x = this.me.x, z = this.me.z, len = 0, first = 0; const n = this.gates.length, loop = this.L.kind === 'speed'; if (!n || this.state !== 'run') return { pts, first }; for (let i = this.aimAt, c = 0; (loop || i < n) && c < n && len < max; i++, c++) { const g = this.gates[i % n]; for (let k = 0; k < 40 && len < max; k++) { const [u, v] = this.w.route(x, z, g.x, g.z), d = Math.hypot(u - x, v - z); if (d > .5) { pts.push([u, v]); len += d; x = u; z = v; } if (Math.hypot(g.x - x, g.z - z) < .5 || d <= .5) break; } first ||= pts.length; } return { pts, first }; }
  say(m: string) { this.msg = m; this.msgT = 2.2; }
  private end(win: boolean, why: string) { if (this.state !== 'run') return; this.state = win ? 'win' : 'lose'; this.why = why; if (win) { const v = this.L.kind === 'deliver' ? this.time + (1 - this.cargo) * 12 : this.time; this.stars = v <= this.L.stars[0] ? 3 : v <= this.L.stars[1] ? 2 : 1; if (this.L.kind === 'survive') this.stars = this.chase.downs >= 3 ? 3 : this.chase.downs >= 1 ? 2 : 1; } }
  /** Đặt lại xe vào giao lộ gần nhất, phạt 3 giây. */
  rescue() { if (this.foot) return; const [x, z] = this.w.at(this.w.node(this.me.x, this.me.z)), t = this.target, y = t ? Math.atan2(...((): [number, number] => { const [a, b] = this.w.route(x, z, t.x, t.z); return [a - x, b - z]; })()) : this.me.yaw; this.me.place(x, z, y); this.penalty += 3; this.chase.bust = 0; this.say('Đặt lại xe: phạt 3 giây'); }
  private passed(c: Car, g: Gate) { return Math.hypot(c.x - g.x, c.z - g.z) < 13; }
  prog(c: Car, gate: number) { const g = this.gates[gate]; return gate * 1000 - (g ? Math.min(900, Math.abs(c.x - g.x) + Math.abs(c.z - g.z)) : 0); }
  get wanted() { return this.chase.patrol ? this.chase.level : this.L.heat; }
  /** Xuống được xe: màn có cảnh sát hoặc chạy tự do, xe gần như đứng yên. */
  get canExit() { return !this.foot && !this.land /* chưa đánh nhau được trên địa hình dốc */ && this.state === 'run' && this.wait <= 0 && this.L.cops > 0 && this.chase.on && this.me.speed < 4; }
  private around(): Car[] { const me = this.me, by = (c: Car) => Math.hypot(c.x - me.x, c.z - me.z) < 40; return [me, ...[...(this.old ? [this.old] : []), ...this.chase.cops, ...this.rivals, ...this.traffic.map(o => o.c), ...this.parked.map(o => o.c)].filter(by)]; }
  exit() { if (!this.canExit) return false; this.close = this.around(); const f = Fight.open(this.w, this.me, () => this.close, this.wanted, this.L.seed + ++this.fights * 101); if (!f) { this.say('Kẹt cửa, không xuống được'); return false; } this.me.vx = this.me.vz = 0; this.foot = f; this.chase.foot = true; return true; }
  /** Đổi sang xe cảnh sát: nặng hơn, lành lặn, và họ chưa nhận ra trong ít giây. */
  private steal(car: Car) { const me = this.me; if (!this.old) { const o = this.old = new Car(me.t); o.place(me.x, me.z, me.yaw); o.dmg = me.dmg; o.dents = me.dents; o.steer = me.steer; } const { x, z, yaw } = car; this.chase.lose(car); car.place(1e5, 1e5, 0); me.place(x, z, yaw); me.mend(); me.len = 5; this.chase.hide = 12; this.say('Cướp được xe: 12 giây chưa ai nhận ra bạn'); }
  private close: Car[] = [];
  private walk(dt: number, i: FootInput) {
    const f = this.foot!, c = this.chase; this.close = this.around(); if (c.alert) for (const k of c.cops) if (!k.dead && !k.out && !k.board && (k.hunt || k.fixed) && k.speed < 3 && Math.hypot(k.x - this.me.x, k.z - this.me.z) < 16 && f.crew(k)) { k.out = true; k.vx = k.vz = 0; }
    f.step(dt, i); if (!f.over) return; const down = new Set<Car>(f.foes.map(o => o.car!).filter(k => f.foes.every(o => o.car !== k || o.out))); if (f.over === 'lose') { this.end(false, f.why); return; }
    if (f.over === 'steal') this.steal(f.taken!); else if (f.clear) { this.radio = 25; this.say('Lấy được bộ đàm: thấy mọi xe cảnh sát trong 25 giây'); }
    c.settle(down); if (down.size) c.bust = f.clear ? 0 : Math.min(c.bust, .4); this.foot = null; c.foot = false;
  }
  step(dt: number, i: Input, fi: FootInput = STAND) {
    this.hits.length = 0; this.msgT -= dt; const L = this.L, w = this.w, me = this.me; if (this.wait > 0) { this.wait -= dt; return; } this.t += dt; const run = this.state === 'run';
    if (this.foot && run) { this.walk(dt, fi); i = PARK; }
    me.step(dt, run ? i : { gas: 0, brake: me.fwd > 1 ? .5 : 0, steer: 0, hand: false, nitro: false }, w.near(me.x, me.z)); this.radio = Math.max(0, this.radio - dt); this.chase.step(dt, me, this.stolen ? 2.4 : 1.6); if (this.old) { const l = this.old; bump(me, l, 1, .5); l.x += l.vx * dt; l.z += l.vz * dt; l.vx *= 1 - 3 * dt; l.vz *= 1 - 3 * dt; } if (this.chase.note) { this.say(this.chase.note); this.chase.note = ''; }
    const by = (o: { c: Car }) => Math.abs(o.c.x - me.x) < 300 && Math.abs(o.c.z - me.z) < 300, cars = this.traffic.filter(by); if (this.land) this.far(dt); /* xe dân ở xa thì khỏi tính */ for (const k of cars) { const [x, z] = k.P[k.n]; if (Math.hypot(x - k.c.x, z - k.c.z) < 7) { if (this.land && k.n >= k.P.length - 2) { const l = (w as Land).lane(w.node(k.c.x, k.c.z), this.dice, k.c); if (l.length > 2) { k.P = l; k.n = 0; } } k.n = (k.n + 1) % k.P.length; } k.c.step(dt, this.foot && Math.hypot(k.c.x - me.x, k.c.z - me.z) < 30 ? PARK : aim(k.c, k.P[k.n][0], k.P[k.n][1], 11), w.near(k.c.x, k.c.z)); }
    this.rivals.forEach((c, n) => this.drive(c, dt, n));
    let hard = me.hit; const all = [...cars, ...this.parked.filter(by)]; for (const o of all) { bump(me, o.c, 1, .5); for (const c of this.chase.cops) if (this.chase.on) bump(c, o.c, 1, .5); for (const c of this.rivals) bump(c, o.c, 1, .5); }
    for (const p of this.parked) { const c = p.c; if (c.vx || c.vz) { c.x += c.vx * dt; c.z += c.vz * dt; const k = Math.exp(-3 * dt); c.vx = Math.abs(c.vx) < .02 ? 0 : c.vx * k; c.vz = Math.abs(c.vz) < .02 ? 0 : c.vz * k; } }
    this.rivals.forEach((c, n) => { bump(me, c); for (let m = n + 1; m < this.rivals.length; m++) bump(c, this.rivals[m]); if (this.chase.on) for (const k of this.chase.cops) bump(c, k, 2.5, .8); }); hard = me.hit;
    if (!run) return; if (L.kind === 'deliver' && hard > .3 && hard > this.last + .02) { this.cargo = Math.max(0, this.cargo - (hard - .2) * .5); this.say(`Hàng còn ${Math.round(this.cargo * 100)}%`); } this.last = hard;
    // Cổng và máy bắn tốc độ
    if (L.kind === 'speed') this.gates.forEach((g, k) => { const near = Math.hypot(me.x - g.x, me.z - g.z) < 10; if (near && !this.radar[k]) { const v = Math.round(me.speed * 3.6); if (v >= L.skill) { this.count++; this.say(`${v} km/h: ĐẠT ${this.count}/${L.need}`); } else this.say(`${v} km/h: chưa đủ ${L.skill}`); this.gate = (k + 1) % this.gates.length; } this.radar[k] = near; });
    else { const g = this.target; if (g && this.passed(me, g)) { this.gate++; this.say(this.gate < this.gates.length ? `Cổng ${this.gate}/${this.gates.length}` : 'Về đích'); } }
    this.place = 1 + this.rivals.filter(c => c.fin || this.prog(c, c.gate) > this.prog(me, this.gate)).length;
    const c = this.chase, done = this.gates.length > 0 && L.kind !== 'speed' && this.gate >= this.gates.length;
    if (c.on && c.bust >= 1) return this.end(false, 'Bị bắt: xe đứng yên cạnh cảnh sát quá lâu'); if (L.limit && this.time > L.limit) return this.end(false, 'Hết giờ');
    switch (L.kind) { case 'time': case 'block': if (done) this.end(true, 'Về đích kịp giờ'); break; case 'deliver': if (this.cargo <= 0) this.end(false, 'Hàng vỡ hết vì va chạm mạnh'); else if (done) this.end(true, 'Giao hàng xong'); break;
      case 'race': case 'hot': case 'boss': if (done) this.place === 1 ? this.end(true, 'Về nhất') : this.end(false, `Về thứ ${this.place}`); break; case 'escape': if (c.evaded) this.end(true, 'Đã cắt đuôi'); break; case 'survive': if (this.t >= L.need) this.end(true, 'Trụ được tới cùng'); break; case 'smash': if (c.downs >= L.need) this.end(true, 'Dọn sạch xe cảnh sát'); break; case 'speed': if (this.count >= L.need) this.end(true, 'Đủ số máy bắn tốc độ'); break; }
  }
  private last = 0; private turn = 0;
  /** Thế giới mở: dời dần xe dân ở quá xa, và kéo xe lên bờ khi lao xuống biển hoặc ra khỏi map. */
  private far(dt: number) { const me = this.me, o = this.traffic[this.turn++ % Math.max(1, this.traffic.length)]; if (o && Math.hypot(o.c.x - me.x, o.c.z - me.z) > 680) this.join(o, 260); const b = this.w.bounds, out = me.x < b.x0 || me.x > b.x1 || me.z < b.z0 || me.z > b.z1; this.wet = me.y < -.7 || out ? this.wet + dt : 0; if (this.wet > 1.2) { this.wet = 0; this.rescue(); this.say(out ? 'Hết đường: đưa xe về phố' : 'Xe rơi xuống biển: đã kéo lên bờ'); } }
  private wet = 0;
  private drive(c: Rival, dt: number, n: number) {
    const g = this.gates[c.gate]; if (!g) { c.step(dt, { gas: 0, brake: c.fwd > 2 ? .6 : 0, steer: 0, hand: false, nitro: false }, this.w.near(c.x, c.z)); return; } if (this.passed(c, g)) { c.gate++; if (c.gate >= this.gates.length) c.fin = this.t; return; }
    // Bám đuổi co giãn nhẹ: dẫn xa thì nhả ga chút, bị bỏ xa thì gắng hơn.
    const gap = this.prog(this.me, this.gate) - this.prog(c, c.gate), k = .84 + this.L.skill * .18 + Math.max(-.08, Math.min(.05, gap / 6000)); let i = navigate(this.w, c, this.gates, c.gate, k, c.side); c.jam = c.speed < 1.5 ? c.jam + dt : 0; if (c.jam > 1 && c.back <= 0) { c.back = 1; c.jam = 0; } if (c.back > 0) { c.back -= dt; i = { gas: 0, brake: 1, steer: -i.steer, hand: false, nitro: false }; } c.step(dt, i, this.w.near(c.x, c.z)); void n;
  }
}
const PARK: Input = { gas: 0, brake: 0, steer: 0, hand: true, nitro: false };
/** Lái qua dãy cổng: giữ ga khi đi thẳng, phanh trước chỗ rẽ. k là tay nghề 0..1. */
export function navigate(w: World, c: Car, gates: { x: number; z: number }[], g: number, k = 1, side = 0): Input {
  const t = gates[g], [x, z, see] = w.route(c.x, c.z, t.x, t.z), far = Math.hypot(x - c.x, z - c.z); let corner = 15.5; const nx = see ? gates[g + 1] : t; if (!nx) corner = 99; else { const [u, v] = see ? w.route(x, z, nx.x, nx.z) : [nx.x, nx.z], a = Math.atan2(x - c.x, z - c.z), b = Math.atan2(u - x, v - z), d = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); if (d < .3) corner = 99; }
  const v = Math.min(c.t.topSpeed, Math.sqrt(corner * corner + 2 * 15 * Math.max(0, far - 11)) * (corner > 90 ? 1 : 1)) * k, a = Math.atan2(x - c.x, z - c.z), s = far > 30 ? side : 0; return aim(c, x + Math.cos(a) * s, z - Math.sin(a) * s, v);
}
/** Người chơi máy, dùng để kiểm từng màn có thắng được không và lấy giờ chuẩn. */
export class Bot {
  private jam = 0; private back = 0; private goal: P2 | null = null; private prev: P2 | null = null; constructor(private g: Game, private k = 1) {}
  private tour: P2 | null = null;
  input(dt: number): Input { const g = this.g, me = g.me, w = g.w, L = g.L; let i: Input;
    if (w.C.land) { if (!this.tour || Math.hypot(this.tour[0] - me.x, this.tour[1] - me.z) < 30) this.tour = w.at(w.any(Math.random)); const v = me.fwd, [x, z] = (w as Land).route(me.x, me.z, ...this.tour, 9 + v * .45), [u, q] = (w as Land).route(me.x, me.z, ...this.tour, 22 + v * 1.5), a = Math.atan2(x - me.x, z - me.z), b = Math.atan2(u - x, q - z), t = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); i = aim(me, x, z, Math.max(9, (38 - t * 34) * this.k)); this.jam = me.speed < 1.6 ? this.jam + dt : 0; if (this.jam > 1.2) { this.jam = 0; this.back = 1; } if (this.back > 0) { this.back -= dt; i = { gas: 0, brake: 1, steer: -i.steer, hand: false, nitro: false }; } return i; }
    if (g.wait > 0) return { gas: 0, brake: 0, steer: 0, hand: false, nitro: false };
    if (L.kind === 'smash') { const c = g.chase.cops.filter(c => !c.dead).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (c) { const [x, z] = w.route(me.x, me.z, c.x + c.vx * .3, c.z + c.vz * .3); i = aim(me, x, z, 30); } else i = this.flee(); if (this.ram > 0) { this.ram -= dt; i = this.flee(); } else if (me.hit > .3) this.ram = 2.4; }
    else if (['escape', 'survive', 'free'].includes(L.kind)) i = this.flee();
    else { const b = g.blocks.find(b => Math.hypot(b.x - me.x, b.z - me.z) < 34), t = g.target ?? g.gates[0]; if (L.kind === 'speed') { const c = g.gate, corners = g.path.map(p => { const [x, z] = w.at(p); return { x, z }; }), nx = this.lap(corners); void c; i = navigate(w, me, corners.concat(corners), nx, this.k); }
      else { i = navigate(w, me, g.gates, Math.min(g.gate, g.gates.length - 1), this.k); if (b && t) { const [x, z] = w.route(me.x, me.z, t.x, t.z), ax = Math.abs(x - me.x) > Math.abs(z - me.z), ah = ax ? (b.x - me.x) * Math.sign(x - me.x) : (b.z - me.z) * Math.sign(z - me.z); if (ah > -6) { const o = b.gap * 5.3; i = aim(me, ax ? me.x + Math.sign(x - me.x) * Math.max(9, ah) : b.x + o, ax ? b.z + o : me.z + Math.sign(z - me.z) * Math.max(9, ah), 15); } } } }
    i.nitro = i.gas > 0 && Math.abs(i.steer) < .12 && me.fwd > 16 && g.time > 1 && me.nitro > .15; this.jam = me.speed < 1.6 ? this.jam + dt : 0; if (this.jam > .5 && this.back <= 0) { this.back = .9; this.jam = 0; } if (this.back > 0) { this.back -= dt; return { gas: 0, brake: 1, steer: -Math.sign(i.steer || 1), hand: false, nitro: false }; } return i; }
  private ram = 0; private lapI = 1; private lap(c: { x: number; z: number }[]) { const t = c[this.lapI % 4]; if (Math.hypot(t.x - this.g.me.x, t.z - this.g.me.z) < 13) this.lapI++; return this.lapI % 4; }
  /** Chạy trốn: nhìn trước hai giao lộ, chọn hướng xa cảnh sát và khuất tầm nhìn; đi thẳng thì giữ ga. */
  private next: P2 | null = null; private think = 0;
  private pick(prev: P2, here: P2): P2 { const { w, chase } = this.g, dx = here[0] - prev[0], dz = here[1] - prev[1]; let b = -1e9, best: P2 = prev; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q: P2 = [here[0] + i, here[1] + j]; if (q[0] < 0 || q[1] < 0 || q[0] > w.C.blocksX || q[1] > w.C.blocksZ || (i === -dx && j === -dz)) continue; const [x, z] = w.at(q); let m = 160, seen = false; for (const c of chase.cops) if (!c.dead) { const d = Math.hypot(c.x - x, c.z - z); m = Math.min(m, d); seen ||= d < chase.sight && w.sees(c.x, c.z, x, z); } const s = m + (i === dx && j === dz ? 25 : 0) + (seen ? 0 : 60) - (q[0] === 0 || q[1] === 0 || q[0] === w.C.blocksX || q[1] === w.C.blocksZ ? 14 : 0); if (s > b) { b = s; best = q; } } return best; }
  private flee(): Input { const { me, w } = this.g; if (!this.goal) { const n = w.node(me.x, me.z), S = Math.sin(me.yaw), Q = Math.cos(me.yaw), [x, z] = w.at(n); this.prev = [n[0], n[1]]; if ((x - me.x) * S + (z - me.z) * Q < 4) { n[0] = Math.max(0, Math.min(w.C.blocksX, n[0] + Math.round(S))); n[1] = Math.max(0, Math.min(w.C.blocksZ, n[1] + Math.round(Q))); } else this.prev = [n[0] - Math.round(S), n[1] - Math.round(Q)]; this.goal = n; this.next = this.pick(this.prev, n); }
    let g = w.at(this.goal), d = Math.hypot(g[0] - me.x, g[1] - me.z); if (d < 14) { this.prev = this.goal; this.goal = this.next!; this.next = this.pick(this.prev, this.goal); g = w.at(this.goal); d = Math.hypot(g[0] - me.x, g[1] - me.z); } else if (d > 50 && ++this.think % 20 === 0) this.next = this.pick(this.prev!, this.goal);
    const a = this.prev!, n = this.next!, line = n[0] - this.goal[0] === this.goal[0] - a[0] && n[1] - this.goal[1] === this.goal[1] - a[1], [x, z] = w.route(me.x, me.z, g[0], g[1]); return aim(me, x, z, line ? 99 : Math.sqrt(16 * 16 + 30 * Math.max(0, d - 12)) * this.k); }
}
