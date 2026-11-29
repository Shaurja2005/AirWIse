#!/usr/bin/env node
/**
 * scripts/build-client.mjs
 * Bundles src/client/main.ts → public/assets/client-{hash}.js via esbuild.
 * Enforces gzip size ≤ 60 KB. Updates public/index.html with hashed filename.
 */

import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const outDir = join(root, 'public', 'assets');
const indexHtml = join(root, 'public', 'index.html');
const GZIP_BUDGET_BYTES = 61_440; // 60 KB

mkdirSync(outDir, { recursive: true });

// Clean old client bundles.
try {
  for (const f of readdirSync(outDir)) {
    if (f.startsWith('client-') && f.endsWith('.js')) {
      unlinkSync(join(outDir, f));
    }
  }
} catch { /* Directory may not exist yet — ignore. */ }

const isProd = process.env['NODE_ENV'] !== 'test';
const tmpOut = join(outDir, 'client.js');

await build({
  entryPoints: [join(root, 'src', 'client', 'main.ts')],
  bundle: true,
  minify: isProd,
  outfile: tmpOut,
  platform: 'browser',
  target: 'es2022',
  format: 'esm',
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env['NODE_ENV'] ?? 'production'),
  },
  logLevel: 'warning',
});

const code = readFileSync(tmpOut);
const hash = createHash('sha256').update(code).digest('hex').slice(0, 8);
const hashedName = `client-${hash}.js`;
const hashedPath = join(outDir, hashedName);

writeFileSync(hashedPath, code);
unlinkSync(tmpOut);

// Check gzip budget.
const gzipped = gzipSync(code);
if (gzipped.byteLength > GZIP_BUDGET_BYTES) {
  const kb = (gzipped.byteLength / 1024).toFixed(1);
  throw new Error(`Client bundle ${kb} KB gzip exceeds 60 KB budget.`);
}

const kb = (gzipped.byteLength / 1024).toFixed(1);
console.log(`✓ client bundle: ${kb} KB gzip → public/assets/${hashedName}`);

// Check CSS gzip budget (<= 15 KB).
const CSS_BUDGET_BYTES = 15_360;
const cssCode = readFileSync(join(root, 'public', 'styles.css'));
const cssGzipped = gzipSync(cssCode);
if (cssGzipped.byteLength > CSS_BUDGET_BYTES) {
  const cssKb = (cssGzipped.byteLength / 1024).toFixed(1);
  throw new Error(`CSS bundle ${cssKb} KB gzip exceeds 15 KB budget.`);
}
console.log(`✓ styles.css: ${(cssGzipped.byteLength / 1024).toFixed(1)} KB gzip`);

// Update index.html with hashed filename.
let html = readFileSync(indexHtml, 'utf8');
html = html.replace(/src="\/assets\/client[^"]*\.js"/, `src="/assets/${hashedName}"`);
writeFileSync(indexHtml, html);
console.log(`✓ updated index.html → /assets/${hashedName}`);
