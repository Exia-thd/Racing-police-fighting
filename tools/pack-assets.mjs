// raw/ → public/assets/: gộp lưới theo vật liệu, tạo 2 mức chi tiết, ghép module thành nhà, thu nhỏ ảnh sang WebP.
import fs from 'node:fs'; import path from 'node:path'; import { fork } from 'node:child_process';
import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp';
await MeshoptSimplifier.ready;
const OUT = 'public/assets', io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const mul = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
const det = m => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
/** Lấy hết tam giác của một nút, đã đổi sang toạ độ thế giới. */
function grab(node, deep = true) {
  const r = []; const go = n => {
    const M = n.getWorldMatrix(), flip = det(M) < 0;
    for (const p of n.getMesh()?.listPrimitives() ?? []) {
      const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), I = p.getIndices(), c = P.getCount();
      const o = { mat: p.getMaterial(), pos: new Float32Array(c * 3), nor: new Float32Array(c * 3), uv: new Float32Array(c * 2), idx: I ? Uint32Array.from(I.getArray()) : Uint32Array.from({ length: c }, (_, i) => i) }, e = [];
      const s2 = [0, 4, 8].map(k => M[k] ** 2 + M[k + 1] ** 2 + M[k + 2] ** 2);
      for (let i = 0; i < c; i++) {
        P.getElement(i, e); o.pos.set(mul(M, e[0], e[1], e[2], 1), i * 3);
        if (N) { N.getElement(i, e); const v = mul(M, e[0] / s2[0], e[1] / s2[1], e[2] / s2[2], 0), l = Math.hypot(...v) || 1; o.nor.set(v.map(x => x / l), i * 3); }
        if (U) { U.getElement(i, e); o.uv.set([e[0], e[1]], i * 2); }
      }
      if (flip) for (let i = 0; i < o.idx.length; i += 3) { const t = o.idx[i]; o.idx[i] = o.idx[i + 1]; o.idx[i + 1] = t; }
      r.push(o);
    } if (deep) n.listChildren().forEach(go);
  }; go(node); return r;
}
const xf = (g, f, rot = 0, s = 1) => { const c = Math.cos(rot), d = Math.sin(rot), o = { ...g, pos: g.pos.slice(), nor: g.nor.slice() };
  for (let i = 0; i < o.pos.length; i += 3) { const [x, y, z] = f(g.pos[i], g.pos[i + 1], g.pos[i + 2]); o.pos[i] = (x * c + z * d) * s; o.pos[i + 1] = y * s; o.pos[i + 2] = (-x * d + z * c) * s; const a = g.nor[i], b = g.nor[i + 2]; o.nor[i] = a * c + b * d; o.nor[i + 2] = -a * d + b * c; } return o; };
function join(l) { const nv = l.reduce((a, g) => a + g.pos.length / 3, 0), o = { mat: l[0].mat, pos: new Float32Array(nv * 3), nor: new Float32Array(nv * 3), uv: new Float32Array(nv * 2), idx: new Uint32Array(l.reduce((a, g) => a + g.idx.length, 0)) }; let v = 0, k = 0; for (const g of l) { o.pos.set(g.pos, v * 3); o.nor.set(g.nor, v * 3); o.uv.set(g.uv, v * 2); for (const i of g.idx) o.idx[k++] = i + v; v += g.pos.length / 3; } return o; }
const group = (l, key) => { const m = new Map(); for (const g of l) { const k = key(g); (m.get(k) ?? m.set(k, []).get(k)).push(g); } return m; };
/** Giảm tam giác tới sai số `err` (mét), rồi bỏ đỉnh thừa và gộp đỉnh trùng. */
function slim(g, ratio, err, sloppy = false, flat = false) {
  const key = new Map(), rm = new Uint32Array(g.pos.length / 3); let n = 0; const keep = [];
  for (let i = 0; i < rm.length; i++) { const k = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]].map(x => Math.round(x * 2e4)).join() + '|' + (flat ? 0 : 1) * 1 + [flat ? 0 : g.nor[i * 3], flat ? 0 : g.nor[i * 3 + 1], flat ? 0 : g.nor[i * 3 + 2]].map(x => Math.round(x * 50)).join() + '|' + Math.round(g.uv[i * 2] * 4096) + ',' + Math.round(g.uv[i * 2 + 1] * 4096); let j = key.get(k); if (j === undefined) { key.set(k, j = n++); keep.push(i); } rm[i] = j; }
  const pick = (a, s, K) => { const r = new Float32Array(K.length * s); K.forEach((i, j) => { for (let q = 0; q < s; q++) r[j * s + q] = a[i * s + q]; }); return r; };
  let pos = pick(g.pos, 3, keep), nor = pick(g.nor, 3, keep), uv = pick(g.uv, 2, keep), idx = g.idx.map(i => rm[i]);
  if (ratio < 1) { const sc = MeshoptSimplifier.getScale(pos, 3) || 1, t = Math.max(3, Math.floor(idx.length * ratio / 3) * 3);
    const at = new Float32Array(pos.length / 3 * 5); for (let i = 0; i < pos.length / 3; i++) at.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
    [idx] = sloppy ? MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, t, err / sc) : MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 5, flat ? [0, 0, 0, .1, .1] : [.4, .4, .4, .3, .3], null, t, Math.min(1, err / sc), ['Prune']); }
  if (flat) { const T = idx.length, P = new Float32Array(T * 3), N = new Float32Array(T * 3), U = new Float32Array(T * 2); for (let i = 0; i < T; i += 3) { const q = [0, 1, 2].map(k => [...pos.subarray(idx[i + k] * 3, idx[i + k] * 3 + 3)]), u = q[1].map((x, j) => x - q[0][j]), v = q[2].map((x, j) => x - q[0][j]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) { P.set(q[k], (i + k) * 3); N.set(n.map(x => x / l), (i + k) * 3); U.set([uv[idx[i + k] * 2], uv[idx[i + k] * 2 + 1]], (i + k) * 2); } } return slim({ mat: g.mat, pos: P, nor: N, uv: U, idx: Uint32Array.from({ length: T }, (_, i) => i) }, 1, 0); }
  const used = new Map(), K = []; idx = Uint32Array.from(idx, i => { let j = used.get(i); if (j === undefined) { used.set(i, j = K.length); K.push(i); } return j; });
  return { mat: g.mat, pos: pick(pos, 3, K), nor: pick(nor, 3, K), uv: pick(uv, 2, K), idx };
}
async function write(file, parts, size, extras = {}) {
  const d = new Document(), b = d.createBuffer(), sc = d.createScene(), mats = new Map(), texs = new Map(); let tri = 0;
  const tex = async (t, s) => { if (!t) return null; const k = t.getImage(); if (!texs.has(k)) { const m = await sharp(k).metadata(); texs.set(k, d.createTexture(t.getName() || 't').setMimeType('image/webp').setImage(await sharp(k).resize(Math.min(s, m.width), Math.min(s, m.height)).webp({ quality: 86, alphaQuality: 90 }).toBuffer())); } return texs.get(k); };
  const { EXTTextureWebP } = await import('@gltf-transform/extensions'); d.createExtension(EXTTextureWebP).setRequired(true);
  for (const [name, g] of parts) { if (!g.idx.length) continue; tri += g.idx.length / 3;
    let m = mats.get(g.mat); if (!m) { const s = g.mat, S = typeof size == 'function' ? size(s?.getName() ?? '') : size; m = d.createMaterial(s?.getName() ?? 'none');
      if (s) { m.setBaseColorFactor(s.getBaseColorFactor()).setMetallicFactor(s.getMetallicFactor()).setRoughnessFactor(s.getRoughnessFactor()).setEmissiveFactor(s.getEmissiveFactor()).setAlphaMode(s.getAlphaMode()).setAlphaCutoff(s.getAlphaCutoff()).setDoubleSided(s.getDoubleSided()).setNormalScale(s.getNormalScale());
        if (S) m.setBaseColorTexture(await tex(s.getBaseColorTexture(), S)).setNormalTexture(await tex(s.getNormalTexture(), S)).setMetallicRoughnessTexture(await tex(s.getMetallicRoughnessTexture(), S)).setEmissiveTexture(await tex(s.getEmissiveTexture(), S)); } mats.set(g.mat, m); }
    const acc = (a, t) => d.createAccessor().setArray(a).setType(t).setBuffer(b), hasTex = m.getBaseColorTexture() || m.getNormalTexture() || m.getMetallicRoughnessTexture() || m.getEmissiveTexture();
    const nor = Int8Array.from(g.nor, x => Math.round(Math.max(-1, Math.min(1, x)) * 127)), n4 = new Int8Array(nor.length / 3 * 4); for (let i = 0; i < nor.length / 3; i++) n4.set(nor.subarray(i * 3, i * 3 + 3), i * 4);
    const p = d.createPrimitive().setAttribute('POSITION', acc(g.pos, 'VEC3')).setAttribute('NORMAL', acc(g.nor, 'VEC3')).setIndices(acc(g.pos.length / 3 < 65535 ? Uint16Array.from(g.idx) : g.idx, 'SCALAR')).setMaterial(m); if (hasTex || extras.kit) p.setAttribute('TEXCOORD_0', acc(g.uv, 'VEC2'));
    sc.addChild(d.createNode(name).setMesh(d.createMesh(name).addPrimitive(p))); }
  d.getRoot().setExtras(extras); sc.setExtras(extras); fs.mkdirSync(OUT + '/models', { recursive: true }); const f = `${OUT}/models/${file}.glb`; await io.write(f, d); console.log(file.padEnd(12), Math.round(tri / 100) / 10 + 'k tam giác', parts.length + ' phần', (fs.statSync(f).size / 1e6).toFixed(1) + 'MB');
}
const all = d => { const r = []; d.getRoot().listScenes()[0].traverse(n => r.push(n)); return r; };
const box = l => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const g of l) for (let i = 0; i < g.pos.length; i++) { a[i % 3] = Math.min(a[i % 3], g.pos[i]); b[i % 3] = Math.max(b[i % 3], g.pos[i]); } return [a, b]; };

// ---- Xe: mũi quay về +Z, mặt đất y = 0, đúng chiều dài thật (mét)
const LEN = { cop: 5.1, armored: 6.3, phoenix: 4.75, taxi: 5.1, kiri: 4.4, fair84: 5.2, lct07: 6.2, shvan: 5.0, milano: 3.85, player: 4.62 };
async function car(k) {
  const pl = k === 'player', d = await io.read(pl ? 'raw/car/CarConcept.glb' : `raw/cars/${k}.glb`), body = [], wheels = [];
  // Giấy phép của Car Concept không gồm logo Khronos: gỡ khỏi lốp và màn hình trong khoang lái.
  if (pl) for (const m of d.getRoot().listMaterials()) { if (m.getName() === 'Tireside') m.setBaseColorTexture(null).setNormalTexture(null).setBaseColorFactor([.012, .012, .012, 1]); if (m.getName() !== 'Dashboard' && m.getEmissiveTexture()) m.setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]); }
  const W = /^wheel_?(rr|rl|fr|fl|\d+|front_?(left|right|l$|r$)|rear_?(left|right|l$|r$))$/i;
  const go = n => { const nm = n.getName(); if (pl && /License|Emblem|Wipers$/.test(nm)) return; if (W.test(nm)) { wheels.push(grab(n)); return; } body.push(...grab(n, false)); n.listChildren().forEach(go); };
  d.getRoot().listScenes()[0].listChildren().forEach(go); if (wheels.length !== 4) throw Error(k + ' bánh ' + wheels.length);
  const wb = wheels.map(w => { const [a, b] = box(w); return a.map((x, i) => (x + b[i]) / 2); });
  // Trục dài của xe là trục có hai cặp bánh cách nhau xa nhất; đầu xe là phía có vô lăng/đèn pha.
  const ax = Math.max(...wb.map(c => c[0])) - Math.min(...wb.map(c => c[0])) > Math.max(...wb.map(c => c[2])) - Math.min(...wb.map(c => c[2])) ? 0 : 2;
  const st = all(d).find(n => /steering_?wheel/i.test(n.getName())), [ba, bb] = box([...body, ...wheels.flat()]), mid = wb.reduce((s, c) => s + c[ax], 0) / 4;
  let sign = st ? Math.sign(box(grab(st)).reduce((s, c) => s + c[ax] / 2, 0) - mid) : -1; if (k === 'lct07' || k === 'fair84' || k === 'cop') sign = -1; if (pl) sign = 1;
  const rot = ax === 0 ? (sign > 0 ? -Math.PI / 2 : Math.PI / 2) : (sign > 0 ? 0 : Math.PI), s = LEN[k] / (bb[ax] - ba[ax]);
  const ground = Math.min(...wheels.map(w => box(w)[0][1])), oc = [0, 1, 2].map(i => i === 1 ? ground : i === ax ? mid : (wb[0][i] + wb[1][i] + wb[2][i] + wb[3][i]) / 4), N = l => l.map(g => xf(g, (x, y, z) => [x - oc[0], y - oc[1], z - oc[2]], rot, s));
  const B = N(body), Ws = wheels.map(N), c = Ws.map(w => { const [a, b] = box(w); return { c: a.map((x, i) => (x + b[i]) / 2), r: (b[1] - a[1]) / 2, w }; });
  // Bánh sau bên trái (x > 0) luôn thẳng lái, dùng làm mẫu cho cả bốn bánh.
  const rear = c.filter(w => w.c[2] < 0 && w.c[0] > 0)[0], wm = rear.w.map(g => xf(g, (x, y, z) => [x - rear.c[0], y - rear.c[1], z - rear.c[2]]));
  const ex = { wheels: c.map(w => w.c.map(x => +x.toFixed(3))), r: +rear.r.toFixed(3), box: box(B).map(v => v.map(x => +x.toFixed(3))) };
  const R = (m, lo) => { const n = m?.getName() ?? ''; if (/bottom|mechanical|engine/i.test(n)) return lo ? [.06, .06] : [.35, .012]; if (/interior|seat|floormat|hardware/i.test(n)) return lo ? [.08, .06] : [.5, .006]; return lo ? [.2, .025] : pl ? [.75, .0012] : [1, 0]; };
  const size = n => /body|paint/i.test(n) ? 1024 : /bottom|plate/i.test(n) ? 256 : 512;
  for (const lo of pl ? [0] : [0, 1]) { const parts = [];
    for (const [p, l] of [['body', B], ['wheel', wm]]) for (const [m, gs] of group(l, g => g.mat)) { const j = join(gs), [r, e] = R(m, lo); parts.push([`${p}:${m?.getName() ?? 'none'}`, slim(j, p === 'wheel' && !lo ? Math.min(r, .7) : r, p === 'wheel' && !lo ? .003 : e)]); }
    await write(lo ? k + '_lo' : k, parts, lo ? 0 : size, ex); }
}

// ---- Nhà: ghép từ bộ module, lưới 3 m, mỗi tầng 3 m (bộ gốc cách hàng 4 m)
const rnd = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, ((s ^ s >>> 14) >>> 0) / 4294967296));
const FAC = { style: 'fac', id: 'modular_factory_facade' }, APT = { style: 'apt', id: 'modular_urban_apartments_facade' };
const kits = {};
async function kit(K) { if (kits[K.style]) return kits[K.style]; const d = await io.read(`raw/${K.id}/${K.id}.gltf`), m = new Map(); for (const n of all(d)) if (n.getMesh()) m.set(n.getName(), n); const cache = new Map();
  // Gốc module: góc trái dưới của ô tường cùng tên.
  return kits[K.style] = (wall, extra) => { const key = wall + extra; if (!cache.has(key)) { const wn = m.get(wall); if (!wn) throw Error('thiếu ' + wall); const w = grab(wn), [a, b] = box(w), ox = Math.round(a[0]), oy = Math.round(a[1]), oz = Math.round(b[2] - .1), l = [...w]; for (const e of extra.split(',').filter(Boolean)) { const q = m.get(e); if (!q) throw Error('thiếu ' + e); l.push(...grab(q)); } cache.set(key, l.map(g => xf(g, (x, y, z) => [x - ox, y - oy, z - oz]))); } return cache.get(key); }; }
async function strip(K, name) { kits[K.style + name] ??= (async () => { const d = await io.read(`raw/${K.id}/${K.id}.gltf`), n = all(d).find(n => n.getName() === name), g = grab(n), [a] = box(g); return g.map(q => xf(q, (x, y, z) => [x - Math.round(a[0]), y - Math.floor(a[1] + .01), z])); })(); return kits[K.style + name]; }
async function building(name, K, bays, deep, floors, seed) {
  const r = rnd(seed), get = await kit(K), out = [], F = K === FAC;
  const st = F ? { base: 'base_standard_standard_01', dado: 'dado_standard_standard_01', c1: 'cornice01_standard_standard_01', c2: 'cornice03_standard_standard_01', crown: 'crown_standard_standard_01' } : { base: 'base_standard_01', dado: 'dado_standard_standard_01', c1: 'cornice_standard_standard_01', c2: 'cornice_standard_standard_01', crown: 'crown_standard_standard_01' };
  const S = {}; for (const [k, v] of Object.entries(st)) S[k] = await strip(K, v);
  const kindF = ['tall_large', 'centered_large', 'centered_medium', 'centered_double'][Math.floor(r() * 4)], kindA = ['centered_large', 'centered_double', 'centered_small'][Math.floor(r() * 3)];
  const wall = 'wall_standard_standard_01', H = 1.2; // bệ cao 1,2 m
  const side = (n, plain, place) => { const door = 1 + Math.floor(r() * (n - 2)); let x = 0;
    for (let i = 0; i < n; i++) {
      for (let f = 0; f < floors; f++) { let l;
        if (plain) l = get(wall, '');
        else if (f === 0) { if (F && i + 2 <= n && i === door - 1 && r() < .8) { l = get('wall_door_garage_centered_01', 'door_garage_centered_01'); for (const g of l) out.push(place(g, i * 3, 0)); continue; } if (F && i === door) continue; l = i === door || r() < .25 ? get('wall_door_centered_large_01', 'door_centered_large_01') : F ? get('wall_window_centered_large_01', 'window_centered_large_01') : get('wall_window_centered_large_01', 'window_centered_large_01'); }
        else if (F) { if (kindF === 'tall_large') { const row = f === 1 ? '02' : f === floors - 1 ? '04' : '02'; l = get('wall_window_tall_large_' + row, 'window_tall_large_' + row); } else { const row = f === floors - 1 ? '04' : f % 2 ? '02' : '01'; l = get(`wall_window_${kindF}_${row}`, `window_${kindF}_${row}`); } }
        else { const row = f === floors - 1 ? '03' : f % 2 ? '01' : '02'; l = get(`wall_window_${kindA}_${row}`, `window_${kindA}_${row}`); }
        for (const g of l) out.push(place(g, i * 3, f * 3)); }
      x += 3; for (const [k, y] of [['base', -1.2 + 0], ['dado', -.5], ['c2', 3 - .12], ['crown', floors * 3]]) { if (plain && k === 'c2') continue; for (const g of S[k]) out.push(place(g, i * 3, k === 'base' ? -.9 : y)); } } };
  const W = bays * 3, D = deep * 3, at = (rot, dx, dz) => (g, x, y) => xf(xf(g, (a, b, c) => [a + x, b + y, c]), (a, b, c) => [a, b, c], rot) && (() => { const q = xf(g, (a, b, c) => [a + x, b + y, c], rot); for (let i = 0; i < q.pos.length; i += 3) { q.pos[i] += dx; q.pos[i + 2] += dz; } return q; })();
  side(bays, false, at(0, -W / 2, D / 2)); side(bays, false, at(Math.PI, W / 2, -D / 2)); side(deep, false, at(Math.PI / 2, W / 2, D / 2)); side(deep, false, at(-Math.PI / 2, -W / 2, -D / 2));
  const lift = l => l.map(g => xf(g, (x, y, z) => [x, y + .9, z]));
  for (const lo of [0]) { const parts = []; for (const [m, gs] of group(lift(out), g => g.mat)) { const n = m.getName(), W2 = /brick$|plaster/.test(n); if (lo && /doors/.test(n)) continue; parts.push([n, join(gs.map(g => lo ? slim(g, W2 ? .02 : .08, W2 ? .08 : .15, !W2, true) : slim(g, W2 ? .06 : .4, W2 ? .012 : .012)))]); }
    await write(name + (lo ? '_lo' : ''), parts, 0, { w: W, d: D, h: floors * 3 + .9 + (F ? .32 : .75), kit: K.style, floors }); }
}
/** Vật liệu của bộ nhà để riêng, mọi căn nhà dùng chung. */
async function mats() { for (const K of [FAC, APT]) { const d = await io.read(`raw/${K.id}/${K.id}.gltf`), seen = new Set(), parts = []; for (const n of all(d)) for (const g of n.getMesh() ? grab(n, false) : []) if (!seen.has(g.mat)) { seen.add(g.mat); parts.push([g.mat.getName(), { ...g, idx: g.idx.slice(0, 3) }]); } await write('mat_' + K.style, parts, n => /brick$|plaster/.test(n) ? 1024 : 512); } }
async function props() {
  const L = [['street_lamp_01', .05, .01], ['fire_hydrant', .04, .006, /_aged/], ['trashbag', .2, .01], ['utility_box_01', .4, .003], ['concrete_road_barrier', .02, .006], ['modular_fire_escape', .3, .012]];
  for (const [id, r, e, skip] of L) { const d = await io.read(`raw/${id}/${id}.gltf`), l = all(d).filter(n => n.getMesh() && !(skip?.test(n.getName()))); if (id === 'modular_fire_escape') { const parts = []; for (const n of l) for (const g of grab(n)) parts.push([n.getName() + ':' + g.mat.getName(), slim(g, r, e)]); await write('fire_escape', parts, 512); continue; }
    const gs = l.flatMap(n => grab(n)), [a, b] = box(gs), c = gs.map(g => xf(g, (x, y, z) => [x - (a[0] + b[0]) / 2, y - a[1], z - (a[2] + b[2]) / 2])); await write(id, [...group(c, g => g.mat)].map(([m, q]) => [m.getName(), slim(join(q), /bulb|glass/.test(m.getName()) ? 1 : r, e)]), 512); } }
async function textures() { fs.mkdirSync(OUT + '/tex', { recursive: true }); await Promise.all(fs.readdirSync('raw/tex').map(f => sharp('raw/tex/' + f).resize(/asphalt_02|clean_asphalt/.test(f) ? 2048 : 1024).webp({ quality: 88 }).toFile(`${OUT}/tex/${f.replace('.jpg', '.webp')}`))); for (const f of fs.readdirSync('raw/hdri')) fs.copyFileSync('raw/hdri/' + f, `${OUT}/tex/${f}`); }

const JOBS = { ...Object.fromEntries(Object.keys(LEN).map(k => [k, () => car(k)])), mats, props, textures,
  b0: () => building('b0', FAC, 6, 4, 4, 11), b1: () => building('b1', APT, 5, 4, 5, 23), b2: () => building('b2', FAC, 8, 4, 5, 37), b3: () => building('b3', APT, 6, 4, 6, 41), b4: () => building('b4', FAC, 5, 4, 6, 59), b5: () => building('b5', APT, 4, 4, 4, 67) };
if (process.send) process.on('message', async j => { try { await JOBS[j](); process.send({ ok: j }); } catch (e) { process.send({ err: j + ' ' + e.stack }); } });
else { const want = process.argv.slice(2), todo = want.length ? want : Object.keys(JOBS); let bad = 0;
  await Promise.all(Array.from({ length: Math.min(5, todo.length) }, () => new Promise(done => { const w = fork(import.meta.filename), next = () => { const j = todo.shift(); j ? w.send(j) : (w.kill(), done()); }; w.on('message', m => { if (m.err) { bad++; console.log('LỖI', m.err); } next(); }); next(); }))); process.exit(bad ? 1 : 0); }
