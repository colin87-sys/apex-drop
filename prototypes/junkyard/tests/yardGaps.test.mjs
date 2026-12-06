// The Sidings (yard gaps plan, step 2): the layout exists and every line through it is ridden by the autopilot in the
// real sim, with the events, flights and clearances the plan measured. Method of the plan's prototype/ride.mjs: the
// autopilot on a named line at 120 steps a second, collecting events and each air.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { groundAt } from '../src/park/terrain.js';
import * as L from '../src/park/layout.js';
import { rideAll } from '../tools/ride-all.mjs';

const DT = 1 / 120;
const SHOWN = new Set(['gap', 'grind', 'roof']);
const BAD = new Set(['smack', 'knock', 'respawn']);

/** Ride `line` from the start; keep what happens from pz `z0` to `z1`. */
function ride(line, z0, z1, { railPops = false, perfect = false } = {}) {
  const r = createRider();
  const ap = createAutopilot({ line, railPops });
  const events = [], bad = [], airs = [], track = [];
  let seen = 0, air = null;
  for (let t = 0; t < 260 && r.z < z1; t += DT) {
    const inp = ap.input(r);
    if (perfect && r.mode === MODE.RIDE && r.z >= z0) { const zn = popZoneAt(r.x, r.z); if (zn && zn.perfect !== false && r.popZone) inp.pop = true; }
    const m0 = r.mode;
    r.step(DT, inp);
    if (r.z < z0) { seen = r.events.length; continue; }
    track.push({ x: r.x, z: r.z, y: r.y, mode: r.mode });
    if (m0 !== MODE.AIR && r.mode === MODE.AIR) air = { from: r.takeoffFrom || null, x0: r.x, z0: r.z, t0: t, pass: null };
    if (air && r.mode === MODE.AIR && air.pass === null && r.z >= 556.1) air.pass = r.y - groundAt(r.x, r.z);
    if (m0 === MODE.AIR && r.mode !== MODE.AIR && air) { airs.push({ ...air, landZ: r.z, landX: r.x, time: t - air.t0, on: r.mode }); air = null; }
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (SHOWN.has(e.type)) events.push(`${e.type} ${e.id || e.rail || e.solid}`);
      if (BAD.has(e.type)) bad.push(`${e.type} ${e.id || e.solid || ''} at ${r.z.toFixed(1)}`);
    }
  }
  return { events, bad, airs, track };
}
const inOrder = (list, want) => { let i = 0; for (const e of list) if (e === want[i]) i++; return i === want.length; };
const airFrom = (airs, id) => airs.find((a) => a.from === id);

const SIDINGS = ride(L.LINES.sidings, 470, 770);
const FRAMEGAP = ride(L.LINES.frameGap, 470, 770);
const CROSS_POPS = ride(L.LINES.yardCross, 500, 640, { railPops: true, perfect: true });
const CROSS_IDLE = ride(L.LINES.yardCross, 500, 640);

test('Y1 data: kickers, boxes, rails, mound, gaps and the three lines', () => {
  const ids = (list, p) => list.filter((f) => f.id.startsWith(p));
  assert.deepEqual(ids(L.KICKERS, 'YGK').map((f) => f.id), ['YGK1', 'YGK2', 'YGK3', 'YGK4', 'YGK5']);
  assert.equal(ids(L.BOXES, 'YG').length, 7);
  assert.deepEqual(ids(L.RAILS, 'YGR').map((f) => f.id), ['YGR1', 'YGR2', 'YGR4']);
  assert.equal(ids(L.MOUNDS, 'YGM').length, 1);
  const gaps = ['SIDING_GAP', 'SIDING_TRANSFER', 'FRAME_IN', 'FRAME_OUT', 'FRAME_GAP', 'CANTEEN_ROOF'].map((id) => L.GAPS.find((g) => g.id === id));
  assert.equal(gaps.length, 6);
  for (const f of [...ids(L.KICKERS, 'YGK'), ...ids(L.BOXES, 'YG'), ...ids(L.RAILS, 'YGR'), ...ids(L.MOUNDS, 'YGM'), ...gaps]) {
    assert.ok(f, 'exists');
    assert.equal(f.zone, 'craneyard', f.id);
  }
  assert.equal(L.BOXES.find((b) => b.id === 'YGB1').roofRide, true);
  assert.deepEqual(Object.keys(L.LINES).slice(-3), ['sidings', 'frameGap', 'yardCross']);
});

test('Y2 sidings ride: tower roof, over the Siding, in and out of the Frame, the Canteen roof, the Spoil rail', () => {
  assert.deepEqual(SIDINGS.bad, []);
  assert.ok(inOrder(SIDINGS.events, ['roof YDA1', 'gap SIDING_GAP', 'gap FRAME_IN', 'gap FRAME_OUT', 'roof YGB1', 'gap CANTEEN_ROOF', 'grind YGR4']), SIDINGS.events.join(' | '));
});

test('Y3 frameGap ride: over the Siding, end to end, the Canteen roof, the Spoil rail', () => {
  assert.deepEqual(FRAMEGAP.bad, []);
  assert.ok(inOrder(FRAMEGAP.events, ['gap SIDING_GAP', 'gap FRAME_GAP', 'gap CANTEEN_ROOF', 'grind YGR4']), FRAMEGAP.events.join(' | '));
  assert.ok(!FRAMEGAP.events.includes('gap FRAME_IN'), 'the window hop is the other line');
});

test('Y4 yardCross ride: the Siding rails, with and without rail pops and perfect pops', () => {
  assert.deepEqual(CROSS_POPS.bad, []);
  assert.ok(inOrder(CROSS_POPS.events, ['grind YGR1', 'grind YGR2', 'gap SIDING_TRANSFER', 'gap FRAME_IN', 'gap FRAME_OUT']), CROSS_POPS.events.join(' | '));
  assert.deepEqual(CROSS_IDLE.bad, []);
  assert.ok(CROSS_IDLE.events.includes('grind YGR1') && CROSS_IDLE.events.includes('grind YGR2'), CROSS_IDLE.events.join(' | '));
  assert.ok(!CROSS_IDLE.events.includes('gap SIDING_TRANSFER'), 'no transfer without the pop');
});

test('Y5 flight numbers: where each kicker lands', () => {
  const A = [...SIDINGS.airs, ...FRAMEGAP.airs];
  const band = (id, lo, hi, airs = A) => {
    const a = airFrom(airs, id);
    assert.ok(a, `${id} has an air`);
    assert.ok(a.landZ >= lo && a.landZ <= hi, `${id} lands pz ${a.landZ.toFixed(1)}, wanted ${lo} to ${hi}`);
    return a;
  };
  const k1 = band('YGK1', 562, 567);
  assert.ok(k1.time >= 0.9 && k1.time <= 1.1, `YGK1 air ${k1.time.toFixed(2)} s`);
  band('YGK2', 595, 600, SIDINGS.airs);
  band('YGK3', 615.5, 620, SIDINGS.airs);
  const k4 = band('YGK4', 598.5, 602, FRAMEGAP.airs);
  assert.ok(k4.landZ - 596.6 >= 1.9, `YGK4 lands ${(k4.landZ - 596.6).toFixed(1)} m past the far sill`);
  band('YGK5', 653, 659, SIDINGS.airs);
  // the drop off the Canteen's far end (the air that starts on the roof, 676 to 678)
  const drop = SIDINGS.airs.find((a) => !a.from && a.z0 > 675 && a.z0 < 680);
  assert.ok(drop && drop.landZ >= 686 && drop.landZ <= 692, `roof drop ${drop && drop.landZ}`);
});

test('Y6 over the rail: YGK1 clears YGR2 by at least 1 m (1.5 m over the ground)', () => {
  const a = airFrom(SIDINGS.airs, 'YGK1');
  assert.ok(a && a.pass !== null, 'passes pz 556.1 in the air');
  assert.ok(a.pass >= 1.5, `${a.pass.toFixed(2)} m over the ground at pz 556.1 (rail top 0.5)`);
});

test('Y7 the crossing: the YGK1 flight and the yardCross ground track cross in plan, 1 m apart in height', () => {
  const fl = SIDINGS.track.filter((p) => p.mode === MODE.AIR && p.z > 552);
  const gt = CROSS_IDLE.track.filter((p) => p.z > 540 && p.z < 575);
  assert.ok(fl.length > 10 && gt.length > 10, 'tracks recorded');
  let hit = null;
  for (let i = 1; i < fl.length && !hit; i++) for (let j = 1; j < gt.length && !hit; j++) {
    const p = fl[i - 1], q = fl[i], s = gt[j - 1], u = gt[j];
    const d1x = q.x - p.x, d1z = q.z - p.z, d2x = u.x - s.x, d2z = u.z - s.z;
    const den = d1x * d2z - d1z * d2x;
    if (Math.abs(den) < 1e-12) continue;
    const a = ((s.x - p.x) * d2z - (s.z - p.z) * d2x) / den, b = ((s.x - p.x) * d1z - (s.z - p.z) * d1x) / den;
    if (a >= 0 && a <= 1 && b >= 0 && b <= 1) hit = { z: p.z + a * d1z, dy: (p.y + a * (q.y - p.y)) - (s.y + b * (u.y - s.y)) };
  }
  assert.ok(hit, 'the two tracks cross');
  assert.ok(hit.z >= 554 && hit.z <= 558, `crossing at pz ${hit.z.toFixed(1)}`);
  assert.ok(hit.dy >= 1.0, `the flight is ${hit.dy.toFixed(2)} m above the rail rider`);
});

test('Y8 not a rail trap: the sidings line never grinds the Siding rails', () => {
  assert.ok(!SIDINGS.events.includes('grind YGR1') && !SIDINGS.events.includes('grind YGR2'), SIDINGS.events.join(' | '));
});

test('Y9 slow and fast: the five kickers are ridden clean at 0.75x and 1.25x speed', async () => {
  const rows = await rideAll({ only: ['YGK1', 'YGK2', 'YGK3', 'YGK4', 'YGK5'] });
  const cases = rows.filter((r) => r.off === 0 && r.pop === 'none' && (r.speed === 'slow' || r.speed === 'fast'));
  assert.equal(cases.length, 10);
  for (const r of cases) {
    assert.ok(r.reached, `${r.id} ${r.speed} reached`);
    assert.deepEqual(r.problems.map((p) => `${p.cause}: ${p.what}`), [], `${r.id} ${r.speed}`);
  }
});
