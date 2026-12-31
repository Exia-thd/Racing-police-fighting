import * as T from 'three';
import { street } from './shade';
import type { Fight, Kind } from './fight';

const TINT: Record<Kind, number> = { me: 0xc9a24a, fist: 0x4a5a78, baton: 0x3a4a6a, taser: 0x6a6a3a, shield: 0x2e3338, captain: 0x7a2e2e };
/** Người bằng khối xám: đủ để thử luật đánh trước khi có nhân vật thật. */
export class People {
  group = new T.Group(); private m: T.InstancedMesh; private o = new T.Object3D(); private c = new T.Color();
  constructor(max = 12) { this.m = new T.InstancedMesh(new T.CapsuleGeometry(.3, 1.15, 4, 12).translate(0, .875, 0), street(new T.MeshStandardMaterial({ roughness: .8 }), { key: 'person' }), max); this.m.setColorAt(0, this.c); this.m.count = 0; this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; this.group.add(this.m); }
  update(f: Fight | null) {
    const l = f ? [f.me, ...f.foes] : []; this.m.count = l.length; l.forEach((p, i) => { const o = this.o, fall = p.act === 'down' ? 1 : p.act === 'fall' ? Math.min(1, p.t * 4) : 0, lean = p.move && !p.landed ? -.25 : p.move ? .3 : 0; o.position.set(p.x, p.climb ? 1.1 : fall * .3, p.z); o.rotation.set(-fall * 1.5 + lean, p.yaw, 0, 'YXZ'); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); this.m.setColorAt(i, this.c.setHex(TINT[p.kind])); });
    this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor!.needsUpdate = true;
  }
}
