// 540 INDY hop-on audit (tools/realmap/hop-audit.mjs + rail-audit.mjs, the real createRider): the 118 rideable records of the spec.
//   kickers (16 PK, AJ1, AJ2, JUMP1): take off near the lip and land, no respawn, from the run-in.
//   surfaces (14 SNOW, 6 BRIDGE, QP, PANEL, 3 STAIR, 9 BOX, BIGX, BALL, 24 PILLOW, 10 ROCK): ridden onto from a sensible line (see the tool's header).
//   rails (29): lock and slide from some line.
// About 2 minutes on 4 cores (4 shards in parallel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dir = mkdtempSync(path.join(tmpdir(), 'hop-audit-'));
const env = { ...process.env, JJ_MAP: 'indy540', HOP_LINES: '60', HOP_MS: '1000000000' };
const run = (tool, name, extra = {}) => new Promise((resolve, reject) => {
  const f = path.join(dir, name);
  execFile('node', [path.join(root, 'tools/realmap', tool), root, f], { env: { ...env, ...extra }, maxBuffer: 1 << 26, timeout: 1200000 }, (e) => (e ? reject(e) : resolve(JSON.parse(readFileSync(f, 'utf8')))));
});
// the surfaces and kickers in 4 shards side by side, and the rail audit
const [R, ...shards] = await Promise.all([run('rail-audit.mjs', 'rail.json'), ...[0, 1, 2, 3].map((i) => run('hop-audit.mjs', `hop${i}.json`, { HOP_SHARD: `${i}/4` }))]);
const H = { kickers: shards.flatMap((h) => h.kickers), surfaces: shards.flatMap((h) => h.surfaces) };
H.summary = { failedSurfaces: H.surfaces.filter((s) => !s.ok).map((s) => s.id), tall: H.surfaces.filter((s) => s.tall && s.ok).map((s) => s.id).sort() };
const S = Object.fromEntries(H.surfaces.map((s) => [s.id, s]));
const cls = (re) => H.surfaces.filter((s) => re.test(s.id));

test('all 19 kickers take off near the lip and land with no respawn', () => {
  assert.equal(H.kickers.length, 19);
  assert.deepEqual(H.kickers.filter((k) => !k.ok).map((k) => k.id), []);
});

test('every surface class can be ridden onto or, for a tall top, ridden into cleanly', () => {
  assert.equal(H.surfaces.length, 70);
  for (const [name, re, n] of [['SNOW', /^SN-/, 14], ['BRIDGE', /^BR/, 6], ['QP', /^QP/, 1], ['PANEL', /^PANEL/, 1], ['STAIR', /^ST/, 3], ['BOX', /^BX/, 9], ['BIGX', /^BIGX/, 1], ['BALL', /^BALL/, 1], ['PILLOW', /^PL/, 24], ['ROCK', /^RK/, 10]]) assert.equal(cls(re).length, n, name);
  assert.deepEqual(H.summary.failedSurfaces, []);
  // the tall obstacles (no ground line or drop-in stays on the top; the line is ridden into from 8 headings without a respawn or a stall): BIGX1 (two 39 degree slabs, the low edge 1.6 m over the snow behind an undercut),
  // with the PhysX-cooked hulls: PL04 and PL14 (pillows whose cooked rims stand steep over the snow) and the rocks RK01, RK02, RK04, RK05, RK08, RK09, RK10 (10 to 19 m, near-vertical rims)
  assert.deepEqual(H.summary.tall, ['BIGX1', 'PL04', 'PL14', 'RK01', 'RK02', 'RK04', 'RK05', 'RK08', 'RK09', 'RK10']);
  for (const s of H.surfaces) if (s.tall) assert.equal(s.tall.bad, 0, s.id);
});

test('a grind on a carried rail counts as riding a box, a stair or the panel only; everything else is ridden on its own top', () => {
  for (const s of H.surfaces) if (s.first?.viaRail) assert.match(s.id, /^(BX|ST|PANEL)/, s.id);
  for (const id of ['SN-Z1P1', 'BR1', 'QP1', 'PL01', 'RK03']) assert.ok(S[id].ok && !S[id].first?.viaRail, id);
});

test('every rail locks and slides to its end from some line (RL06 is entered from RL05, which lies on its line: the grind carries on across the joint)', () => {
  const by = {};
  for (const r of R.lock) (by[r.id] ||= []).push(r);
  assert.equal(Object.keys(by).length, 29);
  const none = Object.entries(by).filter(([, v]) => !v.some((r) => r.lock > 0 && r.full > 0)).map(([k]) => k);
  assert.deepEqual(none, ['RL06']);
  const x = R.xfer.find((t) => t.from === 'RL05a' && t.to === 'RL06');
  assert.ok(x && x.either === x.n);
});
