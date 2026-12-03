// Kicker clusters (FABLE-FEATURE-PLAN 3.1 and 3.5; layout/field.js `cluster`): kickers side by side that touch, each
// with its own height, length and lip angle. Stage A1, the primitive, on the fixture (tests/fixtures/
// cluster-fixture.js) on the bare lane, so no park feature is in the way and the park itself is unchanged:
// 1. Shape: members are contiguous on whole metres, 2 to 5, inside the limits; the helper refuses bad clusters.
//    The ground just inside both sides of each seam is each member's own height (no bleed, no gap of plain snow).
// - Footprints: one group per cluster, which also takes in a feature grouped with a member.
// - Render: the seam walls cover every seam where the members' heights differ.
// Stage A2 (the sim: naming, seam walls, governor and magnet rules) adds tests 2, 3, 5, 6 and 7 here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIXTURE_KICKERS } from './fixtures/cluster-fixture.js';
import { cluster, CLUSTER_LIMITS } from '../src/park/layout/field.js';

process.env.JJ_BARE_LANE = '1';
globalThis.JJ_FIXTURE_KICKERS = FIXTURE_KICKERS;
const L = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const FOOTPRINTS_MOD = await import('../src/park/footprints.js');
const { FOOTPRINTS } = FOOTPRINTS_MOD;
const { kickerSpan } = L;

const CLUSTERS = {};
for (const k of L.KICKERS) if (k.cluster) (CLUSTERS[k.cluster] ||= []).push(k);
for (const ms of Object.values(CLUSTERS)) ms.sort((a, b) => a.slot - b.slot);

test('cluster: the fixture is in the layout, and only on the bare lane', () => {
  assert.deepEqual(Object.keys(CLUSTERS).sort(), ['FXFAN', 'FXHIP']);
  assert.equal(L.KICKERS.filter((k) => k.cluster).length, 7);
});

test('cluster 1: members are contiguous on whole metres, inside the limits, with different launches', () => {
  const bad = [];
  for (const [id, ms] of Object.entries(CLUSTERS)) {
    if (ms.length < CLUSTER_LIMITS.MIN || ms.length > CLUSTER_LIMITS.MAX) bad.push(`${id}: ${ms.length} members`);
    ms.forEach((k, i) => {
      if (k.e0 !== Math.round(k.e0) || k.e1 !== Math.round(k.e1)) bad.push(`${k.id}: edges ${k.e0}, ${k.e1} not on whole metres`);
      if (k.e1 - k.e0 !== k.W) bad.push(`${k.id}: edges ${k.e0} to ${k.e1} for W ${k.W}`);
      if (k.seamL !== i > 0 || k.seamR !== i < ms.length - 1) bad.push(`${k.id}: seams ${k.seamL} ${k.seamR}`);
      if (k.group !== id || k.of !== ms.length || k.slot !== i) bad.push(`${k.id}: group ${k.group}, slot ${k.slot} of ${k.of}`);
      if (!k.rot && Math.abs(k.c[0] - (k.e0 + k.e1) / 2) > 1e-9) bad.push(`${k.id}: centre ${k.c[0]} off its strip`);
      if (i > 0 && ms[i - 1].e1 !== k.e0) bad.push(`${ms[i - 1].id} | ${k.id}: ${k.e0 - ms[i - 1].e1} m apart`);
    });
    if (new Set(ms.map((k) => `${k.H}/${k.lip}`)).size < 2) bad.push(`${id}: every member launches the same`);
  }
  assert.deepEqual(bad, []);
});

test('cluster 1: a turned outer member pivots about its inner lip corner (the seam is closed at the lip)', () => {
  const { rotFrame, toWorldFrame } = FOOTPRINTS_MOD;
  for (const k of L.KICKERS.filter((q) => q.cluster && q.rot)) {
    const inner = k.slot === 0 ? k.c[0] + k.W / 2 : k.c[0] - k.W / 2;
    const w = toWorldFrame(rotFrame(k), inner, k.c[1]);
    const lipRow = CLUSTERS[k.cluster].find((q) => !q.rot && !q.dz).c[1];
    assert.ok(Math.abs(w[0] - (k.slot === 0 ? k.e1 : k.e0)) < 1e-9 && Math.abs(w[1] - lipRow) < 1e-9, `${k.id}: inner corner at (${w[0]}, ${w[1]})`);
  }
});

test('cluster 1: the helper refuses clusters outside the limits', () => {
  const m = (id, o = {}) => ({ id, W: 6, H: 1.2, L: 6, lip: 18, ...o });
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a')]), /1 members/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a'), m('b'), m('c'), m('d'), m('e'), m('f')]), /6 members/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a', { W: 3 }), m('b')]), /W 3/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a'), m('b', { rot: 10 }), m('c')]), /outer/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a', { rot: 25 }), m('b')]), /rot 25/);
  assert.throws(() => cluster('X', 'B', 'x', 0, 0, [m('a'), m('b', { H: 6 })]), /height step/);
  // a table or a governed giant may stand taller than its neighbour by more
  assert.equal(cluster('X', 'B', 'x', 0, 0, [m('a'), m('b', { H: 6, deck: 6 })]).length, 2);
  // a size key fills what is not given; members win over the cluster-wide options
  const [a, b] = cluster('X', 'B', 'x', 0.4, 0, [{ id: 'a', size: 'M' }, { id: 'b', size: 'S', v: 9 }], { v: 12 });
  assert.equal(a.H, 1.8); assert.equal(b.lip, 18); assert.equal(a.v, 12); assert.equal(b.v, 9);
  assert.equal(a.e0, -5); assert.equal(b.e1, 6); // 11 m wide about 0.4, snapped to whole metres
});

test('cluster 1: no bleed and no gap at a seam: just inside each side the snow is that member\'s own', () => {
  const bad = [];
  for (const ms of Object.values(CLUSTERS)) {
    for (let i = 0; i + 1 < ms.length; i++) {
      const a = ms[i], b = ms[i + 1];
      if (a.rot || b.rot) continue; // a turned member's strip leaves the seam uphill of the lip (test below)
      const x = a.e1, z0 = Math.max(kickerSpan(a).z0, kickerSpan(b).z0) + 0.2, z1 = Math.min(a.c[1], b.c[1]);
      for (let z = z0; z <= z1 + 1e-9; z += 0.25) {
        for (const [k, px] of [[a, x - 0.05], [b, x + 0.05]]) {
          const s = T.shapeInfo(px, z), want = T.shapeInfo(k.c[0], z).h;
          if (Math.abs(s.h - want) > 0.01) bad.push(`${k.id} at (${px}, ${z.toFixed(2)}): ${s.h.toFixed(3)} (${s.id}), its own ${want.toFixed(3)}`);
        }
      }
    }
    // a turned member and its neighbour: at the lip row the seam is closed (both sides at their own lip heights)
    for (const k of ms.filter((q) => q.rot)) {
      const nb = ms[k.slot === 0 ? 1 : k.slot - 1], x = k.slot === 0 ? k.e1 : k.e0, side = k.slot === 0 ? -1 : 1;
      const { rotFrame, toWorldFrame } = FOOTPRINTS_MOD;
      const zl = toWorldFrame(rotFrame(k), k.slot === 0 ? k.c[0] + k.W / 2 : k.c[0] - k.W / 2, k.c[1])[1] - 0.05; // just before its lip corner
      if (zl < kickerSpan(nb).z0 || zl > nb.c[1]) continue; // an echeloned neighbour's ramp may start after it
      const hk = T.shapeInfo(x + side * 0.1, zl), hn = T.shapeInfo(x - side * 0.1, zl);
      if (hk.id !== k.id || hn.id !== nb.id) bad.push(`${k.id} | ${nb.id} at the lip row: ${hk.id} and ${hn.id}`);
    }
  }
  assert.deepEqual(bad.slice(0, 12), []);
});

test('cluster 1: an outer edge keeps the crisp free side fall', () => {
  for (const ms of Object.values(CLUSTERS)) {
    const a = ms[0];
    if (a.rot) continue;
    const z = a.c[1] - a.L * 0.3, h = T.shapeInfo(a.c[0], z).h;
    const out = T.shapeInfo(a.e0 - 0.3, z).h;
    assert.ok(out > 0.05 * h && out < h, `${a.id}: ${out.toFixed(2)} of ${h.toFixed(2)} 0.3 m outside`);
    assert.equal(T.shapeInfo(a.e0 - 0.7, z).h, 0);
  }
});

test('cluster: one footprint group per cluster, which takes in features grouped with a member', () => {
  for (const [id, ms] of Object.entries(CLUSTERS)) {
    const groups = new Set(FOOTPRINTS.filter((f) => ms.some((k) => k.id === f.id)).map((f) => f.group));
    assert.deepEqual([...groups], [id]);
  }
});

test('cluster: the seam walls cover each seam where the heights differ, and only there', async () => {
  const { seamWalls } = await import('../src/park/seams.js');
  const W = seamWalls(L.KICKERS);
  const fan = W.filter((w) => w.cluster === 'FXFAN');
  assert.equal(new Set(fan.map((w) => w.x)).size, 2); // two seams
  for (const w of fan) {
    assert.ok(w.pts.length >= 4, `${w.x}: ${w.pts.length} points`);
    for (const [z, top, bot] of w.pts) {
      const l = T.snowAt(w.x - 0.05, z), r = T.snowAt(w.x + 0.05, z);
      assert.ok(Math.abs(top - Math.max(l, r)) < 0.02 && Math.abs(bot - Math.min(l, r)) < 0.02, `seam ${w.x} at ${z}: ${top} ${bot} for ${l} ${r}`);
      assert.ok(top - bot >= 0.05);
    }
  }
});
