// THREE LINES: close stills of features (the feature audit's evidence): node tools/threelines/featureshots.mjs <out dir> <record id,...> [--port 5199] [--d 14]
// Two views per feature, from its rail's middle (or its record's origin): across it at d m and 3 m up, and along it from d m back. A dev server must run.
import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.JJ_MAP = 'threelines';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const TL = await import('../../src/park/layout/threelines/index.js');
const { RECORDS } = await import('../../src/park/layout/threelines/data/features.real.js');
const { toMap } = await import('../../src/park/layout/threelines/build.js');
const { camStr } = await import('./cams.mjs');
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const out = process.argv[2], ids = process.argv[3].split(','), port = arg('--port', '5199'), D = +arg('--d', 14), q = arg('--q', '');
fs.mkdirSync(out, { recursive: true });
const SH = [];
for (const id of ids) {
  const rail = TL.BUILT.RAILS.find((r) => r.id === id || r.id.startsWith(id + '.')) || TL.RAILS?.find?.((r) => r.id === id);
  let c, dir = [1, 0];
  if (rail) {
    const P = rail.ptsFull || rail.pts, a = P[0], b = P[P.length - 1], m = P[Math.floor(P.length / 2)];
    c = [(a[0] + b[0]) / 2, (a[2] + b[2] + m[2]) / 3, (a[1] + b[1]) / 2]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  } else { const r = RECORDS.find((x) => x.id === id); const p = toMap(r.wm[3], r.wm[7], r.wm[11]); c = [p[0], p[1], p[2]]; }
  const n = [-dir[1], dir[0]];
  SH.push({ name: `${id}_across`, cam: camStr([c[0] + n[0] * D, c[1] + 3, c[2] + n[1] * D], c, 55) });
  SH.push({ name: `${id}_along`, cam: camStr([c[0] - dir[0] * D * 1.4 + n[0] * 3, c[1] + 2.5, c[2] - dir[1] * D * 1.4 + n[1] * 3], c, 55) });
}
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
for (const s of SH) {
  await p.goto(`http://127.0.0.1:${port}/?map=threelines&hud=0${q}&cam=${encodeURIComponent(s.cam)}`);
  await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => {});
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `${out}/${s.name}.png` });
  console.log(s.name);
}
await b.close();
