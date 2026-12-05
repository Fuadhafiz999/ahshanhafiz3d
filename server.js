import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';
import { createApp } from './lib/app.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const APP_OUT_DIR = path.join(ROOT, 'dist', 'app');

const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

async function startDevBundler() {
  fs.rmSync(APP_OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(APP_OUT_DIR, { recursive: true });

  const ctx = await esbuild.context({
    entryPoints: { bundle: path.join(ROOT, 'src', 'main.tsx') },
    bundle: true,
    splitting: true,
    sourcemap: true,
    format: 'esm',
    target: ['es2020'],
    outdir: APP_OUT_DIR,
    entryNames: '[name]',
    chunkNames: 'chunks/[name]-[hash]'
  });
  await ctx.rebuild();
  await ctx.watch();
  return ctx;
}

async function main() {
  if (!isProd) {
    await startDevBundler();
  } else if (!fs.existsSync(APP_OUT_DIR)) {
    console.warn('No build found in dist/app. Run `npm run build` before `npm start`.');
  }

  createApp().listen(PORT, () => {
    console.log(`Fuad 3D Portfolio & Protected Studio running at http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
