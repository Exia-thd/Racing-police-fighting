/** Thế giới thuần số liệu: lưới phố, nhà, container, tìm đường, đường nhìn. Không dính tới phần dựng hình. */
export type Rect = { x0: number; x1: number; z0: number; z1: number; /** nhà xoay chéo: tâm, hướng, nửa rộng, nửa sâu */ o?: { x: number; z: number; yaw: number; w: number; d: number } };
export type P2 = [number, number];
const NONE: Rect[] = [];
export const rng = (s: number) => () => { s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0; return ((s ^ s >>> 14) >>> 0) / 4294967296; };
export class World {
  solids: Rect[] = []; walls: Rect[] = []; boxes: { x: number; z: number; long: boolean; stack: number; hue: number }[] = []; bounds: Rect; /** chỗ phố đi ra khỏi map, chặn bằng dải phân cách */ gaps: { x: number; z: number; alongX: boolean }[] = []; private lot = new Set<string>(); private tow = new Set<string>();
  constructor(public C: any) {
    this.bounds = { x0: 0, x1: 0, z0: 0, z1: 0 }; if (C.land) return; // thế giới mở tự dựng lấy, xem land.ts
    const r = rng(C.seed * 7 + 3); for (const [i, j] of C.lots) this.lot.add(i + ',' + j); for (const [i, j] of C.towers) this.tow.add(i + ',' + j);
    this.bounds = { x0: -C.blocksX * C.pitchX / 2 - 12, x1: C.blocksX * C.pitchX / 2 + 12, z0: -C.blocksZ * C.pitchZ / 2 - 12, z1: C.blocksZ * C.pitchZ / 2 + 12 };
    for (let i = -1; i <= C.blocksX; i++) for (let j = -1; j <= C.blocksZ; j++) { const cx = this.cx(i), cz = this.cz(j);
      if (this.kind(i, j) !== 'lot') { const b = { x0: cx - C.buildX / 2, x1: cx + C.buildX / 2, z0: cz - C.buildZ / 2, z1: cz + C.buildZ / 2 }; this.solids.push(b); this.walls.push(b); continue; }
      // Bãi container: chừa lối 10 m quanh tim ô theo cả hai chiều để chạy cắt qua.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) { if (r() < .22) continue; const x = cx + sx * (9.5 + k * 8.6), z = cz + sz * (9.5 + (k % 2) * 6.5), long = r() < .5; if (this.boxes.some(b => Math.abs(b.x - x) < 7.6 && Math.abs(b.z - z) < 6.2)) continue; this.boxes.push({ x, z, long, stack: r() < .4 ? 2 : 1, hue: r() }); const w = long ? 3.05 : 1.22, d = long ? 1.22 : 3.05; this.solids.push({ x0: x - w, x1: x + w, z0: z - d, z1: z + d }); } }
    const hx = C.blocksX * C.pitchX / 2 + 14, hz = C.blocksZ * C.pitchZ / 2 + 14; for (let i = 0; i <= C.blocksX; i++) for (const s of [-1, 1]) this.gaps.push({ x: this.roadX(i), z: s * hz, alongX: false }); for (let j = 0; j <= C.blocksZ; j++) for (const s of [-1, 1]) this.gaps.push({ x: s * hx, z: this.roadZ(j), alongX: true });
    for (const g of this.gaps) this.solids.push({ x0: g.x - (g.alongX ? .4 : 13), x1: g.x + (g.alongX ? .4 : 13), z0: g.z - (g.alongX ? 13 : .4), z1: g.z + (g.alongX ? 13 : .4) });
    // Chia ô để mỗi xe chỉ xét vật cản quanh nó, map lớn vẫn nhẹ.
    for (const b of this.solids) this.file(b);
  }
  protected file(b: Rect) { for (let i = Math.floor((b.x0 - 4) / 30); i <= Math.floor((b.x1 + 4) / 30); i++) for (let j = Math.floor((b.z0 - 4) / 30); j <= Math.floor((b.z1 + 4) / 30); j++) { const k = i * 4096 + j, l = this.cell.get(k); l ? l.push(b) : this.cell.set(k, [b]); } }
  /** Độ cao mặt đất; phố ô vuông thì phẳng. */ ground(_x: number, _z: number) { return 0; }
  /** Giao lộ bất kỳ, các giao lộ nối thẳng với n, mọi giao lộ, và một giao lộ quanh n. */
  any(r: () => number): P2 { return [Math.floor(r() * (this.C.blocksX + 1)), Math.floor(r() * (this.C.blocksZ + 1))]; }
  links(n: P2): P2[] { const { C } = this; return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as P2[]).map(d => [n[0] + d[0], n[1] + d[1]] as P2).filter(q => q[0] >= 0 && q[1] >= 0 && q[0] <= C.blocksX && q[1] <= C.blocksZ); }
  all(): P2[] { const o: P2[] = []; for (let i = 0; i <= this.C.blocksX; i++) for (let j = 0; j <= this.C.blocksZ; j++) o.push([i, j]); return o; }
  around(n: P2, r: () => number): P2 { const q = () => Math.floor(r() * 3) - 1; return [Math.max(0, Math.min(this.C.blocksX, n[0] + q())), Math.max(0, Math.min(this.C.blocksZ, n[1] + q()))]; }
  private cell = new Map<number, Rect[]>(); near(x: number, z: number): Rect[] { return this.cell.get(Math.floor(x / 30) * 4096 + Math.floor(z / 30)) ?? NONE; }
  cx(i: number) { return (i - this.C.blocksX / 2 + .5) * this.C.pitchX; } cz(j: number) { return (j - this.C.blocksZ / 2 + .5) * this.C.pitchZ; }
  roadX(i: number) { return (i - this.C.blocksX / 2) * this.C.pitchX; } roadZ(j: number) { return (j - this.C.blocksZ / 2) * this.C.pitchZ; }
  kind(i: number, j: number): 'lot' | 'tower' | 'build' { const k = i + ',' + j; return this.lot.has(k) ? 'lot' : this.tow.has(k) ? 'tower' : 'build'; }
  /** Giao lộ gần nhất. */
  node(x: number, z: number): P2 { const { C } = this, n = (v: number, p: number, m: number) => Math.max(0, Math.min(m, Math.round(v / p + m / 2))); return [n(x, C.pitchX, C.blocksX), n(z, C.pitchZ, C.blocksZ)]; }
  at(n: P2): P2 { return [this.roadX(n[0]), this.roadZ(n[1])]; }
  /** Đoạn thẳng có bị nhà chắn không. Tháp và nhà chắn, container thì không. */
  sees(ax: number, az: number, bx: number, bz: number) { const dx = bx - ax, dz = bz - az, X0 = Math.min(ax, bx), X1 = Math.max(ax, bx), Z0 = Math.min(az, bz), Z1 = Math.max(az, bz); for (const b of this.walls) { if (b.x1 < X0 || b.x0 > X1 || b.z1 < Z0 || b.z0 > Z1) continue; let t0 = 0, t1 = 1; for (let k = 0; k < 2; k++) { const p = k ? az : ax, d = k ? dz : dx, lo = k ? b.z0 : b.x0, hi = k ? b.z1 : b.x1; if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) { t1 = -1; break; } continue; } const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t1 > t0 + 1e-4) return false; } return true; }
  /** Điểm kế tiếp trên lưới đường để tới gần (tx, tz); giá trị thứ ba: đã thấy đích trên cùng con đường. */
  route(x: number, z: number, tx: number, tz: number): [number, number, boolean] {
    const W = this.C.road / 2 + 2.2, a = this.node(x, z), b = this.node(tx, tz), [cx, cz] = this.at(a), [px, pz] = this.at(b), onX = Math.abs(x - cx) < W, onZ = Math.abs(z - cz) < W, tX = Math.abs(tx - px) < W, tZ = Math.abs(tz - pz) < W;
    if ((onX && tX && cx === px) || (onZ && tZ && cz === pz) || (Math.hypot(tx - x, tz - z) < 60 && this.sees(x, z, tx, tz))) return [tx, tz, true];
    if (onX && onZ) return Math.abs(px - cx) > Math.abs(pz - cz) || pz === cz ? [px, cz, false] : [cx, pz, false];
    if (onX) return [cx, tZ ? pz : this.roadZ(Math.max(0, Math.min(this.C.blocksZ, tz > z ? Math.ceil(z / this.C.pitchZ + this.C.blocksZ / 2) : Math.floor(z / this.C.pitchZ + this.C.blocksZ / 2)))), false];
    if (onZ) return [tX ? px : this.roadX(Math.max(0, Math.min(this.C.blocksX, tx > x ? Math.ceil(x / this.C.pitchX + this.C.blocksX / 2) : Math.floor(x / this.C.pitchX + this.C.blocksX / 2)))), cz, false];
    return [cx, cz, false];
  }
  /** Lộ trình ngẫu nhiên n giao lộ, không quay đầu, hạn chế đi lại chỗ cũ. */
  walk(r: () => number, n: number, from?: P2): P2[] { const { C } = this, p: P2[] = [from ?? [Math.floor(r() * (C.blocksX + 1)), Math.floor(r() * (C.blocksZ + 1))]], seen = new Map<string, number>(); let pd: P2 = [0, 0];
    while (p.length < n) { const [i, j] = p[p.length - 1], opt = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as P2[]).filter(d => !(d[0] === -pd[0] && d[1] === -pd[1] && (pd[0] || pd[1])) && i + d[0] >= 0 && i + d[0] <= C.blocksX && j + d[1] >= 0 && j + d[1] <= C.blocksZ).map(d => ({ d, w: r() + (seen.get([i + d[0], j + d[1]].join()) ?? 0) * 1.2 - (d[0] === pd[0] && d[1] === pd[1] ? .4 : 0) })).sort((a, b) => a.w - b.w); pd = opt[0].d; const q: P2 = [i + pd[0], j + pd[1]]; seen.set(q.join(), (seen.get(q.join()) ?? 0) + 1); p.push(q); } return p; }
}
