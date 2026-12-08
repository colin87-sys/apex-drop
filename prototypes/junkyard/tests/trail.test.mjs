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
