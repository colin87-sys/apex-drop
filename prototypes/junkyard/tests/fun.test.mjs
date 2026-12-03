// The fun pass (docs-plan/V2-CHANGES.md, "Fun pass"): the cheap checks. The pump, the boost meter and its burst,
// the trick chain multiplier, the LINE link multiplier and the spray tags.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { PUMP } from '../src/config.js';

const DT = 1 / 120;

/** Ride from the summit pad for `secs` with steer(t); returns the rider. */
function rideFor(secs, steer = () => 0, extra = () => ({})) {
  const r = createRider();
  let t = 0, maxSpeed = 0;
  while (t < secs) { r.step(DT, { steer: steer(t), ...extra(t, r) }); t += DT; maxSpeed = Math.max(maxSpeed, r.speedNow); }
  r.maxSpeed = maxSpeed;
  return r;
}
const rhythm = (t) => (Math.floor(t / 0.4) % 2 ? 0.8 : -0.8);

test('pump: rhythmic strokes over the ridge rollers gain speed, none without steering, never above the cap', () => {
  const none = rideFor(12);
  assert.equal(none.stats.pumps, 0, 'no input, no pump');
  const on = rideFor(12, rhythm);
  const accel = PUMP.ACCEL;
  PUMP.ACCEL = 0;
  let off;
  try { off = rideFor(12, rhythm); } finally { PUMP.ACCEL = accel; }
  assert.ok(on.stats.pumps >= 3, `pumps ${on.stats.pumps}`);
  assert.ok(on.z > off.z + 2, `pumping carries further: ${on.z.toFixed(1)} against ${off.z.toFixed(1)}`);
  // the gain is small: at most PULSE * ACCEL a stroke
  assert.ok(on.z - off.z < on.stats.pumps * PUMP.ACCEL * PUMP.PULSE * 12, 'gain capped');
  // out of rhythm (strokes 1.5 s apart) never pumps
  const slow = rideFor(12, (t) => (Math.floor(t / 1.5) % 2 ? 0.8 : -0.8));
  assert.equal(slow.stats.pumps, 0, 'strokes out of time');
  // the cap: a rider already at MAX_SPEED gains nothing from a stroke
  const r = createRider();
  r.speed = PUMP.MAX_SPEED + 1; r.pump.pulse = PUMP.PULSE;
  const before = r.speed;
  r.step(DT, {});
  const r2 = createRider();
  r2.speed = PUMP.MAX_SPEED + 1;
  r2.step(DT, {});
  assert.ok(Math.abs((r.speed - before) - (r2.speed - before)) < 1e-9, 'no pump gain above the cap');
});
