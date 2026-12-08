// Ride-test every feature (tests/rideall.test.mjs, tools/ride-all.mjs): every usable feature of the park, line
// features and alternatives alike, ridden on its own approach at three arrival speeds (slow, the line's, fast) and
// on its line and 1.5 m either side of it, with the autopilot steering (the way a thumb would) and, for kickers and
// rails, with the pop a player gives (a tap in the gold zone, a tap a beat early). Each ride records what a player
// would feel: reached or not, launched, air time, where and on what it landed, rail in and out, speed in and out,
// whether another feature got in the way, and whether the ride carried on to a next hit.
//
// Pure: no three.js. Uses the same approach shapes as tests/alts.mjs (`approach`).
import { createRider, MODE, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { RAIL_Q_BY_ID } from '../src/sim/railQuery.js';
import * as L from '../src/park/layout.js';
import { solidAt } from '../src/park/solids.js';
import { shapeInfo, slopeAlong, insideLimits, inGarden, snowAt } from '../src/park/terrain.js';
import { FOOTPRINTS, distanceTo } from '../src/park/footprints.js';
import { RIDE } from '../src/config.js';
import { approach, usable, trace, bestNext } from './alts.mjs';

export const DT = 1 / 120;
const DEG = Math.PI / 180;
export const SPEEDS = { slow: 0.75, line: 1, fast: 1.25 };
export const OFFSETS = [-1.5, 0, 1.5];
// limits a player would call broken
export const LIMITS = {
  AIR_MAX: 4.3, // s: the Last Send is the park's biggest planned air at 4.0 s
  FLAT_AIR: 1.2, // s: an air this long must land on 12 degrees or more (conflict.test's rule)
  FLAT_DEG: 12,
  NEXT_MAX: 4, // s from the exit to the next usable hit (FLOW-RULES 1)
  SLOW_OUT: 9, // m/s: leaving a feature slower than this (32 km/h) is a dead stop on the mountain
};

const BY_ID = Object.fromEntries([...L.KICKERS, ...L.RAILS, ...L.QUARTERS, ...L.SPINES, ...L.BOXES, ...L.BONKS].map((f) => [f.id, f]));
const GROUP = Object.fromEntries(FOOTPRINTS.map((q) => [q.id, q.group || q.id]));
const groupOf = (id) => GROUP[id] || (BY_ID[id] && BY_ID[id].group) || id;
const ON_LINE_SET = (() => { // features a named line point passes within 3 m of
  const s = new Set();
  for (const [id, x, z] of usable()) if (Object.values(L.LINES).some((P) => P.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3))) s.add(id);
  return s;
})();

/** Every feature to ride: { id, kind, alt, f }. Bonks are ridden off their kicker. */
let FEATS = null;
export function features() {
  return FEATS ||= usable().map(([id, , , kind, alt]) => ({ id, kind, alt, line: ON_LINE_SET.has(id), f: BY_ID[id] }));
}

let SAMPLES = null;
const LINES_SAMPLED = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingRight'];
// the Garden's own lines start on the Garden deck (they are laps there, not runs from the summit)
function traceGarden(line) {
  const P = L.LINES[line];
  const r = createRider({ spawn: { x: P[0][0], z: P[0][1], heading: 0 } });
  const ap = createAutopilot({ line });
  const out = [];
  for (let t = 0; t < 60 && r.z < 1860; t += DT) {
    r.step(DT, ap.input(r));
    if (r.mode === MODE.RIDE && Math.floor(t * 10) !== Math.floor((t - DT) * 10)) out.push({ x: r.x, z: r.z, speed: r.speed, heading: r.heading, line });
  }
  return out;
}
/** Tools may hand in samples computed once (they depend only on the named lines). */
export const setSamples = (arr) => { SAMPLES = arr; };
let SPINE = null;
const spineSamples = () => (SPINE ||= trace('spurRight'));
// round 2 N4: the Glade's and the Gut's samples serve only the features on those lines (lineSetup), so the other
// features' starts do not move onto them
let ROUTES = null;
// (feel pass Y: and the Yard kicker lines' own lines, layout/yardlines.js: their kickers are ridden from those lines)
const ROUTE_LINES = ['glade', 'gut', 'blockWest', 'forkWest', 'courtsWest', 'troughLeft', 'lugeEast', 'sidings', 'frameGap', 'yardCross'];
const routeSamples = () => (ROUTES ||= ROUTE_LINES.flatMap(trace));
export const samples = () => (SAMPLES ||= [...LINES_SAMPLED.flatMap(trace), ...['gardenCentre', 'gardenLeft', 'gardenRight'].flatMap(traceGarden)]);

// eslint-disable-next-line no-unused-vars
const clearAt = (x, z, own) => {
  if (!insideLimits(x, z, 1)) return false;
  if (solidAt(x, z)) return false;
  const sh = shapeInfo(x, z);
  if (sh.id && sh.h > 0.05) return false;
  for (const q of FOOTPRINTS) if (groupOf(q.id) !== own && distanceTo(q, x, z) < 1) return false;
  return true;
};

const LINE_KICKS = L.KICKERS.filter((k) => !k.alt);
const refOf = (f) => f.c || (f.pts && f.pts[0]) || f.at || (f.lipPx !== undefined ? [f.lipPx, (f.pz0 + f.pz1) / 2] : [f.px, f.pzPeak ?? f.peakPz]);
/** A line feature is ridden on the named line that passes it, from a point of that line 25 to 70 m before it. */
function lineSetup(feat, a) {
  const ref = refOf(feat.f);
  const names = Object.keys(L.LINES).filter((n) => L.LINES[n].some((p) => Math.hypot(p[0] - ref[0], p[1] - ref[1]) < 3));
  const tried = [];
  for (const name of names) {
    // the line's direction at the feature: from the point before it to the point after it
    const P = L.LINES[name];
    const i = P.findIndex((p) => Math.hypot(p[0] - ref[0], p[1] - ref[1]) < 3);
    const p0 = P[Math.max(0, i - 1)], p1 = P[Math.min(P.length - 1, i + 1)];
    const h = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
    // (on its own line the rider takes the line's other features on the way, as the line does)
    const pool = ROUTE_LINES.includes(name) ? routeSamples() : samples();
    let ss = pool.filter((s) => s.line === name && a.entry[1] - s.z >= 25 && a.entry[1] - s.z <= 70);
    // a feature close to its line's start (the Garden deck): from the line's start
    if (!ss.length) ss = pool.filter((s) => s.line === name && a.entry[1] - s.z >= 4 && a.entry[1] - s.z < 25).slice(0, 1);
    ss.sort((p, q) => Math.abs(a.entry[1] - p.z - 40) - Math.abs(a.entry[1] - q.z - 40));
    for (const s of ss.filter((_, i) => i % 3 === 0).slice(0, 3)) {
      const su = { a, h, lineName: name, spawn: { x: s.x, z: s.z, heading: s.heading }, lineSpeed: s.speed, lineFrom: name };
      const o = rideCase(feat, su, { follow: 0.5, pop: feat.kind === 'bonk' ? 'gold' : 'none' });
      tried.push(name);
      if (o.reached && !o.crashes.some((c) => c.phase === 'approach')) { su.before = o.before; return su; }
    }
  }
  return { a, why: names.length ? `not reached on its line (${[...new Set(tried)].join(', ') || names.join(', ')})` : 'on no line' };
}

/**
 * Where a feature's test rides start: a point of a named line before it, where a player would leave the line for it
 * (tests/alts.mjs rideAlt's choice: about 2.2 times the distance across before it, never on the run-in of another
 * line kicker), with the line's speed there. Up to four starts are tried at the line's speed, on the approach's
 * centre, with no pop; the first that reaches the feature with nothing in the way is used for every case.
 */
/** approach() from tests/alts.mjs, plus bonk targets with no `via` kicker: off the nearest kicker uphill of them. */
export function approachOf(f) {
  // a rail on a roof (BTR5 on BTD5): off the kicker of the gap onto that roof, then along the rail
  if (f.pts && typeof f.ref === 'string' && f.ref.startsWith('roof:')) {
    const g = L.GAPS.find((q) => q.onto === f.ref.slice(5));
    const k = g && L.KICKERS.find((q) => q.id === g.from);
    if (k) {
      const a = approach(k), b = f.pts[f.pts.length - 1];
      return { ...a, pts: [...a.pts.slice(0, 4), [f.pts[0][0], f.pts[0][1]], [b[0], b[1]], [b[0], b[1] + 25]], bonk: k, hit: (e) => e.type === 'grind' && e.rail === f.id };
    }
  }
  // a plain box with a snow ramp up to it (The Anvil): up the ramp and across its top, as a funbox
  if (f.kind === 'box' && !f.roofRide) {
    const ramp = L.RAMPS.find((q) => q.group === f.id || q.part === f.id);
    if (ramp) {
      const z0 = ramp.pz0;
      return { entry: [ramp.px, z0 - 3], h: 0, pts: [[ramp.px, z0 - 16], [ramp.px, z0 - 3], [f.c[0], f.c[1]], [f.c[0], f.c[1] + f.sz / 2 + 25]],
        hit: (e) => e.type === 'land' && e.surface === f.id, on: (r) => { const s = solidAt(r.x, r.z); return s && s.id === f.id && r.y > snowAt(r.x, r.z) + 0.3; } };
    }
  }
  if (f.at && !f.via) {
    // a target past the end of a rail (PLB1): off that rail's end
    const q = L.RAILS.find((rr) => { const e = rr.pts[rr.pts.length - 1]; return Math.abs(e[0] - f.at[0]) < 2 && f.at[1] - e[1] > 1 && f.at[1] - e[1] < 12; });
    if (q) return { ...approach(q), hit: (e) => e.type === 'bonk' && e.id === f.id };
    let best = null, bd = Infinity;
    for (const k of L.KICKERS) {
      const dz = f.at[1] - k.c[1], dx = Math.abs(f.at[0] - k.c[0]);
      if (dz < 2 || dz > 45 || dx > Math.max(6, dz * 0.35)) continue;
      const d = Math.hypot(dx * 2, dz);
      if (d < bd) { bd = d; best = k; }
    }
    if (!best) return { entry: f.at, pts: [], hit: () => false, none: `${f.id}: no kicker uphill of it` };
    return approach({ ...f, via: best.id });
  }
  return approach(f);
}

export function setup(feat) {
  const a = approachOf(feat.f);
  if (!a || a.none || !a.pts.length) return { a, why: a ? a.none || 'no approach' : 'no approach' };
  if (feat.line) { const su = lineSetup(feat, a); if (su.spawn) return su; }
  const cands = [];
  // zone themes Z3b: a feature on the Spine (line spurRight) is left for from the Spine itself; its samples are a set
  // of their own so the other features' starts do not move
  const ref = refOf(feat.f), onSpine = L.LINES.spurRight && L.LINES.spurRight.some((p) => Math.hypot(p[0] - ref[0], p[1] - ref[1]) < 3);
  for (const s of onSpine ? spineSamples() : samples()) {
    const ahead = a.entry[1] - s.z, across = Math.abs(a.entry[0] - s.x);
    const want = Math.max(30, 2.2 * across + 15);
    if (ahead < 18 || ahead > want + 80 || Math.abs(s.heading) > 1.2) continue;
    if (LINE_KICKS.some((k) => k.id !== feat.id && k.id !== feat.f.via && k.c[1] - s.z > -2 && k.c[1] - s.z < 30 && Math.abs(k.c[0] - s.x) < k.W / 2 + 2)) continue;
    cands.push({ s, cost: Math.abs(ahead - want) + across * 0.5 });
  }
  cands.sort((p, q) => p.cost - q.cost);
  const tries = [];
  for (const c of cands) if (tries.length < 4 && tries.every((t) => Math.hypot(t.x - c.s.x, t.z - c.s.z) > 15)) tries.push(c.s);
  if (!tries.length) return { a, why: 'no line point before it' };
  let fallback = null;
  for (const s of tries) {
    const su = { a, spawn: { x: s.x, z: s.z, heading: s.heading }, lineSpeed: s.speed, lineFrom: s.line };
    const o = rideCase(feat, su, { follow: 0.5, pop: feat.kind === 'bonk' ? 'gold' : 'none' });
    su.before = o.before;
    if (o.reached && !o.before.length && !o.crashes.some((c) => c.phase === 'approach')) return su;
    if (o.reached && !fallback) fallback = su;
  }
  return fallback || { a, why: `not reached from ${tries.length} line points (${[...new Set(tries.map((s) => s.line))].join(', ')})` };
}

const fix = (v, n = 2) => (v === null || v === undefined || !Number.isFinite(v) ? v : +v.toFixed(n));

/**
 * One ride. `speed` a key of SPEEDS, `off` metres to the right of the approach (negative: left), `pop`:
 *   'none'  the autopilot rides it as the idle rider does (kickers roll off the lip, rails run to their end);
 *   'gold'  a tap in the feature's gold zone (a kicker's chevrons, a rail's last part): a PERFECT POP;
 *   'early' a tap 0.3 s before the kicker's lip, or halfway along a rail.
 */
export function rideCase(feat, su, { speed = 'line', off = 0, pop = 'none', follow = 6, beforeLine = [] } = {}) {
  const { a, spawn } = su;
  const f = feat.f, h = su.h ?? a.h ?? 0;
  const ox = Math.cos(h) * off, oz = -Math.sin(h) * off; // to the rider's right (+x when heading down +z)
  const start = { x: spawn.x + ox, z: spawn.z + oz, heading: spawn.heading };
  const r = createRider({ spawn: start });
  const v0 = Math.min(RIDE.SPEED_MAX, Math.max(RIDE.SPEED_MIN, su.lineSpeed * SPEEDS[speed]));
  r.speed = v0;
  // copies of the points: the autopilot keeps the arrays it is given, and they are shifted below
  let ap = su.lineName ? createAutopilot({ line: L.LINES[su.lineName].map((p) => [p[0], p[1]]), runOn: true })
    : createAutopilot({ line: [[spawn.x, spawn.z], ...a.pts.map((p) => [p[0], p[1]])], runOn: !a.end });
  // shift the whole pursuit line sideways (lengths unchanged); the autopilot's own rail lead-ins move with it
  for (const p of ap.line) { p[0] += ox; p[1] += oz; }
  const entry = [a.entry[0] + ox, a.entry[1] + oz];
  const dir = [Math.sin(h), Math.cos(h)];
  const kick = f.c && f.L ? f : a.bonk || null; // the kicker a ride launches from (a bonk's `via`)
  const out = {
    id: feat.id, kind: feat.kind, alt: feat.alt, speed, off, pop, v0: fix(v0),
    beforeLine, reached: false, launched: false, takeoff: null, air: null, land: null, rail: null, exit: null,
    speedIn: null, speedOut: null, before: [], crashes: [], respawns: [], next: null, problems: [],
  };
  let seen = 0, t = 0, hitT = -1, exit = null, popped = false, onRail = null, crossed = false, passed = false, rejoined = false, nextHit = null;
  // the far end of the feature along the hill (a rail's last point, a kicker's lip, a box's far side)
  const reachZ = Math.max(entry[1], ...(f.pts ? f.pts.map((p) => p[1] + oz) : []), f.c ? f.c[1] + (f.sz || 0) / 2 + oz : -Infinity, f.at ? f.at[1] + oz : -Infinity, f.pz1 ?? -Infinity);
  const path = [];
  const tMax = 30;
  for (; t < tMax; t += DT) {
    const inp = ap.input(r);
    let doPop = false;
    if (!popped && pop !== 'none' && r.mode !== MODE.AIR) {
      if (kick && r.mode === MODE.RIDE && hitT < 0) {
        const zone = popZoneAt(r.x, r.z);
        if (pop === 'gold' && zone && zone.id === kick.id) doPop = true;
        // the last 0.1 s before the lip
        if (pop === 'gold-late' && zone && zone.id === kick.id && kickLipDist(kick, r.x, r.z) < Math.max(0.4, 0.1 * r.speed)) doPop = true;
        if (pop === 'early') {
          // the time to the lip at the speed now: tap 0.3 s before it
          const lipD = kickLipDist(kick, r.x, r.z);
          if (lipD !== null && lipD > 0 && lipD / Math.max(r.speed, 1) < 0.3) doPop = true;
        }
      }
      if (r.mode === MODE.GRIND && r.grind && r.grind.kind === 'rail' && r.grind.q.id === feat.id) {
        if (pop === 'gold' && r.railZone) doPop = true;
        if (pop === 'early' && r.grind.s !== undefined && r.grind.q.length && progressOnRail(r) > 0.5) doPop = true;
      }
      if (doPop) popped = true;
    }
    r.step(DT, { ...inp, pop: !!inp.pop || doPop });
    if (!crossed && (r.x - entry[0]) * dir[0] + (r.z - entry[1]) * dir[1] >= 0) { crossed = true; out.speedIn = fix(r.speed); }
    // past the feature with no hit: what launches the rider from here on is not "in the way"
    if (!passed && hitT < 0 && r.z > reachZ + 3) passed = true;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (hitT < 0 && a.hit(e)) { hitT = t; out.reached = true; }
      if (e.type === 'takeoff') {
        if (hitT < 0 && !passed && e.from && groupOf(e.from) !== groupOf(feat.id) && !(kick && e.from === kick.id)) out.before.push(e.from);
        if ((e.from === feat.id || (kick && e.from === kick.id)) && !out.takeoff) {
          out.launched = true;
          out.takeoff = { kind: e.kind, speed: fix(e.speed), vy: fix(e.vy), predicted: fix(e.air), lands: e.lands };
          if (out.speedIn === null) out.speedIn = fix(e.speed);
        }
      }
      if (e.type === 'grind') {
        if (e.rail === feat.id || groupOf(e.rail) === groupOf(feat.id)) { if (!onRail) onRail = out.rail = { enter: fix(e.speed), how: e.how, t0: fix(t) }; }
        else if (hitT < 0 && !passed) out.before.push(e.rail);
        else if (!out.land && out.launched) out.landOn = e.rail; // landed onto another rail from our air
      }
      if (e.type === 'grind-end' && onRail && (e.rail === feat.id || groupOf(e.rail) === groupOf(feat.id))) {
        onRail.how = e.how; onRail.time = fix(e.time); onRail.exit = fix(r.speed);
      }
      // a pop on a kicker's run-up that comes down on the same kicker before its lip: the rider then rolls off the lip
      if (e.type === 'land' && kick && !out.land && out.launched && kickLipDist(kick, r.x, r.z) !== null && kickLipDist(kick, r.x, r.z) > 0.3) {
        out.rampHop = { at: fix(r.z, 1), air: fix(e.airTime) };
        out.launched = false; out.takeoff = null; hitT = -1; out.reached = false;
        continue;
      }
      if (e.type === 'land' && hitT >= 0 && !out.land) {
        const slope = slopeAlong(r.x, r.z, r.heading, 1.5) / DEG;
        out.air = fix(e.airTime);
        out.land = { x: fix(r.x, 1), z: fix(r.z, 1), surface: e.surface, rail: !!e.rail, grade: e.grade, slope: fix(slope, 1), speed: fix(e.speed), from: e.from };
        if (kick && kick.land) out.land.zone = r.z < kick.land[0] ? 'short' : r.z > kick.land[1] ? 'long' : 'in';
      }
      if (exit && !nextHit && ((e.type === 'takeoff' && (e.from || e.kind === 'hop-on')) || e.type === 'grind' || (e.type === 'tow' && e.phase === 'on'))) nextHit = { s: t - exit.t, id: e.from || e.rail || e.tow || 'rail' };
      if (e.type === 'respawn') out.respawns.push(e.reason);
      // a contour wall (a quarter, bank or pipe wall: `id`, kind 'carve' or 'lip') is ridden, not crashed into
      if (e.type === 'wall' && e.id) {
        if (groupOf(e.id) === groupOf(feat.id)) { out.wallRide = e.kind; if (hitT < 0) { hitT = t; out.reached = true; } if (e.kind === 'lip') out.launched = true; }
        continue;
      }
      if (e.type === 'wall' && !e.snow) out.crashes.push({ solid: e.solid, air: !!e.air, x: fix(r.x, 1), z: fix(r.z, 1), phase: hitT < 0 ? 'approach' : exit ? 'after' : 'hit' });
    }
    if (hitT < 0 && a.on && a.on(r)) { hitT = t; out.reached = true; }
    const busy = r.mode !== MODE.RIDE || (a.on && a.on(r));
    if (hitT >= 0 && !exit && !busy && (out.land || out.rail || a.on || (!out.launched && !kick))) {
      exit = { x: r.x, z: r.z, speed: r.speed, heading: r.heading, t };
      out.exit = { x: fix(r.x, 1), z: fix(r.z, 1), t: fix(t - hitT) };
      out.speedOut = fix(r.speed);
    }
    if (out.respawns.length) break;
    if (exit) {
      // after the hit a player steers back to the line they left (alternatives merge back into their line)
      // (round 2 N4: or into the Glade or the Gut, when the exit is within 25 m of one's own stretch, pz 146 to 492, or
      // the feature is on one of them: a player who lands beside the tree run rides on down it, not across its forest)
      if (!rejoined && (su.lineFrom || su.lineName)) {
        const near = (n) => Math.min(...L.LINES[n].filter((p) => p[1] > 146 && p[1] < 492).map((p) => Math.hypot(p[0] - r.x, p[1] - r.z)));
        const route = ['glade', 'gut'].filter((n) => n === su.lineName || (!su.lineName && near(n) < 25)).sort((p, q) => near(p) - near(q))[0];
        if (route || !su.lineName) { rejoined = true; ap = createAutopilot({ line: route || su.lineFrom }); }
      }
      if (Math.floor(t * 20) !== Math.floor((t - DT) * 20)) path.push([r.x, r.z, t - exit.t]);
      if (t - exit.t > follow || r.run.finished) break;
    }
  }
  out.t = fix(t);
  if (exit && !out.respawns.length) {
    // the next hit: the first one the rider actually takes riding on, or the nearest feature ahead in the 19 degree
    // cone (FABLE-REVIEW 1.2, a player's choice), whichever comes first
    const [s, id] = bestNext(f, exit, path);
    out.next = nextHit && nextHit.s < s ? { s: fix(nextHit.s), id: nextHit.id } : { s: fix(s), id };
  }
  diagnose(feat, out);
  return out;
}

// distance along the kicker's run-in to its lip (positive before the lip), or null off its width
function kickLipDist(k, x, z) {
  const s = L.kickerSpan(k), h = (k.rot || 0) * DEG;
  const dx = x - k.c[0], dz = z - k.c[1];
  const along = dx * Math.sin(h) + dz * Math.cos(h), across = dx * Math.cos(h) - dz * Math.sin(h);
  if (Math.abs(across) > k.W / 2 + 1) return null;
  return (s.lip - k.c[1]) - along;
}
function progressOnRail(r) { const g = r.grind; return g.dir > 0 ? g.s / g.q.length : 1 - g.s / g.q.length; }

// take-offs that land on a rail or a box by design: [take-off, what it lands on]
const DESIGNED_LANDS = [['K0', 'P1'], // the Pipe lip throws onto the first concrete pipe (Scrap Garden)
  // stage N3 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3, 4.4): kicker-to-rail transfers, each rail on its kicker's flight
  ['CTK0', 'CTR9'], ['CTK6', 'CTR11'], ['YDK4', 'YDR9'], ['YDK5', 'YDR8'], ['BTK4', 'BTR10']];
// flat landings kept on purpose (tests/conflict.test.mjs FLAT_OK, with its reasons)
const FLAT_OK = ['WAK1', 'YDK3', 'TRQL', 'TRQR', 'TRB0', 'LUB1', 'LUB2', 'LUB3', 'LUB4'];

/** The problems a player would call broken, each { cause, what }. */
export function diagnose(feat, o) {
  const P = (cause, what) => o.problems.push({ cause, what });
  const wantsLaunch = ['kicker', 'quarter', 'spine', 'wall'].includes(feat.kind) && feat.kind !== 'wall';
  const extra = [...new Set(o.before)].filter((id) => !(o.beforeLine || []).includes(id));
  if (extra.length) P('conflict-before', `${o.off ? `${o.off} m off the line, ` : ''}${o.speed !== 'line' ? `at ${o.speed} speed, ` : ''}launched or grabbed by ${extra.join(', ')} before reaching it`);
  if (!o.reached) { P('unreached', `never reached (rider stopped at ${o.exit ? 'exit' : 'its approach'})`); }
  if (o.respawns.length) P('respawn', `respawned (${o.respawns.join(', ')})`);
  const crashes = o.crashes.filter((c) => !c.air && c.phase !== 'after');
  if (crashes.length) P('crash', `ran into ${[...new Set(crashes.map((c) => c.solid))].join(', ')} (${crashes[0].phase === 'approach' ? 'on the way to it' : 'riding it'})`);
  const after = o.crashes.filter((c) => !c.air && c.phase === 'after');
  if (after.length) P('crash-after', `ran into ${[...new Set(after.map((c) => c.solid))].join(', ')} steering back to the line`);
  if (o.rampHop) P('ramp-hop', `the pop came down on its own run-up at pz ${o.rampHop.at} (${o.rampHop.air} s), then rolled off the lip`);
  if (o.crashes.some((c) => c.air)) P('air-crash', `hit ${[...new Set(o.crashes.filter((c) => c.air).map((c) => c.solid))].join(', ')} in the air`);
  if (!o.reached) return;
  if (wantsLaunch && !o.launched && !o.wallRide) P('no-launch', 'reached but never left its lip');
  if (o.air !== null && o.air > LIMITS.AIR_MAX) P('long-air', `${o.air} s in the air`);
  if (o.land) {
    const designedLand = DESIGNED_LANDS.some(([a, b]) => a === feat.id && b === o.land.surface);
    if (o.land.rail && !['rail', 'box', 'wall'].includes(feat.kind) && !designedLand && !L.GAPS.some((g) => g.from === feat.id && g.to === o.land.surface)) P('land-on-rail', `landed on a rail (${o.land.surface})`);
    else if (o.land.surface !== 'snow' && !designedLand && groupOf(o.land.surface) !== groupOf(feat.id) && !(BY_ID[o.land.surface] && BY_ID[o.land.surface].roofRide)
      && !(feat.f.gapTo === o.land.surface) && !L.GAPS.some((g) => g.from === feat.id && (g.to === o.land.surface || g.onto === o.land.surface))) P('land-on-feature', `landed on ${o.land.surface}`);
    if (o.air >= LIMITS.FLAT_AIR && o.land.slope < LIMITS.FLAT_DEG && o.land.surface === 'snow' && !inGarden(o.land.x, o.land.z) && !FLAT_OK.includes(o.takeoff ? feat.id : '')) P('flat-landing', `${o.air} s air onto ${o.land.slope} degrees (${o.land.grade})`);
    if (o.land.zone === 'short') P('short', `landed short of the landing (pz ${o.land.z})`);
    if (o.land.zone === 'long') P('overshoot', `landed past the landing (pz ${o.land.z})`);
  }
  if (feat.kind === 'rail' && !o.rail) P('no-rail', 'reached but never on the rail');
  if (o.speedOut !== null && o.speedOut < LIMITS.SLOW_OUT && !inGarden(o.exit.x, o.exit.z)) P('slow-out', `left at ${(o.speedOut * 3.6).toFixed(0)} km/h`);
  if (o.next && o.next.s > LIMITS.NEXT_MAX + 1) P('dead-after', `${o.next.s} s to the next hit (${o.next.id})`);
  else if (o.next && o.next.s > LIMITS.NEXT_MAX) P('dead-marginal', `${o.next.s} s to the next hit (${o.next.id})`);
}

/** The whole matrix of cases: every feature x speed x offset with no pop; kickers and rails also popped. */
export function cases() {
  const out = [];
  for (const feat of features()) {
    // a bonk target is hit from the air off its kicker, so its rides pop in the gold zone
    for (const speed of Object.keys(SPEEDS)) for (const off of OFFSETS) out.push({ id: feat.id, speed, off, pop: feat.kind === 'bonk' ? 'gold' : 'none' });
    if (feat.kind === 'kicker') for (const pop of ['gold', 'gold-late', 'early']) out.push({ id: feat.id, speed: 'line', off: 0, pop });
    if (feat.kind === 'rail') for (const pop of ['gold', 'early']) out.push({ id: feat.id, speed: 'line', off: 0, pop });
  }
  return out;
}

const SETUPS = new Map();
export function runCase(c) {
  const feat = features().find((q) => q.id === c.id);
  if (!feat) throw new Error(`no feature ${c.id}`);
  if (!SETUPS.has(c.id)) SETUPS.set(c.id, setup(feat));
  const su = SETUPS.get(c.id);
  if (!su.spawn) {
    // the Scrap Garden's gap targets and props are ridden by tests/acceptance.test.mjs's scripted approaches
    const garden = feat.f.zone === 'garden';
    return { id: c.id, kind: feat.kind, alt: feat.alt, speed: c.speed, off: c.off, pop: c.pop, problems: [{ cause: garden ? 'garden-scripted' : 'no-approach', what: garden ? `${su.why}; ridden by acceptance.test.mjs` : su.why }] };
  }
  const o = rideCase(feat, su, { ...c, beforeLine: su.before });
  o.lineSpeed = fix(su.lineSpeed);
  o.lineFrom = su.lineFrom;
  o.onLine = feat.line;
  return o;
}
