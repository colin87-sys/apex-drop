// PEAK PARK AAA look, WP2 (PLAN_REV2.md R2.3.3): bake the signed terrain shadow margin at 1.5 m into public/assets/peak/tshadow.bin.
//   JJ_MAP=peakpark node tools/peakpark/bake-tshadow.mjs [--cell 1.5] [--out public/assets/peak/tshadow.bin]
// The rect and sun are lookScene.js's (LOOK.tshadowRange || FIELD_RANGE; LIGHT.SUN_ELEVATION / SUN_AZIMUTH): the loader refuses a file whose header
// does not match, so re-run this after any sun or terrain change (WP6 re-bakes once at the end).
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
process.env.JJ_MAP = process.env.JJ_MAP || 'peakpark';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const { LIGHT } = await import('../../src/config.js');
const { LOOK } = await import('../../src/render/look.js'); // (applies the map's light profile to LIGHT)
const { FIELD_RANGE } = await import('../../src/park/layout.js');
const { groundAt } = await import('../../src/park/terrain.js');
const { computeSignedTShadow, encodeTShadow } = await import('../../src/render/peak/tshadow.js');
const cell = Number(arg('cell', LOOK?.aaa?.snow?.tshadow?.cell || 1.5));
const out = path.resolve(arg('out', path.join(here, '../../public/assets/peak/tshadow.bin')));
const e = LIGHT.SUN_ELEVATION, a = LIGHT.SUN_AZIMUTH, R = LOOK.tshadowRange || FIELD_RANGE;
const rect = { x0: R[0], z0: R[1], x1: R[2], z1: R[3] }, sun = [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
const t0 = Date.now();
const ts = computeSignedTShadow(groundAt, rect, sun, cell);
const bytes = encodeTShadow(ts, sun);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, bytes);
let sh = 0; for (const v of ts.data) if (v > Math.round((0 - ts.lo) / (ts.hi - ts.lo) * 255)) sh++;
console.log(`${process.env.JJ_MAP}: ${ts.nx} x ${ts.nz} at ${cell} m, ${(bytes.length / 1e6).toFixed(2)} MB, shadowed ${(100 * sh / ts.data.length).toFixed(1)} %, ${Date.now() - t0} ms -> ${out}`);
