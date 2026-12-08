// The trick layer's rows (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN 6.3): J35 to J48 on the TRICK_NAMES scenarios (tests/trickJank.mjs). Each row
// belongs to the stage that makes it hard (TRICK_METRICS[].stage: T2 the head, T3 the landing, T4 the rotation, T5 the grabs, T6 the
// take-off); a later stage's row is measured and reported as a todo, so today's numbers show in the diagnostics. J45, J47 and J48
// need the layer itself and are not measured yet.
import test from 'node:test';
import { trickVerdicts, TRICK_METRICS } from './trickJank.mjs';
import assert from 'node:assert/strict';
import { POSEANIM as _POSEANIM } from '../src/config.js';
// rider animation overhaul: these rows measure the old clip animator and its layers (still shown by ANIM: OLD and wherever
// the pose animator falls back); the pose animator has its own gates in tests/poseAnim.test.mjs
_POSEANIM.ON = false;

export const TRICK_DONE = 4;
const v = trickVerdicts();
for (const M of TRICK_METRICS) {
  const todo = !M.value ? 'measured from the stage that builds it' : M.stage > TRICK_DONE ? `stage T${M.stage} of the trick layer` : false;
  test(`trick ${M.id}: ${M.what}`, { todo }, (tc) => {
    tc.diagnostic(`${v[M.id].text}   (today per the plan: ${M.before}; pass ${M.limit})`);
    assert.ok(v[M.id].ok, `${M.id}: ${v[M.id].text} (pass ${M.limit})`);
  });
}
