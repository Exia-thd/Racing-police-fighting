// Tải nhân vật Rocketbox (MIT) và động tác Mesh2Motion (CC0) từ GitHub vào raw/. Cần lệnh gh đã đăng nhập hoặc mạng vào được GitHub API.
// node tools/fetch-people.mjs preview: chỉ tải ảnh xem trước để chọn nhân vật.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process';
const gh = (args, raw) => new Promise((ok, no) => execFile('gh', ['api', ...args], { encoding: raw ? 'buffer' : 'utf8', maxBuffer: 2 ** 28, timeout: 540000 }, (e, o) => e ? no(e) : ok(o)));
const RB = 'microsoft/Microsoft-Rocketbox', MM = 'Mesh2Motion/mesh2motion-app', tree = async r => JSON.parse(await gh([`repos/${r}/git/trees/HEAD?recursive=1`])).tree.filter(x => x.type === 'blob');
/** Tệp lớn lấy bằng git fetch: có nén nên nhẹ khoảng một nửa. Đứt mạng thì thử lại. */
const git = (args, raw) => new Promise((ok, no) => execFile('git', args, { encoding: raw ? 'buffer' : 'utf8', maxBuffer: 2 ** 28, timeout: 240000 }, (e, o) => e ? no(e) : ok(o)));
async function blob(r, sha) { const d = 'raw/git/' + r.replace('/', '-'); fs.mkdirSync('raw/git', { recursive: true }); if (!fs.existsSync(d)) await git(['init', '-q', '--bare', d]); for (let k = 0; ; k++) try { await git(['--git-dir', d, '-c', 'gc.auto=0', '-c', 'maintenance.auto=false', 'fetch', '-q', '--no-write-fetch-head', `https://github.com/${r}.git`, sha]); return await git(['--git-dir', d, 'cat-file', 'blob', sha], true); } catch (e) { if (k > 4) throw e; await new Promise(f => setTimeout(f, 1500)); } }
export const PEOPLE = JSON.parse(fs.readFileSync('tools/people.json', 'utf8'));
const [rb, mm] = await Promise.all([tree(RB), tree(MM)]), want = [];
if (process.argv[2] === 'preview') for (const x of rb) { if (/Avatars\/(Professions\/(Police|Military|Security)_Male_\d+|Adults\/Male_Adult_\d+)\/[^/]*\.png$/.test(x.path)) want.push([RB, x, 'raw/people/preview/' + path.basename(x.path)]); }
else {
  for (const [name, o] of Object.entries(PEOPLE.models)) for (const x of rb) if (x.path.includes(`/${o.from}/`) && x.path.startsWith('Assets/') && (x.path.endsWith(`Export/${o.from}.fbx`) || ((/_color\w*\.tga$/.test(x.path) || /_body_normal\.tga$/.test(x.path)) && x.path.includes(o.tex) && !/pistol|knife|rifle|gun/.test(x.path)))) want.push([RB, x, `raw/people/${name}/${path.basename(x.path)}`]);
  for (const x of mm) if (x.path.startsWith('static/assets/human/animations/') && PEOPLE.clips.some(c => x.path.endsWith('/' + c + '.glb'))) want.push([MM, x, 'raw/people/clips/' + path.basename(x.path)]);
  const miss = PEOPLE.clips.filter(c => !want.some(w => w[2].endsWith('/' + c + '.glb'))); if (miss.length) console.log('không có động tác', miss.join(', '));
  want.push([RB, rb.find(x => x.path === 'LICENSE.md'), 'raw/people/LICENSE-rocketbox.md'], [MM, mm.find(x => x.path === 'LICENSE-CC0.MD'), 'raw/people/LICENSE-m2m.md']);
}
let n = 0, bad = 0; want.sort((a, b) => /normal/.test(a[2]) - /normal/.test(b[2])); const small = process.argv[2] === 'nhe'; /* nhe: chỉ tệp nhỏ, chưa tải ảnh bề mặt */ const todo = want.filter(([, x]) => !small || x.size < 2e6).filter(([, x, f]) => !(fs.existsSync(f) && fs.statSync(f).size === x.size)); await Promise.all(Array.from({ length: 4 }, async () => { for (let w; (w = todo.shift());) { const [r, x, f] = w; try { fs.mkdirSync(path.dirname(f), { recursive: true }); const b = x.size > 2e6 ? await blob(r, x.sha) : await gh([`repos/${r}/git/blobs/${x.sha}`, '-H', 'Accept: application/vnd.github.raw'], true); if (b.length !== x.size) throw Error('thiếu dữ liệu'); fs.writeFileSync(f, b); n++; } catch (e) { bad++; console.log('LỖI', f, String(e.message).slice(0, 160)); } } }));
console.log(`tải ${n}/${want.length} tệp, lỗi ${bad}`); process.exit(bad ? 1 : 0);
