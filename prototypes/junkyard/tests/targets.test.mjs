// The target layer on the Yard (fun-research/TARGET_LAYER_PLAN.md v2, sections 2 and 3.4): one trail per jump, the
// gap guides and marks, the hidden target (the Night Watchman), and the map filter (the diamond run is the Yard's
// only). Glacier's layer: tests/targetsGlacier.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCS, TARGET_GAPS, HIDDEN, THREAD_LINES, DIAMOND_RUNS, ALL_MAPS } from '../src/park/targets/index.js';
import { DIAMOND_RUNS as RUNS } from '../src/park/diamonds.js';
import { OBJECTS } from '../src/park/objects.js';
import { GAPS, LINES, KICKERS, RAILS } from '../src/park/layout.js';
import { GAP_GUIDES, gapMark, ARC_COUNT } from '../src/park/targets/guides.js';
import { createTargetSense } from '../src/sim/targets.js';
import { createRider } from '../src/sim/rider.js';
import { createScore } from '../src/sim/score.js';
import { groundAt } from '../src/park/terrain.js';
import { TARGETS } from '../src/config.js';
import { toLine } from './targets.mjs';

test('targets (Yard): the layer\'s data: no extra arcs or gaps, one hidden target, the diamond run DR-LU1 as before', () => {
  assert.deepEqual(ARCS, []);
  assert.deepEqual(TARGET_GAPS, []);
  assert.deepEqual(THREAD_LINES, []);
  assert.deepEqual(HIDDEN.map((h) => h.id), ['YD-H1']);
  assert.deepEqual(DIAMOND_RUNS.map((d) => d.id), ['DR-LU1']);
  assert.equal(RUNS, DIAMOND_RUNS);
  assert.equal(ARC_COUNT, 8);
  // every map's data names only its own kickers' ids in its gaps and arcs (an inert module elsewhere)
  for (const [map, M] of Object.entries(ALL_MAPS)) for (const o of [...(M.ARCS || []), ...(M.TARGET_GAPS || [])]) assert.ok(o.id && (o.via || o.from), `${map}: ${o.id}`);
});

test('targets (Yard) 1: one trail per jump: no two arcs share a kicker; no dashed guide on a jump with an arc; one guide a kicker; the diamond run is not on an arc\'s jump', () => {
  const arcs = OBJECTS.filter((o) => o.verb === 'scrap'), via = arcs.map((o) => o.via);
  assert.equal(new Set(via).size, via.length);
  assert.ok(!arcs.some((o) => o.tier === 'gold'), 'the eight GOLD arcs are gone (plan 3.5)');
  for (const g of GAP_GUIDES) if (g.dashes) assert.ok(!via.includes(g.from), `${g.id}: dashes on ${g.from}`);
  const dashed = GAP_GUIDES.filter((g) => g.dashes).map((g) => g.from);
  assert.equal(new Set(dashed).size, dashed.length, 'two guides on one kicker');
  // the plan's three: PLX3 (TRIPLE CROWN is a chain: no guide), TRK1 and LSK1 keep their marks but draw no dashes
  for (const id of ['FENCE_HOPPER', 'THE_LAST_SEND']) assert.equal(GAP_GUIDES.find((g) => g.id === id).dashes, false, id);
  for (const d of DIAMOND_RUNS) assert.ok(!via.includes(d.via), `${d.id} on ${d.via}, which has an arc`);
});

test('targets (Yard): gap marks by the gap\'s form: past, over and onto gaps get one; rail, chain and ring gaps none', () => {
  for (const g of GAPS) {
    const m = gapMark(g);
    if (g.to || g.chain || g.through) assert.equal(m, null, g.id);
    else {
      assert.ok(m && Number.isFinite(m[0]) && Number.isFinite(m[1]), `${g.id}: mark`);
      const k = KICKERS.find((q) => q.id === g.from);
      assert.ok(m[1] > k.c[1], `${g.id}: the mark is past the lip`);
      if (g.past !== undefined) assert.deepEqual(m, [k.c[0], g.past + 3]);
    }
  }
  assert.equal(GAP_GUIDES.length, GAPS.filter((g) => !g.to && !g.chain && !g.through).length);
});

test('targets (Yard) 9: the Night Watchman is off every line (28 m) and every feature (18 m), and a steered ride from BFS2\'s landing finds it in 4 to 60 s', () => {
  const h = HIDDEN[0];
  for (const [l, pts] of Object.entries(LINES)) if (pts && pts.length > 1) assert.ok(toLine(pts, h.at[0], h.at[1]).d >= TARGETS.HIDDEN.OFF_ROUTE, `line ${l}: ${toLine(pts, h.at[0], h.at[1]).d.toFixed(1)} m`);
  for (const k of KICKERS) assert.ok(Math.hypot(k.c[0] - h.at[0], k.c[1] - h.at[1]) >= 18, `kicker ${k.id}`);
  for (const r of RAILS) for (const p of r.pts) assert.ok(Math.hypot(p[0] - h.at[0], p[1] - h.at[1]) >= 18, `rail ${r.id}`);
  // from BFS2's landing on the main lane (plan 3.4: 4.0 s)
  const r = createRider({ spawn: { x: 0, z: 335, y: groundAt(0, 335), heading: 0 } });
  r.speed = 15;
  const ev = [], sense = createTargetSense((e) => ev.push(e), { found: new Set() });
  let t = 0;
  for (; t < 60 && !ev.length; t += 1 / 120) {
    let d = Math.atan2(h.at[0] - r.x, h.at[1] - r.z) - r.heading;
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const ox = r.x, oy = r.y, oz = r.z;
    r.step(1 / 120, { steer: Math.max(-1, Math.min(1, d * 2.5)) });
    sense.step(r, ox, oy, oz);
  }
  assert.equal(r.stats.respawns, 0);
  assert.ok(ev.length && ev[0].id === 'YD-H1' && ev[0].first, `not found in ${t.toFixed(1)} s`);
  assert.ok(t >= 4 && t <= 60, `${t.toFixed(1)} s`);
  const sc = createScore();
  sc.event(ev[0], r);
  const e = sc.out.find((q) => q.type === 'entry');
  assert.equal(e.pts, TARGETS.HIDDEN.FIRST);
  assert.equal(e.name, 'FOUND: NIGHT WATCHMAN');
  assert.deepEqual(sc.out.filter((q) => q.type === 'hidden').map((q) => q.label), ['FOUND: NIGHT WATCHMAN']);
});
