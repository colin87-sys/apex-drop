// TORII RUN's aiming game (sim/boss.js BOSS_OPTS.pagodaAim, on by default, ?aim=0 turns it off): the heart pillar and the
// single spire mast stand on the line, so only LEGEND passes the centre; ROOKIE and PRO steer
// round them or glance off one tier lower (ROOKIE stays ROOKIE), and the run goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { BOSS_OPTS } from '../src/sim/boss.js';

const RIDES = { ROOKIE: [0.97, false], PRO: [1.05, false], LEGEND: [1.12, true] };

function ride(vehicle, ratio, pop, steer, from) {
  const g = new ApexGame({ seed: 1337, vehicle, boss: true, massDrop: false, packSize: 5 });
  let b = null;
  for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === 4);
  g.s = b.lipS - 70;
  g.u = 0;
  g.h = 0;
  g.mode = 'ground';
  const hits = [];
  for (let i = 0; i < 60 * 15 && !g.lastBoss; i++) {
    if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * ratio;
    if (pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
    g.step(1 / 60, { steer: g.mode === 'air' && g.s - b.lipS > from ? steer : 0 });
    for (const e of g.consumeEvents()) if (e.type === 'bossGlance') hits.push(e.part);
  }
  return { last: g.lastBoss, hits };
}

test('boss-pagoda-aim: on the line, only LEGEND passes; ROOKIE and PRO glance off and the run goes on', () => {
  const was = BOSS_OPTS.pagodaAim;
  BOSS_OPTS.pagodaAim = true;
  try {
    for (const v of ['board', 'ski', 'bike']) {
      const r = ride(v, ...RIDES.ROOKIE, 0, 0);
      assert.deepEqual([r.last.tier, r.hits[0], r.last.clean], ['ROOKIE', 'heart', true], `${v} ROOKIE`);
      const p = ride(v, ...RIDES.PRO, 0, 0);
      assert.deepEqual([p.last.tier, p.hits[0], p.last.clean], ['ROOKIE', 'mast', true], `${v} PRO`);
      const l = ride(v, ...RIDES.LEGEND, 0, 0);
      assert.deepEqual([l.last.tier, l.hits.length], ['LEGEND', 0], `${v} LEGEND`);
    }
  } finally {
    BOSS_OPTS.pagodaAim = was;
  }
});

test('boss-pagoda-aim: steering off the line, even late, keeps every tier', () => {
  const was = BOSS_OPTS.pagodaAim;
  BOSS_OPTS.pagodaAim = true;
  try {
    for (const [tier, [ratio, pop]] of Object.entries(RIDES)) {
      for (const [steer, from] of [[1, 0], [-1, 0], [0.5, 0], [1, 30], [-1, 30]]) {
        const r = ride('ski', ratio, pop, steer, from);
        assert.deepEqual([r.last.tier, r.hits.length], [tier, 0], `${tier} steer ${steer} from ${from}: ${r.hits.join(',')}`);
      }
    }
  } finally {
    BOSS_OPTS.pagodaAim = was;
  }
});
