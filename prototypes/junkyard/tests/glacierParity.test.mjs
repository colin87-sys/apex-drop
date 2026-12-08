// Glacier parity (PLAN section 10, revision 3 keys): the built map against feature_spec.json, one row per record and quantity
// (tools/glacier/parity*.mjs; the report generator is tools/glacier/parity-report.mjs).
// Every gated row asserts the plan's tolerance. A row listed in tests/fixtures/glacier-known-parity-failures.json fails the plan's
// tolerance because of the spec's own reference (each carries its reason): it runs as a node:test `todo` with the exact numbers, so it
// stays visible and is never loosened. A gated failure that is NOT in that list fails the suite.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.JJ_MAP = 'glacier';
process.env.JJ_GLACIER_OPEN = '0'; // parity is of the faithful data: the 24 snow fences exist there (the playable map removes them: perimeter only)
process.env.JJ_GLACIER_HARD = '0';
const { runParity } = await import('../tools/glacier/parity.mjs');
const keyOf = (r) => `${r.check}|${r.id}|${r.quantity}`;
const KNOWN = new Map(JSON.parse(fs.readFileSync(new URL('./fixtures/glacier-known-parity-failures.json', import.meta.url), 'utf8')).rows.map((r) => [r.key, r]));
const { rows, summary, manifest, overlay } = await runParity();
const gated = rows.filter((r) => r.gated);

const CHECKS = ['P1', 'P1b', 'P1c', 'P1d', 'P1e', 'P2', 'P3', 'P4', 'P4c', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10'];
for (const check of CHECKS) {
  const mine = gated.filter((r) => r.check === check);
  test(`${check}: ${mine.length} gated rows hold the plan's tolerance (${mine.filter((r) => KNOWN.has(keyOf(r))).length} known run as todo below)`, () => {
    assert.ok(mine.length > 0, `no rows for ${check}`);
    const bad = mine.filter((r) => !r.pass && !KNOWN.has(keyOf(r)));
    assert.equal(bad.length, 0, `${bad.length} new failures, first: ${bad.slice(0, 5).map((r) => `${r.id} ${r.quantity}: built ${r.built}, spec ${r.spec}, tol ${r.tol}`).join(' | ')}`);
  });
}

test('every check that produced rows is covered by a test group above', () => {
  const covered = new Set(CHECKS);
  for (const r of rows) assert.ok(covered.has(r.check), `check ${r.check} has no test group`);
});

// the plan's tolerance on each known failure, as a todo with the exact numbers and the cause
for (const r of gated.filter((q) => KNOWN.has(keyOf(q)))) {
  const n = (v) => (typeof v === 'number' ? +v.toFixed(4) : v);
  test(`${r.check} ${r.id}: ${r.quantity}`, { todo: `built ${n(r.built)}, spec ${n(r.spec)}, tolerance ${n(r.tol)}. ${KNOWN.get(keyOf(r)).reason}` }, () => {
    assert.ok(r.pass, `built ${r.built}, spec ${r.spec}, tolerance ${r.tol}`);
  });
}

test('the known list holds only live failures with a reason (a stale entry would hide a regression)', () => {
  const keys = new Set(rows.filter((r) => r.gated && !r.pass).map(keyOf));
  for (const [k, v] of KNOWN) { assert.ok(keys.has(k), `stale known failure ${k}`); assert.ok(v.reason && v.reason.length > 40, `${k} has no reason`); }
  assert.equal(KNOWN.size, keys.size);
});

test('P10 honesty: a row per spec record, tiers 372/17/72 by the spec grade, and every regrade or approximation says why', () => {
  assert.equal(manifest.length, 461);
  const t = { EXACT: 0, DERIVED: 0, 'POSITION-ONLY': 0 };
  for (const m of manifest) t[m.specGrade]++;
  assert.deepEqual(t, { EXACT: 372, DERIVED: 17, 'POSITION-ONLY': 72 });
  for (const m of manifest) if (m.grade !== 'EXACT' || m.grade !== m.specGrade) { assert.ok(m.approx, `${m.id} not flagged approx`); assert.ok(m.reason, `${m.id} has no reason`); }
  assert.ok(summary.total > 2000);
});

test('P7 overlay: the hillshade difference is within 1 of 255 and every footprint overlaps at IoU >= 0.98', () => {
  assert.ok(overlay.mad <= 1, `mad ${overlay.mad}`);
  assert.ok(overlay.ious.length > 100);
  for (const q of overlay.ious) assert.ok(q.iou >= 0.98, `${q.id} iou ${q.iou}`);
});
