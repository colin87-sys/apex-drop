// World objects: the rides, the flow-recipe lint (rules O1 to O7) and the fit (rule O10) of
// junkyard-proto/v2-objects/FABLE-WORLD-OBJECTS-PLAN.md 3.2 to 3.4. Used by tests/objects.test.mjs and
// tools/fit-objects.mjs. Pure: no three.js.
//
// The rides are those of tests/conflict.test.mjs: the eight lines, each with its autopilot, with no wobble (seed 0)
// and with three seeded wobbles. Every second step is kept (60 Hz): t, x, y, z, mode, speed, and the take-offs and
// landings.
import { createRider, popZoneAt, kickerAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import * as L from '../src/park/layout.js';
import { FOOTPRINTS, distanceTo, rotFrame, toLocal } from '../src/park/footprints.js';
import { LAUNCH } from '../src/config.js';
import { snowAt, insideLimits } from '../src/park/terrain.js';
import { OBJECTS, OBJ, collidersOf, clearance, pointsOf, zSpan, isGround, portalMiss } from '../src/park/objects.js';
import { SIDE_HIT, sideHitAt } from '../src/park/layout/objects.js';
import { approach } from './alts.mjs';

export const LINES = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingRight', 'spurRight', 'glade', 'gut'];
export const SEEDS = [0, 3, 7, 11];
const DT = 1 / 120;
const g = snowAt;
const MODE = { RIDE: 0, AIR: 1, GRIND: 2 };

const OBJECT_EVENTS = new Set(['hoop', 'bonk', 'graze', 'gate', 'over', 'under', 'knock', 'spray', 'scrap']);

/**
 * Ride one line (as conflict.test.mjs) and keep a trace. With `score`, a score runs beside the rider (as in the
 * game: its Flow boost acts on the rider) and the ride returns its banked total and the world objects' events.
 *
 * Pop rides (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.5 step 2): with `popAt` (a kicker id) and `pop`, the rider
 * taps once on that kicker's run. `pop: 'gold'` taps on the first step in its gold zone (a PERFECT POP); `pop:
 * 'plain'` taps on its run outside the gold zone, where the game keeps the pop for the lip: no more than PLAIN_LEAD s
 * before the lip, or on the last step before the gold zone when the zone is longer than that. `zEnd` stops the ride
 * early (default the finish). The ride's `popped` says where and how the tap fell, or is null.
 */
export function rideTrace(line, seed, { score = false, popAt = null, pop = null, zEnd = 2292, arrive = 1 } = {}) {
  const r = createRider(), ap = createAutopilot({ line }), rnd = L.mulberry32(seed || 1);
  const sc = score ? createScore() : null;
  const pk = popAt && pop ? KICK[popAt] : null;
  // stage N1: `arrive` scales the rider's speed once, on the first step on the pop kicker's run (3.5's 0.95 to 1.05)
  let scaled = !(pk && arrive !== 1);
  let t = 0, wob = 0, tgt = 0, n = 0, from = null, popped = null;
  const s = [], ev = [], objs = [];
  while (t < 260 && r.z < zEnd) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) tgt = (rnd() * 2 - 1) * 0.04;
    wob += (tgt - wob) * 0.05;
    const inp = ap.input(r);
    if (!scaled && r.mode === 'RIDE' && kickerAt(r.x, r.z) === pk.id) { r.speed *= arrive; scaled = true; }
    const tap = pk && !popped && r.mode === 'RIDE' && popHere(pk, pop, r);
    if (tap) popped = { pop, t, x: r.x, z: r.z, toLip: lipAhead(pk, r.x, r.z) };
    r.step(DT, { ...inp, pop: !!inp.pop || tap, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wob : 0))) });
    t += DT;
    if (n++ % 2 === 0) s.push({ t, x: r.x, y: r.y, z: r.z, m: MODE[r.mode] ?? 0, v: r.speed });
    for (const e of r.events) {
      if (sc) sc.event(e, r);
      if (e.type === 'takeoff') { from = e.from || null; ev.push({ k: 'to', t, id: from, x: r.x, z: r.z, kind: e.kind, perfect: !!e.perfect, v: r.speed }); }
      else if (e.type === 'land') ev.push({ k: 'ld', t, x: r.x, z: r.z, surface: e.surface, from, air: e.airTime, rail: !!e.rail, wall: e.wall || null });
      else if (e.type === 'grind') ev.push({ k: 'gr', t, id: e.rail, x: r.x, z: r.z });
      else if (e.type === 'gap') ev.push({ k: 'gap', t, id: e.id }); // named gaps (N1: OVER THE LONGHOUSE)
      if (OBJECT_EVENTS.has(e.type)) objs.push(e);
    }
    r.events.length = 0;
    if (sc) sc.step(DT, r);
  }
  return { line, seed, time: t, s, ev, objs, popped, banked: sc ? sc.banked + sc.lineTotal() : null };
}

const KICK = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));
/** A plain pop goes at most this long before the lip (under LAUNCH.POP_KEEP, so the game keeps it for the lip). */
export const PLAIN_LEAD = 0.5;
const _lp = [0, 0];
/** Metres from (x, z) to kicker k's lip along its run (its own frame for a turned kicker). */
function lipAhead(k, x, z) {
  let v = z;
  if (k.rot) { toLocal(rotFrame(k), x, z, _lp); v = _lp[1]; }
  return k.c[1] - v;
}
/** Does the pop ride tap on this step? */
function popHere(k, pop, r) {
  if (kickerAt(r.x, r.z) !== k.id) return false;
  const zone = popZoneAt(r.x, r.z), inZone = !!(zone && zone.id === k.id);
  if (pop === 'gold') return inZone;
  if (inZone) return false;
  const d = lipAhead(k, r.x, r.z), v = Math.max(r.speed, 1);
  if (d <= LAUNCH.POP_AT_LIP) return false;
  if (d / v <= PLAIN_LEAD) return true;
  // the gold zone starts sooner than PLAIN_LEAD s before the lip: tap on the last step before it
  const step = v * DT, nx = r.x + Math.sin(r.heading) * step, nz = r.z + Math.cos(r.heading) * step, nzone = popZoneAt(nx, nz);
  return !!(nzone && nzone.id === k.id);
}

/**
 * Ride an option off a line (a cluster's flank member, an alt kicker): from the line's no-input path 45 m before the
 * option's entry, the autopilot follows tests/alts.mjs approach() through it and rides on. Seed 0, no wobble. The ride
 * has the trace shape of rideTrace, with `line` set to `option:<id>`.
 */
export function rideOption(id, line = 'main') {
  const f = [...L.KICKERS, ...L.RAILS].find((q) => q.id === id), a = approach(f);
  const lead = rideTrace(line, 0).s.filter((p) => p.m === MODE.RIDE);
  const s0 = lead.find((p) => p.z >= a.entry[1] - 45);
  const prev = lead[Math.max(0, lead.indexOf(s0) - 1)];
  const heading = Math.atan2(s0.x - prev.x, s0.z - prev.z) || 0;
  const r = createRider({ spawn: { x: s0.x, z: s0.z, heading } });
  r.speed = s0.v;
  const ap = createAutopilot({ line: [[s0.x, s0.z], ...a.pts], runOn: true });
  let t = 0, n = 0, from = null;
  const s = [], ev = [];
  for (; t < 10; t += DT) {
    r.step(DT, ap.input(r));
    if (n++ % 2 === 0) s.push({ t, x: r.x, y: r.y, z: r.z, m: MODE[r.mode] ?? 0, v: r.speed });
    for (const e of r.events) {
      if (e.type === 'takeoff') { from = e.from || null; ev.push({ k: 'to', t, id: from, x: r.x, z: r.z }); }
      else if (e.type === 'land') ev.push({ k: 'ld', t, x: r.x, z: r.z, surface: e.surface, from });
    }
    r.events.length = 0;
  }
  return { line: `option:${id}`, seed: 0, time: t, s, ev, objs: [] };
}

/** The 32 rides (8 lines x 4 seeds). */
export const rideAll = () => LINES.flatMap((line) => SEEDS.map((seed) => rideTrace(line, seed)));

/** A pop ride (seed 0) of `line` that pops on kicker `via` ('plain' or 'gold'), to 160 m past its lip; cached. */
const POP_RIDES = new Map();
export function popRide(line, via, pop, arrive = 1) {
  const key = `${line}|${via}|${pop}|${arrive}`;
  if (!POP_RIDES.has(key)) POP_RIDES.set(key, rideTrace(line, 0, { popAt: via, pop, arrive, zEnd: KICK[via].c[1] + 160 }));
  return POP_RIDES.get(key);
}
/** The first line (its `auto` lines first) whose seed-0 no-pop ride takes off from kicker `via`, or null. */
function lineFor(o, seed0) {
  const order = [...(o.auto || []), ...LINES.filter((l) => !(o.auto || []).includes(l))];
  return order.find((l) => seed0[l] && seed0[l].ev.some((e) => e.k === 'to' && e.id === o.via)) || null;
}

const segCross = (p, q, a, b) => { // do the xz segments p-q and a-b cross
  const d = (q.x - p.x) * (b[1] - a[1]) - (q.z - p.z) * (b[0] - a[0]);
  if (Math.abs(d) < 1e-9) return false;
  const s = ((a[0] - p.x) * (b[1] - a[1]) - (a[1] - p.z) * (b[0] - a[0])) / d;
  const u = ((a[0] - p.x) * (q.z - p.z) - (a[1] - p.z) * (q.x - p.x)) / d;
  return s >= 0 && s <= 1 && u >= 0 && u <= 1;
};

/**
 * Run one object's sensor over one ride. Returns { hit, smack, miss, mode, clear, inReach }: hit counts scored parts
 * (pieces, tokens) or passes; miss is the smallest distance short of scoring (metres); clear the smallest gap over
 * (over) or under (under) the object.
 */
export function sense(o, ride) {
  const cols = collidersOf(o);
  let hit = 0, smack = 0, miss = Infinity, mode = null, clear = null, inReach = false;
  const [za, zb] = zSpan(o), z0 = za - OBJ.NEAR, z1 = zb + OBJ.NEAR;
  const got = new Set();
  let prev = null;
  for (const p of ride.s) {
    if (p.z < z0 || p.z > z1) { prev = p; continue; }
    switch (o.verb) {
      case 'ring': {
        if (prev && prev.z < o.at[1] && p.z >= o.at[1]) {
          const f = (o.at[1] - prev.z) / (p.z - prev.z || 1), x = prev.x + (p.x - prev.x) * f, y = prev.y + (p.y - prev.y) * f;
          const d = Math.hypot(x - o.at[0], y + OBJ.CENTRE - (g(o.at[0], o.at[1]) + o.h));
          if (d < o.innerR) { hit++; mode = p.m; } else miss = Math.min(miss, d - o.innerR);
        }
        break;
      }
      case 'portal': {
        // stage N2: the opening's plane crossed, the rider's centre inside the rectangle (any mode)
        if (prev && prev.z < o.at[1] && p.z >= o.at[1]) {
          const f = (o.at[1] - prev.z) / (p.z - prev.z || 1), d = portalMiss(o, prev.x + (p.x - prev.x) * f, prev.y + (p.y - prev.y) * f);
          if (d <= 0) { hit++; mode = p.m; } else miss = Math.min(miss, d);
        }
        break;
      }
      case 'tap': {
        const y = g(o.at[0], o.at[1]), d = Math.hypot(o.at[0] - p.x, o.at[1] - p.z) - o.r;
        const ok = (p.m === MODE.AIR || (o.ground && p.m === MODE.RIDE)) && p.y + 1.2 > y + o.h0 && p.y < y + o.h1 + 0.4;
        if (ok && d < OBJ.BONK_RANGE) { if (!got.has(0)) { hit++; got.add(0); mode = p.m; } }
        else if (p.m === MODE.AIR || o.ground) miss = Math.min(miss, Math.max(d - OBJ.BONK_RANGE, 0) + Math.max(0, (y + o.h0) - (p.y + 1.2), p.y - (y + o.h1 + 0.4)));
        if (o.ground && p.m === MODE.RIDE && d < 0.05) smack++;
        break;
      }
      case 'pass': {
        const d = clearance(cols[0], p.x, p.y, p.z);
        if (d <= 0) smack++;
        else if (d <= OBJ.GRAZE && p.v >= OBJ.GRAZE_SPEED) { if (!got.has(0)) { hit++; got.add(0); mode = p.m; } }
        else miss = Math.min(miss, d - OBJ.GRAZE);
        break;
      }
      case 'gate': {
        if (prev && segCross(prev, p, o.a, o.b) && p.y - g(p.x, p.z) < 4) { hit++; mode = p.m; }
        for (const c of cols) if (o.solid && clearance(c, p.x, p.y, p.z) <= 0) smack++;
        const mx = Math.min(o.a[0], o.b[0]), Mx = Math.max(o.a[0], o.b[0]);
        if (Math.abs(p.z - o.at[1]) < 0.3) miss = Math.min(miss, Math.max(mx - p.x, 0, p.x - Mx));
        break;
      }
      case 'over': {
        const c = cols[0], inside = p.x >= c.x0 - 0.3 && p.x <= c.x1 + 0.3 && p.z >= c.z0 - 0.3 && p.z <= c.z1 + 0.3;
        if (inside && p.m === MODE.AIR && p.y >= c.y1) {
          if (!got.has(0)) { hit++; got.add(0); mode = MODE.AIR; miss = Math.min(miss, 0); }
          clear = Math.min(clear ?? 99, p.y - c.y1);
        } else if (inside && p.y < c.y1 && o.solid) smack++;
        else if (inside && p.m === MODE.AIR) miss = Math.min(miss, c.y1 - p.y); // N2: how far under its top the flight stays
        break;
      }
      case 'under': {
        const c = cols[0], inside = p.x >= c.x0 && p.x <= c.x1 && p.z >= c.z0 && p.z <= c.z1;
        if (inside) {
          const gap = c.y0 - (p.y + OBJ.BODY_H);
          if (gap < 0 && p.y < c.y1) smack++;
          else if (gap >= 0 && gap <= OBJ.UNDER_GAP) { if (!got.has(0)) { hit++; got.add(0); mode = p.m; } clear = Math.min(clear ?? 99, gap); }
          else if (gap > OBJ.UNDER_GAP) miss = Math.min(miss, gap - OBJ.UNDER_GAP);
        } else if (p.z >= c.z0 && p.z <= c.z1) miss = Math.min(miss, Math.max(c.x0 - p.x, p.x - c.x1));
        break;
      }
      case 'knock': {
        cols.forEach((c, k) => {
          const d = clearance(c, p.x, p.y, p.z);
          if (d <= 0 && !got.has(k)) { got.add(k); hit++; mode = p.m; } else if (d > 0) miss = Math.min(miss, d);
        });
        break;
      }
      case 'scrap': {
        o.pts.forEach(([x, z, h], k) => {
          const d = Math.hypot(p.x - x, p.z - z, p.y + OBJ.SCRAP_CENTRE - (g(x, z) + h));
          if (d < OBJ.SCRAP_R && !got.has(k)) { got.add(k); hit++; mode = p.m; } else miss = Math.min(miss, d - OBJ.SCRAP_R);
        });
        break;
      }
      case 'spray': {
        const d = Math.hypot(p.x - o.at[0], p.z - o.at[1]);
        if (p.m === MODE.RIDE) { miss = Math.min(miss, Math.max(0, d - o.reach)); if (d <= o.reach) inReach = true; }
        break;
      }
      default: break;
    }
    prev = p;
  }
  return { hit, smack, miss, mode, clear, inReach };
}

/** Reach limits (rule O3): air objects 2.5 m, ground objects 4 m. */
const reachLimit = (o) => (o.verb === 'ring' || o.verb === 'portal' || o.verb === 'tap' || o.verb === 'scrap' ? 2.5 : 4);
const pieceCount = (o) => (o.verb === 'knock' ? o.pieces.length : o.verb === 'scrap' ? o.pts.length : 1);

/**
 * The lint over the rides. Returns { rows, fails, perLine }: a row per object (lines that score it with no input,
 * how far short the nearest line is, clearance), the failures (rule and reason) and, per line, the objects it scores
 * with no input or can reach.
 */
export function lintObjects(rides, objects = OBJECTS) {
  const ids = new Set([...L.KICKERS, ...L.RAILS, ...L.QUARTERS, ...L.BOXES, ...L.SPINES, ...L.SCENERY_BOXES, ...L.TERRAFORM, ...L.BONKS].map((f) => f.id).concat(['FIN', 'canopy']));
  const groupOf = Object.fromEntries(FOOTPRINTS.map((f) => [f.id, f.group]));
  const optRides = new Map(), optionRide = (id) => (optRides.has(id) ? optRides.get(id) : optRides.set(id, rideOption(id)).get(id));
  const landings = rides.flatMap((r) => r.ev.filter((e) => e.k === 'ld').map((e) => ({ ...e, line: r.line, seed: r.seed })));
  const rows = [], fails = [], perLine = Object.fromEntries(LINES.map((l) => [l, []]));
  const seed0 = Object.fromEntries(rides.filter((r) => r.seed === SEEDS[0]).map((r) => [r.line, r]));
  for (const o of objects) {
    const why = [];
    const pts = pointsOf(o), ground = isGround(o);
    // O1 parent
    if (!ids.has(o.via)) why.push(`O1 parent ${o.via} is not a feature`);
    // inside the rideable limits
    for (const [x, z] of pts) if (!insideLimits(x, z, 0.5)) why.push(`outside the limits at (${x}, ${z})`);
    // O7 footprints: new ground parts keep 2 m (solid) or 1 m (soft) from every other group's footprint
    let fpMin = Infinity, fpId = null;
    if (ground && !o.existing) for (const [x, z] of pts) for (const f of FOOTPRINTS) {
      if (f.terrain || f.kind === 'pad' || f.kind === 'mound' || f.kind === 'bonk') continue;
      if (f.group === groupOf[o.via] || f.id === o.via) continue;
      const d = distanceTo(f, x, z) - (o.r || 0);
      if (d < fpMin) { fpMin = d; fpId = f.id; }
    }
    if (fpMin < (o.solid ? 2 : 1)) why.push(`O7 footprint: ${fpMin.toFixed(1)} m from ${fpId}`);
    // O1 approach: no ground part in the last 15 m (solid) or 10 m (soft) before a kicker's foot, within its width + 1 m
    if (ground && o.phase !== 'lip') for (const k of L.KICKERS) {
      if (k.rot) continue;
      const lip = k.c[1], foot = lip - k.L;
      for (const [x, z] of pts) if (Math.abs(x - k.c[0]) <= k.W / 2 + 1 && z > foot - (o.solid ? 15 : 10) && z < lip) why.push(`O1 approach: (${x}, ${z}) is ${(foot - z).toFixed(0)} m before the foot of ${k.id}`);
    }
    // O1 run-out: a ground part on the track starts at least 6 m (0.5 s) past a landing (seed 0)
    if (ground) for (const [x, z] of pts) for (const e of landings) {
      if (e.seed) continue;
      if (Math.abs(e.x - x) < 3 && z - e.z > -1 && z - e.z < 6) { why.push(`O1 run-out: (${x}, ${z}) is ${(z - e.z).toFixed(1)} m past a landing of ${e.line}`); break; }
    }
    // O7 landings: new solid parts keep 3 m from every landing point of every ride
    let ldMin = Infinity, ldAt = null;
    if (o.solid && !o.existing) for (const c of collidersOf(o)) for (const e of landings) {
      const d = c.shape === 'box' ? Math.hypot(Math.max(c.x0 - e.x, 0, e.x - c.x1), Math.max(c.z0 - e.z, 0, e.z - c.z1)) : Math.hypot(e.x - c.a[0], e.z - c.a[2]) - c.r;
      if (d < ldMin) { ldMin = d; ldAt = e; }
    }
    if (ldMin < 3) why.push(`O7 landing: ${ldMin.toFixed(1)} m from a landing of ${ldAt.line} at (${ldAt.x.toFixed(1)}, ${ldAt.z.toFixed(1)})`);
    // the sensors on every ride
    const by = {}; let smacks = 0, clear = null; const inReach = new Set();
    for (const ride of rides) {
      const s = sense(o, ride);
      (by[ride.line] ||= {})[ride.seed] = s;
      if (s.smack) smacks++;
      if (s.clear != null) clear = Math.min(clear ?? 99, s.clear);
      if (s.inReach) inReach.add(ride.line);
    }
    const s0 = (l) => by[l][SEEDS[0]];
    const hitLines = LINES.filter((l) => s0(l).hit > 0);
    const seedsHit = (l) => SEEDS.filter((sd) => by[l][sd].hit > 0).length;
    // O6: each `auto` line scores it with no input, on 3 of 4 seeds or more
    for (const l of o.auto || []) {
      if (!s0(l).hit) why.push(`O6 auto: ${l} does not score it (short by ${s0(l).miss.toFixed(1)} m)`);
      else if (seedsHit(l) < 3) why.push(`O6 auto: ${l} scores it on ${seedsHit(l)} of 4 seeds`);
    }
    // O7: no line rides into a solid
    if (smacks && o.solid) why.push(`O7 smack: a line rides into it on ${smacks} of ${rides.length} rides`);
    // O3 reach: some line scores it or misses by a small, stated amount
    // an object off an option (`from`: a cluster's flank member) is reached from a ride of that option
    let optHit = false, optMiss = Infinity;
    if (o.from) { const so = sense(o, optionRide(o.from)); optHit = so.hit > 0; optMiss = so.miss; }
    // a GOLD target (stage N1) is reached by the PERFECT POP ride off its kicker
    const goldLine = o.tier === 'gold' && lineFor(o, seed0);
    if (goldLine) { const sg = sense(o, popRide(goldLine, o.via, 'gold')); optHit = sg.hit > 0; optMiss = sg.miss; }
    const reach = Math.min(optMiss, ...LINES.map((l) => s0(l).miss));
    const lim = reachLimit(o);
    const need = o.verb === 'spray' ? (inReach.size ? 0 : reach) : hitLines.length || optHit ? 0 : reach;
    if (!o.needs && !o.alt && !(need <= lim)) why.push(`O3 reach: no line comes within ${lim} m of scoring (${Number.isFinite(need) ? need.toFixed(1) + ' m' : 'never near'})`);
    for (const l of LINES) {
      const s = s0(l);
      if (!o.quiet && (s.hit > 0 || (o.verb === 'spray' && inReach.has(l)) || s.miss <= lim)) perLine[l].push({ id: o.id, verb: o.verb, z: o.at[1], auto: s.hit > 0, set: o.set || o.id });
    }
    rows.push({ o, hitLines, optHit, need, pieces: pieceCount(o), got: Math.max(...LINES.map((l) => s0(l).hit)), clear, why, seedsHit: Object.fromEntries((o.auto || []).map((l) => [l, seedsHit(l)])) });
    if (why.length) fails.push({ id: o.id, why });
  }
  // O4 verb variety along each line: never the same verb three times running within 250 m (a set counts once)
  for (const l of LINES) {
    const seq = perLine[l].slice().sort((a, b) => a.z - b.z).filter((s, i, a) => i === 0 || s.set !== a[i - 1].set);
    for (let i = 2; i < seq.length; i++) {
      if (seq[i].verb === seq[i - 1].verb && seq[i].verb === seq[i - 2].verb && seq[i].z - seq[i - 2].z < 250) fails.push({ id: seq[i].id, why: [`O4 ${l}: three ${seq[i].verb} objects running (${seq[i - 2].id}, ${seq[i - 1].id}, ${seq[i].id})`] });
    }
  }
  return { rows, fails, perLine };
}

/** The lint's table (plan 5.2's source) as text. */
export function lintTable({ rows, fails, perLine }) {
  const f1 = (v) => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(1));
  const out = ['| id | verb | via | at | scored by the autopilot of | else: short by m | clear m | lint |', '|---|---|---|---|---|---|---|---|'];
  for (const r of rows) out.push(`| ${r.o.id} | ${r.o.verb} | ${r.o.via} | (${r.o.at[0]}, ${r.o.at[1]}) | ${r.hitLines.join(', ') || '-'}${r.pieces > 1 ? ` (${r.got}/${r.pieces})` : ''} | ${r.hitLines.length ? '' : f1(r.need)} | ${f1(r.clear)} | ${r.why.join('; ') || (r.o.needs ? 'ok (reach waits for ' + r.o.needs + ')' : r.o.from ? `ok (off the option ${r.o.from})` : r.o.alt ? 'ok (alt option: reach not ridden)' : 'ok')} |`);
  out.push('', 'Per line (objects scored with no input / reachable):');
  for (const l of LINES) out.push(`  ${l}: ${perLine[l].filter((s) => s.auto).length} / ${perLine[l].length}; verbs ${new Set(perLine[l].map((s) => s.verb)).size}`);
  out.push('', `fails ${fails.length}`, ...fails.map((f) => `  ${f.id} ${f.why.join('; ')}`));
  return out.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Rule O10: fit. Each fitted object's stored position is derived from its parent's measured no-input flight (seed 0
// of the first line that flies it), or, for the side-hit markers, from the wedge's lip in the layout. Template 3.3:
// - ring: centre on the rider's centre (feet + 0.8 m) where the flight crosses the ring's pz (a ring `placed` against
//   two flights, the lowered Culvert of stage N2, is not fitted: the pop table and the GOLD checks hold it)
// - portal (stage N2): the opening centred across on the flight, the rider's centre PORTAL_IN m or more inside its
//   bottom and top (drift: how far it is not)
// - scrap: each token on the rider's centre (feet + 0.9 m) at its pz
// - air tap (new, in flight): 1.1 m to the side of the no-pop flight for a teacher (auto), 1.6 m to aim; top 0.3 m
//   under the PERFECT POP flight's feet (stage N1, FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.3: a tall pole that
//   every pop touches), or under the no-pop feet when no PERFECT POP falls on its kicker
// - a GOLD object (`tier: 'gold'`, stage N1): as its kind, on the PERFECT POP ride off its kicker (`via`)
// - side-hit marker: SIDE_HIT from the wedge's lip
// Other objects are placed by design against the track (gates, knocks, passes, overs, unders, spray, ground taps,
// existing scenery): the fit reports them and does not check them.
// ---------------------------------------------------------------------------------------------------------------
export const FIT_TOL = 0.5;
const PORTAL_IN = 0.5;
const TAP_UNDER = 0.3, TAP_SIDE = { auto: 1.1, aim: 1.6 };

/** The air of a ride that takes off from `via` and spans pz (the first one), as samples, or null. */
function airOver(ride, via, zs) {
  const tos = ride.ev.filter((e) => e.k === 'to' && e.id === via);
  for (const to of tos) {
    const end = ride.ev.find((e) => (e.k === 'ld' || e.k === 'gr') && e.t > to.t);
    const t1 = end ? end.t : to.t + 6;
    const pts = ride.s.filter((p) => p.t >= to.t - 1e-6 && p.t <= t1 + 1e-6);
    if (pts.length < 2) continue;
    const zmin = pts[0].z, zmax = pts[pts.length - 1].z;
    if (zs.every((z) => z >= zmin && z <= zmax)) return { to, t1, pts };
  }
  return null;
}
/** The flight's feet (x, y) and time where it crosses pz. */
function atZ(air, z) {
  const { pts } = air;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i - 1].z <= z && pts[i].z >= z) {
      const a = pts[i - 1], b = pts[i], f = (z - a.z) / (b.z - a.z || 1);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t: a.t + (b.t - a.t) * f };
    }
  }
  return null;
}

/** Which objects the fit checks, and by which rule. */
export function fitRule(o) {
  if (o.sideHit) return 'side-hit';
  if (o.existing) return null;
  if (o.verb === 'ring' && !o.placed) return 'ring';
  if (o.verb === 'portal') return 'portal';
  if (o.verb === 'scrap') return 'scrap';
  if (o.verb === 'tap' && !o.ground && o.phase === 'flight') return 'air tap';
  return null;
}

/**
 * Fit every object. Returns rows { o, rule, line, fitted, drift, phase, note }: `fitted` is what the stored data
 * should hold ({ at, h } for a ring, { pts } for scrap, { at, h1 } for a tap), `drift` the largest distance between
 * stored and fitted (metres), `phase` the share of the air at the object's pz (rings and taps).
 */
export function fitObjects(rides, objects = OBJECTS) {
  const kick = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));
  const seed0 = rides.filter((r) => r.seed === SEEDS[0]), by0 = Object.fromEntries(seed0.map((r) => [r.line, r]));
  const rows = [];
  for (const o of objects) {
    const rule = fitRule(o);
    if (!rule) { rows.push({ o, rule: null }); continue; }
    if (rule === 'side-hit') {
      const k = kick[o.via];
      if (!k) { rows.push({ o, rule, drift: Infinity, note: `wedge ${o.via} is not in the layout` }); continue; }
      const at = sideHitAt(k.c[0], k.c[1]);
      const drift = Math.max(Math.hypot(at[0] - o.at[0], at[1] - o.at[1]), Math.abs(o.h1 - SIDE_HIT.TOP));
      rows.push({ o, rule, fitted: { at, h1: SIDE_HIT.TOP }, drift, note: `lip of ${o.via} at (${k.c[0]}, ${k.c[1]})` });
      continue;
    }
    const zs = rule === 'scrap' ? o.pts.map((p) => p[1]) : [o.at[1]];
    const order = [...(o.auto || []), ...LINES.filter((l) => !(o.auto || []).includes(l))];
    let air = null, line = null;
    if (o.tier === 'gold') {
      line = lineFor(o, by0);
      const ride = line && popRide(line, o.via, 'gold');
      air = ride && ride.popped && airOver(ride, o.via, zs);
      if (!air) { rows.push({ o, rule, drift: Infinity, note: `no PERFECT POP off ${o.via} flies over pz ${zs.join(', ')}` }); continue; }
    } else for (const l of order) { const ride = seed0.find((r) => r.line === l); air = ride && airOver(ride, o.via, zs); if (air) { line = l; break; } }
    if (!air) { rows.push({ o, rule, drift: Infinity, note: `no line flies ${o.via} over pz ${zs.join(', ')}` }); continue; }
    const airT = air.t1 - air.to.t;
    if (rule === 'portal') {
      const p = atZ(air, o.at[1]), h = p.y + OBJ.CENTRE - g(o.at[0], o.at[1]);
      const drift = Math.max(Math.abs(p.x - o.at[0]), o.h0 + PORTAL_IN - h, h - ((o.h1 ?? Infinity) - PORTAL_IN), 0);
      rows.push({ o, rule, line, fitted: { at: [+p.x.toFixed(1), o.at[1]] }, drift, phase: (p.t - air.to.t) / airT, note: drift > FIT_TOL ? `centre ${h.toFixed(2)} m over the snow, opening ${o.h0} to ${o.h1 ?? 'open'}` : undefined });
    } else if (rule === 'ring') {
      const p = atZ(air, o.at[1]), h = p.y + OBJ.CENTRE - g(p.x, o.at[1]);
      const drift = Math.hypot(p.x - o.at[0], h - o.h);
      rows.push({ o, rule, line, fitted: { at: [+p.x.toFixed(1), o.at[1]], h: +h.toFixed(1) }, drift, phase: (p.t - air.to.t) / airT });
    } else if (rule === 'scrap') {
      let drift = 0;
      const pts = o.pts.map(([x, z, h]) => {
        const p = atZ(air, z), hf = p.y + OBJ.SCRAP_CENTRE - g(p.x, z);
        drift = Math.max(drift, Math.hypot(p.x - x, hf - h));
        return [+p.x.toFixed(1), z, +hf.toFixed(1)];
      });
      rows.push({ o, rule, line, fitted: { pts }, drift });
    } else {
      const p = atZ(air, o.at[1]), side = Math.sign(o.at[0] - p.x) || 1, off = (o.auto || []).length ? TAP_SIDE.auto : TAP_SIDE.aim;
      const x = p.x + side * off;
      // N1: the top from the PERFECT POP flight off the same kicker (never under the no-pop feet)
      const gr = popRide(line, o.via, 'gold'), ga = gr.popped && airOver(gr, o.via, [o.at[1]]), pg = ga && atZ(ga, o.at[1]);
      const h1 = Math.max(p.y, pg ? pg.y : -Infinity) - g(x, o.at[1]) - TAP_UNDER;
      const drift = Math.hypot(x - o.at[0], h1 - o.h1);
      rows.push({ o, rule, line, fitted: { at: [+x.toFixed(1), o.at[1]], h1: +h1.toFixed(1) }, drift, phase: (p.t - air.to.t) / airT, ...(pg ? {} : { top: 'no-pop' }) });
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------------------------
// Pops against the air targets (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.1, stage N0). Every air target off a
// kicker (a ring, an arc, a tap in flight, an `over` with points) is sensed on three rides of the first line that
// flies its kicker: no pop (seed 0, as the fit), a plain pop and a PERFECT POP on that kicker (rideTrace's pop
// rides). The table is `tools/fit-objects.mjs --pops`; tests/natural.test.mjs ratchets its totals. Stage N2 adds the
// portals and the bars' LIMBO side (an `under` with `bar`).
// ---------------------------------------------------------------------------------------------------------------
export const POPS = ['none', 'plain', 'gold'];

/** The air targets the pop table measures. */
export const popTargets = (objects = OBJECTS) => objects.filter((o) => KICK[o.via] && !o.sideHit
  && (o.verb === 'ring' || o.verb === 'portal' || (o.verb === 'under' && o.bar) || o.verb === 'scrap' || (o.verb === 'tap' && !o.ground && o.phase === 'flight') || (o.verb === 'over' && o.points)));

/** GOLD targets (rule P1 to P4): objects fitted to the PERFECT POP flight. None before stage N1. */
export const goldTargets = (objects = OBJECTS) => objects.filter((o) => o.tier === 'gold');

/**
 * Ride each air target's kicker three ways. `rides` are the no-pop rides (rideAll(); only seed 0 is read). Returns
 * rows { o, line, none, plain, gold }: per pop { hit, of, miss, kind, perfect, air, popped, tapped } where `kind` and
 * `perfect` are the kicker's take-off's, `air` its air time, `popped` the tap (null if it never fell), or a row
 * { o, note } when no line takes off from the target's kicker.
 */
export function popTable(rides, objects = OBJECTS) {
  const seed0 = Object.fromEntries(rides.filter((r) => r.seed === SEEDS[0]).map((r) => [r.line, r]));
  const rows = [];
  for (const o of popTargets(objects)) {
    const line = lineFor(o, seed0);
    if (!line) { rows.push({ o, note: `no line takes off from ${o.via}` }); continue; }
    const row = { o, line };
    for (const pop of POPS) {
      const ride = pop === 'none' ? seed0[line] : popRide(line, o.via, pop);
      const to = ride.ev.find((e) => e.k === 'to' && e.id === o.via);
      const ld = to && ride.ev.find((e) => e.k === 'ld' && e.t > to.t);
      const sn = sense(o, ride);
      row[pop] = {
        hit: sn.hit, of: pieceCount(o), miss: Number.isFinite(sn.miss) ? sn.miss : null,
        kind: to ? to.kind : null, perfect: !!(to && to.perfect), air: ld ? ld.air : null, popped: pop === 'none' ? null : ride.popped, tapped: pop === 'none' ? null : !!ride.popped,
      };
    }
    rows.push(row);
  }
  return rows;
}

/** A target is scored by a ride when every piece is (a ring, a tap, an over: its one pass; an arc: all its tokens). */
export const scoredBy = (row, pop) => !!(row[pop] && row[pop].hit >= row[pop].of);

/** Totals over popTable's rows: targets measured, and those scored by each pop. */
export function popTotals(rows) {
  const ok = rows.filter((r) => !r.note);
  const t = { targets: ok.length, unmeasured: rows.length - ok.length };
  for (const p of POPS) t[p] = ok.filter((r) => scoredBy(r, p)).length;
  // targets the no-pop ride scores that a pop of either kind then misses (rule P1's complaint)
  t.lostToPlain = ok.filter((r) => scoredBy(r, 'none') && !scoredBy(r, 'plain')).length;
  t.lostToGold = ok.filter((r) => scoredBy(r, 'none') && !scoredBy(r, 'gold')).length;
  t.goldTaps = ok.filter((r) => r.gold.tapped).length;
  t.goldPerfect = ok.filter((r) => r.gold.perfect).length;
  return t;
}

// ---------------------------------------------------------------------------------------------------------------
// The PERFECT POP tier (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.2 to 3.5, stage N1): the GOLD targets against the
// three pops, and rule P1 over the plain air targets. tests/objects.test.mjs asserts them.
// ---------------------------------------------------------------------------------------------------------------
/** The arrival speeds a GOLD target must hold at (x the line's own, on the kicker's run). */
export const ARRIVE = [0.95, 1, 1.05];
/** A GOLD target is missed by the no-pop and plain-pop rides by this much or more (m); its solids keep GOLD_CLEAR. */
export const GOLD_MISS = 0.8, GOLD_CLEAR = 1.5;

/**
 * Each GOLD target: rows { o, line, gold: [{ arrive, hit, of, miss, tapped }], miss: { none, plain }, clear: { none,
 * plain } } where `miss` is how far short the ride stays (-1 when it scores any part) and `clear` the smallest gap
 * from the ride's body to the target's solid parts (Infinity with none).
 */
export function goldCheck(rides, objects = OBJECTS) {
  const seed0 = Object.fromEntries(rides.filter((r) => r.seed === SEEDS[0]).map((r) => [r.line, r]));
  return goldTargets(objects).map((o) => {
    const line = lineFor(o, seed0);
    if (!line) return { o, note: `no line takes off from ${o.via}` };
    const gold = ARRIVE.map((arrive) => {
      const ride = popRide(line, o.via, 'gold', arrive), sn = sense(o, ride);
      return { arrive, hit: sn.hit, of: pieceCount(o), miss: sn.miss, tapped: !!ride.popped };
    });
    const miss = {}, clear = {};
    for (const [k, ride] of [['none', seed0[line]], ['plain', popRide(line, o.via, 'plain')]]) {
      const sn = sense(o, ride);
      miss[k] = sn.hit ? -1 : sn.miss;
      let c = Infinity;
      for (const col of collidersOf(o)) if (col.solid) for (const p of ride.s) c = Math.min(c, clearance(col, p.x, p.y, p.z));
      clear[k] = c;
    }
    return { o, line, gold, miss, clear };
  });
}

/**
 * Rule P1 (no target punishes a better pop) over popTable's rows: the PLAIN air targets a teacher's (`auto`) no-pop
 * ride does not score, and those a PERFECT POP misses by more than the no-pop ride does (an aim tap, missed by its
 * 0.3 m of aim with every pop, is not punished) while their kicker has no GOLD target. A row whose PERFECT POP tap
 * never fell (T-PL4: the gold-zone pop does not fire on PLK5, plan 8) is left out. Returns [{ id, why }].
 * A token arc is not held to it (fun-research/TARGET_LAYER_PLAN.md 3.5): an arc is one trail on one flight, the ride
 * line, and a better pop flies over it by design (the Yard's gold arcs above them were removed).
 */
export function ruleP1(rows, objects = OBJECTS) {
  const goldVia = new Set(goldTargets(objects).map((o) => o.via));
  const short = (c) => (c.hit >= c.of ? 0 : c.miss ?? Infinity);
  const out = [];
  for (const r of rows) {
    if (r.note || r.o.tier === 'gold') continue;
    if (r.o.verb === 'scrap') { if (!scoredBy(r, 'none') && (r.o.auto || []).length) out.push({ id: r.o.id, why: 'the no-pop ride misses it' }); continue; }
    if (!scoredBy(r, 'none') && (r.o.auto || []).length) out.push({ id: r.o.id, why: 'the no-pop ride misses it' });
    else if (r.gold.tapped && short(r.gold) > short(r.none) + 0.1 && !goldVia.has(r.o.via)) out.push({ id: r.o.id, why: `a PERFECT POP misses it by ${short(r.gold).toFixed(2)} m and ${r.o.via} has no GOLD target` });
  }
  return out;
}
