import test from 'node:test';
import assert from 'node:assert/strict';
import { ApexGame } from '../src/sim/game.js';
import { TICK, TRACK, VEHICLES } from '../src/sim/constants.js';
import { MAX_PLAYER_NAME_LEN, MultiplayerClient, sanitizePlayerName } from '../src/net/multiplayer.js';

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
  // Forks are one act per lap now (plus the opening fork), so look across three laps
  for (let s = 0; s <= 3 * 4 * TRACK.biomeLength; s += 150) {
    game.course.update(s);
    for (const f of game.course.forks) seenForks.set(f.id, f);
  }
  assert.ok(seenForks.size >= 3, `Should spawn a fork every lap, got ${seenForks.size}`);
  const firstFork = [...seenForks.values()].sort((a, b) => a.s - b.s)[0];
  assert.ok(firstFork.s < 200, `The run opens on a fork within ~3 s, got s=${firstFork.s}`);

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
  // (plans/course-pacing: the kicker is a long ramp now and a pop is held for its lip, so ride
  // up it and press jump in the last few metres)
  game.s = kicker.s - 3;
  game.u = kicker.u;
  game.speed = 46;
  for (let i = 0; i < 150 && game.mode !== 'air'; i++) {
    const near = game.s > kicker.sEnd - 8;
    game.step(TICK, { jumpPressed: near && game.s < kicker.sEnd - 6, jumpHeld: near });
  }
  game.consumeEvents();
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
  game.course.update(TRACK.biomeLength + 120);
  const smashFeat = game.course.features.find((f) => f.type === 'smash');
  assert.ok(smashFeat, 'Should have a smash lane feature');

  game.s = smashFeat.s - 2;
  game.u = smashFeat.u;
  game.shields = 2;
  game.repairShards = 2; // 1 more repair shard should heal a shield!
  game.boosting = false;

  // (plans/course-pacing: crate rows are 0.28-0.35 s apart now, so ride the whole row)
  const ev = [];
  for (let i = 0; i < 240 && game.s < smashFeat.sEnd + 2; i++) {
    game.u = smashFeat.u;
    game.step(TICK, {});
    ev.push(...game.consumeEvents());
  }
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

test('Manual / Butter / Wheelie freezes combo clock, accrues points, applies drag, and supports BUTTER POP', () => {
  const game = new ApexGame({ seed: 601, vehicle: 'board' });
  // Give an active combo and check manual labels across board/ski/bike
  game.comboPts = 1000;
  game.comboClock = 2.0;
  game.speed = 42;
  const speedBefore = game.speed;

  const evStart = stepFrames(game, 60, { pitch: -0.6 });
  assert.equal(game.manualing, true, 'Holding pitch < -0.35 on ground enters manualing');
  assert.equal(game.manualLabel, 'NOSE BUTTER', 'Snowboard manual label is NOSE BUTTER');
  assert.ok(evStart.some((e) => e.type === 'manualStart'), 'Should emit manualStart');
  assert.ok(game.comboClock >= 2.0, 'Combo clock must stay frozen while manualing');
  assert.ok(game.comboPts > 1250, 'Manual should award +150 link bonus + ~180 pts/sec');
  assert.ok(game.speed < speedBefore, 'Manual should apply gentle speed drag for risk/reward');

  // Verify Ski & Bike manual labels
  game.swapVehicle('ski');
  stepFrames(game, 2, { pitch: -0.6 });
  assert.equal(game.manualLabel, 'TAIL PRESS', 'Ski manual label is TAIL PRESS');

  game.swapVehicle('bike');
  stepFrames(game, 2, { pitch: -0.6 });
  assert.equal(game.manualLabel, 'WHEELIE', 'MTB manual label is WHEELIE');

  // Tap Jump out of a manual -> BUTTER POP!
  const ptsBeforePop = game.comboPts;
  const evPop = stepFrames(game, 2, (i) => ({ pitch: -0.6, jumpPressed: i === 0 }));
  assert.equal(game.mode, 'air', 'Butter Pop launches into air');
  assert.equal(game.manualing, false, 'Manualing ends on air launch');
  assert.ok(evPop.some((e) => e.type === 'butterPop'), 'Should emit butterPop event');
  assert.ok(game.comboPts >= ptsBeforePop + 250, 'Butter Pop awards +250 combo pts');
});

test('Twin-Tip Skis Slalom Carve Slingshot builds carveFlow and fires speed + boost burst', () => {
  const game = new ApexGame({ seed: 701, vehicle: 'ski' });
  game.boost = 0.3;
  game.speed = 40;
  // Alternate hard Left / Right carves within 1.4s: L -> R (1) -> L (2) -> R (3 -> SLINGSHOT!)
  const ev = stepFrames(game, 40, (i) => {
    if (i < 10) return { steer: -1 };
    if (i < 20) return { steer: 1 };
    if (i < 30) return { steer: -1 };
    return { steer: 1 };
  });
  assert.ok(ev.some((e) => e.type === 'carveSlingshot'), '3rd alternating hard carve should fire carveSlingshot');
  assert.equal(game.carveFlow, 0, 'carveFlow resets after firing slingshot');
  assert.ok(game.comboPts >= 600, 'Carve Slingshot awards +600 pts');
  assert.ok(game.boost >= 0.44, 'Carve Slingshot awards +15% Boost');
});

test('Downhill MTB Smash Rampage chains escalating points and speed bursts', () => {
  const game = new ApexGame({ seed: 702, vehicle: 'bike' });
  let smashFeat = null;
  for (let s = 0; s <= 4 * TRACK.biomeLength * 3 && !smashFeat; s += 300) {
    game.course.update(s);
    smashFeat = game.course.features.find((f) => f.type === 'smash' && f.s > s);
  }
  assert.ok(smashFeat, 'Should find smash lane');
  game.s = smashFeat.s - 2;
  game.u = smashFeat.u;
  game.speed = 44;

  const ev = stepFrames(game, 48, {});
  const smashes = ev.filter((e) => e.type === 'crateSmash');
  assert.ok(smashes.length >= 3, 'Should smash at least 3 crates in sequence');
  assert.ok(game.smashChain >= 3, `smashChain should escalate to >=3, got ${game.smashChain}`);
  // Escalating points: 450 + 900 + 1350 = 2700+ (plus possible 4th crate 1800)
  assert.ok(game.comboPts >= 2700, `Expected escalating Smash Rampage points >= 2700, got ${game.comboPts}`);
});

test('Wingsuit Dive-to-Flare Slingshot and Proximity Heat work in flight', () => {
  const game = new ApexGame({ seed: 703, vehicle: 'wing' });
  game.mode = 'air';
  game.s = 50;
  game.h = 18;
  game.vy = 0;
  game.speed = 50;

  // Dive to charge diveEnergy
  stepFrames(game, 45, { pitch: -0.9 });
  assert.ok(game.diveEnergy >= 0.6, `Diving should build diveEnergy, got ${game.diveEnergy}`);

  // Pull up to trigger Dive-to-Flare Slingshot!
  const speedPreFlare = game.speed;
  const evFlare = stepFrames(game, 4, { pitch: 0.9 });
  assert.ok(evFlare.some((e) => e.type === 'wingFlare'), 'Pulling up after dive should emit wingFlare');
  assert.equal(game.diveEnergy, 0, 'diveEnergy should discharge on flare');
  assert.ok(game.speed >= speedPreFlare + 8, 'Flare should grant +10 m/s speed surge');
  assert.ok(game.vy > 6, 'Flare should grant strong upward vertical lift');

  // Proximity Skimming low over terrain escalates proximityHeat
  game.h = 2.5;
  game.vy = 0;
  game.proximityT = 0;
  for (let i = 0; i < 90; i++) {
    game.h = 2.5; // keep skimming low
    game.step(TICK, { pitch: 0.1 });
  }
  assert.ok(game.proximityHeat >= 2, `Proximity heat should escalate >= 2, got ${game.proximityHeat}`);
});

test('Snowboard Rail & Butter Mastery awards +35%+ bonuses and RAIL SPIN-OUT off rails', () => {
  assert.ok(VEHICLES.board.railBonus >= 1.35, 'Board railBonus >= 1.35');
  assert.ok(VEHICLES.board.grabBonus >= 1.35, 'Board grabBonus >= 1.35');

  const game = new ApexGame({ seed: 704, vehicle: 'board' });
  const rail = game.course.forks[0].lanes.find((f) => f.type === 'rail');
  game.s = rail.s - 2;
  game.u = rail.u;
  game.speed = 42;

  // Ride onto rail, pop off, spin 360°, and land cleanly!
  stepFrames(game, 12, {});
  assert.equal(game.mode, 'rail', 'Should lock onto rail');
  stepFrames(game, 2, (i) => ({ jumpPressed: i === 0 }));
  assert.equal(game.mode, 'air', 'Should pop off rail');
  assert.equal(game.airFromRail, true, 'airFromRail should be true after rail pop');

  const ev = stepFrames(game, 80, (i) => (i < 34 ? { steer: 1 } : {}));
  assert.ok(ev.some((e) => e.type === 'railSpinOut'), 'Spinning off rail on Snowboard should emit railSpinOut');
});

test('Live Calls trigger at s >= 140, track progress, award rewards, and clear after 1.5s', () => {
  const game = new ApexGame({ seed: 801, vehicle: 'board' });
  game.s = 142;
  const evStart = stepFrames(game, 2, {});
  assert.ok(game.liveCall !== null, 'Live Call should activate once s >= 140');
  assert.ok(evStart.some((e) => e.type === 'liveCallStart'), 'Should emit liveCallStart');

  // Force a MANUAL_2S call to test deterministic completion & reward payout, on open snow (the
  // opening fork's long ramps and rails now cover s = 142: plans/course-pacing)
  let quiet = 160;
  for (let tries = 0; tries < 60; tries++, quiet += 20) {
    game.course.update(quiet);
    const busy = [...game.course.features, ...game.course.miniKickers, ...game.course.pads].some((f) => (f.sEnd ?? f.s + (f.length || 10)) > quiet - 5 && f.s < quiet + 140);
    if (!busy) break;
  }
  game.s = quiet;
  game.course.update(game.s);
  game._nextLiveCallS = game.s + 5000; // (the jump ahead must not start the next call)
  game.liveCall = {
    id: 'MANUAL_2S',
    title: 'BUTTER / WHEELIE 1.5s',
    target: 1.5,
    progress: 0,
    rewardPts: 3500,
    completed: false,
    expiresS: game.s + 300,
  };
  game.apex = 0;
  game.repairShards = 0;

  const evComp = stepFrames(game, 96, { pitch: -0.7 });
  assert.ok(evComp.some((e) => e.type === 'liveCallComplete'), 'Should emit liveCallComplete');
  assert.equal(game.liveCallsCompleted, 1, 'liveCallsCompleted should increment');
  assert.ok(game.comboPts >= 3500, 'Should award +3500 pts');
  assert.ok(game.comboMult >= 3, 'Should award +2× mult');
  assert.ok(game.apex >= 0.28, 'Should award +28% APEX');
  assert.equal(game.repairShards, 1, 'Should award +1 Repair Shard');

  // Clears after 1.5s (~90 frames)
  stepFrames(game, 95, {});
  assert.equal(game.liveCall, null, 'Completed Live Call should clear after 1.5s');
});

test('Rival Pack simulates 4 rivals with Overtakes, Takedowns, non-lethal Bumps, and Respawns', () => {
  const game = new ApexGame({ seed: 901, vehicle: 'board' });
  assert.equal(game.rivals.length, 4, 'Should maintain 4 AI rivals');

  // 1. Clean Overtake
  const r0 = game.rivals[0];
  game.s = 50;
  game.u = 0;
  game.speed = 50;
  r0.s = 50.4;
  r0.u = 5.0; // within 12m, not colliding
  r0.speed = 25;
  r0.overtaken = false;
  r0.downedT = 0;
  const evOvertake = stepFrames(game, 5, {});
  assert.ok(evOvertake.some((e) => e.type === 'rivalOvertake'), 'Passing rival within 12m emits rivalOvertake');
  assert.equal(game.rivalsOvertaken, 1);

  // 2. Shoulder Bump (no boost, not bike, no APEX) -> NO wipeout!
  const r1 = game.rivals[1];
  r1.s = game.s + 0.5;
  r1.u = game.u + 0.5;
  r1.h = game.h;
  r1.downedT = 0;
  const shieldsBefore = game.shields;
  const evBump = stepFrames(game, 2, {});
  assert.ok(evBump.some((e) => e.type === 'rivalBump'), 'Non-boost rival contact emits rivalBump');
  assert.equal(game.shields, shieldsBefore, 'Rival bump must NOT cause wipeout or shield loss');

  // 3. Takedown while Boosting!
  const r2 = game.rivals[2];
  r2.s = game.s + 0.5;
  r2.u = game.u;
  r2.h = game.h;
  r2.downedT = 0;
  game.boost = 1.0;
  const evTakedown = stepFrames(game, 2, { boost: true });
  assert.ok(evTakedown.some((e) => e.type === 'rivalTakedown'), 'Boosting into rival emits rivalTakedown');
  assert.equal(game.rivalsTakedown, 1);
  assert.ok(r2.downedT > 2.0, 'Downed rival should tumble for ~2.5s');

  // 4. Respawn ahead once >45m behind
  r0.s = game.s - 60;
  stepFrames(game, 1, {});
  assert.ok(r0.s >= game.s + 90 && r0.s <= game.s + 160, 'Rival >45m behind should respawn 95–150m ahead');
  assert.equal(r0.overtaken, false, 'Respawned rival resets overtaken flag');
});

test('Slalom Gates, Mini-Kickers, and getSummary() new telemetry work cleanly', () => {
  const game = new ApexGame({ seed: 950, vehicle: 'ski' });
  game.s = 20;
  game.u = 0;
  game.speed = 45;

  // Inject slalom gate & mini-kicker directly on course to verify full support
  game.course.slalomGates = [
    { id: 1, s: 22, u: 0, width: 6.5, passed: false, missed: false },
  ];
  game.course.miniKickers = [
    { id: 2, s: 28, u: 0, length: 8, width: 5.5, lipHeight: 2.0, launchVy: 14.0, triggered: false },
  ];

  const ev = stepFrames(game, 25, {});
  assert.ok(ev.some((e) => e.type === 'slalomGate'), 'Passing through slalom gate emits slalomGate');
  assert.equal(game.slalomGatesPassed, 1);
  assert.equal(game.slalomStreak, 1);
  assert.ok(ev.some((e) => e.type === 'miniKickerLaunch'), 'Riding over mini-kicker emits miniKickerLaunch');

  const summary = game.getSummary();
  assert.equal(typeof summary.rivalsOvertaken, 'number');
  assert.equal(typeof summary.rivalsTakedown, 'number');
  assert.equal(typeof summary.liveCallsCompleted, 'number');
  assert.equal(summary.slalomGatesPassed, 1);
});

test('Wingsuit pitch UP genuinely climbs, pitch DOWN dives with speed, and W on ground rocket-flares into flight', () => {
  const game = new ApexGame({ seed: 960, vehicle: 'wing' });

  // Grounded W (pitch > 0.35) immediately rocket-flares wingsuit into air
  assert.equal(game.mode, 'ground');
  stepFrames(game, 2, { pitch: 1 });
  assert.equal(game.mode, 'air', 'Pressing W on ground with wingsuit should rocket-flare into air');

  // Airborne pitch UP (pitch: 1) genuinely climbs (vy > 3 and h increases!)
  game.s = 30;
  game.h = 10;
  game.vy = 0;
  game.wingPitch = 0;
  game.speed = 55;
  const hStartClimb = game.h;
  stepFrames(game, 35, { pitch: 1 });
  assert.ok(game.vy > 3, `Wingsuit pitching UP should climb with vy > 3, got ${game.vy}`);
  assert.ok(game.h > hStartClimb + 2, `Wingsuit height should increase while pitching UP (${hStartClimb} -> ${game.h})`);

  // Airborne pitch DOWN (pitch: -1) genuinely dives (vy < -4 and speed increases!)
  game.h = 30;
  game.vy = 0;
  game.wingPitch = 0;
  game.speed = 50;
  const speedStartDive = game.speed;
  stepFrames(game, 35, { pitch: -1 });
  assert.ok(game.vy < -4, `Wingsuit pitching DOWN should dive with vy < -4, got ${game.vy}`);
  assert.ok(game.speed > speedStartDive + 5, `Wingsuit diving should accelerate forward (${speedStartDive} -> ${game.speed})`);
});

test('Smart Swap recommendation does NOT nag a Skier to switch to Board on neutral Snow', () => {
  const game = new ApexGame({ seed: 961, vehicle: 'ski' });
  // Neutral snow in Bluebird Snowpark, away from forks and transitions
  game.s = 15;
  game.u = 0;
  game._updateRecommendation();
  assert.equal(game.recommendedVehicle, 'ski', 'Skier on neutral Snow should NOT be nagged to switch to Board');
  assert.equal(game.isOptimalVehicle, true, 'Skier is optimal on Snow');

  // Also check Sunset Summit Stadium (biome index 3)
  game.s = TRACK.biomeLength * 3 + 20;
  game.swapVehicle('board');
  game._updateRecommendation();
  assert.equal(game.recommendedVehicle, 'board', 'Boarder on neutral Sunset Snow should NOT be nagged to switch to Ski');
});

test('MTB clean landing triggers Downhill PUMP BOOST and getVehiclePassiveHud() reports all 4 vehicles', () => {
  const game = new ApexGame({ seed: 962, vehicle: 'bike' });
  game.s = 20;
  game.u = 0;
  game.speed = 40;
  game.boost = 0.4;

  // Jump and land cleanly on MTB
  stepFrames(game, 2, (i) => ({ jumpPressed: i === 0 }));
  assert.equal(game.mode, 'air', 'MTB should jump into air');
  const speedInAir = game.speed;
  const boostInAir = game.boost;
  const landEv = [];
  for (let i = 0; i < 80 && game.mode === 'air'; i++) {
    game.step(TICK, {});
    landEv.push(...game.consumeEvents());
  }
  assert.equal(game.mode, 'ground', 'MTB should land cleanly');
  assert.ok(landEv.some((e) => e.type === 'bikePump'), 'Clean MTB landing should emit bikePump');
  assert.ok(game.speed >= speedInAir + 5.5, `MTB Pump Boost should surge speed (+7 m/s), got ${speedInAir} -> ${game.speed}`);
  assert.ok(game.comboPts >= 300, `MTB Pump Boost should award +300 pts, got ${game.comboPts}`);
  assert.ok(game.boost >= boostInAir + 0.09, 'MTB Pump Boost should award +10% Boost');

  // Verify getVehiclePassiveHud() shape across all 4 vehicles
  for (const v of ['board', 'ski', 'bike', 'wing']) {
    game.vehicle = v;
    const hud = game.getVehiclePassiveHud();
    assert.equal(typeof hud.label, 'string');
    assert.equal(typeof hud.value, 'string');
    assert.equal(typeof hud.progress, 'number');
    assert.ok(hud.progress >= 0 && hud.progress <= 1, `progress in [0,1] for ${v}`);
    assert.equal(typeof hud.color, 'string');
    assert.equal(typeof hud.active, 'boolean');
  }
});

test('Dropping into the Rift corridor deploys the wingsuit (no shield cost) and keeps the course streaming', () => {
  const game = new ApexGame('bike', 1337);
  const chasmBase = TRACK.biomeLength * 2;
  const info = game.terrain.getChasmInfo(chasmBase + 200);
  assert.equal(info.inChasm, true, 'The Rift runs through the chasm biome');
  game.s = chasmBase + 200;
  game.u = info.uc;
  game.course.update(game.s);
  game.vehicle = 'bike';
  game.mode = 'air';
  game.h = -8;
  game.vy = -8;
  const shields = game.shields;
  const ev = stepFrames(game, 2, {});
  assert.ok(ev.some((e) => e.type === 'autoChute'), 'Falling into the corridor should auto-deploy the wingsuit');
  assert.equal(game.vehicle, 'wing');
  assert.equal(game.mode, 'air');
  assert.equal(game.shields, shields, 'Auto-chute in the Rift costs no shield');
  const upcomingProps =
    game.course.features.filter((f) => f.s > game.s).length +
    game.course.chasmLaunchers.filter((c) => c.s > game.s).length +
    game.course.skyEvents.filter((e) => e.s > game.s).length;
  assert.ok(upcomingProps > 0, 'Course must have features & sky events streaming ahead in the Rift');

  // The canyon is open rim to rim across the whole run; solid ground starts past the rim
  assert.equal(game.terrain.isVoid(chasmBase + 300, 14), true, 'The canyon spans the whole run');
  assert.equal(game.terrain.isVoid(chasmBase + 300, info.uc), true, 'Canyon centre is open air');
  assert.equal(game.terrain.isVoid(chasmBase + 300, 40), false, 'Solid ground past the rim');

  // Same Rift on the next lap
  const cycleLen = TRACK.biomeLength * 4;
  const c2 = game.terrain.getChasmInfo(cycleLen + chasmBase + 200);
  assert.equal(c2.inChasm, true);
  assert.equal(c2.gapStart, cycleLen + info.gapStart);
  assert.equal(c2.gapEnd, cycleLen + info.gapEnd);
});

test('Rhythm course breathes: tuck lulls every biome, forks spaced, and big air lands within runout', () => {
  const game = new ApexGame({ seed: 77, vehicle: 'board' });
  const forks = new Map();
  const lulls = new Map();

  for (let s = 0; s <= 4 * TRACK.biomeLength; s += 150) {
    game.course.update(s);
    for (const f of game.course.forks) forks.set(f.id, f);
    for (const l of game.course.lulls) lulls.set(l.id, l);
  }

  const sortedForks = [...forks.values()].sort((a, b) => a.s - b.s);
  assert.ok(lulls.size >= 4, `Should generate tuck lulls for breathing room, got ${lulls.size}`);

  // No two forks closer than 150m
  for (let i = 1; i < sortedForks.length; i++) {
    const gap = sortedForks[i].s - sortedForks[i - 1].s;
    assert.ok(gap >= 150, `Forks must breathe (>=150m apart), got ${gap}m`);
  }

  // Big-air kicker launch lands within 85m under stronger gravity (never skips next set)
  const g2 = new ApexGame({ seed: 99, vehicle: 'board' });
  g2.course.update(0);
  const fork0 = g2.course.forks[0];
  const kicker = fork0.lanes.find((l) => l.type === 'kicker');
  g2.s = kicker.s - 2;
  g2.u = kicker.u;
  g2.speed = 48;
  // (plans/course-pacing: the fork kicker is a 0.8 s ramp now)
  for (let i = 0; i < 90 && g2.mode !== 'air'; i++) g2.step(TICK, {});
  assert.equal(g2.mode, 'air', 'Should launch off fork kicker');
  const launchS = g2.s;
  let guard = 0;
  while (g2.mode === 'air' && guard < 180) {
    g2.step(TICK, {});
    guard++;
  }
  assert.equal(g2.mode, 'ground', 'Should land cleanly');
  const airDist = g2.s - launchS;
  // (the one air system has the apex float: about 1.85 s and 88 m here, where the old air flew 66 m)
  assert.ok(airDist >= 35 && airDist <= 95, `Big-air landing distance should be 35-95m, got ${airDist.toFixed(1)}m`);
});

test('Switch & mid-spin landings never crash, and chasm-lip wingsuit swap launches smoothly upward', () => {
  // 1. A board touching down half a turn round (a 180) rides away switch and reverts smoothly
  const midSpin = (vehicle, angle, seed) => {
    const g = new ApexGame({ seed, vehicle });
    g.mode = 'air';
    g.h = 0.2;
    g.vy = -8;
    g.airT = 0.7;
    g.speed = 40;
    Object.assign(g.airTrick, { vehicle, phase: 'rotating', axis: 'spin', dir: 1, unit: vehicle === 'bike' ? 360 : 180, angle, rate: 0, unitsTarget: 1, unitsHeld: 1 });
    const ev = [];
    for (let i = 0; i < 4; i++) {
      g.step(TICK, {});
      ev.push(...g.consumeEvents());
    }
    return { g, ev };
  };
  const b1 = midSpin('board', 180, 55);
  assert.equal(b1.g.mode, 'ground', 'Board must land a 180 switch without crashing');
  assert.ok(b1.g.fakieT > 0, 'Switch landing should initiate smooth auto-revert');

  // 2. A bike touching down sideways or backwards (mid 360) must NOT wipe out: it rides away slower
  for (const angle of [90, 180]) {
    const { g, ev } = midSpin('bike', angle, 56);
    assert.equal(g.mode, 'ground', `Bike landing ${angle} deg into a 360 must ride away`);
    assert.ok(!ev.some((e) => e.type === 'wipeout'), `Bike landing ${angle} deg into a 360 must not wipe out`);
    assert.ok(ev.some((e) => e.type === 'landSketchy'), 'a half-finished spin is a sketchy landing');
    assert.ok(g.speed < 40, 'and it costs speed');
  }

  // 3. Swapping to wingsuit right at the top of a chasm ramp preserves upward climb cleanly
  const g3 = new ApexGame({ seed: 57, vehicle: 'board' });
  const gap1Start = g3.terrain.getChasmInfo(TRACK.biomeLength * 2 + 200).gapStart;
  g3.s = gap1Start - 13;
  g3.h = 1.2;
  g3.speed = 46;
  g3.course.update(g3.s);
  g3.swapVehicle('wing');
  assert.equal(g3.mode, 'air', 'Swapping to wing near chasm must transition to air');
  assert.ok(g3.vy >= 8, `Wingsuit chasm swap should launch upward, got vy=${g3.vy}`);
  assert.ok(g3.wingLaunchAssistT > 0, 'Wingsuit chasm swap should engage thermal lift assist');
  stepFrames(g3, 45, {});
  const clearance = g3.h + g3.terrain.voidDepth(g3.s, g3.u);
  assert.equal(g3.mode, 'air', 'Wingsuit keeps flying into the Rift after the lip swap');
  assert.ok(clearance > 1, `Wingsuit should stay clear of the Rift floor, got clearance=${clearance.toFixed(2)}`);
});

test('Long Exclusive Sport Zones offer varied 5-move pools, Butter/Turbo pads, and spacious Wingsuit thermals/needles/targets', () => {
  const game = new ApexGame({ seed: 2026, vehicle: 'board' });
  const zonesSeen = new Set();
  const gatesSeen = new Map();
  const padsSeen = new Map();
  const skyEventsSeen = new Map();
  const chasmLaunchers = [];

  // two laps (plans/course-pacing: about half the pieces a lap, so pads can skip a lap's acts)
  for (let s = 0; s <= TRACK.biomeLength * 8; s += 100) {
    game.course.update(s);
    zonesSeen.add(game.terrain.getZoneInfo(s).zone.id);
    for (const g of game.course.zoneGates) gatesSeen.set(g.id, g);
    for (const p of game.course.pads) padsSeen.set(p.id, p);
    for (const se of game.course.skyEvents) skyEventsSeen.set(se.id, se);
    for (const cl of game.course.chasmLaunchers) {
      if (!chasmLaunchers.some((c) => c.id === cl.id)) chasmLaunchers.push(cl);
    }
  }

  for (const zid of ['freeride_drop', 'board_park', 'bike_downhill', 'freeride_canyon', 'wing_corridor', 'freeride_sunset', 'ski_slalom']) {
    assert.ok(zonesSeen.has(zid), `Expected zone ${zid} in descent loop`);
  }
  assert.ok(gatesSeen.size >= 5, `Should stream Sport Transition Arches (>=5), got ${gatesSeen.size}`);
  assert.ok(chasmLaunchers.length >= 1, 'Should spawn the Rift launcher at the cliff edge');
  assert.ok(chasmLaunchers[0].rings.length >= 4, 'The Rift threads at least 4 rings along the corridor');
  assert.ok(game.course.planner.plan(0).arches.length >= 1, 'The Rift has an ice arch to thread');
  assert.ok(padsSeen.size >= 2, `Should spawn Butter/Turbo pads in exclusive sections, got ${padsSeen.size}`);

  const skyKinds = new Set([...skyEventsSeen.values()].map((e) => e.kind));
  assert.ok(skyKinds.size >= 2, `Wingsuit corridor must offer multiple activity types beyond rings, got [${[...skyKinds]}]`);

  // Verify chasm elements are spacious (>=45m apart, NEVER hectic 20m spam)
  for (const cl of chasmLaunchers) {
    if (cl.rings.length >= 2) {
      const gap = cl.rings[1].s - cl.rings[0].s;
      assert.ok(gap >= 45, `Chasm rings should be spacious (>=45m apart), got ${gap.toFixed(1)}m`);
      for (const ring of cl.rings) {
        const floor = -game.terrain.riftFloor(ring.s);
        assert.ok(ring.h > floor + 6, `Rift rings float well above the corridor floor (ring ${ring.h.toFixed(1)}, floor ${floor.toFixed(1)})`);
      }
    }
  }

  // Verify Butter Pad manual reward & Wingsuit Sky Event triggers work cleanly
  const gp = new ApexGame({ seed: 101, vehicle: 'board' });
  gp.course.pads.push({ id: 9991, kind: 'butter', s: 40, u: 0, length: 30, width: 10, triggered: false, butterAwarded: false });
  gp.s = 45;
  gp.u = 0;
  gp.manualing = true;
  const padEvs = stepFrames(gp, 3, { pitch: -1 });
  assert.ok(padEvs.some((e) => e.type === 'butterPad' && e.manual), 'Manualing over Butter Pad should award BUTTER PAD bonus');

  const gt = new ApexGame({ seed: 102, vehicle: 'wing' });
  gt.mode = 'air';
  gt.s = 98;
  gt.u = 0;
  gt.h = 10;
  gt.vy = 0;
  gt.speed = 52;
  gt.course.skyEvents.push({ id: 9992, kind: 'needle', s: 100, u: 0, h: 10, radius: 5.2, gapWidth: 10, triggered: false });
  const skyEvs = stepFrames(gt, 5, {});
  assert.ok(skyEvs.some((e) => e.type === 'needleThread'), 'Flying through Twin-Spire Sky Needle should award THREAD THE NEEDLE!');

  // Verify Board vs Ski differentiation & Wingsuit Dive-to-Flare burst
  assert.ok(VEHICLES.ski.baseTopSpeed >= VEHICLES.board.baseTopSpeed + 8, 'Skis should be noticeably faster than Snowboard');
  assert.ok(VEHICLES.board.railBonus >= VEHICLES.ski.railBonus + 0.35, 'Snowboard should dominate rail bonuses');
  assert.ok(VEHICLES.ski.slalomBonus >= 1.4, 'Skis should dominate Super-G slalom gates');

  const gw = new ApexGame({ seed: 88, vehicle: 'wing' });
  gw.mode = 'air';
  gw.h = 18;
  gw.vy = 0;
  gw.speed = 50;
  stepFrames(gw, 18, { pitch: -1 });
  const preFlareSpeed = gw.speed;
  const evs = stepFrames(gw, 8, { pitch: 1 });
  assert.ok(evs.some((e) => e.type === 'wingFlare'), 'Dive-to-Flare should fire wingFlare event');
  assert.ok(gw.wingFlareBurstT > 0.5, 'Dive-to-Flare should activate sustained wingFlareBurstT');
  assert.ok(gw.speed >= preFlareSpeed + 12, `Dive-to-Flare should deliver major speed surge (${preFlareSpeed.toFixed(1)} -> ${gw.speed.toFixed(1)})`);

  // Verify Open Freeride zones accommodate ALL 4 vehicles simultaneously (sky events + butter pad + smash crates)
  const freerideSky = [...skyEventsSeen.values()].filter((e) => !game.terrain.getZoneInfo(e.s).isExclusive);
  const freeridePads = [...padsSeen.values()].filter((p) => !game.terrain.getZoneInfo(p.s).isExclusive);
  assert.ok(freerideSky.length >= 2, `Open Freeride must include overhead Wingsuit Sky Events, got ${freerideSky.length}`);
  assert.ok(freeridePads.length >= 1, `Open Freeride must include Snowboard Butter Pads, got ${freeridePads.length}`);
});

test('Mass Drop mode spawns 32/64-rider packs, auto-swaps vehicles by zone, tracks live racePos, and protects against unfair pack crashes', () => {
  const g32 = new ApexGame({ seed: 2026, vehicle: 'board', massDrop: true, packSize: 32 });
  assert.equal(g32.totalRiders, 32);
  assert.equal(g32.rivals.length, 31, '32-rider Mass Drop should spawn 31 bots');
  assert.ok(g32.racePos >= 20 && g32.racePos <= 32, `Player starts back in the pack, got POS ${g32.racePos}`);

  // 64-rider Mega Drop
  const g64 = new ApexGame({ seed: 2026, vehicle: 'ski', massDrop: true, packSize: 64 });
  assert.equal(g64.totalRiders, 64);
  assert.equal(g64.rivals.length, 63, '64-rider Mega Drop should spawn 63 bots');

  // Verify bots auto-swap to zone exclusive sport (bike in bike_downhill, wing in wing_corridor)
  g32.rivals[0].s = 1600; // inside bike_downhill (1120..1893)
  g32.rivals[1].s = 2533; // inside wing_corridor (2240..3360)
  g32.rivals[1].h = 0;
  stepFrames(g32, 30, {});
  assert.equal(g32.rivals[0].vehicle, 'bike', 'Bot in Downhill MTB zone should auto-swap to bike');
  assert.equal(g32.rivals[1].vehicle, 'wing', 'Bot in Wingsuit Sky Corridor should auto-swap to wing');
  const bot = g32.rivals[1];
  const botClear = bot.h + g32.terrain.voidDepth(bot.s, bot.u);
  assert.ok(botClear > 2.0, `Bot in the Rift should fly above the corridor floor, got clearance=${botClear}`);
  assert.ok(g32.terrain.isVoid(bot.s, bot.u), 'Bot flies inside the Rift corridor');

  // Verify live racePos updates all the way to 1ST PLACE and emits raceMilestone
  g32.s = 4000; // overtake entire pack
  const milestoneEvs = stepFrames(g32, 2, {});
  assert.equal(g32.racePos, 1, 'Player ahead of all bots should be 1ST place');
  assert.equal(g32.bestRacePos, 1);
  assert.ok(milestoneEvs.some((e) => e.type === 'raceMilestone' && e.pos === 1), 'Reaching 1st place should emit raceMilestone');

  // Verify non-lethal pack bump cooldown never removes shields
  const shieldsBefore = g32.shields;
  g32.rivals[2].s = g32.s + 0.4;
  g32.rivals[2].u = g32.u + 0.4;
  g32.rivals[2].h = g32.h;
  g32.rivals[2].downedT = 0;
  stepFrames(g32, 2, {});
  assert.equal(g32.shields, shieldsBefore, 'Mass Drop pack brush must never cause wipeout or shield loss');
  assert.ok(g32.bumpCooldownT > 0, 'Mass Drop pack bump should activate brief cooldown against chain-yeeting');

  const summary = g32.getSummary();
  assert.equal(summary.massDrop, true);
  assert.equal(summary.totalRiders, 32);
  assert.equal(summary.bestRacePos, 1);
  assert.ok(summary.racePos >= 1 && summary.racePos <= 2);
});

test('MultiplayerClient syncs remote human riders with smooth interpolation and automatic bot backfill to 32 riders', () => {
  const game = new ApexGame({ seed: 777, vehicle: 'board', massDrop: true, packSize: 32 });
  const mp = new MultiplayerClient({ serverUrl: '' });
  mp.playerId = 'P1';

  // Server sends 3 live players (P1 = local, P2 & P3 = remote humans)
  mp.applySnapshot(
    [
      ['P1', 'LOCAL', '#00d4ff', 10, 0, 0, 0, 35, 'board', 0, 0],
      ['P2', 'TWITTER-PRO', '#ff2e93', 240, -3.5, 0, 0, 58, 'ski', 1, 0],
      ['P3', 'MOBILE-ACE', '#38f57b', 180, 4.2, 6.5, 0, 62, 'wing', 1, 0],
    ],
    3
  );
  assert.equal(mp.remotePlayers.size, 2, 'Should track 2 remote human players');
  assert.equal(mp.humanCount, 3, 'Should reflect 3 total live humans');

  mp.syncIntoGame(game, 1 / 60);
  assert.equal(game.rivals.length, 31, 'Total rivals should backfill cleanly to 31 (2 humans + 29 bots = 32 riders)');
  const humansInGame = game.rivals.filter((r) => r.isHuman);
  assert.equal(humansInGame.length, 2, 'Both remote human riders should be present in game.rivals');
  assert.equal(humansInGame[0].name, 'TWITTER-PRO');
  assert.equal(humansInGame[1].vehicle, 'wing');

  // Stepping the simulation must NOT overwrite human rider vehicle/AI coordinates
  const prevHumanS = humansInGame[0].s;
  stepFrames(game, 5, {});
  assert.equal(humansInGame[0].s, prevHumanS, 'game.step() must preserve network-driven human coordinates');

  // Riders Republic / Ubisoft standard 15-character gamertag limit & sanitization
  assert.equal(MAX_PLAYER_NAME_LEN, 15);
  assert.equal(sanitizePlayerName('colin_shred!@#123456789'), 'COLIN_SHRED1234');
  assert.equal(sanitizePlayerName('colin_shred!@#123456789').length, 15);

  // Verify Trick King, Zone Kings, Emote, and Live Nemesis -> Revenge (+2,500)
  let nemesisTagged = '';
  let revengeWon = '';
  mp.onNemesis = (e) => { nemesisTagged = e.name; };
  mp.onRevenge = (e) => { revengeWon = e.name; };

  mp.applySnapshot(
    [
      ['P1', 'LOCAL', '#00d4ff', 100, 0, 0, 0, 40, 'board', 0, 0, 12000, ''],
      ['P2', 'TWITTER-PRO', '#ff2e93', 98, -2, 0, 0, 60, 'ski', 1, 0, 24000, '🔥'],
    ],
    2,
    {
      trickKingId: 'P2',
      topScores: [['P2', 'TWITTER-PRO', 24000], ['P1', 'LOCAL', 12000]],
      zoneKings: { board_park: { id: 'P2', name: 'TWITTER-PRO', score: 9500 } },
    }
  );
  assert.equal(mp.trickKingId, 'P2');
  assert.equal(mp.topScores[0].name, 'TWITTER-PRO');
  assert.equal(mp.zoneKings.board_park.name, 'TWITTER-PRO');
  const p2 = mp.remotePlayers.get('P2');
  assert.equal(p2.emote, '🔥');
  assert.equal(p2.isTrickKing, true);

  // P2 overtakes local player -> tagged as NEMESIS
  game.s = 100;
  mp._prevPlayerS = 100;
  p2.s = 98;
  p2.targetS = 108;
  mp.syncIntoGame(game, 0.25);
  assert.equal(nemesisTagged, 'TWITTER-PRO', 'Human overtaking player should trigger Nemesis tag');
  assert.equal(mp.nemesisId, 'P2');

  // Player overtakes Nemesis back -> Revenge bonus (+2,500)!
  const comboBefore = game.comboPts;
  game.s = 120;
  p2.s = 106;
  p2.targetS = 106;
  p2.targetSpeed = 0;
  mp.syncIntoGame(game, 0.05);
  assert.equal(revengeWon, 'TWITTER-PRO', 'Overtaking Nemesis back should trigger Revenge');
  assert.ok(game.comboPts >= comboBefore + 2500, 'Revenge should award +2,500 combo points');
});

test('Live Slipstream Drafting builds slingshot burst and incoming PvP Shove / APEX Wave nudges cleanly without shield loss', () => {
  const game = new ApexGame({ seed: 4242, vehicle: 'ski', massDrop: true, packSize: 32 });
  game.s = 20;
  game.u = -10; // (was -12: the arrival calm's edge scenery now stands at -12.9, s 80: plans/course-pacing)
  game.speed = 45;
  game.boost = 0.2;

  // Place a rival 12m directly ahead matching speed so we stay in their slipstream for ~1.25s
  const lead = game.rivals[0];
  lead.isHuman = true;
  lead.name = 'DRAFT-PRO';
  lead.downedT = 0;
  let burstFired = false;
  for (let i = 0; i < 85; i++) {
    lead.s = game.s + 12;
    lead.u = game.u;
    lead.h = game.h;
    game.step(TICK, {});
    const evs = game.consumeEvents();
    if (evs.some((e) => e.type === 'slipstreamBurst')) {
      burstFired = true;
      break;
    }
  }
  assert.ok(burstFired, 'Drafting 4–24m behind a rival for ~1.15s should fire slipstreamBurst');
  assert.ok(game.speed >= 52, `Slipstream slingshot should surge forward speed, got ${game.speed}`);
  assert.ok(game.boost > 0.35, `Slipstream should charge Nitro boost, got ${game.boost}`);

  // Incoming networked shove & APEX shockwave must NEVER remove shields or cause wipeout
  const shieldsBefore = game.shields;
  const speedBefore = game.speed;
  game.applyNetworkShove('COLIN', 1, 'shove');
  const shoveEvs = game.consumeEvents();
  assert.equal(game.shields, shieldsBefore, 'Network shove must NEVER cause shield loss');
  assert.notEqual(game.mode, 'wipeout', 'Network shove must NEVER trigger unfair wipeout');
  assert.ok(game.vu >= 8, `Network shove should apply lateral nudge, got vu=${game.vu}`);
  assert.ok(game.speed < speedBefore, 'Network shove should apply brief speed wobble');
  assert.ok(shoveEvs.some((e) => e.type === 'networkShoved' && e.fromName === 'COLIN'));
});






test('Wingsuit: boosting and steering (second-finger boost also sets grab) never starts a barrel roll; a real grab does', () => {
  const game = new ApexGame({ seed: 961, vehicle: 'wing' });
  stepFrames(game, 2, { pitch: 1 });
  assert.equal(game.mode, 'air');
  game.h = 25; game.vy = 0; game.speed = 55;
  // touch boost: grab is set by the second finger, grabExplicit is not
  stepFrames(game, 40, { steer: 1, boost: true, grab: true, grabExplicit: false });
  assert.ok(Math.abs(game.spinDeg) < 1, `boost + steer spun the flyer ${game.spinDeg.toFixed(0)} deg`);
  assert.equal(game.mode, 'air');
  stepFrames(game, 20, { grab: true, grabExplicit: true });
  assert.ok(game.spinDeg > 90, 'a deliberate grab still rolls');
});

test('Kickers and bonus rollers launch at the lip, from lip height (no jump up off the ramp face)', () => {
  for (const vehicle of ['board', 'ski', 'bike']) {
    const game = new ApexGame({ seed: 77, vehicle });
    game.course.update(400);
    const f = game.course.features.find((x) => x.type === 'kicker' && x.s > 60);
    assert.ok(f, 'a kicker exists');
    game.s = f.s - 6; game.u = f.u; game.vu = 0; game.h = 0; game.speed = 40; game.mode = 'ground';
    let launched = null;
    for (let i = 0; i < 120 && !launched; i++) {
      const prevH = game.h;
      game.step(TICK, {});
      if (game.mode === 'air') launched = { s: game.s, prevH };
      game.consumeEvents();
    }
    assert.ok(launched, `${vehicle} launched`);
    assert.ok(launched.s >= f.s + f.length - 0.01, `${vehicle} left at s ${launched.s.toFixed(2)}, lip at ${(f.s + f.length).toFixed(2)}`);
    assert.ok(launched.prevH > f.lipHeight * 0.85, `${vehicle} rode up the ramp face (h ${launched.prevH.toFixed(2)} of ${f.lipHeight})`);
  }
});

test('a swap asked for during a wipeout applies at the get-up instead of being dropped', () => {
  const g = new ApexGame({ seed: 11, vehicle: 'board' });
  g.step(TICK, {});
  g._triggerWipeout('TEST');
  assert.equal(g.mode, 'wipeout');
  g.step(TICK, { swapVehicle: 'bike' });
  assert.equal(g.vehicle, 'board', 'no swap mid-crash');
  for (let i = 0; i < 400 && g.mode === 'wipeout'; i++) g.step(TICK, {});
  assert.notEqual(g.mode, 'wipeout');
  assert.equal(g.vehicle, 'bike', 'queued swap applied on recovery');
  assert.equal(g.pendingSwap, null);
});
