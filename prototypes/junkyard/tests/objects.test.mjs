// World objects, stage W0 (junkyard-proto/v2-objects/FABLE-WORLD-OBJECTS-PLAN.md 3.4 and 6.2): the data, its
// colliders, the flow-recipe lint (rules O1 to O7) over the 32 line rides and the fit (rule O10). The gate for every
// later object. Stage W1 reads them in the sim (tests/objects-sim.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rideAll, lintObjects, lintTable, fitObjects, FIT_TOL, LINES, popTable, popTotals, goldTargets } from './objects.mjs';
import { ZONES } from '../src/park/layout.js';
import { OBJECTS, OBJECT_COLLIDERS, RING_ZONES, TAP_TARGETS, collidersOf, sensorOf, objectsNear, zSpan } from '../src/park/objects.js';

const RIDES = rideAll();
const LINT = lintObjects(RIDES);

// Objects each line scores with no input, at least: the counts after stage W4's refit and second pass (the plan's W0
// floors were main 15, yard 18, courts 12, forkLeft 14, blockLeft 14, blockRight 15, provingLeft 15, provingMiddle 14).
const AUTO_MIN = { main: 16, yard: 19, courts: 17, forkLeft: 15, blockLeft: 18, blockRight: 18, provingLeft: 16, provingRight: 16, spurRight: 16, glade: 17, gut: 18 }; // W4 (lane themes L2: provingMiddle's route is main's now, provingRight the old main route; blockRight rides Scaffold Alley, off the parapet BTQ2, and G-BT7 and T-BT6 moved onto it: 18; round 2 N4: the Spine, the Glade and the Gut ridden here too, at their N4 numbers)
const REACH_MIN = 20;
// Stage W4 (plan 5.1 and 6.2): reachable objects per 100 m of a zone, at least, on the lanes the first pass left thin
const DENSITY_MIN = [['PROVING LINE', 'courts', 0.8], ['BLOCKTOWN', 'blockLeft', 0.8], ['BLOCKTOWN', 'blockRight', 0.8]];

test('objects: 100 objects, unique ids, the nine verbs', () => {
  assert.equal(OBJECTS.length, 100); // zone themes Z3b: the Spine's three fir gates; W4: eight on the thin spots; round 2 N4: the Glade's three gates and the Gut's four
  assert.equal(new Set(OBJECTS.map((o) => o.id)).size, OBJECTS.length);
  const verbs = OBJECTS.reduce((c, o) => ((c[o.verb] = (c[o.verb] || 0) + 1), c), {});
  assert.deepEqual(verbs, { tap: 26, pass: 7, scrap: 8, gate: 26, over: 9, under: 4, knock: 9, ring: 7, spray: 4 });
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
    const n = { ring: 12, tap: 1, pass: 1, gate: 2, over: 1, under: 1, knock: o.pieces?.length }[o.verb];
    if (n != null) assert.equal(cs.length, n, `${o.id}: ${n} colliders`);
    for (const c of cs) {
      assert.equal(c.obj, o.id);
      assert.ok(!(c.solid && c.soft), `${o.id}: not both solid and soft`); // the cable (V-BF2) is neither: a sensor only
      assert.ok(c.zmax >= c.zmin);
      if (c.shape === 'capsule') assert.ok(c.a.length === 3 && c.b.length === 3 && c.r > 0 && [...c.a, ...c.b].every(Number.isFinite), `${o.id}: capsule`);
      else { assert.equal(c.shape, 'box'); assert.ok(c.x1 > c.x0 && c.z1 > c.z0 && c.y1 > c.y0, `${o.id}: box`); }
    }
    // plan 4.2: rings, taps and knocks are never solid; passes and unders are; overs as their data says
    if (['ring', 'tap', 'knock'].includes(o.verb)) assert.ok(cs.every((c) => !c.solid), `${o.id}: soft`);
    if (['pass', 'under'].includes(o.verb)) assert.ok(cs.every((c) => c.solid), `${o.id}: solid`);
    assert.ok(sensorOf(o), `${o.id}: sensor`);
  }
  assert.equal(OBJECT_COLLIDERS.length, OBJECTS.reduce((s, o) => s + collidersOf(o).length, 0));
  assert.equal(RING_ZONES.length, 7);
  assert.equal(TAP_TARGETS.length, 26);
  for (const r of RING_ZONES) assert.ok(r.innerR >= 1.7 && r.innerR <= 1.9, `${r.id}: inner radius`);
  // every object is found by its bins over its whole span
  for (const o of OBJECTS) { const [z0, z1] = zSpan(o); for (let z = z0; z <= z1; z += 4) assert.ok(objectsNear(z).includes(o), `${o.id} near pz ${z}`); }
});

// Lint findings on layout scenery that this plan does not own (the zone files are the layout thread's), reported and
// kept until the layout moves it: [object id, rule, why].
const KNOWN = [
  // (T-GD6 cleared: the propane tank B6 moved off main's landing to its run-out, garden (3.2, 175))
  ['G-GL3', 'O1 approach', 'round 2 N4: the Glade\'s third fir gate is the way into the Pillow BCM1 (plan 5.2 A); moved 10 m up the hill it is no longer steered (ridden: 1.1 m off the chord), and the glade line then misses the Fallen log'],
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
// Ratchet rows at today's numbers: of the 25 air targets, the no-pop ride scores 22, a plain pop 8, a PERFECT POP 3,
// and no target is GOLD. Stage N1 (the GOLD tier, tall taps) raises the plain and PERFECT POP rows and the GOLD count.
const POP_MIN = { targets: 25, none: 22, plain: 8, gold: 3 };
const GOLD_MIN = 0;

test('objects: pops against the air targets hold (ratchet N0: no target scored by fewer pops than today)', () => {
  const t = popTotals(popTable(RIDES));
  assert.ok(t.goldTaps >= t.targets - 1, `the PERFECT POP rides tapped in the gold zone on ${t.goldTaps} of ${t.targets}`);
  for (const [k, min] of Object.entries(POP_MIN)) assert.ok(t[k] >= min, `${k}: ${t[k]}, want ${min} or more`);
  assert.ok(goldTargets().length >= GOLD_MIN, 'GOLD targets');
});

test('objects: only the sim, the object props and the sounds read the objects (W1: src/sim/objects.js; W2: render/props/objects.js, objectIds.js, audio/sfx.js)', () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const users = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name) && /from '[^']*park\/objects\.js'|from '\.\/layout\/objects\.js'/.test(fs.readFileSync(p, 'utf8'))) users.push(path.relative(root, p)); } };
  walk(root);
  assert.deepEqual(users.sort(), ['audio/sfx.js', 'park/objects.js', 'render/props/objectIds.js', 'render/props/objects.js', 'sim/objects.js']);
});
