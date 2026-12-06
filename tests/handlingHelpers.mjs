// Shared helpers for v2 handling tests: a clean, feature-free stretch of mountain.
import { ApexGame } from '../src/sim/game.js';
import { TICK } from '../src/sim/constants.js';

export const HOME_S = { board: 100, ski: 100, bike: 1500, wing: 100 }; // alpine snow / canyon dirt (was 300 / 1000: moved onto flat calm for the 1120 m biomes, plans/course-pacing)

/** Build a v2 game parked on an empty stretch (no features, obstacles, rivals) at steady cruise. */
export function cleanGame(vehicle, { handling = 2, s = HOME_S[vehicle], settle = 3 } = {}) {
  const g = new ApexGame({ seed: 4242, vehicle, massDrop: false, handling });
  g.s = s;
  const c = g.course;
  c.update = () => {};
  for (const k of ['features', 'miniKickers', 'chasmLaunchers', 'obstacles', 'pickups', 'pads', 'slalomGates', 'skyEvents']) {
    if (Array.isArray(c[k])) c[k] = [];
  }
  c.isInLull = () => false;
  g.rivals = [];
  g._stepRivals = () => {};
  g._stepLiveCalls = () => {};
  g.invulnT = 1e9;
  g.u = 0;
  run(g, settle, {});
  return g;
}

export function run(g, seconds, input) {
  const n = Math.round(seconds / TICK);
  const events = [];
  for (let i = 0; i < n; i++) {
    const inp = typeof input === 'function' ? input(i * TICK, g) : input;
    g.step(TICK, inp);
    events.push(...g.consumeEvents());
    if (g.mode === 'air' && g.vehicle !== 'wing' && g.h < 0.01) g.h = 0;
  }
  return events;
}

/** Feel metrics measured in the real sim (see plans/vehicle-handling/PLAN.md §5.3). */
export function signature(vehicle) {
  // Lane change: full stick from straight until 8.6 m sideways (no release)
  const a = cleanGame(vehicle);
  a.u = -4.3;
  let lane = null;
  run(a, 1.5, (t, g) => {
    if (lane === null && g.u >= 4.3) lane = t;
    return { steer: 1 };
  });
  // Coast: sideways metres after releasing a 0.6 s full turn
  const b = cleanGame(vehicle);
  b.u = -8;
  run(b, 0.6, { steer: 1 });
  const u0 = b.u;
  run(b, 2.4, {});
  const coast = b.u - u0;
  // Edge swap: hold full left 1 s, then full right: time until travel direction flips
  const c = cleanGame(vehicle);
  c.u = 6;
  run(c, 1.0, { steer: -1 });
  let swap = null;
  run(c, 1.0, (t, g) => {
    if (swap === null && g.vu >= 0) swap = t;
    return { steer: 1 };
  });
  return { lane, coast, swap, speed: c.speed };
}
