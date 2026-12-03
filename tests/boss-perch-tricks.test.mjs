// Tricks on a LEGEND perch deck (sim/game.js _deckRide, coin's ask): hold Down on the deck for a
// manual, jump to pop off it into a fresh air with spins or a corkscrew, still paid LEGEND.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { BOSS_OPTS, PERCH_TRICKS, bossDrift, bossDriftU } from '../src/sim/boss.js';

// every jump with a LEGEND perch deck: the lift station roof, the cow, the torii deck, the
// iceberg, the ore cars, the vinyl, Big Frost's board and the pterosaur's back (ERUPTION has none)
const PERCHES = [1, 2, 4, 5, 6, 8, 9, 10];

function ride(vehicle, n, mode) {
  const g = new ApexGame({ seed: 1337, vehicle, boss: true, massDrop: false, packSize: 5 });
  g.air = 2;
  let b = null;
  for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
  g.s = b.lipS - 70;
  g.u = 0;
  g.h = 0;
  g.mode = 'ground';
  const out = { manualTicks: 0, deckTicks: 0, events: [], combo: 0 };
  let popped = false;
  for (let i = 0; i < 60 * 20 && !g.lastBoss; i++) {
    if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * 1.12;
    if (g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
    const ba = g.bossAir;
    let inp = {};
    if (g.deckRiding) {
      out.deckTicks++;
      if (mode === 'manual') inp = { pitch: -1 };
      if (mode !== 'manual' && mode !== 'none' && ba.deckT > 0.3 && !popped) {
        inp = { jumpPressed: true };
        popped = true;
      }
    } else if (ba && ba.popped && g.mode === 'air' && g.airT < 0.5) {
      if (mode === 'spin') inp = { steer: 1 };
      if (mode === 'cork') inp = { steer: 0.8, pitch: -0.8 };
    } else if (ba && ba.tier && !ba.perched && g.mode === 'air' && bossDrift(n, ba.tier)) {
      // TWISTER's cow drifts across the line: move onto it (not by steering, which would start
      // a spin here with air tricks v2 on, and these rides count the tricks after the pop)
      g.u += Math.max(-0.2, Math.min(0.2, bossDriftU(bossDrift(n, ba.tier), g.time, g.seed) - g.u));
    }
    g.step(1 / 60, inp);
    if (g.manualing && g.deckRiding) out.manualTicks++;
    out.combo = Math.max(out.combo, g.comboPts);
    for (const e of g.consumeEvents()) out.events.push(e);
  }
  out.last = g.lastBoss;
  return out;
}

test('boss-perch-tricks: hold Down on a LEGEND perch deck for a manual, on every vehicle', () => {
  for (const v of ['board', 'ski', 'bike']) {
    for (const n of PERCHES) {
      const r = ride(v, n, 'manual');
      assert.equal(r.last.tier, 'LEGEND', `#${n} ${v}`);
      assert.ok(r.deckTicks > 10 && r.manualTicks >= r.deckTicks - 3, `#${n} ${v}: manual ${r.manualTicks} of ${r.deckTicks} deck ticks`);
      assert.ok(r.events.some((e) => e.type === 'manualStart'), `#${n} ${v}: manualStart`);
    }
  }
});

test('boss-perch-tricks: jump off a perch deck into a spin or a corkscrew, still LEGEND', () => {
  const was = BOSS_OPTS.pagodaAim;
  try {
    for (const v of ['board', 'ski', 'bike']) {
      for (const n of PERCHES) {
        for (const mode of ['pop', 'spin', 'cork']) {
          const r = ride(v, n, mode);
          const off = r.events.find((e) => e.type === 'bossPerchOff');
          assert.ok(off && off.pop, `#${n} ${v} ${mode}: popped off the deck`);
          assert.equal(off.points, PERCH_TRICKS.points);
          assert.deepEqual([r.last.tier, r.last.clean], ['LEGEND', true], `#${n} ${v} ${mode}`);
          if (mode !== 'pop') {
            assert.ok(r.events.some((e) => e.type === 'trickLanded'), `#${n} ${v} ${mode}: a trick landed`);
            assert.ok(r.events.some((e) => e.type === 'trickCommit'), `#${n} ${v} ${mode}: a trick started after the pop`);
          }
          if (mode === 'cork') assert.ok(r.events.some((e) => e.type === 'trickUpgrade'), `#${n} ${v}: off-axis (cork)`);
        }
      }
    }
  } finally {
    BOSS_OPTS.pagodaAim = was;
  }
});

test('boss-perch-tricks: every perch deck is in the list', async () => {
  const { MountainTerrain } = await import('../src/sim/terrain.js');
  const { bossTierPerchDeck } = await import('../src/sim/boss.js');
  const t = new MountainTerrain(1337, { boss: true });
  const decks = [];
  for (let lap = 0; lap < 3; lap++) for (const b of t.planner.plan(lap).bossJumps) if (bossTierPerchDeck(b, t, 'LEGEND')) decks.push(b.n);
  assert.deepEqual(decks.sort((a, b) => a - b), PERCHES);
});

test('boss-perch-tricks: riding the deck with no input is unchanged', () => {
  for (const n of PERCHES) {
    const r = ride('board', n, 'none');
    assert.deepEqual([r.last.tier, r.last.clean, r.manualTicks], ['LEGEND', true, 0], `#${n}`);
    assert.ok(!r.events.some((e) => e.type === 'bossPerchOff' && e.pop), `#${n}: no pop`);
  }
});

// coin: "make sure once you jump off it's calculated properly, not thinking it can only do 1
// rotation". The pop's air is predicted from the real pop arc, so a held spin gets several
// rotations, and the longer air off Big Frost's board (#9) allows more than a short deck does.
function popSpin(vehicle, n) {
  const g = new ApexGame({ seed: 1337, vehicle, boss: true, massDrop: false, packSize: 5 });
  g.air = 2;
  let b = null;
  for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
  g.s = b.lipS - 70;
  g.u = 0;
  g.h = 0;
  g.mode = 'ground';
  let popped = false;
  let units = 0;
  for (let i = 0; i < 60 * 20 && !g.lastBoss; i++) {
    if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * 1.12;
    if (g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
    const ba = g.bossAir;
    let inp = {};
    if (g.deckRiding && ba.deckT > 0.3 && !popped) {
      inp = { jumpPressed: true };
      popped = true;
    } else if (ba && ba.popped && g.mode === 'air') inp = { steer: 1 };
    else if (ba && ba.tier && !ba.perched && g.mode === 'air' && bossDrift(n, ba.tier)) {
      g.u += Math.max(-0.2, Math.min(0.2, bossDriftU(bossDrift(n, ba.tier), g.time, g.seed) - g.u)); // onto TWISTER's cow
    }
    g.step(1 / 60, inp);
    for (const e of g.consumeEvents()) if (e.type === 'trickUnit') units++;
  }
  return { units, last: g.lastBoss };
}

test('boss-perch-tricks: a held spin after a pop gets several rotations, more off a longer pop', () => {
  for (const v of ['board', 'ski', 'bike']) {
    const per = {};
    for (const n of PERCHES) {
      const r = popSpin(v, n);
      per[n] = r.units;
      assert.equal(r.last.tier, 'LEGEND', `#${n} ${v}`);
      assert.ok(r.last.clean, `#${n} ${v}: clean landing`);
      assert.ok(r.units >= 2, `#${n} ${v}: only ${r.units} rotation units after a pop`);
    }
    assert.ok(per[9] > per[1], `${v}: Big Frost's long pop ${per[9]} units vs lift roof ${per[1]}`);
  }
});
