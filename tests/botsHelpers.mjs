// Shared scripted-player profiles and state hashing for the bot tests and harness.
import { TICK } from '../src/sim/constants.js';

export const PROFILES = {
  cruiser: { swap: false, boost: false, apex: false },
  swapper: { swap: true, boost: false, apex: false },
  racer: { swap: true, boost: true, apex: true },
};

/** Same scripted inputs as tools/bots/race-baseline.mjs. */
export function inputFor(game, prof, frame) {
  const inp = { steer: Math.sin(frame / 90) * 0.25 };
  if (prof.swap && game.recommendedVehicle && game.recommendedVehicle !== game.vehicle && frame % 20 === 0) {
    inp.swapVehicle = game.recommendedVehicle;
  }
  if (prof.boost) inp.boost = game.boost > 0.4 || game.boosting;
  if (prof.apex && game.apex >= 0.99) inp.apexPressed = true;
  return inp;
}

/** FNV-1a over a list of numbers rounded to 1e-6. */
export function hashNumbers(nums) {
  let h = 0x811c9dc5;
  for (const n of nums) {
    const s = Number.isFinite(n) ? Math.round(n * 1e6).toString(36) : String(n);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= 0x2c;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function stateHash(game) {
  const nums = [game.s, game.u, game.h, game.speed, game.boost, game.apex, game.score, game.racePos];
  for (const r of game.rivals) nums.push(r.s, r.u, r.h, r.speed, r.downedT, r.vehicle.length, r.vehicle.charCodeAt(0));
  return hashNumbers(nums);
}

export function runFrames(game, prof, seconds, { noCrash = true, onTick } = {}) {
  const frames = Math.round(seconds / TICK);
  for (let f = 0; f < frames; f++) {
    if (game.over) break;
    if (noCrash) game.shields = 3;
    game.step(TICK, inputFor(game, prof, f));
    game.consumeEvents();
    if (onTick) onTick(game, f);
  }
}
