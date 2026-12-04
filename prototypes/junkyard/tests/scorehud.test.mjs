// Air plan S1 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN 4.5): the score's out events and numbers for the one-multiplier HUD.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../src/sim/score.js';
import { MEDALS } from '../src/config.js';

const rider = { x: NaN, z: NaN, mode: 'AIR' };
const land = (s, tricks) => s.event({ type: 'land', grade: 'CLEAN', airTime: 1, tricks: tricks.map(([name, family, base]) => ({ name, family, base })) }, rider);

test('S1: a new trick name raises the shown multiplier with mult-up NEW TRICK; a repeat does not', () => {
  const s = createScore();
  land(s, [['FS 360', 'spin', 300]]);
  s.out.length = 0;
  land(s, [['BACKFLIP', 'flip', 500]]);
  const up = s.out.filter((o) => o.type === 'mult-up');
  assert.equal(up.length, 1); assert.equal(up[0].why, 'NEW TRICK'); assert.equal(up[0].mult, 1.5);
  s.out.length = 0;
  land(s, [['BACKFLIP', 'flip', 500]]);
  assert.equal(s.out.filter((o) => o.type === 'mult-up').length, 0);
  assert.equal(s.shownMul(), 1.5);
});

test('S1: a feature inside the LINK window rises with FEATURE; the shown multiplier is line x LINK to a half', () => {
  const s = createScore();
  s.event({ type: 'grind', rail: 'R1' }, rider);
  s.step(1, rider);
  s.out.length = 0;
  s.event({ type: 'grind', rail: 'R2' }, rider);
  const up = s.out.find((o) => o.type === 'mult-up');
  assert.equal(up && up.why, 'FEATURE');
  assert.equal(s.shownMul(), Math.round(s.multiplier() * s.linkMul() * 2) / 2);
});

test('S1: run total, medal pace and the finish card lines', () => {
  const s = createScore();
  assert.deepEqual(s.pace(), { medal: 'BRONZE', k: 0 });
  land(s, [['FS 360', 'spin', 300], ['MUTE', 'grab', 200]]);
  assert.equal(s.runTotal(), s.lineTotal());
  const bronze = MEDALS.find(([m]) => m === 'BRONZE')[1];
  assert.ok(Math.abs(s.pace().k - s.runTotal() / bronze) < 1e-9);
  const c = s.finishCard();
  assert.equal(c.tricks, 2); assert.equal(c.different, 2);
  assert.equal(c.bestEntry.name, 'FS 360');
  assert.ok(c.peak >= 1.5);
  assert.match(c.tip, /RAIL/); // spins and grabs were used; no rail
});
