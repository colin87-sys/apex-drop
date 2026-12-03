// The boss jump readout (src/ui/jumpReadout.js): what picked the tier, from the sim's own record.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readoutLines } from '../src/ui/jumpReadout.js';
import { rideBoss } from './lib/boss-ride.mjs';

test('jump-readout: the sim records speed, pop and nitro at every boss launch', () => {
  for (const [ratio, pop, tier] of [[1.12, true, 'LEGEND'], [1.12, false, 'PRO'], [1.05, true, 'PRO']]) {
    const r = rideBoss('board', 9, ratio, pop, 1337, { cache: false });
    const ev = r.events.find((e) => e.type === 'bossLaunch');
    assert.equal(ev.tier, tier);
    const lines = readoutLines(ev.readout);
    assert.ok(lines[0].startsWith(tier === 'LEGEND' ? 'LEGEND' : 'PRO'), lines.join(' | '));
    assert.ok(lines[1].startsWith(ratio >= 1.09 ? '✓ Speed' : '✗ Speed'), lines[1]);
    assert.ok(lines[2].startsWith(pop ? '✓ Pop' : '✗'), lines[2]);
  }
});

test('jump-readout: a pop too early on the ramp says so', () => {
  const lines = readoutLines({ ratio: 1.12, need: { ROOKIE: 0.93, PRO: 1.01, LEGEND: 1.09 }, perfect: false, tier: 'PRO', pop: { before: 35, secs: 0.8 }, popWindow: 23, boosting: true, boostHeld: true, boostLeft: 0.4, boostOffSecs: null });
  assert.match(lines[2], /too early: 35 m/);
  const l2 = readoutLines({ ratio: 1.05, need: { ROOKIE: 0.93, PRO: 1.01, LEGEND: 1.09 }, perfect: true, tier: 'PRO', pop: { before: 10, secs: 0.2 }, popWindow: 23, boosting: false, boostHeld: false, boostLeft: 0.5, boostOffSecs: 0.6 });
  assert.match(l2[3], /stopped 0.6 s before/);
});
