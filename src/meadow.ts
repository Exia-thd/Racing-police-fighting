import * as T from 'three';
import { COMMON, street } from './shade';
import { GRID, SIZE, WALK, type Land } from './land';
import { rng } from './world';
const MN = 2048;
/** Nơi cỏ và bụi được mọc: 1 là đất trống, 0 là đường, vỉa hè, nhà, bãi cát. */
export function freeMask(w: Land) { const c = document.createElement('canvas'); c.width = c.height = MN; const x = c.getContext('2d', { willReadFrequently: true })!, k = MN / SIZE, P = (v: number) => (v + SIZE / 2) * k; x.fillStyle = '#fff'; x.fillRect(0, 0, MN, MN); x.fillStyle = x.strokeStyle = '#000'; x.lineJoin = x.lineCap = 'round';
  for (const e of w.edges) { x.lineWidth = (e.w + (e.kind === 'pass' ? 3.4 : WALK * 2 + 1.6)) * k; x.beginPath(); for (const p of e.p) x.lineTo(P(p[0]), P(p[2])); x.stroke(); } for (const n of w.nodes) { x.beginPath(); x.arc(P(n.x), P(n.z), (n.r + 2) * k, 0, 7); x.fill(); }
  for (const l of w.lots) { x.save(); x.translate(P(l.x), P(l.z)); x.rotate(-l.yaw); x.fillRect((-l.w / 2 - 1) * k, (-l.d / 2 - 1) * k, (l.w + 2) * k, (l.d + 2) * k); if (l.type === 'house') x.fillRect((-l.w / 2 - 7) * k, (-l.d / 2 - 12) * k, (l.w + 14) * k, (l.d + 24) * k); x.restore(); }
  x.beginPath(); for (let z = -SIZE / 2; z <= SIZE / 2; z += 20) x.lineTo(P(w.coast(z) - 96), P(z)); x.lineTo(MN + 9, MN); x.lineTo(MN + 9, 0); x.fill(); return c; }
export const free = (d: Uint8ClampedArray, x: number, z: number) => { const i = Math.floor((x + SIZE / 2) / SIZE * MN), j = Math.floor((z + SIZE / 2) / SIZE * MN); return i >= 0 && j >= 0 && i < MN && j < MN && d[(j * MN + i) * 4] > 200; };
/** Cỏ quanh camera. Mỗi khóm có chỗ cố định trong một ô vuông lặp lại; đi tới đâu ô cuốn theo tới đó, card tự tính độ cao đất nên không tốn CPU. */
export class Meadow {
  mesh: T.InstancedMesh; private u = { tH: { value: null as T.Texture | null }, tM: { value: null as T.Texture | null }, tT: { value: null as T.Texture | null }, uEye: { value: new T.Vector2() }, uR: { value: 34 }, uClk: { value: 0 } };
  constructor(w: Land, mask: HTMLCanvasElement, time: { value: number }) {
    const h = new Float32Array(GRID * GRID), tw = new Uint8Array(GRID * GRID); for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) { h[j * GRID + i] = w.H[i * GRID + j]; tw[j * GRID + i] = Math.round(Math.min(1, w.town[i * GRID + j]) * 255); }
    const H = new T.DataTexture(h, GRID, GRID, T.RedFormat, T.FloatType), W = new T.DataTexture(tw, GRID, GRID, T.RedFormat, T.UnsignedByteType), M = new T.CanvasTexture(mask); H.needsUpdate = W.needsUpdate = true; W.minFilter = W.magFilter = T.LinearFilter; W.unpackAlignment = 1; M.flipY = false; M.generateMipmaps = false; M.minFilter = M.magFilter = T.LinearFilter; this.u.tH.value = H; this.u.tM.value = M; this.u.tT.value = W; this.u.uClk = time;
    const r = rng(12), p: number[] = [], n: number[] = [], id: number[] = []; for (let b = 0; b < 9; b++) { const a = r() * 6.283, d = .05 + Math.sqrt(r()) * .42, x = Math.cos(a * 3) * d, z = Math.sin(a * 3) * d, c = Math.cos(a), s = Math.sin(a), L = .7 + r() * .3, q = .10 + r() * .22, W = .013 + r() * .008, k = p.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [-.7, .55], [.7, .55], [0, 1]]) { const bend = q * v * v; p.push(x + c * W * u - s * bend, v * L, z + s * W * u + c * bend); n.push(-s * .35, .9, c * .35); } id.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(id);
    const m = street(new T.MeshStandardMaterial({ roughness: 1, side: T.DoubleSide, envMapIntensity: .55 }), { key: 'meadow', ao: false, pars: 'varying vec3 vGr;', color: 'diffuseColor.rgb = vGr;', normal: 'normal = normalize(vNormal);' }), f = m.onBeforeCompile, noise = COMMON.slice(COMMON.indexOf('float h21'), COMMON.indexOf('/* Đèn đường'));
    m.onBeforeCompile = (s, q) => { f.call(m, s, q); Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vGr; uniform sampler2D tH, tM, tT; uniform vec2 uEye; uniform float uR, uClk; ${noise}
      float hAt(ivec2 i){ return texelFetch(tH, clamp(i, ivec2(0), ivec2(${GRID - 1})), 0).r; }`).replace('#include <begin_vertex>', `vec3 transformed = position; { vec4 I = instanceMatrix[3]; vec2 c = I.xz + floor((uEye - I.xz) / (2. * uR) + .5) * 2. * uR; float dist = distance(c, uEye), big = 1. - smoothstep(uR * .62, uR, dist);
        vec2 q = (c + ${SIZE / 2}.) / 8.; ivec2 i = ivec2(floor(q)); vec2 a = fract(q); float h00 = hAt(i), h10 = hAt(i + ivec2(1, 0)), h01 = hAt(i + ivec2(0, 1)), h11 = hAt(i + ivec2(1, 1)); bool lo = a.x + a.y < 1.; float y = lo ? h00 + (h10 - h00) * a.x + (h01 - h00) * a.y : h11 + (h01 - h11) * (1. - a.x) + (h10 - h11) * (1. - a.y); vec2 gd = lo ? vec2(h10 - h00, h01 - h00) : vec2(h11 - h01, h11 - h10); float up = 1. / length(vec3(gd / 8., 1.));
        vec2 uv0 = c / ${SIZE}. + .5; float ok = step(.6, textureLod(tM, uv0, 0.).r), tw = smoothstep(.25, .7, textureLod(tT, (q + .5) / ${GRID}., 0.).r), n1 = vn(c * .021), n2 = vn(c * .13 + 7.), pv = smoothstep(.52, .6, n1 * .5 + n2 * .5);
        ok *= smoothstep(.76, .84, up) * step(.35, mix(1., pv, tw)); float hg = mix(.13 + .34 * n2 * n2 + .20 * I.y, .075 + .05 * I.y, tw) * big * ok; float cs = cos(I.y * 40.), sn = sin(I.y * 40.); transformed.xz = mat2(cs, sn, -sn, cs) * transformed.xz * mix(1.5, .9, tw);
        float wind = sin(uClk * 1.7 + c.x * .21 + c.y * .13) * .5 + sin(uClk * 3.9 + c.x * .7) * .2; transformed.xz += vec2(.8, .5) * wind * position.y * position.y * .22; transformed.xz *= hg > .001 ? mix(.6, 1.2, hg) : 0.; transformed.y = transformed.y * hg - .015; transformed += vec3(c.x, y, c.y) - I.xyz;
        vGr = mix(vec3(.075, .115, .016), vec3(.165, .180, .034), n1 * .7 + I.y * .3) * mix(.55, 1.15, position.y); vGr = mix(vGr, vec3(.26, .23, .11), smoothstep(.55, .8, n1 * .6 + n2 * .4) * .55 * position.y); }`); };
    this.mesh = new T.InstancedMesh(g, m, 26000); const q = new T.Matrix4(); for (let i = 0; i < 26000; i++) this.mesh.setMatrixAt(i, q.makeTranslation(r() * 2 - 1, r(), r() * 2 - 1)); this.raw = this.mesh.instanceMatrix.array.slice() as Float32Array; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 4; this.set(0, 34);
  }
  private raw: Float32Array;
  /** n khóm trong ô vuông nửa cạnh r mét. */
  set(n: number, r: number) { const a = this.mesh.instanceMatrix.array; for (let i = 0; i < n; i++) { a[i * 16 + 12] = this.raw[i * 16 + 12] * r; a[i * 16 + 14] = this.raw[i * 16 + 14] * r; } this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = n; this.mesh.visible = n > 0; this.u.uR.value = r; }
  at(x: number, z: number) { this.u.uEye.value.set(x, z); }
  dispose() { for (const t of [this.u.tH, this.u.tM, this.u.tT]) t.value?.dispose(); }
}
