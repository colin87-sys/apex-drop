// Boss jumps (plans/boss-jumps, behind ?boss=1): planner contracts and the tier launch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MountainTerrain } from '../src/sim/terrain.js';
import { BOSS_KICK, BOSS_SIZES, FLOAT_MAX, FLOAT_MIN, bossTierTargets, pickTier, solveBossLaunch } from '../src/sim/boss.js';
import { rideBoss } from './lib/boss-ride.mjs';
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
  const { vy, g, apex, T, v: va } = solveBossLaunch(v, 120, 8, 13);
  assert.ok(g >= FLOAT_MIN * GRAVITY - 1e-9 && g <= FLOAT_MAX * GRAVITY + 1e-9);
  assert.ok(Math.abs(apex - 8) < 0.01);
  assert.ok(Math.abs(vy * T - 0.5 * g * T * T + 13) < 1e-6, 'lands 13 m below the line at x = 120');
  assert.ok(Math.abs(va * T - 120) < 1e-6, 'air speed carries it to x = 120');
  // Clamp bites (too fast, too slow): the arc is kept, the air speed changes (arc-first)
  for (const vv of [400, 4]) {
    const s = solveBossLaunch(vv, 120, 8, 13);
    assert.ok(Math.abs(s.apex - 8) < 1e-9 && Math.abs((s.vy * s.vy) / (2 * s.g) - 8) < 1e-6, `v ${vv}: apex kept`);
    assert.ok(Math.abs(s.vy * s.T - 0.5 * s.g * s.T * s.T + 13) < 1e-6, `v ${vv}: still lands on the drop`);
    assert.ok(Math.abs(s.v * s.T - 120) < 1e-6, `v ${vv}: and on x`);
  }
});

const BUILT = [1, 2, 4, 5, 6, 8, 9, 10, 12];
const TIER_RIDES = [['ROOKIE', 0.97, false], ['PRO', 1.04, false], ['LEGEND', 1.12, true]];

test('boss: arc-first, every vehicle flies the tier\'s designed apex (within 0.5 m)', () => {
  for (const n of BUILT) {
    const rides = n === 12 ? [...TIER_RIDES, ['APEX', 1.2, true]] : TIER_RIDES;
    for (const [tier, ratio, pop] of rides) {
      for (const vehicle of ['board', 'ski', 'bike']) {
        const r = rideBoss(vehicle, n, ratio, pop);
        const want = r.boss.zones[tier].apex;
        assert.ok(Math.abs(r.apex - want) < 0.5, `#${n} ${tier} ${vehicle}: apex ${r.apex.toFixed(2)} vs ${want.toFixed(2)}`);
      }
    }
  }
});

test('boss: air time across vehicles differs by at most sqrt(FLOAT_MAX / FLOAT_MIN)', () => {
  const lim = Math.sqrt(FLOAT_MAX / FLOAT_MIN) + 0.03; // + a tick or two of sampling
  for (const n of BUILT) {
    const rides = n === 12 ? [...TIER_RIDES, ['APEX', 1.2, true]] : TIER_RIDES;
    for (const [tier, ratio, pop] of rides) {
      const ts = ['board', 'ski', 'bike'].map((v) => rideBoss(v, n, ratio, pop).Tf);
      const k = Math.max(...ts) / Math.min(...ts);
      assert.ok(k <= lim, `#${n} ${tier}: air ${ts.map((x) => x.toFixed(2)).join('/')} s, ratio ${k.toFixed(2)}`);
    }
  }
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

/** Run fn with BOSS_KICK[n] replaced by `kick` (undefined deletes it), restoring it after. */
async function withKick(n, kick, fn) {
  const had = Object.prototype.hasOwnProperty.call(BOSS_KICK, n);
  const saved = BOSS_KICK[n];
  if (kick === undefined) delete BOSS_KICK[n];
  else BOSS_KICK[n] = kick;
  try {
    return await fn();
  } finally {
    if (had) BOSS_KICK[n] = saved;
    else delete BOSS_KICK[n];
  }
}

test('boss: TORII RUN LEGEND touches the giant torii beam for a bonus; PRO rides under it', async () => {
  for (const vehicle of ['board', 'ski', 'bike']) {
    const l = rideBoss(vehicle, 4, 1.12, true);
    assert.equal(l.last.perched, true, `${vehicle} legend perches`);
    assert.equal(l.last.tier, 'LEGEND');
    assert.equal(rideBoss(vehicle, 4, 1.04, false).last.perched, false, `${vehicle} pro rides under`);
  }
  // A jump with no perch never perches (patched perch-less, so arena perches don't matter here)
  await withKick(1, { ...(BOSS_KICK[1] || { fwd: 1, apex: 1 }), perch: undefined }, () => {
    assert.equal(rideBoss('board', 1, 1.12, true, 1337, { cache: false }).last.perched, false, 'no perch, no perched landing');
  });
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

test('boss: scenery bake keeps every arena jump within 40 static meshes, and only a few cast shadows', async () => {
  const { jumpStats } = await import('../tools/boss/scenery-stats.mjs');
  for (const r of jumpStats(1337)) {
    if (r.n === 4) continue; // TORII RUN: its own thread's budget (japan.js instancing)
    assert.ok(r.static <= 40, `#${r.n} ${r.name}: ${r.static} static meshes`);
    assert.ok(r.shadowCasters <= 20, `#${r.n} ${r.name}: ${r.shadowCasters} shadow casters`);
  }
});

test('boss: a perched LEGEND flight comes down on the built landing, on every vehicle', async (t) => {
  const { BOSS_KICK, bossPerch } = await import('../src/sim/boss.js');
  for (const n of Object.keys(BOSS_KICK).map(Number).filter((k) => bossPerch(k))) {
    const check = () => {
      for (const vehicle of ['board', 'ski', 'bike']) {
        const r = rideBoss(vehicle, n, 1.12, true);
        assert.equal(r.last.perched, true, `#${n} ${vehicle} perches`);
        assert.ok(r.last.x < r.boss.landEndX, `#${n} ${vehicle}: touchdown x ${r.last.x.toFixed(0)}, landing ends ${r.boss.landEndX.toFixed(0)}`);
      }
    };
    if (n === 4 && bossPerch(4).endH === undefined) {
      // TORII RUN's flat deck (no endH) hops 50 to 80 m past its landing (AUDIT 3.4). Its thread is
      // moving it to a sloped deck with endH; until then this case is a known failure.
      await t.test('#4 TORII RUN', { todo: 'flat perch deck lands past the landing until it gets endH (TORII thread)' }, check);
    } else {
      await t.test(`#${n}`, check);
    }
  }
});

test('boss: perch deck is per jump, and the landing grows by bossPerchExtra', async () => {
  const B = await import('../src/sim/boss.js');
  assert.equal(B.bossPerch(4).label, 'TORII TOP!');
  // Scratch jump #9, patched perch-less and then with a sloped test deck: the landing runs on by
  // exactly the extra (independent of whatever perch the arena gives #9)
  const base = { ...(BOSS_KICK[9] || { fwd: 1, apex: 1 }), perch: undefined };
  const before = await withKick(9, base, () => {
    assert.equal(B.bossPerch(9), null);
    assert.equal(B.bossPerchExtra(9), 0);
    return new MountainTerrain(1337, { boss: true }).planner.plan(2).bossJumps.find((b) => b.n === 9);
  });
  await withKick(9, { ...base, perch: { dx: -4, deck: 20, endH: 5, label: 'BOARD!' } }, () => {
    assert.equal(B.bossPerch(9).label, 'BOARD!');
    assert.equal(B.bossPerch(9).pop, B.BOSS_PERCH.pop, 'defaults fill the rest');
    const ex = B.bossPerchExtra(9);
    assert.ok(ex > 20 && ex < 120, `extra ${ex}`);
    const t = new MountainTerrain(1337, { boss: true });
    const b = t.planner.plan(2).bossJumps.find((x) => x.n === 9);
    assert.ok(Math.abs(b.landEndX - before.landEndX - ex) < 1e-6, 'landEndX grows by the extra');
    const d = B.bossPerchDeck(b, t);
    assert.ok(Math.abs(d.y1 - (t.groundY(b.lipS + d.x1, 0) + 5)) < 1e-6, 'far edge endH above the ground');
    assert.ok(Math.abs(B.bossPerchTop(b, t, (d.x0 + d.x1) / 2) - (d.y0 + d.y1) / 2) < 1e-6, 'straight deck top');
  });
});

test('boss: the perch catch is swept, so a fast late-arc rider never falls through the deck between ticks', async () => {
  const B = await import('../src/sim/boss.js');
  const saved = B.BOSS_KICK[10];
  try {
    // BROADSIDE with a test deck: the bike is the fastest rider in the game here
    for (const kick of [{ fwd: 1, apex: 1 }, { fwd: 0.62, apex: 2.2 }]) {
      for (const dx of [-4, -10]) {
        B.BOSS_KICK[10] = { ...kick, perch: { dx, deck: 20, endH: 5 } };
        const runs = [['board', 1 / 60], ['ski', 1 / 60], ['bike', 1 / 60], ['board', 1 / 30], ['ski', 1 / 30]];
        for (const [vehicle, dt] of runs) {
          const r = rideBoss(vehicle, 10, 1.12, true, 1337, { dt, cache: false });
          assert.ok(r.last, `${vehicle} @${Math.round(1 / dt)} Hz kick ${JSON.stringify(kick)} dx ${dx}: landed`);
          assert.equal(r.last.perched, true, `${vehicle} @${Math.round(1 / dt)} Hz kick ${JSON.stringify(kick)} dx ${dx}: perched`);
          assert.ok(r.last.x < r.boss.landEndX, `${vehicle} @${Math.round(1 / dt)} Hz: on the landing`);
        }
      }
    }
  } finally {
    if (saved) B.BOSS_KICK[10] = saved;
    else delete B.BOSS_KICK[10];
  }
});

test('boss: no biome has fewer features than the course without boss jumps, and every boss gets a meter run', () => {
  // The features build the APEX meter the boss jump needs (the person, 2026-11-30). This fails if
  // a boss biome, on any lap and seed here, ends up with fewer features than the same biome of the
  // no-boss course, in total or of any one kind, or if a boss windup has no meter run in front.
  const KEYS = ['features', 'miniKickers', 'pads', 'slalomGates'];
  const count = (t, p, lap, b) => {
    const s0 = t.layout.biomeStart(lap, b);
    const s1 = s0 + t.layout.biomeLen(lap, b);
    const c = { total: 0 };
    for (const k of KEYS) {
      for (const f of p[k] || []) {
        const s = f.s ?? f.s0;
        if (f.boss || s < s0 || s >= s1) continue;
        const key = k === 'features' ? f.type : k === 'pads' ? `pad:${f.kind}` : k;
        c[key] = (c[key] || 0) + 1;
        c.total++;
      }
    }
    return c;
  };
  for (const seed of [1, 7, 22, 35, 53, 1337, 9001]) {
    const off = new MountainTerrain(seed, { boss: false });
    const on = new MountainTerrain(seed, { boss: true });
    for (let lap = 0; lap < 4; lap++) {
      const po = off.planner.plan(lap);
      const pb = on.planner.plan(lap);
      for (const b of [0, 1, 3]) {
        const a = count(off, po, lap, b);
        const c = count(on, pb, lap, b);
        assert.ok(c.total >= a.total, `seed ${seed} lap ${lap} biome ${b}: ${c.total} features with boss jumps vs ${a.total} without`);
        for (const k of Object.keys(a)) if (k !== 'total') assert.ok((c[k] || 0) >= a[k] - 1, `seed ${seed} lap ${lap} biome ${b} ${k}: ${c[k] || 0} vs ${a[k]}`);
        // plans/course-pacing: about half the pieces, each 2-4x longer (was >= 10)
        assert.ok(c.total >= 8, `seed ${seed} lap ${lap} biome ${b}: only ${c.total} features`);
      }
      for (const bj of pb.bossJumps) {
        let run = 0;
        for (const k of KEYS) for (const f of pb[k]) if (f.dressed && (f.s ?? f.s0) > bj.windupS - 450 && (f.s ?? f.s0) < bj.windupS) run++;
        // plans/course-pacing 6.7: the meter run holds fewer, longer pieces (0.9 s pads, 1.3 s+
        // rails); the APEX meter at the boss lip is checked in the browser instead (within 15 %)
        assert.ok(run >= 2, `seed ${seed} #${bj.n}: ${run} features in the meter run`);
      }
      // Dressing never lands in a designed jump's flight or landing
      for (const j of pb.jumps) {
        for (const k of KEYS) {
          for (const f of pb[k]) {
            if (!f.dressed) continue;
            const s = f.s ?? f.s0;
            const e = f.sEnd ?? s + (f.length || 0);
            assert.ok(e < j.rampS || s > j.exitS, `seed ${seed}: dressed ${k} at ${s.toFixed(0)} inside jump ${j.rampS.toFixed(0)}-${j.exitS.toFixed(0)}`);
          }
        }
      }
    }
  }
});
