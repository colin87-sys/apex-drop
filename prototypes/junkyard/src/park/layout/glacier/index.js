// Glacier map (map 2): the assembler. Exports every name layout/junkyard.js exports, with glacier data of the same shapes,
// so the engine (physics, scoring, circles, tricks, collisions, render) reads it unchanged. Plan: glacier-map/PLAN.md.
import * as P from './profile.js';
import * as F from './features.js';
import * as L from './lines.js';
import { ZONE_IDENTITY as ZI, ISLANDS } from './identity.js';
import { scatter } from '../../scatter.js';
import { kickerSpan, mulberry32, SLOPE_KNOTS } from '../garden.js';

export const MAP_ID = 'glacier';
export const { GARDEN, PARK, LANES, MAIN_KNOTS, RIDGE_KNOTS, TROUGH_KNOTS, LANE_WEIGHTS, SHOULDER, REAR, LIMIT_KEYS, GROUND, TERRAFORM, PAD_RIM, SURFACES, ZONES } = P;
export { SLOPE_KNOTS, kickerSpan, mulberry32 };
// no Garden: no deck, no lap gate; a tow's release aim is read only by a tow (there are none)
export const GARDEN_DECK = null;
export const GARDEN_LAP_GATE = {};
export const TOW_RELEASE_AIM = [0, 0];

export const KICKERS = F.KICKERS;
export const RAMPS = F.RAMPS;
export const MOUNDS = [];
export const SPINES = [];
export const QUARTERS = F.QUARTERS;
export const BOXES = F.BOXES;
export const STAIRS = [];
export const RAILS = F.RAILS;
export const BONKS = [];
export const TOWS = [];
export const GAPS = F.GAPS;
export const TAG_SPOTS = [];
export const GRAFFITI = [];
export const LINE_TAGS = [];
export const HOOP = null;
export const PIPE = F.PIPE;
export const STAIR_PROPS = [];
export const SCENERY_BOXES = F.SCENERY_BOXES;
export const SCENERY_CABLES = [];
export const PAINT_LINES = [];
export const PAINT_PATHS = [];
export const FINISH = L.FINISH;
export const LIFT_GATES = L.LIFT_GATES;
export const START_PAD = L.START_PAD;
export const RESPAWNS = L.RESPAWNS;
export const GARDEN_RESPAWNS = L.RESPAWNS;
export const CHECKPOINTS = L.CHECKPOINTS;
export const LINES = L.LINES;
// the summit billboard is not built on this map (render/props/park.js, the Garden's props, is map 1's)
export const SCENERY = { containerWalls: [], carWalls: [], gateContainers: [], towerCranes: [], floodlights: [] };

// Engine data that varies by map (the engine reads these through the layout)
export const SPOT_IDS = ['perfects', 'big'];
export const OBJECTS = [];
export const ZONE_IDENTITY = ZI;
export const LANE_WINDOW = [140, 1600];
export const SPLIT_SIGNS = [];

// Trees and rocks: the seeded scatter of the zones' islands, clear of every feature and line; no hand-placed trees.
const LIM = P.LIMIT_KEYS;
function limitsLinear(pz) {
  const p = LIM.pz;
  if (pz <= p[0]) return [LIM.left[0], LIM.right[0]];
  for (let i = 1; i < p.length; i++) {
    if (pz <= p[i]) { const t = (pz - p[i - 1]) / (p[i] - p[i - 1]); return [LIM.left[i - 1] + (LIM.left[i] - LIM.left[i - 1]) * t, LIM.right[i - 1] + (LIM.right[i] - LIM.right[i - 1]) * t]; }
  }
  return [LIM.left[p.length - 1], LIM.right[p.length - 1]];
}
export const TREES = [];
export const TALL_TREES = [];
const SC = scatter({ KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, BOXES, STAIRS, RAILS, BONKS, SCENERY_BOXES, TERRAFORM: P.TERRAFORM, LINES, OBJECTS, kickerSpan }, ISLANDS, limitsLinear);
export const FOREST = SC.trees;
export const ROCKS = SC.rocks;
export const ROCK_BANDS = SC.bands;
export const FEATURE_ROCKS = [];
export const FEATURE_BANDS = [];
export const CRAGS = [];
export const FEATURE_CARDS = [];
