// 540 INDY, REVIEW_C 4 and fixes 1, 2, 7: every rail locks from a good line and slides to its end, the nearest rail wins, a rider well off the line rides snow, neighbours transfer.
// Runs tools/realmap/rail-audit.mjs (the real createRider, about 20 s) and reads its summary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dir = mkdtempSync(path.join(tmpdir(), 'rail-audit-'));
const out = path.join(dir, 'audit.json');
execFileSync('node', [path.join(root, 'tools/realmap/rail-audit.mjs'), root, out], { env: { ...process.env, JJ_MAP: 'indy540' }, stdio: 'pipe', maxBuffer: 1 << 26, timeout: 300000 });
const A = JSON.parse(readFileSync(out, 'utf8'));
const S = A.summary;

test('every rail locks from a good line: 85 % of 1700 trials (the play layer off was 40 %), and slides to its end', () => {
  assert.ok(S.lockTrials > 1500);
  assert.ok(S.lockPct >= 85, `lock ${S.lockPct}`);
  assert.ok(S.fullPct >= 84, `full slide ${S.fullPct}`);
});

test('every rail end that has a rideable approach locks at 95 % or more of its trials; the only exceptions are named, with their reasons', () => {
  // RL05b: the downhill end of RL05, whose only approach runs through RL06 (the nearest rail wins: correct). RL06a: reached through RL05 (transfer). RL24b and RL25b: uphill from the low end, too slow at 9 to 17 m/s.
  // RL09b and RL10a: a third to a half of the 54 lines per end do not lock (v 17 m/s, or a hop that meets the side of BX5 first): the rails lock from the other lines.
  const allowed = new Set(['RL05b', 'RL06a', 'RL24b', 'RL25b', 'RL09b', 'RL10a']);
  const bad = S.railEndsBelow95.map((s) => s.split(':')[0]).filter((id) => !allowed.has(id));
  assert.deepEqual(bad, []);
  const by = Object.fromEntries(A.lock.map((r) => [r.id + r.end, r]));
  for (const id of ['RL08a', 'RL13b', 'RL24a', 'RL25a']) assert.equal(by[id].lock > 0 && by[id].full, by[id].lock, `${id}: every lock slides to the end (the stuck guard no longer kills a grind under a roof)`);
});

test('the nearest rail to the line always wins: every trial right, none wrong', () => {
  assert.equal(S.chooseWrong, 0);
  assert.equal(S.chooseRight, S.chooseTrials);
  assert.ok(S.chooseTrials >= 200);
});

test('a rider off the line rides snow: locks at 3 m are the "somewhat close" ones; from 5 m and more they are rare, and 25 degrees off locks nothing', () => {
  const c = S.offByCase, n = (k) => c[k][0], l = (k) => c[k][1];
  for (const k of ['5/0', '-5/0', '8/0', '-8/0']) assert.ok(l(k) <= 0.15 * n(k), `${k}: ${l(k)} of ${n(k)}`); // (the few that lock are lines that really run onto a neighbour rail: RL24/RL25 are 8 m apart)
  for (const k of ['0/25', '0/-25']) assert.equal(l(k), 0, k);
  assert.ok(l('3/0') + l('-3/0') < n('3/0') + n('-3/0')); // some 3 m lines ride snow
});

test('transfers: RL05 to RL06 with no input; RL11 to RL14 and RL15, 2.8 m to the side, with the steer held at the hop', () => {
  const row = (a, b) => A.xfer.find((r) => r.from === a && r.to === b);
  assert.ok(row('RL05a', 'RL06').either > 0);
  assert.equal(row('RL11a', 'RL14').either, 0, 'with no steer it cannot be made');
  assert.ok(row('RL11a', 'RL14').steered > 0 && row('RL11a', 'RL15').steered > 0);
  assert.ok(S.xferPairsSteered >= 8, `${S.xferPairsSteered} of ${S.xferPairs} pairs`);
});
