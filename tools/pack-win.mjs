// Đóng exe: release-win-x64/v<phiên bản>. Chạy sau `npm run build`.
import { packager } from '@electron/packager'; import fs from 'node:fs'; import path from 'node:path';
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8')), keep = /^\/(dist|electron)(\/|$)|^\/package\.json$/;
if (!fs.existsSync('dist/index.html')) throw Error('Chưa có dist, chạy npm run build trước');
const [out] = await packager({ dir: '.', name: 'RacingPoliceFighting', platform: 'win32', arch: 'x64', icon: 'electron/icon.ico', out: `release-win-x64/v${version}`, overwrite: true, asar: true, prune: false, ignore: p => p !== '' && !keep.test(p), win32metadata: { ProductName: 'Racing Police Fighting', FileDescription: 'Racing Police Fighting' } });
fs.copyFileSync('docs/LICENSES.md', path.join(out, 'NGUON-VA-GIAY-PHEP.md')); console.log('Xong:', path.resolve(out));
