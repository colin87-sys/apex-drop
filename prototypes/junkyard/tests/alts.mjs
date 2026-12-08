// The alternatives, shared by tests/dense.test.mjs, tests/flow.test.mjs and tools/alt-report.mjs: what is usable,
// how each alternative is approached from its line, and one ride of it from the line (dense.test's method). A ride
// also records the exit (where the feature's hit ends: the landing, the rail's end) for the flow checks.
import { createRider, MODE } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { RAIL_Q_BY_ID, railAt } from '../src/sim/railQuery.js';
import * as L from '../src/park/layout.js';
import { kickerSpan } from '../src/park/layout.js';
import { solidAt } from '../src/park/solids.js';
import { snowAt, shapeInfo } from '../src/park/terrain.js';
import { WALL_GEOM } from '../src/sim/rider.js';
import { FOOTPRINTS, distanceTo, toWorldFrame, rotFrame, quarterExtent } from '../src/park/footprints.js';

export const DT = 1 / 120;
const DEG = Math.PI / 180;

/** Every usable feature: [id, px, pz, kind, alt]. A funbox's bar and its box are one feature (the box). */
export function usable() {
  const out = [];
  for (const k of L.KICKERS) out.push([k.id, k.c[0], k.c[1], 'kicker', !!k.alt]);
  for (const r of L.RAILS) if (!(r.group && L.BOXES.some((b) => b.id === r.group && b.kind === 'funbox'))) out.push([r.id, r.pts[0][0], r.pts[0][1], r.shape === 'wall' ? 'wall' : 'rail', !!r.alt]);
  for (const q of L.QUARTERS) out.push([q.id, q.c ? q.c[0] : q.lipPx, q.c ? q.c[1] : (q.pz0 + q.pz1) / 2, 'quarter', !!q.alt]);
  for (const s of L.SPINES) out.push([s.id, s.px, s.pzPeak, 'spine', !!s.alt]);
  for (const b of L.BOXES) if (b.roofRide || b.kind === 'box' || b.kind === 'funbox') out.push([b.id, b.c[0], b.c[1], 'box', !!b.alt]);
  for (const b of L.BONKS) out.push([b.id, b.at[0], b.at[1], 'bonk', !!b.alt]);
  return out;
}


/** Every alternative: the field features (alt: true). */
export const ALTS = [
  ...L.KICKERS.filter((f) => f.alt), ...L.RAILS.filter((f) => f.alt), ...L.QUARTERS.filter((f) => f.alt),
  ...L.SPINES.filter((f) => f.alt), ...L.BOXES.filter((f) => f.alt), ...L.BONKS.filter((f) => f.alt), ...L.MOUNDS.filter((f) => f.alt),
];

export function trace(line) {
  const r = createRider();
  const ap = createAutopilot({ line });
  const out = [];
  for (let t = 0; t < 240 && r.z < 2280; t += DT) {
    r.step(DT, ap.input(r));
    if (r.mode === MODE.RIDE && Math.floor(t * 10) !== Math.floor((t - DT) * 10)) out.push({ x: r.x, z: r.z, speed: r.speed, heading: r.heading, line });
  }
  return out;
}
let SAMPLES = null;
const samples = () => (SAMPLES ||= ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'spurRight'].flatMap(trace));
// round 2 N4: a feature on the Glade or the Gut is left for from its own line; their samples are a set of their own
// so the other alternatives' starts do not move
let ROUTE_SAMPLES = null;
const ROUTE_LINES = ['glade', 'gut', 'sidings', 'frameGap', 'yardCross'];
const routeSamplesFor = (f) => {
  const ref = f.c || (f.pts && f.pts[0]) || f.at || (f.lipPx !== undefined ? [f.lipPx, (f.pz0 + f.pz1) / 2] : null);
  const on = ref && ROUTE_LINES.filter((n) => L.LINES[n].some((p) => Math.hypot(p[0] - ref[0], p[1] - ref[1]) < 3));
  if (!on || !on.length) return null;
  ROUTE_SAMPLES ||= ROUTE_LINES.flatMap(trace);
  return ROUTE_SAMPLES.filter((s) => on.includes(s.line));
};

/** How an alternative is approached: [entry px, pz], the direction (heading) it is ridden, the points after it. */
export function approach(f) {
  const dirPt = (h, d, [x, z]) => [x + Math.sin(h) * d, z + Math.cos(h) * d];
  if (f.c && f.L) { // a kicker, turned by rot
    const s = kickerSpan(f), h = (f.rot || 0) * DEG;
    const fr = rotFrame(f);
    const entry = toWorldFrame(fr, f.c[0], s.z0), lip = toWorldFrame(fr, f.c[0], s.lip);
    return { entry, h, pts: [dirPt(h, -22, entry), dirPt(h, -8, entry), entry, lip, dirPt(h, 30, lip)], hit: (e) => e.type === 'takeoff' && e.from === f.id };
  }
  if (f.pts) { // a rail or a wall ride: the autopilot lines up on it and follows it to its end
    const a = f.pts[0], b = f.pts[f.pts.length - 1], h = Math.atan2(f.pts[1][0] - a[0], f.pts[1][1] - a[1]);
    const hb = Math.atan2(b[0] - f.pts[f.pts.length - 2][0], b[1] - f.pts[f.pts.length - 2][1]);
    return { entry: [a[0], a[1]], h, pts: [dirPt(h, -12, a), [a[0], a[1]], [b[0], b[1]], dirPt(hb, 25, b)], hit: (e) => e.type === 'grind' && e.rail === f.id };
  }
  if (f.lipPx !== undefined) { // a quarter: ride into its face at 40 degrees
    const side = f.side || 1, mid = (f.pz0 + f.pz1) / 2, foot = quarterExtent(f).x0;
    const entry = [foot - side * 10, mid - 12];
    // a contour wall (FABLE-REVIEW 2a, every mountain one) is also used by a carve or a lip slash on it, and the
    // rider rides it and back out onto the snow (aiming past its lip would steer the air out over the deck)
    const hit = (e) => (e.type === 'takeoff' && e.from === f.id) || (e.type === 'wall' && e.kind && e.id === f.id);
    if (WALL_GEOM[f.id]) return { entry, h: side * 40 * DEG, pts: [[entry[0] - side * 4, entry[1] - 8], entry, [f.lipPx + side * 2, mid + 2], [foot - side * 6, mid + 40]], end: true, hit };
    return { entry, h: side * 40 * DEG, pts: [[entry[0] - side * 4, entry[1] - 8], entry, [f.lipPx + side * 3, mid + 2]], end: true, hit };
  }
  if (f.pzPeak !== undefined) { // a spine: ridden over its crest
    return { entry: [f.px, f.pz0], h: 0, pts: [[f.px, f.pz0 - 14], [f.px, f.pz0], [f.px, f.pz1 + 25]], hit: (e) => e.type === 'takeoff' && e.from === f.id, on: (r) => r.z > f.pzPeak - 1 && Math.abs(r.x - f.px) < f.W / 2 && shapeInfo(r.x, r.z).id === f.id };
  }
  if (f.kind === 'funbox' || f.roofRide) { // up its ramp and across its top
    const z0 = f.c[1] - f.sz / 2;
    return { entry: [f.c[0], z0 - 3], h: 0, pts: [[f.c[0], z0 - 16], [f.c[0], z0 - 3], [f.c[0], f.c[1] + f.sz / 2 + 25]], hit: (e) => (e.type === 'land' && e.surface === f.id) || (e.type === 'grind' && e.rail === `${f.id}b`), on: (r) => { const s = solidAt(r.x, r.z); return s && s.id === f.id && r.y > snowAt(r.x, r.z) + 0.3; } };
  }
  if (f.at) { // a bonk target: off the kicker it stands past (`via`), with a pop at the lip
    const k = L.KICKERS.find((q) => q.id === f.via);
    if (!k) return { entry: f.at, pts: [], hit: () => false, none: `${f.id}: no kicker ${f.via}` };
    return { ...approach(k), bonk: k, hit: (e) => e.type === 'bonk' && e.id === f.id };
  }
  return null;
}

const LINE_KICKS = L.KICKERS.filter((k) => !k.alt);
/** Ride one alternative from its line. Returns null when it was used and ridden away, else why not. A player
 *  chooses where to leave the line: the four line points that suit best (before the feature by about 2.2 times the
 *  distance across, never on the run-in of the line's own kicker) are tried in turn. */
export function rideAlt(f, opts = {}) {
  const a = approach(f);
  if (!a) return null; // a landing mound: ridden as part of its kicker
  const cands = [];
  for (const s of routeSamplesFor(f) || samples()) {
    const ahead = a.entry[1] - s.z, across = Math.abs(a.entry[0] - s.x);
    const want = Math.max(30, 2.2 * across + 15);
    if (ahead < 18 || ahead > want + 80 || Math.abs(s.heading) > 1.2) continue;
    // never on the run-in of a line's own kicker (the rider would be launched before it could steer away)
    if (LINE_KICKS.some((k) => k.c[1] - s.z > -2 && k.c[1] - s.z < 30 && Math.abs(k.c[0] - s.x) < k.W / 2 + 2)) continue;
    cands.push({ s, cost: Math.abs(ahead - want) + across * 0.5 });
  }
  cands.sort((p, q) => p.cost - q.cost);
  // spread the tries: no two starts within 15 m of each other
  const tries = [];
  for (const c of cands) if (tries.length < 4 && tries.every((t) => Math.hypot(t.x - c.s.x, t.z - c.s.z) > 15)) tries.push(c.s);
  if (!tries.length) return `${f.id}: no line sample before it`;
  let why = null;
  if (opts.all) return tries.map((start) => rideFrom(f, a, start, true));
  for (const start of tries) {
    const o = rideFrom(f, a, start);
    if (opts.trace) return o;
    if (!o.why) return null;
    why ||= o.why;
  }
  return why;
}

export function rideFrom(f, a, best, follow = false) {
  const r = createRider({ spawn: { x: best.x, z: best.z, heading: best.heading } });
  r.speed = best.speed;
  const pts = [[best.x, best.z], ...a.pts];
  const ap = createAutopilot({ line: pts, runOn: !a.end });
  let seen = 0, hitT = -1, landed = false, t = 0, why = null, exit = null;
  const path = []; // with `follow`: where the rider rides on after the exit, [x, z, t], for 8 s
  for (; t < (follow ? 35 : 25); t += DT) {
    r.step(DT, ap.input(r));
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (hitT < 0 && a.hit(e)) hitT = t;
      if (hitT >= 0 && e.type === 'takeoff') landed = false;
      if (e.type === 'respawn') why = `respawned (${e.reason}) at (${r.x.toFixed(1)}, ${r.z.toFixed(1)})`;
      if (hitT >= 0 && (e.type === 'land' || e.type === 'grind-end' || (e.type === 'wall' && e.kind))) landed = true;
    }
    if (hitT < 0 && a.on && a.on(r)) { hitT = t; landed = true; }
    // the exit: the first step riding the snow after the hit (off the box or the spine's crest for those)
    // (off a contour wall: where the rider leaves the wall)
    if (hitT >= 0 && !exit && landed && r.mode === MODE.RIDE && !r.wallRide && !(a.on && a.on(r))) exit = { x: r.x, z: r.z, speed: r.speed, heading: r.heading, t };
    if (why) break;
    if (exit && follow) {
      if (Math.floor(t * 20) !== Math.floor((t - DT) * 20)) path.push([r.x, r.z, t - exit.t]);
      if (t - exit.t > 8 || r.run.finished || r.z < exit.z - 50) break;
      continue;
    }
    if (hitT >= 0 && r.mode === MODE.RIDE && t - hitT > 3) break;
  }
  const out = { r, hitT, landed, t, start: best, exit, path };
  if (why) out.why = `${f.id}: ${why}`;
  else if (hitT < 0) out.why = `${f.id}: not used (from line ${best.line} at (${best.x.toFixed(0)}, ${best.z.toFixed(0)}), ${best.speed.toFixed(1)} m/s; rider at (${r.x.toFixed(1)}, ${r.z.toFixed(1)}))`;
  else if (r.mode !== MODE.RIDE && !(follow && exit)) out.why = `${f.id}: still ${r.mode} after ${t.toFixed(1)} s`;
  return out;
}

const GROUP = Object.fromEntries(FOOTPRINTS.map((q) => [q.id, q.group]));
const refPt = (f) => f.c || (f.pts && f.pts[0]) || f.at || (f.lipPx !== undefined ? [f.lipPx, (f.pz0 + f.pz1) / 2] : [f.px, f.pzPeak ?? f.peakPz]);
/** Alternatives a named line rides (a line point within 2.5 m of it, or of its bar for a funbox): their flow is the
 *  line's, measured by tests/flow.test.mjs. */
export const ON_LINE = new Set();
for (const f of ALTS) {
  const pts = [refPt(f), ...L.RAILS.filter((r) => r.group === f.id).map((r) => r.pts[0])];
  if (Object.values(L.LINES).some((P) => P.some((p) => pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 2.5)))) ON_LINE.add(f.id);
}
for (const r of L.RAILS) if (r.alt && ON_LINE.has(r.id) && r.group) ON_LINE.add(r.group);
/** The best next from an exit: the time at exit speed to the nearest feature entry ahead inside a 19 degree cone
 *  (FABLE-REVIEW 1.2), not counting the feature itself or its group. [seconds, id]. */
export function bestNext(f, exit, path = null) {
  const U = usable();
  const own = GROUP[f.id] || f.id;
  let best = [Infinity, null];
  // a quarter or a bank is a wall along its lip: any point of it counts (every 2 m)
  const pts = [];
  for (const [id, x, z, kind] of U) {
    const q = kind === 'quarter' && L.QUARTERS.find((w) => w.id === id);
    if (q && q.lipPx !== undefined) for (let pz = q.pz0; pz <= q.pz1; pz += 2) pts.push([id, q.lipPx, pz]);
    else pts.push([id, x, z]);
  }
  // the finish line ends the run across the whole out-run
  if (exit.z < L.FINISH.pz) {
    const reach = path && path.find((p) => p[1] >= L.FINISH.pz);
    best = [reach ? reach[2] : (L.FINISH.pz - exit.z) / Math.max(exit.speed, 8), 'ARCH'];
  }
  for (const [id, x, z] of pts) {
    if (id === f.id || (GROUP[id] || id) === own) continue;
    const dx = x - exit.x, dz = z - exit.z, d = Math.hypot(dx, dz);
    if (d < 4) continue;
    const ang = Math.abs(Math.atan2(dx, dz) - exit.heading);
    if (ang > 19 * DEG) continue;
    // the time to it: along the ride on after the exit when there is one (it speeds up on a face, slows on a bench)
    const reach = path && path.find((p) => p[1] >= z - 2);
    const s = reach ? reach[2] : d / Math.max(exit.speed, 8);
    if (s < best[0]) best = [s, id];
  }
  return best;
}
