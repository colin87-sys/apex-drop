// Glacier look PR 8: the scenery trees are render only and stand outside the playable region (+ 6 m). The glacier golden test (glacierGolden.test.mjs) already pins the COLLIDERS hash.
process.env.JJ_MAP = 'glacier';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { groundAt } = await import('../src/park/terrain.js');
const L = await import('../src/park/layout.js');
const { regionAt } = await import('../src/park/layout/glacier/play.js');
const { COLLIDERS } = await import('../src/park/colliders.js');

const trees = L.EDGE_TREE_PLANTER(groundAt, [...L.TREES, ...L.FOREST]);

test('600 to 900 scenery trees, firs and birches, none solid, deterministic', () => {
  assert.ok(trees.length >= 600 && trees.length <= 900, `count ${trees.length}`);
  assert.ok(trees.every((t) => !t.solid && (t.kind === 'fir' || t.kind === 'birch') && Number.isFinite(t.px + t.pz + t.scale + t.rot)));
  assert.ok(trees.some((t) => t.kind === 'fir') && trees.some((t) => t.kind === 'birch'));
  assert.deepEqual(L.EDGE_TREE_PLANTER(groundAt, [...L.TREES, ...L.FOREST]), trees);
});

test('every scenery tree is outside the playable region by at least 6 m', () => {
  const reg = [0, 0];
  for (const t of trees) {
    for (const dz of [0, -6, 6]) {
      regionAt(t.pz + dz, reg);
      const gap = Math.min(Math.abs(t.px - reg[0]), Math.abs(t.px - reg[1]));
      assert.ok(t.px < reg[0] || t.px > reg[1], `tree ${t.px},${t.pz} inside the region at dz ${dz}`);
      assert.ok(gap >= 4, `tree ${t.px},${t.pz} only ${gap.toFixed(1)} m from the region edge at dz ${dz}`);
    }
    regionAt(t.pz, reg);
    assert.ok(Math.min(Math.abs(t.px - reg[0]), Math.abs(t.px - reg[1])) >= 6, `tree ${t.px},${t.pz} within 6 m of the region`);
  }
});

test('the scenery is not a collider and not in FOREST: colliders.js and the sim never read it', () => {
  for (const f of ['../src/park/colliders.js', '../src/sim/rider.js', '../src/sim/predict.js']) assert.ok(!/glacier\/scenery|EDGE_TREE|plantEdgeTrees/.test(fs.readFileSync(new URL(f, import.meta.url), 'utf8')), f);
  const key = (t) => `${t.px},${t.pz}`;
  const forest = new Set(L.FOREST.map(key));
  assert.ok(trees.every((t) => !forest.has(key(t))));
  assert.ok(!COLLIDERS.some((c) => /EDGE|scenery/i.test(c.name || '')));
});
