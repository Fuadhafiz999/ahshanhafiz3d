import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, 'dist');
const appOutDir = path.join(outDir, 'app');

fs.rmSync(appOutDir, { recursive: true, force: true });
fs.mkdirSync(appOutDir, { recursive: true });

await esbuild.build({
  entryPoints: { bundle: path.join(__dirname, 'src', 'main.tsx') },
  bundle: true,
  splitting: true,
  minify: true,
  sourcemap: false,
  format: 'esm',
  target: ['es2020'],
  outdir: appOutDir,
  entryNames: '[name]',
  chunkNames: 'chunks/[name]-[hash]',
  loader: {
    '.png': 'file',
    '.jpg': 'file',
    '.svg': 'file',
    '.woff2': 'file'
  }
});

const html = fs
  .readFileSync(path.join(__dirname, 'index.html'), 'utf8')
  .replace('/src/main.tsx', '/app/bundle.js')
  .replace('</head>', '  <link rel="stylesheet" href="/app/bundle.css" />\n  </head>');

fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
console.log('Built split bundle in dist/app/ and dist/index.html');
