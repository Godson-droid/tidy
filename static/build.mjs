import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'main', 'src');
const out = join(here, 'main', 'build');

await mkdir(out, { recursive: true });
await build({
  entryPoints: [join(src, 'app.js')],
  bundle: true,
  minify: true,
  sourcemap: false,
  target: ['es2020'],
  format: 'iife',
  outfile: join(out, 'app.js'),
  logLevel: 'info',
});
await copyFile(join(src, 'index.html'), join(out, 'index.html'));
console.log('Tidy interface built into static/main/build');
