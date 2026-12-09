// The park layout of the chosen map (src/park/map.js): junkyard.js (map 1, the default), glacier/index.js, indy540/index.js or frozenwood/index.js.
// Only the chosen map's module is loaded and its lists exported. A change of map reloads the page.
// Only the chosen map's module is loaded (dynamic import: each real map's data is its own chunk, so a player on another map never downloads it).
import { MAP_FAMILY as CHOSEN } from '../map.js'; // (PEAK PARK and MAPLE & PETROV run Three Lines' layout: map.js FAMILY)

const LOAD = { junkyard: () => import('./junkyard.js'), glacier: () => import('./glacier/index.js'), indy540: () => import('./indy540/index.js'), frozenwood: () => import('./frozenwood/index.js'), threelines: () => import('./threelines/index.js') };
const M = await (LOAD[CHOSEN] || LOAD.junkyard)();
export const BONKS = M.BONKS;
export const BOXES = M.BOXES;
export const CHECKPOINTS = M.CHECKPOINTS;
export const CRAGS = M.CRAGS;
export const FEATURE_BANDS = M.FEATURE_BANDS;
export const FEATURE_CARDS = M.FEATURE_CARDS;
export const FEATURE_ROCKS = M.FEATURE_ROCKS;
export const FINISH = M.FINISH;
export const FOREST = M.FOREST;
export const LINESIDE_TREES = M.LINESIDE_TREES || []; // glacier only (glade.js plantLineside): solid, drawn with the fir and birch instancing
export const GAPS = M.GAPS;
export const GARDEN = M.GARDEN;
export const GARDEN_DECK = M.GARDEN_DECK;
export const GARDEN_LAP_GATE = M.GARDEN_LAP_GATE;
export const GARDEN_RESPAWNS = M.GARDEN_RESPAWNS;
export const GRAFFITI = M.GRAFFITI;
export const GROUND = M.GROUND;
export const HOOP = M.HOOP;
export const KICKERS = M.KICKERS;
export const LANES = M.LANES;
export const LANE_WEIGHTS = M.LANE_WEIGHTS;
export const LIFT_GATES = M.LIFT_GATES;
export const LIMIT_KEYS = M.LIMIT_KEYS;
export const LINES = M.LINES;
export const LINE_TAGS = M.LINE_TAGS;
export const MAIN_KNOTS = M.MAIN_KNOTS;
export const MOUNDS = M.MOUNDS;
export const PAD_RIM = M.PAD_RIM;
export const PAINT_LINES = M.PAINT_LINES;
export const PAINT_PATHS = M.PAINT_PATHS;
export const PARK = M.PARK;
export const PIPE = M.PIPE;
export const QUARTERS = M.QUARTERS;
export const RAILS = M.RAILS;
export const RAMPS = M.RAMPS;
export const REAR = M.REAR;
export const RESPAWNS = M.RESPAWNS;
export const RIDGE_KNOTS = M.RIDGE_KNOTS;
export const ROCKS = M.ROCKS;
export const ROCK_BANDS = M.ROCK_BANDS;
export const SCENERY = M.SCENERY;
export const SCENERY_BOXES = M.SCENERY_BOXES;
export const SCENERY_CABLES = M.SCENERY_CABLES;
export const SHOULDER = M.SHOULDER;
export const SLOPE_KNOTS = M.SLOPE_KNOTS;
export const SPINES = M.SPINES;
export const STAIRS = M.STAIRS;
export const STAIR_PROPS = M.STAIR_PROPS;
export const START_PAD = M.START_PAD;
export const SURFACES = M.SURFACES;
export const SURFACE_MAP = M.SURFACE_MAP || null; // Three Lines: Shredders' own groomed / deep / rock map (threelines/surfaceMap.js)
export const TAG_SPOTS = M.TAG_SPOTS;
export const TALL_TREES = M.TALL_TREES;
export const TERRAFORM = M.TERRAFORM;
export const TOWS = M.TOWS;
export const TOW_RELEASE_AIM = M.TOW_RELEASE_AIM;
export const TREES = M.TREES;
export const TROUGH_KNOTS = M.TROUGH_KNOTS;
export const ZONES = M.ZONES;
export const kickerSpan = M.kickerSpan;
export const mulberry32 = M.mulberry32;
export const MAP_ID = M.MAP_ID;
export const SPOT_IDS = M.SPOT_IDS;
export const OBJECTS = M.OBJECTS;
export const ZONE_IDENTITY = M.ZONE_IDENTITY;
export const LANE_WINDOW = M.LANE_WINDOW;
// the Glacier's terrain and shapes (undefined / empty on map 1)
export const HEIGHTFIELD = M.HEIGHTFIELD;
export const PROFILES = M.PROFILES;
export const PATCH_SURFACES = M.PATCH_SURFACES; // E2 height patches (undefined on map 1)
export const STAMP_SURFACES = M.STAMP_SURFACES || []; // S7 dense: the invented backcountry shapes, as height patches too (empty on map 1 and with JJ_GLACIER_BC_STAMPS=0)
export const STAMP_RECORDS = M.STAMP_RECORDS || [], STAMP_MANIFEST = M.STAMP_MANIFEST || [];
export const MESH_SURFACES = M.MESH_SURFACES; // E1 mesh surfaces (undefined on map 1)
export const OBSTACLES = M.OBSTACLES || [];
export const ROOFS = M.ROOFS || []; // E6: rideable tops that can be passed beneath (540 INDY)
export const SOLIDS3D = M.SOLIDS3D || []; // E4: oriented boxes, hulls and spheres (540 INDY)
export const SOFTS = M.SOFTS || []; // soft objects: nets and flags (540 INDY)
export const SCENERY_MESHES = M.SCENERY_MESHES || [];
export const RAIL_LEGS = M.RAIL_LEGS || [], RAIL_BODIES = M.RAIL_BODIES || [];
export const COPING = M.COPING || [];
export const BIN_RANGE = M.BIN_RANGE;
// per-map extents of the tile grid and the feature-distance field (a real map names them; map 1 keeps its own)
export const TILE_RANGE = M.TILE_RANGE || { X0: -512, Z0: -512, COLS: 4, ROWS: 16 };
export const FIELD_RANGE = M.FIELD_RANGE || null;
export const SPLIT_SIGNS = M.SPLIT_SIGNS;
// per-map engine parameters (undefined on map 1: every use is a null check, so map 1 behaves as before)
export const PARAMS = M.PARAMS;
// the Glacier's own lists (empty on map 1)
export const POLES = M.POLES || [];
export const GATES = M.GATES || [];
export const FENCES = M.FENCES || [];
export const LIFT = M.LIFT || null;
export const PROPS = M.PROPS || [];
export const MARKERS = M.MARKERS || [];
export const STAMP_LINES = M.STAMP_LINES || [];
export const MANIFEST = M.MANIFEST || [];
export const FLAGS = M.FLAGS || [];
export const DECALS = M.DECALS || [];
// Frozen Wood's own lists (empty elsewhere): the spawn list (default, lift tops, zone points), the chairlift lines, the tree capsules in the map frame (7 numbers per tree)
export const SPAWNS = M.SPAWNS || [];
export const LIFT_LINES = M.LIFT_LINES || [];
export const TREE_ROWS = M.TREE_ROWS || new Float64Array(0);
export const FLOW = M.FLOW || []; // Frozen Wood: the chained lines of the real map (data/flow.real.js), the guide reads them
export const FLOW_ROUTES = M.FLOW_ROUTES || {};
export const TRAIL = M.TRAIL || null; // Frozen Wood's pause-screen trail map data
export const FLOW_AVOID = M.FLOW_AVOID || { pts: [], segs: [] };
export const zoneNameOf = M.zoneNameOf || null;
