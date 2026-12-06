// Helper (not a test): the glacier PLAY audit (owner feedback after the first pass). Scripted rider approaches to every rail and every
// take-off, from the uphill side, over offsets and heading errors, with no input (aim assist) and with a tap (hop). Needs JJ_MAP=glacier.
// What a pass means is in the comments of each function; the tables are built by tools/glacier/play-audit.mjs and asserted in glacierPlay.test.mjs.
import { createRider } from '../src/sim/rider.js';
import { groundAt, baseAt } from '../src/park/terrain.js';
import { RAILS_Q, railAt } from '../src/sim/railQuery.js';
import { KICKERS } from '../src/park/layout.js';

export const DEG = Math.PI / 180;
export const OFFSETS = [-6, -4, -2, 0, 2, 4, 6];
export const HEADINGS = [-30, -20, -10, 0, 10, 20, 30];
/** The rider's speed at a map z on the glacier (m/s): the design speeds of the three thirds, measured on the A and fall lines (D13: p10 8.6, p50 about 17, max 29). */
export const speedAt = (z) => (z < 580 ? 19.6 : z < 1160 ? 16.5 : 13.5);

/** Downhill unit vector (plan) at (x, z). */
export function fallDir(x, z) {
  const e = 8, gx = (baseAt(x + e, z) - baseAt(x - e, z)) / (2 * e), gz = (baseAt(x, z + e) - baseAt(x, z - e)) / (2 * e), l = Math.hypot(gx, gz) || 1; // the heightmap's slope (the features' own faces are not the mountain's fall line)
  return [-gx / l, -gz / l];
}
/** Every grind line (round and flat rails; pipes and walls are ridden by the ground law) with its longest free span. */
export function grindLines() {
  const out = [];
  for (const q of RAILS_Q) {
    if (q.shape === 'pipe' || q.shape === 'wall') continue;
    const sp = q.spans || [[0, q.length]];
    const [s0, s1] = sp.reduce((b, s) => (s[1] - s[0] > b[1] - b[0] ? s : b), [0, 0]);
    out.push({ q, s0, s1, span: s1 - s0, buried: !!q.spans, long: q.spans ? q.spans.reduce((a, s) => a + s[1] - s[0], 0) : q.length });
  }
  return out;
}
/** The rail's two span ends as { a: first-side end, b: other end } riding points and which one is high. */
export function endsOf(g) {
  const a = railAt(g.q, g.s0, {}), b = railAt(g.q, g.s1, {});
  return { a, b, high: b.y > a.y ? 'b' : 'a' };
}
const lerpAngle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Entry description of a grind line for an approach: the entry end E (the upper end of the free span), the heading along the rail from E (axis),
 *  the fall-line heading, and the angle between them. The rider travels the axis downhill; a rail more than ~60 degrees across the fall line is approached
 *  with the fall line turned toward the axis by 40 degrees at most (a rider cannot be asked to ride sideways down a slope). */
export function entryOf(g, end = 'auto') {
  const { a, b, high } = endsOf(g);
  const fd = fallDir((a.x + b.x) / 2, (a.z + b.z) / 2), fh = Math.atan2(fd[0], fd[1]);
  const acr = (E, X) => Math.abs(lerpAngle(Math.atan2(X.x - E.x, X.z - E.z), fh)) / DEG;
  const rise = Math.abs(a.y - b.y);
  // uphill entry: the high end; a level rail (under 1 m of fall): the end from which the axis runs nearest the fall line
  let upper = high === 'a' ? 'a' : 'b';
  if (end === 'low') upper = upper === 'a' ? 'b' : 'a';
  else if (rise < 1 && end !== 'high') upper = acr(a, b) <= acr(b, a) ? 'a' : 'b';
  const E = upper === 'a' ? a : b, X = upper === 'a' ? b : a;
  const ax = Math.atan2(X.x - E.x, X.z - E.z), across = acr(E, X);
  return { E, X, axis: ax, fall: fh, across, heading: ax, rise: E.y - X.y, entryIsFirst: upper === 'a' };
}


let _pe = null;
/** Every rail's entries (both ends of each free span, pipes and walls too): { id, x, z, tx, tz } = the point and the unit direction of travel INTO the span from it. */
function plausEntries() {
  if (_pe) return _pe;
  _pe = [];
  for (const q of RAILS_Q) for (const [a, b] of (q.spans || [[0, q.length]])) {
    if (b - a < 1.5) continue;
    for (const [s, sg] of [[a, 1], [b, -1]]) { const p = railAt(q, s, {}), h = Math.hypot(p.tx, p.tz) || 1; _pe.push({ id: q.id, x: p.x, z: p.z, tx: sg * p.tx / h, tz: sg * p.tz / h }); }
  }
  return _pe;
}
/** The rails a rider at (px, pz) heading (dx, dz) can be taken to be aiming at: an entry within `lat` m of the heading line, 2 m to `reach` m ahead, its direction of travel within `ang` of the heading. */
export function plausibleTargets(px, pz, dx, dz, { lat = 1.5, reach = 24, ang = 20 } = {}) {
  const out = new Set(), ca = Math.cos(ang * DEG);
  for (const e of plausEntries()) {
    const ox = e.x - px, oz = e.z - pz, ah = ox * dx + oz * dz;
    if (ah < 0.3 || ah > reach || Math.abs(ox * dz - oz * dx) > lat || e.tx * dx + e.tz * dz < ca) continue;
    out.add(e.id);
  }
  // a rail whose free span crosses the heading line (within 1.5 m, along it within 25 degrees either way) is a rail the rider passes over: it may take the rider too
  const cb = Math.cos(25 * DEG);
  for (const q of RAILS_Q) {
    if (out.has(q.id)) continue;
    for (const [a, b] of (q.spans || [[0, q.length]])) {
      for (let s = a; s <= b; s += 1) {
        const p = railAt(q, s, {}), h = Math.hypot(p.tx, p.tz) || 1, ox = p.x - px, oz = p.z - pz, ah = ox * dx + oz * dz;
        if (ah < 2 || ah > reach || Math.abs(ox * dz - oz * dx) > 1.5 || Math.abs(p.tx * dx + p.tz * dz) / h < cb) continue;
        out.add(q.id); s = b;
      }
    }
  }
  return [...out];
}

let _ends = null;
const ALL_ENDS = new Proxy([], { get: (t, k) => { if (!_ends) { _ends = []; for (const g of grindLines()) { const e = endsOf(g); _ends.push({ id: g.q.id, x: e.a.x, z: e.a.z, end: true }, { id: g.q.id, x: e.b.x, z: e.b.z, end: true }); for (let sm = g.s0 + 1; sm < g.s1 - 0.5; sm += 1) { const p = railAt(g.q, sm, {}); _ends.push({ id: g.q.id, x: p.x, z: p.z, end: false }); } } } return typeof _ends[k] === 'function' ? _ends[k].bind(_ends) : _ends[k]; } });
/** One rail approach. lead m before E along -heading, lateral offset `off` (+ = to the right of travel), heading error `herr` deg, speed v, mode 'aim'
 *  (steer 0, no tap) or 'tap' (one tap `tapAt` s of travel before E). Returns { locked, how, ... , miss } where miss = the plan distance by which the
 *  rider's initial heading line passes E (the intent: a line missing E by more than 3 m is not aiming at the rail). */
export function railTrial(g, { off = 0, herr = 0, lead = 14, v = null, mode = 'aim', tapAt = 0.45, maxT = 6, end = 'auto' } = {}) {
  const en = entryOf(g, end);
  let sx = Math.sin(en.heading), sz = Math.cos(en.heading), approach = 'axis';
  // the start 'lead' m back along the rail's axis from its entry; where that is a climb (the ground there is over 6 m under the entry: the rail runs along a bank or across the
  // slope) the rider comes from uphill along the fall line instead and aims at the entry (heading error then counts from that aim line)
  if (end === 'auto' && en.E.y - groundAt(en.E.x - sx * lead, en.E.z - sz * lead) > 6) {
    approach = 'fall'; sx = Math.sin(en.fall); sz = Math.cos(en.fall);
  }
  let px = en.E.x - sx * lead + sz * off, pz = en.E.z - sz * lead - sx * off;
  const h0 = (approach === 'fall' ? Math.atan2(en.E.x - px, en.E.z - pz) : en.heading) + herr * DEG;
  const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: h0 } });
  rd.speed = v ?? speedAt(en.E.z);
  const dx = Math.sin(h0), dz = Math.cos(h0), miss = Math.abs((en.E.x - px) * dz - (en.E.z - pz) * dx);
  // intent: the rider is aiming at this rail when its entry is within 3 m of the heading line and no other rail's end is nearer to that line (a rail 'aimed at' by
  // the nearest-ahead rule); a line that passes a neighbour closer is a trial for the neighbour
  let nearest = Infinity, blocked = false;
  for (const o of ALL_ENDS) {
    if (o.id === g.q.id) continue;
    const ox = o.x - px, oz = o.z - pz, ah = ox * dx + oz * dz;
    const lat = Math.abs(ox * dz - oz * dx);
    if (o.end && ah > 2 && ah < lead + 10) nearest = Math.min(nearest, lat);
    if (ah > 0 && ah < lead - 0.5 && lat < (o.end ? 3.0 : 1.0)) blocked = true; // (an entry inside the hop window, or a body on the line) // another rail's end lies on the line before this one
  }
  const why = miss > 3 ? 'miss' : blocked ? 'blocked by another rail' : miss + 0.6 > nearest ? 'neighbour nearer' : null, inIntent = !why, aimed = miss <= 3;
  const plaus = plausibleTargets(px, pz, dx, dz, { reach: lead + 10 }), uniq = plaus.length === 1 && plaus[0] === g.q.id, amb = plaus.length > 1 && plaus.includes(g.q.id);
  let t = 0, seen = 0, locked = null, how = null, other = null, otherHow = null, otherT = null, bad = false, tapped = false, respawn = null;
  while (t < maxT && !locked && !bad && !other) {
    const dE = (en.E.x - rd.x) * Math.sin(rd.heading) + (en.E.z - rd.z) * Math.cos(rd.heading);
    const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && dE < tapAt * rd.speed + 0.5;
    if (pop) tapped = true;
    rd.step(1 / 120, { steer: 0, pop });
    t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z + rd.speed)) { bad = true; break; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'grind' && e.rail === g.q.id) { locked = e.rail; how = e.how; }
      else if (e.type === 'grind' && !other) { other = e.rail; otherHow = e.how; otherT = t; break; }
      if (e.type === 'respawn' && !respawn) respawn = e.reason;
    }
  }
  return { id: g.q.id, locked: !!locked, any: !!(locked || other), approach, how, other, otherHow, otherT, steal: !!other && otherT <= 2.5, plaus, uniq, amb, miss, inIntent, aimed, why, bad, respawn, t, across: en.across, rise: en.rise };
}

// ---- take-offs: kickers and authored jumps (KICKERS: LK, MK, UK kickers; LJ, MJ, UJ jumps) ----
/** One approach to a take-off: starts `lead` m before its foot along its heading, lateral offset `off`, heading error `herr`, the design speed (or `v`).
 *  mode 'aim': steer 0, no tap; 'tap': one tap `tapM` m before the lip. Pass = the take-off event from this feature, and the rider lands. miss = the plan distance
 *  by which the initial heading line passes the foot centre. */
export function kickerTrial(k, { off = 0, herr = 0, lead = 20, v = null, mode = 'aim', tapM = 1.5, maxT = 12 } = {}) {
  const hd = k.rot * DEG, sx = Math.sin(hd), sz = Math.cos(hd), fx = k.c[0] - sx * k.L, fz = k.c[1] - sz * k.L;
  const px = fx - sx * lead + sz * off, pz = fz - sz * lead - sx * off, h0 = hd + herr * DEG;
  const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: h0 } });
  rd.speed = v ?? k.v ?? 14;
  const dx = Math.sin(h0), dz = Math.cos(h0), miss = Math.abs((fx - px) * dz - (fz - pz) * dx);
  let t = 0, seen = 0, took = null, land = null, bad = false, tapped = false, respawn = null, otherTake = null;
  while (t < maxT && !land && !bad && !respawn) {
    const toLip = (k.c[0] - rd.x) * sx + (k.c[1] - rd.z) * sz;
    const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && toLip < tapM && toLip > -1;
    if (pop) tapped = true;
    rd.step(1 / 120, { steer: 0, pop });
    t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z + rd.speed)) { bad = true; break; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'takeoff' && !took) { if (e.from === k.id) took = { x: rd.x, z: rd.z, speed: Math.hypot(rd.vx, rd.vy, rd.vz) }; else if (e.from && !otherTake) otherTake = e.from; }
      if (e.type === 'land' && took && !land) land = { x: e.x, z: e.z, grade: e.grade, air: e.airTime, surface: e.surface, rail: !!e.rail };
      if (e.type === 'respawn' && !respawn) respawn = e.reason;
    }
    if (otherTake && !took) break;
  }
  return { id: k.id, took: !!took, landed: !!(took && land), otherTake, respawn, miss, bad, W: k.W, t };
}

// ---- mesh features: hips, pads, snow bodies, pipes (MESH_SURFACES other than kickers and jumps, scenery and obstacles) ----
import { MESH_SURFACES } from '../src/park/layout.js';
export function meshFeatures() {
  return MESH_SURFACES.filter((m) => /^(LH|MH|LB|MB|UB|UP|MP|LP|LC)\d+$/.test(m.id)).map((m) => ({ id: m.id, cls: m.id.slice(0, 2), x0: m.x0, x1: m.x1, z0: m.z0, z1: m.z1 }));
}
/** The rider rides in from `lead` m uphill of the feature's upper edge (centre line), offset `off`, heading error `herr` from the fall line. Pass = the rider is ON the
 *  feature (the ground is 0.3 m or more above the snow) within `maxT` s and no respawn first. A tap (mode 'tap') is made 2 s into the ride and again every 1.5 s. */
export function meshTrial(f, { off = 0, herr = 0, lead = 25, mode = 'aim', maxT = 10 } = {}) {
  const cx = (f.x0 + f.x1) / 2, cz = f.z0, fd = fallDir(cx, cz), fh = Math.atan2(fd[0], fd[1]);
  const sx = Math.sin(fh), sz = Math.cos(fh), px = cx - sx * lead + sz * off, pz = cz - sz * lead - sx * off;
  const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: fh + herr * DEG } });
  rd.speed = speedAt(cz);
  let t = 0, on = false, respawn = null, seen = 0, bad = false;
  while (t < maxT && !on && !respawn && !bad) {
    rd.step(1 / 120, { steer: 0, pop: mode === 'tap' && t > 2 && Math.floor(t / 1.5) !== Math.floor((t - 1 / 120) / 1.5) });
    t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z)) { bad = true; break; }
    if (groundAt(rd.x, rd.z) - baseAt(rd.x, rd.z) > 0.3 && rd.x >= f.x0 - 1 && rd.x <= f.x1 + 1 && rd.z >= f.z0 - 1 && rd.z <= f.z1 + 1) on = true;
    for (; seen < rd.events.length; seen++) if (rd.events[seen].type === 'respawn' && !respawn) respawn = rd.events[seen].reason;
  }
  const xAt = px + Math.tan(herr * DEG) * lead * Math.cos(fh) ; // where the initial heading line meets the feature's upper edge (plan, to first order)
  const inIntent = xAt >= f.x0 + 0.5 && xAt <= f.x1 - 0.5;
  return { id: f.id, on, respawn, bad, t, inIntent };
}

/** The start of a rail approach as railTrial makes it (lead m before the entry E along the axis, or from uphill along the fall line where the axis is a climb): { rd, en, h0 }. */
export function railStart(g, { off = 0, herr = 0, lead = 14, v = null, end = 'auto' } = {}) {
  const en = entryOf(g, end);
  let sx = Math.sin(en.heading), sz = Math.cos(en.heading), fall = false;
  if (end === 'auto' && en.E.y - groundAt(en.E.x - sx * lead, en.E.z - sz * lead) > 6) { fall = true; sx = Math.sin(en.fall); sz = Math.cos(en.fall); }
  const px = en.E.x - sx * lead + sz * off, pz = en.E.z - sz * lead - sx * off;
  const h0 = (fall ? Math.atan2(en.E.x - px, en.E.z - pz) : en.heading) + herr * DEG;
  const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: h0 } });
  rd.speed = v ?? speedAt(en.E.z);
  return { rd, en, h0 };
}
