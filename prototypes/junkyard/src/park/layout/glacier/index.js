// Glacier map (map 2), the faithful rebuild: the assembler. Exports every name layout/junkyard.js exports, with glacier data of the
// same shapes, so the engine (physics, scoring, circles, tricks, collisions, render) reads it unchanged, plus HEIGHTFIELD, PROFILES,
// BIN_RANGE and the glacier-only lists. Everything is built from feature_spec.json by build.js; only the chosen map builds
// (the module evaluates on every load). Plan: /mnt/project-files/glacier-faithful/PLAN.md.
import { MAP_ID as CHOSEN } from '../../map.js';
import { hfAt, mapToWorld, worldToMap } from '../../heightfield.js';
import { TARGET_GAPS } from '../../targets/glacier.js';
import { build, rotOf, GATE_ORDER } from './build.js';
import { RUN_LINES } from './data/lines.real.js';
import { ZONE_IDENTITY as ZI } from './identity.js';
import { makeRespawns } from './respawns.js';
import { GLACIER, ADAPT, LIMIT_KEYS } from './adapt.js';
import { mulberry32, SLOPE_KNOTS } from '../garden.js';
import { PLAY, START } from './play.js';
import { VIDEO_LINE } from './data/videoline.js';
import { plantGlade, plantLineside, GLADE_MANIFEST } from './glade.js';
import { NATURAL } from './data/natural.real.js';
import { STAMPS } from './data/stamps.real.js';
import { stampPatch, stampManifestRow } from './stamps.js';

const ACTIVE = CHOSEN === 'glacier';
const DEG = Math.PI / 180;
export const MAP_ID = 'glacier';
export { GLACIER, ADAPT, GATE_ORDER, rotOf, mulberry32, SLOPE_KNOTS };

const B = ACTIVE ? build() : { KICKERS: [], PROFILES: [], RAILS: [], POLES: [], GATES: [], LIFT: { stations: [], supports: [], cables: [] }, FENCES: [], TREE_LIST: [], PROPS: [], MARKERS: [], STAMP_LINES: [], START_MARK: null, MANIFEST: [], SCENERY_MESHES: [] };
export const BUILT = B;
/** Per-map engine parameters (read as `PARAMS?.x` by the shared systems; map 1 has none). Data, not code: no glacier-only collision paths. */
export const PARAMS = {
  turnedFeatures: true, // pop zones, governor zones and magnet entries are tested in each kicker's own turned frame (PLAN 7.3)
  lineGuide: false, // the lane guide is off (PLAN 7.10)
  respawn: { reach: 150, below: 2 }, // nearest respawn not below the rider (within 2 m) inside 150 m (PLAN 3.4)
  stuckDisplacement: { dist: 3, time: 3 }, // under 3 m in 3 s on the ground (PLAN 7.10, AD11)
  steepQuarter: true, // D15: split cells with a face over 60 degrees are drawn on a quarter-metre grid (render/tilebuild.js)
  magnetTurnMax: 60 * (Math.PI / 180), // a turned kicker's magnet pulls only a rider heading within this of its own heading
  sled: ACTIVE && GLACIER.SLED && GLACIER.PLAY_ASSIST ? { id: 'sled' } : null, // S3: the snowmobile tow (src/config.js SLED); needs the play layer's region for its edge rule
  play: ACTIVE && GLACIER.PLAY_ASSIST ? (GLACIER.PLAY_PREDICT ? PLAY : { ...PLAY, predict: null }) : null, // the play layer (play.js); null: the faithful first pass
  // the medals, by config MEDALS' own rule (the main line's autopilot showcase at about 1.44 x GOLD, as map 1's main):
  // `JJ_MAP=glacier node tools/medals.mjs` (feel pass + target layer, 2026-12-07): showcase 1.065M -> GOLD 740k (1.44 x),
  // one trick an air 588k SILVER, no input 14k none. Pops and stomps scores 75k (under BRONZE): line main has few gold zones
  medals: [['GOLD', 740000], ['SILVER', 370000], ['BRONZE', 148000]],
};

// ---- the terrain: the real heightmap, and nothing else ----
export const HEIGHTFIELD = ACTIVE ? { at: hfAt } : undefined;
export const BIN_RANGE = ACTIVE ? [-160, 1776] : undefined;
export const TILE_RANGE = { X0: -768, Z0: -512, COLS: 5, ROWS: 16 }; // the tile grid (render/tiles.js): its heightmap's extent
export const FIELD_RANGE = [-768, -160, 368, 1776]; // the feature-distance field (terrain.js)
export const PROFILES = B.PROFILES;
export const MESH_SURFACES = B.MESH_SURFACES || []; // E1 (src/park/meshSurface.js): the builder's surfaces (kickers, jumps, pipes, hips, pads, snow bodies)
export const PATCH_SURFACES = B.PATCH_SURFACES || []; // E2 (src/park/heightPatch.js): the 10 timber pads' height patches
// S7 dense: the invented backcountry shapes (data/stamps.real.js) as height patches of their own (terrain.js reads both lists; footprints.js does not, see BUILD_NOTES S7). Off with JJ_GLACIER_BC_STAMPS=0, _NAT=0, _BC=0 or _PLAY=0.
const STAMPS_ON = ACTIVE && GLACIER.BC_STAMPS && GLACIER.BACKCOUNTRY && GLACIER.NATURAL && GLACIER.PLAY_ASSIST;
export const STAMP_RECORDS = STAMPS_ON ? STAMPS : [];
export const STAMP_SURFACES = STAMPS_ON ? STAMPS.map(stampPatch) : [];
export const STAMP_MANIFEST = STAMPS_ON ? STAMPS.map(stampManifestRow) : []; // cls NAT, grade NOT AVAILABLE, kept apart from MANIFEST (the spec-class counts of the D tests do not move)
export const RAIL_LEGS = B.RAIL_LEGS || [], RAIL_BODIES = B.RAIL_BODIES || []; // rail supports (solid capsules) and the bodies' static solids (colliders.js)
export const OBSTACLES = B.OBSTACLES || []; // solid boxes (colliders.js)
export const COPING = B.COPING || []; // the coping lines EDGE1 to EDGE5: lip markers
/** Kicker span along the kicker's heading: foot (c - L) to the end of its front face (c + after). */
export const kickerSpan = (k) => (k.profile || k.mesh ? { z0: k.c[1] - k.L, lip: k.c[1], z1: k.c[1] + k.after } : { z0: k.c[1] - k.L, lip: k.c[1], z1: k.deck ? k.c[1] + k.deck + 6 : k.c[1] + k.H });

// ---- stubs of the pz-lane mountain (never read: baseAt is the heightmap), kept so every engine module loads ----
export const GARDEN = { DZ: 0, DY: -347, px0: 1e6, px1: 1e6, pz0: 1e6, pz1: 1e6 };
const PLAY_ON = ACTIVE && GLACIER.PLAY_ASSIST;
const SPAWN0 = PLAY_ON ? { px: START.px, pz: START.pz, heading: START.heading } : { px: 0, pz: 2, heading: -22.8 * DEG };
export const PARK = {
  PZ_MIN: -130, PZ_MAX: 1740,
  SPAWN: SPAWN0, // D20: the crest above the lift top station (play layer on); the faithful first pass starts at the station (0, 2) facing the fall line (rot -22.8 degrees)
  GARDEN_SPAWN: SPAWN0,
  LENGTH: 1870, DROP: 694.8,
};
const FLAT = [[-1000, 0], [4000, 0]];
export const MAIN_KNOTS = FLAT, RIDGE_KNOTS = [], TROUGH_KNOTS = [];
export const LANES = { main: FLAT, ridge: FLAT, trough: FLAT };
export const LANE_WEIGHTS = { ridge: { inner: 12, outer: 46 }, trough: { full: -45, none: -25 } };
export const SHOULDER = 3;
export const REAR = { FROM: -60, SLOPE: 30, LENGTH: 150, ROUND: 10 };
export { LIMIT_KEYS }; // (adapt.js: the band of PLAN 3.4, the left bound on one straight line from pz -130)
export const GROUND = {
  VALLEY: [[0, 0]], EDGE_INSIDE: 6, EDGE_K: 0, BANK_TAU: 10, FLANK: [[0, 0]], FLANK_TAU: 90, FLANK_EASE: 8,
  NOISE: [{ amp: 0, wavelength: 14 }, { amp: 0, wavelength: 4 }], NOISE_CLEAR: 3, ROLL: { amp: 0, wavelength: 55, from: 10, to: 30 }, SHAPE_SIDE_FALL: 1.5,
};
export const TERRAFORM = [];
export const PAD_RIM = 2;
export const SURFACES = [];
// zones: the thirds of the fall line by grade (29, 20 and 14 degrees)
const ALL = [-1e9, 1e9];
export const ZONES = [
  { name: 'UPPER', px: ALL, pz: [-1e9, 580] },
  { name: 'MID', px: ALL, pz: [580, 1160] },
  { name: 'LOWER', px: ALL, pz: [1160, 1e9] },
];
export const ZONE_IDENTITY = ZI;

// ---- the features ----
export const KICKERS = B.KICKERS;
export const RAMPS = [], MOUNDS = [], SPINES = [], QUARTERS = [], BOXES = [], STAIRS = [], BONKS = [];
// the named gaps (`reach` form) of the target layer (src/park/targets/glacier.js, TARGET_LAYER_PLAN.md 3.1)
export const GAPS = TARGET_GAPS;
export const RAILS = B.RAILS;
export const TAG_SPOTS = [], GRAFFITI = [], LINE_TAGS = [], SCENERY_BOXES = [], SCENERY_CABLES = [], PAINT_LINES = [], PAINT_PATHS = [], STAIR_PROPS = [];
export const GARDEN_DECK = null;
export const GARDEN_LAP_GATE = {};
export const TOW_RELEASE_AIM = [0, 0];
export const TOWS = [];
export const HOOP = null;
export const PIPE = { id: 'GP', px0: 0, px1: 0, pz0: 0, pz1: 0 }; // the pipes are walls of snow (profile shapes), ridden by the ground law
export const SCENERY = { containerWalls: [], carWalls: [], gateContainers: [], towerCranes: [], floodlights: [] };
export const OBJECTS = [];
export const SPOT_IDS = [];
export const LANE_WINDOW = [-1e9, 1e9];
export const SPLIT_SIGNS = [];
export const FEATURE_ROCKS = [], FEATURE_BANDS = [], CRAGS = [], FEATURE_CARDS = [], ROCKS = [], ROCK_BANDS = [];
export const TALL_TREES = [];
// the 30 listed trees TR01 to TR22 and TR36 to TR43 (species and size are placeholders; the pack lists no others)
export const TREES = B.TREE_LIST.map((t) => ({ ...t }));

// ---- the glacier-only lists (read by the glacier props, parity and report) ----
export const POLES = B.POLES, GATES = B.GATES, LIFT = B.LIFT, FENCES = B.FENCES, PROPS = B.PROPS, MARKERS = B.MARKERS, STAMP_LINES = B.STAMP_LINES;
export const SCENERY_MESHES = B.SCENERY_MESHES || []; // the 37 flags and 2 signs built from their visual meshes (no collider): { id, kind, tri } in the map frame
export const MANIFEST = B.MANIFEST;

// ---- lines (the autopilot's and the line guide's polylines, in map coordinates) ----
function densify(pts, step = 25) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let j = 1; j <= n; j++) out.push([+(x0 + ((x1 - x0) * j) / n).toFixed(2), +(z0 + ((z1 - z0) * j) / n).toFixed(2)]);
  }
  return out;
}
function sbxLine() {
  if (!B.SBX_START || !B.POLES.length) return [];
  const p = Object.fromEntries(B.POLES.map((q) => [q.id, q]));
  const pts = [[B.SBX_START.px, B.SBX_START.pz]];
  for (const [, a, b] of GATE_ORDER) pts.push([(p[a].px + p[b].px) / 2, (p[a].pz + p[b].pz) / 2]);
  return densify(pts, 10);
}
export const LINES = ACTIVE ? { main: RUN_LINES.A.pts, fall: RUN_LINES.fall.pts, sbx: sbxLine(), A: RUN_LINES.A.pts, B: RUN_LINES.B.pts, C: RUN_LINES.C.pts, E: RUN_LINES.E.pts, F: RUN_LINES.F.pts, D: RUN_LINES.D.pts, ...(GLACIER.BACKCOUNTRY ? { V: densify(VIDEO_LINE.pts, 25) } : {}) } : {};
// S5: the seeded backcountry glade (invented positions, at most 260 trees, render/trees.js draws them with the fir instancing, colliders.js gives them trunks)
export const FOREST = ACTIVE && GLACIER.BACKCOUNTRY && GLACIER.BC_TREES ? plantGlade({ KICKERS: B.KICKERS, RAILS: B.RAILS, LINES, kickerSpan, POLES: B.POLES, MESH_SURFACES: B.MESH_SURFACES, LIFT: B.LIFT }, NATURAL, STAMPS_ON ? STAMPS.flatMap((s) => s.hits) : []) : []; // (S7: the trees give way to the stamps' narrow strips, GLADE.stampStrip)
// glacier look review pass 2: stands beside the run lines, where the chase camera sees them; solid like the glade (glade.js plantLineside).
export const LINESIDE_TREES = ACTIVE ? plantLineside({ KICKERS: B.KICKERS, RAILS: B.RAILS, LINES, kickerSpan, POLES: B.POLES, MESH_SURFACES: B.MESH_SURFACES, LIFT: B.LIFT }, NATURAL, STAMPS_ON ? STAMPS.flatMap((s) => s.hits) : [], FOREST) : [];
export { GLADE_MANIFEST };
export const START_PAD = PLAY_ON ? { id: 'S0', name: 'Start row', px0: START.row.px0, px1: START.row.px1, pz0: START.row.pz - 2, pz1: START.row.pz + 2 } : { id: 'S0', name: 'Lift top', px0: -2, px1: 2, pz0: 0, pz1: 4 }; // a footprint only (D20: the start row across the crest with the play layer; the faithful start is the lift top station)
export const CHECKPOINTS = [];
// finish: the lift bottom station, a zone of 45 m around it, or pz above 1700 (PLAN 3.4)
const LB = B.LIFT.stations.find((s) => s.id === 'LST_B');
export const FINISH = { id: 'FIN', name: 'Lift bottom station', pz: 1700, px0: -1e9, px1: 1e9, height: 0, zone: LB ? { x: LB.px, z: LB.pz, r: 45 } : null, noArch: true };
export const LIFT_GATES = LB ? [{ id: 'LG1', name: 'Lift bottom station', at: [LB.px, LB.pz], r: 45 }] : [];
export const RESPAWNS = ACTIVE ? makeRespawns(
  LINES,
  [...B.KICKERS.map((k) => k.c), ...B.RAILS.map((r) => [(r.pts[0][0] + r.pts[r.pts.length - 1][0]) / 2, (r.pts[0][1] + r.pts[r.pts.length - 1][1]) / 2]),
    ...B.POLES.map((p) => [p.px, p.pz]), ...B.FENCES.flatMap((f) => f.posts.map((q) => [q[0], q[1]])), ...B.TREE_LIST.map((t) => [t.px, t.pz])],
  B.KICKERS,
  [[0, 2, -22.8 * DEG], ...(PLAY_ON ? [[START.px, START.pz, START.heading], ...START.respawns] : []), ...(B.SBX_START ? [[B.SBX_START.px, B.SBX_START.pz, 0]] : [])],
) : [];
export const GARDEN_RESPAWNS = RESPAWNS;
export { mapToWorld, worldToMap };
