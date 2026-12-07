// Rail lock-on and transfer audit for FROZEN WOOD (PLAN C7b, the owner's rule): every rail lockable, the nearest rail wins, a rider that is off rides snow, rails transfer, a lock is
// held across joint gaps. The chains, their gaps and the 31 transfer pairs come from feature_spec.json (not from the build); the sim is the game's own rider (src/sim/rider.js).
// Needs process.env.JJ_MAP = 'frozenwood' before this is imported.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRider } from '../src/sim/rider.js';
import { groundAt } from '../src/park/terrain.js';
import { hfAt } from '../src/park/heightfield.js';
import { RAILS_Q, railAt, nearestOnRail } from '../src/sim/railQuery.js';
import { AIR, GRIND } from '../src/config.js';

const SPEC = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../src/park/layout/frozenwood/data/feature_spec.json.gz', import.meta.url))));
const FR = SPEC.frame, hyp = Math.hypot, DT = 1 / 120;
/** World (x, y, z) to the map frame [px, py, pz] (the spec's own formula). */
const toMap = (w) => [-(w[0] - FR.origin_xz[0]), w[1] - FR.y0, -(w[2] - FR.origin_xz[1])];
/** The capture radii of the engine: the air lock window plus the air magnet's reach (measured below by the calibration test), and the ground hop-on's side. */
export const CAPTURE = { air: 0.9, ground: GRIND.HOP_ON_SIDE, window: AIR.RAIL_LOCK_SIDE };
export const GAP_MAX = 0.4645;

/** The 162 chains of the spec: { id, rail_ids, segs: [{ a, b, r }] } in the map frame ([px, py, pz] of the capsule axis ends and the radius), segment order kept. */
export const CHAINS = SPEC.features.filter((f) => f.cls === 'RL').map((f) => {
  const segs = f.parts.filter((p) => p.role === 'rail').sort((x, y) => x.segment_index - y.segment_index).map((p) => ({ a: toMap(p.capsule.a), b: toMap(p.capsule.b), r: p.capsule.world_radius, rail_id: p.rail_id }));
  return { id: f.id, zone: f.zone, segs, rail_ids: segs.map((s) => s.rail_id) };
});
export const CHAIN_BY_ID = Object.fromEntries(CHAINS.map((c) => [c.id, c]));
export const PAIRS = SPEC.rails.transfer_pairs.map((t) => ({ ...t, A: CHAINS.find((c) => c.rail_ids.includes(t.rail_a)), B: CHAINS.find((c) => c.rail_ids.includes(t.rail_b)) }));

/** The contact polyline of a chain (axis + radius) as points [x, y, z] in the engine's axes (x = px, y up, z = pz) with the gap flag of each joint. */
export function contactLine(ch) {
  const pts = [], gaps = [];
  ch.segs.forEach((s, i) => {
    const A = [s.a[0], s.a[1] + s.r, s.a[2]], B = [s.b[0], s.b[1] + s.r, s.b[2]];
    if (i === 0) pts.push(A);
    else { const l = pts[pts.length - 1], g = hyp(A[0] - l[0], A[1] - l[1], A[2] - l[2]); if (g > 1e-4) { gaps.push({ at: pts.length - 1, gap: g }); pts.push(A); } }
    pts.push(B);
  });
  return { pts, gaps };
}
/** A point at arc length s of a polyline: { p: [x, y, z], t: unit tangent }. */
export function along(pts, s) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (acc + l >= s - 1e-9 || i === pts.length - 1) { const t = l > 0 ? Math.max(0, Math.min(1, (s - acc) / l)) : 0; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], t: l > 0 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l] : [0, 0, 1] }; }
    acc += l;
  }
  return null;
}
export const lengthOf = (pts) => pts.slice(1).reduce((s, p, i) => s + hyp(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
/** The free spans of a chain (arc ranges whose contact line is at least `clear` above the terrain), sampled every 0.1 m. */
export function freeSpans(pts, clear = 0.05) {
  const L = lengthOf(pts), out = []; let open = null;
  for (let s = 0; s <= L + 1e-9; s += 0.1) {
    const q = along(pts, Math.min(s, L)).p, ok = q[1] >= hfAt(q[0], q[2]) + clear;
    if (ok && open === null) open = s; if (!ok && open !== null) { out.push([open, s - 0.1]); open = null; }
  }
  if (open !== null) out.push([open, L]);
  return out;
}

const RQ = (id) => RAILS_Q.find((q) => q.id === id);
/** A rider in the AIR at plan point (x, z) and height y heading `h` at speed v, falling at `vy`. */
export function airRider(x, y, z, h, v, vy = -0.5) {
  const rd = createRider({ spawn: { x, z, y: groundAt(x, z), heading: h } });
  rd.heading = h; rd.speed = v; rd.mode = 'AIR'; rd.air = { exclude: null, off: false, target: null };
  rd.y = y; rd.vx = Math.sin(h) * v; rd.vz = Math.cos(h) * v; rd.vy = vy; rd.airTime = 0.1; rd.excludeUntil = 0;
  return rd;
}
const FALL = 1.2;
const G = AIR.GRAVITY;
/** Drop a rider onto the contact line of chain `ch` at the point `at` (or arc s0): `off` m to the side of the line, moving along the line's direction at v (`dirSign` -1: the other way).
 *  The approach is the first of the candidates (heights 1.2 m up, landings 0.6 to 2.6 m past the point, headings 0 and +-20 degrees off the rail, then the other direction) whose
 *  flight meets no solid and no snow before the lock window (the sim's own contacts say so); `tried` counts them. A lock needs the rider to arrive; an approach that the game's own
 *  solids block is `blocked` (reported, not scored as a lock failure). `want` is the chain id the lock is judged against. */
export function dropOn(ch, span, off, v, { dirSign = 1, maxT = 14, hdg = null, at = null, both = true, stopAtLock = false, wantOnly = false, atArc = null } = {}) {
  const { pts } = contactLine(ch);
  const entry = (ds) => at || along(pts, atArc !== null ? atArc : ds > 0 ? span[0] + 0.4 : span[1] - 0.4);
  let e = entry(dirSign), th0 = hdg ?? Math.atan2(e.t[0] * dirSign, e.t[2] * dirSign);
  let tried = 0, last = null;
  const dirs = both && hdg === null ? [dirSign, -dirSign] : [dirSign];
  // the approach candidates: the straight ones first, then the angled ones (up to 45 degrees off the rail) and steeper falls, so an approach under an eave or beside a wall is found
  const stages = [{ hs: [0, 0.35, -0.35], Hs: [1.2, 2.0, 2.8, 3.6, 4.4, 5.2, 6.0], vys: [-0.5] }, { hs: [0, 0.35, -0.35, 0.7, -0.7], Hs: [0.5, 0.8, 1.2, 2.0, 3.0], vys: [-0.5, -3, -6] }];
  const rej = []; // why earlier candidates were not a test of this chain (documented per chain in reports/RAIL_LOCK.md)
  for (const st of stages) for (const ds of dirs) for (const herr of st.hs) for (const H of st.Hs) for (const land of [1.0, 0.6, 1.8, 2.6]) for (const vy0 of st.vys) {
    e = entry(ds);
    // the landing point: `land` m along the rail from the entry (its own height: a sloped rail is met where it is), the flight aimed at it
    const eT = at ? { p: [e.p[0], e.p[1] + (e.t[1] * ds / (hyp(e.t[0], e.t[2]) || 1)) * land * Math.cos(herr), e.p[2]] } : along(pts, atArc !== null ? Math.max(0, Math.min(lengthOf(pts), atArc + ds * land)) : ds > 0 ? span[0] + 0.4 + land : span[1] - 0.4 - land);
    const th = (hdg === null ? Math.atan2(e.t[0] * ds, e.t[2] * ds) : th0) + herr, sx = Math.sin(th), sz = Math.cos(th);
    const tf = (vy0 + Math.sqrt(vy0 * vy0 + 2 * G * H)) / G, back = v * tf - (at ? land : 0);
    if (back < 0.2 || 0.4 + land > span[1] - span[0] - 0.6) continue;
    if (at) { const sl = arcNear(pts, eT.p), Lc = lengthOf(pts); if ((ds > 0 ? Lc - sl : sl) < 0.9) continue; } // the engine locks a rail with at least 0.5 m of it ahead: the landing leaves that and some margin // the landing is inside the span with 0.6 m to ride
    // cheap pre-check against the snow only
    let snow = false;
    for (let t = 0; t <= tf; t += 0.03) { const x = eT.p[0] - sx * back + sz * off + sx * v * t, z = eT.p[2] - sz * back - sx * off + sz * v * t; if (eT.p[1] + H + vy0 * t - 0.5 * G * t * t < groundAt(x, z) + 0.1) { snow = true; break; } }
    if (snow) continue;
    tried++;
    const x = eT.p[0] - sx * back + sz * off, z = eT.p[2] - sz * back - sx * off;
    const rd = airRider(x, eT.p[1] + H, z, th, v, vy0);
    const r = runUntilEnd(rd, ch.id, { maxT, stopOnObstruct: true, stopAtLock });
    r.rej = rej.slice(); r.tried = tried; r.herr = herr; r.dirSign = ds; r.H = H; r.land = land; r.start = { x, z, y: eT.p[1] + H, th, vy0 };
    if (!r.obstructed) {
      // the path meets another chain first: if that chain really is the nearer one where the lock happens, nearest-wins did right and the approach is not a test of this chain: the next candidate
      if (wantOnly && r.first && r.first !== ch.id && r.lockAt) {
        const other = CHAIN_BY_ID[r.first];
        if (other && distToChain(other, r.lockAt.x, r.lockAt.y, r.lockAt.z) <= distToChain(ch, r.lockAt.x, r.lockAt.y, r.lockAt.z) + 0.02) { r.passedOver = r.first; rej.push('passes over ' + r.first + ' first (nearer there)'); last = r; continue; }
      }
      return r;
    }
    rej.push('solid contact: ' + r.obstKinds[0]);
    last = r;
  }
  return last ? { ...last, blocked: true, tried } : { first: null, blocked: true, tried, bad: false, locks: [] };
}
/** Is the rider more than `d` m (3-D) from the contact line of rail `id`? (a touch of a solid right at the rail is the rail's own mount, not an obstruction of the approach) */
function farFrom(rd, id, d) { const q = RQ(id), n = nearestOnRail(q, rd.x, rd.z, {}); return hyp(n.d, rd.y - n.y) > d; }
export function runUntilEnd(rd, wantId, { maxT = 12, stopOnObstruct = false, stopAtLock = false } = {}) {
  let lockAt = null, lockPre = null, t = 0, seen = 0, obstructed = false, obstKinds = [], first = null, sFirst = null, sLast = null, dirG = 0, endHow = null, locks = [], tLock = null;
  while (t < maxT) {
    const px = rd.x, py = rd.y, pz = rd.z;
    rd.step(DT, { steer: 0 }); t += DT;
    if (!Number.isFinite(rd.x + rd.y + rd.z)) return { bad: true };
    if (rd.mode === 'GRIND' && rd.grind) { if (!first) { first = rd.grind.q.id; lockPre = { x: px, y: py, z: pz }; lockAt = { x: rd.x, y: rd.y, z: rd.z }; sFirst = rd.grind.s; dirG = rd.grind.dir; tLock = t; } if (rd.grind.q.id === first) sLast = rd.grind.s; }
    for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (!first && !locks.length && (['smack', 'air-hit', 'wall', 'bonk'].includes(e.type) ? farFrom(rd, wantId, 1.2) : e.type === 'graze' && farFrom(rd, wantId, e.how === 'close' ? 3.0 : e.how === 'roof' ? -1 : e.how === 'tap' ? 0.4 : 1.2))) { obstructed = true; obstKinds.push(e.type + ':' + (e.id || e.solid || '')); } if (e.type === 'grind') locks.push(e.rail); if (e.type === 'grind-end' && !endHow) endHow = e.how; }
    if (endHow || (stopAtLock && first)) break;
    if (stopOnObstruct && obstructed && !first) break;
    if (!first && (rd.mode === 'RIDE') && t > 0.2) break; // landed on the snow with no lock
  }
  return { lockAt, lockPre, first, sFirst, sLast, dir: dirG, endHow, locks, t, tLock, bad: false, obstructed, obstKinds, rd, x: rd.x, y: rd.y, z: rd.z };
}
export { RQ, FALL, DT, toMap, SPEC, RAILS_Q, hfAt, groundAt, createRider };

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
/** The 3-D distance from a point (x, y, z) to the contact polyline of a chain (sampled every 0.05 m). */
export function distToChain(ch, x, y, z) {
  const { pts } = contactLine(ch); let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(l / 0.05));
    for (let k = 0; k <= n; k++) { const t = k / n; best = Math.min(best, hyp(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y, a[2] + (b[2] - a[2]) * t - z)); }
  }
  return best;
}
/** The closest pair of points between two chains' contact lines: { d, pa: {p, t, s}, pb: {p, t, s} } (0.1 m sampling). */
export function closestPair(A, B) {
  const a = contactLine(A).pts, b = contactLine(B).pts, la = lengthOf(a), lb = lengthOf(b);
  let best = { d: Infinity };
  const sa = [], sb = [];
  for (let s = 0; s <= la; s += 0.1) sa.push([s, along(a, s)]);
  for (let s = 0; s <= lb; s += 0.1) sb.push([s, along(b, s)]);
  for (const [s1, p1] of sa) for (const [s2, p2] of sb) { const d = hyp(p1.p[0] - p2.p[0], p1.p[1] - p2.p[1], p1.p[2] - p2.p[2]); if (d < best.d) best = { d, pa: { ...p1, s: s1 }, pb: { ...p2, s: s2 } }; }
  return best;
}
export const longestSpan = (pts) => { const sp = freeSpans(pts); return sp.length ? sp.reduce((b, s) => (s[1] - s[0] > b[1] - b[0] ? s : b)) : null; };

/** Transfer: ride chain A toward the closest point to B (a drop-in about 8 m upstream), ollie there with the steer held toward B, and see which rail the next lock is. */
export function transfer(Ach, Bch, pr) {
  const { pts } = contactLine(Ach), L = lengthOf(pts);
  const c = closestPair(Ach, Bch), sA = c.pa.s;
  const tryDir = (ds, lead = 0.35) => {
    const sFrom = Math.max(0, Math.min(L, sA - ds * 8)), span = [Math.min(sFrom, sA), Math.max(sFrom, sA)];
    const e = along(pts, sFrom), th = Math.atan2(e.t[0] * ds, e.t[2] * ds);
    const bp = c.d > 0.3 ? c.pb.p : along(contactLine(Bch).pts, lengthOf(contactLine(Bch).pts) / 2).p; // (rails that touch: B lies on the side of its middle)
    const aim = Math.atan2(bp[0] - c.pa.p[0], bp[2] - c.pa.p[2]);
    const side = Math.sign(Math.sin(aim - th)) || 1; // steer + turns right (heading grows toward +x)
    const r0 = dropOn(Ach, [0, L], 0, 10, { atArc: sFrom, both: false, stopAtLock: true, dirSign: ds });
    if (r0.first !== Ach.id) return { ok: false, note: `no lock on A (${r0.first})` };
    const rd = r0.rd; let t = 0, popped = false, seen = rd.events.length, next = null;
    while (t < 10) {
      const s = rd.grind ? rd.grind.s : null;
      const near = rd.mode === 'GRIND' && rd.grind && rd.grind.q.id === Ach.id && Math.abs(s - sA) <= lead * rd.speed;
      const pop = !popped && near; if (pop) popped = true;
      rd.step(DT, { steer: popped ? side : 0, pop }); t += DT;
      for (; seen < rd.events.length; seen++) { const ev = rd.events[seen]; if (ev.type === 'grind' && popped && ev.rail !== Ach.id) next = ev.rail; if (ev.type === 'grind' && popped && ev.rail === Ach.id && rd.mode === 'GRIND' && t > 0.5) next = next || 'A again'; }
      if (next) break;
      if (popped && rd.mode === 'RIDE' && t > 0.3) break;
      if (!popped && rd.mode !== 'GRIND' && t > 0.5) break;
    }
    return { ok: next === Bch.id, next, note: popped ? undefined : 'never reached the point' };
  };
  // the ollie is timed by the rider: 0.35 to 1.5 s of travel before the crossing, the steer held toward B in the air, either way along A
  let best = null;
  for (const lead of [0.05, 0.12, 0.25, 0.35, 0.6, 0.9, 1.3]) for (const ds of [1, -1]) { const r = tryDir(ds, lead); if (r.ok) return { ...r, note: `pop ${lead} s before, ${ds > 0 ? 'with' : 'against'} A's order` }; best = best && best.next ? best : r; }
  return best;
}

/** For two chains whose lines touch (the closest points are under `min` apart: a joint, an L or T) the pair of points, one on each line, whose separation is nearest `target` (>= `min`), so that "nearer" means something: { d, pa, pb } like closestPair. */
export function separatedPair(A, B, target = 0.8, min = 0.4) {
  const a = contactLine(A).pts, b = contactLine(B).pts, la = lengthOf(a), lb = lengthOf(b);
  let best = { d: Infinity, e: Infinity };
  const sa = [], sb = [];
  for (let s = 0; s <= la; s += 0.1) sa.push([s, along(a, s)]);
  for (let s = 0; s <= lb; s += 0.1) sb.push([s, along(b, s)]);
  for (const [s1, p1] of sa) for (const [s2, p2] of sb) {
    const d = hyp(p1.p[0] - p2.p[0], p1.p[1] - p2.p[1], p1.p[2] - p2.p[2]);
    if (d < min) continue;
    const e = Math.abs(d - target); if (e < best.e) best = { d, e, pa: { ...p1, s: s1 }, pb: { ...p2, s: s2 } };
  }
  return best;
}

/** The arc length of the point of the polyline nearest to p (sampled every 0.05 m). */
export function arcNear(pts, p) {
  let best = Infinity, bs = 0;
  const L = lengthOf(pts);
  for (let s = 0; s <= L + 1e-9; s += 0.05) { const q = along(pts, Math.min(s, L)).p, d = hyp(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (d < best) { best = d; bs = s; } }
  return bs;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// F7 (fix round 1): joints. An end of chain A within JOINT m of chain B's contact line, ridden to its end with ONE fixed pop timing and three inputs (none, steer toward B, steer away).
export const JOINT = 0.6, POP_BEFORE = 0.15, ENTRY_RUN = 6;
const sideOf = (t, from, to) => Math.sign((to[0] - from[0]) * t[2] - (to[2] - from[2]) * t[0]) || 1; // + = right of the travel t (x, z), as a positive steer turns it
/** Every (A end, B) joint among the chains: { A, B, end: 'end'|'start', dir, sEnd, e (the end point), turn (deg, the smaller turn onto B at its nearest point), left (m of B ahead of that point, the way the turn goes), side (+1 B is to the right) }. */
export function joints() {
  const out = [];
  for (const A of CHAINS) {
    const a = contactLine(A).pts, LA = lengthOf(a);
    for (const B of CHAINS) {
      if (A === B) continue;
      const b = contactLine(B).pts, LB = lengthOf(b);
      for (const [sEnd, dir] of [[LA, 1], [0, -1]]) {
        const e = along(a, sEnd); if (distToChain(B, e.p[0], e.p[1], e.p[2]) > JOINT) continue;
        if (LA < 3.5) continue; // too short to ride (a drop-in 2 m before the end is the least that works)
        // B's nearest point to the end
        let best = { d: Infinity, s: 0 };
        for (let s = 0; s <= LB; s += 0.05) { const q = along(b, s).p, d = hyp(q[0] - e.p[0], q[1] - e.p[1], q[2] - e.p[2]); if (d < best.d) best = { d, s }; }
        const bt = along(b, best.s), th = Math.atan2(e.t[0] * dir, e.t[2] * dir);
        const turnOf = (sg) => { const h = Math.atan2(bt.t[0] * sg, bt.t[2] * sg); return Math.atan2(Math.sin(h - th), Math.cos(h - th)); };
        const t0 = turnOf(1), t1 = turnOf(-1), left0 = LB - best.s, left1 = best.s;
        // the way the engine would take it: the one with at least 0.5 m of B ahead (its own rule), the smaller turn
        const cand = [[t0, left0], [t1, left1]].filter((c) => c[1] >= 0.5).sort((p, q) => Math.abs(p[0]) - Math.abs(q[0]));
        const mid = along(b, LB / 2).p, tv = [e.t[0] * dir, 0, e.t[2] * dir];
        const rt = [Math.cos(th), 0, -Math.sin(th)], latB = (bt.p[0] - e.p[0]) * rt[0] + (bt.p[2] - e.p[2]) * rt[2];
        out.push({ A, B, latB, collinear: cand.length > 0 && Math.abs(latB) <= 0.1 && Math.abs(cand[0][0]) * 180 / Math.PI <= 15, end: dir > 0 ? 'end' : 'start', dir, sEnd, e, d: best.d, turn: cand.length ? Math.abs(cand[0][0]) * 180 / Math.PI : null, left: cand.length ? cand[0][1] : Math.max(left0, left1), reachable: cand.length > 0, side: Math.abs(latB) > 0.1 ? Math.sign(latB) : (cand.length && Math.abs(cand[0][0]) * 180 / Math.PI > 15 ? Math.sign(cand[0][0]) : sideOf(tv, e.p, mid)) });
      }
    }
  }
  return out;
}
/** Ride A to the joint with the fixed pop timing (POP_BEFORE seconds of travel before the end), the steer `mode` (none | toward | away) from the pop on. Returns the chains locked after the pop in order. */
export function jointRun(j, mode, { v = 10, popBefore = POP_BEFORE } = {}) {
  const a = contactLine(j.A).pts, LA = lengthOf(a), run = Math.min(ENTRY_RUN, LA - 1.5), s0 = j.dir > 0 ? LA - run : run;
  const r0 = dropOn(j.A, [0, LA], 0, v, { atArc: s0, both: false, stopAtLock: true, dirSign: j.dir });
  if (r0.first !== j.A.id) return { ok: false, note: 'no lock on A: ' + r0.first };
  const rd = r0.rd; let t = 0, popped = false, seen = rd.events.length; const locks = [];
  const steer = mode === 'toward' ? j.side : mode === 'away' ? -j.side : 0;
  while (t < 8) {
    const near = !popped && rd.mode === 'GRIND' && rd.grind && rd.grind.q.id === j.A.id && Math.abs(rd.grind.s - j.sEnd) <= popBefore * rd.speed;
    if (near) popped = true;
    rd.step(DT, { steer: popped ? steer : 0, pop: near }); t += DT;
    for (; seen < rd.events.length; seen++) { const ev = rd.events[seen]; if (ev.type === 'grind' && popped) locks.push(ev.rail); }
    if (locks.length || (popped && rd.mode === 'RIDE' && t > 0.3) || (!popped && rd.mode !== 'GRIND' && t > 0.5)) break;
  }
  return { ok: true, popped, locks, next: locks[0] || null };
}
