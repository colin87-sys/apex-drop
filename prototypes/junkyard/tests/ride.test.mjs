// Step 4: RIDE and AIR, landings, the autopilot, and a long soak run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { predictAir } from '../src/sim/predict.js';
import { groundAt } from '../src/park/terrain.js';
import { RIDE } from '../src/config.js';
import { G, LAP, gardenRider } from './garden.mjs';

// Park v2: today's park is the Scrap Garden (pz + G); its lines end in a tow gate as today's did via the berm.

const DT = 1 / 120;

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('autopilot rides the centre line start to berm in under 25 s and lands K1, K3, K4 and K6', () => {
  const r = gardenRider();
  const ap = createAutopilot({ line: 'gardenCentre' });
  let t = 0;
  while (r.z < 195 + G && t < 40) { r.step(DT, ap.input(r)); t += DT; }
  assert.ok(r.z >= 195 + G, `reached pz ${r.z.toFixed(1)}`);
  assert.ok(t < 25, `took ${t.toFixed(2)} s`);
  const landed = new Set();
  let open = null;
  for (const e of r.events) {
    if (e.type === 'takeoff') open = e.from;
    if (e.type === 'land' && open) { assert.ok(e.airTime > 0.3, `${open} air ${e.airTime}`); landed.add(open); open = null; }
  }
  for (const k of ['K1', 'K3', 'K4', 'K6']) assert.ok(landed.has(k), `landed ${k}: ${[...landed]}`);
  assert.equal(r.stats.respawns, 0);
  // no pop: K1 puts you on the D1 roof and you ride off it
  assert.ok(r.events.some((e) => e.type === 'land' && e.from === 'K1' && e.surface === 'D1'), 'K1 lands on D1');
});

test('the air predictor finds the landing the rider then makes', () => {
  const r = gardenRider();
  const ap = createAutopilot({ line: 'gardenCentre' });
  let pred = null, t = 0;
  while (t < 20) {
    r.step(DT, ap.input(r)); t += DT;
    if (r.mode === MODE.AIR && !pred) pred = { ...predictAir(r), at: t };
    if (pred && r.mode === MODE.RIDE) {
      const land = r.events.filter((e) => e.type === 'land').pop();
      assert.ok(Math.abs(t - pred.at - pred.time) < 0.05, `time ${pred.time} vs ${t - pred.at}`);
      assert.ok(Math.hypot(land.x - pred.x, land.z - pred.z) < 0.6, 'landing point');
      return;
    }
  }
  assert.fail('no landing');
});

test('ten simulated minutes: no invalid position, no stuck respawn, never under 6 m/s', () => {
  const rnd = mulberry32(42);
  const r = gardenRider();
  const lines = [LAP.centre, LAP.left, LAP.right];
  let lap = 0, ap = createAutopilot({ line: lines[0] });
  let noise = 0, noiseLeft = 0, t = 0, laps = 0;
  const modes = new Set();
  while (t < 600) {
    if (r.stats.laps !== laps) { laps = r.stats.laps; lap++; ap = createAutopilot({ line: lines[lap % 3] }); }
    // random steering bursts on top of the autopilot, as a careless player would
    if (noiseLeft <= 0) { noise = rnd() < 0.5 ? 0 : (rnd() * 2 - 1) * 1.4; noiseLeft = 0.3 + rnd() * 2; }
    noiseLeft -= DT;
    const inp = ap.input(r);
    r.step(DT, { steer: Math.max(-1, Math.min(1, inp.steer + noise)), pop: rnd() < 0.002 });
    modes.add(r.mode);
    // (stage C3: a knockback slides back under the floor for at most 0.45 s; it is exempt)
    if (!(r.mode === MODE.GRIND && r.grind.kind === 'tow') && !(r.knockT > 0) && !r.airKnock) assert.ok(r.speedNow >= RIDE.SPEED_MIN - 1e-6, `speed ${r.speedNow} at ${t.toFixed(2)}`);
    assert.ok(r.y >= groundAt(r.x, r.z) - 0.05, `under the snow at ${t.toFixed(2)}`);
    t += DT;
  }
  assert.equal(r.stats.invalid, 0, 'invalid positions');
  assert.equal(r.stats.respawns, 0, 'stuck respawns');
  assert.ok(r.stats.laps >= 12, `laps ${r.stats.laps}`);
  assert.deepEqual([...modes].sort(), ['AIR', 'GRIND', 'RIDE']);
});

test('the park cannot be left: hard left then hard right', () => {
  // park v2: from today's start (the Garden deck) and from the summit
  for (const [steer, r] of [[-1, gardenRider()], [1, gardenRider()], [-1, createRider()], [1, createRider()]]) {
    for (let t = 0; t < 120; t += DT) r.step(DT, { steer });
    assert.equal(r.stats.invalid, 0);
    assert.equal(r.stats.respawns, 0);
  }
});
