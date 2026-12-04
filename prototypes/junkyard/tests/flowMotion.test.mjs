// Feel plan 3.3 (F3): the idle arcs, drawn only. Metric M10: on open snow at 60 km/h with no finger, the drawn
// rider sways 0.6 to 0.9 m, leans 12 to 20 deg at the peak and makes one S in 2.8 to 3.6 s; the envelope is shut
// while the finger steers, in the air, on a kicker's run and just after a landing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlowMotion, FLOW_MOTION } from '../src/render/flowMotion.js';

// far outside the park: open snow, no shapes, features or colliders
const rider = (o = {}) => ({ mode: 'RIDE', x: 5000, z: 5000, heading: 0.3, speed: 60 / 3.6, speedNow: 60 / 3.6, steer: 0, kickerRun: false, setZone: false, railZone: false, wallZone: false, pressT: 0, ...o });
const DT = 1 / 60;

function ride(r, T, fm = createFlowMotion()) {
  let maxOff = 0, maxLean = 0; const ups = []; let prev = 0;
  for (let t = 0; t < T; t += DT) {
    r.x += Math.sin(r.heading) * r.speed * DT; r.z += Math.cos(r.heading) * r.speed * DT;
    const o = fm.update(DT, r);
    if (t > 3) { maxOff = Math.max(maxOff, Math.abs(o.offset)); maxLean = Math.max(maxLean, Math.abs(o.lean)); if (prev < 0 && o.offset >= 0) ups.push(t); }
    prev = o.offset;
  }
  return { fm, maxOff, maxLean: (maxLean * 180) / Math.PI, period: ups.length > 1 ? (ups.at(-1) - ups[0]) / (ups.length - 1) : null };
}

test('M10: idle arcs at 60 km/h on open snow', () => {
  const m = ride(rider(), 20);
  assert.ok(m.maxOff >= 0.6 && m.maxOff <= 0.9, `sway ${m.maxOff.toFixed(2)} m`);
  assert.ok(m.maxLean >= 12 && m.maxLean <= 20, `lean ${m.maxLean.toFixed(1)} deg`);
  assert.ok(m.period >= 2.8 && m.period <= 3.6, `period ${m.period?.toFixed(2)} s`);
});

test('the arcs lean into their own curve, and the yaw is the path\'s tangent', () => {
  const fm = createFlowMotion(), r = rider();
  let checked = 0, prevOff = null;
  for (let t = 0; t < 10; t += DT) {
    const o = fm.update(DT, r);
    if (o.e > 0.9 && Math.abs(o.offset) > 0.3) { assert.ok(Math.sign(o.lean) === -Math.sign(o.offset), 'leans toward the middle'); checked++; }
    if (prevOff !== null && o.e > 0.99) { const slope = (o.offset - prevOff) / (r.speed * DT); assert.ok(Math.abs(Math.atan(slope) - o.yaw) < 0.01, 'yaw is the tangent'); }
    prevOff = o.offset;
  }
  assert.ok(checked > 100);
});

test('the envelope shuts: steering, air, a kicker run, a landing', () => {
  for (const [what, o] of [['steering', { steer: 0.2 }], ['air', { mode: 'AIR' }], ['kicker run', { kickerRun: true }], ['rail zone', { railZone: true }], ['slow', { speed: 4, speedNow: 4 }]]) {
    const m = ride(rider(o), 6);
    assert.equal(m.fm.out.e, 0, what);
  }
  // after a landing it waits AFTER_LAND before opening
  const fm = createFlowMotion(), r = rider({ mode: 'AIR' });
  fm.update(DT, r);
  r.mode = 'RIDE';
  let t = 0;
  while (fm.update(DT, r).e === 0 && t < 5) t += DT;
  assert.ok(t >= FLOW_MOTION.AFTER_LAND - 1e-6, `opened ${t.toFixed(2)} s after the landing`);
  // and it eases out when the finger goes down (half-life OUT_HALF)
  const fm2 = ride(rider(), 6).fm, r2 = rider({ steer: 0.3 });
  for (let i = 0; i < Math.round(FLOW_MOTION.OUT_HALF / DT); i++) fm2.update(DT, r2);
  assert.ok(fm2.out.e > 0.4 && fm2.out.e < 0.6, `half gone after OUT_HALF: ${fm2.out.e.toFixed(2)}`);
});
