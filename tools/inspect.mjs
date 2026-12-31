// Liệt kê nút, kích thước, số tam giác của các mô hình gốc.
import { NodeIO, getBounds } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of process.argv.slice(2)) { const d = await io.read(f); console.log('##', f);
  const walk = (n, k) => { const m = n.getMesh(), b = getBounds(n); console.log(' '.repeat(k) + n.getName(), m ? m.listPrimitives().map(p => Math.round((p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3) + ':' + p.getMaterial()?.getName()).join(',') : '', b.min.map(x => x.toFixed(2)).join(' '), '→', b.max.map(x => x.toFixed(2)).join(' ')); n.listChildren().forEach(c => walk(c, k + 1)); };
  d.getRoot().listScenes()[0].listChildren().forEach(n => walk(n, 1)); }
