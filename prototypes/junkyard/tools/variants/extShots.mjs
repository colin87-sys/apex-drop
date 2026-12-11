// The animation port's EXT stills and contact sheet (PLAN_REV 6.11; tools/variants/extShots.html). A copy of the
// shots.mjs pattern: each EXT id forced (createVariantPicker({ force })) through its scenario, at the fixed phases
//   tweak (the grab's tweak peak, 0.9 s after the latch), spin (mid-turn), pop (the top of the first air), land (lowest)
// with the main branch at the same phases beside it, per rider. A phase the scenario never reaches is left out.
//   node tools/variants/extShots.mjs [--batch b1a] [--ids x.a,x.b] [--rider kai | --riders all] [--out dir]
// Riders: 'toy' (the procedural rider) by default; --riders all = every public/assets/riders/<id>_rigged.glb, drawn with
// PR 244's riderView.setRigged (on a branch without it, toy only). Scenario per id: the sub's `shot` ({ scenario,
// phases? }) or its first `check` scenario, else spin540. Writes <out>/<id>-<rider>-<phase>.png and <out>/contact.png
// (+ contact.html): one row per id and rider, main first. The owner or a second agent reviews it (PLAN_REV 10.1 check 6).
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const batch = arg('--batch', null);
const out = arg('--out', path.join(root, 'shots', 'ext', batch || 'all'));
const { EXT_MOVES } = await import(pathToFileURL(path.join(root, 'src/render/poseAnim/ext/registry.js')).href);

export const PHASES = ['tweak', 'spin', 'pop', 'land'];
const subs = Object.values(EXT_MOVES).filter((M) => !batch || M.batch === batch).flatMap((M) => M.subs);
const ids = arg('--ids', null) ? arg('--ids').split(',') : subs.map((v) => v.id);
const riderDir = path.join(root, 'public', 'assets', 'riders');
const hasRigged = fs.existsSync(path.join(root, 'src', 'render', 'riggedRider.js'));
const allRiders = hasRigged && fs.existsSync(riderDir) ? fs.readdirSync(riderDir).filter((f) => f.endsWith('_rigged.glb')).map((f) => f.replace('_rigged.glb', '')) : [];
const riders = arg('--riders', null) === 'all' ? (allRiders.length ? allRiders : ['toy']) : [arg('--rider', 'toy')];
const shotOf = (id) => { const v = subs.find((x) => x.id === id); return { scenario: v?.shot?.scenario || v?.check?.[0] || 'spin540', phases: v?.shot?.phases || PHASES }; };
const scFiles = fs.readdirSync(path.join(root, 'tests')).filter((n) => /^animPort.+\.scenarios\.mjs$/.test(n)).map((n) => `/tests/${n}`);

fs.mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: path.join(root, 'vite.config.js'), server: { port: 5194, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const rows = [];
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 520 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('page error', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console', m.text()); });
  await page.goto(`http://127.0.0.1:${server.config.server.port}/tools/variants/extShots.html`);
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.evaluate((f) => window.__loadScenarios(f), scFiles);
  const list = ids.length ? ids : [];
  if (!list.length) console.log(`no EXT ids${batch ? ` in ${batch}` : ''}: main only`);
  for (const rider of riders) {
    for (const id of list.length ? list : ['main']) {
      const { scenario, phases } = shotOf(id);
      for (const who of id === 'main' ? ['main'] : ['main', id]) {
        const row = { id: who, of: id, rider, scenario, cells: [] };
        for (const at of phases) {
          const r = await page.evaluate((spec) => window.__render(spec), { id: who, scenario, at, rider });
          if (!r.found) { row.cells.push(null); continue; }
          const file = `${who.replace(/\./g, '-')}${who === 'main' && id !== 'main' ? `-for-${id.replace(/\./g, '-')}` : ''}-${rider}-${at}.png`;
          await page.screenshot({ path: path.join(out, file) });
          row.cells.push({ at, file, t: r.t });
          console.log(path.join(out, file), JSON.stringify({ t: r.t, mode: r.mode }));
        }
        rows.push(row);
      }
    }
  }
  // the contact sheet: one row per id and rider (main above each id), the phases across
  const cell = (c) => (c ? `<td><img src="${c.file}"><div>${c.at} t ${c.t.toFixed(2)}</div></td>` : '<td class="x">phase not reached</td>');
  const html = `<!doctype html><meta charset="utf-8"><style>body{font:12px system-ui;margin:6px;background:#fff}td{vertical-align:top;padding:2px}img{width:360px}th{text-align:left;font-size:13px;white-space:nowrap;padding-right:6px}.x{color:#999;width:360px}</style>
<h3>EXT stills ${batch || 'all'}: ${rows.length} rows (${riders.join(', ')})</h3><table>${rows.map((r) => `<tr><th>${r.id}${r.id === 'main' && r.of !== 'main' ? ` (for ${r.of})` : ''}<br>${r.rider}<br>${r.scenario}</th>${r.cells.map(cell).join('')}</tr>`).join('')}</table>`;
  fs.writeFileSync(path.join(out, 'contact.html'), html);
  const sheet = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await sheet.goto(pathToFileURL(path.join(out, 'contact.html')).href);
  await sheet.screenshot({ path: path.join(out, 'contact.png'), fullPage: true });
  console.log(`contact sheet: ${path.join(out, 'contact.png')} (${rows.length} rows)`);
} finally { await browser.close(); await server.close(); }
