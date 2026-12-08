// The Glacier must not change by one bit under the map-3 work (PLAN C0): terrain at 20,000 points, hashes of the layout lists and the seed-1 fall ride,
// recorded on the code before any map-3 edit (tests/fixtures/glacier-golden.json).
// Re-recorded after the merge of the backcountry flow (PR 180, branch claude/project-thread-ovek33): that work changes the Glacier on purpose (region, line V, capsule rails, capture rule, natural hits). The fixture is the Glacier of the backcountry branch tip, and the merged tree was verified bit-identical to it, so the Frozen Wood work adds no change.
// Re-recorded on the merge of that branch into the feel pass (claude/project-thread-7p3xxf): only the seed-1 fall ride moves
// (terrain and every list hash are unchanged): clean landings keep their speed (S1), CLEAN to 45 degrees and SLOPPY_COST on
// SKETCHY only (L1), a park rail gives back its lock speed (S2). With those switched off (AIR.LAND_KEEP and GRIND.KEEP false,
// CLEAN_E 0.35, the old rotation cost) the merged tree gives the previous fixture bit for bit; SIM.WORLD_RATE 1 against
// sqrt(10 / 15) changes nothing (the world clock is not in the simulation).
// Re-recorded on the landing pass: only the seed-1 fall ride moves (115.55 -> 115.025 s; terrain and every list hash are
// unchanged), from the landing assist (AIR.ASSIST); with AIR.ASSIST.ON false the tree gives the previous fixture.
// Re-recorded on the ground hug (RIDE.HUG): only the seed-1 fall ride moves (115.025 -> 112.383 s, 43 -> 30 take-offs, the
// same 5 feature landings, 0 respawns; terrain and every list hash are unchanged); with JJ_GLACIER_HUG=0 the tree gives the
// previous fixture bit for bit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

test('glacier golden: terrain, RAILS / KICKERS / COLLIDERS / MANIFEST hashes and the seed-1 fall ride are bit-identical to the pre-map-3 code', () => {
  const want = JSON.parse(fs.readFileSync(new URL('./fixtures/glacier-golden.json', import.meta.url), 'utf8'));
  const out = execFileSync(process.execPath, [new URL('../tools/realmap/glacier-golden.mjs', import.meta.url).pathname], { env: { ...process.env, JJ_MAP: 'glacier' }, maxBuffer: 1 << 24 }).toString();
  assert.deepEqual(JSON.parse(out), want);
});
