// Glacier look review pass 2: the tree stands beside the run lines are solid, stay off every run line, jump corridor and rail, and stay inside the
// playable region. Re-recorded glacier golden (tests/fixtures/glacier-golden.json): COLLIDERS gains exactly these trunks, nothing else changes.
process.env.JJ_MAP = 'glacier';
import test from 'node:test';
import assert from 'node:assert/strict';
const L = await import('../src/park/layout.js');
const { signedDistToLine, LINESIDE } = await import('../src/park/layout/glacier/glade.js');
const { regionAt } = await import('../src/park/layout/glacier/play.js');
const { COLLIDERS } = await import('../src/park/colliders.js');
const T = L.LINESIDE_TREES;

test('line-side stands: 120 to 400 solid firs and birches, deterministic', () => {
  assert.ok(T.length >= 120 && T.length <= LINESIDE.max, `${T.length}`);
  assert.ok(T.every((t) => t.solid && (t.kind === 'fir' || t.kind === 'birch')));
});

test('clear of every run line by 13 m, of every rail by 12 m, inside the playable region', () => {
  const reg = [0, 0];
  for (const t of T) {
    for (const ln of Object.values(L.LINES)) assert.ok(Math.abs(signedDistToLine(ln, t.px, t.pz)) >= LINESIDE.lineClear, `${t.px},${t.pz}`);
    for (const r of L.RAILS) assert.ok(Math.abs(signedDistToLine(r.pts.map((q) => [q[0], q[1]]), t.px, t.pz)) >= 12, `${t.px},${t.pz} by a rail`);
    regionAt(t.pz, reg); assert.ok(t.px > reg[0] && t.px < reg[1]);
  }
});

test('every line-side tree has a trunk collider', () => {
  const trunks = new Set(COLLIDERS.filter((c) => c.name === 'Tree' || /^TREE@/.test(c.id || '')).map((c) => c.id));
  for (const t of T) assert.ok(trunks.has(`TREE@${t.px.toFixed(0)},${t.pz.toFixed(0)}`), `${t.px},${t.pz}`);
});
