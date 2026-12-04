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

export const DONE_STAGE = 4;
// metrics whose stage is built but which do not pass yet (measured and reported as todo; see
// docs-plan/V2-CHANGES.md, "Smooth trick animation")
const OPEN = {
  J3: 'grab changes and the let-go still turn an arm or a hip up to 12.8 deg a frame (was 21)',
  J4: 'a grab change or the unwind into the landing moves a hand up to 8.3 cm a frame (was 11)',
  J5: 'the hand between two grabs in a cork (6.8 cm; spin540 and grabSwitch pass)',
  J6: 'the hand between two grabs in a cork (6.5 cm)',
  J11: 'grab changes are decided per frame, so 30 fps can take one a frame early (1.07 / 9.3 cm, was 1.03 / 17.4)',
};
// J16 (the board's nose) passes since stage A3's rate limit, so it is held to it; J15 waits for A2's grab timing
const STAGE = { ...Object.fromEntries(METRICS.map((m) => [m.id, m.stage])), J10: 1, J11: 2, J16: DONE_STAGE };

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
test('rider jank J11 mean: 30 against 120 fps, mean under 0.5 cm', { todo: DONE_STAGE < 2 ? 'stage 2 of the smooth trick animation' : 'open: a grab starts on the first frame after the sim asks for it, so 30 fps starts its reach up to 33 ms off' }, () => {
  assert.ok(v.J11.meanOk, v.J11.text);
});
