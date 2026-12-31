import * as T from 'three';
import { model } from './assets';
import { dentable, street } from './shade';
import { REFLECT } from './city';
/** Một chiếc xe nhìn từ phía dựng hình. */
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; steer: number; spin: number; tint?: T.Color; brake?: number; dmg?: number[]; /** độ dốc mặt đường dọc và ngang */ tp?: number; tr?: number };
const paintColor = `#ifdef USE_INSTANCING_COLOR
  { float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); vec3 tn = vColor; }
#endif`;
/** Nhiều xe cùng mẫu: mỗi phần xe là một InstancedMesh, có bản gần và bản xa. */
export class Fleet {
  group = new T.Group(); private near: Lot; private far: Lot; info: any;
  static async make(kind: string, max: number, o: { tint?: boolean } = {}) { const [a, b] = await Promise.all([model(kind), model(kind + '_lo')]); return new Fleet(kind, a, b, max, o); }
  constructor(public kind: string, a: Awaited<ReturnType<typeof model>>, b: Awaited<ReturnType<typeof model>>, max: number, o: { tint?: boolean }) {
    this.max = max; this.info = a.extras; const see = (p: { mat: T.Material }) => !/interior|badges|void|default|chrome|coil|doorshut|plate|steer/i.test(p.mat.name) || /rb3_/i.test(p.mat.name); a = { ...a, parts: a.parts.filter(p => !/interior|void|badges/i.test(p.mat.name)) }; b = { ...b, parts: b.parts.filter(see) }; /* kính đục nên nội thất không nhìn thấy */ const mats = new Map<string, T.MeshStandardMaterial>();
    for (const p of a.parts) if (!mats.has(p.mat.name)) mats.set(p.mat.name, dentable(dress(p.mat, !!o.tint), null, !/glass|light/i.test(p.mat.name)));
    this.near = new Lot(a.parts, mats, max, false, this.info); this.far = new Lot(b.parts, mats, max, true, this.info); this.group.add(...this.near.all, ...this.far.all);
  }
  private max = 0; update(list: Pose[], eye: T.Vector3, hi = 26) { const n: Pose[] = [], f: Pose[] = []; for (const p of list) { const d = Math.hypot(p.x - eye.x, p.z - eye.z); if (d > 260) continue; if (n.length + f.length < this.max) (d < hi ? n : f).push(p); } this.near.fill(n, 0); this.far.fill([...f, ...n], f.length); }
  pass(reflect: boolean) { this.far.pass(reflect); }
}
class Lot {
  all: T.InstancedMesh[] = []; private farN = 0; private n = 0;
  constructor(parts: { name: string; geo: T.BufferGeometry; mat: T.MeshStandardMaterial }[], mats: Map<string, T.MeshStandardMaterial>, max: number, private lo: boolean, private info: any) {
    for (const p of parts) { const wheel = /^wheel/.test(p.name); p.geo.setAttribute('aDmg', new T.InstancedBufferAttribute(new Float32Array(max * (wheel ? 16 : 4)), 4)); const i = new T.InstancedMesh(p.geo, mats.get(p.mat.name)!, wheel ? max * 4 : max); i.userData.wheel = wheel; i.frustumCulled = false; i.count = 0; i.receiveShadow = true; i.renderOrder = -1; i.castShadow = lo && /body|paint|glass|tire|rim|material_26/i.test(p.mat.name); if (lo && (wheel ? false : /body|paint|glass|light|material_26/i.test(p.mat.name))) i.layers.enable(REFLECT); i.setColorAt(0, W); this.all.push(i); } }
  fill(l: Pose[], far: number) {
    this.n = l.length; this.farN = far;
    l.forEach((p, k) => { e.set(p.pitch - (p.tp ?? 0), p.yaw, p.roll + (p.tr ?? 0), 'YXZ'); q.setFromEuler(e); v.set(p.x, p.y, p.z); B.compose(v, q, one); const r = this.info.wheels as number[][];
      G.makeRotationFromEuler(e.set(-(p.tp ?? 0), p.yaw, p.tr ?? 0, 'YXZ')).setPosition(p.x, p.y, p.z);
      const hurt = p.dmg ?? OK; for (const i of this.all) if (!i.userData.wheel) { i.geometry.attributes.aDmg.setXYZW(k, hurt[0], hurt[1], hurt[2], hurt[3]); i.setMatrixAt(k, B); i.setColorAt(k, p.tint ?? W); } else for (let w = 0; w < 4; w++) { const c = r[w]; e.set(p.spin * (c[0] > 0 ? 1 : -1), (c[2] > 0 ? p.steer : 0) + (c[0] > 0 ? 0 : Math.PI), 0, 'YXZ'); q.setFromEuler(e); v.fromArray(c); M.compose(v, q, one).premultiply(G); i.setMatrixAt(k * 4 + w, M); } });
    for (const i of this.all) { i.instanceMatrix.needsUpdate = true; if (!i.userData.wheel) i.geometry.attributes.aDmg.needsUpdate = true; if (i.instanceColor) i.instanceColor.needsUpdate = true; } this.pass(false);
  }
  pass(reflect: boolean) { const n = this.lo && !reflect ? this.farN : this.n; for (const i of this.all) { i.count = i.userData.wheel ? n * 4 : n; i.visible = i.count > 0; } }
}
const OK = [0, 0, 0, 0], e = new T.Euler(), q = new T.Quaternion(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), B = new T.Matrix4(), G = new T.Matrix4(), M = new T.Matrix4(), W = new T.Color(1, 1, 1);
void paintColor;
function dress(m: T.MeshStandardMaterial, tint: boolean) {
  const n = m.name; m.envMapIntensity = 1.15; m.transparent = false; m.depthWrite = true;
  if (/glass_clean|ucb_glass|^glass$|ae_glass/i.test(n)) { m.map = null; m.color.set(0x07090b); m.roughness = .04; m.metalness = .2; m.envMapIntensity = 1.4; return street(m, { key: 'cglass' }); }
  if (/light/i.test(n)) { m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 1.6; m.roughness = .15; return street(m, { key: 'clight' }); }
  // Đổi màu sơn: chỉ phần có màu đậm (nước sơn) bị nhuộm, crôm và nhựa xám giữ nguyên.
  if (/body|material_26/i.test(n) && !/bottom/i.test(n)) { m.roughness = Math.min(m.roughness, .9); return street(m, { key: 'paint' + tint, rough: 'roughnessFactor = min(roughnessFactor, .42);' }); }
  return street(m, {});
}
