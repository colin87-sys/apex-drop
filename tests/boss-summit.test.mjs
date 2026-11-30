// Boss jumps, The Summit (THE DROP, ERUPTION; TORII RUN belongs to its own thread): this arena's own tests (plans/boss-jumps/briefs).
// Shared contracts live in tests/boss.test.mjs; only this arena's build thread edits this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideBoss } from './lib/boss-ride.mjs';

test('boss-summit: placeholder, the arena jumps launch and land', () => {
  for (const n of [8, 12]) {
    const r = rideBoss('board', n, 1.04, false);
    assert.equal(r.last.tier, 'PRO', `#${n}`);
  }
});
