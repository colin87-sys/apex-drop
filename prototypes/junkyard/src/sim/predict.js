// The air predictor and the rail lock: step a ballistic path at 1/60 s for up to AIR.PREDICT_MAX (6 s) over the snow, box tops
// and rails, and return the time left, the landing point and what it lands on. The same lock test decides in
// the simulation when an airborne rider lands on a rail, so a predicted rail landing is the one the rider makes.
// Pure: no three.js, no DOM.
import { assistStep } from './landAssist.js';
import { AIR, RAILS2 } from '../config.js';
import { PARAMS } from '../park/layout.js';
import { groundAt, snowAt, setRoofRef } from '../park/terrain.js';
import { solidAt } from '../park/solids.js';
import { railsNear, nearestOnRail, railAt, RAIL_Q_BY_ID } from './railQuery.js';
import { bodyInside } from './collide.js';
import { hyp } from './hyp.js';
import { lockScore } from './entryChoice.js';

const COS_LOCK = Math.cos(AIR.RAIL_LOCK_ANGLE);
// play assist (glacier only: layout/glacier/play.js): wider lock windows, and per-rail overrides; null on map 1
const PL = PARAMS?.play?.railLock || null, PLF = PARAMS?.play?.features || null;
const PCH = PARAMS?.play?.choose || null;
// PARAMS.railNearest (a real map that keeps the engine's own windows, no play layer): of the rails inside the window the one nearest the rider (3-D distance to its contact line; ties: the smaller heading difference) locks, not the first in the list. Off elsewhere.
const NEAREST = !!PARAMS?.railNearest;
const COS_PL = PL ? Math.cos(PL.angle) : COS_LOCK;
// (rail query outputs in their own literal shapes holding doubles: see _ra in rider.js)
const _n = { s: 0.5, d: 0.5, y: 0.5 }, _a = { x: 0.5, y: 0.5, z: 0.5, tx: 0.5, ty: 0.5, tz: 0.5 }, _near = [];

/**
 * railLock(x, y, z, vx, vy, vz, opts) -> { q, s, dir } or null
 * Lock onto a rail when within RAIL_LOCK_SIDE to the side of it, between RAIL_LOCK_BELOW under and
 * RAIL_LOCK_ABOVE above its riding line, falling, and travelling within RAIL_LOCK_ANGLE of it (either way).
 * opts: { exclude: rail id, off: true for no rails at all (a hop off a rail end), target: rail id that is also
 * caught while rising and with a wider window (a hop-on or a gap pop aimed at it) }.
 */
export function railLock(x, y, z, vx, vy, vz, opts = {}) {
  let best = null, bs = Infinity;
  // play assist (choose): a rider on its way to the rail it aimed at (a hop-on, an air aim) is not taken by another rail it passes on the way: the aimed rail is ahead, close and not
  // above the rider's reach, so the others wait for it (once it is passed or out of reach they lock as ever)
  let committed = false;
  if (PCH && opts.target && opts.target !== opts.exclude && !opts.off && RAIL_Q_BY_ID[opts.target]) {
    const tq = RAIL_Q_BY_ID[opts.target], nt = nearestOnRail(tq, x, z, _n);
    if (nt.d <= PL.targetSide + PCH.commitSide && y - nt.y >= -PL.targetBelow) {
      const a = railAt(tq, nt.s, _a);
      if ((a.x - x) * vx + (a.z - z) * vz > PCH.commitAhead * (hyp(vx, vz) || 1) && Math.min(nt.s, tq.length - nt.s) > -1) committed = true;
    }
  }
  const near = railsNear(x, z, _near);
  for (let qi = 0; qi < near.length; qi++) {
    const q = near[qi];
    if (q.id === opts.exclude) continue;
    const isT = q.id === opts.target;
    if (committed && !isT) continue;
    if (!isT && (opts.off || vy > 0)) continue;
    const n = nearestOnRail(q, x, z, _n);
    // rails 2: a committed rail (the air's target; every rail when the commit is being predicted) is a promised lock: the commit distance to the side, a wide height window, no angle limit
    const W = opts.wide, wq = !!W && (isT || opts.wideAll);
    // (W.also, PARAMS.railSnap: the wide window is tried first and the engine's own window still holds after it: a tap's hop onto a pipe set in a bank is
    // caught on the way up, as before)
    if (wq) wide: {
      if (n.d > Math.max(q.lockSide, W.side)) { if (W.also) break wide; continue; }
      const wdy = y - n.y;
      if (wdy > W.above || wdy < -W.below) { if (W.also) break wide; continue; }
      const wa = railAt(q, n.s, _a), wth = hyp(wa.tx, wa.tz) || 1, whs = hyp(vx, vz) || 1;
      const wc = (vx * wa.tx + vz * wa.tz) / (wth * whs);
      // along the rail the way the rider is moving across it; a dead-square crossing goes downhill
      let wdir = Math.abs(wc) < 0.05 ? (wa.ty > 0 ? -1 : 1) : wc > 0 ? 1 : -1;
      if ((wdir > 0 ? q.length - n.s : n.s) < RAILS2.MIN_LEFT) { wdir = -wdir; if ((wdir > 0 ? q.length - n.s : n.s) < RAILS2.MIN_LEFT) { if (W.also) break wide; continue; } }
      return { q, s: n.s, dir: wdir };
    }
    const ov = PL ? PLF?.[q.id]?.lock : null;
    if (n.d > (PL ? Math.max(q.lockSide, ov?.side ?? PL.side, isT ? PL.targetSide : 0) : isT ? Math.max(q.lockSide, AIR.RAIL_TARGET_SIDE) : q.lockSide)) continue;
    const dy = y - n.y;
    if (PL) { if (dy > (ov?.above ?? PL.above) || dy < -Math.max(ov?.below ?? PL.below, isT ? PL.targetBelow : 0)) continue; }
    else if (dy > AIR.RAIL_LOCK_ABOVE || dy < -(isT ? AIR.RAIL_TARGET_BELOW : AIR.RAIL_LOCK_BELOW)) continue;
    const a = railAt(q, n.s, _a);
    const th = hyp(a.tx, a.tz) || 1, hs = hyp(vx, vz) || 1;
    const c = (vx * a.tx + vz * a.tz) / (th * hs);
    // (a rail's own targetAngle: the wider window it is caught in when aimed at, as Three Lines' Maple 136 off 138's end, about 80 degrees round)
    const cl = isT && q.rail?.targetAngle ? Math.cos(q.rail.targetAngle) : PL ? (ov?.angle ? Math.cos(ov.angle) : COS_PL) : COS_LOCK, dir = c >= cl ? 1 : c <= -cl ? -1 : 0;
    if (!dir) continue;
    const left = dir > 0 ? q.length - n.s : n.s;
    if (left < 0.5) continue;
    // play assist (choose): of the rails inside the window the best fit locks (lateral offset, heading error, height, the aimed one first), not the first in the list
    if (!PCH && !NEAREST) { const sc = n.d + 0.5 * Math.abs(dy) - (isT ? 0.8 : 0); if (sc < bs) { bs = sc; best = { q, s: n.s, dir }; } continue; } // map 1 (rail lock rule): the nearest wins
    // (nearest: the 3-D distance in 0.05 m steps, so at a crossing, where the distances tie, the rail the heading matches better wins)
    const sc = PCH ? lockScore(PCH, n.d, dy, Math.acos(Math.min(1, Math.abs(c))), isT) : Math.floor(hyp(n.d, dy) / 0.05) * 0.05 + 0.04 * Math.acos(Math.min(1, Math.abs(c))) / 1.5708;
    if (sc < bs) { bs = sc; best = { q, s: n.s, dir }; }
  }
  return best;
}

/**
 * predictAir({ x, y, z, vx, vy, vz }, { rails }) -> { time, x, y, z, surface, rail, maxAbove }
 * surface is 'snow', a solid id or a rail id (then `rail` is { q, s, dir }); time is Infinity if nothing is hit
 * within AIR.PREDICT_MAX (6 s; the Last Send is 3.8 s). maxAbove is the greatest height of the path above the
 * ground beneath it. `rails` is the railLock options of this air (false leaves rails out).
 * `colliders` (physics audit C3): also test an upright body against the park's solid and overhead colliders at each
 * step; the result's `hit` is the first one met, { id, cls, time, x, y, z }, or null (the landing is still computed
 * as if it were passed through).
 */
// E6 (a map with roofs, PARAMS.meshRoofs): the rider reads a roof's top as ground only up to its feet plus a step, the reference set each step from its height then;
// the predicted path advances that reference the same way, step by step, and gives the caller's back at the end (null: a map with no roofs, nothing to do)
const AIR_DRAG = PARAMS?.airDrag || 0; // Three Lines only (PLAN 6.3)
const ROOF_STEP = PARAMS?.meshRoofs ? (PARAMS.roofStep ?? 1.0) : null;
export function predictAir(s, opts = {}) {
  if (ROOF_STEP === null) return predictPath(s, opts);
  const keep = setRoofRef(Infinity);
  try { return predictPath(s, opts); } finally { setRoofRef(keep); }
}
function predictPath(s, { dt = AIR.PREDICT_DT, maxTime = AIR.PREDICT_MAX, gravity = AIR.GRAVITY, rails = {}, colliders = false, assist = 0 } = {}) {
  let { x, y, z, vx, vy, vz } = s;
  let t = 0, maxAbove = 0, hit = null;
  while (t < maxTime) {
    // the landing assist (landAssist.js): the horizontal speed eases toward `assist` as the rider's does
    if (assist > 0) { const hs = Math.hypot(vx, vz); if (hs > assist) { const k = assistStep(hs, assist, dt) / hs; vx *= k; vz *= k; } }
    if (ROOF_STEP !== null) setRoofRef(y + ROOF_STEP);
    if (AIR_DRAG) { const f = 1 / (1 + AIR_DRAG * Math.hypot(vx, vz) * dt); vx *= f; vz *= f; } // PARAMS.airDrag, as stepAir
    const nx = x + vx * dt, nz = z + vz * dt;
    const nvy = vy - gravity * dt;
    const ny = y + (vy + nvy) * 0.5 * dt;
    if (rails) {
      const lk = railLock(nx, ny, nz, vx, nvy, vz, rails);
      if (lk) return { time: t + dt, x: nx, y: ny, z: nz, surface: lk.q.id, rail: lk, maxAbove, hit };
    }
    if (colliders && !hit) {
      const c = bodyInside(nx, ny, nz, 0);
      if (c) hit = { id: c.group || c.id, cls: c.cls, time: t + dt, x: nx, y: ny, z: nz };
    }
    const g = groundAt(nx, nz);
    if (ny <= g) {
      // refine the touchdown inside the step
      const g0 = groundAt(x, z);
      const a = y - g0, b = ny - g;
      const f = a - b > 1e-6 ? Math.min(1, Math.max(0, a / (a - b))) : 1;
      const lx = x + vx * dt * f, lz = z + vz * dt * f;
      const solid = solidAt(lx, lz);
      const surface = solid && groundAt(lx, lz) > snowAt(lx, lz) + 1e-3 ? solid.id : 'snow';
      return { time: t + dt * f, x: lx, y: groundAt(lx, lz), z: lz, surface, rail: null, maxAbove, hit };
    }
    maxAbove = Math.max(maxAbove, ny - g);
    x = nx; y = ny; z = nz; vy = nvy; t += dt;
  }
  return { time: Infinity, x, y, z, surface: null, rail: null, maxAbove, hit };
}

/** Time until a ballistic path from height y with upward speed vy falls to height h (Infinity if never). */
export function timeToHeight(y, vy, h, gravity = AIR.GRAVITY) {
  const disc = vy * vy + 2 * gravity * (y - h);
  if (disc < 0) return Infinity;
  return (vy + Math.sqrt(disc)) / gravity;
}
