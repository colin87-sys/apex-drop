// TRAIL (plan "Trail markers plan: Three Lines"): the map-neutral trail module and its Three Lines adapter.
//   PR 1: the graph is the same on every run; every line feature is a node, in order; the census is in place; T-trail-1 (the ride is identical with the trail on and off).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
process.env.JJ_MAP = 'threelines';
const { getTrail, trailInput } = await import('../src/park/layout/threelines/trail.js');
const { makeTrail, graphJSON } = await import('../src/park/trail/index.js');
const CENSUS = (await import('../src/park/layout/threelines/data/trail_census.js')).default;
const T = getTrail(), LINES = ['peak', 'maple', 'petrov'];

test('graph: the same on every run', () => {
  const a = JSON.stringify(graphJSON(T.graph)), b = JSON.stringify(graphJSON(makeTrail(trailInput()).graph));
  assert.equal(a, b);
});

test('graph: every line feature is a node, in order along the line', () => {
  for (const k of LINES) {
    const g = T.graph.lines[k], feats = trailInput().features.filter((f) => f.line === k && f.role === 'line');
    assert.equal(g.features.length, feats.length, `${k}: ${feats.length} line features`);
    assert.deepEqual(g.nodes.map((n) => n.id), ['hub', ...g.features.map((f) => f.id), 'finish']);
    for (let i = 1; i < g.features.length; i++) assert.ok(g.features[i].sEntry >= g.features[i - 1].sEntry, `${k}: features in order`);
    for (const n of g.nodes) assert.ok(n.s >= 0 && n.s <= g.len + 0.01);
    assert.equal(g.edges.length, g.nodes.length - 1);
    for (const e of g.edges) assert.ok(e.len >= 0);
  }
  assert.deepEqual(LINES.map((k) => T.graph.lines[k].features.length), [8, 7, 14]);
});

test('graph: the ground stretches never overlap the non-snow stretches', () => {
  for (const k of LINES) {
    const g = T.graph.lines[k];
    for (const [a, b] of g.ground) for (const [c, d] of g.noLane) assert.ok(b <= c + 1e-6 || a >= d - 1e-6, `${k}: ground [${a}, ${b}] over [${c}, ${d}]`);
  }
});

test('census: written, every line has its landings and zones, each zone leaves the line by more than 15 m', () => {
  for (const k of LINES) {
    assert.ok(CENSUS.zones[k] && CENSUS.zones[k].length > 0, `${k}: zones`);
    for (const z of CENSUS.zones[k]) { assert.ok(z.dist > 15 && ['left', 'right'].includes(z.side)); assert.ok(z.ends.length > 0); }
  }
  assert.ok(Object.keys(CENSUS.landings).length >= 10);
});

test('T-trail-1: the rider is identical, every step, with the trail on and off; every physics list is unchanged', () => {
  const run = (on, line) => JSON.parse(execFileSync(process.execPath, ['tools/trail/ride-hash.mjs', 'threelines', line], { env: { ...process.env, JJ_TRAIL: on ? '1' : '0' }, encoding: 'utf8', maxBuffer: 1 << 24 }).trim().split('\n').pop());
  for (const line of LINES) {
    const on = run(true, line), off = run(false, line);
    assert.ok(on.trail && !off.trail, 'the trail is built when on and not when off');
    assert.equal(on.steps, off.steps);
    assert.equal(on.ride, off.ride, `${line}: the ride`);
    assert.equal(on.lists, off.lists, `${line}: the physics lists`);
    assert.equal(on.lists, on.listsBefore, `${line}: building the trail leaves the lists alone`);
  }
});
test('the trail module names no map', () => {
  for (const f of fs.readdirSync('src/park/trail')) {
    const s = fs.readFileSync(`src/park/trail/${f}`, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/three ?lines|peak park|maple acres|petrov|junkyard|glacier|frozen ?wood|indy ?540/i.test(s), `${f} names a map`);
  }
});

// ---- PR 2: the lane, the centre paint, the lip and landing lines ----
import { nearestS } from '../src/park/trail/geom.js';
test('PR2 paint: no gap over 6 m outside ramps, flights, rails and decks, from the hub lead-in to the finish', () => {
  for (const k of LINES) {
    const g = T.graph.lines[k], d = T.pieces[k].dashes, at = [];
    for (let i = 0; i < d.length; i += 4) at.push([nearestS(g.R, d[i], d[i + 1]).s, nearestS(g.R, d[i + 2], d[i + 3]).s]);
    at.sort((a, b) => a[0] - b[0]);
    // every stretch of plain ground [a, b] longer than the paint's own lead is covered by dashes at most 6 m apart
    for (const [a0, b] of g.ground) {
      const a = Math.max(a0, T.P.start);
      const inside = at.filter((q) => q[0] >= a - 1 && q[1] <= b + 1);
      if (b - a < 2 * T.P.paint.lead) continue;
      assert.ok(inside.length > 0, `${k}: ground [${a}, ${b}] has paint`);
      assert.ok(inside[0][0] - a <= 6 + 1e-6, `${k}: paint starts within 6 m of ${a} (${inside[0][0]})`);
      assert.ok(b - inside[inside.length - 1][1] <= 6 + 1e-6, `${k}: paint ends within 6 m of ${b}`);
      for (let i = 1; i < inside.length; i++) assert.ok(inside[i][0] - inside[i - 1][1] <= 6, `${k}: gap ${(inside[i][0] - inside[i - 1][1]).toFixed(1)} m at ${inside[i][0].toFixed(0)}`);
    }
    // and none on a ramp, in a flight or on a rail
    for (const [s0, s1] of at) for (const [a, b] of g.noLane) assert.ok(!(s0 > a + 1 && s1 < b - 1), `${k}: paint at ${s0.toFixed(0)} inside [${a}, ${b}]`);
  }
});
test('PR2 lane: only on plain ground, narrowing before a feature, never wider than the setting', () => {
  for (const k of LINES) {
    const g = T.graph.lines[k];
    for (const l of T.pieces[k].lane) {
      assert.ok(g.ground.some(([a, b]) => l.s0 >= a - 1e-6 && l.s1 <= b + 1e-6), `${k}: lane [${l.s0}, ${l.s1}] is ground`);
      for (const p of l.pts) assert.ok(p[2] <= T.P.lane.width + 1e-6 && p[2] >= T.P.lane.minWidth - 1e-6);
    }
  }
});
test('PR2 lines: a lip bar on every line kicker, a landing box on every line kicker', () => {
  for (const k of LINES) {
    const g = T.graph.lines[k], bars = T.pieces[k].bars;
    for (const f of g.features.filter((q) => q.kind === 'kicker')) {
      assert.equal(bars.filter((b) => b.kind === 'lip' && b.id === f.id).length, 1, `${f.id} lip bar`);
      assert.equal(bars.filter((b) => b.kind === 'landing' && b.id === f.id).length, 3, `${f.id} landing box`);
    }
  }
});
