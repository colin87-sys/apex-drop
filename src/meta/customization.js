// APEX DROP — Modular 4-Slot Rider Customization Catalog, Persistence & Compact Multiplayer Serializer
// 10 Heads × 10 Tops × 10 Bottoms × 10 Feet = 10,000 body combos × 8 Colourways × 4 Vehicles = 320,000 combos!

export const OUTFIT_STORAGE_KEY = 'apexdrop.outfit.v1';

/** 10 Modular Swappable Headgear Pieces (merged at y = 1.44) */
export const HEADGEAR = [
  {
    id: 'head_pro_helmet',
    name: 'SUMMIT GOGGLES',
    tag: 'ALPINE PRO',
    wacky: false,
    file: 'head_pro_helmet.glb',
  },
  {
    id: 'head_bear_beanie',
    name: 'CAT BEANIE',
    tag: 'PARK COZY',
    wacky: false,
    file: 'head_bear_beanie.glb',
  },
  {
    id: 'head_marshmello',
    name: 'LED SCREEN',
    tag: 'EDM ICON',
    wacky: true,
    file: 'head_marshmello.glb',
  },
  {
    id: 'head_shark',
    name: 'APEX SHARK',
    tag: 'JAW DROP',
    wacky: true,
    file: 'head_shark.glb',
  },
  {
    id: 'head_cat_cyber',
    name: 'NEKO CYBER',
    tag: 'NEON EARS',
    wacky: false,
    file: 'head_cat_cyber.glb',
  },
  {
    id: 'head_crt_tv',
    name: 'CRT TELEVISION',
    tag: 'RETRO GLITCH',
    wacky: true,
    file: 'head_crt_tv.glb',
  },
  {
    id: 'head_yeti_horned',
    name: 'YETI HORNS',
    tag: 'ABOMINABLE',
    wacky: true,
    file: 'head_yeti_horned.glb',
  },
  {
    id: 'head_viking',
    name: 'VALHALLA HORNS',
    tag: 'NORDIC FURY',
    wacky: true,
    file: 'head_viking.glb',
  },
  {
    id: 'head_oni_samurai',
    name: 'ONI KABUTO',
    tag: 'CYBER RONIN',
    wacky: false,
    file: 'head_oni_samurai.glb',
  },
  {
    id: 'head_crown_flame',
    name: 'INFERNO CROWN',
    tag: 'KING OF PEAK',
    wacky: true,
    file: 'head_crown_flame.glb',
  },
];

/** 10 Modular Swappable Tops */
export const TOPS = [
  {
    id: 'top_alpine_shell',
    name: 'ALPINE SHELL',
    tag: 'PRO TECH',
    wacky: false,
    file: 'top_alpine_shell.glb',
  },
  {
    id: 'top_street_hoodie',
    name: 'STREET HOODIE',
    tag: 'PARK FLEECE',
    wacky: false,
    file: 'top_street_hoodie.glb',
  },
  {
    id: 'top_dj_bomber',
    name: 'DJ LED BOMBER',
    tag: 'STAGE GLOW',
    wacky: true,
    file: 'top_dj_bomber.glb',
  },
  {
    id: 'top_shark_parka',
    name: 'SHARK PARKA',
    tag: 'FIN HOOD',
    wacky: true,
    file: 'top_shark_parka.glb',
  },
  {
    id: 'top_cyber_mech',
    name: 'MECH CHEST',
    tag: 'EXO CORE',
    wacky: false,
    file: 'top_cyber_mech.glb',
  },
  {
    id: 'top_varsity_jacket',
    name: 'ARCADE VARSITY',
    tag: 'RETRO LETTER',
    wacky: false,
    file: 'top_varsity_jacket.glb',
  },
  {
    id: 'top_yeti_vest',
    name: 'YETI FUR VEST',
    tag: 'PEAK BEAST',
    wacky: true,
    file: 'top_yeti_vest.glb',
  },
  {
    id: 'top_viking_armor',
    name: 'VIKING PLATE',
    tag: 'FROST MAIL',
    wacky: true,
    file: 'top_viking_armor.glb',
  },
  {
    id: 'top_samurai_haori',
    name: 'SAMURAI HAORI',
    tag: 'NEON SHOGUN',
    wacky: false,
    file: 'top_samurai_haori.glb',
  },
  {
    id: 'top_puffer_down',
    name: 'PUFFER DOWN',
    tag: 'SUMMIT LOFT',
    wacky: false,
    file: 'top_puffer_down.glb',
  },
];

/** 10 Modular Swappable Bottoms */
export const BOTTOMS = [
  {
    id: 'bottom_alpine_pants',
    name: 'ALPINE PANTS',
    tag: 'PRO BIB',
    wacky: false,
    file: 'bottom_alpine_pants.glb',
  },
  {
    id: 'bottom_baggy_cargo',
    name: 'BAGGY CARGOS',
    tag: 'STREET FIT',
    wacky: false,
    file: 'bottom_baggy_cargo.glb',
  },
  {
    id: 'bottom_dj_track',
    name: 'NEON TRACK',
    tag: 'LED STRIPE',
    wacky: true,
    file: 'bottom_dj_track.glb',
  },
  {
    id: 'bottom_shark_joggers',
    name: 'SHARK JOGGERS',
    tag: 'APEX BITE',
    wacky: true,
    file: 'bottom_shark_joggers.glb',
  },
  {
    id: 'bottom_cyber_legs',
    name: 'MECH LEGS',
    tag: 'SERVO RIG',
    wacky: false,
    file: 'bottom_cyber_legs.glb',
  },
  {
    id: 'bottom_denim_cuff',
    name: 'CUFFED DENIM',
    tag: 'ARCADE 90S',
    wacky: false,
    file: 'bottom_denim_cuff.glb',
  },
  {
    id: 'bottom_yeti_fur',
    name: 'YETI FUR LEGS',
    tag: 'SHAGGY PELT',
    wacky: true,
    file: 'bottom_yeti_fur.glb',
  },
  {
    id: 'bottom_viking_breeches',
    name: 'VIKING BREECHES',
    tag: 'RUNE GUARD',
    wacky: true,
    file: 'bottom_viking_breeches.glb',
  },
  {
    id: 'bottom_samurai_hakama',
    name: 'TECH HAKAMA',
    tag: 'WIDE PLEAT',
    wacky: false,
    file: 'bottom_samurai_hakama.glb',
  },
  {
    id: 'bottom_puffer_pants',
    name: 'PUFFER PANTS',
    tag: 'QUILTED',
    wacky: false,
    file: 'bottom_puffer_pants.glb',
  },
];

/** 10 Modular Swappable Feet */
export const FEET = [
  {
    id: 'feet_snow_boots',
    name: 'SNOW BOOTS',
    tag: 'PRO BIND',
    wacky: false,
    file: 'feet_snow_boots.glb',
  },
  {
    id: 'feet_skate_kicks',
    name: 'SKATE KICKS',
    tag: 'STREET GRIP',
    wacky: false,
    file: 'feet_skate_kicks.glb',
  },
  {
    id: 'feet_led_hightops',
    name: 'LED HIGH-TOPS',
    tag: 'PULSE SOLE',
    wacky: true,
    file: 'feet_led_hightops.glb',
  },
  {
    id: 'feet_shark_stompers',
    name: 'SHARK STOMPERS',
    tag: 'CHOMP TREAD',
    wacky: true,
    file: 'feet_shark_stompers.glb',
  },
  {
    id: 'feet_cyber_thrusters',
    name: 'THRUSTER BOOTS',
    tag: 'JET ANKLE',
    wacky: false,
    file: 'feet_cyber_thrusters.glb',
  },
  {
    id: 'feet_retro_runners',
    name: 'RETRO RUNNERS',
    tag: 'ARCADE 88',
    wacky: false,
    file: 'feet_retro_runners.glb',
  },
  {
    id: 'feet_yeti_paws',
    name: 'YETI CLAWS',
    tag: 'ICE GRIP',
    wacky: true,
    file: 'feet_yeti_paws.glb',
  },
  {
    id: 'feet_viking_boots',
    name: 'VIKING BOOTS',
    tag: 'FUR CUFF',
    wacky: true,
    file: 'feet_viking_boots.glb',
  },
  {
    id: 'feet_samurai_tabi',
    name: 'CYBER TABI',
    tag: 'SPLIT TOE',
    wacky: false,
    file: 'feet_samurai_tabi.glb',
  },
  {
    id: 'feet_moon_boots',
    name: 'MOON BOOTS',
    tag: 'ZERO-G',
    wacky: true,
    file: 'feet_moon_boots.glb',
  },
];

/** 8 Curated Colourway Palettes mapped to standardized .glb material slots */
export const COLOURWAYS = [
  {
    id: 'alpine_red',
    name: 'ALPINE RED',
    primary: '#ef3b24',
    secondary: '#152033',
    accent: '#00e5ff',
    emissive: '#00f0ff',
    metal: '#cbd5e1',
  },
  {
    id: 'cyber_cyan',
    name: 'CYBER CYAN',
    primary: '#00c8ff',
    secondary: '#0f172a',
    accent: '#ff2a85',
    emissive: '#00f6ff',
    metal: '#d8e4f0',
  },
  {
    id: 'solar_gold',
    name: 'SOLAR GOLD',
    primary: '#ffaa00',
    secondary: '#1c150c',
    accent: '#ff3b30',
    emissive: '#ffd54f',
    metal: '#e5c158',
  },
  {
    id: 'phantom_neon',
    name: 'PHANTOM NEON',
    primary: '#1e293b',
    secondary: '#090d16',
    accent: '#10e88a',
    emissive: '#18ff9c',
    metal: '#94a3b8',
  },
  {
    id: 'mello_ice',
    name: 'MELLO ICE',
    primary: '#f1f5f9',
    secondary: '#1e293b',
    accent: '#38bdf8',
    emissive: '#00b3f5',
    metal: '#e2e8f0',
  },
  {
    id: 'tokyo_pop',
    name: 'TOKYO POP',
    primary: '#ff248e',
    secondary: '#1c1033',
    accent: '#ffe600',
    emissive: '#ff47a3',
    metal: '#e0d4f7',
  },
  {
    id: 'yeti_frost',
    name: 'YETI FROST',
    primary: '#a5d8ff',
    secondary: '#1d3557',
    accent: '#ff6b35',
    emissive: '#66e3ff',
    metal: '#cfe4f5',
  },
  {
    id: 'toxic_volt',
    name: 'TOXIC VOLT',
    primary: '#b4ff00',
    secondary: '#141a12',
    accent: '#9b2dff',
    emissive: '#ccff00',
    metal: '#b8c4b4',
  },
  {
    // Shows every piece in its own concept-sheet colours (baked into the models).
    // Kept last so existing compact multiplayer codes keep their colourway indices.
    id: 'signature',
    name: 'SIGNATURE',
    signature: true,
    primary: '#ff6a1f',
    secondary: '#123a63',
    accent: '#1fc8c0',
    emissive: '#4ef2ff',
    metal: '#d9dde3',
  },
];

export const SIGNATURE_COLOURWAY = 'signature';

/** 10 Cohesive 1-Tap Themed Outfit Sets (Human / Cyber / Wacky) */
export const OUTFIT_SETS = [
  {
    id: 'set_alpine_pro',
    name: 'ALPINE PRO',
    tag: 'PRO SHELL',
    category: 'HUMAN',
    head: 'head_pro_helmet',
    top: 'top_alpine_shell',
    bottom: 'bottom_alpine_pants',
    feet: 'feet_snow_boots',
    colourway: 'signature',
    swatch: '#d7262b',
  },
  {
    id: 'set_street_shredder',
    name: 'STREET SHREDDER',
    tag: 'PARK FLEECE',
    category: 'HUMAN',
    head: 'head_bear_beanie',
    top: 'top_street_hoodie',
    bottom: 'bottom_baggy_cargo',
    feet: 'feet_skate_kicks',
    colourway: 'signature',
    swatch: '#ef5a9c',
  },
  {
    id: 'set_dj_mello',
    name: 'DJ MELLO',
    tag: 'EDM ICON',
    category: 'WACKY',
    head: 'head_marshmello',
    top: 'top_dj_bomber',
    bottom: 'bottom_dj_track',
    feet: 'feet_led_hightops',
    colourway: 'signature',
    swatch: '#eef2f6',
  },
  {
    id: 'set_apex_shark',
    name: 'APEX SHARK',
    tag: 'JAW DROP',
    category: 'WACKY',
    head: 'head_shark',
    top: 'top_shark_parka',
    bottom: 'bottom_shark_joggers',
    feet: 'feet_shark_stompers',
    colourway: 'signature',
    swatch: '#127f86',
  },
  {
    id: 'set_cyber_droid',
    name: 'CYBER-DROID',
    tag: 'EXO MECH',
    category: 'CYBER',
    head: 'head_cat_cyber',
    top: 'top_cyber_mech',
    bottom: 'bottom_cyber_legs',
    feet: 'feet_cyber_thrusters',
    colourway: 'signature',
    swatch: '#28d3e6',
  },
  {
    id: 'set_retro_crt',
    name: 'RETRO CRT',
    tag: 'ARCADE GLITCH',
    category: 'CYBER',
    head: 'head_crt_tv',
    top: 'top_varsity_jacket',
    bottom: 'bottom_denim_cuff',
    feet: 'feet_retro_runners',
    colourway: 'signature',
    swatch: '#5b2a86',
  },
  {
    id: 'set_alpine_yeti',
    name: 'ALPINE YETI',
    tag: 'ABOMINABLE',
    category: 'WACKY',
    head: 'head_yeti_horned',
    top: 'top_yeti_vest',
    bottom: 'bottom_yeti_fur',
    feet: 'feet_yeti_paws',
    colourway: 'signature',
    swatch: '#cfe2f3',
  },
  {
    id: 'set_frost_viking',
    name: 'FROST VIKING',
    tag: 'NORDIC FURY',
    category: 'WACKY',
    head: 'head_viking',
    top: 'top_viking_armor',
    bottom: 'bottom_viking_breeches',
    feet: 'feet_viking_boots',
    colourway: 'signature',
    swatch: '#8a5a35',
  },
  {
    id: 'set_cyber_samurai',
    name: 'CYBER SAMURAI',
    tag: 'ONI RONIN',
    category: 'CYBER',
    head: 'head_oni_samurai',
    top: 'top_samurai_haori',
    bottom: 'bottom_samurai_hakama',
    feet: 'feet_samurai_tabi',
    colourway: 'signature',
    swatch: '#9be22b',
  },
  {
    id: 'set_apex_puffer',
    name: 'APEX PUFFER',
    tag: 'KING OF PEAK',
    category: 'HUMAN',
    head: 'head_crown_flame',
    top: 'top_puffer_down',
    bottom: 'bottom_puffer_pants',
    feet: 'feet_moon_boots',
    colourway: 'signature',
    swatch: '#f2a51c',
  },
];

/**
 * Legacy 6 Body Archetypes (preserved for 100% backward compatibility with saves, tests & 3-part codes).
 * Each maps cleanly onto modular 4-slot top + bottom + feet pieces.
 */
export const ARCHETYPES = [
  {
    id: 'body_human_pro',
    name: 'ALPINE PRO',
    tag: 'PRO SHELL',
    category: 'HUMAN',
    file: 'body_human_pro.glb',
    defaultHead: 'head_pro_helmet',
    defaultColorway: 'alpine_red',
    top: 'top_alpine_shell',
    bottom: 'bottom_alpine_pants',
    feet: 'feet_snow_boots',
  },
  {
    id: 'body_human_street',
    name: 'PARK SHREDDER',
    tag: 'STREET PARKA',
    category: 'HUMAN',
    file: 'body_human_street.glb',
    defaultHead: 'head_bear_beanie',
    defaultColorway: 'tokyo_pop',
    top: 'top_street_hoodie',
    bottom: 'bottom_baggy_cargo',
    feet: 'feet_skate_kicks',
  },
  {
    id: 'body_robot_cyber',
    name: 'APEX UNIT-09',
    tag: 'CYBER MECH',
    category: 'ROBOT',
    file: 'body_robot_cyber.glb',
    defaultHead: 'head_cat_cyber',
    defaultColorway: 'cyber_cyan',
    top: 'top_cyber_mech',
    bottom: 'bottom_cyber_legs',
    feet: 'feet_cyber_thrusters',
  },
  {
    id: 'body_yeti_beast',
    name: 'GLACIER YETI',
    tag: 'ABOMINABLE',
    category: 'WACKY',
    file: 'body_yeti_beast.glb',
    defaultHead: 'head_yeti_horned',
    defaultColorway: 'yeti_frost',
    top: 'top_yeti_vest',
    bottom: 'bottom_yeti_fur',
    feet: 'feet_yeti_paws',
  },
  {
    id: 'body_alien_astro',
    name: 'COSMO DROPPED',
    tag: 'ASTRO ALIEN',
    category: 'WACKY',
    file: 'body_alien_astro.glb',
    defaultHead: 'head_crt_tv',
    defaultColorway: 'toxic_volt',
    top: 'top_varsity_jacket',
    bottom: 'bottom_denim_cuff',
    feet: 'feet_retro_runners',
  },
  {
    id: 'body_plush_golem',
    name: 'MELLO GOLEM',
    tag: 'PLUSH HERO',
    category: 'WACKY',
    file: 'body_plush_golem.glb',
    defaultHead: 'head_marshmello',
    defaultColorway: 'mello_ice',
    top: 'top_dj_bomber',
    bottom: 'bottom_dj_track',
    feet: 'feet_led_hightops',
  },
];

export const DEFAULT_OUTFIT = Object.freeze({
  head: HEADGEAR[0].id,
  top: TOPS[0].id,
  bottom: BOTTOMS[0].id,
  feet: FEET[0].id,
  colourway: 'signature',
  archetype: ARCHETYPES[0].id,
  headgear: HEADGEAR[0].id,
});

const ARCHETYPE_MAP = new Map(ARCHETYPES.map((a) => [a.id, a]));
const HEADGEAR_MAP = new Map(HEADGEAR.map((h) => [h.id, h]));
const TOP_MAP = new Map(TOPS.map((t) => [t.id, t]));
const BOTTOM_MAP = new Map(BOTTOMS.map((b) => [b.id, b]));
const FEET_MAP = new Map(FEET.map((f) => [f.id, f]));
const COLOURWAY_MAP = new Map(COLOURWAYS.map((c) => [c.id, c]));
const OUTFIT_SET_MAP = new Map(OUTFIT_SETS.map((s) => [s.id, s]));

export function getArchetype(id) {
  return ARCHETYPE_MAP.get(id) || ARCHETYPES[0];
}

export function getHeadgear(id) {
  return HEADGEAR_MAP.get(id) || HEADGEAR[0];
}

export function getTop(id) {
  return TOP_MAP.get(id) || TOPS[0];
}

export function getBottom(id) {
  return BOTTOM_MAP.get(id) || BOTTOMS[0];
}

export function getFeet(id) {
  return FEET_MAP.get(id) || FEET[0];
}

export function getColourway(id) {
  return COLOURWAY_MAP.get(id) || COLOURWAYS[0];
}

export function getOutfitSet(id) {
  return OUTFIT_SET_MAP.get(id) || OUTFIT_SETS[0];
}

/** Return the matching OUTFIT_SET if all 4 body slots match a preset, otherwise null (custom mix). */
export function findMatchingOutfitSet(outfit) {
  if (!outfit) return null;
  const headId = outfit.head || outfit.headgear;
  return (
    OUTFIT_SETS.find(
      (s) =>
        s.head === headId &&
        s.top === outfit.top &&
        s.bottom === outfit.bottom &&
        s.feet === outfit.feet
    ) || null
  );
}

function getStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (_) {
    /* ignore */
  }
  return null;
}

/** Validate and normalize any 4-slot modular, partial, or legacy archetype outfit payload. */
export function normalizeOutfit(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_OUTFIT };
  }

  // Resolve legacy archetype if provided
  const archRaw = raw.archetype ?? raw.body;
  const legacyArch = ARCHETYPE_MAP.get(archRaw) || null;
  const archetype = legacyArch ? legacyArch.id : DEFAULT_OUTFIT.archetype;

  // Keep `head` and `headgear` strictly synced (accept either field)
  const headCandidate =
    (typeof raw.head === 'string' && HEADGEAR_MAP.has(raw.head) ? raw.head : null) ||
    (typeof raw.headgear === 'string' && HEADGEAR_MAP.has(raw.headgear) ? raw.headgear : null) ||
    DEFAULT_OUTFIT.head;

  // Resolve top / bottom / feet — fallback to legacy archetype mapping if migrating an older save
  const top =
    (typeof raw.top === 'string' && TOP_MAP.has(raw.top) ? raw.top : null) ||
    (legacyArch ? legacyArch.top : DEFAULT_OUTFIT.top);

  const bottom =
    (typeof raw.bottom === 'string' && BOTTOM_MAP.has(raw.bottom) ? raw.bottom : null) ||
    (legacyArch ? legacyArch.bottom : DEFAULT_OUTFIT.bottom);

  const feet =
    (typeof raw.feet === 'string' && FEET_MAP.has(raw.feet) ? raw.feet : null) ||
    (legacyArch ? legacyArch.feet : DEFAULT_OUTFIT.feet);

  const colRaw = raw.colourway ?? raw.colorway;
  const colourway = COLOURWAY_MAP.has(colRaw) ? colRaw : DEFAULT_OUTFIT.colourway;

  return {
    head: headCandidate,
    top,
    bottom,
    feet,
    colourway,
    archetype,
    headgear: headCandidate,
  };
}

/** Load saved outfit from localStorage with safe fallback. */
export function loadOutfit() {
  const storage = getStorage();
  if (!storage) return { ...DEFAULT_OUTFIT };
  try {
    const raw = storage.getItem(OUTFIT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_OUTFIT };
    return normalizeOutfit(JSON.parse(raw));
  } catch (_) {
    return { ...DEFAULT_OUTFIT };
  }
}

/** Persist normalized outfit to localStorage and return it. */
export function saveOutfit(outfit) {
  const normalized = normalizeOutfit(outfit);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(OUTFIT_STORAGE_KEY, JSON.stringify(normalized));
    } catch (_) {
      /* ignore quota / privacy errors */
    }
  }
  return normalized;
}

/** Generate a playful random mix-and-match outfit across all 10 heads × 10 tops × 10 bottoms × 10 feet × 8 colourways. */
export function randomWackyOutfit(rng = Math.random) {
  const pick = (arr) => arr[Math.floor(Math.abs(rng()) * arr.length) % arr.length];
  const head = pick(HEADGEAR).id;
  const top = pick(TOPS).id;
  const bottom = pick(BOTTOMS).id;
  const feet = pick(FEET).id;
  const colourway = pick(COLOURWAYS).id;
  return normalizeOutfit({
    head,
    headgear: head,
    top,
    bottom,
    feet,
    colourway,
  });
}

/**
 * Compact multiplayer outfit serializer:
 * 5 compact integers: "headIdx.topIdx.bottomIdx.feetIdx.colIdx" (e.g. "2.6.8.3.5").
 */
export function encodeOutfit(outfit) {
  const norm = normalizeOutfit(outfit);
  const hIdx = Math.max(0, HEADGEAR.findIndex((h) => h.id === norm.head));
  const tIdx = Math.max(0, TOPS.findIndex((t) => t.id === norm.top));
  const bIdx = Math.max(0, BOTTOMS.findIndex((b) => b.id === norm.bottom));
  const fIdx = Math.max(0, FEET.findIndex((f) => f.id === norm.feet));
  const cIdx = Math.max(0, COLOURWAYS.findIndex((c) => c.id === norm.colourway));
  return `${hIdx}.${tIdx}.${bIdx}.${fIdx}.${cIdx}`;
}

/**
 * Decode compact multiplayer outfit string back into a normalized 4-slot outfit.
 * Seamlessly supports BOTH:
 * - New 5-part modular format: "headIdx.topIdx.bottomIdx.feetIdx.colIdx"
 * - Legacy 3-part format: "archIdx.headIdx.colIdx"
 */
export function decodeOutfit(str) {
  if (typeof str !== 'string' || !str.trim()) {
    return { ...DEFAULT_OUTFIT };
  }
  const parts = str.trim().split('.');

  if (parts.length === 5) {
    const hIdx = Number.parseInt(parts[0], 10);
    const tIdx = Number.parseInt(parts[1], 10);
    const bIdx = Number.parseInt(parts[2], 10);
    const fIdx = Number.parseInt(parts[3], 10);
    const cIdx = Number.parseInt(parts[4], 10);

    const head = Number.isInteger(hIdx) && HEADGEAR[hIdx] ? HEADGEAR[hIdx].id : DEFAULT_OUTFIT.head;
    const top = Number.isInteger(tIdx) && TOPS[tIdx] ? TOPS[tIdx].id : DEFAULT_OUTFIT.top;
    const bottom = Number.isInteger(bIdx) && BOTTOMS[bIdx] ? BOTTOMS[bIdx].id : DEFAULT_OUTFIT.bottom;
    const feet = Number.isInteger(fIdx) && FEET[fIdx] ? FEET[fIdx].id : DEFAULT_OUTFIT.feet;
    const colourway = Number.isInteger(cIdx) && COLOURWAYS[cIdx] ? COLOURWAYS[cIdx].id : DEFAULT_OUTFIT.colourway;

    return normalizeOutfit({ head, headgear: head, top, bottom, feet, colourway });
  }

  if (parts.length === 3) {
    const aIdx = Number.parseInt(parts[0], 10);
    const hIdx = Number.parseInt(parts[1], 10);
    const cIdx = Number.parseInt(parts[2], 10);

    const arch = Number.isInteger(aIdx) && ARCHETYPES[aIdx] ? ARCHETYPES[aIdx] : ARCHETYPES[0];
    const head = Number.isInteger(hIdx) && HEADGEAR[hIdx] ? HEADGEAR[hIdx].id : DEFAULT_OUTFIT.head;
    const colourway = Number.isInteger(cIdx) && COLOURWAYS[cIdx] ? COLOURWAYS[cIdx].id : DEFAULT_OUTFIT.colourway;

    return normalizeOutfit({
      archetype: arch.id,
      head,
      headgear: head,
      top: arch.top,
      bottom: arch.bottom,
      feet: arch.feet,
      colourway,
    });
  }

  return { ...DEFAULT_OUTFIT };
}
