// Boss jumps, Frost Park (LIFT GAP, BREACH, THE GIANT'S BOARD): this arena's own tests (plans/boss-jumps/briefs).
// Shared contracts live in tests/boss.test.mjs; only this arena's build thread edits this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideBoss } from './lib/boss-ride.mjs';
import { BOSS_KICK, bossPerch, bossPerchDeck, bossTierTargets } from '../src/sim/boss.js';
import { TRACK } from '../src/sim/constants.js';

const JUMPS = [1, 5, 9];
const VEHICLES = ['board', 'ski', 'bike'];
const LABELS = { 1: 'ROOFTOP!', 5: 'ICEBERG!', 9: "THE GIANT'S BOARD!" };

test('boss-frost: each jump has its steep kick and its own perch', () => {
  for (const n of JUMPS) {
    assert.ok(BOSS_KICK[n] && BOSS_KICK[n].fwd < 1 && BOSS_KICK[n].apex > 1, `#${n} kick`);
    const p = bossPerch(n);
    assert.equal(p.label, LABELS[n], `#${n} label`);
    // a deck that drops you at full gravity stays low (8: the PRO camera rides under it); a float
    // deck (Big Frost's board over his head) floats you on to the LEGEND zone instead
    if (!p.float) assert.ok(p.endH >= 4 && p.endH <= 9, `#${n} endH ${p.endH}`);
  }
});

test('boss-frost: LEGEND apex never drops from one jump to the next (TORII RUN sits between 1 and 5)', () => {
  const a = (n) => bossTierTargets(n).LEGEND.apex;
  assert.ok(a(1) < a(4), `LIFT GAP ${a(1)} < TORII ${a(4)}`);
  assert.ok(a(5) >= a(4), `BREACH ${a(5)} >= TORII ${a(4)}`);
  assert.ok(a(9) >= a(5), `GIANT'S BOARD ${a(9)} >= BREACH ${a(5)}`);
});

test('boss-frost: LEGEND lands on the landmark, rides it and comes down on the landing, on every vehicle', () => {
  for (const n of JUMPS) {
    for (const v of VEHICLES) {
      const l = rideBoss(v, n, 1.12, true);
      assert.equal(l.last.perched, true, `#${n} ${v} LEGEND perches`);
      assert.equal(l.last.tier, 'LEGEND', `#${n} ${v} pays LEGEND`);
      assert.equal(l.last.clean, true, `#${n} ${v} clean`);
      assert.ok(l.last.x < l.boss.landEndX, `#${n} ${v} touchdown ${l.last.x.toFixed(0)} before the landing ends ${l.boss.landEndX.toFixed(0)}`);
      const perch = l.events.find((e) => e.type === 'bossPerch');
      assert.equal(perch && perch.label, LABELS[n], `#${n} ${v} toast`);
    }
  }
});

test('boss-frost: PRO and ROOKIE ride under the perch, in their own zones', () => {
  for (const n of JUMPS) {
    for (const v of VEHICLES) {
      for (const [ratio, tier] of [[0.97, 'ROOKIE'], [1.04, 'PRO']]) {
        const r = rideBoss(v, n, ratio, false);
        assert.equal(r.last.perched, false, `#${n} ${v} ${tier} does not perch`);
        assert.equal(r.last.tier, tier, `#${n} ${v} ${tier}`);
      }
    }
  }
});

test('boss-frost: LEGEND float time on the fastest vehicle (skis) is 3.5 to 5.5 s up to the landmark', () => {
  for (const n of JUMPS) {
    const l = rideBoss('ski', n, 1.12, true);
    // the board over Big Frost's head comes early and floats you on, so time the whole flight there
    if (bossPerch(n).float) assert.ok(l.T >= 4.5 && l.T <= 7.5, `#${n} ski flight ${l.T.toFixed(2)} s`);
    else assert.ok(l.Tf >= 3.5 && l.Tf <= 5.5, `#${n} ski float ${l.Tf.toFixed(2)} s`);
  }
});

test('boss-frost: scenery builds headless, BIG FROST at BREACH and THE GIANT\'S BOARD (no preview on lap 1), no tape, inside the budgets', async () => {
  await import('../tools/boss/headless.mjs');
  const THREE = await import('three');
  const { MountainTerrain } = await import('../src/sim/terrain.js');
  const { BossScenery } = await import('../src/render/bossScenery.js');
  const t = new MountainTerrain(1337, { boss: true });
  const sc = new BossScenery(new THREE.Group(), t);
  const built = {};
  for (let lap = 0; lap < 3; lap++) {
    for (const b of t.planner.plan(lap).bossJumps) {
      if (!JUMPS.includes(b.n)) continue;
      const g = sc._build(b);
      built[b.n] = { g, b };
      let frosts = 0;
      let tape = 0;
      g.traverse((o) => {
        if (o.name === 'big-frost') frosts++;
        if (o.isMesh && (o.material === sc.mats.tape || o.material === sc.mats.tapeWhite)) tape++;
      });
      if (b.n === 1) assert.equal(frosts, 0, '#1 no preview of BIG FROST');
      else assert.ok(frosts >= 1, `#${b.n} BIG FROST is there`);
      assert.equal(tape, 0, `#${b.n} no red and white tape`);
      const s = BossScenery.count(g);
      assert.ok(s.static <= 40, `#${b.n} static meshes ${s.static}`);
      assert.ok(s.triangles <= 60000, `#${b.n} triangles ${s.triangles}`);
    }
  }
  // BREACH: BIG FROST is the height gauge in the lake, beside the line with clear air
  const gz = built[5].g.userData.gauge;
  const gap = built[5].b.gap;
  assert.ok(gz.x > gap.floor0 && gz.x < gap.floor1, `gauge stands in the lake (x ${gz.x})`);
  assert.ok(gz.H > 60 && gz.H < 110, `gauge height ${gz.H.toFixed(0)}`);
  assert.ok(Math.abs(gz.u) - 0.33 * gz.H >= 12, 'at least 12 m of clear air to the line');
  // THE GIANT'S BOARD: he stands centred on the line, arms up, the board over his head. His forearms stand outside the riding width, so you can always steer clear.
  const fz = built[9].g.userData.frost;
  assert.ok(Math.abs(fz.u) < 0.5, `centred on the line (u ${fz.u})`);
  assert.ok(fz.H > 70 && fz.H < 120, `giant height ${fz.H.toFixed(0)} m`);
  assert.ok(fz.armU - fz.armR >= TRACK.halfWidth, `forearms outside the riding width (inner edge ${(fz.armU - fz.armR).toFixed(1)} m)`);
});

test("boss-frost: THE GIANT'S BOARD tiers: LEGEND on the board, PRO under it between his arms, ROOKIE over his head", async () => {
  // The rider's own heights from the sim on every vehicle, against Big Frost as the scenery builds him
  await import('../tools/boss/headless.mjs');
  const THREE = await import('three');
  const { MountainTerrain } = await import('../src/sim/terrain.js');
  const { BossScenery } = await import('../src/render/bossScenery.js');
  const t = new MountainTerrain(1337, { boss: true });
  const b = t.planner.plan(2).bossJumps.find((x) => x.n === 9);
  const fz = new BossScenery(new THREE.Group(), t)._build(b).userData.frost;
  const d = bossPerchDeck(b, t);
  const HEAD_X = 6; // half his head's depth along the line
  for (const v of VEHICLES) {
    for (const [ratio, pop, tier] of [[0.97, false, 'ROOKIE'], [1.04, false, 'PRO']]) {
      const r = rideBoss(v, 9, ratio, pop, 1337, { track: true });
      assert.equal(r.last.tier, tier, `${v} ${tier}`);
      let overHead = Infinity;
      let underBoard = Infinity;
      for (const [x, y] of r.track) {
        if (Math.abs(x - fz.x) <= HEAD_X) overHead = Math.min(overHead, y - fz.headTop);
        if (x >= d.x0 - 5 && x <= d.x1) underBoard = Math.min(underBoard, d.y0 + ((d.y1 - d.y0) * Math.max(0, x - d.x0)) / (d.x1 - d.x0) - 1.4 - y);
      }
      assert.ok(overHead >= 2.5, `${v} ${tier} clears his head by ${overHead.toFixed(1)} m`);
      assert.ok(underBoard >= 2.5, `${v} ${tier} passes ${underBoard.toFixed(1)} m under the board`);
      if (tier === 'PRO') assert.ok(overHead >= 6, `${v} PRO flies well above his head (${overHead.toFixed(1)} m)`);
    }
  }
});
