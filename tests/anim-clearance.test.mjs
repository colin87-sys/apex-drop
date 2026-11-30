// ?anim=2 clearance (render side): ramp floor under a rider and the sideways push out of obstacles and rails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { floorAt, pushOutU } from '../src/render/anim/clearance.js';

const course = {
  features: [
    { type: 'kicker', s: 100, u: 0, length: 17, width: 6, lipHeight: 4 },
    { type: 'rail', s: 200, sEnd: 236, length: 36, u: 2, kinkU: 0, height: 1.55 },
  ],
  miniKickers: [{ s: 300, u: -3, length: 9, width: 5, lipHeight: 1.9 }],
  obstacles: [{ s: 400, u: 1, radius: 1.65, height: 2.3 }, { s: 450, u: 0, radius: 1.65, height: 2.3, smashed: true }],
};

test('ramp floor follows the sim profile (t^2 * lip) and its slope, zero off the ramp', () => {
  const f = floorAt(course, 100 + 17 * 0.5, 0.5);
  assert.ok(Math.abs(f.h - 0.25 * 4) < 1e-9);
  assert.ok(Math.abs(f.slope - (2 * 0.5 * 4) / 17) < 1e-9, 'nose-up slope toward the lip');
  assert.equal(floorAt(course, 100 + 17 * 0.5, 5).h, 0, 'beside the ramp');
  assert.equal(floorAt(course, 120, 0).h, 0, 'past the lip (the gap)');
  assert.ok(floorAt(course, 308, -3).h > 1.4, 'bonus rollers count too');
});

test('a crash slides past rocks and rails, not through them', () => {
  // dead centre into a rock: pushed out to its edge plus half a body
  const du = pushOutU(course, 400, 1, 0);
  assert.ok(Math.abs(Math.abs(du) - (1.65 + 0.55)) < 1e-6, `du ${du}`);
  // the side of the rock it was already on
  assert.ok(pushOutU(course, 400, 1.5, 0) > 0);
  // smashed crates and riders far away are left alone; a high body clears it
  assert.equal(pushOutU(course, 450, 0, 0), 0);
  assert.equal(pushOutU(course, 420, 1, 0), 0);
  assert.equal(pushOutU(course, 400, 1, 3), 0);
  // under a rail
  assert.ok(Math.abs(pushOutU(course, 210, 2.1, 0)) > 0.6);
});
