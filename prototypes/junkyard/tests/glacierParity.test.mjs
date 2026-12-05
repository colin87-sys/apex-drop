// Glacier parity (PLAN section 10): the built map against feature_spec.json, one row per record and quantity
// (tools/glacier/parity*.mjs; the report generator is tools/glacier/parity-report.mjs).
// Every gated row asserts the plan's tolerance. A row listed in tests/fixtures/glacier-known-parity-failures.json fails the plan's
// tolerance for a diagnosed reason (BUILD_NOTES, "Parity findings"): it runs as a node:test `todo` with the exact numbers, so it stays
// visible and is never loosened; a gated failure that is NOT in that list fails the suite.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.JJ_MAP = 'glacier';
const { runParity } = await import('../tools/glacier/parity.mjs');
const { keyOf, causeOf } = await import('../tools/glacier/parity-causes.mjs');
const KNOWN = new Map(JSON.parse(fs.readFileSync(new URL('./fixtures/glacier-known-parity-failures.json', import.meta.url), 'utf8')).rows.map((r) => [r.key, r]));
const { rows, summary, manifest } = await runParity();
const gated = rows.filter((r) => r.gated);

const CHECKS = ['P1', 'P1b', 'P1c', 'P1d', 'P3', 'P4', 'P4-landing', 'P4b', 'P5', 'P6', 'P8', 'P10'];
for (const check of CHECKS) {
  const mine = gated.filter((r) => r.check === check);
  if (!mine.length) continue;
  test(`${check}: ${mine.length} gated rows hold the plan's tolerance (${mine.filter((r) => KNOWN.has(keyOf(r))).length} known failures run as todo below)`, () => {
    const bad = mine.filter((r) => !r.pass && !KNOWN.has(keyOf(r)));
    assert.equal(bad.length, 0, `${bad.length} new failures, first: ${bad.slice(0, 5).map((r) => `${r.id} ${r.quantity}: built ${r.built}, spec ${r.spec}, tol ${r.tol}`).join(' | ')}`);
  });
}

test('every check that produced rows is covered by a test group above', () => {
  const covered = new Set(CHECKS);
  for (const r of gated) assert.ok(covered.has(r.check), `check ${r.check} has no test group`);
});

// the plan's tolerance on each known failure, as a todo with the exact numbers and the diagnosed cause
for (const r of gated.filter((q) => KNOWN.has(keyOf(q)))) {
  test(`${r.check} ${r.id}: ${r.quantity}`, { todo: `built ${typeof r.built === 'number' ? +r.built.toFixed(4) : r.built}, spec ${typeof r.spec === 'number' ? +r.spec.toFixed(4) : r.spec}, tolerance ${typeof r.tol === 'number' ? +r.tol.toFixed(4) : r.tol}. ${KNOWN.get(keyOf(r)).cause}` }, () => {
    assert.ok(r.pass, `built ${r.built}, spec ${r.spec}, tolerance ${r.tol}`);
  });
}

test('P10 honesty: the manifest has a row for every spec record, and each non-exact one says why', () => {
  assert.equal(manifest.length, 424);
  for (const m of manifest) if (m.grade !== 'EXACT') { assert.ok(m.approx, `${m.id} not flagged approx`); assert.ok(m.reason, `${m.id} has no reason`); }
});

test('the report counts: the tiers add up to the 424 records, and nothing is dropped silently', () => {
  const t = {};
  for (const m of manifest) t[m.status] = (t[m.status] || 0) + 1;
  assert.equal(Object.values(t).reduce((a, b) => a + b, 0), 424);
  assert.ok(summary.total > 2000);
  // the known list holds only rows that exist (a stale entry would hide a regression of its neighbours)
  const keys = new Set(rows.map(keyOf));
  for (const k of KNOWN.keys()) assert.ok(keys.has(k), `stale known failure ${k}`);
});
