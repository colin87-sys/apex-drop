// TWISTER, BASS DROP and WINGSPAN (plans/boss-jumps/overhaul/three-jumps): a different hit per
// tier. Every tier lands on (or is carried by) its own piece, floats on to its own zone and is
// paid its own tier; the pieces that are not yours stay clear of your line.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../tools/boss/headless.mjs';
import * as THREE from 'three';
import { rideBoss } from './lib/boss-ride.mjs';
import { ApexGame } from '../src/sim/game.js';
import { MountainTerrain } from '../src/sim/terrain.js';
import { BOSS_NAMES, bossTierPerch, bossTierPerchDeck, bossTierY } from '../src/sim/boss.js';
import { BossScenery } from '../src/render/bossScenery.js';
import { TWISTER, TWISTER_ORBITS } from '../src/render/boss/landmarks/twister.js';
import { BASS } from '../src/render/boss/landmarks/boombox.js';

const VEHICLES = ['board', 'ski', 'bike'];
const RIDE = { ROOKIE: [0.97, false], PRO: [1.04, false], LEGEND: [1.12, true] };
const HITS = {
  2: { ROOKIE: 'RAISED THE ROOF!', PRO: 'SCHOOL RUN!', LEGEND: 'HOLY COW!' },
  8: { ROOKIE: null, PRO: 'RIDE THE LEVELS!', LEGEND: 'ON THE DECKS!' },
  10: { ROOKIE: null, PRO: 'AIR LIFT!', LEGEND: 'DINO RIDER!' },
};

const T = new MountainTerrain(1337, { boss: true });
const B = {};
for (let lap = 0; lap < 3; lap++) for (const b of T.planner.plan(lap).bossJumps) B[b.n] = b;
const top = (b) => T.groundY(b.lipS, 0) + b.lipH;

test('boss-three: the jumps are renamed in their slots', () => {
  assert.equal(BOSS_NAMES[1], 'TWISTER');
  assert.equal(BOSS_NAMES[7], 'BASS DROP');
  assert.equal(BOSS_NAMES[9], 'WINGSPAN');
  assert.equal(B[2].landmark, 'twister');
  assert.equal(B[8].landmark, 'boombox');
  assert.equal(B[10].landmark, 'pterosaur');
});

test('boss-three: each tier lands on its own piece, floats on to its own zone and is paid its tier, on every vehicle', () => {
  for (const n of [2, 8, 10]) {
    for (const v of VEHICLES) {
      for (const [tier, [ratio, pop]] of Object.entries(RIDE)) {
        const r = rideBoss(v, n, ratio, pop);
        const label = HITS[n][tier];
        assert.equal(r.last.tier, tier, `#${n} ${v} ${tier}: paid ${r.last.tier}`);
        assert.equal(r.last.clean, true, `#${n} ${v} ${tier} clean`);
        assert.equal(!!r.last.perched, !!label, `#${n} ${v} ${tier} perched`);
        const ev = r.events.find((e) => e.type === 'bossPerch');
        assert.equal(ev ? ev.label : null, label, `#${n} ${v} ${tier} toast`);
        assert.ok(r.last.x < r.boss.landEndX, `#${n} ${v} ${tier} touchdown ${r.last.x.toFixed(0)} on the landing (ends ${r.boss.landEndX})`);
        if (bossTierPerch(n, tier) && bossTierPerch(n, tier).any) {
          const z = r.boss.zones[tier];
          assert.ok(r.last.x >= z.x0 && r.last.x <= z.x1, `#${n} ${v} ${tier} comes down in its zone: ${r.last.x.toFixed(0)} in ${z.x0.toFixed(0)}..${z.x1.toFixed(0)}`);
        }
      }
    }
  }
});

test('boss-three: WINGSPAN PRO is carried (no deck thump), LEGEND rides the back', () => {
  const P = rideBoss('board', 10, 1.04, false);
  assert.equal(P.events.find((e) => e.type === 'bossPerch').kind, 'carry');
  assert.equal(rideBoss('board', 10, 1.12, true).events.find((e) => e.type === 'bossPerch').kind, 'ride');
});

test('boss-three: the catches hold at 30 Hz too (board and ski)', () => {
  for (const n of [2, 8, 10]) {
    for (const v of ['board', 'ski']) {
      for (const [tier, [ratio, pop]] of Object.entries(RIDE)) {
        if (!HITS[n][tier]) continue;
        const r = rideBoss(v, n, ratio, pop, 1337, { dt: 1 / 30 });
        assert.ok(r.last.perched && r.last.tier === tier, `#${n} ${v} ${tier} at 30 Hz: ${r.last.tier} perched ${r.last.perched}`);
      }
    }
  }
});

test('boss-three: every deck starts on its tier\'s arc, after the apex (a falling rider), and the brief\'s numbers hold', () => {
  const want = { 2: { ROOKIE: 11.1, PRO: 18.7, LEGEND: 28.0 }, 8: { PRO: 27.3 }, 10: { PRO: 25.7, LEGEND: 33.7 } };
  for (const [n, tiers] of Object.entries(want)) {
    const b = B[n];
    for (const [tier, y0] of Object.entries(tiers)) {
      const d = bossTierPerchDeck(b, T, tier);
      const Y = bossTierY(b, T, tier);
      assert.ok(Math.abs(d.y0 - Y(d.x0)) < 1e-6, `#${n} ${tier} on its arc`);
      assert.ok(Math.abs(d.y0 - top(b) - y0) < 0.25, `#${n} ${tier} y0 ${(d.y0 - top(b)).toFixed(1)} vs ${y0}`);
      assert.ok(Y(d.x0 + 0.5) < Y(d.x0), `#${n} ${tier} falling at x0 ${d.x0}`);
    }
  }
  // WINGSPAN PRO lets go over the far rim
  const d = bossTierPerchDeck(B[10], T, 'PRO');
  assert.ok(d.x1 <= B[10].gap.x1 + 0.5 && d.x1 >= B[10].gap.x1 - 3, `let go at ${d.x1} by the far rim ${B[10].gap.x1}`);
});

test('boss-three: short flights and bails get no perch', () => {
  for (const n of [2, 8, 10]) {
    const r = rideBoss('ski', n, 0.85, false);
    assert.ok(!r.last.perched, `#${n} short flight not perched`);
    assert.ok(!r.events.some((e) => e.type === 'bossPerch'), `#${n} no perch toast`);
  }
});

test('boss-three: TWISTER\'s wreckage never crosses another tier\'s line (riding width 16.5 m)', () => {
  const b = B[2];
  const A = ['ROOKIE', 'PRO', 'LEGEND'].map((tier) => bossTierY(b, T, tier));
  const rho = { cow: 9, bus: 11, barnroof: 12 };
  for (const o of TWISTER_ORBITS) {
    const r = rho[o.name] || 2.5 * o.k;
    assert.ok(o.R >= 18, `${o.name} orbit radius ${o.R}`);
    for (let th = 0; th < Math.PI * 2; th += 0.01) {
      const u = o.R * Math.sin(th);
      const x = TWISTER.x - o.R * Math.cos(th);
      const h = o.h + o.dh * Math.cos(2 * th);
      if (Math.abs(u) - r > 16.5) continue;
      const lo = A[0](x) - top(b) - 3; // under ROOKIE
      const hi = A[2](x) - top(b) + 6; // over LEGEND and its camera
      assert.ok(h - r > hi || h + r < lo, `${o.name} at x ${x.toFixed(0)} u ${u.toFixed(0)} h ${h.toFixed(0)} inside the flights (${lo.toFixed(0)}..${hi.toFixed(0)})`);
    }
  }
});

test('boss-three: BASS DROP\'s boombox is 3.5 m under ROOKIE, LEGEND passes over the meters and 8 m under the mirror ball', () => {
  const b = B[8];
  const box = new BossScenery(new THREE.Group(), T)._build(b).userData.boombox;
  const R = bossTierY(b, T, 'ROOKIE');
  const Lg = bossTierY(b, T, 'LEGEND');
  for (let x = BASS.box.x0; x <= BASS.box.x1; x++) assert.ok(R(x) - top(b) >= box.top + 3.5 - 1e-6, `ROOKIE at x ${x}`);
  for (let x = BASS.meters.x0; x <= BASS.meters.x1; x++) assert.ok(Lg(x) - top(b) > BASS.meters.legend + 3, `LEGEND over the bars at x ${x}`);
  const under = BASS.ball.y - BASS.ball.r - (Lg(BASS.ball.x) - top(b));
  assert.ok(under > 7 && under < 10, `LEGEND ${under.toFixed(1)} m under the ball`);
  // a short flight comes off the lip under the boombox's top: it flies through the open tape bay,
  // the rider's head (2 m) under the bay's roof
  assert.ok(box.bayHalf >= 12, `bay ${box.bayHalf} either side of the line`);
  for (const v of VEHICLES) for (const pop of [false, true]) {
    const s = rideBoss(v, 8, 0.85, pop, 1337, { track: true });
    for (const [x, y] of s.track) if (x >= BASS.box.x0 - 1 && x <= BASS.box.x1 + 1) assert.ok(y - top(b) + 2 < box.bayTop, `${v} short flight at x ${x.toFixed(0)}: ${(y - top(b)).toFixed(1)} under the bay roof ${box.bayTop.toFixed(1)}`);
  }
});

test('boss-three: a perch keeps the camera\'s crane up to the new touchdown (the float-off camera)', () => {
  for (const [n, ratio, pop] of [[2, 1.12, true], [2, 0.97, false], [9, 1.12, true], [10, 1.04, false]]) {
    const g = new ApexGame({ seed: 1337, vehicle: 'board', boss: true, massDrop: false, packSize: 5 });
    let b = null;
    for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
    g.s = b.lipS - 70;
    g.mode = 'ground';
    let worst = Infinity;
    let perched = false;
    let last = null;
    for (let i = 0; i < 60 * 16 && !g.lastBoss; i++) {
      if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * ratio;
      if (pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
      g.step(1 / 60, {});
      g.consumeEvents();
      if (g.mode === 'air' && g.bossAir) {
        perched = perched || !!g.bossAir.perched;
        last = { airT: g.airT, T: g.bossAir.T };
        worst = Math.min(worst, g.bossAir.T - g.airT);
      }
    }
    assert.ok(perched, `#${n} perched`);
    assert.ok(Math.abs(last.T - last.airT) < 0.4, `#${n} ${ratio}: touchdown at airT ${last.airT.toFixed(2)}, T ${last.T.toFixed(2)}`);
    assert.ok(worst > -0.1, `#${n} the crane never let go early (${worst.toFixed(2)})`);
  }
});

test('boss-three: scenery inside the budgets', () => {
  const sc = new BossScenery(new THREE.Group(), T);
  for (const n of [2, 8, 10]) {
    const g = sc._build(B[n]);
    const st = BossScenery.count(g);
    assert.ok(st.static <= 40, `#${n} static meshes ${st.static}`);
    assert.ok(st.triangles <= 60000, `#${n} triangles ${st.triangles}`);
    assert.ok(st.meshes <= 90, `#${n} meshes ${st.meshes}`);
    assert.ok(typeof g.userData.anim === 'function', `#${n} animates`);
  }
});
