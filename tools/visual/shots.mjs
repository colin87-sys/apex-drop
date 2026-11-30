// npm run shots -- [--ids H1-resort,G-alpine-a | --set hero|gameplay|all] [--gfx next|legacy]
//                  [--tier high|medium|low] [--out dir] [--extra "greykit=1"]
// Captures deterministic shots (plans/aaa-visual-overhaul/shots.json) as PNGs + metrics.json.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arg, captureShot, launch, openGame, PLAN_DIR, startServer } from './lib/harness.mjs';

const shots = JSON.parse(readFileSync(path.join(PLAN_DIR, 'shots.json'), 'utf8'));
const set = arg('set', 'all');
let ids = arg('ids', '');
if (ids) ids = ids.split(',');
else if (set === 'hero') ids = shots.hero.map((s) => s.id);
else if (set === 'gameplay') ids = shots.gameplay.map((s) => s.id);
else ids = [...shots.hero, ...shots.gameplay].map((s) => s.id);
const gfx = arg('gfx', 'next');
const tier = arg('tier', 'high');
const out = path.resolve(arg('out', `/tmp/apex-shots/${gfx}-${tier}`));
const extra = arg('extra', '');
mkdirSync(out, { recursive: true });

const { server, url } = await startServer();
const browser = await launch();
const results = {};
let errors = [];
try {
  const g = await openGame(browser, { url, gfx, tier, extra });
  errors = g.errors;
  for (const id of ids) {
    const t0 = Date.now();
    results[id] = await captureShot(g.page, id, path.join(out, `${id}.png`));
    console.log(`${id}: ${results[id].calls} calls, ${Math.round(results[id].tris / 1000)}k tris (${Date.now() - t0} ms)`);
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(path.join(out, 'metrics.json'), JSON.stringify({ gfx, tier, results, errors }, null, 2));
if (errors.length) {
  console.error(`${errors.length} console/page errors:\n` + errors.slice(0, 10).join('\n'));
  process.exitCode = 1;
}
console.log(`wrote ${ids.length} shots to ${out}`);
