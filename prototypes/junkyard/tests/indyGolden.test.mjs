// The 540 INDY must not change by one bit under the Frozen Wood work (PLAN C0): terrain at 20,000 points, layout hashes and a seeded ride, recorded on the code before it (tests/fixtures/indy540-golden.json).
// Re-recorded after the merge of the 540 INDY branch, latest c5f5cea RL05-RL06 rail fix (claude/project-thread-58657d: stacked ceilings, kicker and edge paint, hop-on audit): the fixture is that branch tip's 540 INDY, and the merged tree was verified bit-identical to it, so the Frozen Wood work adds no change.
// Re-recorded on the merge of the integration branch into the feel pass (claude/project-thread-7p3xxf): only the seeded ride
// moves (terrain and every list hash are unchanged), by the feel pass's S1, L1 and S2; with them switched off the merged tree
// gives the previous fixture bit for bit, and SIM.WORLD_RATE 1 against sqrt(10 / 15) changes nothing.
// Re-recorded for AJ2 over the big X (build.js clearTables): only KICKERS (AJ2's design speed 19.6 -> 25.7 and its `clear` record) and the seeded ride (the main line over the X's crossing) move.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

test('indy540 golden: terrain, RAILS / KICKERS / COLLIDERS / MANIFEST hashes and the seeded ride are bit-identical to the pre-Frozen-Wood code', () => {
  const want = JSON.parse(fs.readFileSync(new URL('./fixtures/indy540-golden.json', import.meta.url), 'utf8'));
  const out = execFileSync(process.execPath, [new URL('../tools/realmap/golden.mjs', import.meta.url).pathname, '--map', 'indy540'], { maxBuffer: 1 << 24 }).toString();
  assert.deepEqual(JSON.parse(out), want);
});
