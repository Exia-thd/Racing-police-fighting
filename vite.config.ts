import { defineConfig } from 'vite';
// Windows có lúc gọi ổ đĩa là c:, có lúc là C:. Khác chữ hoa thì Vite coi cùng một file là hai module và đóng gói trùng, nên ép về chữ hoa.
const cwd = process.cwd(), root = cwd.replace(/^[a-z]:/, d => d.toUpperCase()); if (root !== cwd) process.chdir(root);
export default defineConfig({ root, base: './', server: { watch: { ignored: ['**/raw/**', '**/tests/**', '**/tools/**'] } }, build: { target: 'es2022', chunkSizeWarningLimit: 1500 } });
