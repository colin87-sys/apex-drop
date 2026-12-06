// The rider jank report as tests (FABLE-ANIM-ASSESSMENT.md, "Stage 0"): the 14 smoothness metrics J1 to J14 on
// scripted airs, run through the same rider frame the game draws (src/render/riderFrame.js). The engine is
// tests/jank.mjs; `node tools/rider-jank.mjs` prints the same numbers as a table.
//
// Each metric belongs to the build stage that fixes it (METRICS[].stage). A metric whose stage is later than
// DONE_STAGE runs as a node:test `todo`: it is measured and reported, its failure does not fail the suite. Each
// stage raises DONE_STAGE, so from then on its metrics must pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fullReport, verdicts, METRICS, groundReport, rideVerdicts, RIDE_METRICS } from './jank.mjs';
import { POSEANIM as _POSEANIM } from '../src/config.js';
// rider animation overhaul: these rows measure the old clip animator and its layers (still shown by ANIM: OLD and wherever
// the pose animator falls back); the pose animator has its own gates in tests/poseAnim.test.mjs
_POSEANIM.ON = false;

export const DONE_STAGE = 4;
// metrics whose stage is built but which do not pass yet (measured and reported as todo; see
// docs-plan/V2-CHANGES.md, "Smooth trick animation")
const OPEN = {
  // (active-reload A3: J3 to J6 and J15 pass; only the frame-rate match is left: a take-off's hand-over and the head's
  // spot still differ by up to 6 cm between 30 and 120 fps, was 17.4)
  J11: 'the take-off hand-over and the head still depend on the frame rate (0.84 / 6.2 cm, was 1.03 / 17.4)',
};
// J15 (a grab shown as long as it scores) and J16 (the board's nose) pass since stage A3, so they are held to it
const STAGE = { ...Object.fromEntries(METRICS.map((m) => [m.id, m.stage])), J10: 1, J11: 2, J15: DONE_STAGE, J16: DONE_STAGE };

const rep = fullReport();
const v = verdicts(rep);
for (const id of ['J1', 'J2', 'J3', 'J4', 'J5', 'J6', 'J7', 'J8', 'J9', 'J10', 'J11', 'J12', 'J13', 'J14', 'J15', 'J16']) {
  const todo = STAGE[id] > DONE_STAGE ? (STAGE[id] === 5 ? 'stage A3 of the active-reload plan' : `stage ${STAGE[id]} of the smooth trick animation`) : OPEN[id] ? `open: ${OPEN[id]}` : false;
  test(`rider jank ${id}: ${(METRICS.find((m) => m.id === id) || {}).what || (id === 'J10' ? 'even turn rate per frame' : 'the same motion at 30 and 120 fps')}`, { todo }, (tc) => {
    tc.diagnostic(v[id].text);
    assert.ok(v[id].ok, `${id}: ${v[id].text}`);
  });
}
// J11's mean: the plan hoped for it from stage 1, but body-space landmarks are the pose alone, which the rotation
// filter does not touch; the frame-rate dependence is the grab layer's (stage 2)
test('rider jank J11 mean: 30 against 120 fps, mean under 0.5 cm', { todo: DONE_STAGE < 2 ? 'stage 2 of the smooth trick animation' : 'open: the take-off hand-over and the head still depend on the frame rate (mean 0.84 cm)' }, () => {
  assert.ok(v.J11.meanOk, v.J11.text);
});

// ---- FABLE-RIDE-LEAN-AND-FLOW-PLAN (4.2): the ride metrics J17 to J25 on the ground windows ----
// Each row belongs to the plan's stage that makes it hard (RIDE_METRICS[].stage: P1 the lean, P2 the posture, P3
// the hand-overs, P4 the rails, P5 the pipe's walls); a later stage's row is measured and reported as a todo.
// P1 shipped with P2's carve keys and clip weight; P2's ride layer (hips lead, knee load and unweight, chest lead,
// arm lag, head look on the lead spring) completes stage 2: J17b and J8g are hard. P3 (the hand-overs: the ride-out
// carve rolls the board, the ride layer's weights, the slash, the lip pop's fade) makes J20b and J24s hard.
// P4 (rails: the feet swing between the bindings instead of jumping, the stances cross-fade on a spring, the air's
// rate limit starts on at the rail's end with lower caps for 0.4 s) makes J24 hard.
export const RIDE_DONE = 5;
const ride = rideVerdicts(groundReport());
for (const M of RIDE_METRICS) {
  const todo = M.stage > RIDE_DONE ? `stage P${M.stage} of the ride lean and flow plan` : false;
  test(`ride jank ${M.id}: ${M.what}`, { todo }, (tc) => {
    tc.diagnostic(ride[M.id].text);
    assert.ok(ride[M.id].ok, `${M.id}: ${ride[M.id].text} (pass ${M.limit})`);
  });
}
