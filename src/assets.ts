import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
export type Part = { name: string; geo: T.BufferGeometry; mat: T.MeshStandardMaterial };
export type Model = { parts: Part[]; extras: any };
const base = import.meta.env.BASE_URL, L = new GLTFLoader(), TL = new T.TextureLoader();
export const progress = { done: 0, total: 0, on: () => {} };
const track = async <X>(p: Promise<X>) => { progress.total++; const r = await p; progress.done++; progress.on(); return r; };
export const model = (n: string): Promise<Model> => track(L.loadAsync(`${base}assets/models/${n}.glb`)).then(g => {
  const parts: Part[] = []; g.scene.traverse(o => { const m = o as T.Mesh; if (m.isMesh) parts.push({ name: m.parent && m.parent !== g.scene && !m.name ? m.parent.name : (m.userData.name ?? m.name), geo: m.geometry, mat: m.material as T.MeshStandardMaterial }); });
  for (const p of parts) for (const k of ['map', 'normalMap', 'roughnessMap'] as const) if (p.mat[k]) p.mat[k]!.anisotropy = 8;
  return { parts, extras: g.scene.userData };
});
/** Nguyên cảnh GLB, dùng cho nhân vật có xương. */
export const gltf = (n: string) => track(L.loadAsync(`${base}assets/${n}.glb`));
export const tex = (n: string, srgb = false) => track(TL.loadAsync(`${base}assets/tex/${n}.webp`)).then(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; });
export const hdr = (n: string) => track(new RGBELoader().loadAsync(`${base}assets/tex/${n}.hdr`)).then(t => { t.mapping = T.EquirectangularReflectionMapping; return t; });
export const json = (n: string) => track(fetch(`${base}data/${n}.json`).then(r => r.json()));
