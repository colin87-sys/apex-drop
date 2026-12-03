// TORII RUN's tall pagoda (plans/boss-jumps/overhaul/replan): every tier has its own way past it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideBoss } from './lib/boss-ride.mjs';
import { MountainTerrain } from '../src/sim/terrain.js';
import { BOSS_OPTS, PAGODA, bossPagoda } from '../src/sim/boss.js';

// these fly the centre line with the aiming game off (tests/boss-pagoda-aim.test.mjs has it on)
BOSS_OPTS.pagodaAim = false;

const VEHICLES = ['board', 'ski', 'bike'];

function pagoda() {
  const t = new MountainTerrain(1337, { boss: true });
  for (let lap = 0; lap < 3; lap++) for (const b of t.planner.plan(lap).bossJumps) if (b.n === 4) return { b, t, pg: bossPagoda(b, t) };
  return null;
}

/** The rider's world height at lip-relative x on a tracked ride (linear between ticks). */
function yAt(track, x) {
  for (let i = 1; i < track.length; i++) {
    if (track[i][0] >= x) {
      const [x0, y0] = track[i - 1];
      const [x1, y1] = track[i];
      return y0 + ((y1 - y0) * (x - x0)) / Math.max(1e-6, x1 - x0);
    }
  }
  return null;
}

test('boss-pagoda: the storeys stack in order', () => {
  const { pg } = pagoda();
  assert.ok(pg, 'TORII RUN has a pagoda');
  assert.ok(pg.ground < pg.lowUnder && pg.lowUnder < pg.lowTop && pg.lowTop < pg.ceil && pg.ceil < pg.eave && pg.eave < pg.ridge && pg.ridge < pg.tip, JSON.stringify(pg));
});

test('boss-pagoda: ROOKIE flies through the open storey on every vehicle', () => {
  const { pg } = pagoda();
  for (const v of VEHICLES) {
    const r = rideBoss(v, 4, 0.97, false, 1337, { track: true });
    assert.equal(r.last.tier, 'ROOKIE', `${v} tier`);
    const y = yAt(r.track, PAGODA.x);
    assert.ok(y > pg.lowTop + 1.5 && y < pg.ceil - 1.5, `${v} at the pagoda ${y.toFixed(1)}, storey ${pg.lowTop.toFixed(1)} to ${pg.ceil.toFixed(1)}`);
  }
});

test('boss-pagoda: PRO lands on the top roof, rides off the eave and lands in the PRO zone, on every vehicle', () => {
  for (const v of VEHICLES) {
    for (const ratio of [1.03, 1.05, 1.08]) {
      const r = rideBoss(v, 4, ratio, false);
      assert.ok(r.events.some((e) => e.type === 'bossPerch' && e.roof), `${v} ${ratio} on the roof`);
      assert.equal(r.last.tier, 'PRO', `${v} ${ratio} tier`);
      assert.ok(!r.last.perched, `${v} ${ratio} not a LEGEND perch`);
    }
  }
});

test('boss-pagoda: LEGEND clears the spire and still lands on the torii deck', () => {
  const { pg } = pagoda();
  for (const v of VEHICLES) {
    const r = rideBoss(v, 4, 1.12, true, 1337, { track: true });
    assert.equal(r.last.tier, 'LEGEND', `${v} tier`);
    assert.ok(r.last.perched, `${v} perched`);
    const y = yAt(r.track, PAGODA.tipX);
    assert.ok(y > pg.tip && y < pg.tip + 4, `${v} over the spire tip by ${(y - pg.tip).toFixed(1)} m`);
    assert.ok(!r.events.some((e) => e.type === 'bossPerch' && e.roof), `${v} never on the PRO roof`);
  }
});

test('boss-pagoda: a PRO steered on the roof never rides through the spire masts', async () => {
  const { ApexGame } = await import('../src/sim/game.js');
  let roofs = 0;
  for (const steer of [-1, -0.3, 0.3, 1]) {
    const g = new ApexGame({ seed: 1337, vehicle: 'ski', boss: true, massDrop: false, packSize: 5 });
    let b = null;
    for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === 4);
    g.s = b.lipS - 70;
    g.u = 0;
    g.h = 0;
    g.mode = 'ground';
    let roofed = false;
    for (let i = 0; i < 60 * 15 && !g.lastBoss; i++) {
      if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * 1.05;
      const x = g.s - b.lipS;
      g.step(1 / 60, { steer: x > 40 && g.mode === 'air' ? steer : 0 });
      g.consumeEvents();
      const ba = g.bossAir;
      if (ba && ba.roofed && !ba.roofDone) {
        roofed = true;
        if (Math.abs(g.s - b.lipS - PAGODA.tipX) < 2) {
          const au = Math.abs(g.u);
          assert.ok(au < PAGODA.tipU - 1.4 || au > PAGODA.tipU + 1.4, `steer ${steer}: |u| ${au.toFixed(2)} at the masts`);
        }
      }
    }
    if (roofed) roofs++;
  }
  assert.ok(roofs >= 2, `only ${roofs} steered rides reached the roof`);
});

test('boss-pagoda: flying into the pagoda glances you off it, one tier lower, and the run goes on', async () => {
  const { ApexGame } = await import('../src/sim/game.js');
  const { lowerTier, tierBelow } = await import('../src/sim/boss.js');
  let glances = 0;
  for (const [ratio, pop] of [[0.97, false], [1.05, false], [1.12, true]]) {
    for (const steer of [0.3, 0.6, 1]) {
      for (const from of [0, 30]) {
        const g = new ApexGame({ seed: 1337, vehicle: 'ski', boss: true, massDrop: false, packSize: 5 });
        let b = null;
        for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === 4);
        g.s = b.lipS - 70;
        g.u = 0;
        g.h = 0;
        g.mode = 'ground';
        let hit = null;
        for (let i = 0; i < 60 * 15 && !g.lastBoss; i++) {
          if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * ratio;
          if (pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
          g.step(1 / 60, { steer: g.mode === 'air' && g.s - b.lipS > from ? steer : 0 });
          for (const e of g.consumeEvents()) if (e.type === 'bossGlance') hit = hit || e;
        }
        const L = g.lastBoss;
        assert.ok(L && L.clean && !L.fell, `${ratio} ${steer}: the run goes on`);
        if (hit) {
          glances++;
          assert.ok(L.glanced, 'recorded');
          assert.equal(L.tier, lowerTier(L.tier, tierBelow(L.aimed)), `${ratio} ${steer} ${from}: ${L.aimed} glanced off the ${hit.part} and still got ${L.tier}`);
        } else {
          assert.equal(L.tier, L.aimed, `${ratio} ${steer} ${from}: a clean line keeps its tier`);
        }
      }
    }
  }
  assert.ok(glances > 0, 'some steered line hits the spire masts');
});

test('boss-pagoda: the solids leave every tier its own line on every vehicle', async () => {
  for (const v of VEHICLES) {
    for (const [ratio, pop] of [[0.97, false], [1.03, false], [1.05, false], [1.08, false], [1.12, true]]) {
      const r = rideBoss(v, 4, ratio, pop);
      assert.ok(!r.events.some((e) => e.type === 'bossGlance'), `${v} ${ratio}: glanced on a straight line`);
    }
  }
});
