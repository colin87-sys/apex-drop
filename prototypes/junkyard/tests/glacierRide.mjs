// Helper (not a test): rides a glacier line with the repo's autopilot and records what the tests check.
// Needs process.env.JJ_MAP = 'glacier' set before this is imported. The rider, launch law and autopilot are map 1's, unchanged.
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { mulberry32 } from '../src/park/layout.js';

const DT = 1 / 120;

/** One ride from the lift top to the finish (or `maxT` s). `seed` adds a smooth steering wobble of up to 0.04 (0 for none). */
export function ride(seed = 0, line = 'fall', { maxT = 300, wobbleAmp = 0.04, ap: apOpts = {} } = {}) {
  const r = createRider();
  const ap = createAutopilot({ line, ...apOpts });
  const rnd = mulberry32(seed || 1);
  let wobble = 0, target = 0, t = 0, seen = 0, finish = null, minSpeed = Infinity, maxSpeed = 0, nan = false;
  const out = { landings: [], takeoffs: [], rails: new Set(), gaps: [], respawns: [], grades: {}, walls: 0, bonks: 0, samples: [] };
  while (t < maxT && finish === null) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * wobbleAmp;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    const before = r.speed;
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))) });
    t += DT;
    if (!Number.isFinite(r.x + r.y + r.z + r.speed)) { nan = true; break; }
    minSpeed = Math.min(minSpeed, r.speedNow); maxSpeed = Math.max(maxSpeed, r.speedNow);
    if (Math.floor(t) !== Math.floor(t - DT)) out.samples.push([+t.toFixed(0), +r.x.toFixed(1), +r.y.toFixed(1), +r.z.toFixed(1), +r.speedNow.toFixed(1)]);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && e.from) out.takeoffs.push({ id: e.from, t, x: r.x, z: r.z, speed: before, predicted: r.landing ? { x: r.landing.x, z: r.landing.z, T: r.landing.time } : null, air: e.air });
      if (e.type === 'land' && e.from) { out.landings.push({ id: e.from, x: e.x, z: e.z, t, air: e.airTime, grade: e.grade, speed: e.speed }); out.grades[e.grade] = (out.grades[e.grade] || 0) + 1; }
      if (e.type === 'grind') out.rails.add(e.rail);
      if (e.type === 'gap') out.gaps.push(e.id);
      if (e.type === 'respawn') out.respawns.push({ t, reason: e.reason, x: r.x, z: r.z });
      if (e.type === 'wall') out.walls++;
      if (e.type === 'finish') finish = e.time;
    }
  }
  return { ...out, time: finish, x: r.x, y: r.y, z: r.z, minSpeed, maxSpeed, nan, elapsed: t, stats: { ...r.stats } };
}

// ---- R2 (PLAN 11, D13): one straight approach to a kicker, no input, and its flight against the spec's real ballistic distance ----
import { createRider as _createRider } from '../src/sim/rider.js';
import { groundAt as _groundAt } from '../src/park/terrain.js';
import { ADAPT as _ADAPT } from '../src/park/layout/glacier/adapt.js';
const DEG = Math.PI / 180;
/** The real game's drag-free flight (g = 10) off a kicker at real speed v (m/s), landing on the built ground (max of terrain and every mesh) along the
 *  heading: the spec's `ballistic_real_g` definition, recomputed at any speed (at 8, 12, 16 and 20 m/s it reproduces the spec's table: 507 of 524
 *  entries within max(1 m, 10%), median difference 0.25 m; the table's distances are rounded to 0.5 m and the interpolation between its four
 *  speeds is not usable, a landing surface changes between them). Returns the horizontal distance along the heading from the lip, or null. */
export function ballisticDist(k, v, g = 10) {
  const r = k.rot * DEG, sx = Math.sin(r), sz = Math.cos(r), th = k.lip * DEG, vx = v * Math.cos(th), vy = v * Math.sin(th);
  for (let t = 0.01; t < 8; t += 0.002) {
    const d = vx * t, y = k.lipY + vy * t - 0.5 * g * t * t;
    if (d > 0.3 && y <= _groundAt(k.c[0] + sx * d, k.c[1] + sz * d)) return d;
  }
  return null;
}
/** Rider from `dist` m before the kicker's own start, heading up its heading, steer 0. Returns what happened (took, land, flight, speeds, ratio). */
export function approach(k, dist, { maxT = 14 } = {}) {
  const r = k.rot * DEG, sx = Math.sin(r), sz = Math.cos(r), x = k.c[0] - sx * (k.L + dist), z = k.c[1] - sz * (k.L + dist);
  const rd = _createRider({ spawn: { x, z, y: _groundAt(x, z), heading: r } });
  let t = 0, seen = 0, took = null, land = null, bad = false, respawn = null;
  while (t < maxT && !land && !bad) {
    rd.step(1 / 120, { steer: 0 }); t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z + rd.speed)) { bad = true; break; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'takeoff' && e.from === k.id && !took) took = { speed: Math.hypot(rd.vx, rd.vy, rd.vz), vh: Math.hypot(rd.vx, rd.vz), vy: rd.vy, x: rd.x, z: rd.z, t };
      if (e.type === 'land' && took && !land) land = { grade: e.grade, air: e.airTime, x: e.x, z: e.z, speed: e.speed, from: e.from };
      if (e.type === 'respawn' && !respawn) respawn = e.reason;
    }
  }
  const out = { id: k.id, took: !!took, landed: !!(took && land), grade: land?.grade || null, bad, respawn, vDesign: k.v, vReal: k.vReal };
  if (took && land) {
    const dx = land.x - k.c[0], dz = land.z - k.c[1]; // from the lip, as the spec's distances are
    out.takeoffBeforeLip = (k.c[0] - took.x) * sx + (k.c[1] - took.z) * sz;
    out.flight = dx * sx + dz * sz; out.flightPlan = Math.hypot(dx, dz); out.air = land.air; out.lipSpeed = took.speed; out.launchAngle = Math.atan2(took.vy, took.vh) / DEG;
    out.vEq = took.speed / _ADAPT.SPEED_FACTOR; // the real speed that carries the same path at g = 10
    out.ballistic = ballisticDist(k, out.vEq); out.ballisticDesign = ballisticDist(k, k.vReal);
    out.ratio = out.ballistic ? out.flight / out.ballistic : null; out.ratioDesign = out.ballisticDesign ? out.flight / out.ballisticDesign : null;
  }
  return out;
}

// ---- R3 (PLAN 11, D13): one approach per grind line along its axis from 15 m above the high end of its longest free span ----
import { RAILS_Q as _RAILS_Q, railAt as _railAt } from '../src/sim/railQuery.js';
/** Grind lines with a free (not under the ground) span longer than `minSpan`; one entry per rail: the longest free span. */
export function freeSpans(minSpan = 4) {
  const out = [];
  for (const q of _RAILS_Q) {
    if (q.shape === 'pipe' || q.shape === 'wall') continue;
    const sp = q.spans || [[0, q.length]];
    const best = sp.reduce((b, s) => (s[1] - s[0] > b[1] - b[0] ? s : b), [0, 0]);
    if (best[1] - best[0] > minSpan) out.push({ q, s0: best[0], s1: best[1] });
  }
  return out;
}
export function railApproach({ q, s0, s1 }, lead = 15, { from = 'high' } = {}) {
  const a = _railAt(q, s0), b = _railAt(q, s1), flip = from === 'first' ? false : b.y > a.y, hi = flip ? b : a, lo = flip ? a : b;
  const dx = lo.x - hi.x, dz = lo.z - hi.z, l = Math.hypot(dx, dz) || 1, hd = Math.atan2(dx, dz), x = hi.x - dx / l * lead, z = hi.z - dz / l * lead;
  const rd = _createRider({ spawn: { x, z, y: _groundAt(x, z), heading: hd } });
  let t = 0, seen = 0, locked = false, ended = null, bad = false, hit = 0; const respawns = [];
  while (t < 9 && !bad && !ended) {
    rd.step(1 / 120, { steer: 0 }); t += 1 / 120;
    if (!Number.isFinite(rd.x + rd.y + rd.z)) { bad = true; break; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'grind' && e.rail === q.id) locked = true;
      if (e.type === 'grind-end' && e.rail === q.id) ended = { x: rd.x, z: rd.z, y: rd.y, t };
      if (e.type === 'respawn') respawns.push(e.reason);
      if (e.type === 'wall' && !locked) hit++;
    }
  }
  const exitAt = flip ? a : b; // the span's low end
  return { id: q.id, grade: q.rail.grade, locked, slid: !!ended, nan: bad, respawns, hitBefore: hit, highIsFirst: !(_railAt(q, s1).y > _railAt(q, s0).y), span: +(s1 - s0).toFixed(1), buried: !!q.spans, exitDist: ended ? Math.hypot(ended.x - exitAt.x, ended.z - exitAt.z) : null };
}
