// APEX DROP — style profile per toy character (rider animation plan, section 8). Everything else is shared.
//
// stance:   'regular' (left foot forward on the board) or 'goofy' (right foot forward: the runtime mirrors the pose)
// loose:    spring looseness for the free arm, head and accessories (1 = default, higher = floppier)
// celebrate: the character's signature celebration clip in the char pack (full body) and its upper-body version
// absorb:   landing depth multiplier (heavy characters sink deeper)
// tweak:    how far grabs are tweaked (multiplies the grab hold sway)
import { TOY_THEMES } from '../toy/catalog.js';

export const PERSONALITY = {
  super_shred: { stance: 'regular', loose: 0.9, absorb: 1.0, tweak: 1.1, celebrate: 'char_super_shred' },
  samurai: { stance: 'goofy', loose: 0.55, absorb: 0.9, tweak: 0.6, celebrate: 'char_samurai' },
  rawr: { stance: 'regular', loose: 1.5, absorb: 1.2, tweak: 1.2, celebrate: 'char_rawr' },
  shark: { stance: 'goofy', loose: 1.1, absorb: 1.0, tweak: 1.2, celebrate: 'char_shark' },
  bass_drop: { stance: 'regular', loose: 1.2, absorb: 1.0, tweak: 1.0, celebrate: 'char_bass_drop' },
  unicorn: { stance: 'regular', loose: 1.3, absorb: 0.85, tweak: 1.0, celebrate: 'char_unicorn' },
  pirate_captain: { stance: 'goofy', loose: 1.0, absorb: 1.05, tweak: 0.9, celebrate: 'char_pirate_captain' },
  yeti: { stance: 'regular', loose: 0.7, absorb: 1.35, tweak: 0.8, celebrate: 'char_yeti' },
  retro_tv: { stance: 'regular', loose: 0.5, absorb: 0.9, tweak: 0.7, celebrate: 'char_retro_tv' },
  flame_puffer: { stance: 'goofy', loose: 0.9, absorb: 1.1, tweak: 1.0, celebrate: 'char_flame_puffer' },
};
export const DEFAULT_PERSONALITY = { stance: 'regular', loose: 1, absorb: 1, tweak: 1, celebrate: 'char_super_shred' };

/** The toy theme an outfit dresses (by its top, then head), or null. */
export function themeForOutfit(outfit = {}) {
  for (const slot of ['top', 'head', 'bottom', 'feet']) {
    const id = outfit[slot];
    if (!id) continue;
    for (const [theme, pieces] of Object.entries(TOY_THEMES)) if (pieces[slot] === id) return theme;
  }
  return null;
}

export function personalityFor(outfit) {
  const theme = themeForOutfit(outfit);
  return { theme, ...(PERSONALITY[theme] || DEFAULT_PERSONALITY) };
}
