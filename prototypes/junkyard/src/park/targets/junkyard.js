// The Yard's target layer (fun-research/TARGET_LAYER_PLAN.md v2, section 3.4). Pure data: no imports.
//
// The Yard's token arcs stay in src/park/layout/objects.js (its world objects); its 29 named gaps in the zone files.
// Here: the diamond run (moved from src/park/diamonds.js, which re-exports the chosen map's runs) and the one hidden
// target. Nothing here comes from Shredders' The Yard.

// The diamond run: a short tunnel of diamond-shaped frames standing on a kicker's lip, flown through at take-off.
//
// Where it comes from: the owner's Shredders recording (12-06-2026 17:38, at about 0:05 to 0:08). A stack of four
// pink and blue diamond frames (squares turned 45 degrees) stands on the lip of a big park kicker; the rider flies
// through all four in the first half second of the air, at about 44 mph. Measured from the frames: the frame's outer
// width is about the kicker's width (8 m here), the opening about five times a crouched rider's height, four frames
// about 2 m apart, the bottom corner below the lip, so the rider passes through the lower middle of the opening.
// The frame mesh is not in the extracted game files, so the look is built in code (src/render/diamonds.js).
//
// Where it stands (owner feedback 2026-12-06: bigger, and in open land, not among other features): on the Luge
// kicker (LUK1), the yard line's kicker with the fewest features around it, the open run-out of the Luge.
//
// px across (+ right), pz down the hill. Each frame is [pz, px, y]: its centre, `y` in the park's own y (not over the
// snow). `yaw` turns the frames to face the flight (radians, + toward +px): the Luge kicker throws the rider about
// 18 degrees right. Fitted to the yard line's three flights off the kicker: no pop, a plain pop and a PERFECT POP;
// all three thread every frame (tests/diamonds.test.mjs keeps that true).
export const DIAMOND_RUNS = [
  {
    id: 'DR-LU1', name: 'Luge diamonds', via: 'LUK1', label: 'DIAMOND RUN',
    yaw: 0.31,
    frames: [[1471, -80.84, -386.6], [1473, -80.21, -386.1], [1475, -79.57, -385.8], [1477, -78.91, -385.7]],
    R: 3.5, // m: the opening's half-diagonal (centre to an inside corner); the sensor's diamond
    tube: 0.7, // m: the frame's band (a pink stripe outside a blue one), drawn outside R
  },
];

// The hidden target (plan 3.4, owner's choice: one for the whole map): the Night Watchman, a scarecrow of scrap on
// the low spine between the main lane and the yard lane, 57 m from every line and 18 m from any feature. Leaving
// either lane after its second jump costs HAUL ROAD or the Yard Gate. tests/targets.test.mjs keeps it off the lines
// and reached by a steered ride.
export const HIDDEN = [
  { id: 'YD-H1', name: 'Night Watchman', kind: 'scarecrow', at: [-58, 395] },
];

export const ARCS = [];
export const TARGET_GAPS = [];
export const THREAD_LINES = [];
