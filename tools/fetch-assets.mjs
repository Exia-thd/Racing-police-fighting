// Tải tài nguyên gốc về raw/ (không đưa lên git). Chỉ lấy nguồn đã ghi trong docs/LICENSES.md.
import fs from 'node:fs'; import path from 'node:path';
const MODELS = ['modular_urban_apartments_facade','modular_factory_facade','modular_fire_escape','street_lamp_01','street_lamp_02','concrete_road_barrier','fire_hydrant','trashbag','utility_box_01','water_manhole_cover','rollershutter_door','covered_car','modular_electricity_poles'];
const TEX = ['asphalt_02','asphalt_04','clean_asphalt','concrete_pavement','brick_wall_006','concrete_wall_008','plastered_wall_04'];
const HDRI = ['industrial_sunset_02_puresky','qwantani_dusk_2_puresky','belfast_sunset_puresky','qwantani_moon_noon_puresky','kloofendal_overcast_puresky','qwantani_night_puresky','qwantani_dawn_puresky','qwantani_noon_puresky','snow_field_puresky','kloppenheim_02_puresky','kloofendal_48d_partly_cloudy_puresky'];
const jobs = [];
const want = (url, f, size) => jobs.push(async () => {
  if (fs.existsSync(f) && (!size || fs.statSync(f).size === size)) return;
  const r = await fetch(url); if (!r.ok) throw Error(r.status + ' ' + url);
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
});
const files = async id => (await fetch('https://api.polyhaven.com/files/' + id)).json();
await Promise.all([
  ...MODELS.map(async id => { const g = (await files(id)).gltf['1k'].gltf; want(g.url, `raw/${id}/${id}.gltf`, g.size); for (const [k, v] of Object.entries(g.include ?? {})) { const f = path.normalize(`raw/${id}/${k}`); if (!f.startsWith(path.normalize(`raw/${id}`))) throw Error(k); want(v.url, f, v.size); } }),
  ...TEX.map(async id => { const j = await files(id); for (const m of ['Diffuse', 'nor_gl', 'arm']) { const v = j[m]?.['2k']?.jpg; if (v) want(v.url, `raw/tex/${id}_${m}.jpg`, v.size); else console.log('thiếu', id, m); } }),
  ...HDRI.map(async id => { const v = (await files(id)).hdri['2k'].hdr; want(v.url, `raw/hdri/${id}.hdr`, v.size); }),
]);
const K = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/';
want(K + 'glTF-Binary/CarConcept.glb', 'raw/car/CarConcept.glb'); want(K + 'LICENSE.md', 'raw/car/LICENSE.md');
let n = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) { await jobs.pop()(); n++; } })); console.log('xong', n, 'tệp');
