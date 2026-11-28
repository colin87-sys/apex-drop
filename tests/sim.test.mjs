import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { TICK, TRACK, VEHICLES } from '../src/sim/constants.js';

function stepFrames(game, frames, input = {}) {
  const allEvents = [];
  for (let i = 0; i < frames; i++) {
    game.step(TICK, typeof input === 'function' ? input(i) : input);
    allEvents.push(...game.consumeEvents());
  }
  return allEvents;
}

test('3-feature tactical forks always spawn 3 distinct strategic choices across lanes', () => {
  const game = new ApexGame({ seed: 42 });
  const seenForks = new Map();
  for (let s = 0; s <= 1800; s += 150) {
    game.course.update(s);
    for (const f of game.course.forks) seenForks.set(f.id, f);
  }
  assert.ok(seenForks.size >= 10, `Should spawn >=10 forks over 1800m, got ${seenForks.size}`);

  const wildSeen = new Set();
  for (const fork of seenForks.values()) {
    assert.equal(fork.lanes.length, 3, 'Each fork must have 3 lanes');
    const types = fork.lanes.map((f) => f.type);
    assert.equal(new Set(types).size, 3, 'All 3 features in a fork must be distinct');
    assert.ok(types.includes('rail'), 'Fork includes rail option');
    assert.ok(types.includes('kicker'), 'Fork includes big-air kicker option');
    const wild = types.find((t) => t !== 'rail' && t !== 'kicker');
    assert.ok(['rings', 'smash', 'pipe'].includes(wild), `Valid 3rd tactical feature: ${wild}`);
    wildSeen.add(wild);
  }
  assert.equal(wildSeen.size, 3, 'All 3 wild tactical feature archetypes appear over a run');
});

test('All 4 vehicles can be selected, swapped on the fly, and award PERFECT SWAP on terrain transition', () => {
  const game = new ApexGame({ seed: 101, vehicle: 'board' });
  assert.equal(game.vehicle, 'board');

  for (const v of ['ski', 'bike', 'wing', 'board']) {
    const ok = game.swapVehicle(v);
    assert.equal(ok, true, `Should swap to ${v}`);
    assert.equal(game.vehicle, v);
  }

  // Advance close to Red Rock Canyon transition (~445m) and trigger Smart Swap -> should swap to Bike & award PERFECT SWAP!
  game.s = TRACK.biomeLength - 35;
  game.time = 10;
  game.lastAirSwapT = 0;
  game._updateRecommendation();
  assert.equal(game.recommendedVehicle, 'bike', 'Should recommend Bike approaching Red Rock Canyon');
  game.smartSwap();
  const events = game.consumeEvents();
  assert.equal(game.vehicle, 'bike');
  assert.ok(
    events.some((e) => e.type === 'perfectSwap'),
    'Smart Swap at biome transition should emit perfectSwap event'
  );
  assert.ok(game.perfectSwaps >= 1);
});

test('Mega kicker launches heroic big air, tricks score cleanly, and APEX Overdrive triggers ÜBER Trick', () => {
  const game = new ApexGame({ seed: 77, vehicle: 'ski' });
  const fork = game.course.forks[0];
  const kicker = fork.lanes.find((f) => f.type === 'kicker');
  assert.ok(kicker, 'First fork has a mega kicker');

  // Position right before kicker in its lane and hold jump for perfect pop!
  game.s = kicker.s - 3;
  game.u = kicker.u;
  game.speed = 46;
  stepFrames(game, 35, (i) => ({
    jumpPressed: i === 18,
    jumpHeld: i < 20,
  }));
  assert.equal(game.mode, 'air', 'Should launch into air off kicker');
  assert.ok(game.vy > 8 || game.h > 4, 'Should gain huge vertical height');

  // Do a Backflip + Spin + Grab in mid-air
  stepFrames(game, 38, { steer: 1, pitch: 1, grab: true });
  // Step until landing cleanly
  const landEv = [];
  for (let i = 0; i < 160 && game.mode === 'air'; i++) {
    game.step(TICK, {});
    landEv.push(...game.consumeEvents());
  }
  assert.equal(game.mode, 'ground', 'Should land back on snow');
  assert.ok(
    landEv.some((e) => e.type === 'trickLanded'),
    'Should land and score trick'
  );
  assert.ok(game.comboPts > 0 || game.score > 0, 'Should accumulate score');

  // Fill APEX meter and ignite APEX Overdrive + ÜBER Trick in air
  game.apex = 1.0;
  game.shields = 2; // damaged shield to verify ÜBER repair!
  game.step(TICK, { jumpPressed: true });
  game.step(TICK, { apexPressed: true });
  const apexEv = game.consumeEvents();
  assert.ok(apexEv.some((e) => e.type === 'apexIgnite'), 'Should ignite APEX Overdrive');
  assert.ok(apexEv.some((e) => e.type === 'uberTrigger'), 'Should fire ÜBER Trick in mid-air');
  for (let i = 0; i < 120 && game.mode === 'air'; i++) {
    game.step(TICK, {});
  }
  assert.equal(game.shields, 3, 'Landing ÜBER Trick during APEX should repair +1 Flow Shield!');
});

test('Flow Rail locks on, builds boost, supports Switch-Ups, and pops cleanly', () => {
  const game = new ApexGame({ seed: 202, vehicle: 'board' });
  const rail = game.course.forks[0].lanes.find((f) => f.type === 'rail');
  game.s = rail.s - 2;
  game.u = rail.u;
  game.boost = 0.2;

  const ev = stepFrames(game, 25, (i) => ({ grabPressed: i === 12 }));
  assert.ok(ev.some((e) => e.type === 'railStart'), 'Should lock onto rail');
  assert.ok(ev.some((e) => e.type === 'railSwitch'), 'Should perform grind Switch-Up');
  assert.ok(game.boost > 0.25, 'Rail grind should recharge Nitro Boost');
});

test('MTB Bike smashes through Smash Gauntlet crates naturally and earns repair shards', () => {
  const game = new ApexGame({ seed: 303, vehicle: 'bike' });
  game.course.update(600);
  const smashFeat = game.course.features.find((f) => f.type === 'smash');
  assert.ok(smashFeat, 'Should have a smash lane feature');

  game.s = smashFeat.s - 2;
  game.u = smashFeat.u;
  game.shields = 2;
  game.repairShards = 2; // 1 more repair shard should heal a shield!
  game.boosting = false;

  const ev = stepFrames(game, 75, {});
  assert.ok(game.cratesSmashed >= 3, 'MTB Bike should smash crates without needing Boost');
  assert.ok(ev.some((e) => e.type === 'crateSmash'), 'Should emit crateSmash events');
  assert.equal(game.shields, 3, 'Collecting 3rd repair shard should restore lost Flow Shield');
});

test('Wingsuit glides across Glacier Sky-Chasm smoothly without falling', () => {
  const game = new ApexGame({ seed: 505, vehicle: 'wing' });
  const chasmStart = TRACK.biomeLength * 2 + 125;
  game.course.update(chasmStart + 200);
  game.s = chasmStart - 12;
  game.u = 0;
  game.speed = 55;
  game.h = 8;
  game.mode = 'air';
  game.vy = 6;

  stepFrames(game, 150, { pitch: 0.4, boost: true });
  assert.ok(game.s > chasmStart + 100, 'Wingsuit should soar smoothly across the entire chasm');
  assert.equal(game.shields, 3, 'Should cross chasm with full shields intact');
});
