// Fit the world objects to the flights (FABLE-WORLD-OBJECTS-PLAN.md rule O10, stage W0).
//
//   node tools/fit-objects.mjs            print every object: its rule, the line flown, stored and fitted values
//   node tools/fit-objects.mjs --check    exit 1 if a fitted object has drifted more than 0.5 m (FIT_TOL)
//   node tools/fit-objects.mjs --lint     also print the flow-recipe lint table (tests/objects.mjs)
//
// Run it after any layout or physics change that moves a flight (the launch fix, each cluster stage) and copy the
// fitted numbers it prints into src/park/layout/objects.js. Rules and templates: tests/objects.mjs fitObjects.
import { rideAll, fitObjects, FIT_TOL, lintObjects, lintTable } from '../tests/objects.mjs';

const args = process.argv.slice(2);
const rides = rideAll();
const rows = fitObjects(rides);
const f1 = (v) => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(1));
const show = (o, f) => {
  if (!f) return '';
  if (f.pts) return f.pts.map((p) => `[${p.join(', ')}]`).join(' ');
  return `at [${f.at.join(', ')}]${f.h != null ? ` h ${f.h}` : ''}${f.h1 != null ? ` h1 ${f.h1}` : ''}`;
};
const stored = (o) => (o.pts ? o.pts.map((p) => `[${p.join(', ')}]`).join(' ') : `at [${o.at.join(', ')}]${o.verb === 'ring' ? ` h ${o.h}` : o.verb === 'tap' ? ` h1 ${o.h1}` : ''}`);

console.log('| id | rule | flown by | stored | fitted | drift m | air phase |\n|---|---|---|---|---|---|---|');
const bad = [];
for (const r of rows) {
  if (!r.rule) { if (args.includes('--all')) console.log(`| ${r.o.id} | placed (${r.o.verb}) | - | ${stored(r.o)} | - | - | - |`); continue; }
  const over = !(r.drift <= FIT_TOL);
  if (over) bad.push(r);
  console.log(`| ${r.o.id} | ${r.rule} | ${r.line || r.note || '-'} | ${stored(r.o)} | ${show(r.o, r.fitted)} | ${f1(r.drift)}${over ? ' DRIFT' : ''} | ${r.phase != null ? (r.phase * 100).toFixed(0) + '%' : '-'} |`);
}
const n = rows.filter((r) => r.rule).length;
console.log(`\nfitted ${n} of ${rows.length} objects (the rest are placed by design); drift over ${FIT_TOL} m: ${bad.length}`);
for (const r of bad) console.log(`  ${r.o.id}: ${r.note || `refit to ${show(r.o, r.fitted)}`}`);
if (args.includes('--lint')) console.log('\n' + lintTable(lintObjects(rides)));
if (args.includes('--check') && bad.length) process.exit(1);
