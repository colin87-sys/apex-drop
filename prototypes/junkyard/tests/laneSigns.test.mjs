// Lane themes L4 (junkyard-proto/v2-lanes/FABLE-LANE-THEMES-PLAN.md, 3.4, 3.5 and R4): the lane signs, the painted
// lane lines and the HUD's lane cues. The 3 second rule: each split's sign stands where the main line's autopilot
// passes it at least SIGN_LEAD s before the split's last common point. One convention: left FLOW, centre AIR, right
// STREET.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/park/layout.js';
import { COLLIDERS } from '../src/park/colliders.js';
import { SPLIT_SIGNS, SIGN_LEAD, SIDE_CONVENTION, THEMES } from '../src/park/layout/themes.js';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createLaneCues } from '../src/sim/laneCues.js';
import { laneAt } from '../src/park/zones.js';
import { atlasRect } from '../src/render/graffiti.js';

const DT = 1 / 120;
const SIDE = { '-1': 'left', 0: 'centre', 1: 'right' };
const signs = L.SCENERY_BOXES.filter((b) => b.kind === 'lanesign');

test('lane signs: every split has one, its panels follow the one side convention, and it has a collider', () => {
  for (const s of SPLIT_SIGNS) {
    const b = signs.find((x) => x.id === s.sign);
    assert.ok(b, `${s.split}: sign ${s.sign} is a lanesign`);
    assert.deepEqual(b.panels, s.ways.map(([t, d]) => [t, d]), `${s.split}: the sign's panels are the split's ways`);
    for (const [t, d] of s.ways) {
      assert.ok(THEMES[t], `${s.split}: ${t}`);
      if (SIDE_CONVENTION) assert.equal(SIDE_CONVENTION[SIDE[d]], t, `${s.split}: ${SIDE[d]} is ${SIDE_CONVENTION[SIDE[d]]}`);
      assert.doesNotThrow(() => atlasRect(`SIGN ${THEMES[t].word}`));
    }
    assert.ok(L.LINES[s.line], `${s.split}: line ${s.line}`);
  }
  for (const b of signs) {
    assert.ok(COLLIDERS.some((c) => c.id === b.id && c.cls === 'overhead'), `${b.id}: overhead board`);
    assert.equal(COLLIDERS.filter((c) => c.id.startsWith(`${b.id}-post`)).length, 2, `${b.id}: two posts`);
    assert.ok(Math.abs(b.sx - b.panels.length * 2.6) < 1e-9);
  }
});

test(`lane signs: the ${SIGN_LEAD} second rule, ridden`, () => {
  const bad = [];
  for (const s of SPLIT_SIGNS) {
    const b = signs.find((x) => x.id === s.sign);
    const r = createRider(), ap = createAutopilot({ line: s.line, tricks: false });
    let tSign = null, tSplit = null;
    for (let t = 0; t < 200 && !r.run.finished && tSplit == null; t += DT) {
      r.step(DT, ap.input(r));
      if (tSign == null && r.z >= b.c[1]) tSign = t;
      if (tSplit == null && r.z >= s.at[1]) tSplit = t;
    }
    const lead = tSplit - tSign;
    console.log(`${s.split}: sign ${s.sign} at pz ${b.c[1]}, split at pz ${s.at[1]}: ${lead.toFixed(2)} s`);
    if (!(lead >= SIGN_LEAD)) bad.push(`${s.split} ${lead.toFixed(2)} s`);
  }
  assert.deepEqual(bad, []);
});

test('painted lane lines: on their line, in their theme\'s colour', () => {
  assert.ok(L.PAINT_PATHS.length >= 12);
  for (const p of L.PAINT_PATHS) {
    assert.ok(p.pts.length >= 3, `${p.id}: points`);
    assert.equal(p.colour, THEMES[p.theme].hex, `${p.id}: colour`);
    for (const [x, z] of p.pts) assert.ok(Number.isFinite(x) && Number.isFinite(z), `${p.id}: finite`);
  }
});

test('lane cues: the main line hears every split it passes and its lane once; the yard and courts their lane', () => {
  const want = { main: ['top', 'AIR', 'blocktown', 'fork', 'proving'], yard: ['top', 'FLOW'], courts: ['top', 'STREET'] };
  for (const [line, list] of Object.entries(want)) {
    const r = createRider(), ap = createAutopilot({ line, tricks: false }), c = createLaneCues(), got = [];
    for (let t = 0; t < 200 && !r.run.finished; t += DT) {
      r.step(DT, ap.input(r));
      for (const q of c.step(r, laneAt(r.x, r.z))) got.push(q.type === 'split' ? q.sign.split : q.theme);
    }
    assert.deepEqual(got, list, line);
  }
});
