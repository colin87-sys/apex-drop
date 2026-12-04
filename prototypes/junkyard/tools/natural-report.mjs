// Natural routes report (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 1.2, stage N0): what the rider meets on each route
// of NATURAL_ROUTES (tests/natural.mjs) through the Backcountry, pz 156 to 480, autopilot at seed 0. Pure: no browser.
//
//   node tools/natural-report.mjs            the table
//   node tools/natural-report.mjs --gates    also each gate passed and how far the path bends at it
//   node tools/natural-report.mjs --json     the rows as JSON
import { naturalStats, ZONE_Z, STEER_OFF, STEER_SPAN } from '../tests/natural.mjs';

const rows = naturalStats();
if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
const f0 = (v) => v.toFixed(0), f1 = (v) => v.toFixed(1), pct = (v) => `${Math.round(v * 100)}%`;
console.log(`Natural routes, pz ${ZONE_Z[0]} to ${ZONE_Z[1]} (seed 0). A steered gate bends the path ${STEER_OFF} m or more off its chord ${STEER_SPAN} m either side.\n`);
console.log('| Route | Length, time, mean speed | Take-offs (per 100 m), named | Slides, time | Walls, banks | Gates, steered | Air share | Time on a shape | Trees within 10 / 15 m | Rocks within 10 m | Respawns, crashes |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const s of rows) {
  console.log(`| ${s.route} | ${f0(s.length)} m, ${f1(s.time)} s, ${f0(s.kmh)} km/h | ${s.takeoffs} (${f1(s.per100)}), ${s.named} | ${s.slides}, ${f1(s.slideTime)} s | ${s.walls} | ${s.gates}, ${s.steered} | ${pct(s.airShare)} | ${f1(s.shapedTime)} s | ${s.trees10} / ${s.trees15} | ${s.rocks10} | ${s.respawns}, ${s.crashes} |`);
}
if (process.argv.includes('--gates')) {
  console.log('\nGates passed (bend off the chord, m):');
  for (const s of rows) console.log(`  ${s.route}: ${s.bends.map((b) => `${b.id} ${b.bend === null ? '-' : f1(b.bend)}${b.bend >= STEER_OFF ? ' steered' : ''}`).join(', ') || 'none'}`);
}
