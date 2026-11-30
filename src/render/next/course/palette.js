// APEX DROP next — course palette (WS4, street-graffiti direction).
//
// Bold saturated paint. The lane colour code is the same in every biome: rail cyan #22e6ff,
// kicker signal yellow #ffd21f, rings lime #c6ff2e, smash crates burnt orange #d74f19, star wall
// hot pink #ff2e88. Each lane has a light / body / deep triple so big surfaces get a painted
// gradient (light at the top or lip, deep toward the ground). Built things that are not lane
// coloured are warm violet-grey concrete with yellow / ink hazard stripes. GLOW_* are the flat
// bright bands drawn with the unlit glow material.

import * as THREE from 'three';

const HEX = {
  ink: 0x07080c,
  white: 0xffffff,
  snow: 0xf2f4ff,
  snowShade: 0xc9c8f2,
  cream: 0xf3ead8,
  creamShade: 0xdcd0c0,
  lavender: 0xb8a6e8,
  plum: 0x5b2a70,
  plumDeep: 0x3a1a52,
  violet: 0x7b3fd1,
  concrete: 0xb3a6bd,
  concreteDeep: 0x857796,
  steel: 0x4a4466,
  dirt: 0xc8692e,
  // lane colours
  cyanLight: 0x8ff4ff,
  cyan: 0x22e6ff,
  cyanDeep: 0x0aa6d6,
  yellowLight: 0xffea6a,
  yellow: 0xffd21f,
  yellowDeep: 0xf5a30a,
  limeLight: 0xe4ff8a,
  lime: 0xc6ff2e,
  limeDeep: 0x78c814,
  orangeLight: 0xf27a32,
  orange: 0xd74f19,
  orangeDeep: 0x99300c,
  pinkLight: 0xff6eb0,
  pink: 0xff2e88,
  pinkDeep: 0xc4106a,
  // props
  ice: 0x9fe8ff,
  iceDeep: 0x3d8fe8,
  iceLight: 0xe6fbff,
  pine: 0x2a3f9a,
  pineDeep: 0x1c2a6e,
  bark: 0x6b3a2a,
  rust: 0xc8552a,
  ochre: 0xf09a3a,
  // glow bands (unlit, slightly above 1 so they sit at the top of the display curve)
  glowCyan: 0xb4fbff,
  glowYellow: 0xfff08a,
  glowLime: 0xf2ffb8,
  glowOrange: 0xffb08a,
  glowPink: 0xff9ad0,
  glowCream: 0xfff6e6,
};

/** Linear THREE.Color per palette key (sRGB hex converted once). */
export const PAL = {};
for (const [k, v] of Object.entries(HEX)) PAL[k] = new THREE.Color(v);
// legacy names used by older builders
PAL.gold = PAL.yellow;
PAL.goldDeep = PAL.yellowDeep;
PAL.glowGold = PAL.glowYellow;
PAL.glowEmerald = PAL.glowLime;
PAL.slate = PAL.plum;
PAL.slateDeep = PAL.plumDeep;

/** Per lane / feature type: [light, body, deep, glow]. */
export const LANE = {
  rail: { light: PAL.cyanLight, body: PAL.cyan, deep: PAL.cyanDeep, glow: PAL.glowCyan },
  kicker: { light: PAL.yellowLight, body: PAL.yellow, deep: PAL.yellowDeep, glow: PAL.glowYellow },
  rings: { light: PAL.limeLight, body: PAL.lime, deep: PAL.limeDeep, glow: PAL.glowLime },
  smash: { light: PAL.orangeLight, body: PAL.orange, deep: PAL.orangeDeep, glow: PAL.glowOrange },
  pipe: { light: PAL.pinkLight, body: PAL.pink, deep: PAL.pinkDeep, glow: PAL.glowPink },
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
