// Junkyard Jam park layout: every row of the plan's feature tables as data (docs-plan/PLAN.md, "Feature list").
// Nothing about the layout is decided anywhere else. Pure data plus a seeded scatter for trees: no three.js.
//
// Park coordinates: px across the hill, positive to the rider's right facing downhill; pz down the hill.
// Metres from the centre of the start line. three.js: world.x = px, world.z = -pz, y up.
// Sizes: L along pz (down the hill), W across (px), H above the snow under the feature.
// Rail points are [px, pz, h] with h the height above the reference surface at that point.
//
// Conventions where the plan leaves a choice (see the step notes in README):
// - A box's H is measured from the base snow at its UPHILL edge (the plan states this for D5, "1.0 m above the
//   snow at pz 153", and it makes W1 meet the D2 roof exactly). Box tops are level.
// - A kicker's `c` is the centre of its LIP: the run-up of length L lies uphill of it and the 45 degree back
//   face downhill. This is how the plan's park map draws every kicker (and W2), and it gives K1 -> D1 and
//   K4 -> D3 the same 8.8 m gap.
// - Rail h is above the BASE snow (slope, berm, valley, edges; no feature shapes or noise) unless `ref` says
//   'ground' (on top of stairs and box tops) or 'roof' (flush with a named box top).

export const PARK = {
  WIDTH: 132,
  LENGTH: 227,
  PX_LIMIT: 66, // the rider can never pass |px| 66, pz -14 or pz 213
  PZ_MIN: -14,
  PZ_MAX: 213,
  SPAWN: { px: 0, pz: -8, heading: 0 }, // heading 0 = straight downhill (+pz)
};

// Base slope knots: y at pz, joined with a monotone cubic.
export const SLOPE_KNOTS = {
  pz: [-14, 0, 12, 70, 82, 135, 147, 195],
  y: [0, 0, -4.4, -9.5, -12.9, -17.5, -20.9, -23.4],
};

export const GROUND = {
  BERM_START: 195, BERM_K: 0.014, // + K (pz - 195)^2 past pz 195
  VALLEY_K: 0.0016, // + K px^2
  EDGE_START: 60, EDGE_K: 0.08, // + K (|px| - 60)^2 past |px| 60
  // Outside the rideable park (scenery only) the side, berm and rear terms ease off instead of growing as
  // squares: past |px| 66, pz 213 and the rear line they continue with the same slope, flattening as
  // slope * BANK_TAU * (1 - exp(-d / BANK_TAU)). The rear bank starts behind the start-pad container wall.
  BANK_TAU: 10, REAR_START: -20,
  NOISE: [
    { amp: 0.2, wavelength: 14 },
    { amp: 0.06, wavelength: 4 },
  ],
  NOISE_CLEAR: 3, // noise fades to zero within 3 m of any feature
  SHAPE_SIDE_FALL: 1.5, // kicker sides fall away over 1.5 m
};

// ---- Snow shapes (added to the snow height) ----
// kicker: rises 0 -> H over L to the lip angle at c, then a 45 degree back face. Gold pop zone = last 3 m.
// ramp: straight run from h0 to h1 between pz0 and pz1 (h1 may be 'box:<id>' to meet that box's roof).
// mound: landing mound, rises to `peak` at `peakPz`, then falls evenly to 0 at pz1.
// spine: up over pz0..pzPeak to H, down over pzPeak..pz1.
// quarter: quarter pipe, lip along px `lipPx` from pz0 to pz1, facing the centre.
/** Run-up start, lip and back-face end of a kicker (pz). */
export const kickerSpan = (k) => ({ z0: k.c[1] - k.L, lip: k.c[1], z1: k.c[1] + k.H });

export const KICKERS = [
  { id: 'K0', name: 'Pipe lip', c: [28, 16], L: 3, W: 3, H: 0.9, lip: 20 },
  { id: 'K1', name: 'Container kicker', c: [0, 27], L: 6, W: 7, H: 1.6, lip: 24 },
  { id: 'K2', name: 'Kicker', c: [22, 60], L: 6, W: 6, H: 1.3, lip: 22 },
  { id: 'K3', name: 'Step-down kicker', c: [0, 66], L: 6, W: 9, H: 1.2, lip: 16 },
  { id: 'K4', name: 'Bus kicker', c: [0, 92], L: 7, W: 8, H: 2.0, lip: 28 },
  { id: 'K5', name: 'Kicker', c: [-24, 118], L: 6, W: 6, H: 1.2, lip: 22 },
  { id: 'K6', name: 'The Launcher', c: [6, 130.5], L: 9, W: 10, H: 2.6, lip: 30 },
];

export const RAMPS = [
  { id: 'W1', name: 'Snow ramp', px: -28, pz0: 38, pz1: 44.9, W: 3.4, h0: 0, h1: 'box:D2' },
  { id: 'W2', name: 'Snow ramp', px: -26, pz0: 81, pz1: 85, W: 3, h0: 0, h1: 1.2, backFace: true },
  { id: 'W5', name: 'Snow ramp', px: -30, pz0: 149, pz1: 153, W: 14, h0: 0, h1: 'box:D5' },
  { id: 'F1a', name: 'Funbox ramp up', px: -12, pz0: 120, pz1: 123, W: 3, h0: 0, h1: 'box:F1', part: 'F1' },
  { id: 'F1b', name: 'Funbox ramp down', px: -12, pz0: 129, pz1: 132, W: 3, h0: 'box:F1', h1: 0, part: 'F1' },
];

export const MOUNDS = [
  { id: 'L1', name: 'Landing mound', px: 0, pz0: 39.5, pz1: 56, W: 11, peak: 1.8, peakPz: 41.5 },
  { id: 'L3', name: 'Landing mound', px: -28, pz0: 57.5, pz1: 66, W: 6, peak: 1.2, peakPz: 58.5 },
  { id: 'L2', name: 'Landing mound', px: 0, pz0: 103.5, pz1: 120, W: 12, peak: 2.2, peakPz: 105.5 },
  { id: 'L4', name: 'Landing mound', px: 6, pz0: 147, pz1: 166, W: 14, peak: 1.6, peakPz: 149, keepClear: true },
];

export const SPINES = [
  { id: 'SP', name: 'Spine', px: 0, W: 8, pz0: 174, pzPeak: 178, pz1: 182, H: 1.7 },
];

export const QUARTERS = [
  { id: 'Q1', name: 'Tank quarter pipe', lipPx: 47, pz0: 92, pz1: 114, H: 3.0, R: 3.4, prop: 'tank' },
  { id: 'Q2', name: 'Snow quarter pipe', lipPx: 49, pz0: 152, pz1: 182, H: 3.2, R: 3.6, prop: 'coping' },
];

// S0: the start pad is flat snow (the base slope is level here); spawn at (0, -8) facing downhill.
export const START_PAD = { id: 'S0', name: 'Start pad', px0: -12, px1: 12, pz0: -14, pz1: 0 };

// ---- Solid boxes (rideable flat tops) ----
// c = centre [px, pz]; sx = across (px), sz = along (pz); H above the base snow at the uphill edge.
export const BOXES = [
  { id: 'D1', name: 'Container, crosswise', kind: 'container', c: [0, 37], sx: 12.2, sz: 2.44, H: 2.59, colour: 'primerRed', roofRide: true },
  { id: 'D2', name: 'Container, lengthwise', kind: 'container', c: [-28, 51], sx: 2.44, sz: 12.2, H: 2.59, colour: 'fadedBlue', roofRide: true },
  { id: 'D3', name: 'Bus, crosswise', kind: 'bus', c: [0, 102], sx: 11, sz: 2.5, H: 3.0, roofRide: true },
  { id: 'F1', name: 'Funbox', kind: 'funbox', c: [-12, 126], sx: 3, sz: 6, H: 0.9 },
  { id: 'D5', name: 'Loading dock', kind: 'dock', c: [-30, 160], sx: 14, sz: 14, H: 1.0 },
];

// Stairs ride as a smooth ramp from the dock top down to the snow.
export const STAIRS = [
  { id: 'S1', name: 'Stairs', px0: -33, px1: -27, pz0: 167, pz1: 172, steps: 8, from: 'D5' },
];

// ---- Rails, ledges and pipes (all grindable) ----
// shape: 'round' tube, 'square' tube, 'flat' bar, 'angle' steel, 'boom' lattice, 'ledge' concrete, 'pipe'.
export const RAILS = [
  { id: 'R1', name: 'Kink rail', shape: 'round', d: 0.09, colour: 'pink', pts: [[-28, 19, 0.8], [-28, 24, 0.8], [-28, 29, 0.35], [-28, 33, 0.35]] },
  { id: 'R2', name: 'Roof-edge ledge', shape: 'angle', ref: 'roof:D2', pts: [[-26.85, 45.5, 0], [-26.85, 56.5, 0]] },
  { id: 'R3a', name: 'Car-roof bar', shape: 'square', d: 0.1, colour: 'cyan', pts: [[-26, 87, 1.5], [-26, 96, 1.5]], gapTo: 'R3b' },
  { id: 'R3b', name: 'Car-roof bar', shape: 'square', d: 0.1, colour: 'lime', pts: [[-25, 100, 1.5], [-25, 109, 1.5]] },
  { id: 'R5', name: 'Funbox bar', shape: 'flat', colour: 'orange', pts: [[-12, 123.5, 1.3], [-12, 128.5, 1.3]] },
  { id: 'R4a', name: 'Crane boom, up', shape: 'boom', d: 0.7, colour: 'craneYellow', pts: [[36, 86, 0.5], [30, 97, 2.4]], gapTo: 'R4b' },
  { id: 'R4b', name: 'Crane boom, down', shape: 'boom', d: 0.7, colour: 'craneYellow', pts: [[28, 101, 2.6], [22, 113, 0.8]] },
  { id: 'R7', name: 'Handrail', shape: 'round', d: 0.06, colour: 'pink', ref: 'ground', pts: [[-30, 166.5, 0.75], [-30, 172.5, 0.75]] },
  { id: 'R8', name: 'Side ledge', shape: 'ledge', d: 0.4, ref: 'ground', pts: [[-33.3, 166, 0.35], [-33.3, 172.5, 0.35]] },
  { id: 'R9', name: 'Side ledge', shape: 'ledge', d: 0.4, ref: 'ground', pts: [[-26.7, 166, 0.35], [-26.7, 172.5, 0.35]] },
  { id: 'R6', name: 'Rainbow rail', shape: 'round', d: 0.06, colour: 'cyan', pts: [[0, 173.5, 0.5], [0, 178, 2.2], [0, 182.5, 0.5]] },
  // Pipes lie on the snow and behave as rails; h is the top of the pipe.
  { id: 'P1', name: 'Concrete pipe', shape: 'pipe', d: 1.2, material: 'concrete', pts: [[28, 18, 1.2], [28, 32, 1.2]], gapTo: 'P2' },
  { id: 'P2', name: 'Concrete pipe', shape: 'pipe', d: 1.2, material: 'concrete', pts: [[27, 37, 1.2], [23, 51, 1.2]] },
  { id: 'P3', name: 'Steel pipe', shape: 'pipe', d: 1.2, material: 'steel', pts: [[24, 152, 1.2], [29, 165, 1.2]], gapTo: 'P4' },
  { id: 'P4', name: 'Steel pipe', shape: 'pipe', d: 1.2, material: 'steel', pts: [[31, 170, 1.2], [37, 182, 1.2]] },
];

// ---- Bonk targets, the hoop ----
export const BONKS = [
  { id: 'B1', name: 'Oil drum', kind: 'drum', at: [-4.8, 37], height: 0.9, r: 0.3, on: 'D1', colour: 'primerRed' },
  { id: 'B2', name: 'Oil drum', kind: 'drum', at: [4.8, 37], height: 0.9, r: 0.3, on: 'D1', colour: 'fadedBlue' },
  { id: 'B3', name: 'Tyre stack', kind: 'tyres', at: [-21.5, 98], height: 2.2, r: 0.55 },
  { id: 'B4', name: 'Road sign', kind: 'sign', at: [15, 122], height: 2.4, r: 0.45 },
  { id: 'B5', name: 'Barrel on the dock', kind: 'drum', at: [-35, 157], height: 0.9, r: 0.3, on: 'D5', colour: 'fadedBlue' },
  { id: 'B6', name: 'Propane tank on a post', kind: 'propane', at: [12, 170], height: 2.4, r: 0.5 },
];

// Tyre hoop: centre (6, 142), 4.7 m above the snow at pz 135 (the K6 lip), inner radius 1.7.
export const HOOP = { id: 'H1', name: 'Tyre hoop', at: [6, 142], heightAbove: 4.7, refPz: 135, refPx: 6, innerR: 1.7, tubeR: 0.45, from: 'K6' };

// ---- Tow ropes ----
// T1 on the left (negative px), T2 on the right. Gate, then path points, then the release point.
const towPath = (s) => [[s * 50, 201], [s * 57, 188], [s * 57, 12], [s * 40, -6], [s * 22, -8]];
export const TOWS = [
  { id: 'T1', name: 'Tow rope, left', pts: towPath(-1), speedKmh: 94, lengthApprox: 233 },
  { id: 'T2', name: 'Tow rope, right', pts: towPath(1), speedKmh: 94, lengthApprox: 233 },
];

// ---- Named gaps and bonus zones ----
export const GAPS = [
  { id: 'CONTAINER_HOP', label: 'CONTAINER HOP', from: 'K1', over: 'D1', points: 500 },
  { id: 'PIPE_TO_PIPE', label: 'PIPE TO PIPE', from: 'P1', to: 'P2', points: 400 },
  { id: 'CAR_TO_CAR', label: 'CAR TO CAR', from: 'R3a', to: 'R3b', points: 400 },
  { id: 'BOOM_TO_BOOM', label: 'BOOM TO BOOM', from: 'R4a', to: 'R4b', points: 400 },
  { id: 'BUS_GAP', label: 'BUS GAP', from: 'K4', over: 'D3', points: 1000 },
  { id: 'THREADED', label: 'THREADED', through: 'H1', points: 1500 },
];

export const RESPAWNS = [[0, -8], [-28, 14], [28, 14], [0, 84], [-26, 84], [30, 84], [0, 150], [-30, 148], [26, 148]];

// Suggested lines, traced from the park map (park-map.png). Guides for the autopilot and the line magnet;
// not walls.
export const LINES = {
  centre: [[0, -4], [0, 27], [0, 66], [0, 92], [0, 118], [6, 130.5], [6, 150], [3, 166], [0, 178], [0, 200]],
  // step 12: the left line takes D2's roof-edge ledge R2 (off the W1 ramp) and lines up on the handrail R7
  left: [[-8, -4], [-28, 17.8], [-28, 33], [-26.85, 45.5], [-26.85, 56.5], [-28, 62.6], [-26, 85.4], [-25, 109], [-24.2, 117.8], [-12, 126.5], [-30.8, 151], [-30, 166.5], [-13.8, 199.7]],
  right: [[8, -4], [27.7, 15], [28.5, 32], [22.1, 59.7], [35.3, 79.7], [36.8, 85.4], [22, 113], [22.1, 135], [24, 152], [37.2, 182.6], [15.5, 199.7]],
};

// ---- Scenery that is never ridden (built in step 9; positions fixed here) ----
export const SCENERY = {
  towerCranes: [
    { id: 'C1', at: [-48, -10], armToward: [0, 30], height: 34, arm: 42 },
    { id: 'C2', at: [30, 141], armToward: [6, 142], height: 30, arm: 30, holds: 'H1' },
  ],
  containerWalls: [
    { id: 'WALL_START', px0: -30, px1: 30, pz0: -19, pz1: -16.5, stack: [2, 3] },
    { id: 'WALL_LEFT', px0: -72.5, px1: -70, pz0: 10, pz1: 70, stack: [2, 3] },
  ],
  carWalls: [{ id: 'CARS_RIGHT', px0: 69, px1: 73, pz0: 85, pz1: 135, stack: 3 }],
  billboard: { at: [30, -16], piece: 'title' },
  canopy: { at: [-8, -10] },
  flags: { from: [-14, 0], to: [14, 0], height: 5 },
  floodlights: [[-40, 8], [40, 8], [-40, 88], [40, 88], [-40, 150], [40, 150]],
};

// ---- Trees: about 70 frosted trees on the outer banks, beyond |px| 66 ----
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const TREES = (() => {
  const r = mulberry32(20261203);
  const out = [];
  // clumps along both banks, a few behind the start and past the berm
  for (let i = 0; out.length < 70 && i < 1000; i++) {
    const side = i % 2 ? 1 : -1;
    let px = side * (69 + r() * r() * 46);
    let pz = -40 + r() * 290;
    if (i % 9 === 0) { px = (r() - 0.5) * 150; pz = 222 + r() * 30; }
    if (i % 13 === 0) { px = (r() < 0.5 ? -1 : 1) * (36 + r() * 30); pz = -26 - r() * 20; }
    if (out.some((t) => Math.hypot(t.px - px, t.pz - pz) < 3.4)) continue;
    const kind = r() < 0.58 ? 'birch' : 'fir';
    out.push({ px, pz, kind, scale: 0.8 + r() * 0.55, rot: r() * Math.PI * 2, seed: Math.floor(r() * 1e6) });
  }
  return out;
})();

// ---- Tall shadow trees: bare frosted birches and big firs in clusters just outside the left edge ----
// The sun stands 22 degrees up and 25 degrees left of downhill, so a tree throws its shadow 2.5 times its height
// back up the hill and a little to the right: (+0.42, -0.91) per metre in (px, pz). Trees beyond px -66 on the
// sun side therefore lay long diagonal bands of lacy shadow across the left third of the park, with clean
// sunlit snow between the clusters; trees on the right side would shade only the outer bank, so the right
// keeps the existing low trees and stays bright. Beside the left container wall (pz 8 to 72) they stand
// behind it, beyond px -73.
export const TALL_TREES = (() => {
  const r = mulberry32(7310);
  const out = [];
  // cluster centres along the left edge (pz), every 20 to 30 m from behind the start to the berm
  const centres = [-10, 14, 40, 64, 90, 112, 136, 160, 186, 208];
  for (const cz of centres) {
    const wall = cz > 4 && cz < 76;
    const n = 2 + Math.floor(r() * 3);
    for (let k = 0, tries = 0; k < n && tries < 50; tries++) {
      const px = (wall ? -74 : -67.5) - r() * 9;
      const pz = cz + (r() - 0.5) * 14;
      if (out.some((t) => Math.hypot(t.px - px, t.pz - pz) < 3.2)) continue;
      const kind = r() < 0.7 ? 'bare' : 'tallFir';
      out.push({ px, pz, kind, scale: kind === 'bare' ? 0.85 + r() * 0.4 : 2.1 + r() * 0.6, rot: r() * Math.PI * 2, variant: Math.floor(r() * 3) });
      k++;
    }
  }
  return out;
})();

// ---- Tag spots: twelve grey panels that riding past sprays with graffiti (step 11). ----
// The plan places them "on the container walls, D2 and the outside of the tank" without coordinates; these are
// faces beside the three lines, each [px, pz, facing, height] with facing the direction the panel looks at
// (east +px, west -px, north uphill, south downhill) and an optional centre height above the base snow.
export const TAG_SPOTS = [
  [-26.78, 49, 'east'], [-29.22, 53, 'west'], [-6.1, 37, 'west'], [6.1, 37, 'east'],
  [-69.9, 30, 'east'], [-69.9, 60, 'east'], [5.5, 102, 'east'], [-5.5, 102, 'west'],
  [47.8, 114.08, 'south', 1.7], [-37, 160, 'west'], [68.9, 100, 'west'], [68.9, 122, 'west'],
];

// ---- Graffiti placement (step 3 does JAM on D1; the rest arrives in step 9) ----
export const GRAFFITI = [
  { word: 'JAM', on: 'D1', face: 'uphill' },
  { word: 'SEND IT', on: 'D3', face: 'uphill' },
  { word: 'NO BAIL', on: 'D5', face: 'downhill' },
];
