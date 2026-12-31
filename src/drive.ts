import type { Rect } from './world';
export type Input = { gas: number; brake: number; steer: number; hand: boolean; nitro: boolean; /** người chơi lái: bám đường và drift kiểu arcade; xe máy điều khiển thì không */ arcade?: boolean };
/** Đang drift: hướng rẽ (1 trái, -1 phải), đã được bao lâu, nitro kiếm được; out là thời gian đã thôi giữ. */
export type Drift = { dir: number; t: number; gain: number; out: number };
/** Mô hình lái kiểu arcade: lực dọc, độ bám ngang, trượt bằng phanh tay. Không phụ thuộc phần dựng hình. */
export class Car {
  x = 0; z = 0; yaw = 0; vx = 0; vz = 0; steer = 0; spin = 0; pitch = 0; roll = 0; nitro = 1; slip = 0; hit = 0; braking = 0; boosting = false; on = true;
  /** Hư hại để vẽ móp méo: đầu, đuôi, sườn +x, sườn -x (0..1), và từng vết móp trong toạ độ xe. */
  dmg = [0, 0, 0, 0]; dents: { x: number; z: number; nx: number; nz: number; k: number }[] = []; /** cú va mới nhất chưa vẽ mảnh văng */ bang: { x: number; z: number; k: number } | null = null;
  /** Địa hình: độ cao, vận tốc đứng, độ dốc dọc và ngang. Phố ô vuông thì không có ground nên luôn phẳng. */
  y = 0; vy = 0; tp = 0; tr = 0; air = false; ground: ((x: number, z: number) => number) | null = null;
  constructor(public t: any, public len = 4.6, public wid = 2) {}
  get fwd() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); } get speed() { return Math.hypot(this.vx, this.vz); }
  drift: Drift | null = null; /** cú drift vừa xong, để hiện chữ và phát tiếng */ drifted: { t: number; gain: number } | null = null; kick = 0; private held = false;
  /** Góc thân xe lệch so với hướng đang trượt tới. */
  get angle() { if (this.speed < 2) return 0; const a = this.yaw - Math.atan2(this.vx, this.vz); return Math.atan2(Math.sin(a), Math.cos(a)); }
  place(x: number, z: number, yaw: number) { this.drift = null; this.kick = 0; this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = this.steer = this.slip = 0; if (this.ground) { this.y = this.ground(x, z); this.vy = 0; this.air = false; this.tilt(1); } }
  /** Nghiêng theo mặt đất dưới bốn bánh; trả về độ cao mặt đất dưới xe. */
  private tilt(k: number) { const g = this.ground!, s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = g(this.x + s * 1.4, this.z + c * 1.4), b = g(this.x - s * 1.4, this.z - c * 1.4), l = g(this.x + c * .8, this.z - s * .8), r = g(this.x - c * .8, this.z + s * .8); this.tp += (Math.atan2(f - b, 2.8) - this.tp) * k; this.tr += (Math.atan2(l - r, 1.6) - this.tr) * k; return (f + b) / 2; }
  /** Bám mặt đất, qua gờ dốc nhanh thì bay lên rồi rơi xuống. */
  private settle(dt: number) { this.vy -= 20 * dt; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), y = this.y + this.vy * dt, g = this.ground!(this.x, this.z); this.air = y > g + .22; if (y > g + .02) { this.y = y; if (!this.air) this.tilt(Math.min(1, dt * 12)); return; } if (this.vy < -7) this.hit = Math.max(this.hit, Math.min(.5, -this.vy / 40)); this.y = g; this.tilt(Math.min(1, dt * 12)); this.vy = Math.max(-25, Math.min(14, (this.vx * s + this.vz * c) * Math.tan(this.tp))); }
  mend() { this.dmg = [0, 0, 0, 0]; this.dents = []; this.bang = null; }
  /** Ghi một cú va: (wx, wz) chỗ chạm, (nx, nz) hướng bị đẩy, v tốc độ va theo m/s. */
  crash(wx: number, wz: number, nx: number, nz: number, v: number) {
    if (v < 3.5) return; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), X = wx - this.x, Z = wz - this.z, x = Math.max(-this.wid / 2, Math.min(this.wid / 2, X * c - Z * s)), z = Math.max(-this.len / 2, Math.min(this.len / 2, X * s + Z * c)), dx = nx * c - nz * s, dz = nx * s + nz * c, k = Math.min(.3, .03 + (v - 3) * .015), D = this.dmg;
    D[0] = Math.min(1, D[0] + Math.max(0, -dz) * k * 1.7); D[1] = Math.min(1, D[1] + Math.max(0, dz) * k * 1.7); D[2] = Math.min(1, D[2] + Math.max(0, -dx) * k * 1.7); D[3] = Math.min(1, D[3] + Math.max(0, dx) * k * 1.7);
    const o = this.dents.find(q => Math.hypot(q.x - x, q.z - z) < .6); if (o) o.k = Math.min(.4, o.k + k * .5); else { if (this.dents.length >= 12) this.dents.splice(this.dents.reduce((m, q, i, a) => q.k < a[m].k ? i : m, 0), 1); this.dents.push({ x, z, nx: dx, nz: dz, k }); } if (!this.bang || this.bang.k < k) this.bang = { x: wx, z: wz, k };
  }
  step(dt: number, i: Input, solids: Rect[]) {
    if (this.air) i = { ...i, gas: 0, brake: 0, steer: i.steer * .2, hand: false, nitro: false, arcade: false };
    if (i.arcade && this.slide(dt, i)) { this.touch(dt, solids); return; }
    const t = this.t, s = Math.sin(this.yaw), c = Math.cos(this.yaw); let f = this.vx * s + this.vz * c, l = this.vx * c - this.vz * s; const f0 = f; if (this.ground && !this.air && (Math.abs(f) > .4 || Math.abs(this.tp) > .22)) f -= Math.sin(this.tp) * 9.8 * dt;
    this.steer += (i.steer * .55 - this.steer) * Math.min(1, dt * (i.arcade ? i.steer ? 8 : 13 : 7)); /* thả phím thì tay lái về giữa nhanh hơn, xe đi thẳng ngay */ this.boosting = i.nitro && this.nitro > .02 && i.gas > 0 && t.nitroAccel > 0; this.nitro = Math.min(1, Math.max(0, this.nitro + (this.boosting ? -dt / t.nitroTime : dt * t.nitroFill)));
    const top = t.topSpeed * (this.boosting ? 1.18 : 1), pw = Math.max(0, 1 - Math.max(0, f) / top); f += i.gas * (t.accel * Math.pow(pw, .55) + (this.boosting ? t.nitroAccel * pw : 0)) * dt; if (this.kick > 0) { this.kick -= dt; f += 11 * dt; }
    this.braking = 0; if (i.brake > 0) { if (f > .5) { f -= i.brake * t.brake * dt; this.braking = 1; } else f = Math.max(-t.reverse * 1.6, f - i.brake * t.reverse * dt); } if (i.hand) f -= Math.sign(f) * Math.min(Math.abs(f), 7 * dt);
    f -= Math.sign(f) * Math.min(Math.abs(f), (t.roll + t.drag * f * f) * dt * (i.gas > 0 ? .4 : 4)); 
    const a = Math.abs(f), grip = this.air ? .1 : i.hand ? t.driftGrip : i.arcade ? 7 : t.grip, turn = this.steer / .55 * (t.steerHigh + (t.steer - t.steerHigh) * Math.exp(-a / 17)) * Math.min(1, a / 6) * Math.sign(f) * (i.hand ? 1.45 : 1);
    this.yaw += turn * dt; l += -turn * f * dt * .75; const kill = Math.exp(-grip * dt), l0 = l; l *= kill; if (i.arcade && !i.hand && f > 4) f = Math.sqrt(f * f + (l0 * l0 - l * l) * .9); /* độ trượt chuyển thành đà tới, xe vọt theo mũi */ this.slip = Math.abs(l);
    const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw); this.vx = f * s2 + l * c2; this.vz = f * c2 - l * s2; this.x += this.vx * dt; this.z += this.vz * dt; this.spin += f * dt / .36;
    const acc = (f - f0) / Math.max(dt, .001); this.pitch += (Math.max(-.035, Math.min(.035, -acc * .0016)) - this.pitch) * Math.min(1, dt * 6); this.roll += (Math.max(-.06, Math.min(.06, turn * f * .0022)) - this.roll) * Math.min(1, dt * 6);
    this.touch(dt, solids);
  }
  private touch(dt: number, solids: Rect[]) { this.hit = Math.max(0, this.hit - dt * 3); for (const [o, r] of [[this.len * .32, 1.05], [-this.len * .32, 1.05]] as const) this.wall(o, r, solids); if (this.ground) this.settle(dt);
  }
  /** Drift: đang chạy nhanh, vừa rẽ vừa chạm phanh (Space hoặc S) thì đuôi văng ra và giữ nguyên góc trượt.
   *  Bẻ thêm vào trong thì cua gắt, bẻ ngược thì cua rộng. Thả phím rẽ hoặc bẻ ngược hẳn thì xe bám lại và vọt đi. Trả về true nếu bước này do drift lo. */
  private slide(dt: number, i: Input) {
    const t = this.t, tap = (i.hand || i.brake > 0 && i.gas > 0), v0 = this.speed, S = Math.sin, C = Math.cos; if (!this.drift) { if (tap && !this.held && this.fwd > 12 && Math.abs(i.steer) > .3 || i.hand && this.fwd > 12 && Math.abs(i.steer) > .3) this.drift = { dir: Math.sign(i.steer), t: 0, gain: 0, out: 0 }; this.held = tap; if (!this.drift) return false; } this.held = tap;
    const D = this.drift!; if (i.hand && i.steer * D.dir < -.3 && D.t > .2) { D.dir = -D.dir; D.out = 0; } /* Space kèm phím ngược: lật sang drift bên kia, giữ nguyên chuỗi */ const inn = i.steer * D.dir; D.t += dt; const quit = !i.hand && (inn < -.3 && D.t > .25 || Math.abs(inn) < .3 || i.gas <= 0); D.out = quit ? D.out + dt : 0;
    if (v0 < 8 || this.hit > .45 || D.out > (inn < -.3 ? .42 : .22)) { if (D.t > .55) { this.kick = Math.min(.9, D.t * .35); this.drifted = { t: D.t, gain: D.gain }; } this.drift = null; this.steer = i.steer * .3; return false; }
    // Hướng trượt tới tự cong theo cua; thân xe quay thêm một góc vào trong.
    let h = Math.atan2(this.vx, this.vz); const want = D.dir * Math.max(.16, .46 + inn * .24 + (i.hand ? .10 : 0)), b = this.angle, nb = b + (want - b) * Math.min(1, dt * 4.6), turn = D.dir * (.28 + 1.55 * Math.exp(-v0 / 42)) * Math.max(.12, .72 + inn * .52) * Math.min(1, D.t * 3 + .35); h += turn * dt;
    this.boosting = i.nitro && this.nitro > .02 && t.nitroAccel > 0; const top = t.topSpeed * (this.boosting ? 1.1 : .86), pw = Math.max(0, 1 - v0 / top), got = t.nitroFill * 3.4 * Math.min(1, Math.abs(b) / .4) * dt, n0 = this.nitro; this.nitro = Math.min(1, Math.max(0, this.nitro + got - (this.boosting ? dt / t.nitroTime : 0))); if (t.nitroAccel > 0) D.gain += Math.max(0, this.nitro - n0);
    let v = v0 + i.gas * (t.accel * Math.pow(pw, .55) + (this.boosting ? t.nitroAccel * pw : 0)) * dt - (6 + t.drag * v0 * v0 + (i.hand ? 3.2 : 0) + (i.gas > 0 ? 0 : 7)) * dt; if (this.ground) v -= S(this.tp) * 9.8 * dt; v = Math.max(0, v);
    this.yaw = h + nb; this.vx = S(h) * v; this.vz = C(h) * v; this.x += this.vx * dt; this.z += this.vz * dt; this.slip = Math.abs(S(nb)) * v; this.spin += v * dt / .36; this.braking = 0; this.steer += (-nb * .75 - this.steer) * Math.min(1, dt * 9); /* bánh trước trả lái */
    this.pitch += (0 - this.pitch) * Math.min(1, dt * 6); this.roll += (Math.max(-.075, Math.min(.075, turn * v * .0024)) - this.roll) * Math.min(1, dt * 6); return true;
  }
  /** Xe là hai hình tròn trước sau; đẩy ra khỏi nhà và mất tốc độ theo hướng va. */
  private wall(o: number, r: number, solids: Rect[]) { const sx = Math.sin(this.yaw) * o, sz = Math.cos(this.yaw) * o; for (const b of solids) { const px = this.x + sx, pz = this.z + sz; if (px < b.x0 - r || px > b.x1 + r || pz < b.z0 - r || pz > b.z1 + r) continue; if (b.o) { this.slab(b.o, px, pz, o, r); continue; } const qx = Math.max(b.x0, Math.min(b.x1, px)), qz = Math.max(b.z0, Math.min(b.z1, pz)); let nx = px - qx, nz = pz - qz, d = Math.hypot(nx, nz); if (d > r) continue;
      if (d < 1e-4) { const e = [px - b.x0, b.x1 - px, pz - b.z0, b.z1 - pz], k = e.indexOf(Math.min(...e)); nx = k === 0 ? -1 : k === 1 ? 1 : 0; nz = k === 2 ? -1 : k === 3 ? 1 : 0; d = -e[k]; } else { nx /= d; nz /= d; } this.x += nx * (r - d); this.z += nz * (r - d); this.push(nx, nz, o, qx, qz); } }
  /** Nhà xoay chéo: tính trong hệ trục của nhà rồi xoay hướng đẩy về. */
  private slab(b: NonNullable<Rect['o']>, px: number, pz: number, o: number, r: number) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), X = px - b.x, Z = pz - b.z, u = X * c - Z * s, v = X * s + Z * c, qu = Math.max(-b.w, Math.min(b.w, u)), qv = Math.max(-b.d, Math.min(b.d, v)); let nu = u - qu, nv = v - qv, d = Math.hypot(nu, nv); if (d > r) return; if (d < 1e-4) { const eu = b.w - Math.abs(u), ev = b.d - Math.abs(v); nu = eu < ev ? Math.sign(u) || 1 : 0; nv = eu < ev ? 0 : Math.sign(v) || 1; d = -Math.min(eu, ev); } else { nu /= d; nv /= d; } const nx = nu * c + nv * s, nz = -nu * s + nv * c; this.x += nx * (r - d); this.z += nz * (r - d); this.push(nx, nz, o, b.x + qu * c + qv * s, b.z - qu * s + qv * c); }
  push(nx: number, nz: number, o: number, qx = this.x, qz = this.z) { const vn = this.vx * nx + this.vz * nz; if (vn >= 0) return; this.crash(qx, qz, nx, nz, -vn); this.vx -= nx * vn * 1.25; this.vz -= nz * vn * 1.25; const k = Math.max(.75, 1 + vn * .012); this.vx *= k; this.vz *= k; this.hit = Math.max(this.hit, Math.min(1, -vn / 16)); const tq = Math.sin(this.yaw) * nz - Math.cos(this.yaw) * nx; this.yaw -= tq * Math.sign(o) * Math.min(.05, -vn * .004); }
}
/** Va chạm giữa hai xe, trả về độ mạnh. */
export function bump(a: Car, b: Car, ma = 1, mb = 1) { const X = a.x - b.x, Z = a.z - b.z; if (X * X + Z * Z > 64) return 0; let hit = 0; for (const oa of [a.len * .27, -a.len * .27]) for (const ob of [b.len * .27, -b.len * .27]) { const ax = a.x + Math.sin(a.yaw) * oa, az = a.z + Math.cos(a.yaw) * oa, bx = b.x + Math.sin(b.yaw) * ob, bz = b.z + Math.cos(b.yaw) * ob; let nx = ax - bx, nz = az - bz; const d = Math.hypot(nx, nz), r = (a.wid + b.wid) * .54; if (d >= r || d < 1e-4) continue; nx /= d; nz /= d; const p = r - d, k = mb / (ma + mb); a.x += nx * p * k; a.z += nz * p * k; b.x -= nx * p * (1 - k); b.z -= nz * p * (1 - k); const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn < 0) { const j = -vn * 1.2; a.vx += nx * j * k; a.vz += nz * j * k; b.vx -= nx * j * (1 - k); b.vz -= nz * j * (1 - k); hit = Math.max(hit, -vn); if (vn < -3.5) { const wx = ax - nx * a.wid * .54, wz = az - nz * a.wid * .54; a.crash(wx, wz, nx, nz, -vn * k * 1.6); b.crash(wx, wz, -nx, -nz, -vn * (1 - k) * 1.6); } } } if (hit > 1) { a.hit = Math.max(a.hit, Math.min(1, hit / 16)); b.hit = Math.max(b.hit, Math.min(1, hit / 16)); } return hit; }
/** Lái bot tới một điểm, tự giảm tốc khi phải cua gắt. */
export function aim(c: Car, x: number, z: number, want: number): Input { const a = Math.atan2(x - c.x, z - c.z); let d = a - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const v = c.fwd, lim = Math.abs(d) > .5 ? Math.min(want, 13) : Math.abs(d) > .22 ? Math.min(want, 24) : want; return { gas: v < lim ? 1 : 0, brake: v > lim + 3 ? 1 : 0, steer: Math.max(-1, Math.min(1, d * 2.6)), hand: Math.abs(d) > 1.1 && v > 14, nitro: false }; }
