import * as T from 'three';
import { model } from './assets';
import { dentable, street } from './shade';
import { CUBE, REFLECT } from './city';
import type { Pose } from './fleet';
/** Xe người chơi: sơn hai lớp có vảy kim loại, phản chiếu lấy từ khối ảnh quay trực tiếp trong phố. */
export class PlayerCar {
  group = new T.Group(); body = new T.Group(); wheels: { steer: T.Group; spin: T.Group; front: boolean; left: boolean }[] = []; info: any; tail!: T.MeshPhysicalMaterial;
  cube = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); private cams: T.PerspectiveCamera[] = []; private face = 0; useCube = { value: 1 };
  async load() {
    const m = await model('player'), mats = new Map<string, T.Material>(); this.info = m.extras; this.group.add(this.body);
    const uni = { tCube: { value: this.cube.texture }, uCubeOn: this.useCube };
    const live = (x: T.MeshStandardMaterial, k: string, extra = {}) => { const y = street(x, { key: 'pl' + k, ...extra }), f = y.onBeforeCompile; y.onBeforeCompile = (s, r) => { f(s, r); Object.assign(s.uniforms, uni); s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', (T.ShaderChunk.envmap_physical_pars_fragment as string).replace('vec3 getIBLRadiance(', 'uniform samplerCube tCube; uniform float uCubeOn;\nvec3 getIBLRadianceOld(').replace('#ifdef USE_ANISOTROPY', `vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) { if (uCubeOn < .5) return getIBLRadianceOld(viewDir, normal, roughness); vec3 r = inverseTransformDirection(normalize(mix(reflect(-viewDir, normal), normal, roughness * roughness)), viewMatrix); return min(textureLod(tCube, vec3(-r.x, r.y, r.z), roughness * 6.).rgb, vec3(8.)); }\n#ifdef USE_ANISOTROPY`)); }; return y; };
    for (const p of m.parts) { const n = p.mat.name; if (mats.has(n)) continue; const o = p.mat; let r: T.Material;
      if (/Paint 1/.test(n)) r = live(new T.MeshPhysicalMaterial({ color: 0xd84a06, metalness: .55, roughness: .34, clearcoat: 1, clearcoatRoughness: .03 }), 'p1', { ao: false, normal: 'vec3 fl = vec3(h21(floor(vWP.xz * 900.) + floor(vWP.y * 900.)), h21(floor(vWP.zy * 900.) + 3.), .5) - .5; normal = normalize(normal + fl * .035 * smoothstep(9., 2., length(vViewPosition)));' });
      else if (/Paint 2/.test(n)) r = live(new T.MeshPhysicalMaterial({ color: 0x0b0c0e, metalness: .2, roughness: .4, clearcoat: 1, clearcoatRoughness: .08 }), 'p2', { ao: false });
      else if (/Glass/.test(n)) r = live(new T.MeshStandardMaterial({ color: 0x050708, metalness: 0, roughness: .03, transparent: true, opacity: .62 }), 'gl', { ao: false });
      else if (/Brakelight/.test(n)) r = this.tail = street(new T.MeshPhysicalMaterial({ color: 0x300000, emissive: 0xff1408, emissiveIntensity: 5 }), { key: 'tl', ao: false });
      else if (/Headlight/.test(n)) r = street(new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff0d8, emissiveIntensity: 14 }), { key: 'hl', ao: false });
      else if (/Rim|Mirror|Disc/.test(n)) { o.envMapIntensity = 1; r = live(o, 'rim', { ao: false }); }
      else r = street(o, { ao: false }); mats.set(n, m.parts.some(q => q.mat.name === n && /^wheel/.test(q.name)) ? r : dentable(r, this.dent, !/glass|light/i.test(n))); }
    for (let w = 0; w < 4; w++) { const c = this.info.wheels[w], st = new T.Group(), sp = new T.Group(); st.position.fromArray(c); st.add(sp); if (c[0] < 0) sp.rotation.y = Math.PI; this.wheels.push({ steer: st, spin: sp, front: c[2] > 0, left: c[0] > 0 }); this.group.add(st); }
    for (const p of m.parts) { const mt = mats.get(p.mat.name)!; const mk = () => { const x = new T.Mesh(p.geo, mt); x.castShadow = /Paint|Tire/.test(p.mat.name); x.receiveShadow = true; if (/Paint|Glass|light|Tire|Rim1/i.test(p.mat.name)) x.layers.enable(REFLECT); x.frustumCulled = false; x.renderOrder = -2; return x; }; if (/^wheel/.test(p.name)) for (const w of this.wheels) w.spin.add(mk()); else this.body.add(mk()); }
    const dirs: [number, number, number, number, number, number][] = [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]];
    const cc = new T.CubeCamera(.6, 900, this.cube); cc.coordinateSystem = T.WebGLCoordinateSystem; cc.updateCoordinateSystem(); this.cams = cc.children as T.PerspectiveCamera[]; this.cam = cc; for (const c of this.cams) { c.layers.disableAll(); c.layers.enable(CUBE); } void dirs; return this;
  }
  private dent = { uDent: { value: Array.from({ length: 12 }, () => new T.Vector4()) }, uDentK: { value: new Float32Array(12) } };
  /** Đưa các vết móp của xe vào shader. */
  damage(l: { x: number; z: number; nx: number; nz: number; k: number }[]) { for (let i = 0; i < 12; i++) { const d = l[i]; this.dent.uDentK.value[i] = d ? d.k : 0; if (d) this.dent.uDent.value[i].set(d.x, d.z, d.nx, d.nz); } }
  cam!: T.CubeCamera;
  set(p: Pose) { this.group.position.set(p.x, p.y, p.z); this.group.rotation.set(-(p.tp ?? 0), p.yaw, p.tr ?? 0, 'YXZ'); this.body.rotation.set(p.pitch, 0, p.roll); for (const w of this.wheels) { w.steer.rotation.y = w.front ? p.steer : 0; w.spin.children.forEach(c => c.rotation.x = p.spin * (w.left ? 1 : -1)); } this.tail.emissiveIntensity = 4 + (p.brake ?? 0) * 16; }
  /** Mỗi khung chỉ quay một mặt của khối phản chiếu, bỏ mặt nhìn xuống đất. */
  shoot(r: T.WebGLRenderer, s: T.Scene, all = false) { const f = [0, 1, 2, 4, 5]; for (const k of all ? f : [f[this.face++ % 5]]) { this.cam.position.copy(this.group.position).setY(this.group.position.y + 1.1); this.cam.updateMatrixWorld(true); this.group.visible = false; const mm = this.cube.texture.generateMipmaps; this.cube.texture.generateMipmaps = k === 5; r.setRenderTarget(this.cube, k); r.render(s, this.cams[k]); this.cube.texture.generateMipmaps = mm; this.group.visible = true; } r.setRenderTarget(null); }
}
