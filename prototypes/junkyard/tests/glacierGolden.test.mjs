// The Glacier must not change by one bit under the map-3 work (PLAN C0): terrain at 20,000 points, hashes of the layout lists and the seed-1 fall ride,
// recorded on the code before any map-3 edit (tests/fixtures/glacier-golden.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

test('glacier golden: terrain, RAILS / KICKERS / COLLIDERS / MANIFEST hashes and the seed-1 fall ride are bit-identical to the pre-map-3 code', () => {
  const want = JSON.parse(fs.readFileSync(new URL('./fixtures/glacier-golden.json', import.meta.url), 'utf8'));
  const out = execFileSync(process.execPath, [new URL('../tools/realmap/glacier-golden.mjs', import.meta.url).pathname], { env: { ...process.env, JJ_MAP: 'glacier' }, maxBuffer: 1 << 24 }).toString();
  assert.deepEqual(JSON.parse(out), want);
});
