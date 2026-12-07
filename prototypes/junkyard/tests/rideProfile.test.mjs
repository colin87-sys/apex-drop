// The ride profile ?ride=feel1 (riding-feel plan, first slice): off by default, undone cleanly, the assist hold-off arms
// on a player's ground steer only, and the ground feel follows the snow's sign.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RIDE, CAMERA, GROUNDFEEL, setRideProfile } from '../src/config.js';
import { createRider } from '../src/sim/rider.js';
import { groundAt } from '../src/park/terrain.js';
import { createGroundFeel } from '../src/render/groundFeel.js';

const DT = 1 / 120;
const tap = (opts) => {
  const r = createRider({ spawn: { x: 0, z: 505, y: groundAt(0, 505), heading: 0 } }); r.speed = 20;
  for (let i = 0; i < 960; i++) { r.step(DT, { steer: i < 30 ? 1 : 0, ...opts }); r.speed = 20; }
  return r;
};

test('default: no hold-off, nothing on', () => {
  assert.equal(RIDE.PROFILE, 'default');
  assert.equal(RIDE.ASSIST_HOLD_OFF, 0);
  assert.equal(GROUNDFEEL.FOLLOW.ON, false);
  assert.equal(CAMERA.FLOW.YAW_INTO, 0);
  assert.equal(tap({ player: true }).assistIdle, Infinity, 'a zero hold-off never arms');
});

test('feel1: sets and undoes', () => {
  const undo = setRideProfile('feel1');
  assert.equal(RIDE.PROFILE, 'feel1');
  assert.equal(RIDE.GUIDE_RATE, 0.2); assert.equal(RIDE.MAGNET_RATE, 0.45); assert.equal(RIDE.MAGNET_RATE_PIPE, 0.7);
  assert.equal(CAMERA.FLOW.YAW_HL, 0.18); assert.equal(CAMERA.PORTRAIT.FOV_SPEED_TO, 30);
  assert.equal(GROUNDFEEL.FOLLOW.ON, true);
  undo();
  assert.equal(RIDE.PROFILE, 'default'); assert.equal(RIDE.GUIDE_RATE, 0.35); assert.equal(CAMERA.FLOW.YAW_HL, 0.07);
  assert.equal(GROUNDFEEL.ABSORB.ON, false);
});

test('feel1: a player nudge holds, the autopilot\'s does not arm the hold-off', () => {
  const undo = setRideProfile('feel1');
  try {
    const bot = tap({}), player = tap({ player: true });
    assert.ok(player.assistIdle < Infinity, 'armed by the player');
    assert.equal(bot.assistIdle, Infinity, 'not armed without input.player');
    assert.ok(Math.abs(player.x) > 3, `the nudge persists (x ${player.x.toFixed(1)})`);
  } finally { undo(); }
});

test('ground feel: nose follows the slope, the board banks to the side-slope', () => {
  const undo = setRideProfile('feel1');
  try {
    const run = (x, z) => { const g = createGroundFeel(); let o; for (let i = 0; i < 120; i++) o = g.update(1 / 60, { x, z, yaw: 0 }, { mode: 'RIDE', time: i / 60, vy: -3, x, z }, {}); return o; };
    assert.ok(run(-45, 710).pitch < -0.05, 'downhill: nose down');
    assert.ok(run(-45, 710).roll > 0.1, 'right side lower: roll toward the right');
    assert.ok(run(45, 710).roll < -0.1, 'right side higher: roll toward the left');
    const g = createGroundFeel(); const o = g.update(1 / 60, { x: -45, z: 710, yaw: 0 }, { mode: 'AIR', time: 0, vy: 0, x: -45, z: 710 }, {});
    assert.ok(Math.abs(o.pitch) < 0.01, 'blended out in the air');
  } finally { undo(); }
});
