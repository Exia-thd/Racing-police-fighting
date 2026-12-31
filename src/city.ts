import * as T from 'three';
import { model, tex, type Model } from './assets';
import { street as raw, U } from './shade';
import { atlas, BAN, Boards, flyers, mega, rings, type Block } from './neon';
import { rng, type Rect, type World } from './world';
const street = <M extends T.MeshStandardMaterial>(m: M, x: Parameters<typeof raw>[1] = {}) => raw(m, { cover: true, ...x });
const KITS: Record<string, { x: string[][]; z: string[][] }> = {
  brick: { x: [['b2', 'b0', 'b2'], ['b4', 'b0', 'b0', 'b4'], ['b0', 'b2', 'b2']], z: [['b2']] }, apt: { x: [['b3', 'b3', 'b3', 'b5'], ['b1', 'b3', 'b3', 'b1'], ['b3', 'b5', 'b3', 'b3']], z: [['b5', 'b5']] },
  mix: { x: [['b2', 'b0', 'b2'], ['b1', 'b0', 'b3', 'b4'], ['b5', 'b2', 'b1', 'b4'], ['b4', 'b3', 'b0', 'b1'], ['b0', 'b2', 'b2'], ['b4', 'b2', 'b5', 'b1']], z: [['b2'], ['b5', 'b5'], ['b2']] } };
/** Chỉ gửi n phần tử đầu lên card, không gửi lại cả mảng. */
export const part = (a: T.BufferAttribute, n: number, from = 0) => { a.clearUpdateRanges(); if (n > 0) { a.addUpdateRange(from * a.itemSize, n * a.itemSize); a.needsUpdate = true; } };
type Spot = { x: number; z: number; rot: number; r: number; tint: T.Color; m: T.Matrix4; h: number; w: number; d: number };
/** Cửa sổ sáng đèn: mỗi ô 3 m một căn phòng, tắt mở và màu đèn khác nhau. */
const WINDOW = (mask: string) => `{ bool sd = abs(vLP.x) > uBW * .5 - .45; vec2 rc = vec2(sd ? vLP.z + 6. : vLP.x + uBW * .5, vLP.y - .9) / 3.; vec2 id = floor(rc), fr = fract(rc); float hs = h21(id + vSeed + (sd ? 31. * sign(vLP.x) : 0.) + sign(vLP.z) * 11.);
  float on = step(.70, hs) * step(.6, id.y + hs); float bl = step(fr.y, .30 + .62 * fract(hs * 57.)); vec3 lc = mix(vec3(1., .50, .17), neonC(hs * 71.), step(.55, fract(hs * 23.)));
  totalEmissiveRadiance += lc * on * (.25 + .75 * bl) * (.45 + fract(hs * 41.)) * (.75 + .35 * vn(vLP.xy * 4. + vLP.z * 4.)) * 1.1 * uWin * (${mask}); }`;
const LINE = `{ vec2 bk = floor(vWP.xz / uPitch); float h0 = h21(bk + 3.), ay = fwidth(vWP.y) + .004, d1 = abs(vWP.y - 4.75), d2 = abs(vWP.y - (10.6 + 3. * floor(h0 * 3.))); vec3 a1 = neonC(h0 * 7.3), a2 = neonC(h0 * 7.3 + .4); totalEmissiveRadiance += a1 * ((1. - smoothstep(.07, .07 + ay, d1)) * min(1., .14 / ay) * 3.4 + .07 * exp(-d1 * .7)) + a2 * step(.35, h0) * ((1. - smoothstep(.06, .06 + ay, d2)) * min(1., .12 / ay) * 3. + .05 * exp(-d2 * .8)); }`;
export const CUBE = 2; // lớp dành cho khối phản chiếu trên xe: chỉ nhà, tháp, biển hiệu
/** Số dãy phố nối thêm ngoài rìa map, chỉ để nhìn. */ const OUT = 7;
export const REFLECT = 1; // lớp dành cho lượt vẽ phản chiếu

class Building {
  spots: Spot[] = []; /** nhà quanh camera, làm mới khi đã đi được một quãng */ close: Spot[] = []; hi: T.InstancedMesh[] = []; box: T.InstancedMesh[] = []; boxN = 0; private rts: T.WebGLRenderTarget[] = [];
  constructor(public info: any, private src: Model, private mats: Map<string, T.Material>) {}
  build(g: T.Group) {
    for (const p of this.src.parts) { const mt = this.mats.get(p.mat.name + (/glass/.test(p.mat.name) ? this.info.w : ''))!, i = new T.InstancedMesh(p.geo, mt, this.spots.length); i.frustumCulled = false; i.receiveShadow = true; i.count = 0; i.setColorAt(0, new T.Color(1, 1, 1)); this.hi.push(i); g.add(i); }
  }
  /** Chụp mặt trước và mặt bên thành ảnh, dán lên khối hộp dùng cho nhà ở xa, nhà bị che và các lượt phản chiếu. */
  bake(r: T.WebGLRenderer, g: T.Group) {
    const { w, d, h } = this.info, s = new T.Scene(), mats: T.Material[] = []; for (const p of this.src.parts) { const src = this.mats.get(p.mat.name) as T.MeshStandardMaterial | undefined, gl = /glass/.test(p.mat.name), m = new T.MeshBasicMaterial({ map: gl ? null : src!.map, color: gl ? 0x0d1114 : src!.color, opacity: gl ? 0 : 1, blending: T.NoBlending, transparent: true }); mats.push(m); s.add(new T.Mesh(p.geo, m)); }
    s.background = null; const col = new T.Color(), a = r.getClearAlpha(); r.getClearColor(col); r.setClearColor(0x2c1c14, 1);
    [[w, 0], [d, 1]].forEach(([W, side]) => { const rt = new T.WebGLRenderTarget(Math.min(1024, Math.round(W * 28)), 512, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 4 }); rt.texture.anisotropy = 8; const c = new T.OrthographicCamera(-W / 2, W / 2, h, 0, .1, 200); if (side) c.position.set(100, 0, 0); else c.position.set(0, 0, 100); c.lookAt(0, 0, 0); r.setRenderTarget(rt); r.clear(); r.render(s, c); this.rts.push(rt);
      const m = street(new T.MeshStandardMaterial({ map: rt.texture, roughness: .92, metalness: 0, envMapIntensity: .8 }), { key: 'box', uniforms: { uBW: { value: w } }, pars: 'uniform float uBW;', color: 'float gm = 1. - clamp(texture2D(map, vMapUv).a, 0., 1.); diffuseColor.a = 1.; float dirt = vn(vWP.xz * .35 + vWP.y * .22); diffuseColor.rgb *= mix(.62, 1.08, dirt) * mix(.6, 1., smoothstep(0., 2.6, vWP.y + dirt * 1.2));', rough: 'roughnessFactor = mix(roughnessFactor, .12, gm);', emissive: WINDOW('gm') + LINE });
      const q = new T.BoxGeometry(w, h, d).translate(0, h / 2, 0).toNonIndexed(), P = q.attributes, keep: number[] = []; for (let i = 0; i < P.position.count; i++) { const nx = Math.abs(P.normal.getX(i)), nz = Math.abs(P.normal.getZ(i)); if ((side ? nx : nz) > .5) keep.push(i); }
      const o = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const at = P[k], n = at.itemSize, f = new Float32Array(keep.length * n); keep.forEach((i, j) => { for (let e = 0; e < n; e++) f[j * n + e] = (at.array as Float32Array)[i * n + e]; }); o.setAttribute(k, new T.BufferAttribute(f, n)); }
      const im = new T.InstancedMesh(o, m, this.spots.length); im.frustumCulled = false; im.receiveShadow = true; im.count = 0; im.setColorAt(0, new T.Color(1, 1, 1)); im.layers.enable(REFLECT); im.layers.enable(CUBE); this.box.push(im); g.add(im); });
    r.setRenderTarget(null); r.setClearColor(col, a); mats.forEach(m => m.dispose());
  }
  dispose() { this.rts.forEach(r => r.dispose()); }
  fill(list: T.InstancedMesh[], sp: Spot[], order = 0) { for (const i of list) i.renderOrder = order; for (const i of list) { i.count = i.userData.all = sp.length; i.visible = sp.length > 0; sp.forEach((s, k) => { i.setMatrixAt(k, s.m); i.setColorAt(k, s.tint); }); part(i.instanceMatrix, sp.length); part(i.instanceColor!, sp.length); } }
}

export class City {
  group = new T.Group(); C: any; solids: Rect[]; bounds: Rect; kinds: Record<string, Building> = {}; roof!: T.InstancedMesh; ground!: T.Mesh; lampPos: T.Vector3[] = []; lampK: number[] = [];
  refl = { tex: { value: null as T.Texture | null }, mat: { value: new T.Matrix4() }, wet: { value: 1 } };
  hiDist = 26; /** xa hơn mức này thì sương đã che hết */ far = 330; private last = new T.Vector3(1e9); private lastDir = new T.Vector3(); drawn = 0;
  constructor(public w: World) { this.C = w.C; this.far = Math.max(260, Math.min(600, 2.5 / w.C.fogD)); this.solids = w.walls; this.bounds = w.bounds; }
  roadX(i: number) { return (i - this.C.blocksX / 2) * this.C.pitchX; } roadZ(j: number) { return (j - this.C.blocksZ / 2) * this.C.pitchZ; }

  async load(gl: T.WebGLRenderer) {
    const C = this.C, r = rng(C.seed), kit = KITS[C.kit], names = ['b0', 'b1', 'b2', 'b3', 'b4', 'b5'];
    const [mf, ma, ...bs] = await Promise.all([model('mat_fac'), model('mat_apt'), ...names.map(n => model(n))]);
    const mats = new Map<string, T.Material>();
    for (const p of [...mf.parts, ...ma.parts]) { const m = p.mat, n = m.name; m.envMapIntensity = .8; m.normalMapType = T.TangentSpaceNormalMap;
      if (/glass/.test(n)) { const g = new T.MeshStandardMaterial({ color: 0x0d1114, roughness: .08, metalness: .35, envMapIntensity: 1.1 });
        // Mỗi ô cửa sổ sáng tối khác nhau theo vị trí trong thế giới.
        for (const bw of [12, 15, 18, 24]) mats.set(n + bw, street(g.clone(), { key: 'win', uniforms: { uBW: { value: bw } }, pars: 'uniform float uBW;', emissive: WINDOW('1.') })); /* vec2 cw = vec2(floor((vWP.x + vWP.z * 1.37) / 3.), floor((vWP.y - .9) / 3.)); float on = h21(cw + 7.); float cu = .55 + .45 * vn(vWP.xy * 3. + vWP.z * 3.);
          vec3 lc = mix(vec3(1., .55, .2), vec3(.75, .85, 1.), step(.86, fract(on * 17.))); totalEmissiveRadiance += lc * step(.62, on) * cu * (.5 + fract(on * 31.)) * 1.5 * smoothstep(-.2, 1.4, */ }
      else { m.transparent = false; mats.set(n, street(m, /brick$|plaster/.test(n) ? { key: 'wall', emissive: LINE, color: 'float dirt = vn(vWP.xz * .35 + vWP.y * .22) ; diffuseColor.rgb *= mix(.62, 1.08, dirt) * mix(.6, 1., smoothstep(0., 2.6, vWP.y + dirt * 1.2));' } : {})); } }
    names.forEach((n, i) => this.kinds[n] = new Building(bs[i].extras, bs[i], mats));
    const put = (n: string, x: number, z: number, rot: number) => { const b = this.kinds[n], t = new T.Color().setHSL(.05 + r() * .05, .05 + r() * .22, .62 + r() * .38); b.spots.push({ x, z, rot, w: b.info.w, d: b.info.d, r: Math.hypot(b.info.w, b.info.d) / 2, h: b.info.h, tint: t, m: new T.Matrix4().makeRotationY(rot).setPosition(x, .15, z) }); };
    const row = (list: string[], cx: number, cz: number, alongX: boolean) => { const L = list.reduce((a, n) => a + this.kinds[n].info.w, 0); let p = -L / 2; for (const n of list) { const w = this.kinds[n].info.w; put(n, cx + (alongX ? p + w / 2 : 0), cz + (alongX ? 0 : p + w / 2), alongX ? 0 : Math.PI / 2); p += w; } };
    const mix = (l: string[]) => r() < .5 ? l : [...l].reverse();
    for (let i = -1; i <= C.blocksX; i++) for (let j = -1; j <= C.blocksZ; j++) {
      const cx = (i - C.blocksX / 2 + .5) * C.pitchX, cz = (j - C.blocksZ / 2 + .5) * C.pitchZ, ex = i < 0 || i >= C.blocksX, ez = j < 0 || j >= C.blocksZ, R = () => mix(kit.x[Math.floor(r() * kit.x.length)]), Z = () => kit.z[Math.floor(r() * kit.z.length)], hz = C.buildZ / 2 - C.depth / 2, hx = C.buildX / 2 - C.depth / 2;
      if (this.w.kind(i, j) !== 'build') continue;
      if (ex && ez) continue; // góc ngoài cùng không nhìn thấy
      if (!ez || j < 0) row(R(), cx, cz + hz, true); if (!ez || j >= C.blocksZ) row(R(), cx, cz - hz, true);
      if (!ex || i < 0) row(Z(), cx + hx, cz, false); if (!ex || i >= C.blocksX) row(Z(), cx - hx, cz, false);
    }
    for (const [n, b] of Object.entries(this.kinds)) if (!b.spots.length) delete this.kinds[n]; for (const b of Object.values(this.kinds)) { b.build(this.group); b.bake(gl, this.group); }
    await Promise.all([this.roads(), this.props(r), this.roofs()]); this.towers(r); this.containers(); this.signs(r);
    return this;
  }

  private async roads() {
    const C = this.C, [a, an, ar, p, pn, pr] = await Promise.all([tex('asphalt_02_Diffuse', true), tex('asphalt_02_nor_gl'), tex('asphalt_02_arm'), tex('concrete_pavement_Diffuse', true), tex('concrete_pavement_nor_gl'), tex('concrete_pavement_arm')]);
    const W = (C.blocksX + 2 * OUT) * C.pitchX, D = (C.blocksZ + 2 * OUT) * C.pitchZ; /* đường kéo dài ra ngoài map cho tới khi chìm trong sương */
    const g = new T.PlaneGeometry(W, D).rotateX(-Math.PI / 2), uv = g.attributes.uv as T.BufferAttribute, po = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, po.getX(i) / 5, -po.getZ(i) / 5);
    const m = new T.MeshStandardMaterial({ map: a, normalMap: an, roughnessMap: ar, metalness: 0, roughness: 1, envMapIntensity: .35, normalScale: new T.Vector2(.9, .9) });
    street(m, { key: 'road', ao: false, cover: false, uniforms: { tRefl: this.refl.tex, uRM: this.refl.mat, uWet: this.refl.wet },
      pars: `uniform sampler2D tRefl; uniform mat4 uRM; uniform float uWet;
        float wetK, pud;
        float line(float d, float w){ float a = fwidth(d) + .001; return 1. - smoothstep(w - a, w + a, abs(d)); }
        /* Vạch kẻ đường tính bằng công thức: a là khoảng cách ngang tới tim đường, b dọc đường, e khoảng cách tới giao lộ. */
        vec2 marks(float a, float b, float e){ float y = max(line(a - .16, .06), line(a + .16, .06)); float w = line(abs(a) - 3.4, .06) * step(fract(b / 9.), .4) + line(abs(a) - 6.8, .05);
          float c = step(2.2, e) * step(e, 5.2) * step(fract(a / 1.1 + .25), .5) * step(abs(a), 8.4), st = step(6.4, e) * step(e, 6.85) * step(abs(a), 6.8); float k = step(7.2, e); return vec2(y * k, max(max(w * k, c), st)); }`,
      color: `vec2 q = mod(vWP.xz + uPitch * 40.5, uPitch) - uPitch * .5; vec2 ql = uPitch * .5 - 9.; /* q: toạ độ quanh giao lộ */
        float big = vn(vWP.xz * .045), mid = vn(vWP.xz * .31 + 9.), fine = vn(vWP.xz * 2.3);
        vec2 mk = abs(q.x) < 9. ? marks(q.x, vWP.z, abs(q.y) - 9.) : marks(q.y, vWP.x, abs(q.x) - 9.); if (abs(q.x) < 9. && abs(q.y) < 9.) mk = vec2(0);
        float worn = smoothstep(.16, .5, fine * .6 + mid * .55);
        diffuseColor.rgb *= mix(.75, 1.15, mid); float lanes = abs(q.x) < 9. ? abs(q.x) : abs(q.y); diffuseColor.rgb *= 1. - .22 * smoothstep(.9, .2, abs(abs(mod(lanes, 3.4) - 1.7) - .8));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .40, .06), mk.x * worn * .85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6), mk.y * worn * .85);
        float gut = smoothstep(6.6, 9., lanes) * .22; pud = smoothstep(.53, .64, big * .62 + mid * .38 + gut) * uWet; wetK = mix(.42, 1., pud) * uWet;
        diffuseColor.rgb *= mix(1., .5, wetK);
        if (uCover.a > 0.) { float jn = step(max(abs(q.x), abs(q.y)), 9.), wob = (vn(vWP.xz * .11) - .5) * .9 + (fine - .5) * .22, tr = smoothstep(.06, .34, abs(abs(mod(lanes + wob, 3.4) - 1.7) - .8)), sn = clamp(mix(.42 + tr * .5, .6, jn) + smoothstep(6.4, 8.6, lanes) * .6 + (mid - .5) * .95 + (big - .5) * .7 + (fine - .5) * .3, 0., 1.) * uCover.a; diffuseColor.rgb = mix(diffuseColor.rgb, uCover.rgb * (.75 + .25 * fine), sn); wetK *= 1. - sn; pud *= 1. - sn; }`,
      rough: 'roughnessFactor = mix(roughnessFactor, .12, pud * .9); roughnessFactor = mix(roughnessFactor, roughnessFactor * .62, uWet);',
      normal: 'normal = normalize(mix(normal, normalize(vNormal), pud * .93));',
      emissive: `{ float cb = abs(lanes - 8.78), ac = fwidth(lanes) + .003, st = step(9.6, max(abs(q.x), abs(q.y))); vec3 nc = neonC(h21(floor((vWP.xz + uPitch * 40.5) / uPitch) + (abs(q.x) < 9. ? sign(q.x) : 5. * sign(q.y))) * 3.); totalEmissiveRadiance += nc * st * ((1. - smoothstep(.05, .05 + ac, cb)) * min(1., .1 / ac) * 3.2) + diffuseColor.rgb * nc * st * exp(-cb * .6) * .9; }`,
      out: `{ vec3 V = normalize(cameraPosition - vWP); float nv = max(V.y, .02); vec4 rp = uRM * vec4(vWP.x, 0., vWP.z, 1.); vec2 ru = rp.xy / rp.w; vec2 dn = (wN.xz) * mix(.10, .02, pud); float lod = mix(3.1, .3, pud); float str = mix(.030, .004, pud);
        vec3 rf = vec3(0); str *= clamp(6. / max(length(cameraPosition - vWP), 6.), .15, 1.); for (int i = 0; i < 5; i++){ float t = float(i) - 2.; rf += textureLod(tRefl, ru + dn + vec2(0., t * str), lod).rgb; } rf = min(rf / 5., vec3(6.));
        rf = mix(vec3(dot(rf, vec3(.3, .6, .1))), rf, .82); float F = .03 + .97 * pow(1. - nv, 5.); outgoingLight = outgoingLight * (1. - F * wetK * .85) + rf * F * wetK * mix(.8, 1., pud); }` });
    this.ground = new T.Mesh(g, m); this.ground.receiveShadow = true; this.ground.renderOrder = 5; this.group.add(this.ground);
    const wm = new T.MeshStandardMaterial({ map: p, normalMap: pn, roughnessMap: pr, roughness: .85, metalness: 0, envMapIntensity: .6 });
    street(wm, { key: 'walk', ao: false, color: 'float wd = vn(vWP.xz * .5) * .6 + vn(vWP.xz * .06) * .4; diffuseColor.rgb *= mix(.42, .85, wd);', rough: 'roughnessFactor *= mix(.45, 1., wd);' });
    const w = C.buildX + C.walk * 2, d = C.buildZ + C.walk * 2, R = 3, s = new T.Shape(); s.moveTo(-w / 2 + R, -d / 2); s.lineTo(w / 2 - R, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + R); s.lineTo(w / 2, d / 2 - R); s.quadraticCurveTo(w / 2, d / 2, w / 2 - R, d / 2); s.lineTo(-w / 2 + R, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - R); s.lineTo(-w / 2, -d / 2 + R); s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + R, -d / 2);
    const e = new T.ExtrudeGeometry(s, { depth: .11, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2), eu = e.attributes.uv as T.BufferAttribute, ep = e.attributes.position; for (let i = 0; i < eu.count; i++) eu.setXY(i, (ep.getX(i) + ep.getY(i)) / 3, ep.getZ(i) / 3);
    const im = new T.InstancedMesh(e, wm, (C.blocksX + 6) * (C.blocksZ + 6)); let k = 0; for (let i = -3; i <= C.blocksX + 2; i++) for (let j = -3; j <= C.blocksZ + 2; j++) im.setMatrixAt(k++, new T.Matrix4().setPosition((i - C.blocksX / 2 + .5) * C.pitchX, 0, (j - C.blocksZ / 2 + .5) * C.pitchZ)); im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = 4; this.group.add(im);
  }
  private scat: { i: T.InstancedMesh; l: T.Matrix4[]; near: T.Matrix4[]; far: number }[] = []; private anchor = new T.Vector3(1e9);
  private inst(m: Model, list: T.Matrix4[], refl = false, shadow = true, tweak?: (n: string, m: T.MeshStandardMaterial) => T.MeshStandardMaterial | void) { for (const p of m.parts) { let mt = p.mat; mt = tweak?.(p.mat.name, mt) ?? street(mt); const i = new T.InstancedMesh(p.geo, mt, list.length); list.forEach((x, k) => i.setMatrixAt(k, x)); i.castShadow = shadow; i.receiveShadow = true; i.frustumCulled = false; this.scat.push({ i, l: list, near: list, far: refl ? 150 : 62 }); if (refl) i.layers.enable(REFLECT); this.group.add(i); } }
  private async props(r: () => number) {
    const C = this.C, [lamp, hyd, bag, box, bar, esc] = await Promise.all(['street_lamp_01', 'fire_hydrant', 'trashbag', 'utility_box_01', 'concrete_road_barrier', 'fire_escape'].map(model)), M = (x: number, y: number, z: number, a = 0, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a), new T.Vector3(s, s, s));
    const hx = C.buildX / 2 + C.walk, hz = C.buildZ / 2 + C.walk, Hy: T.Matrix4[] = [], Bg: T.Matrix4[] = [], Bx: T.Matrix4[] = [], Br: T.Matrix4[] = [], Es: T.Matrix4[] = [];
    const lamps: T.Matrix4[] = []; for (let i = 0; i < C.blocksX; i++) { for (let j = 0; j < C.blocksZ; j++) { const cx = (i - C.blocksX / 2 + .5) * C.pitchX, cz = (j - C.blocksZ / 2 + .5) * C.pitchZ;
        const L = (x: number, z: number) => { lamps.push(M(cx + x, .15, cz + z, r() * 6)); this.lampPos.push(new T.Vector3(cx + x, 3.62, cz + z)); this.lampK.push(Math.abs(Math.abs(z) - hz) < 1 ? 0 : 1); };
        const kd = this.w.kind(i, j); for (const s of [-1, 1]) { for (const x of [-34.5, -11.5, 11.5, 34.5]) L(x, s * (hz - .7)); for (const z of [-24, 0, 24]) L(s * (hx - .7), z); if (kd === 'lot') continue;
          Hy.push(M(cx + s * (r() * 20 + 4), .15, cz + s * (hz - 1.1), r() * 6)); if (kd === 'tower') continue; Bx.push(M(cx + s * 27, .15, cz - s * (C.buildZ / 2 + .5), 0, 1.15));
          for (let k = 0; k < 7; k++) Bg.push(M(cx - s * 19 + r() * 2.2, .15 + (k > 4 ? .3 : 0), cz + s * (C.buildZ / 2 + .5 + r() * .8), r() * 6, .9 + r() * .4));
          const fl = Math.floor(r() * 2) + 1; for (let f = 0; f < 3; f++) Es.push(M(cx + s * 12 * fl, 5.6 + f * 3, cz + s * (C.buildZ / 2 + .95), s > 0 ? 0 : Math.PI)); } }
    }
    this.inst(lamp, lamps, true, true, (n, m) => { if (/bulb|glass/.test(n)) { const g = new T.MeshStandardMaterial({ color: 0x000000, emissive: 0xffa040, emissiveIntensity: /bulb/.test(n) ? 40 : 1.6, transparent: false }); return street(g, { key: 'bulb' }); } });
    const b = this.bounds; void b; for (const g of this.w.gaps) for (let k = -5; k <= 5; k++) Br.push(M(g.x + (g.alongX ? 0 : k * 1.7), 0, g.z + (g.alongX ? k * 1.7 : 0), g.alongX ? Math.PI / 2 : 0));
    this.inst(hyd, Hy, false, true, (_, m) => { m.color.set(0xff6a4a); return street(m); }); this.inst(bag, Bg); this.inst(box, Bx); this.inst(bar, Br, true);
    const ed = { ...esc, parts: esc.parts.filter(p => /platform_middle|railing_middle|stairs/.test(p.name)) }; if (ed.parts.length) this.inst({ ...ed, parts: ed.parts.map(p => { p.geo.computeBoundingBox(); const y = p.geo.boundingBox!.min.y; p.geo.translate(0, /platform/.test(p.name) ? -4.12 : /rail/.test(p.name) ? -5.12 : -3.11, 0); void y; return p; }) }, Es);
  }
  private async roofs() {
    const [m, n] = await Promise.all([tex('concrete_wall_008_Diffuse', true), tex('concrete_wall_008_nor_gl')]), mt = street(new T.MeshStandardMaterial({ map: m, normalMap: n, roughness: .9 }), { key: 'roof', color: 'diffuseColor.rgb *= .5;' });
    const all = Object.values(this.kinds).flatMap(b => b.spots.map(s => ({ s, b }))), g = new T.BoxGeometry(1, 1, 1); this.roof = new T.InstancedMesh(g, mt, all.length * 3); let k = 0; const r = rng(5), q = new T.Quaternion();
    for (const { s, b } of all) { q.setFromAxisAngle(new T.Vector3(0, 1, 0), s.rot); const y = b.info.floors * 3 + .9; const at = (x: number, z: number) => new T.Vector3(x, 0, z).applyQuaternion(q).add(new T.Vector3(s.x, .15, s.z));
      const P = (x: number, yy: number, z: number, a: number, h: number, c: number) => this.roof.setMatrixAt(k++, new T.Matrix4().compose(at(x, z).setY(yy + h / 2 + .15), q, new T.Vector3(a, h, c)));
      P(0, y - .4, 0, b.info.w - .5, .5, b.info.d - .5); P((r() - .5) * b.info.w * .5, y, (r() - .5) * 4, 2.5 + r() * 2, 1.6 + r() * 1.6, 2.5 + r() * 2); P((r() - .5) * b.info.w * .7, y, (r() - .5) * 6, 1.4, 1.1, 1.8); }
    this.roof.castShadow = this.roof.receiveShadow = true; this.roof.frustumCulled = false; this.roof.layers.enable(REFLECT); this.group.add(this.roof);
  }
  /** Tháp kính phía xa làm đường chân trời thành phố. */
  private towers(r: () => number) { const time = U.uTime, fog = U.uFogD;
    const g = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), m = street(new T.MeshStandardMaterial({ color: 0x2a3038, roughness: .22, metalness: .6, envMapIntensity: .9 }), { key: 'tower', color: 'vec2 wc = vec2(vWP.x + vWP.z, vWP.y) / vec2(1.7, 3.4); vec2 fw = fwidth(wc); vec2 ff = fract(wc); float fr = mix(step(.18, ff.x) * step(.3, ff.y), .57, clamp(max(fw.x, fw.y) * 1.6, 0., 1.)); diffuseColor.rgb *= mix(1.5, .5, fr);',
      emissive: 'float lw = h21(floor(wc) + floor(vWP.xz / 60.)); float ban = h21(vec2(floor(wc.y), floor(vWP.x / 60.))); totalEmissiveRadiance += uWin * fr * mix(step(.86 - ban * .14, lw), .2, clamp(max(fw.x, fw.y) * 1.2 - .3, 0., 1.)) * mix(vec3(1., .58, .26), vec3(.7, .85, 1.), step(.96, lw)) * (.25 + ban * .5); if (vWP.y < 4.4 && vWP.y > .5) totalEmissiveRadiance += uWin * fr * vec3(1., .72, .42) * (.25 + .5 * vn(vWP.xz * .4));' });
    for (let i = 0; i < this.C.blocksX; i++) for (let j = 0; j < this.C.blocksZ; j++) if (this.w.kind(i, j) === 'tower') { const x = this.w.cx(i), z = this.w.cz(j), C = this.C; this.tow.push(new T.Matrix4().makeScale(C.buildX, 9 + Math.floor(r() * 3) * 3.4, C.buildZ).setPosition(x, .15, z)); const two = r() < .4; for (const s of two ? [-1, 1] : [0]) this.tow.push(new T.Matrix4().makeScale(two ? 24 : 40 + r() * 14, 60 + Math.pow(r(), 1.5) * 110, 28 + r() * 10).setPosition(x + s * 17, .15, z)); }
    if (this.tow.length) { const n = new T.InstancedMesh(g, m, this.tow.length); this.tow.forEach((x, k) => n.setMatrixAt(k, x)); n.frustumCulled = false; n.receiveShadow = n.castShadow = true; n.layers.enable(REFLECT); n.layers.enable(CUBE); this.group.add(n); }
    // Ngoài rìa: phố vẫn nối tiếp nhiều dãy, càng xa càng cao, cuối cùng là siêu đô thị. Không có chỗ nào lộ ra khoảng trống.
    const C = this.C, L: Block[] = []; for (let i = -OUT; i < C.blocksX + OUT; i++) for (let j = -OUT; j < C.blocksZ + OUT; j++) { const o = Math.max(-1 - i, i - C.blocksX, -1 - j, j - C.blocksZ), corner = (i < 0 || i >= C.blocksX) && (j < 0 || j >= C.blocksZ); if (o < 0 || o === 0 && !corner) continue; const x = this.w.cx(i), z = this.w.cz(j), h = 14 + r() * 12 + o * (4 + r() * 9); L.push({ x, y: 0, z, w: C.buildX, h, d: C.buildZ }); if (o > 0 && r() < .28 + o * .09) L.push({ x: x + (r() - .5) * 20, y: h - 1, z: z + (r() - .5) * 10, w: 22 + r() * 16, h: 20 + Math.pow(r(), 1.6) * (50 + o * 26), d: 20 + r() * 12 }); }
    const X = OUT * C.pitchX + this.bounds.x1, Z = OUT * C.pitchZ + this.bounds.z1; for (let k = 0; k < 90; k++) { const a = k / 90 * Math.PI * 2, d = 1.02 + r() * .35, w = 46 + r() * 50; L.push({ x: Math.cos(a) * X * d * 1.1, y: -2, z: Math.sin(a) * Z * d * 1.1, w, h: 90 + Math.pow(r(), 1.7) * 330, d: w * (.7 + r() * .5) }); } this.group.add(mega(L));
    this.group.add(flyers(0, 0, Math.max(X, Z) * .8, 34, 105, 130, r, time, fog)); this.map = atlas(); const O: { x: number; y: number; z: number; r: number; h: number }[] = []; for (const t of this.tow) { const e = t.elements; if (e[5] > 60 && O.length < 14) O.push({ x: e[12], y: e[5] * (.45 + r() * .3), z: e[14], r: Math.hypot(e[0], e[10]) * .56, h: 7 }); } if (O.length) this.group.add(rings(O, this.map, time, fog));
  }
  private map: T.CanvasTexture | null = null;
  private tow: T.Matrix4[] = [];
  /** Bãi container: tôn sóng và gỉ sét vẽ bằng công thức, mỗi thùng một màu. */
  private containers() { const L = this.w.boxes, n = L.reduce((a, b) => a + b.stack, 0); if (!n) return; const g = new T.BoxGeometry(2.44, 2.59, 6.06).translate(0, 1.295, 0), m = street(new T.MeshStandardMaterial({ roughness: .62, metalness: .25, envMapIntensity: .7 }), { key: 'cont', color: 'float ce = abs(vLP.x) > 1.215 ? vLP.z : vLP.x, cs = sin(ce * 23.); float cf = step(.14, vLP.y) * step(vLP.y, 2.45) * step(abs(ce), abs(vLP.x) > 1.215 ? 2.9 : 1.1); float ru = vn(vWP.xz * 1.3 + vWP.y * 2.1) * .6 + vn(vec2(ce * 5., vWP.y * .8)) * .4; diffuseColor.rgb *= mix(.75, 1. + cs * .16, cf); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .07, .03), smoothstep(.58, .74, ru + (1. - cf) * .08));', rough: 'roughnessFactor = mix(roughnessFactor, .95, smoothstep(.58, .74, ru));' }), i = new T.InstancedMesh(g, m, n), P = [0x8a2a1c, 0x1f4a6b, 0x2e5a3a, 0xa8641c, 0x7d7d78, 0x5b2f52].map(c => new T.Color(c)); let k = 0; for (const b of L) for (let s = 0; s < b.stack; s++) { i.setMatrixAt(k, new T.Matrix4().makeRotationY(b.long ? Math.PI / 2 : 0).setPosition(b.x, .15 + s * 2.6, b.z)); i.setColorAt(k++, P[Math.floor(b.hue * 997 + s * 3) % 6]); } i.castShadow = i.receiveShadow = true; i.frustumCulled = false; i.layers.enable(REFLECT); this.group.add(i); }
  /** Trả lại bộ nhớ card khi đổi map. */
  dispose() { const seen = new Set<{ dispose(): void }>(); this.group.traverse(o => { const m = o as T.InstancedMesh; if (!m.isMesh) return; seen.add(m.geometry); if (m.isInstancedMesh) m.dispose(); for (const x of [m.material].flat() as T.Material[]) { seen.add(x); for (const v of Object.values(x)) if ((v as T.Texture)?.isTexture) seen.add(v as T.Texture); } }); for (const x of seen) { const im = (x as T.Texture).image as ImageBitmap | undefined; x.dispose(); im?.close?.(); } for (const b of Object.values(this.kinds)) b.dispose(); this.group.clear(); this.scat = []; }
  /** Biển hiệu đèn neon tự vẽ. */
  private signs(r: () => number) {
    const C = this.C, B = new Boards(), sg = C.signs; this.map ??= atlas();
    for (let i = 0; i < C.blocksX; i++) for (let j = 0; j < C.blocksZ; j++) { const cx = this.w.cx(i), cz = this.w.cz(j), k = () => Math.floor(r() * BAN), v = () => Math.floor(r() * 16); if (this.w.kind(i, j) === 'lot') continue; const hx = C.buildX / 2, hz = C.buildZ / 2;
      for (const s of [-1, 1]) { for (let n = 0; n < 5; n++) { if (r() > sg * .8) continue; const p = -25 + n * 11.5 + r() * 4, q = r(); if (q < .34) B.add(cx + p, 4.0, cz + s * (hz + .25), s > 0 ? 0 : Math.PI, 5, 1.25, k()); else if (q < .72) B.fin(cx + p, 6.6 + r() * 2.4, cz + s * (hz + 1.35), Math.PI / 2, 1.5, 6, v(), true); else B.fin(cx + p, 5.0, cz + s * (hz + 1.9), Math.PI / 2, 3.2, .8, k()); }
        for (const p of [-13, 9]) if (r() < sg * .7) r() < .5 ? B.add(cx + s * (hx + .25), 4.0, cz + p + r() * 5, s * Math.PI / 2, 5, 1.25, k()) : B.fin(cx + s * (hx + 1.35), 6.8 + r() * 2, cz + p + r() * 5, 0, 1.5, 6, v(), true); } }
    // Biển báo ở mọi lối ra khỏi map, để biết vì sao có rào.
    for (const g of this.w.gaps) { const a = g.alongX ? (g.x > 0 ? -Math.PI / 2 : Math.PI / 2) : (g.z > 0 ? Math.PI : 0); B.add(g.x + (g.alongX ? -Math.sign(g.x) * .7 : 0), 3.1, g.z + (g.alongX ? 0 : -Math.sign(g.z) * .7), a, 9, 2.25, BAN); }
    this.group.add(B.mesh(this.map));
  }
  castAll(on: boolean) { for (const b of Object.values(this.kinds)) { if (on) b.fill(b.box, b.spots); for (const i of b.box) i.castShadow = on; } for (const s of this.scat) { s.i.count = s.l.length; s.l.forEach((m, k) => s.i.setMatrixAt(k, m)); part(s.i.instanceMatrix, s.l.length); } this.roof.castShadow = on; }
  private f = new T.Frustum(); private pm = new T.Matrix4(); private sp = new T.Sphere();
  /** Chọn nhà trong tầm nhìn, gần thì bản chi tiết. Chỉ làm lại khi camera đã dịch hoặc quay đủ nhiều. */
  update(cam: T.PerspectiveCamera, force = false) {
    const d = cam.getWorldDirection(new T.Vector3()); if (!force && this.last.distanceToSquared(cam.position) < 4 && d.dot(this.lastDir) > .9994) return; this.last.copy(cam.position); this.lastDir.copy(d);
    this.f.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.drawn = 0;
    if (Math.hypot(this.anchor.x - cam.position.x, this.anchor.z - cam.position.z) > 35) { this.anchor.copy(cam.position); const { x, z } = cam.position; for (const b of Object.values(this.kinds)) b.close = b.spots.filter(s => Math.hypot(s.x - x, s.z - z) < this.far + 40); for (const s of this.scat) s.near = s.l.filter(m => Math.hypot(m.elements[12] - x, m.elements[14] - z) < s.far + 40); }
    for (const b of Object.values(this.kinds)) { const H: Spot[] = [], X: Spot[] = [], A: Spot[] = []; b.close.sort((p, q) => Math.hypot(p.x - cam.position.x, p.z - cam.position.z) - Math.hypot(q.x - cam.position.x, q.z - cam.position.z)); for (const s of b.close) { const D = Math.hypot(s.x - cam.position.x, s.z - cam.position.z); this.sp.center.set(s.x, s.h / 2, s.z); this.sp.radius = Math.hypot(s.r, s.h / 2) + 5; if (D > this.far) continue; const vis = D < s.r + 8 || this.f.intersectsSphere(this.sp); if (!vis) { if (D < 170) A.push(s); continue; } this.drawn++; (D - s.r > this.hiDist || !this.sees(cam.position, s) ? X : H).push(s); }
      b.fill(b.hi, H, 1); b.fill(b.box, [...X, ...H, ...A], 3); b.boxN = X.length; }
    const M = this.sp.center; for (const s of this.scat) { let n = 0; for (const m of s.near) { M.setFromMatrixPosition(m); const D = Math.hypot(M.x - cam.position.x, M.z - cam.position.z); this.sp.radius = 4; if (D > s.far || (D > 9 && !this.f.intersectsSphere(this.sp))) continue; s.i.setMatrixAt(n++, m); } s.i.count = n; s.i.visible = n > 0; part(s.i.instanceMatrix, n); }
  }
  /** Có đường nhìn thẳng từ camera tới một góc nào của căn nhà không (chỉ xét mặt bằng ô phố). */
  private sees(c: T.Vector3, s: Spot) { const a = Math.abs(Math.sin(s.rot)) > .5, hw = (a ? s.d : s.w) / 2 + .3, hd = (a ? s.w : s.d) / 2 + .3; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const x = s.x + i * hw, z = s.z + j * hd; let ok = true; for (const b of this.solids) { let t0 = 0, t1 = 1; const dx = x - c.x, dz = z - c.z; for (const [p, d, lo, hi] of [[c.x, dx, b.x0, b.x1], [c.z, dz, b.z0, b.z1]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) t1 = -1; continue; } const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t1 > t0 + 1e-4) { ok = false; break; } } if (ok) return true; } return false; }
  /** Lượt phản chiếu vẽ mọi nhà bằng khối hộp; lượt chính chỉ vẽ hộp cho nhà ở xa hoặc bị che. */
  pass(reflect: boolean) { for (const b of Object.values(this.kinds)) for (const i of b.box) { i.count = reflect ? b.spots.length ? (i.userData.all ?? i.count) : 0 : b.boxN; i.visible = i.count > 0; } }
}
