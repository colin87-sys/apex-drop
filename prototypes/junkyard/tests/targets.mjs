// Helpers (not a test) for the target layer's tests and tools/fit-targets.mjs (fun-research/TARGET_LAYER_PLAN.md v2,
// section 4.2). Set process.env.JJ_MAP before importing. Ported from the plan's measuring scripts
// (fun-research/target-layer-tools/fly.mjs, v2/arc.mjs, v2/gap.mjs, v2/route.mjs): the real rider at 120 Hz, no input
// but the steering and the pops stated.
import { createRider, popZoneAt, kickerAt } from '../src/sim/rider.js';
import { groundAt, snowAt } from '../src/park/terrain.js';
import { KICKERS, LINES } from '../src/park/layout.js';
import { LAUNCH, TARGETS } from '../src/config.js';

export const DT = 1 / 120;
const DEG = Math.PI / 180;
export const CENTRE = 0.9, CATCH = 1.5; // a token: the rider's centre (feet + 0.9 m) within 1.5 m (OBJ.SCRAP_R)
export const KICKER = Object.fromEntries(KICKERS.map((k) => [k.id, k]));
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** The kicker's frame: unit heading (sx, sz) and the point's distance along it from the lip and across it. */
export function frameOf(k) {
  const r = (k.rot || 0) * DEG, sx = Math.sin(r), sz = Math.cos(r);
  return { r, sx, sz, along: (x, z) => (x - k.c[0]) * sx + (z - k.c[1]) * sz, side: (x, z) => (x - k.c[0]) * sz - (z - k.c[1]) * sx };
}

/** The pop's tap, as the plan's scripts gave it: 'gold' in the kicker's pop zone (PERFECT), 'plain' just before it. */
function popTap(r, k, f, pop, popped) {
  if (pop === 'none' || popped || r.mode !== 'RIDE' || kickerAt(r.x, r.z) !== k.id) return false;
  const zone = popZoneAt(r.x, r.z), inZ = !!(zone && zone.id === k.id);
  const d = -f.along(r.x, r.z), v = Math.max(r.speed, 1);
  if (pop === 'gold') return inZ;
  if (inZ || d <= LAUNCH.POP_AT_LIP) return false;
  if (d / v <= 0.5) return true;
  const st = v * DT, nz = popZoneAt(r.x + f.sx * st, r.z + f.sz * st);
  return !!(nz && nz.id === k.id);
}

/**
 * A square flight: the rider placed `dist` m before the kicker's foot on its own heading (`off` m to its right), no
 * input but the pop. Returns { took: { v, perfect }, land: { x, z, air, grade, surface } | null, s: [{ x, y, z }], gaps:
 * the named gaps the landing scored, other: the kicker taken first when another stands in the run-in }.
 */
export function flySquare(k, { dist = 30, pop = 'none', off = 0, maxT = 20 } = {}) {
  const f = frameOf(k);
  const x = k.c[0] - f.sx * (k.L + dist) + f.sz * off, z = k.c[1] - f.sz * (k.L + dist) - f.sx * off;
  const rd = createRider({ spawn: { x, z, y: groundAt(x, z), heading: f.r } });
  let t = 0, took = null, land = null, popped = false, other = null;
  const s = [], gaps = [];
  while (t < maxT && !land) {
    const tap = popTap(rd, k, f, pop, popped);
    if (tap) popped = true;
    const before = rd.speed;
    rd.step(DT, { steer: 0, pop: tap });
    t += DT;
    for (const e of rd.events) {
      if (e.type === 'takeoff' && e.from === k.id && !took) took = { v: before, perfect: !!e.perfect };
      else if (e.type === 'takeoff' && e.from && !took && !other) other = e.from; // another kicker in the run-in
      if (e.type === 'land' && took && !land) land = { x: e.x, z: e.z, air: e.airTime, grade: e.grade, surface: e.surface };
      if (e.type === 'respawn' && !land) land = { respawn: e.reason, x: rd.x, z: rd.z };
      if (e.type === 'gap') gaps.push(e.id);
    }
    rd.events.length = 0;
    if (took) s.push({ x: rd.x, y: rd.y, z: rd.z });
  }
  return { took, land: land && !land.respawn ? land : null, s, f, gaps, other };
}

/** How many of an arc's points [px, pz, h] a flight's samples collect (the sensor's rule, sampled between steps). */
export function collects(s, pts) {
  let n = 0;
  for (const [x, z, h] of pts) {
    const y = snowAt(x, z) + h;
    let best = Infinity;
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], c = s[i];
      for (let q = 0; q <= 1; q += 0.25) best = Math.min(best, Math.hypot(a.x + (c.x - a.x) * q - x, a.y + (c.y - a.y) * q + CENTRE - y, a.z + (c.z - a.z) * q - z));
    }
    if (best < CATCH) n++;
  }
  return n;
}

/** The spacing an arc wants on a flight of `len` m (TARGETS.ARC.SPACING: 3.2 from 26 m, 2.8 from 20 m, 2.4 under). */
export const spacingFor = (len) => (len >= 26 ? 3.2 : len >= 20 ? 2.8 : 2.4);

/**
 * A steered ride (route.mjs's law): from `from` [px, pz, headingDeg, speed] through `wps` to `back` m before the
 * kicker's foot on its axis, then square over the lip with `pop`. Returns { tRun, took, land, s, respawns }.
 */
export function steerTo(k, { from, wps = [], back = 35, pop = 'none', maxT = 60 } = {}) {
  const f = frameOf(k);
  const run = [k.c[0] - f.sx * (k.L + back), k.c[1] - f.sz * (k.L + back)], foot = [k.c[0] - f.sx * (k.L + 6), k.c[1] - f.sz * (k.L + 6)];
  const path = [...wps, run, foot, [k.c[0] + f.sx * 3, k.c[1] + f.sz * 3]];
  const [x, z, h, v] = from;
  const r = createRider({ spawn: { x, z, y: groundAt(x, z), heading: h * DEG } });
  if (v != null) r.speed = v;
  let t = 0, i = 0, tRun = null, respawns = 0, took = null, land = null, popped = false;
  const s = [];
  while (t < maxT && !land) {
    const w = path[Math.min(i, path.length - 1)];
    const steer = took ? 0 : Math.max(-1, Math.min(1, wrap(Math.atan2(w[0] - r.x, w[1] - r.z) - r.heading) * 2.5));
    const tap = popTap(r, k, f, pop, popped);
    if (tap) popped = true;
    const before = r.speed;
    r.step(DT, { steer, pop: tap });
    t += DT;
    for (const e of r.events) {
      if (e.type === 'respawn') respawns++;
      if (e.type === 'takeoff' && e.from === k.id && !took) took = { v: before, perfect: !!e.perfect, t };
      if (e.type === 'land' && took && !land && t - took.t > 0.3) land = { x: e.x, z: e.z, air: e.airTime, grade: e.grade, surface: e.surface };
      else if (e.type === 'land' && took && !land) { took = null; s.length = 0; }
    }
    r.events.length = 0;
    if (took) s.push({ x: r.x, y: r.y, z: r.z });
    if (i < path.length - 1 && Math.hypot(r.x - w[0], r.z - w[1]) < (i === path.length - 2 ? 2.5 : 7)) { if (w === run) tRun = t; i++; }
    if (respawns > 0) break;
  }
  return { tRun, took, land, s, respawns, f };
}

/** The start of a steered ride that leaves run line `line` about `back` m (along the line) above kicker k. */
export function lineStart(k, line, back = 130, speed = 15) {
  const pts = LINES[line];
  let bi = 0, bd = Infinity;
  pts.forEach((p, i) => { const d = Math.hypot(p[0] - k.c[0], p[1] - k.c[1]); if (d < bd) { bd = d; bi = i; } });
  let i = bi, acc = 0;
  while (i > 0 && acc < back) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); i--; }
  const h = (Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) * 180) / Math.PI;
  return [pts[i][0], pts[i][1], h, speed];
}

/** Distance from (x, z) to a polyline, and the arc length along it of the nearest point. */
export function toLine(pts, x, z) {
  let best = { d: Infinity, s: 0 }, acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], ux = bx - ax, uz = bz - az, L2 = ux * ux + uz * uz || 1, L = Math.sqrt(L2);
    const q = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / L2)), d = Math.hypot(ax + ux * q - x, az + uz * q - z);
    if (d < best.d) best = { d, s: acc + q * L };
    acc += L;
  }
  return best;
}

/**
 * Seen in time (plan 4.2 test 7): from the eye 2 m over the snow at the point `secs` s of travel (at `v` m/s)
 * before the lip on the kicker's axis, a straight line to (x, y, z) clears the ground (sampled every 2 m).
 */
export function seenFrom(k, v, target, secs = 2) {
  const f = frameOf(k), back = v * secs;
  const ex = k.c[0] - f.sx * back, ez = k.c[1] - f.sz * back, ey = groundAt(ex, ez) + 2;
  const [tx, ty, tz] = target, L = Math.hypot(tx - ex, tz - ez), n = Math.max(1, Math.ceil(L / 2));
  for (let i = 1; i < n; i++) {
    const q = i / n, x = ex + (tx - ex) * q, z = ez + (tz - ez) * q, y = ey + (ty - ey) * q;
    if (y < groundAt(x, z) - 0.05) return { seen: false, at: [x, z] };
  }
  return { seen: true };
}

export { TARGETS };
