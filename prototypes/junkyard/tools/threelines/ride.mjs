// THREE LINES, PLAN 9.4: the ride checks (a helper for tests/threeLinesRide.test.mjs and the PR tables). Needs process.env.JJ_MAP = 'threelines'.
//   takeoffRide(id, vReal)  the passive autopilot rides the kicker's own line into it, the kicker's design speed set to vReal (real m/s): the run-in governor
//                           brings the rider to it as it does at the pack speed. Records the take-off, the flight and the landing, then 3 s of riding away.
//   reference(k, vReal)     the pack's flight model (Shredders: g = 10, horizontal drag 0.01914 v^2, no lift) from the pack's launch point and angle over
//                           the built ground: ballistic_landing_game recomputed at any speed (tests/threeLinesFlight.test.mjs holds it to the pack's table).
import * as L from '../../src/park/layout.js';
import { createRider, GOV_ZONES } from '../../src/sim/rider.js';
import { createAutopilot } from '../../src/sim/autopilot.js';
import { groundAt } from '../../src/park/terrain.js';
import { ADAPT } from '../../src/park/layout/threelines/adapt.js';
import { PARAMS } from '../../src/park/layout/threelines/index.js';

const DT = 1 / 120, DEG = Math.PI / 180;
const arc = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; };

/** Shredders' flight: real speed v, g 10, drag k v^2 on the horizontal, from the kicker's launch point along its heading; horizontal distance to touchdown on the built ground. */
export function reference(k, vReal, g = 10) {
  const r = k.rot * DEG, sx = Math.sin(r), sz = Math.cos(r), th = k.lip * DEG;
  let vh = vReal * Math.cos(th), vy = vReal * Math.sin(th), d = 0, y = k.lipY, t = 0;
  const dt = 1 / 1000;
  while (t < 10) {
    vh /= 1 + PARAMS.airDrag * vh * dt;
    const nvy = vy - g * dt; y += (vy + nvy) * 0.5 * dt; vy = nvy; d += vh * dt; t += dt;
    if (d > 0.3 && y <= groundAt(k.c[0] + sx * d, k.c[1] + sz * d)) return { dist: d, air: t };
  }
  return null;
}

/** Starts `before` m up the line; if the rider leaves the ground before the kicker (a start on the previous feature's steep landing), it starts closer. */
export function takeoffRide(id, vReal, opts = {}) {
  let o = null;
  const k = L.KICKERS.find((q) => q.id === id);
  // (a line kicker's guide runs on its axis from 8 m before its foot: the start is on it)
  // a start counts when the rider leaves from this kicker's launch point (within 1.5 m): not from another feature first, nor off the ramp's side or
  // before its lip because it came onto the ramp at an angle
  const good = (q) => q.took && q.took.from === id && Math.hypot(q.took.x - k.c[0], q.took.z - k.c[1]) < 1.5;
  for (const before of opts.before ? [opts.before] : [Math.min(28, k.L + 8), 28, 22, 17]) {
    o = takeoffRide1(id, vReal, { ...opts, before });
    if (!good(o)) continue;
    // the start speed is corrected (up to 3 times) until the take-off is within 0.3 m/s of the set speed: the run-in governor only pushes on a tall
    // kicker, and a short run from a start on the slope may not bring the rider up to it
    let v0 = vReal;
    for (let i = 0; i < 3 && Math.abs(o.took.vReal - vReal) > 0.3; i++) {
      v0 += vReal - o.took.vReal;
      const o2 = takeoffRide1(id, vReal, { ...opts, before, v0 });
      if (!good(o2)) break;
      o = o2;
    }
    return o;
  }
  return o;
}
function takeoffRide1(id, vReal, { before = 28, side = 0, passive = false, pop = false, after: afterT = 3, v0 = vReal, onAxis = false, charge = false } = {}) {
  const k = L.KICKERS.find((q) => q.id === id);
  const gz = GOV_ZONES.find((g) => g.id === id);
  const keep = [k.v, gz.v];
  k.v = gz.v = vReal * ADAPT.SPEED_FACTOR;
  try {
    const pts = L.LINES[k.line], S = arc(pts);
    let bi = 0, bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - k.c[0], p[1] - k.c[1]); if (d < bd) { bd = d; bi = i; } });
    let si = bi; while (si > 0 && S[bi] - S[si] < before) si--;
    const p1 = pts[si + 1], h = Math.atan2(p1[0] - pts[si][0], p1[1] - pts[si][1]);
    // side: metres to the right of the line (PLAN 9.4 safety: a rider who misses by 1.5 m), ridden straight with no input when passive
    // onAxis (a neighbour kicker off the line): straight up its own axis from `before` m behind the launch point, ridden passively
    const kr = k.rot * DEG, p0 = onAxis ? [k.c[0] - Math.sin(kr) * before, k.c[1] - Math.cos(kr) * before] : [pts[si][0] + Math.cos(h) * side, pts[si][1] - Math.sin(h) * side];
    const r = createRider({ spawn: { x: p0[0], z: p0[1], y: groundAt(p0[0], p0[1]), heading: passive || onAxis ? kr : h } });
    r.speed = v0 * ADAPT.SPEED_FACTOR;
    // pop: a tap within 2 m of the launch point (PLAN 2.1: the fallen tree is reached with a tap)
    let popped = false;
    const ap = createAutopilot({ line: k.line, pops: pop ? (q) => { if (!popped && q.mode === 'RIDE' && Math.hypot(q.x - k.c[0], q.z - k.c[1]) < 2) { popped = true; return true; } return false; } : undefined });
    let t = 0, seen = 0, took = null, land = null, after = null, prev = null; const grinds = [];
    while (t < 20) {
      prev = { x: r.x, y: r.y, z: r.z, speed: r.speedNow };
      // no steering in the air (the pack's flights have none): the autopilot steers on the ground only
      const inp = passive || onAxis ? { steer: 0 } : ap.input(r); if (r.mode === 'AIR') inp.steer = 0;
      // charge: a charged pop (PLAN 7.1): the duck held from 10 m before the launch point, released 1.5 m before it
      if (charge && r.mode === 'RIDE' && !popped) {
        const d = Math.hypot(r.x - k.c[0], r.z - k.c[1]);
        if (d <= 1.5) { inp.release = 'down'; popped = true; } else if (d < 10) inp.pressDir = 'down';
      }
      r.step(DT, inp); t += DT;
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        // the first take-off from this kicker (a terrain hop on the way, from null, is not it; another kicker first is reported)
        if (e.type === 'takeoff' && !took && e.from && e.from !== id) { took = { wrong: e.from }; }
        if (e.type === 'takeoff' && !took && e.from === id) took = { from: e.from, x: prev.x, y: prev.y, z: prev.z, v: Math.hypot(r.vx, r.vy, r.vz), vReal: Math.hypot(r.vx, r.vy, r.vz) / ADAPT.SPEED_FACTOR, t };
        if (e.type === 'land' && took && !land) land = { x: e.x, z: e.z, grade: e.grade, air: e.airTime, airReal: e.airTime * ADAPT.SPEED_FACTOR, t, surface: e.surface ?? null, rail: e.rail ? e.surface : null };
        if (e.type === 'respawn') after = after || { respawn: e.reason };
        if (e.type === 'grind') grinds.push({ rail: e.rail, t, vReal: r.speedNow / ADAPT.SPEED_FACTOR });
        if (e.type === 'grind-end' && grinds.length) Object.assign(grinds[grinds.length - 1], { tEnd: t, vEndReal: r.speedNow / ADAPT.SPEED_FACTOR, endEvt: e.reason ?? e.why ?? null, x: r.x, z: r.z });
      }
      if (land && t > land.t + (passive ? 6 : afterT)) break;
    }
    const out = { id, vReal, before, grinds, popped, end: { mode: r.mode, speedReal: r.speedNow / ADAPT.SPEED_FACTOR, y: r.y, ground: groundAt(r.x, r.z), respawned: r.events.some((e) => e.type === 'respawn') }, took: took && took.from === id ? took : took ? { wrong: took.wrong } : null, land };
    if (took && took.from === id && land) {
      const sx = Math.sin(k.rot * DEG), sz = Math.cos(k.rot * DEG);
      out.dist = (land.x - k.c[0]) * sx + (land.z - k.c[1]) * sz; // from the launch point, along the heading, as the pack measures
      out.ref = reference(k, took.vReal);
      out.refDesign = reference(k, vReal);
      out.rideAway = { mode: r.mode, speedReal: r.speedNow / ADAPT.SPEED_FACTOR, respawn: after?.respawn || null };
    }
    return out;
  } finally { k.v = keep[0]; gz.v = keep[1]; }
}

/** PLAN 9.4, Peak Park whole line: the passive autopilot from the Peak Park start (the mission spawn, 159 m above TP0) with one tap, at the lip of Jump
 *  Takeoff 03 Small (1) (the ghost's tap onto the fallen tree). Returns the time and speed at each TraversalPoint (s along the line, from TP0) and the
 *  features met in order: kicker take-offs by id, rails by id, and terrain air (drop-in, terrain kicker, knuckle) by where it took off. */
export function peakLine({ taps = ['PEAK-go7759'], maxT = 200, lookAhead = 10, gain = 2.0 } = {}) {
  const pts = L.LINES.peak, S = arc(pts), S0 = 12 + 159; // the line from the hub: 12 m of pad, 159 m of pre-roll to TP0
  const sp = L.SPAWNS.find((q) => q.line === 'peak');
  const r = createRider({ spawn: sp });
  const tapAt = taps.map((id) => L.KICKERS.find((k) => k.id === id));
  const done = new Set();
  const ap = createAutopilot({ line: 'peak', lookAhead, gain, pops: (q) => { for (const k of tapAt) if (!done.has(k.id) && q.mode === 'RIDE' && Math.hypot(q.x - k.c[0], q.z - k.c[1]) < 2) { done.add(k.id); return true; } return false; } });
  let t = 0, seen = 0, bi = 0, sNow = -S0;
  const tps = {}, events = [], trace = [];
  while (t < maxT) {
    r.step(DT, ap.input(r)); t += DT;
    // progress along the line: the nearest point within 40 points ahead of the last (never back)
    let bd = 1e9, bj = bi; for (let i = bi; i < Math.min(pts.length, bi + 40); i++) { const d = Math.hypot(pts[i][0] - r.x, pts[i][1] - r.z); if (d < bd) { bd = d; bj = i; } }
    bi = bj; const s = S[bi] - S0;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && e.kind !== 'hop-on') events.push({ type: 'air', from: e.from, s, t, vReal: hyp3(r) / ADAPT.SPEED_FACTOR, kind: e.kind });
      if (e.type === 'grind') events.push({ type: 'rail', from: e.rail, s, t, vReal: r.speedNow / ADAPT.SPEED_FACTOR });
      if (e.type === 'land' && events.length) Object.assign(events[events.length - 1], { airReal: e.rail ? null : e.airTime * ADAPT.SPEED_FACTOR, landS: s });
      if (e.type === 'respawn') events.push({ type: 'respawn', s, t, why: e.reason });
      if (e.type === 'lift') events.push({ type: 'lift', s, t });
    }
    if (Math.floor(t * 2) !== Math.floor((t - DT) * 2)) trace.push([+t.toFixed(1), +s.toFixed(1), +(r.speedNow / ADAPT.SPEED_FACTOR).toFixed(2), r.mode]);
    // the TraversalPoints: time (real seconds from the start) and 3-D speed (real) where the rider first passes each one's s
    for (const [n, sT] of TP_S) if (!tps[n] && s >= sT) tps[n] = { t: t * ADAPT.SPEED_FACTOR, vReal: (r.mode === 'RIDE' ? r.speedNow : hyp3(r)) / ADAPT.SPEED_FACTOR, mode: r.mode };
    sNow = s;
    if (events.some((e) => e.type === 'lift')) break;
  }
  return { events, trace, t, sEnd: sNow, tps };
}
const hyp3 = (r) => Math.hypot(r.vx, r.vy, r.vz);
// line/timing.json checkpoints: s (m from TP0) and the ghost's time (s from TP0) and speed (m/s)
export const PEAK_TP = { TP0: [-0.147, -0.005, 17.546], TP1: [177.853, 12.019, 19.001], TP2: [267.603, 17.949, 19.539], TP3: [382.603, 25.068, 18.152], TP4: [547.353, 38.325, 12.475], TP5: [708.603, 48.788, 19.82], TP6: [787.353, 54.63, 22.349] };
const TP_S = Object.entries(PEAK_TP).map(([n, v]) => [n, v[0]]);

/** Shredders' rail law along a built rail's chain from its first point (real units: g 10, mu 0.04, the ground's drag): the exit speed for an entry speed. */
export function railReference(id, vReal, { g = 10, mu = 0.04, k = 0.004786, from = 0 } = {}) {
  const q = L.RAILS.find((r) => r.id === id), P = q.pts;
  let v = vReal, skip = from; // (from: plan metres along the chain where the rider locked)
  for (let i = 1; i < P.length; i++) {
    const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], dy = P[i][2] - P[i - 1][2], l = Math.hypot(dx, dy, dz), lh = Math.hypot(dx, dz);
    const sin = -dy / l, cos = lh / l, s0 = Math.min(l, Math.max(0, skip) * l / (lh || 1)); skip -= lh;
    for (let s = s0; s < l; s += 0.01) { const a = g * (sin - mu * cos) - k * v * v; v = Math.sqrt(Math.max(0, v * v + 2 * a * 0.01)); }
  }
  return v;
}

/** PLAN 9.4, each rail: the rider on the rail's own axis from `before` m ahead of its first point, at vReal, no steering; a neighbour (left to the player by the
 *  automatic hop-on) is ollied onto with a tap `tap` m before the entry. Every rail ridden in the chain is recorded (a rail that hands over to the
 *  next, as Maple Acres' stair rail 136 into 134): its lock speed, how far from its first point it locked, its exit speed and the Shredders reference. */
export function railRide(id, vReal, opts = {}) {
  if (!opts.tap) return railRide1(id, vReal, opts);
  // a neighbour is ollied onto (no automatic hop-on, as in Shredders): the player's timing is the tap distance before the entry that locks nearest its start
  let best = null;
  for (const d of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const o = railRide1(id, vReal, { ...opts, tap: d });
    if (o.own && (!best || o.own.atEntry < best.own.atEntry)) best = o;
  }
  return best || railRide1(id, vReal, { ...opts, tap: 3 });
}
function railRide1(id, vReal, { before = 10, tap = false } = {}) {
  const q = L.RAILS.find((r) => r.id === id), P = q.pts, a = P[0], b = P[1];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
  const x0 = a[0] - ux * before, z0 = a[1] - uz * before;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: Math.atan2(ux, uz) } });
  r.speed = vReal * ADAPT.SPEED_FACTOR;
  let t = 0, seen = 0, tapped = false, done = false;
  const rails = [];
  while (t < 15 && !done) {
    const pop = tap && !tapped && r.mode === 'RIDE' && Math.hypot(r.x - a[0], r.z - a[1]) < tap ? (tapped = true) : false;
    r.step(DT, { steer: 0, pop }); t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'grind') { const g = L.RAILS.find((o) => o.id === e.rail); rails.push({ rail: e.rail, vIn: r.speedNow / ADAPT.SPEED_FACTOR, atEntry: Math.hypot(r.x - g.pts[0][0], r.z - g.pts[0][1]), t }); }
      if (e.type === 'grind-end' && rails.length) {
        const g = rails[rails.length - 1], G = L.RAILS.find((o) => o.id === g.rail).pts;
        Object.assign(g, { vOut: r.speedNow / ADAPT.SPEED_FACTOR, how: e.how, toExit: Math.hypot(r.x - G[G.length - 1][0], r.z - G[G.length - 1][1]), ref: railReference(g.rail, g.vIn, { from: g.atEntry }) });
      }
      if (e.type === 'land' && !e.rail && rails.length) done = true;
    }
  }
  return { id, vReal, rails, own: rails.find((g) => g.rail === id) || null };
}

/** PLAN 9.4, Maple Acres whole line: the autopilot from the hub (no taps) to the lift gate. Returns each feature met (kicker take-offs and rails by id,
 *  terrain air by where it took off), with real seconds from the start, and the lift time. */
export const mapleLine = (o) => lineRide('maple', o);
/** Any line from the hub, the autopilot with no taps: features met in order, real seconds from the start. */
export function lineRide(line, { maxT = 70, until = null } = {}) {
  const sp = L.SPAWNS.find((q) => q.line === line);
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line, railPops: true });
  // a line feature with no take-off or rail (stairs, a wallride: ROOFS) is met when the rider comes within 3 m of its built footprint
  const boxes = (L.ROOFS || []).filter((q) => String(q.id).startsWith(line.toUpperCase() + '-')).reduce((m, q) => {
    const id = String(q.id).split('.')[0], b = m[id] || (m[id] = [1e9, 1e9, -1e9, -1e9]);
    for (let i = 0; i < q.tri.length; i += 3) { b[0] = Math.min(b[0], q.tri[i]); b[1] = Math.min(b[1], q.tri[i + 2]); b[2] = Math.max(b[2], q.tri[i]); b[3] = Math.max(b[3], q.tri[i + 2]); }
    return m;
  }, {});
  const passed = new Set();
  let t = 0, seen = 0, lift = null;
  const events = [];
  while (t < maxT && !lift) {
    // (linearTurn: this autopilot's gain was set on the plain turn rate; PARAMS.turn's extra at a hard steer is the player's, measured in tools/threelines/feel.mjs)
    const inp = ap.input(r); inp.linearTurn = true;
    r.step(DT, inp); t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen], tr = t * ADAPT.SPEED_FACTOR, v = (r.mode === 'RIDE' ? r.speedNow : hyp3(r)) / ADAPT.SPEED_FACTOR;
      if (e.type === 'grind') events.push({ type: 'rail', id: e.rail, t: tr, vReal: r.speedNow / ADAPT.SPEED_FACTOR, x: r.x, z: r.z });
      if (e.type === 'takeoff' && e.from && e.kind !== 'rail-end') events.push({ type: 'air', id: e.from, t: tr, vReal: v, x: r.x, z: r.z });
      if (e.type === 'takeoff' && !e.from && e.kind === 'lip') events.push({ type: 'terrain', t: tr, vReal: v, x: r.x, z: r.z });
      if (e.type === 'land' && events.length && events[events.length - 1].type !== 'rail' && events[events.length - 1].airReal === undefined && !e.rail) events[events.length - 1].airReal = e.airTime * ADAPT.SPEED_FACTOR;
      if (e.type === 'respawn') events.push({ type: 'respawn', t: tr, why: e.reason });
      if (e.type === 'lift') lift = { t: tr };
    }
    for (const [id, b] of Object.entries(boxes)) if (!passed.has(id) && r.x > b[0] - 3 && r.x < b[2] + 3 && r.z > b[1] - 3 && r.z < b[3] + 3) { passed.add(id); events.push({ type: 'pass', id, t: t * ADAPT.SPEED_FACTOR, vReal: r.speedNow / ADAPT.SPEED_FACTOR, x: r.x, z: r.z }); }
    if (!lift && Math.hypot(r.x, r.z) < 3 && t > 10) lift = { t: t * ADAPT.SPEED_FACTOR, by: 'back at the hub' };
    if (until && events.some((e) => e.id === until)) { if (!r.__u) r.__u = t; else if (t - r.__u > 4) break; }
  }
  return { events, lift, end: { t: t * ADAPT.SPEED_FACTOR, x: r.x, z: r.z, mode: r.mode, vReal: r.speedNow / ADAPT.SPEED_FACTOR } };
}
