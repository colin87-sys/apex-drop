// Bot brain v2 and finish line (plans/bots-and-progression/PLAN.md section 11.2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { PHYSICS, RACE, TICK, TRACK, BIOMES } from '../src/sim/constants.js';
import { paceTarget } from '../src/sim/pace.js';
import { KICKS, botPaceTop } from '../src/sim/bots/brain.js';
import { PROFILES, inputFor, runFrames, stateHash } from './botsHelpers.mjs';

const FINISH_S = RACE.cycles * TRACK.biomeLength * BIOMES.length;

function v2(seed, extra = {}) {
  return new ApexGame({ seed, vehicle: 'board', massDrop: true, packSize: 64, bots: 2, ...extra });
}

test('B11 legacy: bots=1 replays bit-identically to the pre-v2 code', () => {
  // Hashes first recorded on main before pace/recommend were extracted, then re-recorded when the
  // course redesign (PR #7) changed the course itself: the legacy bot code path is unchanged, but
  // it now races a different course (on main: 01aa7ce4, 8b28c8a8, c1875191, 3ba9b60b). Re-recorded
  // again for the course pacing change (plans/course-pacing; before: 942faebc, 9bf3fa47, 87d28b69, 2c6bde53;
  // the first pacing build: 41e0a282, 9c66d979, 5277564a, f547bf7b; round 2: f6d83ec4, 89437d9f,
  // 1554e0fe, defebb22; round 3 jib lines change the course again)
  // Re-recorded when air v2 became the only air system (before: 5a9f21c8, 208f9956, a5a9e0d6, 6924135b): the
  // scripted player now flies the v2 air. The new hashes equal the previous build run with air: 2.
  const expected = { '2026-64-racer': '1f7f091c', '4242-32-swapper': 'c75dfc00', '777-5-racer': 'd593e3c0', '1337-64-cruiser': '4d5f33b8' };
  for (const [seed, mass, pack, prof] of [[2026, true, 64, 'racer'], [4242, true, 32, 'swapper'], [777, false, 5, 'racer'], [1337, true, 64, 'cruiser']]) {
    const g = new ApexGame({ seed, vehicle: 'board', massDrop: mass, packSize: pack });
    runFrames(g, PROFILES[prof], 120);
    assert.equal(stateHash(g), expected[`${seed}-${pack}-${prof}`], `legacy hash ${seed}-${pack}-${prof}`);
  }
});

test('paceTarget is the player formula: cruise, boost, APEX and synergy', () => {
  const p = paceTarget({ vehicle: 'ski', surface: 'snow', tier: 2, boosting: false });
  assert.ok(Math.abs(p.cruise - (54 + PHYSICS.tierSpeedBonus) * 1.18) < 1e-9);
  const b = paceTarget({ vehicle: 'ski', surface: 'snow', tier: 2, boosting: true, apex: true });
  assert.ok(Math.abs(b.top - (78 + PHYSICS.tierSpeedBonus + PHYSICS.apexSpeedBoost)) < 1e-9);
  const dirt = paceTarget({ vehicle: 'ski', surface: 'dirt', tier: 1 });
  assert.ok(dirt.cruise < paceTarget({ vehicle: 'bike', surface: 'dirt', tier: 1 }).cruise, 'synergy makes the wrong vehicle slower');
});

test('B1 no bot ever rides above the cap the player would have in its state', () => {
  for (const seed of [2026, 4242, 777]) {
    const g = v2(seed);
    const env = new Map();
    const prevRes = new Map(); // previous kickTotal per bot
    runFrames(g, PROFILES.racer, 120, {
      onTick(game) {
        for (const r of game.rivals) {
          assert.ok(r.speed <= PHYSICS.maxSpeed + 1e-9, 'max speed');
          assert.ok(r.lineEff <= 1 + 1e-12, 'line efficiency never above 1');
          if (r.downedT > 0 || !env.has(r.id)) {
            env.set(r.id, r.speed);
            prevRes.set(r.id, r.kickTotal);
            continue;
          }
          const drag = r.vehicle === 'wing' ? 3.5 : 8.5;
          const kicks = r.kickTotal - prevRes.get(r.id);
          const top = botPaceTop(game, r);
          const allowed = Math.max(top, env.get(r.id) - drag * TICK, Math.min(top, env.get(r.id))) + kicks;
          assert.ok(r.speed <= allowed + 1e-6, `bot ${r.name} ${r.speed.toFixed(3)} > allowed ${allowed.toFixed(3)} (top ${top.toFixed(2)})`);
          env.set(r.id, Math.max(r.speed, Math.min(allowed, Math.max(top, r.speed))));
          prevRes.set(r.id, r.kickTotal);
        }
      },
    });
    for (const k of Object.keys(g.botStats.kicks)) assert.ok(KICKS[k], `kick ${k} mirrors a player rule`);
  }
});

test('B2 bots ride the right vehicle in open freeride', () => {
  const agg = {};
  for (const seed of [2026, 4242, 777]) {
    const g = v2(seed);
    runFrames(g, PROFILES.racer, 125);
    for (const r of g.rivals) {
      const a = (agg[r.botTier] ||= { wrong: 0, free: 0, maxLow: 0 });
      a.wrong += r.wrongVehT;
      a.free += r.freeT;
      a.maxLow = Math.max(a.maxLow, r.maxLowSynT);
    }
  }
  const share = (k) => agg[k].wrong / agg[k].free;
  assert.ok(share('rival') < 0.03, `rivals ${share('rival')}`);
  assert.ok(share('contender') < 0.08, `contenders ${share('contender')}`);
  assert.ok(share('filler') < 0.3, `filler ${share('filler')}`);
  for (const k of Object.keys(agg)) assert.ok(agg[k].maxLow <= 4.05, `${k} spent ${agg[k].maxLow}s on synergy < 0.8`);
});

test('B3 determinism: same seed and inputs give the same race; traits never depend on the player', () => {
  const a = v2(9001);
  const b = v2(9001);
  runFrames(a, PROFILES.racer, 60);
  runFrames(b, PROFILES.racer, 60);
  assert.equal(stateHash(a), stateHash(b));
  const c = v2(9001);
  runFrames(c, PROFILES.cruiser, 60);
  assert.deepEqual(
    c.rivals.map((r) => [r.name, r.traits]),
    a.rivals.map((r) => [r.name, r.traits])
  );
});

test('B9 cost: 63 bots stay within the per-tick budget', () => {
  const g = v2(2026);
  runFrames(g, PROFILES.racer, 3); // warm up
  const samples = [];
  for (let k = 0; k < 5; k++) {
    let ms = 0;
    let n = 0;
    for (let f = 0; f < 600; f++) {
      g.shields = 3;
      const inp = inputFor(g, PROFILES.racer, f);
      const t0 = performance.now();
      g._stepRivals(TICK, g.s);
      ms += performance.now() - t0;
      n++;
      g.step(TICK, inp);
      g.consumeEvents();
    }
    samples.push(ms / n);
  }
  samples.sort((x, y) => x - y);
  assert.ok(samples[2] <= 0.12, `median ${samples[2].toFixed(3)} ms per tick`);
});

test('field: 64 riders = 4 named rivals + 10 contenders + 25 midpack + 24 filler', () => {
  const g = v2(1337);
  const count = (t) => g.rivals.filter((r) => r.botTier === t).length;
  assert.deepEqual([count('rival'), count('contender'), count('midpack'), count('filler')], [4, 10, 25, 24]);
  assert.deepEqual(g.rivals.filter((r) => r.botTier === 'rival').map((r) => r.name), ['KAI', 'ZARA', 'REX', 'NOVA']);
  const g2 = v2(1337, { rivals: ['pip', 'bruno', 'mika', 'juno'] });
  assert.deepEqual(g2.rivals.slice(0, 4).map((r) => r.name), ['PIP', 'BRUNO', 'MIKA', 'JUNO']);
  const solo = new ApexGame({ seed: 5, massDrop: false, bots: 2 });
  assert.equal(solo.rivals.length, 4);
});

function raceToEnd(game, prof, maxT = 300, noCrash = true) {
  let over = null;
  const events = [];
  for (let f = 0; f < maxT / TICK && !game.over; f++) {
    if (noCrash) game.shields = 3;
    game.step(TICK, inputFor(game, prof, f));
    for (const e of game.consumeEvents()) {
      events.push(e);
      if (e.type === 'gameOver') over = e;
    }
  }
  return { over, events };
}

test('finish line: the race ends after 3 biome cycles with results', () => {
  const g = v2(2026);
  assert.equal(g.raceMode, 'finish');
  assert.equal(g.finishS, FINISH_S);
  const { over, events } = raceToEnd(g, PROFILES.racer);
  assert.ok(over, 'race ended');
  const fin = events.find((e) => e.type === 'raceFinish');
  assert.ok(fin, 'raceFinish emitted');
  assert.ok(events.some((e) => e.type === 'finalStretch'));
  const race = over.race;
  assert.equal(race.place, fin.place);
  assert.equal(over.racePos, race.place);
  assert.equal(race.total, 64);
  // plans/course-pacing Phase B: the lap is 4/3 as long (was 90 to 160 s)
  assert.ok(race.time > 120 && race.time < 215, `race time ${race.time}`);
  assert.equal(race.standings[0].pos, 1);
  assert.equal(race.rivals.length, 4);
  assert.ok(race.dropPoints >= race.placementPts);
  assert.ok(typeof race.nextGoal === 'string' && race.nextGoal.startsWith('NEXT'));
  // Run-out: the game ends RACE.runoutT after you cross the line
  assert.ok(Math.abs(g.time - (g.finishT + RACE.runoutT)) < 0.05);
});

test('B4/B5 beatable, but no runaway leads: the racer wins some, every result is within seconds', () => {
  let wins = 0;
  for (const seed of [2026, 4242, 777, 1337, 9001]) {
    const g = v2(seed);
    const { over } = raceToEnd(g, PROFILES.racer);
    const r = over.race;
    if (r.place === 1) {
      wins++;
      assert.ok(r.gapBehind < 10, `seed ${seed}: won by ${r.gapBehind.toFixed(1)} s`);
    } else {
      assert.ok(r.time - r.standings[0].time < 10, `seed ${seed}: lost by ${(r.time - r.standings[0].time).toFixed(1)} s`);
    }
  }
  // The scripted racer drifts the stick in the air. Under the old air that spun it into 5 to 11 sketchy landings
  // a race, which is why it used to lose one race in five. Now a small drift is not a trick, so it never drops
  // speed on a landing and wins all five by a few seconds. Still no runaway (checked above).
  assert.ok(wins >= 1, `racer won ${wins}/5`);
});

test('C2: in a race a wipeout with no shields costs time instead of ending the run', () => {
  const g = v2(4242);
  g.shields = 0;
  g._triggerWipeout('TEST');
  assert.equal(g.over, false);
  assert.equal(g.mode, 'wipeout');
  assert.ok(Math.abs(g.wipeoutT - RACE.zeroShieldWipeoutT) < 1e-9);
  const ev = g.consumeEvents().find((e) => e.type === 'wipeout');
  assert.equal(ev.timePenalty, true);
  // with a shield it is the normal short wipeout
  const h = v2(4242);
  h._triggerWipeout('TEST');
  assert.equal(h.shields, PHYSICS.maxShields - 1);
  assert.ok(Math.abs(h.wipeoutT - PHYSICS.wipeoutDuration) < 1e-9);
});

test('Endless keeps today\'s rules: no finish, 0 shields ends the run', () => {
  const g = new ApexGame({ seed: 7, massDrop: true, packSize: 32 });
  assert.equal(g.raceMode, 'endless');
  assert.equal(g.finishS, 0);
  const e = new ApexGame({ seed: 7, massDrop: true, packSize: 32, bots: 2, race: 'endless' });
  assert.equal(e.raceMode, 'endless');
  e.shields = 1;
  e._triggerWipeout('TEST');
  assert.equal(e.over, true);
});

test('bots keep racing while the player is down', () => {
  const g = v2(31337);
  runFrames(g, PROFILES.racer, 10);
  const before = g.rivals.map((r) => r.s);
  g.shields = 2;
  g._triggerWipeout('TEST');
  g.step(TICK, {});
  assert.ok(g.rivals.every((r, i) => r.s > before[i]), 'every bot moved');
});
