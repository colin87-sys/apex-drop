// Shared boss-jump ride helper for tests/boss*.test.mjs (plans/boss-jumps/briefs/00-shared-prep.md P5).
import { ApexGame } from '../../src/sim/game.js';
import { BOSS_OPTS } from '../../src/sim/boss.js';

const cache = new Map();

/**
 * Ride straight into boss n at a fixed speed ratio (of the rider's own cruise), popping at the lip
 * when `pop`. Returns { last, speed, cruise, boss, apex, T, events }:
 *   last   the game's lastBoss record (tier, x, perched, fell, ...)
 *   apex   the highest the rider rose above the take-off line (m), measured from the sim's vy
 *   T      seconds in the air from the boss launch to the final touchdown
 *   Tf     seconds of the float itself (launch to touchdown, or to the perch)
 *   events every event emitted from the launch on
 * opts: { dt } the fixed step (default 1/60), { cache: false } to ride fresh (e.g. after patching
 * BOSS_KICK), { aim: true } to ride with TORII's aiming game on (off here by default: these rides
 * fly the centre line). Results are cached per (vehicle, n, ratio, pop, seed, dt): the sim is deterministic.
 */
export function rideBoss(vehicle, n, ratio, pop, seed = 1337, opts = {}) {
  const dt = opts.dt || 1 / 60;
  const useCache = opts.cache !== false;
  const key = `${vehicle}|${n}|${ratio}|${pop}|${seed}|${dt}|${!!opts.track}|${!!opts.aim}`;
  if (useCache && cache.has(key)) return cache.get(key);
  const aimWas = BOSS_OPTS.pagodaAim;
  BOSS_OPTS.pagodaAim = !!opts.aim;
  try {
    return ride(vehicle, n, ratio, pop, seed, opts, dt, key, useCache);
  } finally {
    BOSS_OPTS.pagodaAim = aimWas;
  }
}

function ride(vehicle, n, ratio, pop, seed, opts, dt, key, useCache) {
  const g = new ApexGame({ seed, vehicle, boss: true, massDrop: false, packSize: 5 });
  let b = null;
  for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
  g.s = b.lipS - 70;
  g.u = 0;
  g.h = 0;
  g.mode = 'ground';
  let rise = 0;
  let apex = 0;
  let T = 0;
  let Tf = 0;
  let launched = false;
  const events = [];
  const track = []; // [lip-relative x, world y of the rider] each air tick (opts.track)
  for (let i = 0; i < 15 / dt && !g.lastBoss; i++) {
    if (g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * ratio;
    if (pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
    g.step(dt, {});
    let launchFrame = false;
    for (const ev of g.consumeEvents() || []) {
      if (ev.type === 'bossLaunch') launched = launchFrame = true;
      if (launched) events.push(ev);
    }
    if (launched && g.mode === 'air') {
      T += dt;
      if (opts.track) track.push([g.s - b.lipS, g.terrain.groundY(g.s, g.u) + g.h]);
      // vy is relative to the take-off line, so its integral is the height above that line
      // (only until a perch, or the pagoda roof, takes over the vertical)
      // (the launch tick counts half: the fixed step brackets the true arc by +-vy dt / 2)
      if (g.bossAir && !g.bossAir.perched && !g.bossAir.roofed) {
        rise += g.vy * dt * (launchFrame ? 0.5 : 1);
        Tf += dt;
        apex = Math.max(apex, rise);
      }
    }
  }
  const r = { last: g.lastBoss, speed: g.speed, cruise: g.bossAir?.cruise, boss: b, apex, T, Tf, events, track };
  if (useCache) cache.set(key, r);
  return r;
}
