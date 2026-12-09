// Active-reload plan A2 (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 3.3): the calm trick lifecycle. One air, four
// phases: the run-in (a flick is buffered for the lip), the take-off, the trick (a flick trick fills the air to the
// descent at about 360 degrees a second), the descent (the last 0.55 s: no new trick, grab or shifty).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { TRICK } from '../src/config.js';

const DT = 1 / 120;

/**
 * Ride the main line to the take-off from `from`, then run `script(ta, r)` (ta: s after the take-off; before it,
 * `pre(t, r)` with t the ride time) until the landing. Returns the rider, the take-off time and the air's events.
 */
function air(from, script = () => ({}), { pre = null } = {}) {
  const r = createRider({ spawn: SPAWN });
  const ap = createAutopilot({ line: 'main', railPops: true, tricks: false });
  let t0 = null, seen = 0;
  const events = [];
  for (let i = 0; i < 120 * 120; i++) {
    const inp = ap.input(r);
    if (t0 === null && pre) Object.assign(inp, pre(r.time, r));
    if (t0 !== null && r.mode === 'AIR') Object.assign(inp, script(r.time - t0, r));
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const e = { ...r.events[seen], t: r.time };
      if (t0 === null && e.type === 'takeoff' && e.from === from) t0 = r.time;
      if (t0 !== null) events.push({ ...e, ta: r.time - t0 });
      if (t0 !== null && e.type === 'land') return { r, t0, events, T: r.time - t0 };
    }
  }
  throw new Error(`no air off ${from}`);
}
const flickAt = (at, dir) => { let done = false; return (ta) => (!done && ta >= at ? ((done = true), { flick: dir }) : {}); };

test('A2: on the 2.27 s air a flick at 0.2 s is a 540 that ends at the descent (T - 0.55) at 330 to 400 deg/s', () => {
  const { events, T } = air('BFS1', flickAt(0.2, 'left'));
  assert.ok(Math.abs(T - 2.27) < 0.05, `air ${T}`);
  const start = events.find((e) => e.type === 'trick-start'), done = events.find((e) => e.type === 'trick-done');
  assert.ok(start && done, events.map((e) => e.type).join());
  assert.match(done.name, /540$/);
  assert.ok(Math.abs(done.ta - (T - TRICK.DESCENT)) <= 0.05, `ends at ${done.ta.toFixed(3)}, descent at ${(T - TRICK.DESCENT).toFixed(3)}`);
  const rate = 540 / (done.ta - start.ta);
  assert.ok(rate >= 330 && rate <= 400, `${rate.toFixed(0)} deg/s`);
});

test('A2: on the 1.06 s air a flick is a 180 or a 360, as before', () => {
  const { events, T } = air('CRK0', flickAt(0.1, 'left'));
  assert.ok(Math.abs(T - 1.06) < 0.05, `air ${T}`);
  const done = events.find((e) => e.type === 'trick-done');
  assert.ok(done && /(180|360)$/.test(done.name), events.map((e) => `${e.type} ${e.name || ''}`).join());
});

test('A2: a flick in the descent (T - 0.4) starts nothing and gets the soft refusal', () => {
  const { events } = air('BFS1', flickAt(2.27 - 0.4, 'left'));
  assert.ok(!events.some((e) => e.type === 'trick-start'), events.map((e) => e.type).join());
  assert.ok(events.some((e) => e.type === 'trick-refused' && e.why === 'descent'));
});

test('A2: a latched grab does not make the spin bigger; a second flick the same way adds a half turn', () => {
  const mute = { row: 'top', col: 'right' };
  let tapped = false;
  const f1 = flickAt(0.2, 'left');
  const latch = air('BFS1', (ta) => ({ ...f1(ta), ...(!tapped && ta >= 0.5 ? ((tapped = true), { grabTap: mute }) : {}) }));
  assert.ok(latch.events.some((e) => e.type === 'grab-latch'));
  assert.ok(!latch.events.some((e) => e.type === 'trick-extend'), 'the latch went bigger');
  assert.match(latch.events.find((e) => e.type === 'trick-done').name, /540$/);
  const a = flickAt(0.2, 'left'), b = flickAt(0.5, 'left');
  const twice = air('BFS1', (ta) => ({ ...a(ta), ...b(ta) }));
  const done = twice.events.find((e) => e.type === 'trick-done');
  // (spin pace, about 350 deg/s: before the world clock BFS1's air had no room for the half turn more at the held pace,
  // so the second flick ended where the first would, at 540. Feel pass G2: the same air is 22% longer in real time at
  // the same real pace, so the half turn now fits: 720, more rotation from the same air, never less)
  assert.match(done.name, /720$/);
  assert.ok(Math.abs(done.ta - (twice.T - TRICK.DESCENT)) <= 0.05, `the bigger spin keeps its end: ${done.ta.toFixed(3)}`);
});

test('A2: two grabs an air (slice 2); a third grab is refused with the tick', () => {
  let n = 0;
  const taps = [[0.6, { row: 'top', col: 'right' }], [0.9, { row: 'bottom', col: 'left' }], [1.2, { row: 'top', col: 'left' }]];
  const { events } = air('BFS1', (ta) => (n < taps.length && ta >= taps[n][0] ? { grabTap: taps[n++][1] } : {}));
  assert.deepEqual(events.filter((e) => e.type === 'grab-latch').map((e) => e.name), ['MUTE', 'STALEFISH']);
  assert.equal(events.filter((e) => e.type === 'trick-refused' && e.why === 'grab').length, 1);
  assert.equal(events.find((e) => e.type === 'land').tricks.filter((t) => t.family === 'grab').length, 2);
});

test('A2: a side flick 0.45 s before the lip starts its spin at the take-off, and its swipe keeps the flat base', () => {
  const base = air('BFS1');
  const lip = base.t0;
  // the buffered flick, with the swipe's lean a finger gives (0.15 s past FLAT_PEAK)
  const pre = (t) => (t >= lip - 0.45 && t < lip - 0.45 + DT ? { preFlick: 'right', steer: 0.6 } : t >= lip - 0.45 && t < lip - 0.3 ? { steer: 0.6 } : {});
  const run = air('BFS1', () => ({}), { pre });
  const start = run.events.find((e) => e.type === 'trick-start');
  assert.ok(start && start.ta < 0.05, run.events.map((e) => `${e.type}@${e.ta.toFixed(2)}`).join());
  assert.equal(!!run.r.takeoffSet.flat, !!base.r.takeoffSet.flat, 'the flat base');
});
