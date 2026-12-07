// Helper (not a test): the full rail lock audit (PLAN backcountry-flow S2b). EVERY rail of RAILS_Q (pipes and walls included), each free span of 1.5 m or more, from its `down` end (the higher end)
// always and its `up` end when the rise is under 1.0 m, a kicker lip lies within 4 m before that end and within 25 degrees, or the rail is a cross rail. Approaches: `ride` (on the snow, 14 m lead
// along the entry tangent, or along the fall line where that is a climb: as glacierPlay.mjs railTrial), `drop` (airborne, from 6 m back and 1.2 m above the entry on the ballistic path that meets it),
// `feed` (a kicker's flight into the rail, at its design speed and at 1.25 x). Inputs `aim` (none) and `tap`. Needs process.env.JJ_MAP = 'glacier' before import.
import { createRider } from '../src/sim/rider.js';
import { groundAt } from '../src/park/terrain.js';
import { RAILS_Q, railAt } from '../src/sim/railQuery.js';
import { KICKERS } from '../src/park/layout.js';
import { pathMiss } from '../src/sim/approachPredict.js';
import { fallDir, speedAt } from './glacierPlay.mjs';

export const DEG = Math.PI / 180;
export const FULL = { offs: [0, 0.75, -0.75, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6], herrs: [0, 10, -10, 25, -25, 45, -45, 75, -75], vk: [1, 1.3] };
export const SUB = { offs: [0, 1.5, -1.5, 4.5, -4.5], herrs: [0, 25, -25, 75], vk: [1] };
export const CROSS_IDS = ['MR24', 'XR3', 'LR39', 'LR33', 'LR16', 'LR5', 'LR45', 'LR1', 'MR25', 'LR44', 'LR28'];
const _a = {}, _b = {};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Every audited entry: { q, id, a, b (the span), s, sg (+1 enters at the span start going up the arc, -1 at its end), dir 'down' | 'up', x, y, z, hd (heading into the span), span, rise, cross, kicker (the feeding kicker or null) }. */
export function entries() {
  const out = [];
  for (const q of RAILS_Q) {
    const spans = (q.spans || [[0, q.length]]).filter(([a, b]) => b - a >= 1.5);
    for (const [a, b] of spans) {
      const pa = { ...railAt(q, a, {}) }, pb = { ...railAt(q, b, {}) }, rise = Math.abs(pa.y - pb.y);
      // `down` is the end a rider coming down the mountain enters: the one whose direction of travel has the larger component along the fall line (an up-rail such as LR54 or LR46
      // climbs along it); the other end is `up` (audited when the rise is under 1.0 m, a kicker feeds it, or it is a cross rail)
      const fdA = fallDir((pa.x + pb.x) / 2, (pa.z + pb.z) / 2), ca = ((pb.x - pa.x) * fdA[0] + (pb.z - pa.z) * fdA[1]) / (Math.hypot(pb.x - pa.x, pb.z - pa.z) || 1), highIsA = ca >= 0;
      for (const [s, sg, p] of [[a, 1, pa], [b, -1, pb]]) {
        const isHigh = (sg === 1) === highIsA, th = Math.hypot(p.tx, p.tz) || 1, hd = Math.atan2(sg * p.tx / th, sg * p.tz / th);
        let kicker = null;
        for (const k of KICKERS) { const hk = k.rot * DEG, lx = k.c[0], lz = k.c[1]; if (Math.hypot(lx - p.x, lz - p.z) <= 6 && Math.abs(wrap(hk - hd)) <= 25 * DEG && (p.x - lx) * Math.sin(hk) + (p.z - lz) * Math.cos(hk) > -1) { kicker = k; break; } }
        const cross = CROSS_IDS.includes(q.id);
        const dir = isHigh ? 'down' : 'up';
        if (dir === 'up' && !(rise < 1.0 || kicker || cross)) continue;
        out.push({ q, id: q.id, a, b, s, sg, dir, x: p.x, y: p.y, z: p.z, hd, span: b - a, rise, cross, kicker });
      }
    }
  }
  return out;
}

/** The straight path's closest approach (plan, m) to every rail whose bounding box is within 30 m, from the trial's start state, by the capture rule's definition (play.js PLAY.capture): the path read
 *  min(15 m, 0.9 s of travel) ahead against the first 5 m of the rail from each of its entries (both ends of each free span). */
export function missesFrom(x, z, h, v = 15) {
  const dx = Math.sin(h), dz = Math.cos(h), out = {}, H = Math.min(15, 0.9 * v);
  for (const q of RAILS_Q) {
    if (x < q.x0 - 30 || x > q.x1 + 30 || z < q.z0 - 30 || z > q.z1 + 30) continue;
    let best = Infinity;
    for (const [a, b] of (q.spans || [[0, q.length]])) {
      if (b - a < 1.5) continue;
      for (const [s, sg] of [[a, 1], [b, -1]]) {
        const p = railAt(q, s, _a), th = Math.hypot(p.tx, p.tz) || 1;
        pathMiss(x, z, dx, dz, H, p.x, p.z, sg * p.tx / th, sg * p.tz / th, 5, _m);
        if (_m.miss < best) best = _m.miss;
      }
    }
    if (best < Infinity) out[q.id] = best;
  }
  return out;
}
const _m = { miss: 0, s: 0, w: 0 };

/** One trial. approach 'ride' | 'drop'; mode 'aim' | 'tap'. Returns { locked (the audited rail first), first (the first rail locked), how, miss, ang, loose, held, frac, respawn, t, misses }. */
export function trial(en, { approach = 'ride', mode = 'aim', off = 0, herr = 0, vk = 1, lead = 14, maxT = 5, tapAt = 0.45, wantMisses = false } = {}) {
  const v = speedAt(en.z) * vk;
  let sx = Math.sin(en.hd), sz = Math.cos(en.hd), fall = false;
  if (approach === 'drop') lead = 6;
  else if (en.y - groundAt(en.x - sx * lead, en.z - sz * lead) > 6) { fall = true; const f = fallDir(en.x, en.z); sx = f[0]; sz = f[1]; }
  const px = en.x - sx * lead + sz * off, pz = en.z - sz * lead - sx * off;
  const h0 = (fall ? Math.atan2(en.x - px, en.z - pz) : en.hd) + herr * DEG;
  const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: h0 } });
  rd.speed = v;
  if (approach === 'drop') { // airborne: 6 m back and 1.2 m above the entry on the ballistic path that meets it
    const T = Math.hypot(en.x - px, en.z - pz) / v, g = 15, y0 = en.y + 1.2;
    rd.y = y0; rd.mode = 'AIR'; rd.vx = Math.sin(h0) * v; rd.vz = Math.cos(h0) * v; rd.vy = (en.y - y0 + 0.5 * g * T * T) / T; rd.airTime = 0.01; rd.landing = null; rd.air = { exclude: null, off: false, target: null };
  }
  const misses = wantMisses ? missesFrom(px, pz, h0, v) : null;
  const out = { id: en.id, locked: false, first: null, how: null, miss: null, ang: null, loose: false, held: 0, frac: null, respawn: null, t: 0, misses, bad: false, x: px, z: pz, h0 };
  let t = 0, seen = 0, tapped = false, s0 = null, sLast = null, endT = null;
  while (t < maxT && endT === null && !out.bad) {
    const dE = (en.x - rd.x) * Math.sin(rd.heading) + (en.z - rd.z) * Math.cos(rd.heading);
    const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && dE < tapAt * rd.speed + 0.5;
    if (pop) tapped = true;
    rd.step(1 / 120, { steer: 0, pop });
    t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z + rd.speed)) { out.bad = true; break; }
    if (out.first && rd.grind && rd.grind.s != null) { if (s0 === null) s0 = rd.grind.s; sLast = rd.grind.s; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'hop' && !e.into && !out.hop && rd.hopCands) out.hop = { pick: rd.hopCands[rd.hopPick].q.id, cands: rd.hopCands.map((c) => ({ id: c.q.id, miss: c.miss, hop: c.hop })) };
      if (e.type === 'grind' && !out.first) { out.first = e.rail; out.how = e.how; out.miss = e.miss; out.ang = e.ang; out.loose = e.loose; out.tLock = t; out.locked = e.rail === en.id; }
      // S6: a rail that lies on the same line behind another (MR14 behind MR12, LR9 behind LR7) is reached by riding the first one on: the trial goes on, no input, until the audited rail locks (`via`) or 4 s have passed
      else if (e.type === 'grind' && out.first && !out.locked && !out.via && e.rail === en.id) { out.via = e.how; out.viaT = t - out.tLock; }
      else if (e.type === 'grind-end' && out.first && out.locked && endT === null) { out.held = e.time; endT = t; }
      else if (e.type === 'respawn' && !out.respawn) out.respawn = e.reason;
    }
    if (out.first && !out.locked && (out.via || t > out.tLock + 4)) endT = t;
    if (!out.first && rd.mode === 'RIDE' && !tapped && dE < -3) break; // passed it on the snow
    if (!out.first && t > 1 && rd.mode === 'RIDE' && dE < -6) break;
  }
  out.t = t;
  if (out.locked && s0 !== null && sLast !== null) out.frac = Math.abs(sLast - s0) / en.span;
  return out;
}

/** A kicker feed: ride the kicker `k` at v from 20 m before its foot, offset `off`, aim or tap at the lip; the rail's lock is the result. */
export function feedTrial(en, { mode = 'aim', off = 0, vk = 1, maxT = 8 } = {}) {
  const k = en.kicker, hd = k.rot * DEG, sx = Math.sin(hd), sz = Math.cos(hd), fx = k.c[0] - sx * k.L, fz = k.c[1] - sz * k.L, lead = 20;
  const px = fx - sx * lead + sz * off, pz = fz - sz * lead - sx * off;
  const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: hd } });
  rd.speed = (k.v ?? 14) * vk;
  const out = { id: en.id, locked: false, first: null, how: null, miss: null, held: 0, respawn: null, bad: false, frac: null };
  let t = 0, seen = 0, tapped = false, s0 = null, sLast = null, done = false;
  while (t < maxT && !done && !out.bad) {
    const toLip = (k.c[0] - rd.x) * sx + (k.c[1] - rd.z) * sz;
    const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && toLip < 1.5 && toLip > -1;
    if (pop) tapped = true;
    rd.step(1 / 120, { steer: 0, pop }); t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z)) { out.bad = true; break; }
    if (out.first && rd.grind && rd.grind.s != null) { if (s0 === null) s0 = rd.grind.s; sLast = rd.grind.s; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'grind' && !out.first) { out.first = e.rail; out.how = e.how; out.miss = e.miss; out.locked = e.rail === en.id; if (!out.locked) done = true; }
      else if (e.type === 'grind-end' && out.first) { out.held = e.time; done = true; }
      else if (e.type === 'land' && !out.first) done = true;
      else if (e.type === 'respawn' && !out.respawn) out.respawn = e.reason;
    }
  }
  if (out.locked && s0 !== null && sLast !== null) out.frac = Math.abs(sLast - s0) / en.span;
  return out;
}
