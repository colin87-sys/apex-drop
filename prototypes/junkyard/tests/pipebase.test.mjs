// Pipe plan P0 (v2-pipe2/FABLE-PIPE-CONTROLS-PLAN.md, sections 1.2 and 1.3): the half pipe's behaviour today, as a
// baseline the later stages change on purpose. A thumb goes through the game's own input path (tests/pipethumb.mjs)
// and is swept across a wall in 1/60 s steps. When stage P1 (lock-on and the pop law) lands, these numbers move:
// rewrite the tests then, with the plan's acceptance rows A1 to A5.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { sweep, GESTURES } from './pipethumb.mjs';

const DT = 1 / 120, DEG = Math.PI / 180;
const SPEEDS = [12, 14, 16, 17.8, 20, 22]; // floor speed, m/s (43 to 79 km/h)
const ANGLES = [20, 30, 35, 40, 45, 50, 54, 60, 70]; // entry angle, degrees from the pipe's axis

/** One cell of the reach table: heading held on the floor, no input. 'carve' | 'lip' | 'air'. */
function reach(v, deg) {
  const r = createRider({ spawn: { x: -85, z: 1000, heading: -deg * DEG } });
  r.speed = v;
  let t = 0, seen = 0, res = null;
  while (t < 6 && !res) {
    if (!r.wallRide && r.mode === MODE.RIDE) r.heading = -deg * DEG;
    r.step(DT, {}); t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'wall' && e.kind) res = e.kind === 'lip' ? 'lip' : 'carve';
      if (e.type === 'takeoff' && e.kind === 'quarter') res = 'air';
    }
  }
  return res;
}

test('pipe baseline: 15 of 54 speed and angle cells reach the lip with the heading held (plan 1.2)', () => {
  const rows = SPEEDS.map((v) => ANGLES.map((a) => reach(v, a)));
  console.log(rows.map((row, i) => `${(SPEEDS[i] * 3.6).toFixed(0)} km/h: ${row.join(' ')}`).join('\n'));
  const lip = rows.flat().filter((k) => k === 'lip' || k === 'air').length;
  assert.equal(lip, 15);
  // from 50 km/h a 30 degree line does not reach the lip at all; at 79 km/h it takes 40 degrees
  assert.equal(rows[1][1], 'carve');
  assert.equal(rows[5][2], 'carve');
  assert.notEqual(rows[5][3], 'carve');
});

test('pipe baseline: on a wall that is carved (47 km/h, 45 degrees) no gesture at any moment gives an air (plan 1.3)', () => {
  for (const [name, gesture] of Object.entries(GESTURES)) {
    const s = sweep({ v: 13, h: 45, gesture });
    assert.equal(s.base.kind, 'carve');
    const airs = s.rows.filter((r) => r.kind === 'air').length;
    assert.equal(airs, 0, `${name}: ${airs} airs in ${s.rows.length} starts`);
  }
});

test('pipe baseline: on a lip-slash wall (61 km/h) a tap pops: a floor ollie early, a plain pop low, PERFECT in the gold zone, nothing after the lip', () => {
  const s = sweep({ v: 17, h: 45, gesture: GESTURES.tap });
  assert.equal(s.base.kind, 'lip');
  const n = (f) => s.rows.filter(f).length;
  const floor = n((r) => r.floorPop), plain = n((r) => r.kind === 'air' && !r.perfect), perfect = n((r) => r.kind === 'air' && r.perfect), late = n((r) => r.kind === 'lip' && !r.floorPop);
  console.log(`floor ollie ${floor}, plain ${plain}, PERFECT ${perfect}, lip slash after ${late} (steps of 1/60 s)`);
  // a tap in the 0.5 s before the foot is a floor ollie that does not pop the wall
  assert.ok(floor >= 25 && s.rows.filter((r) => r.floorPop).every((r) => r.kind !== 'air'), `floor ${floor}`);
  assert.ok(plain >= 25 && plain <= 40, `plain ${plain}`);
  // the gold zone: about 0.47 s (plan 1.3: 467 ms)
  assert.ok(perfect >= 24 && perfect <= 32, `perfect ${perfect}`);
  assert.ok(late >= 8, `late ${late}`);
});

test('pipe baseline: on a wall, diagonal and sideways flicks are a pre-wind, flick down a press (air plan A1), a duck a release: none pops (plan 1.3)', () => {
  // (air plan A1: a flick down on the snow, not steering hard, starts a tail press, pressKick, where it was a slash)
  const want = { flickUpLeft: 'preFlick:up-left', flickUpRight: 'preFlick:up-right', flickDown: 'pressKick', duckLift: 'release:down' };
  for (const [name, read] of Object.entries(want)) {
    for (const v of [13, 17]) {
      const s = sweep({ v, h: 45, gesture: GESTURES[name], step: 1 / 20 });
      for (const r of s.rows) {
        assert.ok(!r.pop, `${name} at ${v} m/s, ${r.tau.toFixed(2)} s: no pop`);
        assert.ok(r.read.some((x) => x.split(' ').includes(read)), `${name} read as ${r.read.join(',')}`);
      }
    }
  }
});
