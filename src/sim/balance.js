// APEX DROP — Vehicle balance v2 helpers (behind `balance=2`). Plan: plans/vehicle-balance/PLAN.md.
// Pure functions shared by the player sim and the bots, so both play by the same economy.

import { BALANCE_V2 } from './constants.js';
import { synergyOf } from './pace.js';

/** A vehicle "suits" the terrain when its biome synergy is at least this. */
export const SUITS_SYNERGY = 1.1;

/** Does this vehicle suit the biome (or the chasm, for the wingsuit)? */
export function suitsTerrain(vehicle, biome, balance = 2) {
  return synergyOf({ vehicle, surface: biome.surface, biomeId: biome.id, balance }) >= SUITS_SYNERGY;
}

/** APEX fill multiplier for the player right now. */
export function apexFillScale(game) {
  const biome = game.terrain.getBiomeInfo(Math.max(0, game.s)).biome;
  const chasm = game.terrain.getChasmInfo(game.s);
  const suits = game.vehicle === 'wing' ? chasm.inChasm || biome.id === 'chasm' : suitsTerrain(game.vehicle, biome, game.balance);
  return BALANCE_V2.apexFillMul * (suits ? 1 : BALANCE_V2.apexOffTerrainMul);
}

/** Is `sig` one of the current vehicle's signature moves? */
export function isSignature(vehicle, sig) {
  const list = BALANCE_V2.signature[vehicle];
  return !!(list && list.includes(sig));
}

/**
 * APEX perk for a discrete signature move: returns the extra score multiplier and extends the burn
 * (up to perkExtendMax per APEX). Outside APEX, or for another vehicle's move, it returns 1.
 */
export function apexPerk(game, sig) {
  if (!(game.apexActiveT > 0) || !isSignature(game.vehicle, sig)) return 1;
  const room = BALANCE_V2.perkExtendMax - (game.apexPerkExtT || 0);
  if (room > 0) {
    const add = Math.min(room, BALANCE_V2.perkExtendT);
    game.apexActiveT += add;
    game.apexPerkExtT = (game.apexPerkExtT || 0) + add;
  }
  return BALANCE_V2.perkScoreMul;
}

/** APEX perk multiplier for continuous signature points (grinds, wheelies, skims): no extension. */
export function apexPerkMul(game, sig) {
  return game.apexActiveT > 0 && isSignature(game.vehicle, sig) ? BALANCE_V2.perkScoreMul : 1;
}

/** Bottom-left vehicle card text (v2): the moves that fill APEX at full rate and get the APEX perk. */
export const SIGNATURE_HUD = {
  board: 'RAILS · TRICKS · BUTTERS',
  ski: 'GATES · CARVES · POPS',
  bike: 'SMASH · PUMP · WHEELIE',
  wing: 'RINGS · SKIM · FLARE',
};
