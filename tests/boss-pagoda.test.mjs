// TORII RUN's tall pagoda (plans/boss-jumps/overhaul/replan): every tier has its own way past it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideBoss } from './lib/boss-ride.mjs';
import { MountainTerrain } from '../src/sim/terrain.js';
import { PAGODA, bossPagoda } from '../src/sim/boss.js';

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
