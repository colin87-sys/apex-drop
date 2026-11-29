// APEX DROP next — toy effects palette (WS10). sRGB hex; converted to linear once at load.
//
// Toy world palette: ink #07080c, cream #f1e9dc, lavender #c3b1dd, sky blue #4f6be0, deep blue
// #3363d7, orange #d74f19, violet #ac7bdb. Puffs are lit by the global toon ramp, so their shaded
// side takes each biome's shade hue (lavender on snow, plum in the canyon) on its own; the colours
// here are the LIT albedo. Sparkles and bits are unlit flat shapes (MeshBasic + aerial fog).

import * as THREE from 'three';

const lin = (hex) => new THREE.Color(hex);

/** Per-surface look. puff: lit albedos; bit: debris chips; spark: ambient sparkle colour + gain. */
export const SURFACE_FX = {
  snow: {
    puff: [lin('#f6f0e6'), lin('#f1e9dc'), lin('#e6dcee')],
    bit: [lin('#ffffff'), lin('#f1e9dc')],
    sparkle: lin('#fff6e2'),
    sparkleGain: 1.25,
    sparkleMode: 'glint', // ground glints that twinkle in place
    trench: lin('#c9bfe6'), // multiply tint: a pressed-in lavender band
    trenchA: 0.85,
  },
  dirt: {
    puff: [lin('#ddb07a'), lin('#cf9459'), lin('#bd6a3c')],
    bit: [lin('#8e3f1c'), lin('#b5532a'), lin('#6e2f17')],
    sparkle: lin('#f2c886'),
    sparkleGain: 0.95,
    sparkleMode: 'mote', // dust motes drifting up in the warm air
    trench: lin('#a8785e'),
    trenchA: 0.8,
  },
  ice: {
    puff: [lin('#f2f5fa'), lin('#e1eaf6'), lin('#d3d9f2')],
    bit: [lin('#e8f6ff'), lin('#bfe4ff')],
    sparkle: lin('#c8eeff'),
    sparkleGain: 1.4,
    sparkleMode: 'glitter', // ice glitter hanging in the air
    trench: lin('#c3cdee'),
    trenchA: 0.8,
  },
  sunset: {
    puff: [lin('#f7e8d8'), lin('#f1dccb'), lin('#e8d2e2')],
    bit: [lin('#fff4ea'), lin('#f3dcc8')],
    sparkle: lin('#ffdca6'),
    sparkleGain: 1.2,
    sparkleMode: 'glint',
    trench: lin('#d2b9d6'),
    trenchA: 0.85,
  },
};

export function surfaceFx(biome) {
  if (!biome) return SURFACE_FX.snow;
  if (biome.id === 'sunset') return SURFACE_FX.sunset;
  return SURFACE_FX[biome.surface] || SURFACE_FX.snow;
}

export const CREAM = lin('#f1e9dc');
export const TRAIL_DEFAULT = lin('#35d6e8'); // lane cyan when the rider has no accent
export const TRAIL_PROXIMITY = lin('#ffc93a'); // gold while proximity-flying
export const BOOST_BITS = [lin('#7ff3ff'), lin('#35d6e8')];
export const APEX_BITS = [lin('#ffd23a'), lin('#ff8a2a')];
export const RAIL_BITS = [lin('#35d6e8'), lin('#ffd23a'), lin('#f1e9dc')];
export const STREAK = lin('#f6f1e8');

/** Saturation of a linear colour (0 grey .. 1 vivid), for burst routing. */
export function saturation(c) {
  const mx = Math.max(c.r, c.g, c.b);
  const mn = Math.min(c.r, c.g, c.b);
  return mx > 1e-3 ? (mx - mn) / mx : 0;
}
