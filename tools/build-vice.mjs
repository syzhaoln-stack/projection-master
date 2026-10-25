import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFile, readdir, unlink } from 'node:fs/promises';

// Keep the original GLB and mechanism data; rebuild only the maintained viewer.
await build({
  configFile: false,
  root: fileURLToPath(new URL('../vice-src/', import.meta.url)),
  base: './',
  publicDir: false,
  build: {
    outDir: fileURLToPath(new URL('../assets/vice-lab/', import.meta.url)),
    emptyOutDir: false,
    chunkSizeWarningLimit: 700,
  },
});

const output = new URL('../assets/vice-lab/', import.meta.url);
const entry = await readFile(new URL('index.html', output), 'utf8');
for (const name of await readdir(new URL('assets/', output))) {
  if (/^index-[\w-]+\.(js|css)$/.test(name) && !entry.includes(`assets/${name}`)) {
    await unlink(new URL(`assets/${name}`, output));
  }
}
