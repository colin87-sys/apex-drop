// (P5) The same response rows on the pose animator: generated from tests/response.test.mjs with POSEANIM.ON = true.
// Gesture to pose response (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 2.6, stage R0): every gesture must move the
// displayed rider visibly (2 cm, or 5 degrees of the figure) within its budget of the gesture becoming
// recognisable. The harness is tests/response.mjs (thumb samples > recogniser > control > rider > rider frame, 60 fps,
// against the same ride with no touch). Times are ms after the touch-down.
//
// A row whose fix is a later stage runs as a node:test `todo`: it is measured and its number reported, its failure
// does not fail the suite. The stage that fixes it removes it from OPEN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { latency, G, flick, minjerk } from './response.mjs';
import { POSEANIM as _POSEANIM } from '../src/config.js';
// rider animation overhaul: these rows measure the old clip animator and its layers (still shown by ANIM: OLD and wherever
// the pose animator falls back); the pose animator has its own gates in tests/poseAnim.test.mjs
_POSEANIM.ON = true;

const LIP = 16.88; // the first Sister (BFS1) on `main`: the lip, no pop; the air is 2.26 s (feel pass S1: the lip is at 16.892, was 16.942, as
// clean landings before it keep their speed; 16.88 on the 60 fps frame clock keeps every row's time to the landing as before)
const SNOW = 14.4; // plain snow before it
const AIR = LIP + 0.36;
const TAP_UP = 70; // the modelled tap's lift (ms)
const slideDown = (keep) => G.path({ segs: [{ deg: 90, len: 70, ms: 140, keep }] });

// [id, what, gesture at (s), samples, measure(x) -> ms or value, budget(x) -> limit, unit, body only, window (s)]
const ROWS = [
  ['finger-down', 'finger down on the snow: touch flinch', SNOW, G.tap(), (x) => x.poseCm[2], () => 35, 'ms', true],
  ['snow-tap', 'tap on the snow: the pop', SNOW, G.tap(), (x) => x.poseCm[2], () => TAP_UP + 20, 'ms', true],
  ['kicker-tap-zone', 'tap in the gold zone: the pop-armed snap', LIP - 0.15, G.tap(), (x) => x.poseCm[2], () => TAP_UP + 20, 'ms', true],
  ['kicker-tap-early', 'tap 0.5 s early on a kicker run (a kept pop)', LIP - 0.5, G.tap(), (x) => x.poseCm[2], () => TAP_UP + 20, 'ms', true],
  ['snow-flick-up', 'flick up on the snow (pop)', SNOW, flick(-90), (x) => x.poseCm[2], (x) => x.recognised + 20, 'ms', true],
  ['kicker-duck-1cm', 'slide down kept on a kicker run: 1 cm', LIP - 0.64, slideDown(500), (x) => x.poseCm[1], (x) => x.moved + 50, 'ms', true],
  ['kicker-duck-5cm', 'slide down kept on a kicker run: 5 cm', LIP - 0.64, slideDown(500), (x) => x.poseCm[5], (x) => x.moved + 90, 'ms', true],
  ['kicker-coil-depth', 'slide down kept on a kicker run: the head drops (cm, at least)', LIP - 0.9, slideDown(700), (x) => -x.headDrop, () => -18, 'cm', true, 0.6], // (flow layer F4: 18 cm, the plan's section 5 number (the spike read 18.1): the carve's stance now starts a little lower)
  ['snow-tail-press', 'slide down kept on the snow (tail press)', SNOW, slideDown(800), (x) => x.poseCm[2], (x) => x.moved + 50, 'ms', true],
  ['snow-nose-press', 'drag up kept on the snow (nose press)', SNOW, G.path({ segs: [{ deg: -90, len: 50, ms: 260, prof: minjerk, keep: 800 }] }), (x) => x.poseCm[2], (x) => x.moved + 50, 'ms', true],
  ['snow-side-flick', 'side flick on the snow: the shoulder wind', SNOW, flick(0), (x) => Math.min(x.poseCm[2] ?? Infinity, x.rot ?? Infinity), (x) => x.recognised + 20, 'ms', true],
  ['air-flick', 'flick in the air (spin): head and shoulders 2 cm, or 5 degrees', AIR, flick(180), (x) => Math.min(x.rot ?? Infinity, x.poseCm[2] ?? Infinity), (x) => x.recognised + 20, 'ms', true], // (A2: the plan's 2.6: the head and shoulders lead at once, 2 cm, or the figure turns 5 degrees)
  ['air-grab-tap', 'tap a quarter in the air, 1.9 s left: the hand leaves', AIR, G.tap({ at: [700, 100] }), (x) => x.poseCm[2], () => TAP_UP + 35, 'ms', true],
  ['air-grab-tap-late', 'tap a quarter, 0.57 s left: the grab is shown (reach, at least)', LIP + 1.7, G.tap({ at: [700, 100] }), (x) => -x.maxReach, () => -0.8, 'reach', true],
  ['landing-tap', 'landing tap 0.15 s out: the legs set', LIP + 2.27 - 0.15, G.tap(), (x) => x.poseCm[2], () => 35, 'ms', true],
];
// rows whose fix is a later stage (A1: touch response and the charge; A3: the grab reach and let-go)
// (A1 closed its rows: the flinch, the coil, the push, the pop-armed snap, the shoulder wind, the legs set; the
// legs set also answers a grab tap in time, ahead of the reach, which A3 times)
const OPEN = {
  // (A3 cleared it: a late grab reaches faster, GRAB_SHOW)
};

for (const [id, what, at, gesture, measure, budget, unit, body, window = 1.2] of ROWS) {
  test(`response ${id}: ${what}`, { todo: OPEN[id] ? `open: ${OPEN[id]}` : false }, (tc) => {
    const x = latency({ at, gesture, body, window });
    const v = measure(x), lim = budget(x);
    const show = (n) => (n == null || !Number.isFinite(n) ? 'never' : unit === 'ms' ? `${n} ms` : `${Math.abs(n).toFixed(unit === 'cm' ? 1 : 2)} ${unit}`);
    tc.diagnostic(`now ${show(v)}, budget ${show(lim)} (recognised ${x.recognised} ms as ${x.input}; first move ${x.moved ?? '-'} ms)`);
    assert.ok(v != null && Number.isFinite(v) && v <= lim, `${id}: ${show(v)} against ${show(lim)}`);
  });
}
