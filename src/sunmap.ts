import * as T from 'three';
import { CELL, GRID, SIZE, type Land } from './land';
/** Bóng nắng toàn map, tính một lần khi mở map. Mỗi ô giữ độ cao mà dưới nó là bóng râm: kênh đỏ do núi, kênh xanh lá do núi và nhà.
 *  Quét từ phía mặt trời xuống nên chỉ tốn một lượt qua lưới. Bóng gần vẫn do bản đồ bóng nét của Stage lo. */
export function sunHeights(w: Land, sun: T.Vector3) {
  const N = GRID, B = Float32Array.from(w.H), A = new Float32Array(N * N), Z = new Float32Array(N * N), at = (v: number) => (v + SIZE / 2) / CELL;
  for (const l of w.lots) { const s = Math.sin(l.yaw), c = Math.cos(l.yaw), R = Math.hypot(l.w, l.d) / 2, m = CELL * .3; for (let i = Math.max(0, Math.floor(at(l.x - R))); i <= Math.min(N - 1, at(l.x + R) + 1); i++) for (let j = Math.max(0, Math.floor(at(l.z - R))); j <= Math.min(N - 1, at(l.z + R) + 1); j++) { const x = i * CELL - SIZE / 2 - l.x, z = j * CELL - SIZE / 2 - l.z; if (Math.abs(x * c - z * s) < l.w / 2 + m && Math.abs(x * s + z * c) < l.d / 2 + m) B[i * N + j] = Math.max(B[i * N + j], l.y + l.h); } }
  const h = Math.hypot(sun.x, sun.z), dx = sun.x / h, dz = sun.z / h, wide = Math.abs(dx) >= Math.abs(dz), lead = wide ? dx : dz, side = (wide ? dz : dx) / Math.abs(lead), sg = Math.sign(lead), drop = CELL * Math.hypot(1, side) * sun.y / h, id = (a: number, b: number) => wide ? a * N + b : b * N + a;
  for (let q = 0; q < N; q++) { const a = sg > 0 ? N - 1 - q : q; for (let b = 0; b < N; b++) { const k = id(a, b); if (!q) { A[k] = Z[k] = -999; continue; } const f = b + side, i = Math.floor(f), t = f - i; if (i < 0 || i + 1 >= N) { A[k] = Z[k] = -999; continue; } const p = id(a + sg, i), r = id(a + sg, i + 1), of = (S: Float32Array, H: Float32Array) => Math.max(-999, Math.max(S[p], H[p]) * (1 - t) + Math.max(S[r], H[r]) * t - drop); A[k] = of(A, w.H); Z[k] = of(Z, B); } }
  // Ảnh: trục u là x, trục v là z.
  const d = new Uint16Array(N * N * 2), hf = T.DataUtils.toHalfFloat; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = (j * N + i) * 2, s = i * N + j; d[k] = hf(A[s]); d[k + 1] = hf(Z[s]); }
  const t = new T.DataTexture(d, N, N, T.RGFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
