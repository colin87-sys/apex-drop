// Map 1 must not change by one bit under the glacier work (PLAN step 0 and R6): 20,000 fixed points of groundAt, snowAt and
// featureDistance, and three 300 s autopilot rides, hashed on the code before the glacier work (tests/fixtures/map1-golden.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

test('map 1 golden: terrain at 20,000 points and three seeded rides are bit-identical to the pre-glacier code', () => {
  const want = JSON.parse(fs.readFileSync(new URL('./fixtures/map1-golden.json', import.meta.url), 'utf8'));
  const out = execFileSync(process.execPath, [new URL('../tools/glacier/map1-golden.mjs', import.meta.url).pathname], { env: { ...process.env, JJ_MAP: 'junkyard' }, maxBuffer: 1 << 24 }).toString();
  assert.deepEqual(JSON.parse(out), want);
});
