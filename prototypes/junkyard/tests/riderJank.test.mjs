// The rider jank report as tests (FABLE-ANIM-ASSESSMENT.md, "Stage 0"): the 14 smoothness metrics J1 to J14 on
// scripted airs, run through the same rider frame the game draws (src/render/riderFrame.js). The engine is
// tests/jank.mjs; `node tools/rider-jank.mjs` prints the same numbers as a table.
//
// Each metric belongs to the build stage that fixes it (METRICS[].stage). A metric whose stage is later than
// DONE_STAGE runs as a node:test `todo`: it is measured and reported, its failure does not fail the suite. Each
// stage raises DONE_STAGE, so from then on its metrics must pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fullReport, verdicts, METRICS } from './jank.mjs';

export const DONE_STAGE = 1;
const STAGE = { ...Object.fromEntries(METRICS.map((m) => [m.id, m.stage])), J10: 1, J11: 2 };

const rep = fullReport();
const v = verdicts(rep);
for (const id of ['J1', 'J2', 'J3', 'J4', 'J5', 'J6', 'J7', 'J8', 'J9', 'J10', 'J11', 'J12', 'J13', 'J14']) {
  const todo = STAGE[id] > DONE_STAGE ? `stage ${STAGE[id]} of the smooth trick animation` : false;
  test(`rider jank ${id}: ${(METRICS.find((m) => m.id === id) || {}).what || (id === 'J10' ? 'even turn rate per frame' : 'the same motion at 30 and 120 fps')}`, { todo }, (tc) => {
    tc.diagnostic(v[id].text);
    assert.ok(v[id].ok, `${id}: ${v[id].text}`);
  });
}
// J11's mean: the plan hoped for it from stage 1, but body-space landmarks are the pose alone, which the rotation
// filter does not touch; the frame-rate dependence is the grab layer's (stage 2)
test('rider jank J11 mean: 30 against 120 fps, mean under 0.5 cm', { todo: DONE_STAGE < 2 ? 'stage 2 of the smooth trick animation' : false }, () => {
  assert.ok(v.J11.meanOk, v.J11.text);
});
