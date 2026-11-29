#!/usr/bin/env node
// APEX DROP — build one character set or vehicle and render it side by side with its
// concept-sheet reference, for visual review loops.
//
// Usage: node tools/models/compare.mjs <piece> [--tag r1] [--out DIR] [--refs DIR] [--no-build]
//   piece: alpine street dj shark cyber retro yeti viking samurai puffer | board skis bike wingsuit
//
// Needs the no-reload dev server:  npx vite --config tools/preview/vite.static.config.js  (port 4174)
// Writes DIR/<piece>/<tag>.png (reference + renders in one image) and prints triangle counts.
// Exit code 2 when a piece is over its triangle ceiling (26k per wearable, 36k per vehicle).

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
import { writeGLB } from './lib/glb.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const piece = argv[0];
const tag = opt('--tag', 'latest');
const outDir = path.resolve(opt('--out', '/tmp/claude-0/compare'));
const refDir = path.resolve(opt('--refs', '/tmp/claude-0/refs'));
const port = opt('--port', '4174');

const SETS = ['alpine', 'street', 'dj', 'shark', 'cyber', 'retro', 'yeti', 'viking', 'samurai', 'puffer'];
const VEHICLES = { board: ['buildBoard', 'board.glb'], skis: ['buildSkis', 'ski.glb'], bike: ['buildBike', 'bike.glb'], wingsuit: ['buildWingsuit', 'wingsuit.glb'] };
if (!SETS.includes(piece) && !VEHICLES[piece]) {
  console.error(`unknown piece "${piece}". One of: ${[...SETS, ...Object.keys(VEHICLES)].join(' ')}`);
  process.exit(1);
}

// ---- build ------------------------------------------------------------------
const CEIL = { wearable: 26000, vehicle: 36000 };
let over = false;
const report = [];
if (!argv.includes('--no-build')) {
  if (VEHICLES[piece]) {
    const [fn, file] = VEHICLES[piece];
    const mod = await import(pathToFileURL(path.join(root, 'tools/models/vehicles', `${piece}.mjs`)).href);
    const model = mod[fn]();
    const prims = model.compile();
    const bytes = writeGLB(path.join(root, 'public/assets/vehicles', file), prims, { name: file.replace('.glb', '') });
    report.push({ file, tris: model.triCount, kb: Math.round(bytes / 1024), ceiling: CEIL.vehicle });
  } else {
    const mod = await import(pathToFileURL(path.join(root, 'tools/models/wearables', `${piece}.mjs`)).href);
    for (const [id, fn] of Object.entries(mod)) {
      if (!/^(head|top|bottom|feet)_/.test(id) || typeof fn !== 'function') continue;
      const model = fn();
      const prims = model.compile();
      const bytes = writeGLB(path.join(root, 'public/assets/wearables', `${id}.glb`), prims, { name: id });
      report.push({ file: `${id}.glb`, tris: model.triCount, kb: Math.round(bytes / 1024), ceiling: CEIL.wearable });
    }
  }
  for (const r of report) {
    const flag = r.tris > r.ceiling ? '  OVER CEILING' : '';
    if (flag) over = true;
    console.log(`${r.file.padEnd(30)} tris ${String(r.tris).padStart(6)} / ${r.ceiling}  ${String(r.kb).padStart(4)} KB${flag}`);
  }
}

// ---- render -----------------------------------------------------------------
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch {
  const g = execSync('npm root -g').toString().trim();
  playwright = require(path.join(g, 'playwright'));
}
const isSet = SETS.includes(piece);
const idx = isSet ? SETS.indexOf(piece) : Object.keys(VEHICLES).indexOf(piece);
const views = isSet
  ? [
      { label: 'front 3/4', q: `mode=sets&only=${idx}`, w: 560, h: 940 },
      { label: 'back 3/4', q: `mode=sets&only=${idx}&yaw=0.6`, w: 560, h: 940 },
      { label: 'side', q: `mode=sets&only=${idx}&yaw=${Math.PI / 2}`, w: 420, h: 940 },
      { label: 'head close-up', q: `mode=sets&only=${idx}&zoom=3zoom=3.4&cy=1.6&yaw=2.85cy=1.66&yaw=2.85`, w: 560, h: 560 },
      { label: 'torso close-up', q: `mode=sets&only=${idx}&zoom=2.1&cy=1.12&yaw=2.75`, w: 560, h: 560 },
    ]
  : [
      { label: '3/4', q: `mode=vehicles&only=${idx}`, w: 1000, h: 640 },
      { label: 'other side', q: `mode=vehicles&only=${idx}&yaw=${(Math.PI + 0.55).toFixed(3)}`, w: 1000, h: 640 },
      { label: 'top / detail', q: `mode=vehicles&only=${idx}&pitch=0.75&zoom=1.5`, w: 1000, h: 640 },
    ];

fs.mkdirSync(path.join(outDir, piece), { recursive: true });
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const shots = [];
for (const v of views) {
  const page = await browser.newPage({ viewport: { width: v.w, height: v.h } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/tools/preview/?${v.q}`);
  await page.waitForFunction(() => window.__previewDone, null, { timeout: 90000 });
  const file = path.join(outDir, piece, `${tag}_${v.label.replace(/[^a-z0-9]+/gi, '-')}.png`);
  await page.screenshot({ path: file });
  if (errs.length) console.log('PAGE ERRORS', errs.join(' | '));
  shots.push({ ...v, file });
  await page.close();
}

// ---- compose: reference on the left, renders on the right ----------------------
const b64 = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
const ref = path.join(refDir, `${piece}.png`);
const H = isSet ? 940 : 640;
const html = `<html><body style="margin:0;background:#fff;font:600 15px system-ui;display:flex;gap:6px;align-items:flex-start">
<figure style="margin:0"><div style="padding:4px 6px;background:#222;color:#fff">CONCEPT SHEET (target)</div><img src="${b64(ref)}" style="height:${H}px;display:block"></figure>
${shots
  .map((s) => `<figure style="margin:0"><div style="padding:4px 6px;background:#c0392b;color:#fff">OURS: ${s.label}</div><img src="${b64(s.file)}" style="height:${s.h > s.w ? H : isSet ? H / 2 : H}px;display:block"></figure>`)
  .join('')}
</body></html>`;
const page = await browser.newPage({ viewport: { width: 400, height: H + 30 } });
await page.setContent(html);
await page.waitForTimeout(200);
const compare = path.join(outDir, piece, `${tag}.png`);
await page.screenshot({ path: compare, fullPage: true });
await browser.close();
console.log(`COMPARE ${compare}`);
console.log(`VIEWS ${shots.map((s) => s.file).join(' ')}`);
process.exit(over ? 2 : 0);
