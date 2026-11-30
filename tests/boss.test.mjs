// Boss jumps (plans/boss-jumps, behind ?boss=1): planner contracts and the tier launch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MountainTerrain } from '../src/sim/terrain.js';
import { ApexGame } from '../src/sim/game.js';
import { BOSS_SIZES, bossTierTargets, pickTier, solveBossLaunch } from '../src/sim/boss.js';
import { GRAVITY } from '../src/sim/constants.js';

test('boss: every jump is bigger than the one before (height, length and drop)', () => {
  for (let i = 1; i < BOSS_SIZES.length; i++) {
    const [x0, a0, h0] = BOSS_SIZES[i - 1];
    const [x1, a1, h1] = BOSS_SIZES[i];
    assert.ok(x1 > x0 && a1 > a0 && h1 > h0, `jump ${i + 1} grows`);
  }
  const t = bossTierTargets(5);
  assert.ok(t.ROOKIE.x1 < t.PRO.x0 && t.PRO.x1 < t.LEGEND.x0, 'tier zones do not overlap');
});

test('boss: tier picks from speed against own cruise, LEGEND and APEX need the pop', () => {
  assert.equal(pickTier(0.9, true, 1), null);
  assert.equal(pickTier(0.97, false, 1), 'ROOKIE');
  assert.equal(pickTier(1.04, false, 1), 'PRO');
  assert.equal(pickTier(1.12, false, 1), 'PRO');
  assert.equal(pickTier(1.12, true, 1), 'LEGEND');
  assert.equal(pickTier(1.2, true, 1), 'LEGEND', 'APEX is the finale only');
  assert.equal(pickTier(1.2, true, 12), 'APEX');
});

test('boss: float solve peaks at the apex and comes down on the target', () => {
  const v = 48;
  const { vy, g, apex, T } = solveBossLaunch(v, 120, 8, 13);
  assert.ok(g >= 0.4 * GRAVITY - 1e-9 && g <= GRAVITY + 1e-9);
  assert.ok(Math.abs(apex - 8) < 0.01);
  assert.ok(Math.abs(vy * T - 0.5 * g * T * T + 13) < 1e-6, 'lands 13 m below the line at x = 120');
});

test('boss: flag off leaves the course exactly as it was', () => {
  const a = new MountainTerrain(1337).planner.plan(1);
  const b = new MountainTerrain(1337, { boss: false }).planner.plan(1);
  assert.equal(a.bossJumps.length, 0);
  assert.deepEqual(a.profile.ks, b.profile.ks);
});

test('boss: three per lap (alpine, canyon, sunset), in race order, and every biome still fits its drop', () => {
  for (const seed of [1, 7, 1337, 4242, 90001]) {
    const t = new MountainTerrain(seed, { boss: true });
    for (let lap = 0; lap < 3; lap++) {
      const p = t.planner.plan(lap);
      assert.deepEqual(p.bossJumps.map((b) => b.n), [lap * 4 + 1, lap * 4 + 2, lap * 4 + 4], `seed ${seed} lap ${lap}`);
      for (const m of p.minDrops) assert.ok(m.reachable, `seed ${seed} lap ${lap} ${m.id} reachable`);
      for (const b of p.bossJumps) {
        // The landing follows the tier points: ground at each zone sits near its designed drop
        const y0 = t.groundY(b.lipS, 0) + b.lipH;
        for (const tier of b.tierNames) {
          const z = b.zones[tier];
          const drop = y0 + b.approachGrade * z.x - t.groundY(b.lipS + z.x, 0);
          assert.ok(Math.abs(drop - z.drop) < 2.5, `#${b.n} ${tier} drop ${drop.toFixed(1)} vs ${z.drop}`);
        }
        assert.ok(b.exitS <= p.s1, 'the landing finishes inside the lap');
      }
    }
  }
});

test('boss: gap jumps can be failed, and short means you go in', () => {
  for (const n of [2, 5, 6, 10, 12]) {
    const r = rideBoss('board', n, 0.8, false);
    assert.ok(r.last && r.last.fell, `#${n} too slow falls in`);
  }
});

/** Ride straight into boss n at a fixed speed ratio; returns the landing result. */
function rideBoss(vehicle, n, ratio, pop) {
  const g = new ApexGame({ seed: 1337, vehicle, boss: true, massDrop: false, packSize: 5 });
  let b = null;
  for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
  g.s = b.lipS - 70;
  g.u = 0;
  g.h = 0;
  g.mode = 'ground';
  for (let i = 0; i < 60 * 15 && !g.lastBoss; i++) {
    if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * ratio;
    if (pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
    g.step(1 / 60, {});
    g.consumeEvents();
  }
  return { last: g.lastBoss, speed: g.speed, cruise: g.bossAir?.cruise, landEndX: b.landEndX };
}

test('boss: each tier lands in its own zone, on every ground vehicle', () => {
  for (const vehicle of ['board', 'ski', 'bike']) {
    for (const n of [1, 2, 4, 5, 6, 8, 9, 10, 12]) {
      assert.equal(rideBoss(vehicle, n, 0.97, false).last.tier, 'ROOKIE', `${vehicle} #${n} rookie`);
      assert.equal(rideBoss(vehicle, n, 1.04, false).last.tier, 'PRO', `${vehicle} #${n} pro`);
      assert.equal(rideBoss(vehicle, n, 1.12, true).last.tier, 'LEGEND', `${vehicle} #${n} legend`);
    }
    assert.equal(rideBoss(vehicle, 12, 1.2, true).last.tier, 'APEX', `${vehicle} finale apex`);
  }
});

test('boss: LEGEND pays points and a speed boost, PRO points only, ROOKIE nothing', () => {
  const r = rideBoss('board', 4, 0.97, false);
  const p = rideBoss('board', 4, 1.04, false);
  const l = rideBoss('board', 4, 1.12, true);
  assert.equal(r.last.points, 0);
  assert.equal(p.last.points, 2500);
  assert.equal(l.last.points, 5000);
  assert.ok(l.speed > p.speed + 3, `LEGEND lands faster (${l.speed.toFixed(1)} vs ${p.speed.toFixed(1)})`);
});

test('boss: TORII RUN LEGEND touches the giant torii beam for a bonus; PRO rides under it', () => {
  for (const vehicle of ['board', 'ski', 'bike']) {
    const l = rideBoss(vehicle, 4, 1.12, true);
    assert.equal(l.last.perched, true, `${vehicle} legend perches`);
    assert.equal(l.last.tier, 'LEGEND');
    assert.ok(l.last.x <= l.landEndX, `${vehicle} perch touchdown x ${l.last.x.toFixed(0)} is on the built landing (ends ${l.landEndX})`);
    assert.equal(rideBoss(vehicle, 4, 1.04, false).last.perched, false, `${vehicle} pro rides under`);
  }
  assert.equal(rideBoss('board', 1, 1.12, true).last.perched, false, 'only TORII RUN has the perch');
});

test('boss: each boss biome is longer by its jump, so the full act of features stays in front of it', () => {
  const kinds = (p, t, b, boss) => {
    const c = {};
    for (const k of ['features', 'miniKickers', 'slalomGates', 'pads', 'bowls']) {
      for (const f of p[k] || []) {
        if (f.boss || t.layout.biomeAt(f.s ?? f.s0).b !== b) continue;
        const key = k === 'features' ? f.type : k;
        c[key] = (c[key] || 0) + 1;
      }
    }
    return c;
  };
  for (const seed of [7, 1337]) {
    const off = new MountainTerrain(seed, { boss: false });
    const on = new MountainTerrain(seed, { boss: true });
    for (let lap = 0; lap < 3; lap++) {
      const po = off.planner.plan(lap);
      const pb = on.planner.plan(lap);
      for (const b of [0, 1, 3]) {
        const a = kinds(po, off, b, false);
        const c = kinds(pb, on, b, true);
        // Same acts: every feature kind keeps its count (a chained piece hanging into the run-in may drop)
        for (const k of Object.keys(a)) assert.ok((c[k] || 0) >= a[k] - 1, `seed ${seed} lap ${lap} biome ${b} ${k}: ${c[k] || 0} vs ${a[k]}`);
      }
      assert.ok(on.layout.lapLen(lap) > off.layout.lapLen(lap), 'boss laps are longer');
    }
  }
});

test('boss: nothing stands in a boss jump run-in, flight or landing', () => {
  for (const seed of [1, 7, 42, 1337, 9001, 31337]) {
    const t = new MountainTerrain(seed, { boss: true });
    for (let lap = 0; lap < 3; lap++) {
      const p = t.planner.plan(lap);
      for (const bj of p.bossJumps) {
        for (const k of ['features', 'miniKickers', 'obstacles', 'pads', 'slalomGates']) {
          for (const f of p[k] || []) {
            if (f.boss) continue;
            const s0 = f.s ?? f.s0;
            const s1 = f.sEnd ?? s0 + (f.length || 0);
            assert.ok(s1 <= bj.windupS || s0 >= bj.lipS + bj.landEndX, `seed ${seed} #${bj.n}: ${k} ${f.type || ''} at ${s0.toFixed(0)}`);
          }
        }
      }
    }
  }
});
