import { Car, aim, bump, type Input } from './drive';
import { rng, type P2, type World } from './world';
export type Cop = Car & { hp: number; max: number; dead: number; fixed: boolean; stuck: number; back: number; goal: P2 | null; /** đang đuổi (bật còi) hay chỉ đi tuần */ hunt: boolean; from: P2 | null; to: P2 | null; eye: number; /** người trong xe đang ở ngoài đánh nhau */ out: boolean; /** xe bỏ không vì người đã bị đánh gục */ empty: boolean; /** còn bao lâu nữa người mới lên lại xe */ board: number };
/** Tốc độ tối đa cho phép trong phố, km/h. Vượt quá trước mặt cảnh sát là bị đuổi ngay. */
export const LIMIT = 80;
/** Đội cảnh sát: đi tuần, thấy vi phạm thì đuổi, báo vị trí cho nhau qua bộ đàm, mất dấu thì toả ra tìm rồi quay lại đi tuần. */
export class Chase {
  cops: Cop[] = []; on = true; seen = { x: 0, z: 0, vx: 0, vz: 0 }; lost = 0; /** thời gian đã mất dấu */ cool = 9; evaded = false; bust = 0; bustTime = 3; downs = 0; sight = 75; relentless = true; private r = rng(5);
  /** true: mở màn ở trạng thái đi tuần, cắt đuôi xong lại đi tuần. */ patrol = false; alert = true; level = 1; maxLevel = 5; note = ''; /** người chơi đang ở ngoài xe: thanh BẮT đứng yên */ foot = false; /** còn bao lâu cảnh sát chưa nhận ra xe cướp */ hide = 0; private hot = 0; private join = 0; private calm = 0;
  constructor(private w: World, private t: any, n: number, private top = 1, private hp = 34) { for (let i = 0; i < n; i++) this.add(); }
  private add(fixed = false) { const c = Object.assign(new Car({ ...this.t, topSpeed: this.t.topSpeed * this.top, accel: this.t.accel * (.35 + .65 * this.top) }, 5, 2), { hp: this.hp, max: this.hp, dead: 0, fixed, stuck: 0, back: 0, goal: null, hunt: true, from: null, to: null, eye: 0, out: false, empty: false, board: 0 }) as Cop; this.cops.push(c); return c; }
  /** Rải xe đi tuần khắp map, cách người chơi một quãng. */
  roam(p: Car) { this.patrol = true; this.alert = false; this.relentless = false; for (const c of this.cops) { c.hunt = false; if (!c.fixed) this.park(c, p); } }
  private park(c: Cop, p: Car) { const { C } = this.w; for (let k = 0; k < 60; k++) { const n: P2 = [Math.floor(this.r() * (C.blocksX + 1)), Math.floor(this.r() * (C.blocksZ + 1))], [x, z] = this.w.at(n); if (Math.hypot(x - p.x, z - p.z) < 130 && k < 50 || this.cops.some(o => o !== c && Math.hypot(o.x - x, o.z - z) < (k < 40 ? 70 : 8))) continue; const q = this.turn(n, null), [u, v] = this.w.at(q); c.place(x, z, Math.atan2(u - x, v - z)); c.from = n; c.to = q; break; } c.goal = null; c.eye = 0; }
  private turn(n: P2, from: P2 | null): P2 { const { C } = this.w, o = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as P2[]).map(d => [n[0] + d[0], n[1] + d[1]] as P2).filter(q => q[0] >= 0 && q[1] >= 0 && q[0] <= C.blocksX && q[1] <= C.blocksZ && !(from && q[0] === from[0] && q[1] === from[1])); return o[Math.floor(this.r() * o.length)]; }
  /** Phát hiện: báo động, xe gần đó nhập cuộc. */
  raise(p: Car, why: string, by?: Cop) { if (this.alert) return; this.alert = true; this.lost = this.hot = this.join = 0; this.level = 1; this.evaded = false; this.note = why; for (const c of this.cops) if (c.fixed || c === by || Math.hypot(c.x - p.x, c.z - p.z) < 160) { c.hunt = true; c.goal = null; } if (!this.cops.some(c => c.hunt && !c.fixed)) { const c = this.cops.find(c => !c.fixed && !c.dead); if (c) { c.hunt = true; this.bring(c, p); } } Object.assign(this.seen, { x: p.x, z: p.z, vx: p.vx, vz: p.vz }); }
  private spots(c: Cop, p: Car, dt: number) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), fast = p.speed * 3.6 > LIMIT + 5; if (d > 95 || (d > 14 && !this.w.sees(c.x, c.z, p.x, p.z))) { c.eye = 0; return ''; } const front = (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / (d + .01); if (fast && (d < 45 || front > .3)) return `Cảnh sát bắt gặp bạn chạy ${Math.round(p.speed * 3.6)} km/h!`; if (d < 32) { c.eye += dt; if (c.eye > (c.fixed ? .1 : .7)) return 'Cảnh sát nhận ra xe bạn!'; } else c.eye = 0; return ''; }
  /** Xếp xe thành hai hàng sau lưng người chơi. */
  start(p: Car, gap = 14) { let n = 0; for (const c of this.cops) { if (c.fixed) continue; const i = n++, k = gap + Math.floor(i / 2) * 8, s = i % 2 ? 3.4 : -3.4; c.place(p.x + Math.cos(p.yaw) * s - Math.sin(p.yaw) * k, p.z - Math.sin(p.yaw) * s - Math.cos(p.yaw) * k, p.yaw); if (this.bad(c)) { /* sau lưng là nhà hoặc hết phố: đợi ở đường ngang, ngay giao lộ gần nhất */ const a = this.w.at(this.w.node(p.x, p.z)), r = 13 + Math.floor(i / 2) * 7; for (const sd of i % 2 ? [1, -1] : [-1, 1]) { c.place(a[0] + Math.cos(p.yaw) * r * sd - Math.sin(p.yaw) * 3 * (i % 4 < 2 ? 1 : -1), a[1] - Math.sin(p.yaw) * r * sd - Math.cos(p.yaw) * 3 * (i % 4 < 2 ? 1 : -1), Math.atan2(-Math.cos(p.yaw) * sd, Math.sin(p.yaw) * sd)); if (!this.bad(c) && !this.cops.some(o => o !== c && this.cops.indexOf(o) < this.cops.indexOf(c) && Math.hypot(o.x - c.x, o.z - c.z) < 4)) break; } if (this.bad(c)) this.bring(c, p); } } this.lost = 0; this.evaded = false; this.bust = 0; Object.assign(this.seen, { x: p.x, z: p.z, vx: p.vx, vz: p.vz }); }
  private bad(c: Car) { const b = this.w.bounds; return c.x < b.x0 || c.x > b.x1 || c.z < b.z0 || c.z > b.z1 || this.w.near(c.x, c.z).some(b => c.x > b.x0 - 2 && c.x < b.x1 + 2 && c.z > b.z0 - 2 && c.z < b.z1 + 2); }
  /** Chốt chặn đứng yên giữa đường: xe nằm ngang, chừa một khe. */
  block(x: number, z: number, alongX: boolean, gap: number) { for (const s of [-6.1, -.6, 4.9]) { const o = s + (gap > 0 ? -1.4 : 2.6); if (Math.abs(o - gap * 4.9) < 3.4) continue; const c = this.add(true); alongX ? c.place(x, z + o, 0) : c.place(x + o, z, Math.PI / 2); } }
  get active() { return this.on && this.alert ? this.cops.filter(c => !c.dead && !c.fixed && c.hunt).length : 0; }
  step(dt: number, p: Car, mass = 1) {
    if (!this.on) return; this.hide = Math.max(0, this.hide - dt); let see = this.relentless && !this.hide, close = 0; this.calm = Math.max(0, this.calm - dt);
    if (!this.alert) { this.bust = 0; if (!this.calm) for (const c of this.cops) if (!c.dead) { const why = this.spots(c, p, dt); if (why) { this.raise(p, why, c); break; } } }
    if (this.alert) {
      for (const c of this.cops) if (!c.dead) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < 9) close++; if (!this.hide && !c.fixed && (!see || !c.hunt) && (d < 14 || (d < this.sight && this.w.sees(c.x, c.z, p.x, p.z)))) { see = true; c.hunt = true; } }
      if (see) { this.lost = 0; this.evaded = false; Object.assign(this.seen, { x: p.x, z: p.z, vx: p.vx, vz: p.vz }); } else { this.lost += dt; if (this.lost > .6) { this.seen.vx *= 1 - dt; this.seen.vz *= 1 - dt; } if (this.lost < 2.2) { this.seen.x += this.seen.vx * dt; this.seen.z += this.seen.vz * dt; } if (this.lost >= this.cool) this.evaded = true; }
      if (this.patrol) this.escalate(dt, p, see);
      if (!this.foot) this.bust = close && !this.hide && p.speed < 4 ? Math.min(1, this.bust + dt / this.bustTime * (close > 1 ? 1 : .6)) : Math.max(0, this.bust - dt * .8);
    }
    this.cops.forEach((c, i) => {
      const S = this.w.near(c.x, c.z); if (c.dead) { c.dead += dt; c.step(dt, IDLE, S); if (c.dead > 9 && !c.fixed) { c.dead = 0; c.empty = false; c.hp = c.max; c.mend(); if (this.alert && c.hunt) this.bring(c, p); else this.park(c, p); } return; }
      c.board = Math.max(0, c.board - dt); if (c.fixed || c.out || c.board > 0) { c.step(dt, IDLE, S); return; }
      const T = this.seen; let d = Math.hypot(T.x - c.x, T.z - c.z), k: Input;
      if (!this.alert || !c.hunt) { let g = c.to && this.w.at(c.to); if (!g || Math.hypot(g[0] - c.x, g[1] - c.z) < 12) { const n = c.to ?? this.w.node(c.x, c.z); c.to = this.turn(n, c.to ? c.from : null); c.from = n; g = this.w.at(c.to); } const [x, z] = this.w.route(c.x, c.z, g[0], g[1]), a = Math.atan2(x - c.x, z - c.z), far = Math.hypot(x - c.x, z - c.z) > 16; d = 99; k = aim(c, x + (far ? Math.cos(a) * 1.3 : 0), z - (far ? Math.sin(a) * 1.3 : 0), 11.5); }
      else if (see || (this.lost < 3.2 && !c.goal)) { c.goal = null; const lead = Math.min(1.1, d / 45), side = (i % 3 - 1) * 2.7, ah = i % 4 === 0 ? 5 : 0, tx = T.x + T.vx * lead + Math.cos(p.yaw) * side + Math.sin(p.yaw) * ah, tz = T.z + T.vz * lead - Math.sin(p.yaw) * side + Math.cos(p.yaw) * ah; k = this.go(c, tx, tz, d < 8 && p.speed > 6 ? p.speed * .97 : Math.max(p.speed < 5 && d < 16 ? 5 : 9, Math.hypot(T.vx, T.vz) + Math.min(20, (d - 6) * .8)), true); }
      else { if (!c.goal || Math.hypot(c.goal[0] - c.x, c.goal[1] - c.z) < 14) { const n = this.w.node(T.x, T.z), q = () => Math.floor(this.r() * 3) - 1; c.goal = this.w.at([Math.max(0, Math.min(this.w.C.blocksX, n[0] + q())), Math.max(0, Math.min(this.w.C.blocksZ, n[1] + q()))]); } k = this.go(c, c.goal[0], c.goal[1], 16, false); }
      // Đã chặn được xe đang gần như đứng yên thì hãm lại vây quanh, không húc đẩy nữa.
      const dp = Math.hypot(p.x - c.x, p.z - c.z), pin = this.alert && c.hunt && see && p.speed < 9.5 && dp < 7.5; if (pin) { k = { gas: 0, brake: c.fwd > .6 ? 1 : 0, steer: 0, hand: true, nitro: false }; c.stuck = c.back = 0; }
      if (c.back > 0) { c.back -= dt; k = { gas: 0, brake: 1, steer: -k.steer, hand: false, nitro: false }; } else { c.stuck = c.speed < 1.5 && d > 9 ? c.stuck + dt : 0; if (c.stuck > 1.1) { c.back = 1; c.stuck = 0; } }
      c.step(dt, k, S); if (this.relentless && !this.foot && Math.hypot(p.x - c.x, p.z - c.z) > 150) this.bring(c, p);
    });
    for (let i = 0; i < this.cops.length; i++) { const c = this.cops[i], h = bump(p, c, mass, c.fixed ? .7 : .8); if (h > 3.5 && !c.dead) { this.hide = 0; /* húc xe họ là lộ */ this.raise(p, 'Bạn vừa húc xe cảnh sát!', c); this.hurt(c, h); } for (let j = i + 1; j < this.cops.length; j++) { const q = bump(c, this.cops[j]); if (q > 11) { this.hurt(c, q * .4); this.hurt(this.cops[j], q * .4); } } }
  }
  /** Càng đuổi lâu, càng hạ nhiều xe thì càng nhiều sao và càng đông xe nhập cuộc. Cắt đuôi xong thì cả đội về đi tuần. */
  private escalate(dt: number, p: Car, see: boolean) {
    if (this.evaded) { this.alert = this.evaded = false; this.calm = 3; this.bust = 0; this.note = 'Đã cắt đuôi cảnh sát'; for (const c of this.cops) { c.hunt = false; c.to = c.from = c.goal = null; } return; }
    this.hot += dt; this.level = Math.min(this.maxLevel, 1 + Math.floor(this.hot / 22 + this.downs / 4)); if (!see || (this.join -= dt) > 0 || this.active >= 1 + this.level * 2) return;
    this.join = 3; let b: Cop | null = null, m = 1e9; for (const c of this.cops) if (!c.hunt && !c.dead && !c.fixed) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < m) { m = d; b = c; } } if (b) { b.hunt = true; if (m > 230) this.bring(b, p); }
  }
  /** Hết trận đánh: xe có người bị gục thì nằm lại, xe còn người thì chờ họ lên xe. */
  settle(down: Set<Car>) { for (const c of this.cops) if (c.out) { c.out = false; if (!down.has(c)) c.board = 2.5; else if (!c.dead) { c.dead = .001; c.empty = true; } } }
  /** Xe này bị người chơi lấy mất: chiếc thay thế sẽ vào từ chỗ khác. */
  lose(car: Car) { const c = this.cops.find(c => c === car); if (c) { c.out = false; c.fixed = false; c.dead = 8.99; c.empty = true; } }
  private hurt(c: Cop, h: number) { if (c.dead || c.fixed) return; c.hp -= h; if (c.hp <= 0) { c.dead = .001; this.downs++; } }
  private go(c: Car, tx: number, tz: number, v: number, hunt: boolean) { const [x, z, see] = this.w.route(c.x, c.z, tx, tz), far = Math.hypot(x - c.x, z - c.z); return aim(c, x, z, see ? v : Math.min(hunt ? 99 : 16, Math.max(14, Math.sqrt(22 * Math.max(0, far - 6)) + 12))); }
  /** Gọi xe khác vào ở giao lộ phía sau người chơi. */
  private bring(c: Cop, p: Car) { let best: P2 | null = null, b = 1e9; for (let i = 0; i <= this.w.C.blocksX; i++) for (let j = 0; j <= this.w.C.blocksZ; j++) { const [x, z] = this.w.at([i, j]), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), f = (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (d + .01), s = Math.abs(d - 92) + (f > -.2 ? 90 : 0) + this.r() * 25; if (d > 70 && s < b) { b = s; best = [x, z]; } } if (best) c.place(best[0] + (this.r() - .5) * 7, best[1] + (this.r() - .5) * 7, Math.atan2(p.x - best[0], p.z - best[1])); c.goal = null; }
}
const IDLE: Input = { gas: 0, brake: 0, steer: 0, hand: true, nitro: false };
