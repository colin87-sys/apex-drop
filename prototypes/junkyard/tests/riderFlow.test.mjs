// The flow layer's rows (FABLE-FLOW-LAYER-PORT-PLAN 3.3): J27 to J33 on the flow windows of tests/jank.mjs. Each row
// belongs to the stage that makes it hard (FLOW_METRICS[].stage: F2 the landing, F3 the pop); a later stage's row is
// measured and reported as a todo, so the numbers of "today" show in the diagnostics. J26 (the body is where the
// layer says) and J32 (the gates) need the layer itself and come with it (stage F1 and F2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { flowVerdicts, FLOW_METRICS } from './jank.mjs';

export const FLOW_DONE = 1;
const v = flowVerdicts();
for (const M of FLOW_METRICS) {
  const todo = M.stage > FLOW_DONE ? `stage F${M.stage} of the flow layer port` : false;
  test(`flow ${M.id}: ${M.what}`, { todo }, (tc) => {
    tc.diagnostic(v[M.id].text);
    assert.ok(v[M.id].ok, `${M.id}: ${v[M.id].text} (pass ${M.limit})`);
  });
}
