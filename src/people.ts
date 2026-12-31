import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { gltf } from './assets';
import { REFLECT } from './city';
import { street } from './shade';
import { SPEC, type Fight, type Fighter, type Kind } from './fight';

const KINDS: Kind[] = ['me', 'fist', 'baton', 'taser', 'shield', 'captain'];
/** Lúc vung trúng trong từng động tác, giây (tools/pack-people.mjs in ra). */
const PEAK: Record<string, number> = { 'fighting-left-jab': .44, 'punch-cross': .37, 'melee-hook': .29, 'kick-front': .43, push: .93, 'two-handed-overhead-slam': .8, 'sword-regular-a': .24, 'shield-oneshot': .59 };
type Cue = { clip: string; time: number; /** tốc độ hoà sang động tác này */ fade: number };
/** Khớp động tác vào khung đòn: đỉnh đòn rơi đúng lúc luật tính trúng, rồi thu về. */
const blow = (clip: string, t: number, wind: number, rec: number, lead = .3, tail = .38, warn = false): Cue => { const p = PEAK[clip], a = Math.max(0, p - lead); let u = Math.min(1, t / wind); if (warn) u = u < .72 ? u * .45 : .324 + (u - .72) / .28 * .676; /* địch giơ tay chậm rồi mới tung */ return { clip, time: t < wind ? a + (p - a) * u : p + Math.min(1, (t - wind) / rec) * tail, fade: 26 }; };
/** Ánh sáng bù để mặt và quần áo không tối đen khi ngược nắng. */
const LIT = { key: 'person', out: 'outgoingLight += diffuseColor.rgb * (uFogC * .3 + .045);' };
const grip = new T.MeshStandardMaterial({ color: 0x0c0c0e, roughness: .4 }), yellow = new T.MeshStandardMaterial({ color: 0xc9a515, roughness: .5 }), pane = new T.MeshStandardMaterial({ color: 0x8fa6b0, roughness: .12, metalness: .3 });

/** Một người trên sân khấu: lưới có xương riêng và trọng số của từng động tác. */
class Actor {
  root: T.Object3D; busy: Fighter | null = null; private mix: T.AnimationMixer; private act = new Map<string, T.AnimationAction>(); private w = new Map<string, number>(); private step = 0; private fell = 0; private fresh = true; private lift = 0; private left: T.Object3D; private shield: T.Group | null = null;
  constructor(public kind: Kind, base: T.Object3D, private clips: Map<string, T.AnimationClip>) {
    this.root = clone(base); this.mix = new T.AnimationMixer(this.root); this.left = this.root.getObjectByName('Bip01_L_Hand')!; const right = this.root.getObjectByName('Bip01_R_Hand')!; const add = (to: T.Object3D, g: T.BufferGeometry, m: T.Material) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.layers.enable(REFLECT); to.add(o); return o; };
    if (kind === 'baton') add(right, new T.CylinderGeometry(.015, .018, .6, 10).translate(0, .2, 0), grip).position.set(.085, 0, 0);
    if (kind === 'taser') { const g = new T.Group(); g.position.set(.09, 0, 0); right.add(g); add(g, new T.BoxGeometry(.17, .04, .035).translate(.08, .05, 0), yellow); add(g, new T.BoxGeometry(.045, .1, .032), grip); }
    if (kind === 'shield') { const s = this.shield = new T.Group(); this.root.add(s); const g = new T.CylinderGeometry(.75, .75, 1.02, 18, 1, true, -.38, .76).translate(0, 0, -.72); add(s, g, Object.assign(grip.clone(), { side: T.DoubleSide })); add(s, new T.CylinderGeometry(.756, .756, .17, 12, 1, true, -.24, .48).translate(0, .27, -.72), pane); }
    this.root.visible = false;
  }
  start(f: Fighter) { this.busy = f; this.fresh = true; this.fell = 0; this.step = Math.random() * 3; this.w.clear(); this.mix.stopAllAction(); this.act.clear(); this.root.visible = true; }
  private len(c: string) { return this.clips.get(c)!.duration; }
  private cue(f: Fighter, war: boolean, time: number): Cue {
    const t = f.t, loop = (clip: string, s = 1, fade = 11): Cue => ({ clip, time: (time * s + f.slot * .4) % this.len(clip), fade }), S = Math.sin(f.yaw), Q = Math.cos(f.yaw), armed = f.kind === 'shield' && f.guard, stand = !war ? 'idle-a' : armed ? 'idle-shield' : f.kind === 'taser' ? 'pistol-idle-aim' : 'fighting-idle';
    if (f.climb) return { clip: 'climbup-1m-rm', time: Math.min(.6, .15 + (f.act === 'dodge' ? f.t : time % .5)), fade: 16 };
    switch (f.act) {
      case 'light': return f.combo === 3 ? blow('kick-front', t, .11, .22, .22, .4) : blow(f.combo === 2 ? 'punch-cross' : 'fighting-left-jab', t, .11, .22, .2, .3);
      case 'heavy': return blow('melee-hook', t, .34, .36, .29, .17);
      case 'grab': return blow('push', t, .18, .5, .35, .7);
      case 'finish': return blow('two-handed-overhead-slam', t, .4, .45, .6, .5);
      case 'swing': { const M = SPEC[f.kind as Exclude<Kind, 'me'>].move; if (f.kind === 'taser') return t < M.wind ? { clip: 'pistol-idle-aim', time: .2, fade: 12 } : { clip: 'pistol-shoot', time: Math.min(.7, t - M.wind), fade: 30 }; return f.kind === 'baton' ? blow('sword-regular-a', t, M.wind, M.rec, .24, .18, true) : armed ? blow('shield-oneshot', t, M.wind, M.rec, .55, .2, true) : f.kind === 'captain' ? blow('melee-hook', t, M.wind, M.rec, .29, .17, true) : blow('punch-cross', t, M.wind, M.rec, .37, .5, true); }
      case 'block': return { clip: 'defend', time: Math.min(.3, .06 + t), fade: 30 };
      case 'dodge': { const a = f.dx * S + f.dz * Q, b = f.dx * Q - f.dz * S; return a > .7 ? { clip: 'roll', time: .15 + t * 2.6, fade: 24 } : { clip: Math.abs(b) > .6 ? b > 0 ? 'dodge-left' : 'dodge-right' : 'dodge-back', time: .08 + t * 1.7, fade: 24 }; }
      case 'hurt': return { clip: f.slot % 2 ? 'hit-head' : 'hit-chest', time: Math.min(.36, t + .04), fade: 34 };
      case 'stun': return !f.guard && t < .6 && f.kind === 'shield' ? { clip: 'idle-shield-break', time: .5 + t * .8, fade: 24 } : loop('dizzy', 1.2, 14);
      case 'fall': if (!f.out && t > f.len - .55) return { clip: 'laytoidle', time: .45 + (t - f.len + .55) * 1.95, fade: 12 };
      // falls through
      case 'down': return { clip: 'death-b', time: Math.min(this.len('death-b') - .02, .25 + this.fell * 1.7), fade: 22 };
      case 'enter': return { clip: 'open-door', time: 2.7 + t * 1.1, fade: 12 };
    }
    const v = Math.hypot(f.vx, f.vz); if (v < .3) return loop(stand); const a = (f.vx * S + f.vz * Q) / v, b = (f.vx * Q - f.vz * S) / v, go = (clip: string, stride: number): Cue => ({ clip, time: this.step / stride % 1 * this.len(clip), fade: 12 });
    return a < -.5 ? go('walk-backwards', 1.5) : Math.abs(b) > .75 ? go(b > 0 ? 'strafe-left' : 'strafe-right', 1.9) : v > 4.2 ? go('sprint', 3.4) : go('jog', 2.9);
  }
  update(f: Fighter, war: boolean, time: number, dt: number) {
    this.step += Math.hypot(f.vx, f.vz) * dt; if (f.act === 'fall' || f.act === 'down') this.fell += dt; else this.fell = 0; const c = this.cue(f, war, time), k = this.fresh ? 1 : 1 - Math.exp(-c.fade * dt); this.fresh = false; if (!this.w.has(c.clip)) this.w.set(c.clip, 0);
    for (const [n, w] of this.w) { const v = w + ((n === c.clip ? 1 : 0) - w) * k; let a = this.act.get(n); if (v < .004 && n !== c.clip) { a?.stop(); this.w.delete(n); continue; } this.w.set(n, v); if (!a) this.act.set(n, a = this.mix.clipAction(this.clips.get(n)!)); if (!a.isRunning()) { a.play(); a.timeScale = 0; } if (n === c.clip) a.time = Math.min(c.time, this.len(n) - .001); a.setEffectiveWeight(v); }
    this.mix.update(0); this.lift += ((f.climb ? .75 : 0) - this.lift) * Math.min(1, dt * 14); const s = f.kind === 'captain' ? 1.04 : 1; this.root.scale.setScalar(s); this.root.position.set(f.x, this.lift, f.z); this.root.rotation.y = f.yaw;
    if (this.shield) { const o = this.shield; o.visible = !f.out && f.act !== 'fall'; this.root.updateMatrixWorld(true); const h = this.root.worldToLocal(P.setFromMatrixPosition(this.left.matrixWorld)); o.position.set(h.x - .06, Math.max(.62, h.y - .1), h.z + .12); o.rotation.set(0, 0, f.guard ? 0 : .7); }
  }
}
const P = new T.Vector3();
/** Mọi người đang ở ngoài xe. Mỗi kiểu có sẵn vài bản, dùng lại giữa các trận. */
export class People {
  group = new T.Group(); private base = new Map<Kind, T.Object3D>(); private clips = new Map<string, T.AnimationClip>(); private pool: Actor[] = []; private t = 0;
  async load() {
    const [c, ...m] = await Promise.all([gltf('people/clips'), ...KINDS.map(k => gltf('people/' + k))]); for (const a of c.animations) this.clips.set(a.name, a); for (const x of [grip, yellow, pane]) street(x, LIT);
    m.forEach((g, i) => { g.scene.traverse(o => { const s = o as T.SkinnedMesh; if (!s.isMesh) return; const x = s.material as T.MeshStandardMaterial; for (const k of ['map', 'normalMap'] as const) if (x[k]) x[k]!.anisotropy = 4; x.envMapIntensity = 1.25; street(x, LIT); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; s.layers.enable(REFLECT); }); this.base.set(KINDS[i], g.scene); this.make(KINDS[i]); }); this.make('fist');
  }
  private make(k: Kind) { const a = new Actor(k, this.base.get(k)!, this.clips); this.pool.push(a); this.group.add(a.root); return a; }
  /** Bật hết để nạp trước lên card, tránh khựng lần đầu xuống xe. */
  warm(on: boolean) { for (const a of this.pool) a.root.visible = on || !!a.busy; }
  update(f: Fight | null, dt: number) {
    this.t += dt; const l = f ? [f.me, ...f.foes] : []; for (const a of this.pool) if (a.busy && !l.includes(a.busy)) { a.busy = null; a.root.visible = false; } if (!f) return; const war = f.standing.length > 0;
    for (const p of l) { let a = this.pool.find(a => a.busy === p); if (!a) { a = this.pool.find(a => !a.busy && a.kind === p.kind) ?? this.make(p.kind); a.start(p); } a.update(p, war, this.t, f.stop > 0 ? dt * .1 : dt); }
  }
}
