import type { Rect } from './world';
export type Input = { gas: number; brake: number; steer: number; hand: boolean; nitro: boolean };
/** Mô hình lái kiểu arcade: lực dọc, độ bám ngang, trượt bằng phanh tay. Không phụ thuộc phần dựng hình. */
export class Car {
  x = 0; z = 0; yaw = 0; vx = 0; vz = 0; steer = 0; spin = 0; pitch = 0; roll = 0; nitro = 1; slip = 0; hit = 0; braking = 0; boosting = false; on = true;
  /** Hư hại để vẽ móp méo: đầu, đuôi, sườn +x, sườn -x (0..1), và từng vết móp trong toạ độ xe. */
  dmg = [0, 0, 0, 0]; dents: { x: number; z: number; nx: number; nz: number; k: number }[] = []; /** cú va mới nhất chưa vẽ mảnh văng */ bang: { x: number; z: number; k: number } | null = null;
  constructor(public t: any, public len = 4.6, public wid = 2) {}
  get fwd() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); } get speed() { return Math.hypot(this.vx, this.vz); }
  place(x: number, z: number, yaw: number) { this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = this.steer = this.slip = 0; }
  mend() { this.dmg = [0, 0, 0, 0]; this.dents = []; this.bang = null; }
  /** Ghi một cú va: (wx, wz) chỗ chạm, (nx, nz) hướng bị đẩy, v tốc độ va theo m/s. */
  crash(wx: number, wz: number, nx: number, nz: number, v: number) {
    if (v < 3.5) return; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), X = wx - this.x, Z = wz - this.z, x = Math.max(-this.wid / 2, Math.min(this.wid / 2, X * c - Z * s)), z = Math.max(-this.len / 2, Math.min(this.len / 2, X * s + Z * c)), dx = nx * c - nz * s, dz = nx * s + nz * c, k = Math.min(.3, .03 + (v - 3) * .015), D = this.dmg;
    D[0] = Math.min(1, D[0] + Math.max(0, -dz) * k * 1.7); D[1] = Math.min(1, D[1] + Math.max(0, dz) * k * 1.7); D[2] = Math.min(1, D[2] + Math.max(0, -dx) * k * 1.7); D[3] = Math.min(1, D[3] + Math.max(0, dx) * k * 1.7);
    const o = this.dents.find(q => Math.hypot(q.x - x, q.z - z) < .6); if (o) o.k = Math.min(.4, o.k + k * .5); else { if (this.dents.length >= 12) this.dents.splice(this.dents.reduce((m, q, i, a) => q.k < a[m].k ? i : m, 0), 1); this.dents.push({ x, z, nx: dx, nz: dz, k }); } if (!this.bang || this.bang.k < k) this.bang = { x: wx, z: wz, k };
  }
  step(dt: number, i: Input, solids: Rect[]) {
    const t = this.t, s = Math.sin(this.yaw), c = Math.cos(this.yaw); let f = this.vx * s + this.vz * c, l = this.vx * c - this.vz * s; const f0 = f;
    this.steer += (i.steer * .55 - this.steer) * Math.min(1, dt * 7); this.boosting = i.nitro && this.nitro > .02 && i.gas > 0 && t.nitroAccel > 0; this.nitro = Math.min(1, Math.max(0, this.nitro + (this.boosting ? -dt / t.nitroTime : dt * t.nitroFill)));
    const top = t.topSpeed * (this.boosting ? 1.18 : 1), pw = Math.max(0, 1 - Math.max(0, f) / top); f += i.gas * (t.accel * Math.pow(pw, .55) + (this.boosting ? t.nitroAccel * pw : 0)) * dt;
    this.braking = 0; if (i.brake > 0) { if (f > .5) { f -= i.brake * t.brake * dt; this.braking = 1; } else f = Math.max(-t.reverse * 1.6, f - i.brake * t.reverse * dt); } if (i.hand) f -= Math.sign(f) * Math.min(Math.abs(f), 7 * dt);
    f -= Math.sign(f) * Math.min(Math.abs(f), (t.roll + t.drag * f * f) * dt * (i.gas > 0 ? .4 : 4)); 
    const a = Math.abs(f), grip = i.hand ? t.driftGrip : t.grip, turn = this.steer / .55 * (t.steerHigh + (t.steer - t.steerHigh) * Math.exp(-a / 17)) * Math.min(1, a / 6) * Math.sign(f) * (i.hand ? 1.45 : 1);
    this.yaw += turn * dt; l += -turn * f * dt * .75; const kill = Math.exp(-grip * dt); l *= kill; this.slip = Math.abs(l);
    const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw); this.vx = f * s2 + l * c2; this.vz = f * c2 - l * s2; this.x += this.vx * dt; this.z += this.vz * dt; this.spin += f * dt / .36;
    const acc = (f - f0) / Math.max(dt, .001); this.pitch += (Math.max(-.035, Math.min(.035, -acc * .0016)) - this.pitch) * Math.min(1, dt * 6); this.roll += (Math.max(-.06, Math.min(.06, turn * f * .0022)) - this.roll) * Math.min(1, dt * 6);
    this.hit = Math.max(0, this.hit - dt * 3); for (const [o, r] of [[this.len * .32, 1.05], [-this.len * .32, 1.05]] as const) this.wall(o, r, solids);
  }
  /** Xe là hai hình tròn trước sau; đẩy ra khỏi nhà và mất tốc độ theo hướng va. */
  private wall(o: number, r: number, solids: Rect[]) { const sx = Math.sin(this.yaw) * o, sz = Math.cos(this.yaw) * o; for (const b of solids) { const px = this.x + sx, pz = this.z + sz; if (px < b.x0 - r || px > b.x1 + r || pz < b.z0 - r || pz > b.z1 + r) continue; const qx = Math.max(b.x0, Math.min(b.x1, px)), qz = Math.max(b.z0, Math.min(b.z1, pz)); let nx = px - qx, nz = pz - qz, d = Math.hypot(nx, nz); if (d > r) continue;
      if (d < 1e-4) { const e = [px - b.x0, b.x1 - px, pz - b.z0, b.z1 - pz], k = e.indexOf(Math.min(...e)); nx = k === 0 ? -1 : k === 1 ? 1 : 0; nz = k === 2 ? -1 : k === 3 ? 1 : 0; d = -e[k]; } else { nx /= d; nz /= d; } this.x += nx * (r - d); this.z += nz * (r - d); this.push(nx, nz, o, qx, qz); } }
  push(nx: number, nz: number, o: number, qx = this.x, qz = this.z) { const vn = this.vx * nx + this.vz * nz; if (vn >= 0) return; this.crash(qx, qz, nx, nz, -vn); this.vx -= nx * vn * 1.25; this.vz -= nz * vn * 1.25; const k = Math.max(.75, 1 + vn * .012); this.vx *= k; this.vz *= k; this.hit = Math.max(this.hit, Math.min(1, -vn / 16)); const tq = Math.sin(this.yaw) * nz - Math.cos(this.yaw) * nx; this.yaw -= tq * Math.sign(o) * Math.min(.05, -vn * .004); }
}
/** Va chạm giữa hai xe, trả về độ mạnh. */
export function bump(a: Car, b: Car, ma = 1, mb = 1) { const X = a.x - b.x, Z = a.z - b.z; if (X * X + Z * Z > 64) return 0; let hit = 0; for (const oa of [a.len * .27, -a.len * .27]) for (const ob of [b.len * .27, -b.len * .27]) { const ax = a.x + Math.sin(a.yaw) * oa, az = a.z + Math.cos(a.yaw) * oa, bx = b.x + Math.sin(b.yaw) * ob, bz = b.z + Math.cos(b.yaw) * ob; let nx = ax - bx, nz = az - bz; const d = Math.hypot(nx, nz), r = (a.wid + b.wid) * .54; if (d >= r || d < 1e-4) continue; nx /= d; nz /= d; const p = r - d, k = mb / (ma + mb); a.x += nx * p * k; a.z += nz * p * k; b.x -= nx * p * (1 - k); b.z -= nz * p * (1 - k); const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn < 0) { const j = -vn * 1.2; a.vx += nx * j * k; a.vz += nz * j * k; b.vx -= nx * j * (1 - k); b.vz -= nz * j * (1 - k); hit = Math.max(hit, -vn); if (vn < -3.5) { const wx = ax - nx * a.wid * .54, wz = az - nz * a.wid * .54; a.crash(wx, wz, nx, nz, -vn * k * 1.6); b.crash(wx, wz, -nx, -nz, -vn * (1 - k) * 1.6); } } } if (hit > 1) { a.hit = Math.max(a.hit, Math.min(1, hit / 16)); b.hit = Math.max(b.hit, Math.min(1, hit / 16)); } return hit; }
/** Lái bot tới một điểm, tự giảm tốc khi phải cua gắt. */
export function aim(c: Car, x: number, z: number, want: number): Input { const a = Math.atan2(x - c.x, z - c.z); let d = a - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const v = c.fwd, lim = Math.abs(d) > .5 ? Math.min(want, 13) : Math.abs(d) > .22 ? Math.min(want, 24) : want; return { gas: v < lim ? 1 : 0, brake: v > lim + 3 ? 1 : 0, steer: Math.max(-1, Math.min(1, d * 2.6)), hand: Math.abs(d) > 1.1 && v > 14, nitro: false }; }
