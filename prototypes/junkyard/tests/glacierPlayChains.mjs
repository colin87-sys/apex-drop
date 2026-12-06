// Helper (not a test): kicker-to-rail chains on the glacier (owner feedback: after a lip or kicker the rider must still be able to land on and ride a rail ahead).
// A pair = a take-off and a rail whose free span lies within 25 m (plan) of the take-off's measured landing (the ballistic path from the real lip at its design speed, over the
// built ground: ballisticDist in glacierRide.mjs). The rider rides the kicker at its design speed along its own heading, no input (aim) or one tap at the lip (hop); pass = the rider
// locks the rail in that flight (a rail landing), or grinds it within 1.5 s of landing (a hop-on from the landing).
import { createRider } from '../src/sim/rider.js';
import { groundAt } from '../src/park/terrain.js';
import { KICKERS } from '../src/park/layout.js';
import { RAILS_Q, railAt } from '../src/sim/railQuery.js';
import { ballisticDist } from './glacierRide.mjs';
import { grindLines } from './glacierPlay.mjs';
const DEG = Math.PI / 180;

/** Distance (plan) from (x, z) to a rail's free span, and the lateral offset of the nearest point from the line through (x, z) along (sx, sz). */
function railDist(g, x, z, sx, sz) {
  let best = Infinity, lat = 0, ah = 0;
  for (let s = g.s0; s <= g.s1 + 1e-6; s += 0.5) {
    const p = railAt(g.q, Math.min(s, g.s1), {}), d = Math.hypot(p.x - x, p.z - z);
    if (d < best) { best = d; lat = (p.x - x) * sz - (p.z - z) * sx; ah = (p.x - x) * sx + (p.z - z) * sz; }
  }
  return { d: best, lat, ahead: ah };
}
/** Every pair (take-off, rail) with a landing within 25 m of the rail. */
export function chainPairs(radius = 25) {
  const out = [], lines = grindLines();
  for (const k of KICKERS) {
    const d = ballisticDist(k, k.vReal ?? 12);
    if (d === null) continue;
    const hd = k.rot * DEG, sx = Math.sin(hd), sz = Math.cos(hd), lx = k.c[0] + sx * d, lz = k.c[1] + sz * d;
    for (const g of lines) {
      const r = railDist(g, lx, lz, sx, sz);
      if (r.d <= radius) out.push({ k, g, land: [lx, lz], dist: d, near: r.d, lat: r.lat, ahead: r.ahead });
    }
  }
  return out;
}
/** One chain ride: off the kicker at its design speed, straight, mode 'aim' or 'tap' (a tap 1.5 m before the lip). */
export function chainTrial(pair, { mode = 'aim', herr = 0, off = 0, maxT = 9 } = {}) {
  const { k, g } = pair, hd = k.rot * DEG, sx = Math.sin(hd), sz = Math.cos(hd), lead = 20;
  const fx = k.c[0] - sx * k.L, fz = k.c[1] - sz * k.L, px = fx - sx * lead + sz * off, pz = fz - sz * lead - sx * off;
  const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: hd + herr * DEG } });
  rd.speed = k.v ?? 14;
  let t = 0, seen = 0, took = false, tapped = false, landT = null, lockedAir = false, any = false, bad = false, other = null;
  while (t < maxT && !bad && !lockedAir) { // (ends at the lock of the paired rail)
    const toLip = (k.c[0] - rd.x) * sx + (k.c[1] - rd.z) * sz;
    const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && toLip < 1.5 && toLip > -1;
    if (pop) tapped = true;
    rd.step(1 / 120, { steer: 0, pop });
    t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z)) { bad = true; break; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'takeoff' && e.from === k.id) took = true;
      if (!took) continue;
      if (e.type === 'land' && landT === null) { landT = t; if (e.rail && e.surface === g.q.id) lockedAir = true; else if (e.rail) other = e.surface; }
      if (e.type === 'grind' && (landT === null || t - landT <= 1.5)) { any = true; if (e.rail === g.q.id) lockedAir = true; else if (!other) other = e.rail; }
    }
    if (landT !== null && t - landT > 1.6) break;
  }
  return { took, locked: lockedAir, any: lockedAir || any, other, bad };
}
/** One pair per take-off: the rail nearest to its landing (rails further along the same line are reached through it). `all` lists every pair within the radius. */
export function auditChains({ radius = 25, all = false } = {}) {
  const rows = [], best = {};
  for (const pr of chainPairs(radius)) if (all || !best[pr.k.id] || pr.near < best[pr.k.id].near) best[pr.k.id] = pr;
  for (const pr of all ? chainPairs(radius) : Object.values(best)) {
    const inLine = Math.abs(pr.lat) <= 3 && pr.ahead >= -1.5; // the rail is across the flight line within 3 m, and not more than 1.5 m behind the landing
    const r = { k: pr.k.id, rail: pr.g.q.id, near: +pr.near.toFixed(1), lat: +pr.lat.toFixed(1), ahead: +pr.ahead.toFixed(1), inLine, aim: 0, tap: 0, anyAim: 0, anyTap: 0, n: 0, other: null };
    for (const [off, herr] of [[0, 0], [-1, 0], [1, 0], [0, -4], [0, 4]]) {
      const a = chainTrial(pr, { mode: 'aim', off, herr }), b = chainTrial(pr, { mode: 'tap', off, herr });
      r.n++; r.aim += a.locked; r.tap += b.locked; r.anyAim += a.any; r.anyTap += b.any; r.other = r.other || a.other || b.other;
    }
    rows.push(r);
  }
  return rows;
}

// ---- rail to rail and rail to take-off (the rider leaves a rail's end, or pops off it, and meets the next feature) ----
import { entryOf, railStart } from './glacierPlay.mjs';
/** The rider's exit from a grind line as ridden (the downhill entry of entryOf): { x, z, y, h } = the far end of its longest free span and the heading along the rail there. */
export function railExit(g, end = 'auto') {
  const en = entryOf(g, end), e = en.X, a = railAt(g.q, en.entryIsFirst ? g.s1 : g.s0, {}), dir = en.entryIsFirst ? 1 : -1, th = Math.hypot(a.tx, a.tz) || 1;
  return { x: e.x, z: e.z, y: e.y, h: Math.atan2(dir * a.tx / th, dir * a.tz / th) };
}
/** Pairs (A, next): A a grind line ridden as entryOf says, next a rail (free span within 25 m of A's exit, within 3 m across A's exit line, not more than 1.5 m behind the exit) or a take-off (foot
 *  within 25 m ahead, across within half its width + 1.5 m, its run within 30 degrees of A's exit heading). Both directions of a neighbouring pair are listed when each qualifies as ridden. */
export function transferPairs(radius = 25) {
  const out = [], lines = grindLines();
  for (const A of lines) for (const end of ['auto', 'low']) {
    const ex = railExit(A, end), sx = Math.sin(ex.h), sz = Math.cos(ex.h);
    for (const B of lines) {
      if (B === A) continue;
      const r = railDist(B, ex.x, ex.z, sx, sz);
      if (r.d <= radius && Math.abs(r.lat) <= 3 && r.ahead >= -1.5) out.push({ kind: 'RR', A, end, B, near: r.d, lat: r.lat, ahead: r.ahead });
    }
    for (const k of KICKERS) {
      const hd = k.rot * DEG, kx = k.c[0] - Math.sin(hd) * k.L, kz = k.c[1] - Math.cos(hd) * k.L, ox = kx - ex.x, oz = kz - ex.z;
      const ahead = ox * sx + oz * sz, lat = ox * sz - oz * sx;
      if (ahead >= 0 && ahead <= radius + 1 && Math.abs(lat) <= k.W / 2 + 3 && Math.abs(Math.atan2(Math.sin(hd - ex.h), Math.cos(hd - ex.h))) <= 30 * DEG) out.push({ kind: 'RK', A, end, K: k, near: Math.hypot(ox, oz), lat, ahead });
    }
  }
  return out;
}
/** One transfer ride: approach A (as a clean line, offset `off`, heading error `herr`), lock it (else the trial is void), ride it out; pass = the next feature (rail B locked, or K's take-off) within 4 s of leaving A.
 *  mode 'aim': no input, the rider leaves at the end; 'tap': one tap in the rail's pop zone. */
export function transferTrial(pr, { mode = 'aim', off = 0, herr = 0, maxT = 14 } = {}) {
  const { rd } = railStart(pr.A, { off, herr, end: pr.end });
  const want = pr.kind === 'RR' ? pr.B.q.id : pr.K.id;
  let t = 0, seen = 0, onA = false, leftAt = null, ok = false, other = null, voidTrial = false, tapped = false, bad = false;
  while (t < maxT && !ok && !bad) {
    const pop = mode === 'tap' && rd.mode === 'GRIND' && !tapped && rd.grind && rd.grind.zone;
    if (pop) tapped = true;
    rd.step(1 / 120, { steer: 0, pop });
    t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z)) { bad = true; break; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'grind' && !onA && leftAt === null) { if (e.rail === pr.A.q.id) onA = true; else { voidTrial = true; } }
      else if (e.type === 'grind-end' && e.rail === pr.A.q.id) leftAt = t;
      else if (leftAt !== null && t - leftAt <= 4) {
        if (e.type === 'grind') { if (e.rail === want) ok = true; else other = other || e.rail; }
        if (e.type === 'takeoff' && e.from === want) ok = true;
        else if (e.type === 'takeoff' && e.from && e.from !== pr.A.q.id) other = other || e.from;
      }
    }
    if (voidTrial || (leftAt !== null && t - leftAt > 4.2)) break;
    if (!onA && t > 5) { voidTrial = true; break; }
  }
  return { ok, void: voidTrial || !onA || bad, other };
}
/** Per pair: trials = 5 variants x (aim, tap); counted only where A was locked. */
export function auditTransfers({ radius = 25 } = {}) {
  const rows = [];
  for (const pr of transferPairs(radius)) {
    const r = { kind: pr.kind, from: pr.A.q.id + (pr.end === 'low' ? '(up)' : ''), to: pr.kind === 'RR' ? pr.B.q.id : pr.K.id, near: +pr.near.toFixed(1), lat: +pr.lat.toFixed(1), ahead: +pr.ahead.toFixed(1), n: 0, aim: 0, tap: 0, either: 0, other: {} };
    for (const [off, herr] of [[0, 0], [-1, 0], [1, 0], [0, -4], [0, 4]]) {
      const a = transferTrial(pr, { mode: 'aim', off, herr }), b = transferTrial(pr, { mode: 'tap', off, herr });
      if (a.void && b.void) continue;
      r.n++; r.aim += a.ok; r.tap += b.ok; r.either += a.ok || b.ok;
      if (!(a.ok || b.ok)) { const o = a.other || b.other || 'none'; r.other[o] = (r.other[o] || 0) + 1; }
    }
    rows.push(r);
  }
  return rows;
}
