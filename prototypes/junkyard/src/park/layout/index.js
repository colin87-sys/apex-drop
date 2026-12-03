// Park v2 layout: the mountain (mountain.js) and its zones, joined into the lists the rest of the code reads.
// Every list is the zones' lists concatenated; ids are unique across the mountain. Pure data: no three.js.
import * as M from './mountain.js';
import * as G from './garden.js';
import * as MAST from './mast.js';
import * as BF from './bigface.js';
import * as BT from './blocktown.js';
import * as FK from './fork.js';
import * as PL from './proving.js';
import * as LS from './lastsend.js';

export { GARDEN, PARK, LANES, MAIN_KNOTS, RIDGE_KNOTS, TROUGH_KNOTS, LANE_WEIGHTS, SHOULDER, REAR, LIMIT_KEYS, GROUND, TERRAFORM, PAD_RIM, SURFACES, ZONES } from './mountain.js';
export { SLOPE_KNOTS, GARDEN_DECK, GARDEN_LAP_GATE, TOW_RELEASE_AIM, kickerSpan, mulberry32 } from './garden.js';

// The zones that carry features, top to bottom. Each exports any of the lists below; step 6 adds the side lines.
// JJ_BARE_LANE=1 in a test's environment leaves out every zone but the Scrap Garden: the bare main lane that
// step 2's speed table was measured on (tests/speed.test.mjs).
const BARE = typeof process !== 'undefined' && process.env?.JJ_BARE_LANE === '1';
const ZONE_MODULES = BARE ? [G] : [MAST, BF, BT, FK, PL, G, LS];
const all = (key) => ZONE_MODULES.flatMap((m) => m[key] || []);

export const KICKERS = all('KICKERS');
export const RAMPS = all('RAMPS');
export const MOUNDS = all('MOUNDS');
export const SPINES = all('SPINES');
export const QUARTERS = all('QUARTERS');
export const BOXES = all('BOXES');
export const STAIRS = all('STAIRS');
export const RAILS = all('RAILS');
export const BONKS = all('BONKS');
export const TOWS = all('TOWS');
export const GAPS = all('GAPS');
export const TAG_SPOTS = all('TAG_SPOTS');
export const GRAFFITI = all('GRAFFITI');
export const HOOP = G.HOOP;
// Park v2: stair props (the snow under them is ridden), scenery boxes and cables (grey boxes in step 4, never
// ridden), painted lines on the snow, the finish arch and the lift gates.
export const STAIR_PROPS = all('STAIR_PROPS');
export const SCENERY_BOXES = all('SCENERY_BOXES');
export const SCENERY_CABLES = all('SCENERY_CABLES');
export const PAINT_LINES = all('PAINT_LINES');
export const FINISH = LS.FINISH;
export const LIFT_GATES = LS.LIFT_GATES;

// S0: the summit pad, flat, where every run starts.
export const START_PAD = { id: 'S0', name: 'Summit pad', px0: -12, px1: 12, pz0: -30, pz1: 0 };

// Respawn points (section 3): all face downhill; the stuck guard picks the nearest one behind the rider.
export const RESPAWNS = [
  [0, -22], [0, 100], [-80, 130], [80, 130], [0, 170], [-115, 170], [115, 170], [0, 340], [-115, 340], [115, 340],
  [0, 500], [-115, 500], [115, 500], [0, 545], [-115, 575], [115, 575], [0, 650], [-115, 660], [115, 640], [0, 770],
  [-118, 790], [110, 770], [-30, 810], [-10, 905], [-85, 945], [40, 950], [0, 1050], [-85, 1172], [0, 1150],
  [-85, 1290], [0, 1275], [0, 1387], [0, 1497], [-60, 1505], [0, 1600],
  ...G.RESPAWNS,
  [0, 1835], [0, 2010], [0, 2240],
];
export const GARDEN_RESPAWNS = G.RESPAWNS;

// Checkpoints: where the lift and the pause menu can put the rider.
export const CHECKPOINTS = [
  { id: 'mast', name: 'The Mast', at: [0, -22] },
  { id: 'crossroads', name: 'The Crossroads', at: [0, 500] },
  { id: 'fork', name: 'The Fork', at: [-30, 810] },
  { id: 'garden', name: 'Scrap Garden', at: [0, 1626] },
  { id: 'edge', name: 'The Edge', at: [0, 1835] },
];

// Suggested lines (section 5): guides for the autopilot and the line guide, not walls. `tail` runs from The
// Edge to the lift gates; the Garden lines are today's lines moved down the mountain.
const TAIL = [[0, 1845], [0, 2077], [0, 2250], [0, 2294], [30, 2325]];
export const LINES = {
  main: [
    [0, -22], [0, 76], [0, 126], [0, 212], [0, 298], [0, 396], [0, 505], [0, 559], [0, 573], [7.5, 591.5], [7, 611.5], [4, 650],
    [6, 676], [6, 696], [0, 722], [0, 730], [0, 755], [0, 777], [-28.5, 780], [-30, 826], [-30, 866], [-22, 892],
    [-4.5, 927], [-4.5, 944], [8, 966], [8, 989], [14, 998], [14, 1028], [4, 1056], [0, 1082], [0, 1182], [0, 1294],
    [0, 1406], [0, 1500], [0, 1542], [0, 1620], ...G.LINES.gardenCentre, ...TAIL,
  ],
  ...G.LINES,
};

export const SCENERY = {
  ...G.SCENERY,
  billboard: { at: [20, -40], piece: 'title' }, // moved from the Garden to the summit
};

// Trees: today's scatter moved with the Garden, less any that would now stand on the run.
const LIM = M.LIMIT_KEYS;
function limitsLinear(pz) {
  const p = LIM.pz;
  if (pz <= p[0]) return [LIM.left[0], LIM.right[0]];
  for (let i = 1; i < p.length; i++) {
    if (pz <= p[i]) { const t = (pz - p[i - 1]) / (p[i] - p[i - 1]); return [LIM.left[i - 1] + (LIM.left[i] - LIM.left[i - 1]) * t, LIM.right[i - 1] + (LIM.right[i] - LIM.right[i - 1]) * t]; }
  }
  return [LIM.left[p.length - 1], LIM.right[p.length - 1]];
}
const offRun = (t, m = 3) => { const [l, r] = limitsLinear(t.pz); return t.px < l - m || t.px > r + m; };
export const TREES = G.TREES.filter((t) => offRun(t));
export const TALL_TREES = G.TALL_TREES.filter((t) => offRun(t));
