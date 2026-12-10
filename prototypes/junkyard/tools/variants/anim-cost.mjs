// The pose animator's cost with variants on (/mnt/project-files/animation-port/PLAN_REV.md 6.10): `runs` runs of 8 jank
// scenarios at fps 60 and at fps 30 (tests/jank.mjs runScenario({ fps })), timing every anim.update: mean and p95 ms per
// call, and the heap it grows per call (bytes: the positive heapUsed change across the call, summed; a call a GC
// interrupts is not counted). Writes shots/anim-cost.json (or --out file).
//
//   node --expose-gc tools/variants/anim-cost.mjs [--runs 20] [--out file] [--base shots/anim-cost-base.json]
//
// --base: print each row against a stored run (the gates of PLAN_REV.md 10.1 check 6: mean <= base x 1.05 and
// <= base + 0.03 ms, p95 <= base x 1.10, heap per call <= base + 1 KB or base x 1.02, whichever is larger: the animator
// allocates about 115 KB per call and two runs of the same a3a8596b code differ by up to 1.8 KB, B0_NOTES.md). B0 recorded
// the baseline on a3a8596b; times are a shared CPU's: compare runs made back to back on a quiet machine.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { POSEANIM } from '../../src/config.js';
import { runScenario } from '../../tests/jank.mjs';
import { createPoseAnim } from '../../src/render/poseAnim/index.js';
import { createVariantPicker } from '../../src/render/poseAnim/variants.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..');
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const RUNS = +arg('runs', 20), outFile = arg('out', path.join(root, 'shots', 'anim-cost.json')), baseFile = arg('base', null);
export const COST_SCENARIOS = ['spin540', 'cork1440', 'plainMethod', 'grabSwitch', 'flowLandClean', 'carveWeave', 'railCarve', 'slashCarve'];
POSEANIM.ON = true;

function one(name, fps, seed, acc) {
  const anim = createPoseAnim({ variants: createVariantPicker({ seed }) });
  const u = anim.update;
  anim.update = function (dt, s) {
    const h0 = process.memoryUsage().heapUsed, t0 = performance.now();
    const r = u.call(this, dt, s);
    const t1 = performance.now(), h1 = process.memoryUsage().heapUsed;
    acc.ms.push(t1 - t0); if (h1 >= h0) { acc.heap += h1 - h0; acc.heapN++; }
    return r;
  };
  runScenario(name, { fps, anim });
}
const q = (a, p) => { const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const out = { when: new Date().toISOString(), runs: RUNS, scenarios: COST_SCENARIOS, node: process.version, rows: {} };
for (const fps of [60, 30]) {
  // a warm-up run of each scenario (the JIT), not counted
  for (const n of COST_SCENARIOS) one(n, fps, 1, { ms: [], heap: 0, heapN: 0 });
  const acc = { ms: [], heap: 0, heapN: 0 }, per = {};
  for (let r = 0; r < RUNS; r++) for (const n of COST_SCENARIOS) {
    const a = { ms: [], heap: 0, heapN: 0 }; if (globalThis.gc) globalThis.gc();
    one(n, fps, 1 + (r % 5), a);
    acc.ms.push(...a.ms); acc.heap += a.heap; acc.heapN += a.heapN;
    (per[n] ||= []).push(...a.ms);
  }
  const mean = acc.ms.reduce((s, x) => s + x, 0) / acc.ms.length;
  out.rows[fps] = { calls: acc.ms.length, mean: +mean.toFixed(4), p95: +q(acc.ms, 0.95).toFixed(4), heapPerCall: Math.round(acc.heap / Math.max(1, acc.ms.length)),
    perScenario: Object.fromEntries(Object.entries(per).map(([n, a]) => [n, +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(4)])) };
  console.log(`fps ${fps}: ${acc.ms.length} calls, mean ${mean.toFixed(4)} ms, p95 ${q(acc.ms, 0.95).toFixed(4)} ms, heap ${out.rows[fps].heapPerCall} B per call${globalThis.gc ? '' : ' (run with --expose-gc for steadier heap numbers)'}`);
}
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`wrote ${outFile}`);
if (baseFile) {
  const B = JSON.parse(fs.readFileSync(baseFile, 'utf8'));
  let bad = 0;
  for (const fps of ['60', '30']) {
    const a = B.rows[fps], b = out.rows[fps];
    const rows = [['mean', b.mean <= a.mean * 1.05 && b.mean <= a.mean + 0.03], ['p95', b.p95 <= a.p95 * 1.1], ['heapPerCall', b.heapPerCall <= Math.max(a.heapPerCall + 1024, a.heapPerCall * 1.02)]];
    for (const [k, ok] of rows) { if (!ok) bad++; console.log(`${ok ? '  ' : 'OVER'} fps ${fps} ${k}: ${a[k]} -> ${b[k]} (${((b[k] / Math.max(1e-9, a[k]) - 1) * 100).toFixed(1)}%)`); }
  }
  process.exitCode = bad ? 1 : 0;
}
