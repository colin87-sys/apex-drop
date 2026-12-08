// Glacier's own medal thresholds (config MEDALS' rule: the main line's autopilot showcase at about 1.44 x GOLD, as on map 1).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'glacier';
const L = await import('../src/park/layout.js');

test('medals: Glacier has its own thresholds, and the score reads them', async () => {
  const { createScore } = await import('../src/sim/score.js');
  assert.deepEqual(L.PARAMS.medals, [['GOLD', 740000], ['SILVER', 370000], ['BRONZE', 148000]]);
  const s = createScore();
  s.run.banked = 400000; // a run that was short of map 1's BRONZE
  assert.equal(s.pace().medal, 'GOLD'); // past SILVER here: the next medal is GOLD
});
