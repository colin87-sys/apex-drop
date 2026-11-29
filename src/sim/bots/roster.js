// APEX DROP — Bot roster v2: tiers, trait ranges and the 10 named ladder rivals.
// Source: plans/bots-and-progression/roster.json (copied here so the sim has no JSON import).
// All traits are 0..1. Traits change decisions and mistake rates, never physics caps.

import { randRange } from '../rng.js';

export const TIER_TRAIT_RANGES = {
  contender: { pace: [0.6, 0.85], swapIQ: [0.6, 0.9], nitroIQ: [0.5, 0.8], consistency: [0.7, 0.9], aggression: [0.2, 0.7], risk: [0.3, 0.7] },
  midpack: { pace: [0.35, 0.6], swapIQ: [0.35, 0.65], nitroIQ: [0.25, 0.55], consistency: [0.5, 0.75], aggression: [0.1, 0.5], risk: [0.2, 0.6] },
  filler: { pace: [0.1, 0.35], swapIQ: [0.15, 0.4], nitroIQ: [0.05, 0.3], consistency: [0.35, 0.6], aggression: [0.0, 0.3], risk: [0.1, 0.5] },
};

export const TRAIT_KEYS = ['pace', 'swapIQ', 'nitroIQ', 'consistency', 'aggression', 'risk'];
// Skill traits that the difficulty scale multiplies (personality traits stay as they are)
const SKILL_TRAITS = ['pace', 'swapIQ', 'nitroIQ', 'consistency'];

/**
 * Ladder rivals, #10 PIP up to #1 VEGA. `style` drives the brain's Nitro plan and quirks:
 *   cautious   always takes the safe line, boosts only when clear
 *   stubborn   stays on the bike 3-5 s too long when the biome turns to snow
 *   late       saves Nitro for the final third of the race
 *   glitch     always takes the risky line, fast when clean, crashes often
 *   drafter    hunts slipstreams, holds Nitro for the slingshot
 *   contact    shoulders into lanes (same contact rules as the player)
 *   flyer      best in the wingsuit corridor (clean, aggressive lines there)
 *   frontrun   spends early, fades in the final 30%
 *   clean      perfect swaps, almost no mistakes
 *   apex       best vehicle for every biome, uses every system
 */
export const LADDER = [
  { rank: 10, id: 'pip', name: 'PIP', tag: 'FRESH TRACKS', home: 'board', outfitSet: 'set_street_shredder', style: 'cautious', color: '#7cf5c8',
    traits: { pace: 0.45, swapIQ: 0.55, nitroIQ: 0.40, consistency: 0.80, aggression: 0.10, risk: 0.15 },
    line: 'Takes every B-line. Take the A-lines.' },
  { rank: 9, id: 'bruno', name: 'BRUNO', tag: 'THE TANK', home: 'bike', outfitSet: 'set_alpine_yeti', style: 'stubborn', color: '#c8783c',
    traits: { pace: 0.50, swapIQ: 0.40, nitroIQ: 0.50, consistency: 0.75, aggression: 0.70, risk: 0.40 },
    line: 'Stays on the bike too long on snow. Pass him there.' },
  { rank: 8, id: 'mika', name: 'MIKA', tag: 'METRONOME', home: 'ski', outfitSet: 'set_retro_crt', style: 'late', color: '#b7b7ff',
    traits: { pace: 0.62, swapIQ: 0.70, nitroIQ: 0.55, consistency: 0.92, aggression: 0.15, risk: 0.25 },
    line: 'Saves her Nitro for the final third. Build a gap early.' },
  { rank: 7, id: 'juno', name: 'JUNO', tag: 'GLITCH', home: 'board', outfitSet: 'set_cyber_droid', style: 'glitch', color: '#e879f9',
    traits: { pace: 0.72, swapIQ: 0.65, nitroIQ: 0.80, consistency: 0.45, aggression: 0.35, risk: 0.95 },
    line: 'Always the XL line. Stay clean and wait for the crash.' },
  { rank: 6, id: 'siggi', name: 'SIGGI', tag: 'LONGSHIP', home: 'ski', outfitSet: 'set_frost_viking', style: 'drafter', color: '#7dd3fc',
    traits: { pace: 0.70, swapIQ: 0.75, nitroIQ: 0.65, consistency: 0.80, aggression: 0.55, risk: 0.40 },
    line: 'Drafts you and slingshots late. Break the tow.' },
  { rank: 5, id: 'rex', name: 'REX', tag: 'ROCKFALL', home: 'bike', outfitSet: 'set_apex_shark', style: 'contact', color: '#ff6d24',
    traits: { pace: 0.78, swapIQ: 0.75, nitroIQ: 0.70, consistency: 0.78, aggression: 0.90, risk: 0.60 },
    line: 'Owns the canyon. Beat him before the dirt.' },
  { rank: 4, id: 'nova', name: 'NOVA', tag: 'SKYLARK', home: 'wing', outfitSet: 'set_apex_puffer', style: 'flyer', color: '#10e88a',
    traits: { pace: 0.80, swapIQ: 0.90, nitroIQ: 0.75, consistency: 0.82, aggression: 0.30, risk: 0.70 },
    line: 'Gains time in the wingsuit. Lead into the chasm.' },
  { rank: 3, id: 'zara', name: 'ZARA', tag: 'REDLINE', home: 'ski', outfitSet: 'set_alpine_pro', style: 'frontrun', color: '#ffe12b',
    traits: { pace: 0.92, swapIQ: 0.85, nitroIQ: 0.85, consistency: 0.70, aggression: 0.60, risk: 0.80 },
    line: 'Leads early, fades late. Pressure her at the end.' },
  { rank: 2, id: 'kai', name: 'KAI', tag: 'CLEAN LINE', home: 'board', outfitSet: 'set_cyber_samurai', style: 'clean', color: '#00d4ff',
    traits: { pace: 0.95, swapIQ: 1.00, nitroIQ: 0.90, consistency: 0.95, aggression: 0.40, risk: 0.50 },
    line: 'Perfect swaps, almost no mistakes. Only a clean run beats KAI.' },
  { rank: 1, id: 'vega', name: 'VEGA', tag: 'THE APEX', home: 'any', outfitSet: 'set_dj_mello', style: 'apex', color: '#ffd700',
    traits: { pace: 1.00, swapIQ: 1.00, nitroIQ: 1.00, consistency: 0.92, aggression: 0.65, risk: 0.70 },
    line: 'Uses every system you have. No hidden speed.' },
];

export const LADDER_BY_ID = Object.fromEntries(LADDER.map((r) => [r.id, r]));

// Until the Rider Rating / ladder lands (plan phase 4), every race uses solo mode's four faces.
export const DEFAULT_RIVALS = ['kai', 'zara', 'rex', 'nova'];

/** How many bots of each tier ride in a field of `botCount` (rivals first). */
export function tierCounts(botCount, rivalCount) {
  const rivals = Math.min(rivalCount, botCount);
  const rest = botCount - rivals;
  if (rest <= 0) return { rival: rivals, contender: 0, midpack: 0, filler: 0 };
  // 63 bots -> 4 / 10 / 25 / 24, 31 bots -> 4 / 6 / 11 / 10 (plans/bots-and-progression 5.1)
  const contender = Math.round(rest * (botCount >= 48 ? 10 / 59 : 6 / 27));
  const midpack = Math.round((rest - contender) * (botCount >= 48 ? 25 / 49 : 11 / 21));
  const filler = rest - contender - midpack;
  return { rival: rivals, contender, midpack, filler };
}

/** Deterministic traits for a non-rival bot. */
export function rollTraits(tierName, seed, botId) {
  const ranges = TIER_TRAIT_RANGES[tierName];
  const t = {};
  TRAIT_KEYS.forEach((k, i) => {
    const [lo, hi] = ranges[k];
    t[k] = randRange(lo, hi, seed, botId, 101 + i);
  });
  return t;
}

/** Difficulty scale on the skill traits only (plan section 7). */
export function scaleTraits(traits, skillScale) {
  const out = { ...traits };
  for (const k of SKILL_TRAITS) out[k] = Math.max(0, Math.min(1, traits[k] * skillScale));
  return out;
}
