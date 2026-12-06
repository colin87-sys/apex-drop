// Every alternative ridden from its line (tests/alts.mjs): the time to reach it from leaving the line, and the best
// next (FABLE-REVIEW 1.2: the time at exit speed to the nearest feature entry ahead inside a 19 degree cone).
// node tools/alt-report.mjs [zone filter regexp]
import { ALTS, rideAlt, bestNext, ON_LINE } from '../tests/alts.mjs';
import * as L from '../src/park/layout.js';
const zoneOf = (x, z) => (L.ZONES.find((q) => x >= q.px[0] && x < q.px[1] && z >= q.pz[0] && z < q.pz[1]) || { name: 'OUTSIDE' }).name;
const at = (f) => f.c || (f.pts && f.pts[0]) || f.at || (f.lipPx !== undefined ? [f.lipPx, (f.pz0 + f.pz1) / 2] : [f.px, f.pzPeak ?? f.peakPz]);
const filt = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
const rows = [];
for (const f of ALTS) {
  if (f.peakPz !== undefined && f.pzPeak === undefined) continue; // landing mounds
  if (ON_LINE.has(f.id)) continue; // a line rides it: tests/flow.test.mjs
  const [x, z] = at(f); const zone = zoneOf(x, z);
  if (filt && !filt.test(zone) && !filt.test(f.id)) continue;
  const rides = rideAlt(f, { all: true });
  if (!Array.isArray(rides)) { rows.push({ id: f.id, zone, why: rides || 'no approach' }); continue; }
  let best = null;
  for (const o of rides) {
    if (o.why || !o.exit) continue;
    const [nx, nid] = bestNext(f, o.exit, o.path);
    const row = { id: f.id, zone, reach: o.hitT, next: nx, nid, kmh: o.exit.speed * 3.6, air: null };
    if (!best || row.next < best.next || (row.next === best.next && row.reach < best.reach)) best = row;
  }
  rows.push(best || { id: f.id, zone, why: (rides.find((o) => o.why) || {}).why || 'no exit' });
}
const byZone = {};
for (const r of rows) (byZone[r.zone] ||= []).push(r);
for (const [zone, rs] of Object.entries(byZone)) {
  const ok = rs.filter((r) => !r.why), nx = ok.map((r) => r.next).sort((a, b) => a - b);
  const med = nx.length ? nx[Math.floor(nx.length / 2)] : NaN;
  console.log(`\n== ${zone}: ${rs.length} alts, best-next median ${med.toFixed(1)} s, over 4 s ${nx.filter((s) => s > 4).length}, reach over 4 s ${ok.filter((r) => r.reach > 4).length}, failed ${rs.length - ok.length}`);
  for (const r of rs) {
    if (r.why) console.log(`  x ${r.why}`);
    else if (r.next > 4 || r.reach > 4 || process.env.ALL) console.log(`  ${r.next > 4 ? '!' : ' '} ${r.id.padEnd(7)} reach ${r.reach.toFixed(1)} s, exit ${r.kmh.toFixed(0)} km/h, next ${isFinite(r.next) ? r.next.toFixed(1) + ' s ' + r.nid : 'none ahead'}`);
  }
}
