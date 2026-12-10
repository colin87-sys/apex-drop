// PEAK PARK decorations: a probe of the built page (peak/decor.js): the instances per model and LOD, a sample of world positions, the stats.
//   node tools/peakpark/decor-probe.mjs [--q "cam=..."]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const { startServer, launch, SEED, blobShim } = await import(path.join(here, 'lib.mjs'));
const server = await startServer(path.join(here, '../..'), 5231);
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
await blobShim(ctx);
const page = await ctx.newPage();
await page.addInitScript(SEED);
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
await page.goto(`http://127.0.0.1:5231/?map=peakpark&hud=0&adapt=0&drive=1&freeze=1&tricks=0&tier=medium&${arg('q', 'cam=at:-80,7,-345,-108,5,-367,55')}`);
await page.waitForFunction(() => window.__shotReady && window.__tick, null, { timeout: 300000, polling: 250 });
const r = await page.evaluate(() => {
  const d = window.__scene.userData.decor; window.__tick(1);
  const out = { stats: d?.stats, cam: window.__scene.userData && null, meshes: [] };
  d.group.children.forEach((m) => { const e = m.instanceMatrix.array; out.meshes.push([m.name, m.count, m.visible, m.count ? [e[12], e[13], e[14]].map((v) => +v.toFixed(1)) : null]); });
  return out;
});
console.log(JSON.stringify(r, null, 0));
await browser.close(); await server.close();
