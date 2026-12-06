// (P5) The same response rows on the pose animator: generated from tests/touchResponse.test.mjs with POSEANIM.ON = true.
// Animation plan A1 (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 2.3 to 2.6): the body follows the finger, beyond the
// latency rows of tests/response.test.mjs: the coil's depth and its two budgets, the pop-armed snap held to the lip,
// the shoulder wind against the moment the flick was read, the push, and what the charge does to the jump. The harness
// is tests/response.mjs (thumbs > recogniser > control > rider > rider frame at 60 fps, against the ride with no touch).
import test from 'node:test';
import assert from 'node:assert/strict';
import { run, G, minjerk } from './response.mjs';
import { POSEANIM as _POSEANIM } from '../src/config.js';
// rider animation overhaul: these rows measure the old clip animator and its layers (still shown by ANIM: OLD and wherever
// the pose animator falls back); the pose animator has its own gates in tests/poseAnim.test.mjs
_POSEANIM.ON = true;

const LIP = 16.94; // the first Sister (BFS1) on `main`
const UNTIL = 18;
const base = run({ until: UNTIL });
/** Play `g` at `at` s. */
function ride(at, g, until = UNTIL) {
  let fired = false;
  return run({ until, plan: (r, t, api) => { if (!fired && t >= at) { fired = true; api.play(g); } } });
}
const bAt = (o, f) => base.frames[o.frames.indexOf(f)];
const headDrop = (o, f) => bAt(o, f).lm.head[1] - f.lm.head[1];
/** ms from the first touch sample of `kind` to the first riding frame where fn(frame) holds. */
function msUntil(o, kind, fn) {
  const t0 = o.log.find((x) => x.touch === kind);
  for (const f of o.frames) {
    if (f.t < t0.t - 1e-9) continue;
    if (f.mode !== 'RIDE') return Infinity;
    if (fn(f)) return Math.round((f.t - t0.t) * 1000);
  }
  return Infinity;
}
const fastSlide = (keep, up = true) => G.path({ segs: [{ deg: 90, len: 70, ms: 140, keep }, ...(up ? [{ deg: -90, len: 100, ms: 110 }] : [])] });
const slowDuck = (keep, up = true) => G.path({ segs: [{ deg: 90, len: 45, ms: 200, prof: minjerk, keep }, ...(up ? [{ deg: -90, len: 80, ms: 95 }] : [])] });

test('the duck on a kicker: the head 1 cm lower inside 50 ms of the first movement, 5 cm inside 90 ms, the full coil 20 cm or more', () => {
  const o = ride(LIP - 0.8, fastSlide(400));
  const c1 = msUntil(o, 'move', (f) => headDrop(o, f) >= 0.01), c5 = msUntil(o, 'move', (f) => headDrop(o, f) >= 0.05);
  assert.ok(c1 <= 50 && c5 <= 90, `1 cm at ${c1} ms, 5 cm at ${c5} ms`);
  let deep = 0;
  for (const f of o.frames) if (f.mode === 'RIDE' && f.t > LIP - 0.8 && f.t < LIP) deep = Math.max(deep, headDrop(o, f));
  assert.ok(deep >= 0.20, `the full coil ${(deep * 100).toFixed(1)} cm below the no-touch head`);
  // a slow duck too: the first centimetre inside 50 ms
  const s = ride(LIP - 0.85, slowDuck(400));
  const s1 = msUntil(s, 'move', (f) => headDrop(s, f) >= 0.01);
  assert.ok(s1 <= 50, `slow duck: 1 cm at ${s1} ms`);
});

test('a pop kept for the lip answers the lift: pop-armed, 2 cm more of coil inside 20 ms, held to the lip', () => {
  const o = ride(LIP - 0.6, G.tap());
  assert.ok(o.log.some((e) => e.type === 'pop-armed'), 'pop-armed');
  const up = o.log.find((x) => x.touch === 'up');
  const atLift = o.frames.filter((f) => f.t < up.t - 1e-9).pop();
  const ms = msUntil(o, 'up', (f) => headDrop(o, f) - headDrop(o, atLift) >= 0.02);
  assert.ok(ms <= 20, `${ms} ms after the lift`);
  const tk = o.log.find((e) => e.type === 'takeoff' && e.t > LIP - 0.6);
  const last = o.frames.filter((f) => f.t < tk.t).pop();
  assert.ok(headDrop(o, last) >= 0.08, `coiled at the lip: ${(headDrop(o, last) * 100).toFixed(1)} cm`);
});

test('a side flick on the snow winds the shoulders 5 degrees inside 20 ms of being read', () => {
  const o = ride(14.4, G.path({ segs: [{ deg: 0, len: 72, ms: 95 }] }), 15);
  const yaw = (f) => Math.atan2(f.lm.handL[2] - f.lm.handR[2], f.lm.handL[0] - f.lm.handR[0]) * 180 / Math.PI;
  const read = o.log.find((e) => e.wind);
  assert.ok(read, 'read as a side flick');
  const turned = o.frames.find((f) => Math.abs(yaw(f) - yaw(bAt(o, f))) >= 5);
  assert.ok(turned && turned.t - read.t <= 0.02 + 1e-9, `${turned ? Math.round((turned.t - read.t) * 1000) : '-'} ms after it was read`);
});

test('a drag up on the snow (the push) moves the weight 2 cm toward the nose inside 70 ms of the first movement', () => {
  const o = ride(14.4, G.path({ segs: [{ deg: -90, len: 50, ms: 120, keep: 400 }] }), 15);
  const ms = msUntil(o, 'move', (f) => bAt(o, f).lm.hips[2] - f.lm.hips[2] >= 0.02);
  assert.ok(ms <= 70, `${ms} ms`);
});

test('on the first Sister a full charge pops x1.08 and about 0.12 s longer than a tap; a tap alone is SET, duck + tap WOUND', () => {
  const tk = (o) => o.log.find((e) => e.type === 'takeoff' && e.t > LIP - 1);
  const a = tk(ride(LIP - 0.15, G.tap())), b = tk(ride(LIP - 0.8, fastSlide(400)));
  assert.equal(a.kind, 'perfect-pop'); assert.equal(b.kind, 'perfect-pop');
  assert.ok(b.vy >= a.vy * 1.06, `vy ${b.vy.toFixed(2)} vs ${a.vy.toFixed(2)}`);
  assert.ok(b.air - a.air >= 0.1, `air ${b.air.toFixed(2)} vs ${a.air.toFixed(2)}`);
  assert.equal(a.tier, 'SET');
  assert.equal(b.tier, 'WOUND');
  assert.equal(b.set.loaded, true);
});
