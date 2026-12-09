// THREE LINES: the trail adapter. Fills the map-neutral trail module's input (src/park/trail) from this map's own exports: the guide paths, the kickers and rails, the
// roofs, the audit's reach rates and the ridden census. Built on first use (the render, the tools and the tests ask for it), never at load, and nothing in it feeds the ride.
import { LINES, KICKERS, RAILS, ROOFS, LIFT_GATES, MESH_SURFACES } from './index.js';
import { BOUNDS } from './data/features.real.js';
import { LINE_STYLE } from './guide.js';
import { snowAt, baseAt } from '../../terrain.js';
import { meshAddAt } from '../../meshSurface.js';
import { makeTrail } from '../../trail/index.js';
import REACH from './data/trail_reach.js';
import CENSUS from './data/trail_census.js';
import BAKED from './data/trail_baked.js';
import { reviveRuntime } from '../../trail/bake.js';

const DEG = Math.PI / 180, NAMES = ['peak', 'maple', 'petrov'];
// every other ridden surface (landings, hips, pads, spines, quarter take-offs, the park molding): no pole stands on one or within 1.5 m of where it rises
// out of the snow. Kickers have their own keep-out (the trail's keepOut list).
const kickIds = new Set(KICKERS.map((k) => k.id));
const RIDDEN = MESH_SURFACES.filter((o) => !kickIds.has(String(o.id).split('.')[0]));
const RING = [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [1.06, 1.06], [-1.06, 1.06], [1.06, -1.06], [-1.06, -1.06]];
function standsOn(x, z) {
  for (const o of RIDDEN) {
    if (x < o.x0 - 2 || x > o.x1 + 2 || z < o.z0 - 2 || z > o.z1 + 2) continue;
    for (const [dx, dz] of RING) if (meshAddAt(o, x + dx, z + dz, baseAt(x + dx, z + dz)) > 0.15) return true;
  }
  return false;
}
const lowRail = (q) => q.pts[0][2] - snowAt(q.pts[0][0], q.pts[0][1]) < 2.5;

/** The trail module's input for this map. */
export function trailInput() {
  const features = [], keepOut = [];
  for (const k of KICKERS) {
    const r = k.rot * DEG, u = [Math.sin(r), Math.cos(r)], line = k.line;
    if (!NAMES.includes(line)) continue;
    const foot = [k.c[0] - u[0] * k.L, k.c[1] - u[1] * k.L];
    const land = CENSUS.landings?.[k.id] || [k.c[0] + u[0] * Math.max(12, k.after + 6), k.c[1] + u[1] * Math.max(12, k.after + 6)];
    features.push({ id: k.id, line, kind: 'kicker', role: k.role === 'line' ? 'line' : 'option', entry: foot, lip: k.c, exit: land, land, heading: r, width: k.W || 6, reach: k.role === 'line' ? 1 : (REACH[k.id] ?? 0) });
    keepOut.push({ id: k.id, a: [k.c[0] - u[0] * (k.L + 14), k.c[1] - u[1] * (k.L + 14)], b: [k.c[0] + u[0] * ((k.after || 0) + 4), k.c[1] + u[1] * ((k.after || 0) + 4)], r: Math.max(4, (k.W || 6) / 2 + 2) });
  }
  for (const q of RAILS) {
    const line = q.line; if (!NAMES.includes(line)) continue;
    const base = String(q.id).split('.')[0], first = String(q.id) === base;
    for (let i = 1; i < q.pts.length; i++) keepOut.push({ id: base, a: [q.pts[i - 1][0], q.pts[i - 1][1]], b: [q.pts[i][0], q.pts[i][1]], r: 3 });
    const isLine = !q.alt;
    if (!first || q.scenery || (!isLine && !lowRail(q))) continue;
    const a = q.pts[0], b = q.pts[q.pts.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    features.push({ id: base, line, kind: 'rail', role: isLine ? 'line' : 'option', entry: [a[0], a[1]], lip: null, exit: [b[0], b[1]], land: null, heading: Math.atan2((b[0] - a[0]) / l, (b[1] - a[1]) / l), width: 1.2, reach: isLine ? 1 : (REACH[base] ?? 0) });
  }
  const solids = [];
  for (const f of ROOFS) {
    if (!f.tri || !f.tri.length) continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i + 2 < f.tri.length; i += 3) { const x = f.tri[i], z = f.tri[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    solids.push({ id: String(f.id), bbox: [x0, z0, x1, z1], tri: f.tri });
    keepOut.push({ id: String(f.id), bbox: [x0, z0, x1, z1], r: 3 });
  }
  for (const g of LIFT_GATES) keepOut.push({ id: g.id, a: g.at, b: g.at, r: (g.r || 10) + 6 });
  return {
    map: 'threelines',
    lines: Object.fromEntries(NAMES.map((k) => [k, { pts: LINES[k], hex: LINE_STYLE[k].hex, name: LINE_STYLE[k].name }])),
    features, keepOut, solids, hAt: snowAt, bounds: BOUNDS, census: CENSUS, standsOn,
  };
}

let memo = null;
/** The Three Lines trail (the module's output), built once. */
export function getTrail(over) { return (memo ||= makeTrail(trailInput(), over)); }

let rt = null;
/** The trail as the game reads it (render and pointer): the baked file (tools/trail/bake.mjs), no building at load. getTrail() builds the full trail fresh: tools and tests. */
export function getTrailRuntime() { return (rt ||= reviveRuntime(BAKED, { hAt: snowAt })); }
