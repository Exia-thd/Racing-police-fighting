import type { Car } from './drive';
import { rng, type World } from './world';

/** Đánh tay đôi khi xuống xe. Thuần số liệu, không dính phần hình. Đơn vị: mét, giây, radian. */
export type FootInput = { x: number; z: number; light: boolean; heavy: boolean; block: boolean; dodge: boolean; grab: boolean; car: boolean };
export const STAND: FootInput = { x: 0, z: 0, light: false, heavy: false, block: false, dodge: false, grab: false, car: false };
export type Kind = 'me' | 'fist' | 'baton' | 'taser' | 'shield' | 'captain';
export type Act = 'idle' | 'light' | 'heavy' | 'swing' | 'block' | 'dodge' | 'grab' | 'finish' | 'hurt' | 'stun' | 'fall' | 'down' | 'enter';
export type Event = { k: 'swing' | 'hit' | 'heavy' | 'block' | 'parry' | 'zap' | 'throw' | 'finish' | 'break' | 'ko' | 'warn'; x: number; z: number; mine: boolean };
type Move = { wind: number; rec: number; dmg: number; reach: number };
type Spec = { name: string; hp: number; speed: number; /** tỷ lệ đỡ được đấm nhẹ */ guard: number; ring: number; rest: number; move: Move };

/** Tổng thời gian một đòn là wind (báo trước) rồi rec (hồi); đòn trúng đúng lúc hết wind. */
export const MOVES = { light: { wind: .11, rec: .22, dmg: 8, reach: 1.55 }, heavy: { wind: .34, rec: .36, dmg: 22, reach: 1.75 }, grab: { wind: .18, rec: .5, dmg: 14, reach: 1.45 }, finish: { wind: .4, rec: .45, dmg: 999, reach: 1.6 } } satisfies Record<string, Move>;
export const SPEC: Record<Exclude<Kind, 'me'>, Spec> = {
  fist: { name: 'Cảnh sát', hp: 62, speed: 3.7, guard: .15, ring: 2.6, rest: .7, move: { wind: .58, rec: .5, dmg: 10, reach: 1.5 } },
  baton: { name: 'Cảnh sát dùi cui', hp: 70, speed: 3.6, guard: .25, ring: 2.8, rest: .8, move: { wind: .66, rec: .55, dmg: 16, reach: 1.8 } },
  taser: { name: 'Cảnh sát súng điện', hp: 52, speed: 3.4, guard: .1, ring: 4.6, rest: 2.8, move: { wind: .85, rec: .7, dmg: 12, reach: 6.5 } },
  shield: { name: 'Lính khiên', hp: 85, speed: 3, guard: .2, ring: 2.3, rest: 1, move: { wind: .7, rec: .65, dmg: 12, reach: 1.6 } },
  captain: { name: 'Đội trưởng', hp: 135, speed: 4, guard: .4, ring: 2.5, rest: .5, move: { wind: .5, rec: .42, dmg: 16, reach: 1.75 } } };
/** Đội hình theo số sao truy nã, xuống xe lần lượt, mỗi xe tối đa hai người. */
export const SQUAD: Exclude<Kind, 'me'>[][] = [['fist'], ['fist', 'fist'], ['baton', 'fist', 'fist'], ['baton', 'taser', 'fist'], ['shield', 'taser', 'baton', 'fist'], ['captain', 'shield', 'taser', 'baton']];
export const BACKUP = 36, LEASH = 22, PARRY = .2, RADIUS = .34;
const DODGE = .42, SAFE = .3, ENTER = .5;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Fighter {
  vx = 0; vz = 0; act: Act = 'idle'; t = 0; hp: number; max: number; rest = 0; landed = false; combo = 0; since = 9; guard = true; target: Fighter | null = null; len = 0; slot = 0; dx = 0; dz = 1; /** đang leo qua xe */ climb = false; private goal: [number, number] | null = null; private think = 0;
  constructor(public kind: Kind, public x: number, public z: number, public yaw: number, hp: number, public car: Car | null = null) { this.hp = this.max = hp; }
  get out() { return this.hp <= 0; }
  get move(): Move | null { return this.act === 'swing' ? SPEC[this.kind as Exclude<Kind, 'me'>].move : this.act in MOVES ? MOVES[this.act as keyof typeof MOVES] : null; }
  /** Đang giơ đòn, còn kịp đỡ hoặc né. */
  get warning() { return this.act === 'swing' && !this.landed; }
  /** Không nhận lệnh mới. */
  get busy() { return this.act !== 'idle' && this.act !== 'block'; }
  /** Hướng đi tới đích. Tính lại đường 8 lần mỗi giây; bị vây kín thì leo thẳng qua xe. */
  toward(w: World, tx: number, tz: number, cars: Car[], dt: number): [number, number] { const at = this.goal && Math.hypot(this.goal[0] - this.x, this.goal[1] - this.z) < .12; if ((this.think -= dt) <= 0 || at) { this.think = .125; this.goal = path(w, this.x, this.z, tx, tz, cars); if (!this.goal && cars.some(c => carGap(c, this.x, this.z).d < .6)) this.climb = true; } const g = this.climb || !this.goal ? [tx, tz] : this.goal, x = g[0] - this.x, z = g[1] - this.z, l = Math.hypot(x, z) || .01; return [x / l, z / l]; }
  set(a: Act, len = 0) { this.act = a; this.t = 0; this.len = len; this.landed = false; }
}

/** Khoảng cách từ một điểm tới thân xe, kèm hướng đẩy ra. */
export function carGap(c: Car, x: number, z: number) {
  const s = Math.sin(c.yaw), q = Math.cos(c.yaw), X = x - c.x, Z = z - c.z, a = X * q - Z * s, b = X * s + Z * q, w = c.wid / 2, l = c.len / 2, ea = a - Math.max(-w, Math.min(w, a)), eb = b - Math.max(-l, Math.min(l, b)); let na: number, nb: number, d = Math.hypot(ea, eb);
  if (d > 1e-6) { na = ea / d; nb = eb / d; } else if (w - Math.abs(a) < l - Math.abs(b)) { na = Math.sign(a) || 1; nb = 0; d = Math.abs(a) - w; } else { na = 0; nb = Math.sign(b) || 1; d = Math.abs(b) - l; }
  return { d, nx: na * q + nb * s, nz: -na * s + nb * q };
}

type Box = { x: number; z: number; s: number; q: number; w: number; l: number };
const boxOf = (c: Car): Box => ({ x: c.x, z: c.z, s: Math.sin(c.yaw), q: Math.cos(c.yaw), w: c.wid / 2 + .3, l: c.len / 2 + .3 });
const cuts = (b: Box, ax: number, az: number, bx: number, bz: number) => { const X = ax - b.x, Z = az - b.z, U = bx - b.x, V = bz - b.z, p = [X * b.q - Z * b.s, X * b.s + Z * b.q], e = [U * b.q - V * b.s, U * b.s + V * b.q], R = [b.w, b.l]; let t0 = 0, t1 = 1; for (let k = 0; k < 2; k++) { const d = e[k] - p[k]; if (Math.abs(d) < 1e-6) { if (Math.abs(p[k]) > R[k]) return false; continue; } const u = (-R[k] - p[k]) / d, v = (R[k] - p[k]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t1 > t0 + 1e-3; };
/** Điểm kế tiếp trên đường ngắn nhất tới đích, vòng qua góc các xe. null là bị vây kín. */
export function path(w: World, x: number, z: number, tx: number, tz: number, cars: Car[]): [number, number] | null {
  const near = cars.filter(c => Math.min(Math.hypot(c.x - x, c.z - z), Math.hypot(c.x - tx, c.z - tz)) < 14), B = near.map(boxOf), walls = w.near((x + tx) / 2, (z + tz) / 2).map(b => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, s: 0, q: 1, w: (b.x1 - b.x0) / 2 + .3, l: (b.z1 - b.z0) / 2 + .3 })), all = [...B, ...walls], free = (a: P, b: P) => !all.some(o => cuts(o, a[0], a[1], b[0], b[1])); type P = [number, number];
  const T: P = [tx, tz], S: P = [x, z]; if (free(S, T)) return T; const N: P[] = [S, T]; for (const b of B) for (const u of [-1, 1]) for (const v of [-1, 1]) { const a = u * (b.w + .12), l = v * (b.l + .12), p: P = [b.x + a * b.q + l * b.s, b.z - a * b.s + l * b.q]; if (!all.some(o => cuts(o, p[0], p[1], p[0] + 1e-3, p[1]))) N.push(p); }
  const D = N.map(() => 1e9), from = N.map(() => -1), done = N.map(() => false); D[0] = 0; for (;;) { let k = -1; for (let i = 0; i < N.length; i++) if (!done[i] && D[i] < 1e9 && (k < 0 || D[i] < D[k])) k = i; if (k < 0) return null; if (k === 1) break; done[k] = true; for (let i = 1; i < N.length; i++) { if (done[i]) continue; const d = D[k] + Math.hypot(N[i][0] - N[k][0], N[i][1] - N[k][1]); if (d < D[i] && free(N[k], N[i])) { D[i] = d; from[i] = k; } } }
  let k = 1; while (from[k] > 0) k = from[k]; return N[k];
}

export class Fight {
  me: Fighter; foes: Fighter[] = []; ev: Event[] = []; clock = BACKUP; t = 0; stop = 0; over: '' | 'back' | 'steal' | 'lose' = ''; why = ''; taken: Car | null = null;
  private squad: Exclude<Kind, 'me'>[]; private asked = 0; private prevBlock = false; private r: () => number;
  private constructor(public w: World, public car: Car, public cars: () => Car[], at: [number, number], public level: number, seed: number) {
    this.r = rng(seed * 7919 + 11); for (let k = 0; k < 6; k++) this.r(); this.me = new Fighter('me', at[0], at[1], Math.atan2(at[0] - car.x, at[1] - car.z), 100); this.squad = [...SQUAD[Math.max(0, Math.min(5, level))]]; if ((level === 1 || level === 2) && this.r() < .5) this.squad.pop();
  }
  /** Mở cửa xuống xe. Trả về null khi quanh xe không còn chỗ đứng. */
  static open(w: World, car: Car, cars: () => Car[], level: number, seed = 1): Fight | null { const at = doorway(w, car, cars()); return at && new Fight(w, car, cars, at, level, seed); }
  get standing() { return this.foes.filter(f => !f.out); }
  /** Đã có người xuống xe và mọi người đều bị đánh gục. */
  get clear() { return this.foes.length > 0 && !this.standing.length; }
  /** Xe đang ở trong tầm với để mở cửa. */
  reach(c: Car) { return carGap(c, this.me.x, this.me.z).d < 1.15; }
  /** Còn phải hạ bao nhiêu người nữa thì đường về xe mới mở: ít nhất một nửa. */
  get need() { return Math.max(0, Math.ceil(this.foes.length / 2) - this.foes.filter(f => f.out).length); }
  /** Đường về xe đã mở: hạ đủ người và không còn ai đứng sát bên. */
  get open() { return !this.need && !this.standing.some(f => f.act !== 'fall' && f.act !== 'stun' && Math.hypot(f.x - this.me.x, f.z - this.me.z) < 2.1); }
  /** Xe cảnh sát vừa dừng gần đó: người trong xe bước ra. Trả về true nếu có người xuống. */
  crew(c: Car) { let n = 0; while (n < 2 && this.squad.length) { const at = doorway(this.w, c, this.cars(), n ? -1 : 1, this.foes); if (!at) break; const k = this.squad.shift()!, f = new Fighter(k, at[0], at[1], c.yaw, SPEC[k].hp, c); f.rest = .7 + this.r() * .6; f.slot = this.foes.length; this.foes.push(f); n++; } return n > 0; }
  private say(k: Event['k'], f: Fighter, mine = f === this.me) { this.ev.push({ k, x: f.x, z: f.z, mine }); }

  step(dt: number, i: FootInput) {
    this.ev.length = 0; if (this.over) return; if (this.foes.length) this.clock -= dt; this.t += dt;
    // Khựng hình rất ngắn khi trúng đòn; lệnh bấm trong lúc khựng vẫn được giữ.
    if (this.stop > 0) { this.stop -= dt; this.keep = merge(this.keep, i); return; } if (this.keep) { i = merge(this.keep, i); this.keep = null; }
    this.player(dt, i); this.crowd(dt); for (const f of [this.me, ...this.foes]) this.body(f, dt); this.solve();
    if (this.over) return; if (this.me.out) this.lose('Bị bắt: thua khi đánh tay đôi'); else if (this.clock <= 0 && this.standing.length) this.lose('Bị bắt: quân tiếp viện đã tới');
  }
  private keep: FootInput | null = null;
  private lose(why: string) { this.over = 'lose'; this.why = why; }

  /** Đòn bấm sớm khi động tác trước chưa xong: giữ lại một lát rồi tung ngay khi rảnh. */
  private early: { a: 'light' | 'heavy' | 'grab' | 'dodge'; t: number } | null = null;
  private player(dt: number, i: FootInput) {
    const m = this.me, ask = i.dodge ? 'dodge' : i.heavy ? 'heavy' : i.grab ? 'grab' : i.light ? 'light' : null; if (ask) this.early = { a: ask, t: .3 }; else if (this.early && (this.early.t -= dt) <= 0) this.early = null; if (this.early && !ask) i = { ...i, [this.early.a]: true }; m.since += dt; const fresh = i.block && !this.prevBlock; this.prevBlock = i.block; if (fresh) this.asked = 0; else this.asked += dt;
    const l = Math.hypot(i.x, i.z), mx = l > .01 ? i.x / Math.max(1, l) : 0, mz = l > .01 ? i.z / Math.max(1, l) : 0;
    if (i.dodge && ['idle', 'block', 'light'].includes(m.act) && m.rest <= 0) { m.dx = l > .01 ? mx : -Math.sin(m.yaw); this.early = null; m.dz = l > .01 ? mz : -Math.cos(m.yaw); m.set('dodge', DODGE); m.rest = DODGE + .22; m.climb = this.cars().some(c => { const g = carGap(c, m.x, m.z); return g.d < 1 && m.dx * g.nx + m.dz * g.nz < -.4; }); return; } m.rest -= dt;
    if (m.busy) { if (m.act === 'dodge') { m.vx = m.dx * 7; m.vz = m.dz * 7; } else if (m.act === 'enter' && m.t >= ENTER) this.over = this.taken ? 'steal' : 'back'; return; }
    m.act = i.block ? 'block' : 'idle'; const v = i.block ? 1.6 : 4.8; m.vx = mx * v; m.vz = mz * v;
    if (i.car) { const own = this.reach(this.car), other = this.clear ? this.foes.map(f => f.car!).find(c => this.reach(c)) : undefined; if ((own || other) && this.open) { this.taken = own ? null : other!; m.set('enter'); m.vx = m.vz = 0; return; } }
    const go = (a: 'light' | 'heavy' | 'grab') => { this.early = null; m.target = this.pick(mx, mz, MOVES[a].reach + 1.1); let act: Act = a; if (a === 'grab' && m.target && this.weak(m.target)) act = 'finish'; m.set(act, MOVES[act as keyof typeof MOVES].wind + MOVES[act as keyof typeof MOVES].rec); m.combo = a === 'light' && m.since < .75 ? m.combo % 3 + 1 : 1; m.since = 0; if (m.target) m.yaw = Math.atan2(m.target.x - m.x, m.target.z - m.z); this.say('swing', m); };
    if (i.heavy) go('heavy'); else if (i.light) go('light'); else if (i.grab) go('grab');
    else { const f = this.pick(0, 0, 3.6), a = f ? Math.atan2(f.x - m.x, f.z - m.z) : l > .01 ? Math.atan2(mx, mz) : m.yaw; m.yaw += wrap(a - m.yaw) * Math.min(1, dt * 13); }
  }
  /** Địch đuối sức hoặc choáng, lại đứng sát xe: kết liễu được. */
  weak(f: Fighter) { return !f.out && (f.act === 'stun' || f.hp < f.max * .4) && this.cars().some(c => carGap(c, f.x, f.z).d < 1.4); }
  /** Tự hút nhẹ: ưu tiên người gần và đúng hướng đang bấm. */
  private pick(mx: number, mz: number, far: number) { let b: Fighter | null = null, s = 1e9; for (const f of this.foes) { if (f.out) continue; const x = f.x - this.me.x, z = f.z - this.me.z, d = Math.hypot(x, z); if (d > far) continue; const k = d - (x * mx + z * mz) / (d + .01) * 1.4; if (k < s) { s = k; b = f; } } return b; }

  private crowd(dt: number) {
    const m = this.me, live = this.standing, most = this.level >= 3 ? 2 : 1; let on = live.filter(f => f.act === 'swing').length;
    live.forEach((f, n) => {
      f.rest -= dt; const S = SPEC[f.kind as Exclude<Kind, 'me'>], x = m.x - f.x, z = m.z - f.z, d = Math.hypot(x, z) || .01; if (f.busy) { if (f.act === 'swing' && !f.landed) f.yaw += wrap(Math.atan2(x, z) - f.yaw) * Math.min(1, dt * 6); return; }
      f.yaw += wrap(Math.atan2(x, z) - f.yaw) * Math.min(1, dt * 8); const far = f.kind === 'taser', turn = f.rest <= 0 && on < most && this.lead(f, live), want = turn && !far ? S.move.reach * .72 : S.ring;
      if (f.climb) { [f.vx, f.vz] = f.toward(this.w, m.x, m.z, this.cars(), dt).map(v => v * 2.4) as [number, number]; return; }
      if (turn && d < S.move.reach * .92 && (!far || this.sight(f, m)) && m.act !== 'fall') { f.set('swing', S.move.wind + S.move.rec); on++; this.say('warn', f, false); f.vx = f.vz = 0; return; }
      // Người chưa tới lượt thì đi vòng quanh, giữ khoảng cách và tản ra.
      let gx = 0, gz = 0; if (d > want + .15) [gx, gz] = f.toward(this.w, m.x, m.z, this.cars(), dt); else if (d < want - .5) { gx = -x / d * .7; gz = -z / d * .7; } if (!turn) { const o = (n % 2 ? 1 : -1) * .35; gx += z / d * o; gz -= x / d * o; }
      for (const o of live) if (o !== f) { const a = f.x - o.x, b = f.z - o.z, e = Math.hypot(a, b) || .01; if (e < 1.5) { gx += a / e * (1.5 - e); gz += b / e * (1.5 - e); } }
      const l = Math.max(1, Math.hypot(gx, gz)); f.vx = gx / l * S.speed; f.vz = gz / l * S.speed;
    });
  }
  /** Ai được ra đòn trước: người đã nghỉ xong và đứng gần nhất. */
  private lead(f: Fighter, live: Fighter[]) { const d = (o: Fighter) => Math.hypot(o.x - this.me.x, o.z - this.me.z); return live.filter(o => o !== f && !o.busy && o.rest <= 0 && d(o) < d(f)).length < (this.level >= 3 ? 2 : 1); }
  private sight(a: Fighter, b: Fighter) { for (let k = 1; k < 8; k++) { const x = a.x + (b.x - a.x) * k / 8, z = a.z + (b.z - a.z) * k / 8; if (this.w.near(x, z).some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) return false; } return true; }

  /** Chạy tiếp động tác đang làm, tính trúng đòn, di chuyển. */
  private body(f: Fighter, dt: number) {
    f.t += dt; const M = f.move; if (M && !f.landed) {
      const o = f === this.me ? f.target : this.me; if (f === this.me) { f.vx = f.vz = 0; if (o) { const d = Math.hypot(o.x - f.x, o.z - f.z); if (d > 1.05) { f.vx = (o.x - f.x) / d * 5; f.vz = (o.z - f.z) / d * 5; } } }
      if (f.t >= M.wind) { f.landed = true; f.vx = f.vz = 0; if (o && !o.out && Math.hypot(o.x - f.x, o.z - f.z) <= M.reach) f === this.me ? this.strike(o, M) : this.struck(f, M); }
    } else if (M || ['stun', 'fall', 'hurt', 'down'].includes(f.act)) { const k = Math.exp(-6 * dt); f.vx *= k; f.vz *= k; }
    f.x += f.vx * dt; f.z += f.vz * dt; if (f.len && f.t >= f.len && !(f.climb && f.act === 'dodge' && f.t < 1.2)) { if (f.out) { f.act = 'down'; f.len = 0; } else { if (f.act === 'swing') f.rest = SPEC[f.kind as Exclude<Kind, 'me'>].rest * (.8 + this.r() * .5); if (f.act === 'fall' || f.act === 'stun') f.guard = true; f.set('idle'); } }
  }
  private push(f: Fighter, from: Fighter, v: number) { const x = f.x - from.x, z = f.z - from.z, d = Math.hypot(x, z) || 1; f.vx = x / d * v; f.vz = z / d * v; }
  private wound(f: Fighter, dmg: number, act: Act, len: number) { f.hp = Math.max(0, f.hp - dmg); if (f.out) { f.set('fall', .9); this.say('ko', f); } else f.set(act, len); }
  /** Người chơi đánh trúng địch. */
  private strike(o: Fighter, M: Move) {
    const m = this.me, front = o.kind === 'shield' && o.guard && o.act !== 'stun' && o.act !== 'swing' && o.act !== 'fall', a = m.act;
    if (front && a !== 'heavy') { this.say('block', o); this.stop = .03; this.push(m, o, 2); return; }
    if (front) { o.guard = false; this.wound(o, 8, 'stun', 1.5); this.say('break', o); this.stop = .08; return; }
    if (a === 'finish') { this.push(o, m, 1); this.wound(o, M.dmg, 'fall', 1); this.say('finish', o); this.stop = .11; return; }
    if (a === 'grab') { this.push(o, m, 5); this.wound(o, M.dmg, 'fall', 1.25); this.say('throw', o); this.stop = .06; return; }
    // Đấm nhẹ có thể bị đỡ, người đỡ được thì đánh trả ngay. Vật và đấm nặng phá được thế đỡ.
    if (a === 'light' && o.act === 'idle' && this.r() < SPEC[o.kind as Exclude<Kind, 'me'>].guard) { this.say('block', o); this.stop = .03; o.rest = 0; m.combo = 0; m.t -= .12; return; }
    const last = a === 'light' && m.combo === 3, dmg = (last ? 13 : M.dmg) * (o.act === 'stun' ? 1.4 : 1); this.push(o, m, a === 'heavy' || last ? 4.5 : 1.8);
    // Địch đang giơ đòn: đấm nhẹ không ngắt được, đấm nặng thì ngắt; đội trưởng lì hơn.
    if (o.act === 'swing' && !o.landed && (a !== 'heavy' || o.kind === 'captain')) { o.hp = Math.max(0, o.hp - dmg); o.vx = o.vz = 0; if (o.out) { o.set('fall', .9); this.say('ko', o); } } else this.wound(o, dmg, a === 'heavy' ? 'stun' : 'hurt', a === 'heavy' ? .7 : .36);
    this.say(a === 'heavy' ? 'heavy' : 'hit', o); this.stop = a === 'heavy' || last ? .075 : .04;
  }
  /** Địch đánh trúng người chơi. */
  private struck(f: Fighter, M: Move) {
    const m = this.me; if (m.act === 'dodge' && m.t < SAFE) return; if (m.act === 'finish') return;
    if (f.kind === 'taser') { this.wound(m, M.dmg, 'stun', .75); this.say('zap', m); this.stop = .05; return; }
    if (m.act === 'block') { if (this.asked <= PARRY) { m.yaw = Math.atan2(f.x - m.x, f.z - m.z); this.push(f, m, 3); this.wound(f, 12, 'stun', 1.25); this.say('parry', f); this.stop = .1; return; } m.hp = Math.max(1, m.hp - M.dmg * .2); this.push(m, f, 2.2); this.say('block', m); this.stop = .03; return; }
    this.push(m, f, f.kind === 'captain' || f.kind === 'shield' ? 4 : 2.2); this.wound(m, M.dmg, 'hurt', .3); this.say(f.kind === 'fist' ? 'hit' : 'heavy', m); this.stop = .05;
  }

  /** Đẩy người ra khỏi nhà, xe và nhau. Người chơi không rời xe quá xa. */
  private solve() {
    for (const f of [this.me, ...this.foes]) if (f.climb && (!this.cars().some(c => carGap(c, f.x, f.z).d < RADIUS))) f.climb = false;
    const all = [this.me, ...this.foes], cars = this.cars(), B = this.w.bounds; const x = this.me.x - this.car.x, z = this.me.z - this.car.z, d = Math.hypot(x, z); if (d > LEASH) { this.me.x = this.car.x + x / d * LEASH; this.me.z = this.car.z + z / d * LEASH; }
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; if (a.out || b.out) continue; const X = a.x - b.x, Z = a.z - b.z, e = Math.hypot(X, Z) || .01, p = RADIUS * 2 - e; if (p > 0) { a.x += X / e * p / 2; a.z += Z / e * p / 2; b.x -= X / e * p / 2; b.z -= Z / e * p / 2; } }
      for (const f of all) { if (!f.climb) for (const c of cars) { if (Math.abs(c.x - f.x) + Math.abs(c.z - f.z) > 8) continue; const g = carGap(c, f.x, f.z), p = RADIUS - g.d; if (p > 0) { f.x += g.nx * p; f.z += g.nz * p; } } clearWalls(this.w, f); if (k === 3 && !f.climb && !f.out && cars.some(c => carGap(c, f.x, f.z).d < .1)) f.climb = true; /* bị xe kẹp: leo ra */ f.x = Math.max(B.x0, Math.min(B.x1, f.x)); f.z = Math.max(B.z0, Math.min(B.z1, f.z)); }
    }
  }
}
const merge = (a: FootInput | null, b: FootInput): FootInput => a ? { ...b, light: a.light || b.light, heavy: a.heavy || b.heavy, dodge: a.dodge || b.dodge, grab: a.grab || b.grab, car: a.car || b.car } : { ...b };
function clearWalls(w: World, f: { x: number; z: number }) { for (const b of w.near(f.x, f.z)) { const r = RADIUS; if (f.x <= b.x0 - r || f.x >= b.x1 + r || f.z <= b.z0 - r || f.z >= b.z1 + r) continue; const e = [f.x - b.x0, b.x1 - f.x, f.z - b.z0, b.z1 - f.z], k = e.indexOf(Math.min(...e)); if (k === 0) f.x = b.x0 - r; if (k === 1) f.x = b.x1 + r; if (k === 2) f.z = b.z0 - r; if (k === 3) f.z = b.z1 + r; } }
/** Chỗ đứng trống cạnh xe: thử hai cửa trước, rồi đuôi và đầu xe. */
function doorway(w: World, c: Car, cars: Car[], side = 1, people: { x: number; z: number }[] = []): [number, number] | null {
  const s = Math.sin(c.yaw), q = Math.cos(c.yaw), a = c.wid / 2 + .55, l = c.len / 2 + .55, B = w.bounds;
  for (const [u, v] of [[a * side, .3], [-a * side, .3], [a * side, -1.2], [-a * side, -1.2], [0, -l], [0, l]]) { const x = c.x + u * q + v * s, z = c.z - u * s + v * q; if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) continue; if (w.near(x, z).some(b => x > b.x0 - .4 && x < b.x1 + .4 && z > b.z0 - .4 && z < b.z1 + .4) || cars.some(o => o !== c && carGap(o, x, z).d < .38) || people.some(p => Math.hypot(p.x - x, p.z - z) < .7)) continue; return [x, z]; } return null;
}

/** Máy tự đánh, dùng để kiểm độ khó. skill 0..1 là tỷ lệ đọc được đòn của địch. */
export class FightBot {
  private seen = new Map<Fighter, number>(); private r = rng(77); private hold = 0; private wait = 0; private stuck = 0;
  constructor(private f: Fight, private skill = .6, seed = 77) { this.r = rng(seed); }
  input(dt: number): FootInput {
    const { f } = this, m = f.me, i = { ...STAND }, live = f.standing; this.wait -= dt; this.hold -= dt;
    for (const o of live) { if (!o.warning) { this.seen.delete(o); continue; } if (!this.seen.has(o)) this.seen.set(o, this.r()); const left = o.move!.wind - o.t, ok = this.seen.get(o)! < this.skill; if (ok && left < .14 && Math.hypot(o.x - m.x, o.z - m.z) < o.move!.reach + .4) { if (o.kind === 'taser') { i.dodge = true; i.x = o.z - m.z; i.z = m.x - o.x; return i; } this.hold = .22; } }
    if (this.hold > 0) { i.block = true; return i; }
    const go = (x: number, z: number) => { [i.x, i.z] = m.toward(f.w, m.x + x, m.z + z, f.cars(), dt); if (m.climb) { m.climb = false; i.dodge = true; } };
    if (!live.length) { if (f.reach(f.car)) i.car = f.foes.length > 0 || f.t > 3; else { const at = doorway(f.w, f.car, f.cars(), (m.x - f.car.x) * Math.cos(f.car.yaw) - (m.z - f.car.z) * Math.sin(f.car.yaw) > 0 ? 1 : -1) ?? [f.car.x, f.car.z]; go(at[0] - m.x, at[1] - m.z); if (f.t > this.stuck + 2.5) { this.stuck = f.t; i.dodge = true; i.x = f.car.x - m.x; i.z = f.car.z - m.z; } } return i; } this.stuck = f.t;
    const o = live.reduce((a, b) => Math.hypot(a.x - m.x, a.z - m.z) < Math.hypot(b.x - m.x, b.z - m.z) ? a : b), d = Math.hypot(o.x - m.x, o.z - m.z);
    if (d > 2.1) { go(o.x - m.x, o.z - m.z); return i; } if (m.busy || this.wait > 0) return i; this.wait = .12 + (1 - this.skill) * .4;
    if (f.weak(o)) i.grab = true; else if (o.kind === 'shield' && o.guard || o.act === 'stun') i.heavy = true; else if (this.r() < .12) i.grab = true; else i.light = true; return i;
  }
}
