// World objects, stage W0 (junkyard-proto/v2-objects/FABLE-WORLD-OBJECTS-PLAN.md 3.4 and 6.2): the data, its
// colliders, the flow-recipe lint (rules O1 to O7) over the 32 line rides and the fit (rule O10). The gate for every
// later object. Stage W1 reads them in the sim (tests/objects-sim.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rideAll, lintObjects, lintTable, fitObjects, FIT_TOL, LINES, popTable, popTotals, goldTargets, goldCheck, ruleP1, popRide, ARRIVE, GOLD_MISS, GOLD_CLEAR } from './objects.mjs';
import { OBJECTS as OBJ_CFG } from '../src/config.js';
import { ZONES } from '../src/park/layout.js';
import { OBJECTS, OBJECT_COLLIDERS, RING_ZONES, TAP_TARGETS, collidersOf, sensorOf, objectsNear, zSpan, goldDots, GOLD_DOTS, OBJ } from '../src/park/objects.js';

const RIDES = rideAll();
const LINT = lintObjects(RIDES);

// Objects each line scores with no input, at least: the counts after stage W4's refit and second pass (the plan's W0
// floors were main 15, yard 18, courts 12, forkLeft 14, blockLeft 14, blockRight 15, provingLeft 15, provingMiddle 14).
const AUTO_MIN = { main: 16, yard: 19, courts: 17, forkLeft: 15, blockLeft: 18, blockRight: 18, provingLeft: 16, provingRight: 16, spurRight: 16, glade: 17, gut: 18 }; // W4 (lane themes L2: provingMiddle's route is main's now, provingRight the old main route; blockRight rides Scaffold Alley, off the parapet BTQ2, and G-BT7 and T-BT6 moved onto it: 18; round 2 N4: the Spine, the Glade and the Gut ridden here too, at their N4 numbers)
const REACH_MIN = 20;
// Stage W4 (plan 5.1 and 6.2): reachable objects per 100 m of a zone, at least, on the lanes the first pass left thin
const DENSITY_MIN = [['PROVING LINE', 'courts', 0.8], ['BLOCKTOWN', 'blockLeft', 0.8], ['BLOCKTOWN', 'blockRight', 0.8]];

test('objects: 105 objects, unique ids, the ten verbs', () => {
  // zone themes Z3b: the Spine's three fir gates; W4: eight on the thin spots; N1: eight GOLD arcs; round 2 N4: the
  // Glade's three gates and the Gut's four; N2: five rings became three portals and two bars (an under and a GOLD over
  // each), and two GOLD overs (the Culvert, the arch); the target layer (TARGET_LAYER_PLAN.md 3.5): the eight GOLD
  // arcs removed, one trail of tokens on every jump
  assert.equal(OBJECTS.length, 105); // N6: the Proving run-in's third speed gate
  assert.equal(new Set(OBJECTS.map((o) => o.id)).size, OBJECTS.length);
  const verbs = OBJECTS.reduce((c, o) => ((c[o.verb] = (c[o.verb] || 0) + 1), c), {});
  assert.deepEqual(verbs, { tap: 26, pass: 7, scrap: 8, gate: 27, over: 13, under: 6, knock: 9, ring: 2, portal: 3, spray: 4 });
  for (const o of OBJECTS) {
    assert.ok(o.via && o.phase && o.name, `${o.id}: via, phase and name`);
    assert.ok(['lip', 'flight', 'under-flight', 'landing', 'run-out', 'rest', 'ride'].includes(o.phase), `${o.id}: seat ${o.phase}`);
    for (const l of o.auto || []) assert.ok(LINES.includes(l), `${o.id}: auto line ${l}`);
  }
});

test('objects: colliders and sensors in the physics audit\'s format (plan 4.2)', () => {
  for (const o of OBJECTS) {
    const cs = collidersOf(o);
    if (o.verb === 'spray' || o.verb === 'scrap') assert.equal(cs.length, 0, o.id);
    else assert.ok(cs.length > 0, `${o.id}: has colliders`);
    const n = { ring: 12, portal: o.h1 == null ? 2 : 3, tap: 1, pass: 1, gate: 2, over: 1, under: 1, knock: o.pieces?.length }[o.verb];
    if (n != null) assert.equal(cs.length, n, `${o.id}: ${n} colliders`);
    for (const c of cs) {
      assert.equal(c.obj, o.id);
      assert.ok(!(c.solid && c.soft), `${o.id}: not both solid and soft`); // the cable (V-BF2) is neither: a sensor only
      assert.ok(c.zmax >= c.zmin);
      if (c.shape === 'capsule') assert.ok(c.a.length === 3 && c.b.length === 3 && c.r > 0 && [...c.a, ...c.b].every(Number.isFinite), `${o.id}: capsule`);
      else { assert.equal(c.shape, 'box'); assert.ok(c.x1 > c.x0 && c.z1 > c.z0 && c.y1 > c.y0, `${o.id}: box`); }
    }
    // plan 4.2: rings, portals, taps and knocks are never solid; passes and unders are (a bar's under is soft: N2);
    // overs as their data says
    if (['ring', 'portal', 'tap', 'knock'].includes(o.verb) || o.bar) assert.ok(cs.every((c) => !c.solid), `${o.id}: soft`);
    if (o.verb === 'pass' || (o.verb === 'under' && !o.bar)) assert.ok(cs.every((c) => c.solid), `${o.id}: solid`);
    assert.ok(sensorOf(o), `${o.id}: sensor`);
  }
  assert.equal(OBJECT_COLLIDERS.length, OBJECTS.reduce((s, o) => s + collidersOf(o).length, 0));
  assert.equal(RING_ZONES.length, 2); // N2: SWISH and the Culvert (H1 is the Garden's, in sim/objects.js RINGS)
  assert.equal(TAP_TARGETS.length, 26);
  for (const r of RING_ZONES) assert.ok(r.innerR >= 1.7 && r.innerR <= 1.9, `${r.id}: inner radius`);
  // every object is found by its bins over its whole span
  for (const o of OBJECTS) { const [z0, z1] = zSpan(o); for (let z = z0; z <= z1; z += 4) assert.ok(objectsNear(z).includes(o), `${o.id} near pz ${z}`); }
});

// Lint findings on layout scenery that this plan does not own (the zone files are the layout thread's), reported and
// kept until the layout moves it: [object id, rule, why].
const KNOWN = [
  // (T-GD6 cleared: the propane tank B6 moved off main's landing to its run-out, garden (3.2, 175))
  ['G-GL3', 'O1 approach', 'round 2 N4: the Glade\'s third fir gate is the way into the Pillow BCM1 (plan 5.2 A); moved 10 m up the hill it is no longer steered (ridden: 1.1 m off the chord), and the glade line then misses the Fallen log. Collisions C4: its left trunk is solid since C2 and stood on the Pillow\'s centre line (x 86), so a rider aiming straight down the run-in was knocked back; it moved 1 m left (x 85: 0.5 m clear of a rider on the centre line), the gate 1 m wider'],
];

test('objects: the flow-recipe lint (rules O1 to O7) passes on the 44 line rides', () => {
  console.log(lintTable(LINT));
  const fails = LINT.fails.map((f) => `${f.id}: ${f.why.join('; ')}`);
  const known = fails.filter((f) => KNOWN.some(([id, rule]) => f.startsWith(`${id}: ${rule}`)));
  if (known.length) console.log(`known, owned by the layout:\n  ${known.join('\n  ')}`);
  assert.deepEqual(fails.filter((f) => !known.includes(f)), []);
  // O6: every object marked auto for a line is scored by that line on 3 of 4 seeds or more (also a lint rule)
  for (const r of LINT.rows) for (const [l, n] of Object.entries(r.seedsHit)) assert.ok(n >= 3, `${r.o.id} on ${l}: ${n} of 4 seeds`);
});

test('objects: each line scores enough objects with no input and can reach 20 or more', () => {
  for (const l of LINES) {
    const seq = LINT.perLine[l], auto = seq.filter((s) => s.auto).length;
    assert.ok(auto >= AUTO_MIN[l], `${l}: ${auto} objects scored with no input, want ${AUTO_MIN[l]}`);
    assert.ok(seq.length >= REACH_MIN, `${l}: ${seq.length} reachable, want ${REACH_MIN}`);
  }
});

test('objects: the thin spots are filled (W4): the courts lane through the Proving Line and the block lines through Blocktown', () => {
  const zoneOf = (x, z) => (ZONES.find((q) => x >= q.px[0] && x < q.px[1] && z >= q.pz[0] && z < q.pz[1]) || {}).name;
  const byId = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));
  for (const [zone, line, min] of DENSITY_MIN) {
    const zn = ZONES.find((q) => q.name === zone), len = zn.pz[1] - zn.pz[0];
    const n = LINT.perLine[line].filter((s) => zoneOf(byId[s.id].at[0], byId[s.id].at[1]) === zone).length;
    assert.ok(n / len * 100 >= min, `${line} through ${zone}: ${(n / len * 100).toFixed(2)} per 100 m, want ${min}`);
  }
  // the Sister One firs: reached from the cluster's flank members now that CL2 is in
  for (const id of ['P-BF1L', 'P-BF1R']) { const r = LINT.rows.find((q) => q.o.id === id); assert.ok(r.o.from && !r.o.needs && r.need <= 4, `${id}: reach ${r.need}`); }
});

test(`objects: fitted objects sit on today's flights (rule O10, ${FIT_TOL} m; tools/fit-objects.mjs --check)`, () => {
  const rows = fitObjects(RIDES).filter((r) => r.rule);
  assert.ok(rows.length >= 28, `${rows.length} fitted objects`);
  const bad = rows.filter((r) => !(r.drift <= FIT_TOL)).map((r) => `${r.o.id} (${r.rule}): ${r.note || `drift ${r.drift.toFixed(2)} m, refit with tools/fit-objects.mjs`}`);
  assert.deepEqual(bad, []);
});

// Pops against the air targets (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.1, stage N0; tools/fit-objects.mjs --pops).
// Ratchet rows: N0 had 25 air targets, the no-pop ride scoring 22, a plain pop 8, a PERFECT POP 3, and no GOLD target.
// Stage N1 (seven tall taps, eight GOLD arcs): 33 targets; no pop 22, a plain pop 13, a PERFECT POP 15; 8 GOLD.
// Stage N2 (five rings converted: three portals, two bars whose LIMBO side is a target, four GOLD overs): 37 targets;
// no pop 22, a plain pop 13, a PERFECT POP 21; 12 GOLD.
// The target layer (TARGET_LAYER_PLAN.md 3.5, the eight GOLD arcs removed; measured after feel pass S1): 29 targets;
// no pop 22, a plain pop 14, a PERFECT POP 13; 4 GOLD (the two bars' overs, the Culvert, the arch).
const POP_MIN = { targets: 29, none: 22, plain: 14, gold: 13 };
const GOLD_MIN = 4;
const POPS = popTable(RIDES);

test('objects: pops against the air targets hold (ratchet N1: no target scored by fewer pops than today)', () => {
  const t = popTotals(POPS);
  assert.ok(t.goldTaps >= t.targets - 1, `the PERFECT POP rides tapped in the gold zone on ${t.goldTaps} of ${t.targets}`);
  for (const [k, min] of Object.entries(POP_MIN)) assert.ok(t[k] >= min, `${k}: ${t[k]}, want ${min} or more`);
  assert.ok(goldTargets().length >= GOLD_MIN, 'GOLD targets');
});

// ---------------------------------------------------------------------------------------------------------------
// Stage N1: the PERFECT POP tier (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.5 step 4, the three assertions)
// ---------------------------------------------------------------------------------------------------------------
const GOLD = goldCheck(RIDES);

test(`objects N1: every GOLD target is scored by the PERFECT POP ride at ${ARRIVE.join(', ')} x the arrival speed`, () => {
  assert.ok(GOLD.length >= GOLD_MIN, `${GOLD.length} GOLD targets`);
  for (const g of GOLD) {
    assert.ok(!g.note, `${g.o.id}: ${g.note}`);
    for (const r of g.gold) {
      assert.ok(r.tapped, `${g.o.id} at ${r.arrive}: the PERFECT POP tap never fell`);
      assert.equal(r.hit, r.of, `${g.o.id} at ${r.arrive} x: ${r.hit} of ${r.of} (short by ${r.miss.toFixed(2)} m)`);
    }
  }
});

test(`objects N1: every GOLD target is missed by the no-pop and plain-pop rides by ${GOLD_MISS} m or more`, () => {
  for (const g of GOLD) for (const k of ['none', 'plain']) assert.ok(g.miss[k] >= GOLD_MISS, `${g.o.id}: the ${k} ride ${g.miss[k] < 0 ? 'scores it' : `misses by ${g.miss[k].toFixed(2)} m`}`);
});

test(`objects N1: no solid part of a GOLD target within ${GOLD_CLEAR} m of the no-pop or plain-pop flight (rule P3)`, () => {
  for (const g of GOLD) for (const k of ['none', 'plain']) assert.ok(g.clear[k] >= GOLD_CLEAR, `${g.o.id}: ${g.clear[k].toFixed(2)} m from the ${k} ride`);
});

// Stage N2 emptied the waiver N1 kept here (the six rings a PERFECT POP missed): rule P1 holds with no exception.
test('objects N1: rule P1, every PLAIN air target is scored by the no-pop ride, and by the PERFECT POP or has a GOLD partner', () => {
  assert.deepEqual(ruleP1(POPS).map((f) => `${f.id}: ${f.why}`), []);
});

// ---------------------------------------------------------------------------------------------------------------
// Stage N2: ring conversions (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 2.4)
// ---------------------------------------------------------------------------------------------------------------
test('objects N2: two rings are left (SWISH and the Culvert, plus the Garden\'s H1); the other five are portals and bars', () => {
  assert.deepEqual(OBJECTS.filter((o) => o.verb === 'ring').map((o) => o.id).sort(), ['R-CT1', 'R-YD3']);
  const was = Object.fromEntries(OBJECTS.filter((o) => o.was && /^R-/.test(o.was)).map((o) => [o.was, o.id]));
  assert.deepEqual(was, { 'R-YD1': 'W-YD1', 'R-YD2': 'U-YD2', 'R-FK1': 'W-FK1', 'R-PL1': 'W-PL1', 'R-PL2': 'U-PL2' });
  // a bar is one soft prop with two sides: LIMBO under it (PLAIN) and OVER it (GOLD)
  for (const key of ['YD2', 'PL2']) {
    const u = OBJECTS.find((o) => o.id === `U-${key}`), v = OBJECTS.find((o) => o.id === `V-${key}-G`);
    assert.ok(u && v && u.bar === key && v.bar === key && v.tier === 'gold' && u.tier !== 'gold', key);
    assert.deepEqual(u.box, v.box, `${key}: one box`);
    assert.ok(collidersOf(u).concat(collidersOf(v)).every((c) => !c.solid), `${key}: soft`);
  }
});

test('objects N2: each converted target meets rule P1: the no-pop ride scores it, and the PERFECT POP too or a GOLD partner does', () => {
  const conv = ['W-YD1', 'U-YD2', 'R-YD3', 'W-FK1', 'W-PL1', 'U-PL2'];
  const goldVia = new Set(goldTargets().map((o) => o.via));
  for (const id of conv) {
    const row = POPS.find((r) => r.o.id === id);
    assert.ok(row && !row.note, `${id}: measured`);
    assert.equal(row.none.hit, row.none.of, `${id}: the no-pop ride scores it`);
    assert.ok(row.gold.hit >= row.gold.of || goldVia.has(row.o.via), `${id}: a PERFECT POP scores it or its kicker has a GOLD target`);
  }
  // the three portals take every pop: the plain-pop and the PERFECT POP rides score them too (tolerant PLAIN)
  for (const id of ['W-YD1', 'W-FK1']) { const row = POPS.find((r) => r.o.id === id); assert.ok(row.plain.hit && row.gold.hit, `${id}: every pop`); }
});

test('objects N1: GOLD targets have room (rule P2); one trail of tokens on every jump (no two arcs share a kicker)', () => {
  // the target layer (TARGET_LAYER_PLAN.md 3.5): the eight GOLD arcs that paired with the plain arcs were removed
  const arcs = OBJECTS.filter((o) => o.verb === 'scrap');
  assert.equal(arcs.length, 8);
  assert.equal(new Set(arcs.map((o) => o.via)).size, arcs.length, 'two arcs on one kicker');
  for (const o of goldTargets().filter((q) => q.verb === 'scrap')) {
    // P2 for an arc: every token (on the PERFECT POP flight) is SEP_MIN_ARC or more from the no-pop and plain-pop rides
    const g = GOLD.find((q) => q.o === o);
    for (const k of ['none', 'plain']) assert.ok(g.miss[k] + OBJ.SCRAP_R >= OBJ_CFG.GOLD.SEP_MIN_ARC, `${o.id}: ${(g.miss[k] + OBJ.SCRAP_R).toFixed(2)} m from the ${k} ride`);
  }
});

test(`objects N1: the ${GOLD_DOTS} gold dots of each GOLD arc lie on its PERFECT POP flight (1 m)`, () => {
  for (const g of GOLD.filter((q) => q.o.verb === 'scrap')) {
    const ride = popRide(g.line, g.o.via, 'gold'), dots = goldDots(g.o);
    assert.equal(dots.length, GOLD_DOTS);
    for (const [x, y, z] of dots) {
      let d = Infinity;
      for (const p of ride.s) if (p.m === 1) d = Math.min(d, Math.hypot(p.x - x, p.y + 0.9 - y, p.z - z));
      assert.ok(d <= 1, `${g.o.id}: a dot at pz ${z.toFixed(1)} is ${d.toFixed(2)} m off the flight`);
    }
  }
});

test('objects: only the sim, the colliders, the object props and the sounds read the objects (W1: src/sim/objects.js; W2: render/props/objects.js, objectIds.js, audio/sfx.js; C2: park/colliders.js; C5: sim/touches.js)', () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const users = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name) && /from '[^']*park\/objects\.js'|from '\.\/layout\/objects\.js'/.test(fs.readFileSync(p, 'utf8'))) users.push(path.relative(root, p)); } };
  walk(root);
  assert.deepEqual(users.sort(), ['audio/sfx.js', 'park/colliders.js', 'park/objects.js', 'render/props/objectIds.js', 'render/props/objects.js', 'sim/objects.js', 'sim/touches.js']);
});
