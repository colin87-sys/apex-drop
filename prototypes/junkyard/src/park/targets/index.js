// The target layer's data for the chosen map (fun-research/TARGET_LAYER_PLAN.md v2, section 2.1): token arcs,
// named gaps, hidden targets, diamond runs and thread-through lines. A map with no module gets empty lists, so the
// Yard's diamond frames are never built on Glacier (the bug of plan 2.0, tests/targets.test.mjs test 14).
// Pure data: imports only the map id and the per-map modules (which import nothing).
import { MAP_ID } from '../map.js';
import * as YARD from './junkyard.js';
import * as GLACIER from './glacier.js';
import * as PEAK from './peakpark.js';

const BY_MAP = { junkyard: YARD, glacier: GLACIER, peakpark: PEAK };
const M = BY_MAP[MAP_ID] || {};

/** Token arcs (verb 'scrap', the Yard's shape) of a map other than the Yard; the Yard's live in layout/objects.js. */
export const ARCS = M.ARCS || [];
/** Named gaps of the `reach` form (layout/glacier/index.js takes Glacier's as its GAPS). */
export const TARGET_GAPS = M.TARGET_GAPS || [];
/** Hidden targets: { id, name, kind, at: [px, pz] }. */
export const HIDDEN = M.HIDDEN || [];
/** Diamond runs (src/park/diamonds.js re-exports these). */
export const DIAMOND_RUNS = M.DIAMOND_RUNS || [];
/** Thread-through lines: { id, label, steps: [{ gate: [[ax, az], [bx, bz]] } | { run: id }] }. */
export const THREAD_LINES = M.THREAD_LINES || [];
/** World objects of a map other than the Yard (the Yard's live in layout/objects.js): Peak Park's limbo banners (verb `under`, `bar`). */
export const TARGET_OBJECTS = M.OBJECTS || [];
/** Thin strings a touch of which is a WIRE TAP (src/park/colliders.js): { id, name, pts: [[px, y, pz, r], ...] }, y the park's own y. */
export const WIRES = M.WIRES || [];
/** Every map's modules, for the tests and the fit tool (which check data of a map that is not loaded). */
export const ALL_MAPS = BY_MAP;
