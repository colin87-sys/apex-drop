// Step 2 checks: terrain heights at listed points, no overlapping features, L4 kept clear, rail paths.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/park/terrain.js';
import * as L from '../src/park/layout.js';
import { FOOTPRINTS, footprintsOverlap } from '../src/park/footprints.js';
import { RAIL_PATHS, RAIL_BY_ID } from '../src/park/rails.js';
import { HOOP_ZONE, TOW_LINES, BONK_TARGETS } from '../src/park/zones.js';
import { SOLIDS } from '../src/park/solids.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a.toFixed(4)}, want ${b.toFixed(4)} (tol ${tol})`);
const base = (px, pz) => T.baseAt(px, pz);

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
  ['spawn (0, -8) on the start pad', () => T.groundAt(0, -8), () => 0, 1e-9],
  ['valley +2.6 at px 40', () => base(40, 100) - base(0, 100), () => 0.0016 * 1600, 1e-9],
  ['edge at px 63', () => base(63, 100) - base(0, 100), () => 0.0016 * 63 * 63 + 0.08 * 9, 1e-9],
  ['berm +4.0 at pz 212', () => base(0, 212) - base(0, 195), () => 0.014 * 17 * 17, 1e-9],
  ['K1 lip (0, 27)', () => T.groundAt(0, 27), () => base(0, 27) + 1.6, 1e-6],
  ['D1 roof (0, 37)', () => T.groundAt(0, 37), () => base(0, 37 - 1.22) + 2.59, 1e-6],
  ['L1 peak (0, 41.5)', () => T.groundAt(0, 41.5), () => base(0, 41.5) + 1.8, 1e-6],
  ['D3 bus roof (0, 102)', () => T.groundAt(0, 102), () => base(0, 102 - 1.25) + 3.0, 1e-6],
  ['K6 lip (6, 130.5)', () => T.groundAt(6, 130.5), () => base(6, 130.5) + 2.6, 1e-6],
  ['K1 run-up starts at snow level (0, 21)', () => T.shapesAt(0, 21), () => 0, 1e-9],
  ['L4 peak (6, 149)', () => T.groundAt(6, 149), () => base(6, 149) + 1.6, 1e-6],
  ['D5 dock top (-30, 160)', () => T.groundAt(-30, 160), () => base(-30, 153) + 1.0, 1e-6],
  ['F1 funbox top (-12, 126)', () => T.groundAt(-12, 126), () => base(-12, 123) + 0.9, 1e-6],
  ['W1 meets the D2 roof (-28, 44.9)', () => T.snowAt(-28, 44.9), () => T.boxTop('D2'), 1e-6],
  ['W5 meets the D5 top (-30, 153)', () => T.snowAt(-30, 153), () => T.boxTop('D5'), 1e-6],
  ['spine peak (0, 178)', () => T.groundAt(0, 178), () => base(0, 178) + 1.7, 1e-6],
  ['Q1 lip (47, 100)', () => T.groundAt(47, 100), () => base(47, 100) + 3.0, 1e-6],
  ['stairs halfway (-30, 169.5)', () => T.groundAt(-30, 169.5), () => (T.boxTop('D5') + base(-30, 172)) / 2, 1e-6],
];

test('terrain height at the listed points', () => {
  assert.ok(POINTS.length >= 20);
  for (const [name, got, want, tol] of POINTS) near(got(), want(), tol, name);
});

test('the dock downhill face is about 1.75 m high', () => {
  near(T.boxTop('D5') - base(-30, 167), 1.75, 0.1, 'dock face');
});

test('base slope is monotone and matches the stated segment slopes between corners', () => {
  let prev = Infinity;
  for (let pz = -14; pz <= 195; pz += 0.25) {
    const y = T.slopeY(pz);
    assert.ok(y <= prev + 1e-9, `rises at pz ${pz}`);
    prev = y;
  }
  const deg = (pz) => Math.atan((T.slopeY(pz - 0.25) - T.slopeY(pz + 0.25)) / 0.5) * 180 / Math.PI;
  near(deg(6), 20.1, 0.5, 'drop-in');
  near(deg(40), 5.0, 0.2, 'terrace A');
  near(deg(76), 15.8, 0.3, 'first rollover');
  near(deg(110), 5.0, 0.2, 'terrace B');
  near(deg(141), 15.8, 0.3, 'second rollover');
  near(deg(170), 3.0, 0.2, 'terrace C');
});

test('snow noise stays within its amplitude and is zero on features', () => {
  for (let pz = -14; pz <= 213; pz += 3.7) for (let px = -60; px <= 60; px += 4.3) {
    const n = T.noiseAt(px, pz);
    assert.ok(Number.isFinite(T.groundAt(px, pz)));
    assert.ok(Math.abs(n) <= 0.26 + 1e-9, `noise ${n} at ${px},${pz}`);
    if (T.featureDistance(px, pz) <= 0) assert.equal(n, 0, `noise on a feature at ${px},${pz}`);
  }
});

test('no two features overlap (features designed to touch share a group)', () => {
  const bad = [];
  for (let i = 0; i < FOOTPRINTS.length; i++) for (let j = i + 1; j < FOOTPRINTS.length; j++) {
    const a = FOOTPRINTS[i], b = FOOTPRINTS[j];
    if (a.group === b.group) continue;
    if (footprintsOverlap(a, b)) bad.push(`${a.id} x ${b.id}`);
  }
  assert.deepEqual(bad, []);
});

test('every feature in the plan tables is in the layout', () => {
  const ids = new Set(FOOTPRINTS.map((f) => f.id));
  ids.add(L.HOOP.id);
  for (const t of L.TOWS) ids.add(t.id);
  const want = ['S0', 'K1', 'D1', 'B1', 'B2', 'L1', 'R1', 'W1', 'D2', 'R2', 'L3', 'K0', 'P1', 'P2', 'K2', 'K3',
    'K4', 'D3', 'L2', 'W2', 'R3a', 'R3b', 'B3', 'K5', 'F1', 'R5', 'R4a', 'R4b', 'Q1', 'B4', 'K6', 'H1', 'L4',
    'W5', 'D5', 'S1', 'R7', 'R8', 'R9', 'B5', 'SP', 'R6', 'P3', 'P4', 'Q2', 'B6', 'T1', 'T2'];
  for (const id of want) assert.ok(ids.has(id), `missing ${id}`);
  assert.equal(L.RESPAWNS.length, 9);
  assert.ok(L.TREES.length >= 65 && L.TREES.length <= 75, `trees ${L.TREES.length}`);
  for (const t of L.TALL_TREES) assert.ok(t.px < -66, `tall tree inside the park at ${t.px},${t.pz}`);
  for (const t of L.TREES) assert.ok(Math.abs(t.px) > 66 || t.pz < -20 || t.pz > 213, `tree inside the park at ${t.px},${t.pz}`);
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
  const plan = { R1: 14, R2: 11, R3a: 9, R3b: 9, R5: 5, R4a: 12.7, R4b: 13.5, R7: 6.3, R8: 6.8, R9: 6.8, R6: 9.6, P1: 14, P2: 14.6, P3: 13.9, P4: 13.4 };
  for (const p of RAIL_PATHS) {
    near(p.length, plan[p.id], plan[p.id] * 0.05, `${p.id} length`);
    for (let i = 1; i < p.cum.length; i++) near(p.cum[i] - p.cum[i - 1], 0.5, 0.06, `${p.id} spacing`);
  }
  near(RAIL_BY_ID.R1.pts[1], T.baseAt(-28, 19) + 0.8, 1e-6, 'R1 start height');
  near(RAIL_BY_ID.R2.pts[1], T.boxTop('D2'), 1e-6, 'R2 at roof height');
  near(RAIL_BY_ID.R7.pts[1], T.boxTop('D5') + 0.75, 1e-6, 'R7 above the dock');
});

test('hoop, tows and solids', () => {
  near(HOOP_ZONE.y, T.baseAt(6, 135) + 4.7, 1e-9, 'hoop height');
  for (const t of TOW_LINES) near(t.length, 233, 2, `${t.id} length`);
  assert.equal(SOLIDS.length, 5);
  for (const s of SOLIDS) assert.ok(s.top > s.bottom);
});
