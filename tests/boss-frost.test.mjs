// Boss jumps, Frost Park (LIFT GAP, BREACH, THE GIANT'S BOARD): this arena's own tests (plans/boss-jumps/briefs).
// Shared contracts live in tests/boss.test.mjs; only this arena's build thread edits this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideBoss } from './lib/boss-ride.mjs';
import { BOSS_KICK, bossPerch, bossTierTargets } from '../src/sim/boss.js';

const JUMPS = [1, 5, 9];
const VEHICLES = ['board', 'ski', 'bike'];
const LABELS = { 1: 'ROOFTOP!', 5: 'ICEBERG!', 9: "THE GIANT'S BOARD!" };

test('boss-frost: each jump has its steep kick and its own perch', () => {
  for (const n of JUMPS) {
    assert.ok(BOSS_KICK[n] && BOSS_KICK[n].fwd < 1 && BOSS_KICK[n].apex > 1, `#${n} kick`);
    const p = bossPerch(n);
    assert.equal(p.label, LABELS[n], `#${n} label`);
    assert.ok(p.endH >= 4 && p.endH <= 9, `#${n} endH ${p.endH}`); // 8: the PRO camera rides under it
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
    assert.ok(l.Tf >= 3.5 && l.Tf <= 5.5, `#${n} ski float ${l.Tf.toFixed(2)} s`);
  }
});

test('boss-frost: scenery builds headless, BIG FROST on every lap, no tape, inside the budgets', async () => {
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
      assert.ok(frosts >= 1, `#${b.n} BIG FROST is there`);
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
  // THE GIANT'S BOARD: he stands beside the landing, the board in his hands
  const fz = built[9].g.userData.frost;
  assert.ok(Math.abs(fz.u) >= 25 && Math.abs(fz.u) <= 50, `beside the landing (u ${fz.u.toFixed(0)})`);
  assert.ok(Math.sign(fz.u) === Math.sign(gz.u), 'same side as on lap 2');
  assert.ok(fz.H > gz.H, `taller each lap: lap 2 ${gz.H.toFixed(0)} m, lap 3 ${fz.H.toFixed(0)} m`);
});
