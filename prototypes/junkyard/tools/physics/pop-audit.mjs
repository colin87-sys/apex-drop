// Apex above the take-off by kicker size, plain and PERFECT POP, at the design speed and 1.2x (phone-test item 3).
// `node tools/physics/pop-audit.mjs [ids...]`
import { R, L, measure, sizeOf, f1, table } from './launch-lib.mjs';
import { designSpeed } from '../../src/sim/launch.js';

/** A straight ride at a kicker's lip at speed v; `perfect` 'perfect' (or true) pops in its gold zone. */
export function straightPop(k, v, perfect) {
  const e = R.MAGNET_ENTRIES.find((q) => q.id === k.id);
  if (!e) return null;
  for (const back of [10, 3]) {
    let popped = false;
    const input = (r) => {
      if (!perfect || popped || r.mode !== 'RIDE') return null;
      const pz = R.popZoneAt(r.x, r.z);
      if (pz && pz.id === k.id) { popped = true; return { pop: true }; }
      return null;
    };
    const m = measure({ x: e.x - Math.sin(e.dir) * back, z: e.z - Math.cos(e.dir) * back, heading: e.dir }, v,
      { input, want: (ev) => ev.from === k.id && (perfect ? ev.kind === 'perfect-pop' : ev.kind === 'lip'), T: 4 });
    if (m) return m;
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ids = process.argv.slice(2);
  const ks = L.KICKERS.filter((k) => k.zone !== 'garden' && !k.rot && (!ids.length || ids.includes(k.id)));
  const by = {};
  for (const k of ks) {
    const v = designSpeed(k), row = [k.id, sizeOf(k), k.H, v];
    for (const s of [1, 1.2]) for (const p of [false, true]) { const m = straightPop(k, v * s, p); row.push(m ? m.apexUp : null); }
    (by[sizeOf(k)] ||= []).push(row);
  }
  const med = (xs) => { const q = xs.filter((x) => x != null).sort((a, b) => a - b); return q.length ? q[Math.floor(q.length / 2)] : null; };
  console.log(table(['size', 'n', 'plain', 'perfect', 'plain 1.2x', 'perfect 1.2x', 'perfect max'], Object.entries(by).map(([s, rows]) =>
    [s, rows.length, ...[4, 5, 6, 7].map((i) => f1(med(rows.map((r) => r[i])))), f1(Math.max(...rows.map((r) => r[7] ?? 0)))])));
  if (!process.env.JJ_ROWS && !ids.length) process.exit(0);
  for (const [s, rows] of Object.entries(by)) {
    console.log(`\n${s}`);
    console.log(table(['id', 'size', 'H', 'v', 'plain', 'perfect', 'plain 1.2x', 'perfect 1.2x'], rows.map((r) => [r[0], r[1], r[2], r[3], f1(r[4]), f1(r[5]), f1(r[6]), f1(r[7])])));
  }
}
// (the medians by size: `JJ_MEDIANS=1`)
