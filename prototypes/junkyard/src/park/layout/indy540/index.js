// 540 INDY (map 3), the Shredders 540INDY slopestyle course rebuilt from feature_spec.json: the assembler. Exports every name layout/junkyard.js exports, with
// this map's data in the same shapes (as glacier/index.js does), plus the 3D lists the engine reads (ROOFS, SOLIDS3D, SOFTS). Only the chosen map builds.
// Plan: /mnt/project-files/slopestyle-540/PLAN.md.
import { MAP_ID as CHOSEN } from '../../map.js';
import { hfAt, mapToWorld, worldToMap } from '../../heightfield.js';
import { build, rotOf, ZONE_BANDS } from './build.js';
import { RUN_LINES } from './data/lines.real.js';
import { ZONE_IDENTITY as ZI } from './identity.js';
import { makeRespawns } from '../real/respawns.js';
import { INDY, ADAPT, LIMIT_KEYS } from './adapt.js';
import { EVENT } from './data/features.real.js';
import { PLAY } from './play.js';
import { mulberry32, SLOPE_KNOTS } from '../garden.js';

const ACTIVE = CHOSEN === 'indy540';
const DEG = Math.PI / 180;
export const MAP_ID = 'indy540';
export { INDY, ADAPT, rotOf, mulberry32, SLOPE_KNOTS };

const EMPTY = { KICKERS: [], MESH_SURFACES: [], ROOFS: [], SOLIDS3D: [], SOFTS: [], RAILS: [], PROPS: [], MARKERS: [], FLAGS: [], STAMP_LINES: [], DECALS: [], COPING: [], MANIFEST: [], VISUALS: [] };
const B = ACTIVE ? build() : EMPTY;
export const BUILT = B;
export const PARAMS = {
  turnedFeatures: true, lineGuide: false, respawn: { reach: 150, below: 2 }, stuckDisplacement: { dist: 3, time: 3 }, steepQuarter: true,
  magnetTurnMax: 60 * DEG, play: PLAY,
  // the medals: map 1's thresholds (config MEDALS) scaled to this run's length: the main line rides start to finish in 51 s with 15 airs and 2 grinds against map 1's 157 s, 60 airs and 11 grinds,
  // so x 0.33 (GOLD 2.04M, SILVER 1.02M, BRONZE 408k -> 670k, 335k, 135k). No input earns none (the autopilot's plain ride scores 6k)
  medals: [['GOLD', 670000], ['SILVER', 335000], ['BRONZE', 135000]],
  meshRoofs: true, roofStep: 1.0, // E6: a roof top counts as ground when it is within 1 m above the rider's feet (pass beneath anything higher)
};

export const HEIGHTFIELD = ACTIVE ? { at: hfAt } : undefined;
export const BIN_RANGE = ACTIVE ? [-700, 1480] : undefined;
export const TILE_RANGE = { X0: -1024, Z0: -768, COLS: 9, ROWS: 9 }; // 256 m blocks over the crop (px -780 to 1030, pz -678 to 1456)
export const FIELD_RANGE = [-780, -678, 1030, 1456];
export const PROFILES = [];
export const MESH_SURFACES = B.MESH_SURFACES;
export const PATCH_SURFACES = [];
export const ROOFS = B.ROOFS, SOLIDS3D = B.SOLIDS3D, SOFTS = B.SOFTS;
export const RAIL_LEGS = [], RAIL_BODIES = [], OBSTACLES = [];
export const COPING = B.COPING;
export const kickerSpan = (k) => ({ z0: k.c[1] - k.L, lip: k.c[1], z1: k.c[1] + k.after });

export const GARDEN = { DZ: 0, DY: -347, px0: 1e6, px1: 1e6, pz0: 1e6, pz1: 1e6 };
const S = EVENT.start;
const START = { px: 0.197, pz: -5.99, heading: 0 }; // the event's start (6 m behind the start arch on the arch-to-arch axis, facing it)
export const PARK = { PZ_MIN: -677.7, PZ_MAX: 1456.2, SPAWN: START, GARDEN_SPAWN: START, LENGTH: 2134, DROP: 354.1 };
const FLAT = [[-1000, 0], [4000, 0]];
export const MAIN_KNOTS = FLAT, RIDGE_KNOTS = [], TROUGH_KNOTS = [];
export const LANES = { main: FLAT, ridge: FLAT, trough: FLAT };
export const LANE_WEIGHTS = { ridge: { inner: 12, outer: 46 }, trough: { full: -45, none: -25 } };
export const SHOULDER = 3;
export const REAR = { FROM: -60, SLOPE: 30, LENGTH: 150, ROUND: 10 };
export { LIMIT_KEYS };
export const GROUND = {
  VALLEY: [[0, 0]], EDGE_INSIDE: 6, EDGE_K: 0, BANK_TAU: 10, FLANK: [[0, 0]], FLANK_TAU: 90, FLANK_EASE: 8,
  NOISE: [{ amp: 0, wavelength: 14 }, { amp: 0, wavelength: 4 }], NOISE_CLEAR: 3, ROLL: { amp: 0, wavelength: 55, from: 10, to: 30 }, SHAPE_SIDE_FALL: 1.5,
};
export const TERRAFORM = [];
export const PAD_RIM = 2;
export const SURFACES = [];
const ALL = [-1e9, 1e9];
export const ZONES = ZONE_BANDS.map((z) => ({ name: z.name, px: ALL, pz: z.pz }));
export const ZONE_IDENTITY = ZI;

export const KICKERS = B.KICKERS;
export const RAMPS = [], MOUNDS = [], SPINES = [], QUARTERS = [], BOXES = [], STAIRS = [], BONKS = [], GAPS = [];
export const RAILS = B.RAILS;
export const TAG_SPOTS = [], GRAFFITI = [], LINE_TAGS = [], SCENERY_BOXES = [], SCENERY_CABLES = [], PAINT_LINES = [], PAINT_PATHS = [], STAIR_PROPS = [];
export const GARDEN_DECK = null, GARDEN_LAP_GATE = {}, TOW_RELEASE_AIM = [0, 0], TOWS = [], HOOP = null;
export const PIPE = { id: 'GP', px0: 0, px1: 0, pz0: 0, pz1: 0 };
export const SCENERY = { containerWalls: [], carWalls: [], gateContainers: [], towerCranes: [], floodlights: [] };
export const OBJECTS = [], SPOT_IDS = [];
export const LANE_WINDOW = [-1e9, 1e9];
export const SPLIT_SIGNS = [];
export const FEATURE_ROCKS = [], FEATURE_BANDS = [], CRAGS = [], FEATURE_CARDS = [], ROCKS = [], ROCK_BANDS = [], FOREST = [], TALL_TREES = [], TREES = [];
export const POLES = [], GATES = [], FENCES = [], SCENERY_MESHES = [];
export const LIFT = null;
export const PROPS = B.PROPS, MARKERS = B.MARKERS, STAMP_LINES = B.STAMP_LINES, FLAGS = B.FLAGS, DECALS = B.DECALS;
export const MANIFEST = B.MANIFEST;

// ---- finish: the arch's line (event.finish.line in the map frame: pz 826.5 to 826.8, px -6.2 to 6.6) ----
const FIN_Z = 826.6;
export const FINISH = { id: 'FIN', name: 'Finish arch', pz: FIN_Z, px0: -6.19, px1: 6.57, height: 0, zone: null, noArch: false };
const LIFT3 = B.MARKERS.find((m) => m.id === 'LIFT3');
export const LIFT_GATES = ACTIVE && LIFT3 ? [{ id: 'LG1', name: 'Slopestyle lift', at: [LIFT3.px, LIFT3.pz], r: 20 }] : [];

// ---- lines (the autopilot's polylines, map coordinates). tools/realmap/lines.mjs writes data/lines.real.js ----
const straight = () => { const pts = [[START.px, START.pz]]; for (let z = 20; z < FIN_Z; z += 20) pts.push([0, z]); pts.push([0, FIN_Z + 10]); return pts; };
export const LINES = ACTIVE ? { main: (RUN_LINES.main || { pts: straight() }).pts, fall: (RUN_LINES.fall || RUN_LINES.main || { pts: straight() }).pts, ...Object.fromEntries(Object.entries(RUN_LINES).filter(([k]) => !['main', 'fall'].includes(k)).map(([k, v]) => [k, v.pts])) } : {};
export const START_PAD = { id: 'S0', name: 'Start', px0: -6, px1: 6, pz0: -8, pz1: -4 };
export const CHECKPOINTS = [];
export const RESPAWNS = ACTIVE ? makeRespawns(
  { main: LINES.main },
  [...B.KICKERS.map((k) => k.c), ...B.RAILS.map((r) => [(r.pts[0][0] + r.pts[r.pts.length - 1][0]) / 2, (r.pts[0][1] + r.pts[r.pts.length - 1][1]) / 2])],
  B.KICKERS,
  [[START.px, START.pz, START.heading]],
) : [];
export const GARDEN_RESPAWNS = RESPAWNS;
export { mapToWorld, worldToMap };
