// D12: re-routes of the derived run lines (never of a feature). Rewrites src/park/layout/glacier/data/lines.real.js in place, idempotently.
// build_data.py regenerates that file from the pack's lines; run this script after it. Every edit is listed in build/BUILD_NOTES.md (D12).
//   node tools/glacier/reroute-lines.mjs
import fs from 'node:fs';
const file = new URL('../../src/park/layout/glacier/data/lines.real.js', import.meta.url);
const src = fs.readFileSync(file, 'utf8');
const m = src.match(/export const RUN_LINES = (\{.*\});\s*$/s);
const lines = JSON.parse(m[1]);
const dropWhere = (name, f) => { const a = lines[name].pts; const keep = a.filter((p, i) => !f(p, i, a)); const n = a.length - keep.length; lines[name].pts = keep; return n; };
const replaceBetween = (name, f, ins) => { const a = lines[name].pts; const i0 = a.findIndex(f); let i1 = i0; while (i1 + 1 < a.length && f(a[i1 + 1])) i1++; a.splice(i0, i1 - i0 + 1, ...ins); log.push([name, i1 - i0 + 1, ins.length]); };
const log = [];
// A, and every line that passes LR50 (map -50.9, 1354.5 to -54.4, 1375.0): the line zigzags beside the rail and doubles back up the hill after
// the rail's end, so the autopilot (which takes a rail when a line point is within 3.2 m of its start) rode LR50, was thrown back by the line
// onto the rainbows LR48/LR47 at (-66.8, 1373.8) and circled them for 300 s. The four vertices beside the rail are dropped: the line goes
// down the rail and on. No feature is touched.
log.push(['A', dropWhere('A', (p) => p[1] > 1358 && p[1] < 1376 && p[0] > -51 && p[0] < -47)]);
// A at (44, 356) to (76, 356): the line ran straight over the snow body UB1 (map x 54 to 71, z 353 to 366, 5.35 m high, side walls steeper
// than the rider climbs): the rider stopped against its wall (stuck respawn, 3 of 5 seeds). A new stretch passes north of the body (x 46 to 78,
// z 348 to 352, ground level) and rejoins at (84.4, 354.7).
replaceBetween('A', (p) => p[0] > 44 && p[0] < 77 && p[1] > 355 && p[1] < 360, [[46, 350.5], [54, 348.5], [62, 347.8], [70, 349], [78, 352]]);
const head = src.slice(0, m.index);
fs.writeFileSync(file, head + 'export const RUN_LINES = ' + JSON.stringify(lines) + ';\n');
console.log(JSON.stringify(log));
