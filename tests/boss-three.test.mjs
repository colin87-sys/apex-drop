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
import { BOSS_NAMES, BONK, bossDrift, bossDriftAt, bossTierPerch, bossTierPerchDeck, bossTierY } from '../src/sim/boss.js';
import { BossScenery } from '../src/render/bossScenery.js';
import { TWISTER, TWISTER_ORBITS } from '../src/render/boss/landmarks/twister.js';
import { BASS } from '../src/render/boss/landmarks/boombox.js';

const VEHICLES = ['board', 'ski', 'bike'];
/**
 * Ride TWISTER (#2) at a tier's speed, steering in the air: 'aim' steers onto the drifting piece,
 * 'avoid' steers away from it, 'side' holds 1.8 m off its roomy side until it has dropped below the piece's top and then
 * steers into it. opts: { dt, t0 (game clock at the start), seed, air, handling, react (s after
 * take-off before steering) }. Returns { last, events, boss, maxStep (largest one-tick move across) }.
 */
function rideTwister(vehicle, tier, mode, opts = {}) {
  const dt = opts.dt || 1 / 60;
  const [ratio, pop] = RIDE[tier];
  const g = new ApexGame({ seed: opts.seed || 1337, vehicle, boss: true, massDrop: false, packSize: 5 });
  if (opts.air) g.air = opts.air;
  if (opts.handling) g.handling = opts.handling;
  g.time = opts.t0 || 0;
  let b = null;
  for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === 2);
  g.s = b.lipS - 70;
  g.u = 0;
  g.h = 0;
  g.mode = 'ground';
  const dr = bossDrift(2, tier);
  const d = bossTierPerchDeck(b, g.terrain, tier);
  const events = [];
  let sideSg = 0;
  let sideIn = false;
  let maxStep = 0;
  let launchT = null;
  for (let i = 0; i < 15 / dt && !g.lastBoss; i++) {
    if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * ratio;
    if (pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
    let steer = 0;
    if (g.mode === 'air' && g.bossAir && launchT === null) launchT = g.time;
    if (g.mode === 'air' && g.bossAir && !g.bossAir.perched && g.time - launchT >= (opts.react || 0)) {
      const at = bossDriftAt(dr, g.time, g.seed);
      const x = g.s - b.lipS;
      // where the piece will be when we reach its near edge
      const ahead = Math.max(0, d.x0 + at.dx - x) / Math.max(1, g.speed);
      const then = bossDriftAt(dr, g.time + ahead, g.seed);
      if (mode === 'aim') steer = Math.max(-1, Math.min(1, (at.u - g.u) / 2));
      else if (mode === 'avoid') steer = then.u > 0 ? -1 : 1; // away, to the roomy side
      else if (mode === 'side') {
        // hold beside it on the roomy side until we have dropped below its top, then steer in
        if (!sideIn) sideSg = then.u > 0 ? -1 : 1;
        const dx = (x - d.x0 - at.dx) / (d.x1 - d.x0);
        const topY = d.y0 + (d.y1 - d.y0) * Math.max(0, Math.min(1, dx));
        const y = g.terrain.deckY(g.s, g.u) + g.h;
        if (!sideIn && dx > 0 && y < topY - 1.1) sideIn = true;
        steer = sideIn ? Math.sign(at.u - g.u) : Math.max(-1, Math.min(1, (at.u + sideSg * (dr.half + 1.8) - g.u) / 2));
      }
    }
    const u0 = g.u;
    g.step(dt, { steer });
    if (g.mode === 'air') maxStep = Math.max(maxStep, Math.abs(g.u - u0));
    for (const ev of g.consumeEvents() || []) events.push(ev);
  }
  return { last: g.lastBoss, events, boss: b, maxStep };
}

const T0S = [0, 2.5, 5, 7.5, 10, 12.5];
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
  for (const n of [8, 10]) {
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

test('boss-three: TWISTER, steer onto your floating piece and you ride it, then float on to your own zone', () => {
  for (const v of VEHICLES) {
    for (const tier of ['ROOKIE', 'PRO', 'LEGEND']) {
      for (const t0 of T0S) {
        const r = rideTwister(v, tier, 'aim', { t0 });
        const tag = `${v} ${tier} t0 ${t0}`;
        assert.equal(r.last.tier, tier, `${tag}: paid ${r.last.tier}`);
        assert.ok(r.last.perched, `${tag} rode its piece`);
        assert.equal(r.events.find((e) => e.type === 'bossPerch').label, HITS[2][tier]);
        const z = r.boss.zones[tier];
        assert.ok(r.last.x >= z.x0 && r.last.x <= z.x1, `${tag} comes down in its zone: ${r.last.x.toFixed(0)}`);
      }
    }
  }
  for (const tier of ['ROOKIE', 'PRO', 'LEGEND']) assert.ok(rideTwister('board', tier, 'aim', { dt: 1 / 30 }).last.perched, `${tier} at 30 Hz`);
});

test('boss-three: TWISTER, aiming works with air tricks v2 (steering spins you) on every vehicle, reacting 0.6 s after take-off', () => {
  for (const v of VEHICLES) {
    for (const tier of ['ROOKIE', 'PRO', 'LEGEND']) {
      for (const t0 of T0S) {
        const r = rideTwister(v, tier, 'aim', { t0, air: 2, handling: 2, react: 0.6 });
        assert.ok(r.last.perched, `${v} ${tier} t0 ${t0}: rode it (${r.events.some((e) => e.type === 'bossBonk') ? 'bonked' : 'missed'})`);
      }
    }
  }
});

test('boss-three: TWISTER, steer away from it and you fly past (no ride, no bonk), paid your tier', () => {
  for (const tier of ['ROOKIE', 'PRO', 'LEGEND']) {
    for (const t0 of T0S) {
      const r = rideTwister('ski', tier, 'avoid', { t0 });
      assert.ok(!r.last.perched, `${tier} t0 ${t0} not perched`);
      assert.ok(!r.events.some((e) => e.type === 'bossBonk' || e.type === 'bossPerch'), `${tier} t0 ${t0} no contact`);
      assert.equal(r.last.tier, tier);
    }
  }
});

test('boss-three: TWISTER, fly into its side and you BONK off it: once, no ride after it, no jump sideways, still paid', () => {
  // Coming in from beside it you bonk if you are under its top; you fly at your tier's height, so
  // at times you are still level with its top (more often on LEGEND, whose arc runs along the
  // cow's back) and land on it instead, or drop under it first. Every contact keeps the rules.
  for (const tier of ['ROOKIE', 'PRO', 'LEGEND']) {
    let hits = 0;
    let runs = 0;
    for (const v of VEHICLES) {
      for (const t0 of T0S) {
        const r = rideTwister(v, tier, 'side', { t0 });
        const tag = `${v} ${tier} t0 ${t0}`;
        const bonks = r.events.filter((e) => e.type === 'bossBonk');
        runs++;
        assert.ok(bonks.length <= 1, `${tag}: one bonk at most (${bonks.length})`);
        if (bonks.length) {
          hits++;
          assert.equal(bonks[0].label, BONK.label);
          assert.ok(!r.last.perched && !r.events.some((e) => e.type === 'bossPerch'), `${tag} no ride after a bonk`);
        }
        assert.ok(r.maxStep < 1.5, `${tag}: moved ${r.maxStep.toFixed(2)} m across in one tick`);
        assert.ok(r.last.tier, `${tag} still paid a tier`);
      }
    }
    assert.ok(hits >= runs / 3, `${tier}: bonked ${hits} of ${runs} side runs`);
  }
});

test('boss-three: TWISTER pieces drift slowly, inside the air lane, and somewhere new each run', () => {
  for (const tier of ['ROOKIE', 'PRO', 'LEGEND']) {
    const dr = bossDrift(2, tier);
    let vmax = 0;
    let xmax = 0;
    for (let t = 0; t < 60; t += 0.05) {
      const a = bossDriftAt(dr, t, 7);
      const c = bossDriftAt(dr, t + 0.05, 7);
      vmax = Math.max(vmax, Math.abs(c.u - a.u) / 0.05);
      xmax = Math.max(xmax, Math.abs(c.dx - a.dx) / 0.05);
      assert.ok(a.dx <= 0 && a.dx >= -dr.X, `${tier} dx ${a.dx}`);
    }
    assert.ok(vmax < 6 && xmax < 3, `${tier} drifts at most ${vmax.toFixed(1)} m/s across, ${xmax.toFixed(1)} m/s along`);
    assert.ok(dr.A <= 16.5 - 1.2 - 1, `${tier} stays in reach`);
    // a fresh run (a new seed) starts the drift somewhere else
    const at0 = [1, 2, 3, 4].map((seed) => bossDriftAt(dr, 0, seed).u.toFixed(1));
    assert.equal(new Set(at0).size, 4, `${tier} starts ${at0}`);
  }
  // holding the centre line rides on some runs and misses on others
  const hits = [];
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const g = new ApexGame({ seed, vehicle: 'ski', boss: true, massDrop: false, packSize: 5 });
    let b = null;
    for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === 2);
    g.s = b.lipS - 70;
    g.mode = 'ground';
    for (let i = 0; i < 900 && !g.lastBoss; i++) {
      if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * 1.04;
      g.step(1 / 60, {});
      g.consumeEvents();
    }
    hits.push(!!(g.lastBoss && g.lastBoss.perched));
  }
  assert.ok(hits.includes(true) && hits.includes(false), `centre line rides: ${hits}`);
});

test('boss-three: WINGSPAN PRO is carried (no deck thump), LEGEND rides the back', () => {
  const P = rideBoss('board', 10, 1.04, false);
  assert.equal(P.events.find((e) => e.type === 'bossPerch').kind, 'carry');
  assert.equal(rideBoss('board', 10, 1.12, true).events.find((e) => e.type === 'bossPerch').kind, 'ride');
});

test('boss-three: the catches hold at 30 Hz too (board and ski)', () => {
  for (const n of [8, 10]) {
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
      const ba = g.bossAir;
      const dr = ba && ba.tier && !ba.perched && g.mode === 'air' && bossDrift(n, ba.tier);
      // onto TWISTER's drifting piece (moved, not steered, so no spin starts)
      if (dr) g.u += Math.max(-0.25, Math.min(0.25, bossDriftAt(dr, g.time, g.seed).u - g.u));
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
