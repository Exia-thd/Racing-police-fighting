import * as T from 'three';
import { model } from './assets';
import { dentable, street } from './shade';
import { REFLECT } from './city';
/** Một chiếc xe nhìn từ phía dựng hình. */
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; steer: number; spin: number; tint?: T.Color; brake?: number; dmg?: number[]; /** độ dốc mặt đường dọc và ngang */ tp?: number; tr?: number };
/** Màu sơn xe dân, tỉ lệ gần với đường phố thật: nhiều trắng, bạc, xám, xen vài màu tươi. */
const PAINT = [0xe9e9e6, 0xb21818, 0xb9bec2, 0x1d5fa8, 0x2a2c30, 0xf0b51c, 0xe9e9e6, 0x7d8488, 0x14796f, 0xd8cdb4, 0xd9581a, 0x23406e, 0x4f7d3a, 0xc9ced1, 0x7a1626, 0x6fb0cf].map(h => new T.Color(h)), RACE = [0xf0c010, 0x18a0d8, 0x35b545, 0xe85a12, 0xd81f5c].map(h => new T.Color(h));
export const paint = (i: number, race = false) => race ? RACE[i % RACE.length] : PAINT[(i * 7 + (i >> 4)) % PAINT.length];
/** Nhiều xe cùng mẫu: mỗi phần xe là một InstancedMesh, có bản gần và bản xa. */
export class Fleet {
  group = new T.Group(); private near: Lot; private far: Lot; info: any;
  static async make(kind: string, max: number, o: { tint?: boolean } = {}) { const [a, b] = await Promise.all([model(kind), model(kind + '_lo')]); return new Fleet(kind, a, b, max, o); }
  constructor(public kind: string, a: Awaited<ReturnType<typeof model>>, b: Awaited<ReturnType<typeof model>>, max: number, o: { tint?: boolean }) {
    this.max = max; this.info = a.extras; const see = (p: { mat: T.Material }) => !/interior|badges|void|default|chrome|coil|doorshut|plate|steer/i.test(p.mat.name) || /rb3_/i.test(p.mat.name); a = { ...a, parts: a.parts.filter(p => !/interior|void|badges/i.test(p.mat.name)) }; b = { ...b, parts: b.parts.filter(see) }; /* kính đục nên nội thất không nhìn thấy */ const mats = new Map<string, T.MeshStandardMaterial>();
    for (const p of a.parts) if (!mats.has(p.mat.name)) mats.set(p.mat.name, dentable(dress(p.mat, !!o.tint), null, !/glass|light/i.test(p.mat.name)));
    this.near = new Lot(a.parts, mats, max, false, this.info); /* bản xa không có toạ độ ảnh nên phải dùng màu trung bình của chính nó, không dùng ảnh của bản gần */ for (const p of b.parts) { const k = a.parts.find(q => q.mat.name === p.mat.name && q.name.slice(0, 4) === p.name.slice(0, 4)); if (!p.geo.attributes.uv && k?.mat.map) { bake(p.geo, k.geo, k.mat.map); p.mat.vertexColors = true; } } const low = new Map<string, T.MeshStandardMaterial>(); for (const p of b.parts) if (!low.has(p.mat.name)) low.set(p.mat.name, p.geo.attributes.uv ? mats.get(p.mat.name) ?? dress(p.mat, !!o.tint) : dentable(dress(p.mat, !!o.tint), null, !/glass|light/i.test(p.mat.name))); this.far = new Lot(b.parts, low, max, true, this.info); this.group.add(...this.near.all, ...this.far.all);
  }
  private max = 0; update(list: Pose[], eye: T.Vector3, hi = 26) { const n: Pose[] = [], f: Pose[] = []; for (const p of list) { const d = Math.hypot(p.x - eye.x, p.z - eye.z); if (d > 260) continue; if (n.length + f.length < this.max) (d < hi ? n : f).push(p); } this.near.fill(n, 0); this.far.fill([...f, ...n], f.length); }
  pass(reflect: boolean) { this.far.pass(reflect); }
}
/** Bản xa không mang ảnh: lấy màu ảnh ở đỉnh gần nhất của bản gần, ghi thành màu đỉnh. */
function bake(g: T.BufferGeometry, src: T.BufferGeometry, map: T.Texture) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(map.image as CanvasImageSource, 0, 0, S, S); const px = x.getImageData(0, 0, S, S).data, P = src.attributes.position, V = src.attributes.uv, st = Math.max(1, Math.floor(P.count / 2500)), L: number[] = [], C: T.Color[] = [], wr = (t: number) => Math.min(S - 1, Math.floor((t - Math.floor(t)) * S)), uv = new T.Vector2();
  for (let i = 0; i < P.count; i += st) { uv.set(V.getX(i), V.getY(i)); map.updateMatrix(); uv.applyMatrix3(map.matrix); const k = (wr(uv.y) * S + wr(uv.x)) * 4; L.push(P.getX(i), P.getY(i), P.getZ(i)); C.push(new T.Color().setRGB(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255, T.SRGBColorSpace)); }
  const Q = g.attributes.position, out = new Float32Array(Q.count * 3); for (let i = 0; i < Q.count; i++) { const a = Q.getX(i), b = Q.getY(i), d = Q.getZ(i); let m = 1e9, w = 0; for (let j = 0, n = 0; j < L.length; j += 3, n++) { const u = L[j] - a, v = L[j + 1] - b, t = L[j + 2] - d, e = u * u + v * v + t * t; if (e < m) { m = e; w = n; } } C[w].toArray(out, i * 3); } g.setAttribute('color', new T.BufferAttribute(out, 3));
}
class Lot {
  all: T.InstancedMesh[] = []; private farN = 0; private n = 0;
  constructor(parts: { name: string; geo: T.BufferGeometry; mat: T.MeshStandardMaterial }[], mats: Map<string, T.MeshStandardMaterial>, max: number, private lo: boolean, private info: any) {
    for (const p of parts) { const wheel = /^wheel/.test(p.name); p.geo.setAttribute('aDmg', new T.InstancedBufferAttribute(new Float32Array(max * (wheel ? 16 : 4)), 4)); const i = new T.InstancedMesh(p.geo, mats.get(p.mat.name)!, wheel ? max * 4 : max); i.userData.wheel = wheel; i.userData.paint = !!mats.get(p.mat.name)!.userData.paint; i.frustumCulled = false; i.count = 0; i.receiveShadow = true; i.renderOrder = -1; i.castShadow = lo && /body|paint|glass|tire|rim|material_26/i.test(p.mat.name); if (lo && (wheel ? false : /body|paint|glass|light|material_26/i.test(p.mat.name))) i.layers.enable(REFLECT); i.setColorAt(0, W); this.all.push(i); } }
  fill(l: Pose[], far: number) {
    this.n = l.length; this.farN = far;
    l.forEach((p, k) => { e.set(p.pitch - (p.tp ?? 0), p.yaw, p.roll + (p.tr ?? 0), 'YXZ'); q.setFromEuler(e); v.set(p.x, p.y, p.z); B.compose(v, q, one); const r = this.info.wheels as number[][];
      G.makeRotationFromEuler(e.set(-(p.tp ?? 0), p.yaw, p.tr ?? 0, 'YXZ')).setPosition(p.x, p.y, p.z);
      const hurt = p.dmg ?? OK; for (const i of this.all) if (!i.userData.wheel) { i.geometry.attributes.aDmg.setXYZW(k, hurt[0], hurt[1], hurt[2], hurt[3]); i.setMatrixAt(k, B); i.setColorAt(k, i.userData.paint && p.tint || W); } else for (let w = 0; w < 4; w++) { const c = r[w]; e.set(p.spin * (c[0] > 0 ? 1 : -1), (c[2] > 0 ? p.steer : 0) + (c[0] > 0 ? 0 : Math.PI), 0, 'YXZ'); q.setFromEuler(e); v.fromArray(c); M.compose(v, q, one).premultiply(G); i.setMatrixAt(k * 4 + w, M); } });
    for (const i of this.all) { i.instanceMatrix.needsUpdate = true; if (!i.userData.wheel) i.geometry.attributes.aDmg.needsUpdate = true; if (i.instanceColor) i.instanceColor.needsUpdate = true; } this.pass(false);
  }
  pass(reflect: boolean) { const n = this.lo && !reflect ? this.farN : this.n; for (const i of this.all) { i.count = i.userData.wheel ? n * 4 : n; i.visible = i.count > 0; } }
}
const OK = [0, 0, 0, 0], e = new T.Euler(), q = new T.Quaternion(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), B = new T.Matrix4(), G = new T.Matrix4(), M = new T.Matrix4(), W = new T.Color(1, 1, 1);
function dress(m: T.MeshStandardMaterial, tint: boolean) {
  const n = m.name; m.envMapIntensity = 1.15; m.transparent = false; m.depthWrite = true;
  if (/glass_clean|ucb_glass|^glass$|ae_glass/i.test(n)) { m.map = null; m.color.set(0x07090b); m.roughness = .04; m.metalness = .2; m.envMapIntensity = 1.4; return street(m, { key: 'cglass' }); }
  if (/light/i.test(n)) { m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = m.map ? 1.6 : .12; m.roughness = .15; return street(m, { key: 'clight' }); }
  // Đổi màu sơn: chỉ phần có màu đậm (nước sơn) bị nhuộm, crôm và nhựa xám giữ nguyên.
  if (tint && /^body$|^bodycolor$/i.test(n) && !m.map) { m.color.set(0xffffff); m.metalness = .15; m.roughness = .34; m.userData.paint = true; return street(m, { key: 'coat' }); }
  if (/body|material_26/i.test(n) && !/bottom/i.test(n)) { m.roughness = Math.min(m.roughness, .9); return street(m, { key: 'paint' + tint, rough: 'roughnessFactor = min(roughnessFactor, .42);' }); }
  return street(m, {});
}
