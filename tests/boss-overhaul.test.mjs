// Boss jump overhaul (plans/boss-jumps/overhaul/PLAN.md): the parts the sim owns.
// - Bullet time changes the clock, not the course: every jump, every tier, every ground vehicle
//   lands in the same tier, with and without it, and on the same sim step or the next one (the
//   touchdown is found once per 1/60 s step, 0.5 to 0.8 m apart in the air; the smaller steps in
//   the window keep the rider a few centimetres higher, which can carry it to the next step).
// - The hero landmark spot (bossHero) is where the scenery and the camera both read it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { BOSS_HERO, bossHero, bossStepScale } from '../src/sim/boss.js';

const JUMPS = [1, 2, 4, 5, 6, 8, 9, 10, 12];

function fly(vehicle, n, ratio, pop, bullet) {
  const g = new ApexGame({ seed: 1337, vehicle, boss: true, massDrop: false, packSize: 5 });
  g.bulletTime = bullet;
  let b = null;
  for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
  g.s = b.lipS - 70;
  g.u = 0;
  g.h = 0;
  g.mode = 'ground';
  let slow = 0;
  let real = 0;
  let vAir = 0;
  for (let i = 0; i < 60 * 40 && !g.lastBoss; i++) {
    if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * ratio;
    if (pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
    const ts = bossStepScale(g);
    if (ts < 1) slow++;
    if (g.mode === 'air') {
      real += 1 / 60;
      vAir = g.speed;
    }
    g.step((1 / 60) * ts, {});
    g.consumeEvents();
  }
  return { b, last: g.lastBoss, slow, real, vAir };
}

test('bullet time: same tier and the same touchdown on every boss jump', () => {
  for (const n of JUMPS) {
    for (const vehicle of ['board', 'ski', 'bike']) {
      for (const [ratio, pop] of [[0.97, false], [1.04, false], [1.12, true]]) {
        const a = fly(vehicle, n, ratio, pop, false);
        const c = fly(vehicle, n, ratio, pop, true);
        assert.ok(a.last && c.last, `#${n} ${vehicle} ${ratio}: no landing`);
        assert.equal(c.last.tier, a.last.tier, `#${n} ${vehicle} ${ratio}: tier`);
        assert.equal(!!c.last.fell, !!a.last.fell, `#${n} ${vehicle} ${ratio}: fell`);
        const tol = Math.max(0.5, a.vAir / 60 + 0.05);
        assert.ok(Math.abs(c.last.x - a.last.x) < tol, `#${n} ${vehicle} ${ratio}: touchdown ${a.last.x.toFixed(2)} vs ${c.last.x.toFixed(2)}`);
        if (!a.last.fell) assert.ok(c.slow > 20, `#${n} ${vehicle} ${ratio}: bullet time never ran (${c.slow} slowed steps)`);
        assert.equal(a.slow, 0);
      }
    }
  }
});

test('the hero landmark of a restaged jump sits near the top of the ROOKIE arc', () => {
  const g = new ApexGame({ seed: 1337, vehicle: 'board', boss: true, massDrop: false, packSize: 5 });
  for (const n of Object.keys(BOSS_HERO).map(Number)) {
    let b = null;
    for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
    const h = bossHero(b, g.terrain);
    const frac = h.x / b.zones.ROOKIE.x;
    assert.ok(frac > 0.3 && frac < 0.6, `#${n}: hero at ${(frac * 100).toFixed(0)} % of the ROOKIE distance`);
    assert.ok(h.top > 0, `#${n}: hero top ${h.top.toFixed(1)} m stands over the lip line`);
  }
});
