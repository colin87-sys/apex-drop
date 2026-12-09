// Step 2 checks: terrain heights at listed points, no overlapping features, L4 kept clear, rail paths.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/park/terrain.js';
import * as L from '../src/park/layout.js';
import { FOOTPRINTS, footprintsOverlap } from '../src/park/footprints.js';
import { RAIL_PATHS, RAIL_BY_ID } from '../src/park/rails.js';
import { HOOP_ZONE, TOW_LINES, BONK_TARGETS } from '../src/park/zones.js';
import { SOLIDS } from '../src/park/solids.js';
import { G, GY } from './garden.mjs';

// Park v2: today's park is the Scrap Garden, pz + G and heights + GY. Every height below is read in today's frame.
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a.toFixed(4)}, want ${b.toFixed(4)} (tol ${tol})`);
const base = (px, pz) => T.baseAt(px, pz + G) - GY;
const ground = (px, pz) => T.groundAt(px, pz + G) - GY;
const snow = (px, pz) => T.snowAt(px, pz + G) - GY;
const top = (id) => T.boxTop(id) - GY;
const shapes = (px, pz) => T.shapesAt(px, pz + G);

// 20+ listed points. Expected values come from the plan's own numbers.
const POINTS = [
  // the base slope knots on the centre line (valley term is 0 at px 0)
  ['knot pz -14', () => base(0, -14), () => 0, 1e-9],
  ['knot pz 0', () => base(0, 0), () => 0, 1e-9],
  ['knot pz 12', () => base(0, 12), () => -4.4, 1e-9],
  ['knot pz 70', () => base(0, 70), () => -9.5, 1e-9],
  ['knot pz 82', () => base(0, 82), () => -12.9, 1e-9],
  ['knot pz 135', () => base(0, 135), () => -17.5, 1e-9],
  ['knot pz 147', () => base(0, 147), () => -20.9, 1e-9],
  ['knot pz 195', () => base(0, 195), () => -23.4, 1e-9],
  ['spawn (0, -8) on the start pad (now the Garden deck)', () => ground(0, -8), () => 0, 1e-9],
  ['valley +2.6 at px 40', () => base(40, 100) - base(0, 100), () => 0.0016 * 1600, 1e-9],
  ['edge at px 63', () => base(63, 100) - base(0, 100), () => 0.0016 * 63 * 63 + 0.08 * 9, 1e-9],
  // park v2: the berm is gone (zone 6); the ground rolls over The Edge instead, 6 degrees from pz 195 (1829)
  ['The Edge knot at pz 211 (1845)', () => base(0, 211), () => -444.66 - GY, 1e-9],
  ['K1 lip (0, 27)', () => ground(0, 27), () => base(0, 27) + 1.6, 1e-6],
  ['D1 roof (0, 37)', () => ground(0, 37), () => base(0, 37 - 1.22) + 2.59, 1e-6],
  ['L1 peak (0, 41.5)', () => ground(0, 41.5), () => base(0, 41.5) + 1.8, 1e-6],
  ['D3 bus roof (0, 102)', () => ground(0, 102), () => base(0, 102 - 1.25) + 3.0, 1e-6],
  ['K6 lip (6, 130.5)', () => ground(6, 130.5), () => base(6, 130.5) + 2.6, 1e-6],
  ['K1 run-up starts at snow level (0, 21)', () => shapes(0, 21), () => 0, 1e-9],
  ['L4 peak (6, 149)', () => ground(6, 149), () => base(6, 149) + 1.6, 1e-6],
  ['D5 dock top (-30, 160)', () => ground(-30, 160), () => base(-30, 153) + 1.0, 1e-6],
  ['F1 funbox top (-12, 126)', () => ground(-12, 126), () => base(-12, 123) + 0.9, 1e-6],
  ['W1 meets the D2 roof (-28, 44.9)', () => snow(-28, 44.9), () => top('D2'), 1e-6],
  ['W5 meets the D5 top (-30, 153)', () => snow(-30, 153), () => top('D5'), 1e-6],
  ['spine peak (0, 178)', () => ground(0, 178), () => base(0, 178) + 1.7, 1e-6],
  ['Q1 lip (47, 100)', () => ground(47, 100), () => base(47, 100) + 3.0, 1e-6],
  ['stairs halfway (-30, 169.5)', () => ground(-30, 169.5), () => (top('D5') + base(-30, 172)) / 2, 1e-6],
];

test('terrain height at the listed points', () => {
  assert.ok(POINTS.length >= 20);
  for (const [name, got, want, tol] of POINTS) near(got(), want(), tol, name);
});

test('the dock downhill face is about 1.75 m high', () => {
  near(top('D5') - base(-30, 167), 1.75, 0.1, 'dock face');
});

test('base slope is monotone and matches the stated segment slopes between corners', () => {
  let prev = Infinity;
  const slopeY = (pz) => T.profileAt(0, pz + G) - GY;
  for (let pz = -14; pz <= 195; pz += 0.25) {
    const y = slopeY(pz);
    assert.ok(y <= prev + 1e-9, `rises at pz ${pz}`);
    prev = y;
  }
  const deg = (pz) => Math.atan((slopeY(pz - 0.25) - slopeY(pz + 0.25)) / 0.5) * 180 / Math.PI;
  near(deg(6), 20.1, 0.5, 'drop-in');
  near(deg(40), 5.0, 0.2, 'terrace A');
  near(deg(76), 15.8, 0.3, 'first rollover');
  near(deg(110), 5.0, 0.2, 'terrace B');
  near(deg(141), 15.8, 0.3, 'second rollover');
  near(deg(170), 3.0, 0.2, 'terrace C');
});

// park v2: up to today's berm (pz 195), which is gone; the mountain's rolling layer is kept out of the Garden
test('snow noise stays within its amplitude and is zero on features', () => {
  for (let pz = -14; pz <= 195; pz += 3.7) for (let px = -60; px <= 60; px += 4.3) {
    const n = T.noiseAt(px, pz + G);
    assert.ok(Number.isFinite(T.groundAt(px, pz + G)));
    assert.ok(Math.abs(n) <= 0.26 + 1e-9, `noise ${n} at ${px},${pz}`);
    if (T.featureDistance(px, pz + G) <= 0) assert.equal(n, 0, `noise on a feature at ${px},${pz}`);
  }
});

test('no two features overlap (features designed to touch share a group)', () => {
  const bad = [];
  for (let i = 0; i < FOOTPRINTS.length; i++) for (let j = i + 1; j < FOOTPRINTS.length; j++) {
    const a = FOOTPRINTS[i], b = FOOTPRINTS[j];
    if (a.group === b.group || a.terrain || b.terrain) continue; // park v2: ground shapes carry features
    if (footprintsOverlap(a, b)) bad.push(`${a.id} x ${b.id}`);
  }
  assert.deepEqual(bad, []);
});

test('every feature in the plan tables is in the layout', () => {
  const ids = new Set(FOOTPRINTS.map((f) => f.id));
  ids.add(L.HOOP.id);
  for (const t of L.TOWS) ids.add(t.id);
  // park v2: today's start pad S0 is the Garden deck GD (S0 is now the summit pad)
  const want = ['GD', 'K1', 'D1', 'B1', 'B2', 'L1', 'R1', 'W1', 'D2', 'R2', 'L3', 'K0', 'P1', 'P2', 'K2', 'K3',
    'K4', 'D3', 'L2', 'W2', 'R3a', 'R3b', 'B3', 'K5', 'F1', 'R5', 'R4a', 'R4b', 'Q1', 'B4', 'K6', 'H1', 'L4',
    'W5', 'D5', 'S1', 'R7', 'R8', 'R9', 'B5', 'SP', 'R6', 'P3', 'P4', 'Q2', 'B6', 'T1', 'T2'];
  for (const id of want) assert.ok(ids.has(id), `missing ${id}`);
  // park v2: today's nine respawn points are kept in the mountain's list, moved
  assert.equal(L.GARDEN_RESPAWNS.length, 9);
  for (const [px, pz] of L.GARDEN_RESPAWNS) assert.ok(L.RESPAWNS.some(([x, z]) => x === px && z === pz), `respawn ${px},${pz}`);
  // the trees of today's scatter that now stood on the run (in the old berm and behind the old start) are gone
  assert.ok(L.TREES.length >= 55 && L.TREES.length <= 75, `trees ${L.TREES.length}`);
  for (const t of L.TALL_TREES) assert.ok(t.px < -66, `tall tree inside the park at ${t.px},${t.pz}`);
  for (const t of L.TREES) assert.ok(Math.abs(t.px) > 66 || t.pz < -20 + G || t.pz > 213 + G, `tree inside the park at ${t.px},${t.pz}`);
});

test('L4 landing zone is clear of everything else', () => {
  const l4 = FOOTPRINTS.find((f) => f.id === 'L4');
  for (const f of FOOTPRINTS) if (f.id !== 'L4') assert.ok(!footprintsOverlap(l4, f), `${f.id} is inside L4`);
  // nothing overhead either: no rail sample, bonk or tow above the L4 rectangle
  const inside = (x, z) => Math.abs(x - l4.cx) <= l4.hx && Math.abs(z - l4.cz) <= l4.hz;
  for (const p of RAIL_PATHS) for (let i = 0; i < p.pts.length; i += 3) assert.ok(!inside(p.pts[i], p.pts[i + 2]), `${p.id} over L4`);
  for (const b of BONK_TARGETS) assert.ok(!inside(b.x, b.z), `${b.id} in L4`);
  for (const t of TOW_LINES) for (const q of t.pts) assert.ok(!inside(q[0], q[2]), `${t.id} in L4`);
  assert.ok(!inside(HOOP_ZONE.x, HOOP_ZONE.z), 'hoop over L4');
});

test('rail paths: 0.5 m samples and the plan lengths', () => {
  const plan = { R1: 14, R2: 11, R3a: 9, R3b: 9, R5: 5, R4a: 12.7, R4b: 13.5, R7: 6.3, R8: 6.8, R9: 6.8, R6: 9.6, P1: 14, P2: 14.6, P3: 13.9, P4: 13.4,
    // park v2 (PLAN-v2 section 3 with the corrections C24, C25, C36, N03, N04): the main line's rails
    BTR1: 14, BTR2: 14, BTR3: 14, BTWR1: 24, BTR4: 20, BTR5: 15, BTWR2: 34, PLR1: 17, PLR2: 23, PLP0: 19,
    PLRA: 10, PLRB: 10, PLRC: 10, PLRD: 10, PLR4: 34,
    // park v2 step 6 (with C28, C34): the side lines' rails (YDR6 14 m, not 15: V2-CHANGES)
    BTR6: 12, BTR7: 15, YDR2: 11, YDR6: 14, YDWR1: 9, YDR3: 16, YDR4: 12, YDR5: 22, CTR0: 5, CTR1: 14, CTR2: 14, CTR3: 14,
    CTR4: 8, CTR5: 8, WAR1: 14, WAR2: 14, TRR1: 19, TRP1: 12, TRR2: 12,
    // yard gaps plan (the Sidings): the Siding rails and the Spoil rail
    YGR1: 11, YGR2: 23.1, YGR4: 16.5 };
  // dense park (junkyard-proto/v2-dense/FABLE-REVIEW.md 3.2, 3.3): the spine fills' line rails; YDR6 moves onto the
  // line through the Shell's door and is 10 m, WAR1 moves onto the main line and is 18 m, CTR3 is 10 m before CTK5
  Object.assign(plan, { WRR1: 14, WRR2: 13.5, BTR0: 14, YDR6: 10, YDR7: 18, CTR3: 10, CTR7: 12, CTR8: 19.4, FKR0: 14, WAR1: 17.9,
    TPR1: 14, TPR2: 16.2, LUR1: 16.2, LUR2: 14.6 });
  // the courts street lane: the gas main on the Crossroads bench, the court kerb and the Backstop's kinked rail
  Object.assign(plan, { CTR9: 12, CTR10: 18.4, CTR11: 10.4 });
  // stage N3 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3, 4.4): the gas main moved and 14 m, the kerb kinked onto
  // Buzzer Beater's flight, the yard's I-beam and Plumb bar, Blocktown's Hop bar
  Object.assign(plan, { CTR9: 14, CTR11: 15.2, YDR9: 14, YDR8: 10, BTR10: 15.2 });
  Object.assign(plan, { TRR3: 14 }); // pipe plan P5: the left deck line's flat rail
  // dense park: the alternatives carry their own length from their points (layout/field.js `len`)
  // (and so do the field rails the dense park's spine fills put on a line: `alt: false`, FABLE-REVIEW 3.2)
  for (const p of RAIL_PATHS) if (p.rail.alt || (p.rail.beat && p.rail.len)) plan[p.id] = p.rail.len;
  assert.deepEqual(RAIL_PATHS.map((p) => p.id).filter((id) => !(id in plan)), [], 'every rail has a plan length');
  // (the plan gives a stair rail's length across the ground, from its first point to its last: a rail down the
  // Proving Line's 22 degree stairs is 17 m long on the map and 17.9 m along the tube)
  const across = (p) => { let L = 0; for (let i = 3; i < p.pts.length; i += 3) L += Math.hypot(p.pts[i] - p.pts[i - 3], p.pts[i + 2] - p.pts[i - 1]); return L; };
  for (const p of RAIL_PATHS) {
    const len = p.rail.zone !== 'garden' && p.rail.ref === 'ground' ? across(p) : p.length;
    near(len, plan[p.id], plan[p.id] * 0.05, `${p.id} length`);
    for (let i = 1; i < p.cum.length; i++) near(p.cum[i] - p.cum[i - 1], 0.5, 0.06, `${p.id} spacing`);
  }
  near(RAIL_BY_ID.R1.pts[1], T.baseAt(-28, 19 + G) + 0.8, 1e-6, 'R1 start height');
  near(RAIL_BY_ID.R2.pts[1], T.boxTop('D2'), 1e-6, 'R2 at roof height');
  near(RAIL_BY_ID.R7.pts[1], T.boxTop('D5') + 0.75, 1e-6, 'R7 above the dock');
});

test('hoop, tows and solids', () => {
  near(HOOP_ZONE.y, T.baseAt(6, 135 + G) + 4.7, 1e-9, 'hoop height');
  // park v2: the Garden lap tows are shorter (gate at pz 192, top turn at pz 12, release at the deck's side)
  for (const t of TOW_LINES) if (t.id === 'T1' || t.id === 'T2') near(t.length, 227, 2, `${t.id} length`);
  // park v2 step 6: the Winch (V2-CHANGES: 19 m)
  near(TOW_LINES.find((t) => t.id === 'YDT1').length, 19, 0.5, 'YDT1 length');
  for (const id of ['D1', 'D2', 'D3', 'F1', 'D5']) assert.ok(SOLIDS.some((s) => s.id === id), id);
  for (const s of SOLIDS) assert.ok(s.top > s.bottom);
});
