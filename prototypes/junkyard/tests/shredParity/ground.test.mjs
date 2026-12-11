// Shredders parity, the ground, the pop, the landing, the whole Peak Park line and the body (tools/shredParity/measure.mjs; table: node tools/shredParity/measure.mjs).
// coin (11 Dec): every relevant move is checked against Shredders; a move that does not match is wrong. A row that passes must keep passing. A row in
// data/knownFail.json is a move not yet matched: it is listed as a todo with what we measure against what Shredders does, and comes off the list when
// its batch lands (movement-port/PLAN.md). The air's own rows are in air.test.mjs (the trick rebuild).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
process.env.JJ_MAP = 'threelines';
const M = await import('../../tools/shredParity/measure.mjs');
const KNOWN = new Set(JSON.parse(fs.readFileSync(new URL('./data/knownFail.json', import.meta.url))));
const rows = M.rows();

for (const r of rows) {
  const name = `${r.id} ${r.move} [${r.kind}, ${r.source}]: ours ${r.ours}, Shredders ${r.ref}`;
  if (KNOWN.has(r.id) && !r.pass) test(name, { todo: r.note || 'not matched yet' }, () => assert.fail('not matched yet'));
  else test(name, () => assert.ok(r.pass, `${r.id} no longer matches Shredders: ours ${r.ours}, Shredders ${r.ref}`));
}
test('every known failure still exists as a row', () => { for (const id of KNOWN) assert.ok(rows.some((r) => r.id === id), id); });
