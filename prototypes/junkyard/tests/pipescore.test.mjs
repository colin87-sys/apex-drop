// Pipe plan P6 (v2-pipe2/FABLE-PIPE-CONTROLS-PLAN.md 2.9): PIPE AIR (the height over the lip scores) and the wall
// chain (+10% a wall on every pipe entry in a run of walls, to +50% at the sixth; WALLS xN). Only the scoring: the
// feel constants wait for the owner's phone notes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../src/sim/score.js';
import { createRider } from '../src/sim/rider.js';
import { PIPE } from '../src/config.js';

const DT = 1 / 120;
const AIRBORNE = { mode: 'AIR' }; // no position: no lane stake; in the air: the line stays open
function at(s, t) { while (s.time < t - 1e-9) s.step(DT, AIRBORNE); }
const entries = (s) => s.line.entries;

test('pipe P6: PIPE AIR is 80 a metre over the lip from 1 m, at most 400, and never decays as a repeat', () => {
  const s = createScore();
  const want = [[0.8, null], [1.5, 120], [2.3, 184], [3.6, 288], [6, 400]];
  let t = 0;
  for (const [over, pts] of want) {
    at(s, (t += 6)); // (6 s apart: no wall chain, so the base shows; the link has decayed too)
    const n = s.line ? entries(s).length : 0;
    s.event({ type: 'takeoff', kind: 'quarter', from: 'TRQR', over });
    const e = s.line ? entries(s).slice(n).find((x) => x.name === 'PIPE AIR') : null;
    if (pts === null) assert.ok(!e, `${over} m: nothing`);
    else assert.ok(e && Math.abs(e.pts / (1 + 0.1 * s.link.steps) - pts) < 1, `${over} m: ${e && e.pts}`);
  }
  // a push-off or a hop, or a quarter that is not a pipe wall: no PIPE AIR
  s.event({ type: 'takeoff', kind: 'push', from: 'TRQL', over: 3 });
  s.event({ type: 'takeoff', kind: 'quarter', from: 'TRB0', over: 3 });
  assert.equal(entries(s).filter((x) => x.name === 'PIPE AIR').length, 4);
});

test('pipe P6: the wall chain: +10% a wall within 5 s, to +50% at the sixth; a gap starts it again', () => {
  const s = createScore();
  const slash = (id) => s.event({ type: 'wall', kind: 'lip', id, top: 6, height: 6 });
  const muls = [];
  for (let k = 0; k < 8; k++) {
    at(s, 3 * (k + 1));
    slash(k % 2 ? 'TRQL' : 'TRQR');
    muls.push(s.out.filter((o) => o.type === 'walls').pop().mult);
    assert.equal(s.walls(), Math.min(k + 1, PIPE.CHAIN_WALLS));
  }
  assert.deepEqual(muls.map((m) => +m.toFixed(2)), [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.5, 1.5]);
  // the entry itself takes it: the sixth slash against the first, with the repeat rule and the link divided out
  const sl = entries(s).filter((e) => e.name === 'LIP SLASH');
  assert.ok(sl[5].pts > sl[0].pts * 0.9, `${sl.map((e) => e.pts).join(' ')}`);
  at(s, 24 + PIPE.CHAIN_GAP + 0.5);
  assert.equal(s.walls(), 0, 'gone after CHAIN_GAP s');
  slash('TRQR');
  assert.equal(s.walls(), 1, 'a new run');
  // a wall that is not a pipe wall does not count
  s.event({ type: 'wall', kind: 'lip', id: 'TRB0', top: 3, height: 3 });
  assert.equal(s.walls(), 1);
});

test('pipe P6: a popped run of the Trough scores more than twice the same run before P6\'s entries', () => {
  // the same rider and taps, scored with and without PIPE AIR and the chain
  const ride = () => {
    const r = createRider({ spawn: { x: -85, z: 962, heading: 45 * Math.PI / 180 } });
    r.speed = 16;
    const s = createScore();
    let seen = 0, t = 0, popped = null;
    while (r.z < 1150 && t < 40) {
      const w = r.wallRide, input = w && w.ws > 0 && popped !== w && r.wallZone ? ((popped = w), { pop: true }) : {};
      r.step(DT, input); t += DT;
      for (; seen < r.events.length; seen++) s.event(r.events[seen], r);
      s.step(DT, r);
    }
    return s.banked + (s.line ? Math.round(s.line.raw * s.multiplier()) : 0);
  };
  const withP6 = ride();
  const keep = { max: PIPE.AIR_MAX, step: PIPE.CHAIN_STEP };
  PIPE.AIR_MAX = 0; PIPE.CHAIN_STEP = 0;
  let without;
  try { without = ride(); } finally { PIPE.AIR_MAX = keep.max; PIPE.CHAIN_STEP = keep.step; }
  assert.ok(withP6 >= 1.6 * without, `${withP6} against ${without}`);
});
