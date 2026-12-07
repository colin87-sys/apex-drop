// FROZEN WOOD (map 4), the Shredders Frozen Wood mountain rebuilt from feature_spec.json: the assembler. Exports every name layout/junkyard.js exports, with this map's data in the
// same shapes (as indy540/index.js does), plus the 3D lists the engine reads (ROOFS, SOLIDS3D, SOFTS). Only the chosen map builds. Plan: /mnt/project-files/frozen-wood/PLAN.md.
import { MAP_ID as CHOSEN } from '../../map.js';
import { hfAt, mapToWorld, worldToMap, HF } from '../../heightfield.js';
import { build, rotOf, makeZoneAt } from './build.js';
import { treeSolids } from './trees.js';
import { RUN_LINES } from './data/lines.real.js';
import { FLOW_LINES, FLOW_ROUTES } from './data/flow.real.js';
import { ZONE_IDENTITY as ZI } from './identity.js';
import { makeRespawns } from '../real/respawns.js';
import { FW, ADAPT, LIMIT_KEYS } from './adapt.js';
import { EVENT, ZONES as SPEC_ZONES, LIFTS as SPEC_LIFTS, FEATURES as SPEC_FEATURES } from './data/features.real.js';
import { PLAY } from './play.js';
import { HOLES } from './data/holes.real.js';
import { mulberry32, SLOPE_KNOTS } from '../garden.js';

const ACTIVE = CHOSEN === 'frozenwood';
const DEG = Math.PI / 180;
export const MAP_ID = 'frozenwood';
export { FW, ADAPT, rotOf, mulberry32, SLOPE_KNOTS };

const EMPTY = { KICKERS: [], MESH_SURFACES: [], ROOFS: [], SOLIDS3D: [], SOFTS: [], RAILS: [], PROPS: [], MARKERS: [], FLAGS: [], STAMP_LINES: [], DECALS: [], COPING: [], MANIFEST: [], VISUALS: [] };
const B = ACTIVE ? build() : EMPTY;
const TR = ACTIVE ? treeSolids() : { rows: new Float64Array(0), solids: [] };
export const BUILT = B;
export const TREE_ROWS = TR.rows; // [ax, ay, az, bx, by, bz, r] per tree in the map frame (drawing)
export const PARAMS = {
  turnedFeatures: true, lineGuide: false, respawn: { reach: 150, below: 2 }, stuckDisplacement: { dist: 3, time: 3 }, steepQuarter: true,
  magnetTurnMax: 60 * DEG, play: PLAY,
  // the medals, by config MEDALS' own rule (the main line's autopilot showcase at about 1.44 x GOLD, as map 1's main and Glacier's): a run ends at a lift's
  // bottom station (FINISH.atLift); main is the Cosy Park line and its exit to LIFT (2). `runLane('main', ...)` of tools/medals.mjs with JJ_MAP=frozenwood
  // (2026-12-07, feel pass + target layer merged): showcase 931k -> GOLD 645k (1.44 x), one trick an air 400k SILVER, no input 24k none.
  // Pops and stomps 49k (under BRONZE): few gold zones, as Glacier
  medals: [['GOLD', 645000], ['SILVER', 322000], ['BRONZE', 129000]],
  meshRoofs: true, roofStep: 1.0, // E6: a roof top counts as ground when it is within 1 m above the rider's feet (pass beneath anything higher)
  rail: { lockSide: 0.9, magnetRange: 0.9 }, // the capture radius of every rail is 0.9 m: a rider inside it locks, outside it (the air magnet's reach is the same) rides snow (PLAN C7b)
  railNearest: true, // the engine's own rail windows, but of the rails inside them the nearest locks (sim/predict.js), never the first in a list
  railTransfer: { reach: 1.2, above: 0.8, below: 1.5, behind: 0.3, turnMax: 105 * DEG, turnW: 0.1,
    // SWITCH (F8, the owner's rule: "if two rails are close the game picks one based on how close you are and locks you into that one, provided you have the correct trajectory; if you're completely off you won't lock and just ride snow"):
    // aimed: true  = a hand-over needs the steer held toward the next rail (|steer| >= steerMin, that rail more than sideMin to that side, within aimReach: the rider is flown at it), or the rail continues the line within autoTurn (a joint); a steer away never hands over.
    // aimed: false = the C7b behaviour: the nearest rail within reach takes the rider whatever the input.
    aimed: true, aimReach: 3.0, aimAbove: 1.6, arrive: 40 * DEG, vyMin: 0.8, vyMax: 7, steerMin: 0.3, sideMin: 0.1, autoTurn: 15 * DEG },
  // a pop or the end of a rail hands the rider to the nearest other rail within 1.2 m, turning the travel to it (C7b rules 4 and 5)
  // (coin, 7 Dec) a kicker that throws the rider at a rail makes it the air's target: the rail whose entry is on the launch line (1 m across, 25 deg, the natural landing + 3 m at most)
  // takes the flight, trued onto a point 1 m into it with the upward speed changed by at most 3 m/s up or 4 down; a rider off the line rides snow (sim/rider.js kickRailAim)
  kickRail: { reach: 30, past: 3, side: 1.0, angle: 25 * DEG, into: 1.0, up: 3.0, down: 4.0 },
  bin2d: 16, // colliders and ground walls are binned in 16 m cells of (px, pz) (the other maps keep their pz strips)
};

// F6/F12: the 19 hole cells of tile 2_2 (m_Holes = 0): Unity removes the terrain collision of the whole cell (both triangles), whatever the share of the cell a ground mesh covers. Terrain is absent there, the ground is the ground meshes only (a point no mesh covers is a pit: HOLE_DEPTH below the raster).
// Under the pillows the raster is 1.6-4.4 m below their tops, so the covered points do not change. heightfield.js (the raster, bit-exact) is untouched; the layout's height read carries the mask. The map-frame bounding box keeps the test off every other read.
export const HOLE_DEPTH = 50;
const OPEN_HOLES = HOLES; // all 19 cells
const HOLE_MAP = ACTIVE ? OPEN_HOLES.map((h) => { const a = worldToMap(h.rect[0], h.rect[1], [0, 0]), b = worldToMap(h.rect[2], h.rect[3], [0, 0]), c = worldToMap(h.rect[0], h.rect[3], [0, 0]), d = worldToMap(h.rect[2], h.rect[1], [0, 0]);
  return { ...h, px0: Math.min(a[0], b[0], c[0], d[0]), px1: Math.max(a[0], b[0], c[0], d[0]), pz0: Math.min(a[1], b[1], c[1], d[1]), pz1: Math.max(a[1], b[1], c[1], d[1]) }; }) : [];
const HX0 = Math.min(...HOLE_MAP.map((h) => h.px0)), HX1 = Math.max(...HOLE_MAP.map((h) => h.px1)), HZ0 = Math.min(...HOLE_MAP.map((h) => h.pz0)), HZ1 = Math.max(...HOLE_MAP.map((h) => h.pz1));
const _w = [0, 0];
/** Is the map point inside one of the hole cells (terrain absent)? */
export function holeAt(px, pz) {
  if (px < HX0 || px > HX1 || pz < HZ0 || pz > HZ1) return false;
  mapToWorld(px, pz, _w);
  for (const h of OPEN_HOLES) if (_w[0] >= h.rect[0] && _w[0] < h.rect[2] && _w[1] >= h.rect[1] && _w[1] < h.rect[3]) return true;
  return false;
}
export const HEIGHTFIELD = ACTIVE ? { at: (px, pz) => (holeAt(px, pz) ? hfAt(px, pz) - HOLE_DEPTH : hfAt(px, pz)) } : undefined;
// the crop in the map frame: px -561.7 to 1561.8, pz -155.5 to 1896.6
export const BIN_RANGE = ACTIVE ? [-200, 1930] : undefined;
export const TILE_RANGE = { X0: -768, Z0: -256, COLS: 10, ROWS: 9 }; // 256 m blocks over the crop (px -768 to 1792, pz -256 to 2048)
export const FIELD_RANGE = [-575, -156, 1575, 1897];
export const PROFILES = [];
export const MESH_SURFACES = B.MESH_SURFACES;
export const PATCH_SURFACES = [];
export const ROOFS = B.ROOFS, SOLIDS3D = ACTIVE ? [...B.SOLIDS3D, ...TR.solids] : B.SOLIDS3D, SOFTS = B.SOFTS;
export const RAIL_LEGS = [], RAIL_BODIES = [], OBSTACLES = [];
export const COPING = B.COPING;
export const kickerSpan = (k) => ({ z0: k.c[1] - k.L, lip: k.c[1], z1: k.c[1] + k.after });

export const GARDEN = { DZ: 0, DY: -200, px0: 1e6, px1: 1e6, pz0: 1e6, pz1: 1e6 };
// FLOW_r1: the default start is the top of the Cosy Park line (29 features in about 900 m), not the summit (245 m of open slope before the first feature).
// The game has no spawn objects; every start here is ours, at the top of one of the real map's chained lines (data/flow.real.js).
const FLOW_ORDER = ['cosy', 'bigpark', 'kings_low', 'village_park', 'hotels', 'chalets', 'kings_up', 'softpeak_park', 'midpeak_rocks', 'bigpark2', 'kings_up2'];
export const FLOW = [...FLOW_LINES].sort((a, b) => (FLOW_ORDER.indexOf(a.id) + 1 || 99) - (FLOW_ORDER.indexOf(b.id) + 1 || 99));
export { FLOW_ROUTES };
// the line arrows keep off every rideable record (its position, 3 m) and every rail (1.2 m): [[px, pz, r], ...] points and [[ax, az, bx, bz, r], ...] segments
export const FLOW_AVOID = ACTIVE ? {
  pts: SPEC_FEATURES.filter((f) => f.rideable).map((f) => [f.map[0], f.map[1], 3]),
  segs: B.RAILS.flatMap((r) => r.pts.slice(1).map((p, i) => [r.pts[i][0], r.pts[i][1], p[0], p[1], 1.2])),
} : { pts: [], segs: [] };
const S0 = FLOW[0];
const START = { px: S0.start[0], pz: S0.start[1], heading: S0.heading };
export const PARK = { PZ_MIN: -155.54, PZ_MAX: 1896.63, SPAWN: START, GARDEN_SPAWN: START, LENGTH: 2052, DROP: 373.2 };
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

// ---- zones: the record-based rule (A1b rule 2): the zone of the nearest zone anchor among the QSection polygons that contain the point; outside every polygon: OUT ----
const zoneOf = makeZoneAt(SPEC_ZONES);
const bbox = (poly) => ({ px: [Math.min(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[0]))], pz: [Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[1]))] });
export const ZONES = [...SPEC_ZONES.map((z) => ({ name: z.id, ...bbox(z.polygon_map), test: (px, pz) => zoneOf(px, pz) === z.id })), { name: 'OUT', px: [-1e9, 1e9], pz: [-1e9, 1e9], test: (px, pz) => zoneOf(px, pz) === 'OUT' }];
export const zoneNameOf = zoneOf;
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

// ---- free ride: no finish line (the arch is absent and pz 1e9 is never reached); a run ends at a lift's bottom station (atLift: the finish card, then the tow) ----
export const FINISH = { id: 'FIN', name: 'none', pz: 1e9, px0: 0, px1: 0, height: 0, zone: null, noArch: true, atLift: true };

// ---- lifts: the four chairlifts. The bottom station is a tow gate (event.tows: within 8 m of station B); the rider arrives at the lift's top spawn ----
const m2 = (x, z) => { const t = [0, 0]; worldToMap(x, z, t); return t; };
const spawnOf = (s) => { const p = m2(s.x, s.z); return { label: s.label, x: +p[0].toFixed(3), z: +p[1].toFixed(3), heading: +(((s.heading_deg - 180 + 540) % 360) - 180).toFixed(4) * DEG, y: s.y - HF.y0, slope: s.slope_deg }; };
// FLOW_r1: the line starts first (the default is the first: Cosy Park), then the four lift tops. The zone-centre starts (a QSection is a zone's region box, not a start;
// several sat mid-park or on 40-53 degree faces, and Midline / Midpeak hold no park) are gone.
const lineSpawn = (l) => ({ label: l.label, sub: `top of a ${l.ids.length}-feature line`, line: l.id, x: l.start[0], z: l.start[1], heading: l.heading, y: hfAt(l.start[0], l.start[1]) });
export const SPAWNS = ACTIVE ? [
  { ...lineSpawn(FLOW[0]), label: 'default', name: FLOW[0].label },
  ...FLOW.slice(1).map(lineSpawn),
  ...EVENT.lift_top_spawns.map(spawnOf),
] : [];
// the zone-centre points (QSection world position on the terrain): no longer starts, kept for the tests that stand on them
// the pause screen's trail map (src/ui/trailMap.js): zone outlines and names, every rideable record by class, the rails, the lifts (map coordinates)
const TRAIL_NAMES = { BIGPARK: 'Big Park', CHALETS: 'Chalets', COSY: 'Cosy Park', HOTELS: 'Hotels', KINGS_LOW: 'Kings Lower', KINGS_UP: 'Kings Upper', MIDLINE: 'Midline piste', MIDPEAK: 'Midpeak', MIDPEAK_ROCKS: 'Midpeak Rocks', PARKING: 'Parking', SOFTPEAK_PARK: 'Softpeak Park', SOFTPEAK_TOP: 'Softpeak Top', TOPPARK: 'Top Park', VILLAGE_PARK: 'Village Park' };
export const TRAIL = ACTIVE ? {
  range: FIELD_RANGE,
  zones: SPEC_ZONES.map((z) => ({ id: z.id, name: TRAIL_NAMES[z.id] || z.id, poly: z.polygon_map.map((q) => [q[0], q[1]]) })),
  features: SPEC_FEATURES.filter((f) => f.rideable && f.cls !== 'RL').map((f) => [f.cls, +f.map[0].toFixed(1), +f.map[1].toFixed(1)]),
  rails: B.RAILS.map((r) => r.pts.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)])),
  kickers: B.KICKERS.map((k) => [+k.c[0].toFixed(1), +k.c[1].toFixed(1), k.rot]),
} : null;
export const ZONE_CENTRES = ACTIVE ? EVENT.zone_spawns.map(spawnOf) : [];
export const LIFT_GATES = ACTIVE ? EVENT.tows.map((t, i) => {
  const p = m2(t.from_station_B[0], t.from_station_B[2]), top = EVENT.lift_top_spawns.find((s) => s.label === t.arrive_spawn);
  const to = spawnOf(top);
  return { id: `LG${i + 1}`, name: t.lift, at: [+p[0].toFixed(3), +p[1].toFixed(3)], r: t.trigger_radius_m, to: { x: to.x, z: to.z, heading: to.heading } };
}) : [];
export const LIFT_LINES = ACTIVE ? SPEC_LIFTS.map((l) => ({
  id: l.name, chairs: l.chair_count, speed: l.speed,
  bottom: m2(l.station_B_bottom.world[0], l.station_B_bottom.world[2]), top: m2(l.station_A_top.world[0], l.station_A_top.world[2]),
  path: l.path_points.filter((_, i) => i % 8 === 0 || i === l.path_points.length - 1).map((p) => { const q = m2(p[0], p[2]); return [q[0], p[1] - HF.y0, q[1]]; }),
})) : [];

// ---- lines (the autopilot's polylines, map coordinates). tools/realmap/lines.mjs writes data/lines.real.js ----
// FLOW_r1: main is the default start's line (Cosy Park); every flow line and lift route is a line too (the autopilot's, the respawn rule's, the guide's)
export const LINES = ACTIVE ? {
  ...Object.fromEntries(Object.entries(RUN_LINES).map(([k, v]) => [k, v.pts])),
  // each flow line runs on through its exit into a lift's bottom station (the run's end: FINISH.atLift)
  main: [FLOW[0].start, ...FLOW[0].pts, ...(FLOW[0].exit?.pts || [])],
  ...Object.fromEntries(FLOW.map((l) => [`flow_${l.id}`, [l.start, ...l.pts, ...(l.exit?.pts || [])]])),
  ...Object.fromEntries(Object.entries(FLOW_ROUTES).map(([k, v]) => { const l = FLOW.find((q) => q.id === v.line); return [`route_${k.replace(/[^0-9]/g, '')}`, [...v.pts, ...(l?.pts || []), ...(l?.exit?.pts || [])]]; })),
} : {};
if (ACTIVE && !LINES.main) LINES.main = [[START.px, START.pz], [START.px + Math.sin(START.heading) * 200, START.pz + Math.cos(START.heading) * 200]];
export const START_PAD = { id: 'S0', name: 'Start', px0: -6, px1: 6, pz0: -8, pz1: -4 };
export const CHECKPOINTS = [];
export const RESPAWNS = ACTIVE ? makeRespawns(
  LINES,
  [...B.KICKERS.map((k) => k.c), ...B.RAILS.map((r) => [(r.pts[0][0] + r.pts[r.pts.length - 1][0]) / 2, (r.pts[0][1] + r.pts[r.pts.length - 1][1]) / 2])],
  B.KICKERS,
  SPAWNS.map((s) => [s.x, s.z, s.heading]),
) : [];
export const GARDEN_RESPAWNS = RESPAWNS;
export { mapToWorld, worldToMap };
