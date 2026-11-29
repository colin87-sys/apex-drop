// APEX DROP next — course palette (WS4, toy direction).
//
// Flat matte colour blocks, dusty saturated. Every course object is 2 to 3 of these. The lane
// colour code is the same in every biome: rail cyan, kicker gold (cream lip), rings emerald,
// smash coral (cream chevrons), star wall hot pink (gold stars). GLOW_* are the flat bright
// bands drawn with the unlit glow material (lights glow as flat shapes, not bloom halos).

import * as THREE from 'three';

const HEX = {
  ink: 0x07080c,
  cream: 0xf1e9dc,
  creamShade: 0xdcd0c0,
  lavender: 0xc3b1dd,
  skyBlue: 0x4f6be0,
  deepBlue: 0x3363d7,
  orange: 0xd74f19,
  violet: 0xac7bdb,
  // lane colours
  cyan: 0x2fc3d6,
  cyanDeep: 0x1f8fb8,
  gold: 0xf2b330,
  goldDeep: 0xd9852a,
  emerald: 0x23b57a,
  emeraldDeep: 0x14865c,
  coral: 0xee6248,
  coralDeep: 0xc8412f,
  pink: 0xec4f98,
  pinkDeep: 0xc23a7c,
  // props
  slate: 0x6d7390,
  slateDeep: 0x50546f,
  ice: 0xbfe4f2,
  iceDeep: 0x8fc3e0,
  pine: 0x2f8f6a,
  pineDeep: 0x23715a,
  bark: 0x8a5a3c,
  rust: 0xc8693a,
  ochre: 0xe3a35a,
  plum: 0x8c4f7a,
  // glow bands (unlit, slightly above 1 so they sit at the top of the display curve)
  glowCyan: 0x8ff3ff,
  glowGold: 0xffe07a,
  glowEmerald: 0x7dffc0,
  glowCoral: 0xffa08a,
  glowPink: 0xff8cc8,
  glowCream: 0xfff6e6,
};

/** Linear THREE.Color per palette key (sRGB hex converted once). */
export const PAL = {};
for (const [k, v] of Object.entries(HEX)) PAL[k] = new THREE.Color(v);

/** Per lane / feature type: [body, deep/side, glow]. */
export const LANE = {
  rail: { body: PAL.cyan, deep: PAL.cyanDeep, glow: PAL.glowCyan },
  kicker: { body: PAL.gold, deep: PAL.goldDeep, glow: PAL.glowGold },
  rings: { body: PAL.emerald, deep: PAL.emeraldDeep, glow: PAL.glowEmerald },
  smash: { body: PAL.coral, deep: PAL.coralDeep, glow: PAL.glowCoral },
  pipe: { body: PAL.pink, deep: PAL.pinkDeep, glow: PAL.glowPink },
};

/** Closest lane entry for an arbitrary sim colour string (zone gates carry their own colour). */
export function laneForHex(hex) {
  const c = new THREE.Color(hex);
  let best = LANE.rail;
  let bestD = Infinity;
  const ref = { rail: 0x00e5ff, kicker: 0xffb800, rings: 0x10e88a, smash: 0xff5533, pipe: 0xff3b8d };
  for (const [k, h] of Object.entries(ref)) {
    const r = new THREE.Color(h);
    const d = (r.r - c.r) ** 2 + (r.g - c.g) ** 2 + (r.b - c.b) ** 2;
    if (d < bestD) {
      bestD = d;
      best = LANE[k];
    }
  }
  return best;
}

/** Glow material multiplier: unlit vertex colours x this land near the display white. */
export const GLOW_GAIN = 1.6;
