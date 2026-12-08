// APEX DROP — which toy part files a rider outfit uses. Themes map here as their toy parts land;
// anything not mapped yet falls back to the base helmet / hoodie / cargo / boots.
import { animV2Enabled, TOY_OPT_OUT_KEY } from '../anim/flags.js';

export const TOY_BASE_PATH = './assets/toy/';

export const TOY_BASE_PARTS = {
  head: 'toy_head_base.glb',
  top: 'toy_top_hoodie.glb',
  bottom: 'toy_bottom_cargo.glb',
  feet: 'toy_feet_boots.glb',
};

/** Toy themes built so far (tools/models/blender/toy/chars/<theme>.py) and the catalogue pieces they dress. */
export const TOY_THEMES = {
  shark: { head: 'head_shark', top: 'top_shark_parka', bottom: 'bottom_shark_joggers', feet: 'feet_shark_stompers' },
  yeti: { head: 'head_yeti_horned', top: 'top_yeti_vest', bottom: 'bottom_yeti_fur', feet: 'feet_yeti_paws' },
  retro_tv: { head: 'head_crt_tv', top: 'top_varsity_jacket', bottom: 'bottom_denim_cuff', feet: 'feet_retro_runners' },
  samurai: { head: 'head_oni_samurai', top: 'top_samurai_haori', bottom: 'bottom_samurai_hakama', feet: 'feet_samurai_tabi' },
  flame_puffer: { head: 'head_crown_flame', top: 'top_puffer_down', bottom: 'bottom_puffer_pants', feet: 'feet_moon_boots' },
  // second pack: these replace the themes of the remaining sets
  super_shred: { head: 'head_pro_helmet', top: 'top_alpine_shell', bottom: 'bottom_alpine_pants', feet: 'feet_snow_boots' },
  rawr: { head: 'head_bear_beanie', top: 'top_street_hoodie', bottom: 'bottom_baggy_cargo', feet: 'feet_skate_kicks' },
  bass_drop: { head: 'head_marshmello', top: 'top_dj_bomber', bottom: 'bottom_dj_track', feet: 'feet_led_hightops' },
  unicorn: { head: 'head_cat_cyber', top: 'top_cyber_mech', bottom: 'bottom_cyber_legs', feet: 'feet_cyber_thrusters' },
  pirate_captain: { head: 'head_viking', top: 'top_viking_armor', bottom: 'bottom_viking_breeches', feet: 'feet_viking_boots' },
};

/** Toy riders are on by default; opt out with ?toy=0 (remembered until ?toy=1). A build can default them off. */
export function toyRidersEnabled() {
  // the new animator (the default, see anim/flags.js) is built on the toy rig, so it brings the toy riders with it
  if (animV2Enabled()) return true;
  try {
    const q = new URLSearchParams(globalThis.location?.search || '');
    if (q.has('toy')) {
      const on = q.get('toy') !== '0';
      if (on) globalThis.localStorage?.removeItem(TOY_OPT_OUT_KEY);
      else globalThis.localStorage?.setItem(TOY_OPT_OUT_KEY, '1');
      return on;
    }
    if (globalThis.localStorage?.getItem(TOY_OPT_OUT_KEY) === '1') return false;
  } catch {
    // storage blocked: fall through to the build default
  }
  // a build can turn toy riders off by default: VITE_TOY_RIDERS=0 npx vite build
  return import.meta.env?.VITE_TOY_RIDERS !== '0';
}

/** Display names for sets and pieces whose toy theme replaced the original one (same ids, so saves keep working). */
export const TOY_NAMES = {
  set_alpine_pro: { name: 'SUPER SHRED', tag: 'CAPED HERO', category: 'WACKY', swatch: '#3d5ee8' },
  head_pro_helmet: { name: 'WINGED HERO HELM', tag: 'SUPER SHRED' },
  top_alpine_shell: { name: 'HERO CAPE SUIT', tag: 'SUPER SHRED' },
  bottom_alpine_pants: { name: 'POWER SHORTS', tag: 'SUPER SHRED' },
  feet_snow_boots: { name: 'HERO BOOTS', tag: 'SUPER SHRED' },
  set_street_shredder: { name: 'RAWR', tag: 'DINO ONESIE', category: 'WACKY', swatch: '#8fd13a' },
  head_bear_beanie: { name: 'DINO HOOD', tag: 'RAWR' },
  top_street_hoodie: { name: 'DINO ONESIE', tag: 'RAWR' },
  bottom_baggy_cargo: { name: 'TAIL PANTS', tag: 'RAWR' },
  feet_skate_kicks: { name: 'DINO FEET', tag: 'RAWR' },
  set_dj_mello: { name: 'BASS DROP', tag: 'SPEAKER DJ', category: 'WACKY', swatch: '#e83ad0' },
  head_marshmello: { name: 'SUBWOOFER CANS', tag: 'BASS DROP' },
  top_dj_bomber: { name: 'BOOMBOX BOMBER', tag: 'BASS DROP' },
  bottom_dj_track: { name: 'STRIPE TRACKIES', tag: 'BASS DROP' },
  feet_led_hightops: { name: 'GLOW HIGH-TOPS', tag: 'BASS DROP' },
  set_cyber_droid: { name: 'RAINBOW UNICORN', tag: 'SPARKLE MODE', category: 'WACKY', swatch: '#c9a2f2' },
  head_cat_cyber: { name: 'UNICORN HORN', tag: 'RAINBOW UNICORN' },
  top_cyber_mech: { name: 'CLOUD HOODIE', tag: 'RAINBOW UNICORN' },
  bottom_cyber_legs: { name: 'RAINBOW WARMERS', tag: 'RAINBOW UNICORN' },
  feet_cyber_thrusters: { name: 'HOOF BOOTS', tag: 'RAINBOW UNICORN' },
  set_frost_viking: { name: 'PIRATE CAPTAIN', tag: 'SEVEN SEAS', category: 'WACKY', swatch: '#8a5a35' },
  head_viking: { name: 'PARROT TRICORN', tag: 'PIRATE CAPTAIN' },
  top_viking_armor: { name: 'CAPTAIN COAT', tag: 'PIRATE CAPTAIN' },
  bottom_viking_breeches: { name: 'SASH PANTS', tag: 'PIRATE CAPTAIN' },
  feet_viking_boots: { name: 'BUCKLE BOOTS', tag: 'PIRATE CAPTAIN' },
};

/** A catalogue item with its toy name applied when toy riders are on. */
export function toyLabel(item, on = toyRidersEnabled()) {
  const o = on && item && TOY_NAMES[item.id];
  return o ? { ...item, ...o } : item;
}

const SLOT_FILE = { head: 'head', top: 'top', bottom: 'bottom', feet: 'feet' };

/** Catalogue piece id -> toy file. */
export const TOY_PIECE_FILES = Object.fromEntries(
  Object.entries(TOY_THEMES).flatMap(([theme, pieces]) => Object.entries(pieces).map(([slot, id]) => [id, `toy_${SLOT_FILE[slot]}_${theme}.glb`])),
);

/** [head, top, bottom, feet] file urls for an outfit; pieces without a toy version use the base. */
export function toyPartsForOutfit(outfit = {}) {
  const pick = (slot, id) => TOY_BASE_PATH + (TOY_PIECE_FILES[id] || TOY_BASE_PARTS[slot]);
  return [pick('head', outfit.head), pick('top', outfit.top), pick('bottom', outfit.bottom), pick('feet', outfit.feet)];
}

/** The base file for slot index i (0 head .. 3 feet), used when a themed file fails to load. */
export function toyBasePart(i) {
  return TOY_BASE_PATH + TOY_BASE_PARTS[['head', 'top', 'bottom', 'feet'][i]];
}
