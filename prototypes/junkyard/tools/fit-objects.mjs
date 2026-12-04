// Fit the world objects to the flights (FABLE-WORLD-OBJECTS-PLAN.md rule O10, stage W0).
//
//   node tools/fit-objects.mjs            print every object: its rule, the line flown, stored and fitted values
//   node tools/fit-objects.mjs --check    exit 1 if a fitted object has drifted more than 0.5 m (FIT_TOL)
//   node tools/fit-objects.mjs --write    rewrite the drifted objects' numbers in src/park/layout/objects.js
//   node tools/fit-objects.mjs --lint     also print the flow-recipe lint table (tests/objects.mjs)
//   node tools/fit-objects.mjs --pops     also ride every air target's kicker with no pop, a plain pop and a PERFECT
//                                         POP, and print which score it (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.1)
//
// Run it with --write after any layout or physics change that moves a flight (the launch fix, each cluster stage),
// then run tests/objects.test.mjs: positions come from the flights, never by hand. Rules: tests/objects.mjs fitObjects.
import fs from 'node:fs';
import { rideAll, fitObjects, FIT_TOL, lintObjects, lintTable, popTable, popTotals, scoredBy, POPS } from '../tests/objects.mjs';
import * as L from '../src/park/layout.js';

const args = process.argv.slice(2);
const rides = rideAll();
const rows = fitObjects(rides);
const f1 = (v) => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(1));
const show = (o, f) => {
  if (!f) return '';
  if (f.pts) return f.pts.map((p) => `[${p.join(', ')}]`).join(' ');
  return `at [${f.at.join(', ')}]${f.h != null ? ` h ${f.h}` : ''}${f.h1 != null ? ` h1 ${f.h1}` : ''}`;
};
const stored = (o) => (o.pts ? o.pts.map((p) => `[${p.join(', ')}]`).join(' ') : `at [${o.at.join(', ')}]${o.verb === 'ring' ? ` h ${o.h}` : o.verb === 'portal' ? ` w ${o.w} h ${o.h0} to ${o.h1 ?? 'open'}` : o.verb === 'tap' ? ` h1 ${o.h1}` : ''}`);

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
if (args.includes('--write') && bad.length) {
  const file = new URL('../src/park/layout/objects.js', import.meta.url);
  let src = fs.readFileSync(file, 'utf8');
  const num = String.raw`-?\d+(?:\.\d+)?`;
  const kick = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));
  const lineOf = (re) => { const m = src.match(re); if (!m) throw new Error(`fit --write: no source for ${re}`); return m; };
  for (const r of bad) {
    const { o, rule, fitted } = r;
    if (rule === 'side-hit') {
      const k = kick[o.via];
      if (!k) { console.log(`  ${o.id}: not written (${r.note})`); continue; }
      const m = lineOf(new RegExp(String.raw`\['${o.via}', ('[^']*'), ${num}, ${num}\]`));
      src = src.replace(m[0], `['${o.via}', ${m[1]}, ${k.c[0]}, ${k.c[1]}]`);
    } else {
      if (!fitted) { console.log(`  ${o.id}: not written (${r.note})`); continue; }
      const m = lineOf(new RegExp(String.raw`^\w+\('${o.id}',.*$`, 'm'));
      let line = m[0];
      if (rule === 'scrap') line = line.replace(/\[\[.*?\]\]/, JSON.stringify(fitted.pts).replace(/,/g, ', '));
      else if (rule === 'portal') line = line.replace(new RegExp(String.raw`\[${num}, (${num})\]`), `[${fitted.at[0]}, $1]`);
      else if (rule === 'ring') line = line.replace(new RegExp(String.raw`\[${num}, (${num})\], ${num},`), `[${fitted.at[0]}, $1], ${fitted.h},`);
      else line = line.replace(new RegExp(String.raw`\[${num}, (${num})\], (${num}), ${num},`), `[${fitted.at[0]}, $1], $2, ${fitted.h1},`);
      src = src.replace(m[0], line);
    }
    console.log(`  ${o.id}: written`);
  }
  fs.writeFileSync(file, src);
  console.log('wrote src/park/layout/objects.js: run tests/objects.test.mjs');
}
if (args.includes('--lint')) console.log('\n' + lintTable(lintObjects(rides)));
if (args.includes('--pops')) {
  const pr = popTable(rides);
  const cell = (c) => {
    if (!c) return '-';
    const got = c.of > 1 ? `${c.hit}/${c.of}` : c.hit ? 'hit' : 'miss';
    const by = c.hit < c.of && c.miss != null && c.miss > 0 ? ` ${c.miss.toFixed(2)}` : '';
    const tap = c.tapped === false ? ' (no tap)' : '';
    return `${got}${by}, ${c.kind || 'no take-off'}${c.air ? ` ${c.air.toFixed(2)} s` : ''}${tap}`;
  };
  console.log('\nPops against the air targets (seed 0; miss in m; the take-off\'s kind and air time)\n');
  console.log('| id | verb | kicker | line | no pop | plain pop | PERFECT POP | tier |\n|---|---|---|---|---|---|---|---|');
  for (const r of pr) {
    if (r.note) { console.log(`| ${r.o.id} | ${r.o.verb} | ${r.o.via} | ${r.note} | - | - | - | ${r.o.tier || 'plain'} |`); continue; }
    console.log(`| ${r.o.id} | ${r.o.verb} | ${r.o.via} | ${r.line} | ${POPS.map((p) => cell(r[p])).join(' | ')} | ${r.o.tier || 'plain'} |`);
  }
  const t = popTotals(pr);
  console.log(`\n${t.targets} targets measured: no pop scores ${t.none}, a plain pop ${t.plain}, a PERFECT POP ${t.gold}. `
    + `Of those the no-pop ride scores, a plain pop loses ${t.lostToPlain} and a PERFECT POP ${t.lostToGold}. `
    + `The PERFECT POP tap fell in the gold zone on ${t.goldTaps} of ${t.targets}.`);
  const lost = pr.filter((r) => !r.note && scoredBy(r, 'none') && !scoredBy(r, 'gold')).map((r) => r.o.id);
  if (lost.length) console.log(`Lost to a PERFECT POP: ${lost.join(', ')}`);
}
if (args.includes('--check') && bad.length) process.exit(1);
