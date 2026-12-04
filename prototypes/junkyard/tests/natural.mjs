// Natural routes (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 1.2, stage N0): what a rider meets on each route down
// the Backcountry, from the split to the Crossroads (pz 156 to 480). Used by tests/natural.test.mjs and
// tools/natural-report.mjs. Pure: no three.js.
//
// A route is a line of LINES (by name) or, where no line exists yet, a hand-made list of points the autopilot
// follows (plan 1.2: the Glade and the Rock Band). Stage N4 makes the Glade and the Gut lines of their own and
// swaps them in here.
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import * as L from '../src/park/layout.js';
import { shapeInfo } from '../src/park/terrain.js';
import { OBJECTS } from '../src/park/objects.js';

const DT = 1 / 120;
/** The stretch measured: the Backcountry, from the split's zone card to the Crossroads. */
export const ZONE_Z = [156, 480];

// the shared top (the main line to the split) and tail (into the Crossroads) of the hand-made routes
const TOP = [[0, -22], [0, 4], [7, 59], [26, 80], [40, 93], [40, 106], [62, 118], [92, 146]];
const END = [[115, 492], [115, 512]];

/** The routes the natural ratchet rides: name -> a LINES name or points. */
export const NATURAL_ROUTES = {
  courts: 'courts', // The Pass: the signposted route
  spurRight: 'spurRight', // The Spine
  glade: [...TOP, [96, 180], [96, 204], [91, 232], [86, 244], [91, 253], [96, 262], [90, 276], [90, 284], [86, 297], [92, 320], [92, 334], [100.5, 365], [100.5, 392], [112, 440], ...END],
  rockLeft: [...TOP, [125, 175], [136, 190], [136, 206], [136, 246], [134, 290], [134, 304], [138, 336], [136, 362], [139, 396], [125, 450], ...END],
  rockRight: [...TOP, [130, 172], [150, 186], [150, 202], [145, 230], [145, 245], [145, 256], [150, 280], [150, 298], [140, 330], [130, 342], [130, 364], [150, 372], [150, 380], [150, 394], [130, 450], ...END],
};

/** A gate is steered when the ridden path at the gate bends this far (m) off the chord of the path STEER_SPAN m
 *  either side of it: the rider had to turn for it, it does not straddle a straight line (plan 1.3). */
export const STEER_OFF = 1.5;
export const STEER_SPAN = 20;

const TREES = [...L.FOREST, ...L.TREES, ...L.TALL_TREES];
const ROCKS = [...L.ROCKS, ...L.FEATURE_ROCKS];
const GATES = Object.fromEntries(OBJECTS.filter((o) => o.verb === 'gate').map((o) => [o.id, o]));

/** Ride one route (seed 0, no wobble) and keep what happens inside ZONE_Z. */
export function rideRoute(route, [z0, z1] = ZONE_Z) {
  const line = NATURAL_ROUTES[route] ?? route;
  const r = createRider(), ap = createAutopilot({ line, runOn: typeof line !== 'string' });
  let t = 0, tIn = null, from = null;
  const path = [], ev = [];
  const acc = { air: 0, grind: 0, ride: 0, shaped: 0, dist: 0, vSum: 0, n: 0 };
  let px = null, pz = null;
  while (t < 200 && r.z < z1) {
    r.step(DT, ap.input(r));
    t += DT;
    const inZone = r.z >= z0;
    if (inZone) {
      if (tIn === null) tIn = t;
      if (r.mode === 'AIR') acc.air += DT;
      else if (r.mode === 'GRIND') acc.grind += DT;
      else { acc.ride += DT; const si = shapeInfo(r.x, r.z); if (si && si.kind) acc.shaped += DT; }
      if (px !== null) acc.dist += Math.hypot(r.x - px, r.z - pz);
      px = r.x; pz = r.z; acc.vSum += r.speed; acc.n++;
      path.push({ x: r.x, z: r.z, m: r.mode });
    }
    for (const e of r.events) {
      if (e.type === 'takeoff') from = e.from || null;
      if (!inZone) continue;
      if (e.type === 'takeoff') ev.push({ k: 'to', t, id: from, kind: e.kind, x: r.x, z: r.z });
      else if (e.type === 'land') ev.push({ k: 'ld', t, z: r.z, air: e.airTime, surface: e.surface, rail: !!e.rail, wall: e.wall || null });
      else if (e.type === 'grind') ev.push({ k: 'gr', t, id: e.rail, z: r.z });
      else if (e.type === 'wall') ev.push({ k: 'wall', t, id: e.solid || e.id || null, snow: !!e.snow, z: r.z });
      else if (e.type === 'gate') ev.push({ k: 'gate', t, id: e.id, x: r.x, z: r.z });
      else if (e.type === 'respawn') ev.push({ k: 'respawn', t, z: r.z });
      else if (e.type === 'crash' || e.type === 'bail') ev.push({ k: 'crash', t, z: r.z });
    }
    r.events.length = 0;
  }
  return { route, time: tIn === null ? 0 : t - tIn, path, ev, ...acc };
}

/** Where the ridden path crosses pz (interpolated x), or null. */
function xAt(path, z) {
  for (let i = 1; i < path.length; i++) if (path[i - 1].z <= z && path[i].z >= z) {
    const a = path[i - 1], b = path[i], f = (z - a.z) / (b.z - a.z || 1);
    return a.x + (b.x - a.x) * f;
  }
  return null;
}

/** How far the ridden path at gate g bends off its chord STEER_SPAN m either side (m), or null near the ends. */
export function gateBend(path, g) {
  const z = g.at[1], x = xAt(path, z), xa = xAt(path, z - STEER_SPAN), xb = xAt(path, z + STEER_SPAN);
  if (x === null || xa === null || xb === null) return null;
  return Math.abs(x - (xa + xb) / 2);
}

const near = (path, list, d) => list.filter((q) => path.some((p) => Math.hypot(q.px - p.x, q.pz - p.z) < d)).length;

/**
 * The plan's table 1.2 for one ride: length, time, mean speed; take-offs (hop-ons left out) and per 100 m; slides and
 * their time; wall and bank rides; gates passed and how many of them are steered; air share; trees and rocks near
 * the path; respawns and crashes.
 */
export function routeStats(ride) {
  const tos = ride.ev.filter((e) => e.k === 'to' && e.kind !== 'hop');
  const gates = ride.ev.filter((e) => e.k === 'gate');
  const bends = gates.map((e) => ({ id: e.id, bend: GATES[e.id] ? gateBend(ride.path, GATES[e.id]) : null }));
  // thin the path to a point every metre or so for the proximity counts
  const pts = ride.path.filter((_, i) => i % 6 === 0);
  return {
    route: ride.route,
    length: ride.dist,
    time: ride.time,
    kmh: ride.n ? (ride.vSum / ride.n) * 3.6 : 0,
    takeoffs: tos.length,
    named: tos.filter((e) => e.id).length,
    per100: ride.dist ? (tos.length * 100) / ride.dist : 0,
    slides: ride.ev.filter((e) => e.k === 'gr').length,
    slideTime: ride.grind,
    walls: ride.ev.filter((e) => e.k === 'wall' && !e.snow).length + ride.ev.filter((e) => e.k === 'ld' && e.wall).length,
    gates: gates.length,
    steered: bends.filter((b) => b.bend !== null && b.bend >= STEER_OFF).length,
    bends,
    airShare: ride.time ? ride.air / ride.time : 0,
    shapedTime: ride.shaped,
    trees10: near(pts, TREES, 10),
    trees15: near(pts, TREES, 15),
    rocks10: near(pts, ROCKS, 10),
    respawns: ride.ev.filter((e) => e.k === 'respawn').length,
    crashes: ride.ev.filter((e) => e.k === 'crash').length,
  };
}

/** routeStats for every route of NATURAL_ROUTES. */
export const naturalStats = () => Object.keys(NATURAL_ROUTES).map((name) => routeStats(rideRoute(name)));
