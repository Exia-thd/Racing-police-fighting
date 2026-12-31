// Xe CC-BY lấy từ bản chép công khai Objaverse (allenai/objaverse trên Hugging Face). Nguồn gốc: Sketchfab, xem docs/LICENSES.md.
import fs from 'node:fs'; import zlib from 'node:zlib';
export const CARS = { cop: '61766c1e6e1e4b2b803c174f33433a74', armored: '26e809cce40e4359a3199649f12ef295', phoenix: '955edc733c6d44fabc0ad7c246a15896', hazer: 'ef6411864cd24046aad6ae75dbdb7ea7', taxi: '9e8f92a215784f3d8aaaaeab1bef54c4', kiri: '5c17c582ef9549798f694b660feea42a', fair84: 'aa0becb6e854422596cac6b21bf79787', lct07: '3be03b6a43aa41898c9ca806b8787052', shvan: '09d718c9cf72401b8534d265a06a803f', tiara: '59a0eaaa2af144b2956957e7032d0221', goblin: '0a20e49ad5774d778567cb5c3f345786', milano: '122a22d210234596ad23623588d0d166' };
const B = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/';
fs.mkdirSync('raw/cars', { recursive: true });
if (!fs.existsSync('raw/objpaths.json.gz')) fs.writeFileSync('raw/objpaths.json.gz', Buffer.from(await (await fetch(B + 'object-paths.json.gz')).arrayBuffer()));
const paths = JSON.parse(zlib.gunzipSync(fs.readFileSync('raw/objpaths.json.gz')));
await Promise.all(Object.entries(CARS).map(async ([k, u]) => { const f = `raw/cars/${k}.glb`; if (fs.existsSync(f)) return; const r = await fetch(B + paths[u]); if (!r.ok) throw Error(k + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }));
console.log('xe:', Object.keys(CARS).length);
