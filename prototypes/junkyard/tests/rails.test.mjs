// Step 6: rails, gaps, tows and the rest of the park.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { RAIL_Q_BY_ID, railAt, nearestOnRail } from '../src/sim/railQuery.js';
import { predictAir } from '../src/sim/predict.js';
import { G, LAP, gardenRider } from './garden.mjs';
import { GARDEN } from '../src/park/layout.js';

// Park v2: today's park is the Scrap Garden (pz + G); its lines end in a tow gate as today's did via the berm.

const DT = 1 / 120;
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function rideLine(line, railPops) {
  const r = gardenRider();
  const ap = createAutopilot({ line: LAP[line], railPops });
  let t = 0;
  while (t < 60 && r.stats.laps < 1) { r.step(DT, ap.input(r)); t += DT; }
  return { r, t, grinds: r.events.filter((e) => e.type === 'grind').map((e) => e.rail), gaps: r.events.filter((e) => e.type === 'gap').map((e) => e.id) };
}

test('the autopilot completes the left line: rails, the car-to-car gap and the tow back up', () => {
  const { r, grinds, gaps } = rideLine('left', true);
  assert.equal(r.stats.laps, 1, 'took the tow to the top');
  assert.equal(r.stats.respawns, 0);
  for (const id of ['R1', 'R3a', 'R3b', 'R7']) assert.ok(grinds.includes(id), `ground ${id}: ${grinds}`);
  assert.ok(gaps.includes('CAR_TO_CAR'), `gaps ${gaps}`);
});

test('the autopilot completes the right line: both pipe gaps, the boom gap and the tow back up', () => {
  const { r, grinds, gaps } = rideLine('right', true);
  assert.equal(r.stats.laps, 1, 'took the tow to the top');
  assert.equal(r.stats.respawns, 0);
  for (const id of ['P1', 'P2', 'R4a', 'R4b', 'P3', 'P4']) assert.ok(grinds.includes(id), `ground ${id}: ${grinds}`);
  for (const g of ['PIPE_TO_PIPE', 'BOOM_TO_BOOM']) assert.ok(gaps.includes(g), `gaps ${gaps}`);
});

// Park v2 removed the berm and its guide to the tows (zone 6, BERM_GUIDE_Z): an idle rider now rides on out of
// the Garden toward the finale. Doing nothing is still a good ride through the whole Garden.
test('doing nothing is a good ride: through the Garden and out over The Edge', () => {
  const r = gardenRider();
  let t = 0;
  while (t < 90 && r.z < GARDEN.pz1 + 10) { r.step(DT, {}); t += DT; }
  assert.ok(r.z >= GARDEN.pz1 + 10, `stopped at ${r.x.toFixed(1)}, ${r.z.toFixed(1)}`);
  assert.ok(t < 40, `took ${t.toFixed(1)} s`);
  assert.equal(r.stats.respawns, 0);
  assert.ok(!r.events.some((e) => e.wipe), 'no wipe');
  assert.ok(r.stats.takeoffs >= 3, `takeoffs ${r.stats.takeoffs}`);
});

// Put the rider on the snow lined up with a rail, a few metres before it, with some spread, and let the auto
// hop-on take it. Returns the rider in GRIND on that rail.
function onto(id, rnd) {
  const q = RAIL_Q_BY_ID[id];
  const a = railAt(q, 0);
  const th = Math.hypot(a.tx, a.tz), ux = a.tx / th, uz = a.tz / th;
  const back = 6 + rnd() * 3, side = (rnd() * 2 - 1) * 0.6;
  const heading = Math.atan2(ux, uz) + (rnd() * 2 - 1) * 0.1;
  const r = createRider({ spawn: { x: a.x - ux * back + uz * side, z: a.z - uz * back - ux * side, heading } });
  r.speed = 9 + rnd() * 6;
  for (let t = 0; t < 3; t += DT) {
    r.step(DT, {});
    if (r.mode === MODE.GRIND && r.grind.q.id === id) return r;
  }
  assert.fail(`never got onto ${id}: ${r.mode} at ${r.x.toFixed(2)}, ${r.z.toFixed(2)}`);
}

for (const [from, gap] of [['P1', 'PIPE_TO_PIPE'], ['R3a', 'CAR_TO_CAR'], ['R4a', 'BOOM_TO_BOOM']]) {
  const to = RAIL_Q_BY_ID[from].gapTo;

  test(`${gap}: 20 of 20 with a pop in the gold zone`, () => {
    const rnd = mulberry32(from.charCodeAt(0) * 31 + from.length);
    let ok = 0;
    const misses = [];
    for (let i = 0; i < 20; i++) {
      const r = onto(from, rnd);
      // tap at a random moment inside the zone
      let wait = -1, popped = false;
      for (let t = 0; t < 5 && !popped; t += DT) {
        let pop = false;
        if (r.mode === MODE.GRIND && r.railZone) {
          if (wait < 0) wait = rnd() * 0.25;
          wait -= DT;
          if (wait <= 0) pop = popped = true;
        }
        r.step(DT, { pop });
      }
      assert.ok(popped, 'reached the gold zone');
      const perfect = r.events.some((e) => e.type === 'pop' && e.perfect && e.rail === from);
      for (let t = 0; t < 3 && r.mode !== MODE.RIDE && !(r.mode === MODE.GRIND && r.grind.q.id === to); t += DT) r.step(DT, {});
      const hit = r.events.some((e) => e.type === 'gap' && e.id === gap);
      if (perfect && hit) ok++; else misses.push(`${i}: perfect ${perfect}, ${r.mode} ${r.grind ? r.grind.q.id : ''} at ${r.x.toFixed(2)}, ${r.z.toFixed(2)}`);
    }
    assert.equal(ok, 20, misses.join('; '));
  });

  test(`${gap}: with no pop the rider hops off the end and lands on the snow, clear of ${to}`, () => {
    const rnd = mulberry32(from.charCodeAt(1) * 17 + 5);
    const qt = RAIL_Q_BY_ID[to];
    for (let i = 0; i < 20; i++) {
      const r = onto(from, rnd);
      let minClear = Infinity;
      for (let t = 0; t < 5 && !r.events.some((e) => e.type === 'land' && e.from === from); t += DT) {
        r.step(DT, {});
        if (r.mode === MODE.AIR) {
          const n = nearestOnRail(qt, r.x, r.z);
          if (r.y < n.y + 0.3 && r.y > n.y - 1.5) minClear = Math.min(minClear, n.d - qt.lockSide);
        }
      }
      const land = r.events.find((e) => e.type === 'land' && e.from === from);
      assert.ok(land, `trial ${i}: landed`);
      assert.equal(land.surface, 'snow', `trial ${i}: landed on ${land.surface}`);
      assert.ok(!r.events.some((e) => e.type === 'grind' && e.rail === to), `trial ${i}: no grind on ${to}`);
      assert.ok(minClear > 0, `trial ${i}: passed through ${to} (${minClear.toFixed(2)} m)`);
    }
  });
}

test('rails are in the air predictor: a pop toward the next rail predicts landing on it', () => {
  const r = onto('R3a', mulberry32(9));
  while (!(r.mode === MODE.GRIND && r.railZone)) r.step(DT, {});
  r.step(DT, { pop: true });
  assert.equal(r.mode, MODE.AIR);
  const p = predictAir(r, { rails: r.air });
  assert.equal(p.surface, 'R3b');
});

test('the quarter pipes launch the rider up and bring them back down to ride out', () => {
  const r = gardenRider({ x: 36, z: 96, heading: Math.PI / 2 - 0.35 });
  r.speed = 13;
  let up = false, t = 0;
  while (t < 6) {
    r.step(DT, { steer: 0 });
    t += DT;
    if (r.events.some((e) => e.type === 'takeoff' && e.from === 'Q1')) up = true;
    if (up && r.mode === MODE.RIDE && Math.sin(r.heading) < -0.2) break;
  }
  assert.ok(up, 'launched off Q1');
  assert.equal(r.mode, MODE.RIDE);
  assert.ok(Math.sin(r.heading) < 0, 'riding back toward the centre');
  assert.equal(r.stats.respawns, 0);
});
