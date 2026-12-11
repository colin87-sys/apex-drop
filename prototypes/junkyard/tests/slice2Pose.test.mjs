// Slice 2, the pose animator (/mnt/project-files/move-variants/SLICE2-SPEC.md sections 4 and 6): the hand follows the
// sim's let-go, the second hand of a two-hand grab reaches its grip and the first stays on, the lawn dart stretches and
// tucks inside the jank limits. Limits are the measured values of the spec's section 8 with margin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { POSEANIM, CONTROLS } from '../src/config.js';
import { runScenario, scenarioMetrics, SCENARIOS } from './jank.mjs';
import { createPoseAnim, GRAB_SHOWN } from '../src/render/poseAnim/index.js';
import { gripOf } from '../src/render/poseAnim/solve.js';
import { GRABS, GRAB_TWO, POSES, BLOODY_SHARE } from '../src/render/poseAnim/poses.js';
import { riderWorld, mountWorld } from '../src/vendor/apex/ik.js';
import { FLIP_POSE_DATA, GRAB_TWO_DATA } from '../src/render/poseAnim/shredGrabTwoData.js';
import { FLIP_CLIP_DATA } from '../src/render/poseAnim/shredFlipData.js';
CONTROLS.AUTO_GRAB = false; // the two-hand rows ride a tap as INDY; the auto grab has its own file, tests/autoGrab.test.mjs

POSEANIM.ON = true;
const once = (ta, at) => ta >= at && ta < at + 1 / 119;
const H = (d) => ({ stick: d, side: 'hold' }), TT = { stick: 'tap', side: 'throw' };
/** A Throw and Hold air off BFS1 (2.27 s): list of [air time s, input key, value], each sent for one step. */
const script = (list) => (ta) => { const o = { throwMode: true }; for (const [t, k, v] of list) if (once(ta, t)) o[k] = v; return o; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Run it on the pose animator: per shown frame of the air { t, grab (sim), two, stretch, d1, d2 (m: each hand to its grip), len (m: head to board) }. */
function fly(list) {
  SCENARIOS._s2 = { trick: true, from: 'BFS1', script: script(list) };
  const F = [], q = [0, 0, 0, 1]; let last = null;
  const run = runScenario('_s2', { anim: createPoseAnim(), onFrame: (pose, r, a) => {
    if (r.mode !== 'AIR' || r.takeoffFrom !== 'BFS1') return;
    const tr = r.tricks.view(), f = { t: r.airTime, grab: tr.grab, two: tr.two, stretch: tr.stretch, shown: a.info.grab, reach2: a.info.onCh.reach2 };
    const g = last = tr.grab || a.info.grab || last; // (the last grab's grips are measured on, to see the hands leave)
    if (g && GRABS[g]) {
      const G = GRABS[g], h = [0, 0, 0]; riderWorld(pose, `hand${G.hand}`, h, q); f.d1 = dist(h, gripOf(pose, G, [0, 0, 0]));
      const T = GRAB_TWO[g]; if (T) { const h2 = [0, 0, 0]; riderWorld(pose, `hand${T.hand}`, h2, q); f.d2 = dist(h2, gripOf(pose, T, [0, 0, 0])); }
    }
    const hd = [0, 0, 0], bc = [0, 0, 0]; riderWorld(pose, 'head', hd, q); mountWorld(pose, 'toeMid', bc, q); f.len = dist(hd, bc);
    F.push(f);
  } });
  return { F, m: scenarioMetrics(run), T: F[F.length - 1].t };
}

test('the two-hand table: the four bases, the second hand is the other hand, its grip is on the board', () => {
  assert.deepEqual(Object.keys(GRAB_TWO).sort(), ['indy', 'mute', 'nose', 'tail']);
  for (const [g, T] of Object.entries(GRAB_TWO)) {
    assert.notEqual(T.hand, GRABS[g].hand, g);
    assert.ok(Math.abs(T.grip[0]) <= 0.15 && T.grip[1] > 0.09 && T.grip[1] < 0.17 && Math.abs(T.grip[2]) <= 0.6, `${g} grip ${T.grip}`);
    // (Shredders' own) the double's and the rocket's second grip is where their other hand locks onto the board
    if (T.name !== 'bloody') assert.deepEqual(T.grip, GRAB_TWO_DATA[T.name]['grip' + T.hand], `${g} grip is theirs`);
    for (const ph of ['hold', 'holdSpin']) assert.ok(Math.abs(T[ph].bPitch) <= 1.0 && Math.abs(T[ph].bRoll) <= 0.6 && Math.abs(T[ph].side) <= 0.9 && T[ph].bend + T[ph].lean <= 1.53, `${g} ${ph}`);
  }
  assert.deepEqual([GRAB_TWO.tail.name, GRAB_TWO.nose.name, GRAB_TWO.indy.name, GRAB_TWO.mute.name], ['bloody', 'rocket', 'double', 'double']);
});

test('the hand follows the let-go: a grab let go in the air comes off the board; a quick one still reaches it and holds GRAB_SHOWN', () => {
  const o = fly([[0.5, 'grabTap', H('down')], [1.0, 'stickUp', true]]);
  const off = o.F.find((f) => f.t > 1.0 && !f.grab).t;
  const on = o.F.filter((f) => f.t > 0.9 && f.t < off && f.d1 != null);
  assert.ok(on.length && Math.max(...on.map((f) => f.d1)) <= 0.03, 'on the grip while the sim holds it');
  assert.ok(!o.F.some((f) => f.t > off + 0.6 && f.t < o.T - 0.1 && f.shown), 'no grab shown 0.6 s after the let-go');
  const quick = fly([[0.5, 'grabTap', H('down')], [0.6, 'stickUp', true]]);
  const held = quick.F.filter((f) => f.d1 != null && f.d1 <= 0.03);
  assert.ok(held.length / 60 >= GRAB_SHOWN, `a 0.1 s grab is on the board ${(held.length / 60).toFixed(2)} s`);
  assert.ok(held[held.length - 1].t < 1.6, `and off by ${held[held.length - 1].t.toFixed(2)} s`);
});

// s: both hands leave within this of each other. (Shredders' own double) 0.2 for the mute's double in a spin: their grips
// between the bindings leave our arms no slack (0.93 to 0.95 of the arm, the old design's 0.90), so as the spin ends
// under a let-go and the body turns from the spin's hold to the calm one, the first wrist is 3 cm off 0.18 s before
// the second (measured: 1.52 and 1.70 s; every other case within 0.05 s)
const OFF_TOGETHER = (g, spin) => (g === 'mute' && spin ? 0.2 : 0.12);
for (const [g, stick] of [['tail', 'down'], ['nose', 'up'], ['indy', 'tap'], ['mute', 'right']]) for (const spin of [false, true]) {
  test(`two hands: ${g}${spin ? ' in a spin' : ''}: the second hand reaches its grip, the first stays on, no row worse than the one-hand grab`, (tc) => {
    const pre = spin ? [[0.05, 'flick', 'left']] : [], t1 = spin ? 0.4 : 0.5, t2 = spin ? 0.78 : 0.93, t3 = spin ? 1.4 : 1.5;
    const one = fly([...pre, [t1, 'grabTap', H(stick)], [t3, 'stickUp', true]]);
    const two = fly([...pre, [t1, 'grabTap', H(stick)], [t2, 'grabTap', TT], [t3, 'stickUp', true]]);
    const at = two.F.find((f) => f.two).t, arrive = two.F.find((f) => f.t >= at && f.d2 != null && f.d2 <= 0.03);
    assert.ok(arrive && arrive.t - at <= 0.6, `the second hand is on ${arrive ? (arrive.t - at).toFixed(2) : 'never'} s after the tap`);
    const off = (two.F.find((f) => f.t > at && !f.grab) || { t: two.T - 0.45 }).t;
    const both = two.F.filter((f) => f.t >= arrive.t && f.t < Math.min(off, two.T - 0.45));
    const w1 = Math.max(0, ...both.map((f) => f.d1)), w2 = Math.max(0, ...both.map((f) => f.d2));
    const change = Math.max(0, ...two.F.filter((f) => f.t >= at && f.t <= arrive.t && f.t > at - 1 && f.d1 != null && one.F.some((x) => Math.abs(x.t - f.t) < 0.009 && x.d1 <= 0.03)).map((f) => f.d1));
    tc.diagnostic(`arrives ${(arrive.t - at).toFixed(2)} s; held: first ${(w1 * 100).toFixed(1)} cm, second ${(w2 * 100).toFixed(1)} cm; first during the change ${(change * 100).toFixed(1)} cm; J3 ${two.m.J3.toFixed(1)} (one ${one.m.J3.toFixed(1)}), J8 ${two.m.J8.toFixed(3)}, J9 ${two.m.J9thigh.toFixed(0)} (one ${one.m.J9thigh.toFixed(0)}), J14 ${two.m.J14.toFixed(2)} (one ${one.m.J14.toFixed(2)})`);
    assert.ok(w1 <= 0.03 && w2 <= 0.03, `held: first ${(w1 * 100).toFixed(1)} cm, second ${(w2 * 100).toFixed(1)} cm`);
    assert.ok(change <= 0.035, `the first hand stays on through the change: ${(change * 100).toFixed(1)} cm`);
    assert.ok(two.m.J8 >= 0.34, `J8 ${two.m.J8}`);
    assert.ok(two.m.J3 <= Math.max(15, one.m.J3 + 0.5), `J3 ${two.m.J3.toFixed(1)} (one hand ${one.m.J3.toFixed(1)})`);
    assert.ok(two.m.J14 <= Math.max(0.99, one.m.J14 + 0.1), `J14 ${two.m.J14.toFixed(2)} (one hand ${one.m.J14.toFixed(2)})`);
    assert.ok(two.m.J9thigh <= Math.max(62, one.m.J9thigh + 2) && two.m.J9arm <= 75, `J9 ${two.m.J9thigh.toFixed(0)}; ${two.m.J9arm.toFixed(0)} (one hand ${one.m.J9thigh.toFixed(0)})`);
    // both let go together
    const gone = two.F.find((f) => f.t > off && f.d2 > 0.03), gone1 = two.F.find((f) => f.t > off && f.d1 > 0.03);
    if (off < two.T - 0.5) tc.diagnostic(`let go at ${off.toFixed(2)} s: the first hand off its grip at ${gone1 ? gone1.t.toFixed(2) : '-'}, the second at ${gone ? gone.t.toFixed(2) : '-'}`);
    if (off < two.T - 0.5) assert.ok(gone && gone1 && Math.abs(gone.t - gone1.t) <= OFF_TOGETHER(g, spin), 'both hands come off together');
  });
}

for (const dir of ['down', 'up', 'up-left', 'down-left']) {
  test(`lawn dart (flick ${dir}): long by 0.15 s, tucked again 0.35 s after the let-go, every row inside its limit`, (tc) => {
    const plain = fly([[0.1, 'flick', dir]]);
    const o = fly([[0.1, 'flick', dir], [0.4, 'still', true], [0.7, 'stillUp', true]]);
    const S = o.F.filter((f) => f.stretch), a = S[0].t, z = S[S.length - 1].t;
    const before = o.F.filter((f) => f.t < a).pop().len, at15 = o.F.find((f) => f.t >= a + 0.15).len, peak = Math.max(...S.map((f) => f.len));
    const back = o.F.find((f) => f.t > z && f.len < 0.95);
    tc.diagnostic(`head to board ${before.toFixed(2)} -> ${at15.toFixed(2)} m at +0.15 s, peak ${peak.toFixed(2)}; back under 0.95 m ${(back.t - z).toFixed(2)} s after; J3 ${o.m.J3.toFixed(1)} (plain ${plain.m.J3.toFixed(1)}) J4 ${o.m.J4.toFixed(1)} J5 ${o.m.J5.toFixed(1)} J6 ${o.m.J6.toFixed(1)} J9 ${o.m.J9thigh.toFixed(0)};${o.m.J9arm.toFixed(0)} J16 ${o.m.J16.toFixed(1)}`);
    assert.ok(before < 1.0 && at15 >= 1.30 && peak <= 1.42, `${before.toFixed(2)} -> ${at15.toFixed(2)} (peak ${peak.toFixed(2)})`);
    assert.ok(back && back.t - z <= 0.35, 'tucked again');
    assert.ok(o.m.J3 <= 15 && o.m.J4 <= 14 && o.m.J5 <= 11 && o.m.J6 <= 11 && o.m.J8 >= 0.34 && o.m.J14 < 1 && o.m.J16 <= 8, JSON.stringify({ J3: o.m.J3, J4: o.m.J4, J5: o.m.J5, J6: o.m.J6, J8: o.m.J8, J14: o.m.J14, J16: o.m.J16 }));
    assert.ok(o.m.J9thigh <= plain.m.J9thigh + 1 && o.m.J9arm <= 75, `J9 ${o.m.J9thigh.toFixed(0)}; ${o.m.J9arm.toFixed(0)} (plain ${plain.m.J9thigh.toFixed(0)})`);
  });
}

// (Shredders' own now) the dart is their stall of a flip, StallTamdog, converted (tools/shredders/gen_shredGrabsTwo.mjs):
// the hips forward over the toes, the spine arched back 47 deg, the board flat, the arms down by the sides; the board's
// push away is theirs up to our legs' length (-0.10 of their -0.116)
test("POSES.DART: Shredders' StallTamdog, converted", () => {
  const D = POSES.DART, S = FLIP_POSE_DATA.StallTamdog.poses[0];
  assert.deepEqual([D.hipY, D.bY, D.hipX, D.bend, D.lean, D.yaw, D.knee], [0.74, -0.10, 0.075, 0.032, -0.816, -0.007, 0.05]);
  assert.deepEqual([D.bPitch, D.bYaw, D.bRoll, D.twist, D.side], [0, 0, 0, 0, -0.02]);
  assert.deepEqual([[D.hLx, D.hLy, D.hLz], [D.hRx, D.hRy, D.hRz]], [S.armL, S.armR]);
  assert.deepEqual(S.their.moi, [13.6, 3.3, 12]); // their largest: the turn all but stops
  assert.ok(D.bY >= S.body.bY && S.body.bY < -0.11);
});

// (the choice of StallTamdog over the clip library's flipstretchforward) their flip clips' open end is a half-open flip,
// not a long body: the knees still bent 75 deg or more and the hips lower over the board than the ride's
test("Shredders' flipstretch clips are the flip's open end, shorter than the ride; the dart is longer than both", () => {
  const F = FLIP_CLIP_DATA, D = POSES.DART;
  assert.deepEqual([F.stretch.knee, F.stretch0.knee, F.stretchSide0.knee, F.stretchSide.knee].map((k) => k > 70 && k < 80), [true, true, true, true]);
  assert.ok(F.crouch.knee > 95 && F.crouch.torso > 50 && F.stretch.torso < 14 && F.stretch0.torso < 14);
  assert.ok(F.stretchSide0.torso < -45 && F.stretchSide.torso > 25); // the side flip's sweeps back to front
  for (const k of ['stretch', 'stretch0', 'stretchSide0', 'stretchSide']) assert.ok(F[k].hipY < POSES.RIDE.hipY - 0.1 && F[k].hipY > F.crouch.hipY + 0.05, k);
  assert.ok(D.hipY - D.bY > POSES.RIDE.hipY && D.hipY - D.bY > F.stretch.hipY + 0.13);
});

// (part Shredders') the bloody dracula: the board's turn theirs whole in the hold and half of it in a spin, the second
// grip 0.6 of the way to theirs, the hips, chest and the board's place slice 2's
test("GRAB_TWO.tail: Shredders' board turn and most of their grip on slice 2's body", () => {
  const T = GRAB_TWO.tail, S = GRAB_TWO_DATA.bloody;
  assert.deepEqual(BLOODY_SHARE, { grip: 0.6, board: 1, boardSpin: 0.5 });
  assert.deepEqual([T.hold.bPitch, T.hold.bYaw, T.hold.bRoll], [S.body.bPitch, S.body.bYaw, S.body.bRoll]);
  assert.deepEqual(T.grip, [-0.043, 0.125, 0.581]);
  assert.ok(T.grip[0] < 0 && S.gripL[0] < T.grip[0]); // on the heel side of the tail's tip, as theirs
  assert.deepEqual([T.holdSpin.bPitch, T.holdSpin.bYaw, T.holdSpin.bRoll], [-0.954, -0.141, 0.008]);
  assert.deepEqual([T.hold.hipX, T.hold.yaw, T.hold.bend, T.hold.lean, T.hold.bY], [-0.222, -0.04, 0.565, 0.712, 0.201]);
});
