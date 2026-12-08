// Feel pass G1 (fun-research/FEEL_PASS_PLAN.md, route C): the world clock. The game advances the simulation by
// SIM.WORLD_RATE of real time, so gravity 15 (sim) reads 12.5 m/s^2 to the player (the landing pass; the feel pass had
// 10, "way too floaty"), every jump lands where it did and hangs 9.5% longer. The simulation itself is untouched: this file checks the clock, the unit helpers, and that the
// faithful map's kickers run at their real design speeds in real units.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'glacier'; // case (d): the faithful map's kickers (the clock cases do not depend on the map)
const { SIM, AIR, realTime, realSpeed, simTime, simSpeed, simAccel } = await import('../src/config.js');
const { createFixedStep } = await import('../src/sim/loop.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const L = await import('../src/park/layout.js');

const K = Math.sqrt(12.5 / 15), G = 12.5, AIR1 = 1 / K; // AIR1: a 1.0 s sim air in real seconds (1.0954)

test('G1 the world clock is sqrt(12.5 / 15): gravity 15 sim is 12.5 real', () => {
  assert.ok(Math.abs(SIM.WORLD_RATE - K) < 1e-12, `WORLD_RATE ${SIM.WORLD_RATE}`);
  assert.equal(AIR.GRAVITY, 15, 'the simulation keeps its own units');
  assert.ok(Math.abs(AIR.GRAVITY * SIM.WORLD_RATE ** 2 - G) < 1e-9);
});

test('G1 (a) 600 frames of 1/60 s through the clock run 1095 or 1096 fixed steps', () => {
  let n = 0;
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: () => n++ });
  for (let i = 0; i < 600; i++) loop.advance((1 / 60) * SIM.WORLD_RATE);
  assert.ok(n === 1095 || n === 1096, `steps ${n}`);
});

test('G1 (b) a rider thrown straight up at 7.5 m/s sim lands after 1.0 s sim = 1.0954 s real; real gravity 12.5', () => {
  const r = createRider();
  const g0 = groundAt(r.x, r.z);
  r.mode = 'AIR';
  r.y = g0; r.vx = 0; r.vz = 0; r.vy = 7.5;
  r.landing = { time: 1, x: r.x, z: r.z }; r.landingAt = r.time;
  let simT = 0, frames = 0, top = r.y;
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: (dt) => {
    if (r.mode !== 'AIR') return;
    r.step(dt, {}); simT += dt; top = Math.max(top, r.y);
  } });
  while (r.mode === 'AIR' && frames < 600) { loop.advance((1 / 60) * SIM.WORLD_RATE); frames++; }
  assert.notEqual(r.mode, 'AIR', 'landed');
  assert.ok(Math.abs(simT - 1.0) < 0.02, `sim air ${simT.toFixed(3)} s`);
  const real = frames / 60;
  assert.ok(Math.abs(real - AIR1) < 0.03, `real air ${real.toFixed(3)} s (by the frame clock)`);
  assert.ok(Math.abs(realTime(simT) - AIR1) < 0.03, `realTime ${realTime(simT)}`);
  // height over the real time down (half the air): 2 h / t^2
  const h = top - g0, tDown = realTime(1.0) / 2;
  assert.ok(Math.abs(2 * h / tDown ** 2 - G) < 0.06, `apex ${h.toFixed(3)} m, real g ${(2 * h / tDown ** 2).toFixed(3)}`);
});

test('G1 (c) the unit helpers invert each other', () => {
  assert.ok(Math.abs(realSpeed(simSpeed(16)) - 16) < 1e-12);
  assert.ok(Math.abs(realTime(simTime(0.36)) - 0.36) < 1e-12);
  assert.ok(Math.abs(simAccel(G) - 15) < 1e-9, 'real gravity 12.5 is 15 sim');
  assert.ok(Math.abs(realSpeed(19.6) - 19.6 * K) < 1e-9, 'a Glacier kicker mapped to 19.60 sim runs at 17.89 real');
});

// (d) the adaptation still maps every kicker's real design speed through gravity (x sqrt(15 / 10)), so its flight meets
// the real landing; under the landing pass's clock the player reads it sqrt(12.5 / 10) = 1.118 x the game's own speed,
// with gravity 12.5 in place of 10: the same landing, 10.6% less air than Shredders'.
test('G1 (d) Glacier: every kicker\'s design speed is its real design speed (vReal) x sqrt(15 / 10), read 1.118 x vReal in real units', () => {
  const ks = L.KICKERS.filter((k) => k.vReal != null);
  assert.equal(L.MAP_ID, 'glacier');
  assert.equal(ks.length, L.KICKERS.length, 'every Glacier kicker carries its real design speed');
  assert.ok(ks.length >= 131, `kickers: ${ks.length}`);
  const bad = ks.filter((k) => Math.abs(k.v - k.vReal * Math.sqrt(1.5)) > 0.01 || Math.abs(realSpeed(k.v) - k.vReal * Math.sqrt(G / 10)) > 0.012).map((k) => `${k.id} ${k.v} sim -> ${realSpeed(k.v).toFixed(3)} real vs ${k.vReal}`);
  assert.deepEqual(bad, []);
});
