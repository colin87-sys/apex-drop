// The Rim boss jumps: preview shots with cam=rider at the four brief points (top of the run-in,
// mid run-in, lip + 30 m, the landing) for ROOKIE and LEGEND, plus any extra s offsets.
// Run: node tools/boss/rim-shots.mjs --out dir [--jumps 2,6,10] [--tiers ROOKIE,LEGEND] [--cams rider]
//      [--extra '{"6":[["exit",290]]}']  (extra: label and x past the lip)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MountainTerrain } from '../../src/sim/terrain.js';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const out = path.resolve(arg('out', '/tmp/rim-shots'));
const jumps = arg('jumps', '2,6,10').split(',').map(Number);
const tiers = arg('tiers', 'ROOKIE,LEGEND').split(',');
const cams = arg('cams', 'rider').split(',');
const extra = JSON.parse(arg('extra', '{}'));
const only = arg('only', '');
mkdirSync(out, { recursive: true });

const t = new MountainTerrain(1337, { boss: true });
const B = {};
for (let lap = 0; lap < 3; lap++) for (const b of t.planner.plan(lap).bossJumps) B[b.n] = b;

const { createServer } = await import('vite');
const server = await createServer({ configFile: path.join(ROOT, 'tools/level-preview/vite.config.js'), logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } });
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
try {
  for (const n of jumps) {
    const b = B[n];
    const pts = [['1-top', b.windupS + 2], ['2-mid', (b.windupS + b.rampS) / 2], ['3-air', b.lipS + 30], ['4-land', b.lipS + b.zones.LEGEND.x], ...(extra[n] || []).map(([l, x]) => [l, b.lipS + x])];
    for (const tier of tiers) for (const cam of cams) for (const [label, s] of pts) {
      if (only && !label.startsWith(only)) continue;
      const file = path.join(out, `${n}-${tier}-${cam}-${label}.png`);
      await page.goto(`${url}?boss=1&lap=race&s=${s.toFixed(1)}&cam=${cam}&tier=${tier}`);
      await page.waitForFunction(() => window.__preview, null, { timeout: 120000 });
      // a clean frame: no UI, no marker labels
      await page.addStyleTag({ content: '.pv-top,.pv-info,.pv-fps,.pv-stick-wrap,.pv-updown,.pv-dock{display:none!important}' });
      await page.evaluate(() => {
        const o = window.__preview.overlays();
        for (const k of ['jumps', 'markers']) o?.setVisible?.(k, false);
        window.dispatchEvent(new Event('resize'));
      });
      await page.waitForTimeout(5000);
      await page.screenshot({ path: file });
      console.log(file);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) console.error(errors.slice(0, 5).join('\n'));
