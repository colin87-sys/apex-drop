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
