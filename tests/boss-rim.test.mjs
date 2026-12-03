// Boss jumps, The Rim (CANYON GAP, FREIGHT GAP, BROADSIDE): this arena's own tests (plans/boss-jumps/briefs).
// Shared contracts live in tests/boss.test.mjs; only this arena's build thread edits this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../tools/boss/headless.mjs';
import * as THREE from 'three';
import { rideBoss } from './lib/boss-ride.mjs';
import { MountainTerrain } from '../src/sim/terrain.js';
import { bossTierPerchDeck } from '../src/sim/boss.js';
import { BossScenery } from '../src/render/bossScenery.js';

const RIM = [2, 6, 10];
const VEHICLES = ['board', 'ski', 'bike'];

test('boss-rim: the arena jumps launch and land', () => {
  for (const n of RIM) {
    const r = rideBoss('board', n, 1.04, false);
    assert.equal(r.last.tier, 'PRO', `#${n}`);
  }
});

test('boss-rim: the perch catches LEGEND on every vehicle, never PRO, and the hop lands on the built landing', () => {
  // (TWISTER and WINGSPAN give every tier a perch of its own: tests/boss-three.test.mjs)
  for (const n of [6]) {
    for (const v of VEHICLES) {
      const L = rideBoss(v, n, 1.12, true);
      assert.equal(L.last.tier, 'LEGEND', `#${n} ${v} LEGEND tier`);
      assert.ok(L.last.perched, `#${n} ${v} LEGEND perched`);
      assert.ok(L.events.some((e) => e.type === 'bossPerch' && e.label), `#${n} ${v} perch toast`);
      assert.ok(L.last.x < L.boss.landEndX, `#${n} ${v} touchdown ${L.last.x.toFixed(0)} before the landing ends ${L.boss.landEndX}`);
      const P = rideBoss(v, n, 1.04, false);
      assert.equal(P.last.tier, 'PRO', `#${n} ${v} PRO tier`);
      assert.ok(!P.last.perched, `#${n} ${v} PRO rides under the perch`);
    }
    // a 30 Hz tick still lands on the deck (board and ski: see tests/boss.test.mjs for the bike)
    for (const v of ['board', 'ski']) assert.ok(rideBoss(v, n, 1.12, true, 1337, { dt: 1 / 30 }).last.perched, `#${n} ${v} perched at 30 Hz`);
  }
});

test('boss-rim: the kicks fly within the brief (bike LEGEND air 3.8 to 5.5 s, apexes grow lap on lap)', () => {
  let prev = 0;
  for (const n of RIM) {
    const r = rideBoss('bike', n, 1.12, true);
    // (on TWISTER and WINGSPAN LEGEND's float ends on the cow and the pterosaur's back: the whole air is longer)
    if (n === 6) assert.ok(r.Tf >= 3.8 && r.Tf <= 5.5, `#${n} bike LEGEND float ${r.Tf.toFixed(2)} s`);
    else assert.ok(r.T >= 3.8 && r.T <= 9, `#${n} bike LEGEND air ${r.T.toFixed(2)} s`);
    assert.ok(r.apex > prev, `#${n} LEGEND apex ${r.apex.toFixed(1)} after ${prev.toFixed(1)}`);
    prev = r.apex;
  }
});

/** The Rim's built scenery, headless (GLBs not loaded): { n: { b, g, t, sc } }. */
function built() {
  const t = new MountainTerrain(1337, { boss: true });
  const sc = new BossScenery(new THREE.Group(), t);
  const out = {};
  for (let lap = 0; lap < 3; lap++) for (const b of t.planner.plan(lap).bossJumps) if (RIM.includes(b.n)) out[b.n] = { b, g: sc._build(b), t, sc };
  return out;
}

test('boss-rim: no preview of THE MOUTH on lap 1, ridden through on lap 2, flown through on lap 3', () => {
  const J = built();
  // lap 1: the valley opens over the run-in, and no preview of a later jump's landmark (what you
  // see ahead is what you jump)
  assert.ok(Array.isArray(J[2].g.userData.valley), 'CANYON GAP opens the valley');
  assert.ok(!J[2].g.getObjectByName('mouth'), 'CANYON GAP shows no preview of THE MOUTH');
  // lap 2: across the run-out, past the farthest LEGEND touchdown + 20 m, still in the canyon
  {
    const { b, g, t } = J[6];
    let far = 0;
    for (const v of VEHICLES) far = Math.max(far, rideBoss(v, 6, 1.12, true).last.x);
    const xm = g.userData.mouthX;
    assert.ok(xm >= far + 20, `FREIGHT GAP mouth at ${xm.toFixed(0)}, last touchdown ${far.toFixed(0)}`);
    assert.ok(xm < t.getBiomeInfo(b.lipS).remaining, 'FREIGHT GAP mouth stands in the canyon, not the Rift');
  }
  // lap 3: WINGSPAN's Skull Rock stands over the ride-out, past the landing, the riding width inside its jaws
  {
    const { b, g } = J[10];
    const k = g.userData.skull;
    assert.ok(k && k.x > b.landEndX, `Skull Rock at ${k && k.x} past the landing's end ${b.landEndX}`);
    assert.ok(k.openHalf >= 20, `jaws half-width ${k.openHalf}`);
    assert.ok(k.openH >= 30, `jaws ${k.openH} m tall`);
  }
});

test('boss-rim: perch structures sit on the sim deck and the budgets hold', () => {
  const J = built();
  for (const n of RIM) {
    const { b, g, t } = J[n];
    assert.ok(bossTierPerchDeck(b, t, 'LEGEND'), `#${n} has a LEGEND perch deck`);
    const s = BossScenery.count(g);
    assert.ok(s.static <= 40, `#${n} static meshes ${s.static}`);
    assert.ok(s.triangles <= 60000, `#${n} triangles ${s.triangles}`);
  }
});
