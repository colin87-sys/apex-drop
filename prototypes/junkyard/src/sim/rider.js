// The rider: a point with a heading and a speed, never a physics body, so nothing can tip it over. Three states
// only, RIDE, AIR and GRIND (rails, ledges, pipes and the tow ropes). No fall, crash or bail state exists.
// Pure: no three.js, no DOM. Park axes: x = px (rider's right facing downhill), y up, z = pz (down the hill).
// Heading 0 faces straight downhill (+z); positive heading turns toward +x. Steer +1 turns right.
//
//   const r = createRider();
//   r.step(dt, { steer, pop });   // input from gestures or the autopilot; pop is a one-step trigger
//   r.events                      // [{ type: 'takeoff' | 'land' | 'pop' | 'respawn' | 'lap' | 'wall' | 'hop' |
//                                 //    'grind' | 'grind-style' | 'grind-end' | 'gap' | 'bonk' | 'roof' | 'tow', ... }]
//
// Input: { steer (-1..1), pop (one step: a tap or flick up on the ground or a rail), press (held drag-down),
// flipPress (one step: flick down on a rail), flick (one step: a direction, in the air or popping off a rail),
// tap (one step: in the air), slash (one step), hold (held), grab (indy | method | tail | mute | stalefish) }.
import { CHECK, CROUCH, RIDE, AIR, GRIND, SCORE, KMH, PUMP, BOOST, LANE_STAKES, PIPE, LINK, LAUNCH, COLLIDE, DEFLECT, SET, JIB, LANDING, AIRFLOW, BAR, TRICK, TARGETS, RAILS2 } from '../config.js';
import { MAP_ID } from '../park/map.js';
import { deflect, knockOf, freeGraze } from './deflect.js';
import { pathMiss, predictScore } from './approachPredict.js';
import { barLayout } from './timingBar.js';
import { SCENERY_BOXES, KICKERS, RAMPS, RAILS, BOXES, PARK, QUARTERS, SPINES, GAPS, LINES, kickerSpan, TOW_RELEASE_AIM, FINISH, LIFT_GATES, GROUND, TERRAFORM, PARAMS } from '../park/layout.js';
import { rotFrame, toLocal, toWorldFrame, quarterExtent } from '../park/footprints.js';
import { polyQuery } from './convex.js';
import { groundAt, groundTopAt, HAS_ROOFS, setRoofRef, snowAt, slopeAlong, shapeInfo, limitsAt, surfaceAt, inGarden } from '../park/terrain.js';
import { SOLIDS, solidAt } from '../park/solids.js';
import { POP_ZONES, RESPAWN_POINTS, SPAWN, BONK_TARGETS, laneAt } from '../park/zones.js';
import { predictAir, railLock, timeToHeight } from './predict.js';
import { landingSlopes, placeOn, assistStep, fallAt } from './landAssist.js';
import { createTricks, grabOf, peakWindow } from './tricks.js';
import { createJib, stanceCell, leanOf, columnOf, BASE_STANCE } from './jib.js';
import { railEntry } from './railEntry.js';
import { shapeLaunch, perfectPopUp, popLaunch, snowWall } from './launch.js';
import { airContacts, newContacts, bodyInside } from './collide.js';
import { createObjectSense, ringFrom } from './objects.js';
import { createTouches } from './touches.js';
import { wallsNear, wallAt, wallDist, wallSpan } from '../park/colliders.js';
import { RAILS_Q, RAIL_Q_BY_ID, railAt, nearestOnRail, railsNear, inSpan, spanLeft, TOWS_Q, towAt } from './railQuery.js';
import { hyp } from './hyp.js';
import { entryScore } from './entryChoice.js';
import { createSled } from './sled.js';
import { ilog } from '../input/inputlog.js';
import { NAT, NAT_IDS, naturalAt, isBackcountry } from '../park/natural.js';

// collisions stage C9 (FABLE-OBJECT-COLLISION-PLAN.md 1.2): the rideable boxes' sides as walls under the law, for the
// sides out of the hop's reach (top more than BOX_HOP_MAX + 0.1 over the feet); lower sides keep the hop and riding on
const BOX_MAT = { container: 'metal', bus: 'metal', funbox: 'wood', cabin: 'wood', box: 'wood', slab: 'rock', block: 'rock', building: 'rock', dock: 'rock' };
const BOX_AIR = { air: true };
// (the same fields in the same order as colliders.js's box walls, so the hot paths see one shape; a Set marks them)
const BOX_WALLS = SOLIDS.map((b) => ({ id: b.id, kind: 'box', px0: b.px0, px1: b.px1, pz0: b.pz0, pz1: b.pz1, y0: b.bottom + 0.3, y1: b.top, thick: 'wall', mat: BOX_MAT[b.kind] || 'wood' }));
const RIDE_BOX = new Set(BOX_WALLS);

const QUARTER_BY_ID = Object.fromEntries(QUARTERS.map((q) => [q.id, q]));
const BOX_BY_ID = Object.fromEntries(SOLIDS.map((b) => [b.id, b]));
const GAP_BY_RAIL = Object.fromEntries(GAPS.filter((g) => g.to).map((g) => [g.from, g]));
const KICKER_BY_ID = Object.fromEntries(KICKERS.map((k) => [k.id, k]));
/**
 * The target layer's `reach` gap (TARGET_LAYER_PLAN.md 2.4): a landing at (x, z) in the frame of its kicker, `along`
 * its heading from the lip and `side` across it, is at least `reach` m along and within `side` m of the axis.
 */
/** One landing off a kicker of a chain gap (TRIPLE CROWN, the Yard lines). `run` is the rider's shared chain progress,
 * `chain` the gap's kicker ids, `from` the kicker just flown (in `chain`), `inZone` whether it landed in its zone. The
 * chain's first kicker landed starts it afresh, whatever another chain left before it (feel pass Y: several chains share
 * the progress); a later kicker extends it only when what is stored is this chain's own prefix, so landing YLB1 and then
 * joining the Fork at YLF2 is not two thirds of TINES (Codex review on PR 188). Returns true when the chain completes. */
export function chainStep(run, chain, from, inZone) {
  const i = chain.indexOf(from);
  if (i > 0 && i === run.length && run.every((k, j) => k === chain[j]) && inZone) run.push(from);
  else if (i === 0 && inZone) { run.length = 0; run.push(from); } else run.length = 0;
  if (run.length === chain.length) { run.length = 0; return true; }
  return false;
}

export function reachHit(gp, x, z) {
  const k = KICKER_BY_ID[gp.from];
  if (!k) return false;
  const rot = ((k.rot || 0) * Math.PI) / 180, sn = Math.sin(rot), cs = Math.cos(rot), dx = x - k.c[0], dz = z - k.c[1];
  return dx * sn + dz * cs >= gp.reach && Math.abs(dx * cs - dz * sn) <= (gp.side ?? TARGETS.GAP_GUIDE.SIDE);
}
/** Did a landing at pz z from kicker `id` come down inside that kicker's landing zone (`land`)? */
export const inLandingZone = (id, z) => { const k = KICKER_BY_ID[id]; return !!(k && k.land && z >= k.land[0] && z <= k.land[1]); };
// the rail query outputs: their own literal shapes holding doubles (a bare {} shares V8's map transitions with every other {} that
// gains an x, and one that stores a non-number there makes every double stored here a new heap number: most of a step's garbage)
const RAIL_OUT = () => ({ x: 0.5, y: 0.5, z: 0.5, tx: 0.5, ty: 0.5, tz: 0.5 });
const _ra = RAIL_OUT(), _rb = RAIL_OUT(), _rn = { s: 0.5, d: 0.5, y: 0.5 }, _tw = { x: 0.5, z: 0.5, dx: 0.5, dz: 0.5, y: 0.5 }, _hopCands = [], _hopPool = [], _nearHop = [], _nearLand = [], _nearX = [], _mg = [0, 0];
// Per-map play assist (glacier only, layout/glacier/play.js): null on map 1, so every `PLAY?.x ?? default` below is the engine's own value there.
const PLAY = PARAMS?.play || null;
// the ground hug (RIDE.HUG) is on for this map; JJ_GLACIER_HUG=0 turns it off (A/B, the bit-for-bit golden rides)
const HUG_MAP = !!RIDE.HUG?.MAPS?.includes(MAP_ID) && (typeof process === 'undefined' || process.env?.JJ_GLACIER_HUG !== '0');
const RAIL_MAGNET_RANGE = PARAMS?.rail?.magnetRange ?? AIR.RAIL_MAGNET_RANGE; // a map names its own air magnet reach (PARAMS.rail, Frozen Wood); the others keep the engine's
// PARAMS.railTransfer (Frozen Wood, PLAN C7b rule 4 and 5): a rider that leaves a rail (a pop, or the end of the rail) with another rail within `reach` of it, ahead, is aimed at the nearest of
// those (PARAMS.railTransfer.aimed, Frozen Wood: only one the rider steers toward or one that continues its line within `autoTurn`, never against the steer): the travel turns to that rail's direction (up to `turnMax`) and it is the target of the next lock, so rails that join, cross or sit side by side hand the rider on. Null elsewhere.
const XFER = PARAMS?.railTransfer || null;
// Frozen Wood (coin, 7 Dec): a kicker that throws the rider at a rail makes that rail the air's target: the rail whose entry lies on the launch line (within `side` m across and
// `angle` of the travel, `reach` m ahead at most and no further than the natural landing plus `past`) takes the flight, which is trued up onto it (the upward speed changed by at most
// `up` / `down` m/s, the plan direction by the `side` offset at most): a rider lined up with the rail locks on, one that is off rides snow. Null elsewhere.
const KICK_RAIL = PARAMS?.kickRail || null;
const PRED = PLAY?.predict || null; // D19: predictive, smooth capture (null: the D18 layer, or map 1)
const _pm = { miss: 0, s: 0, w: 0 };
const CAP_PP = { maxLen: 15, horizon: 0.9, railLen: 5 }; // S2c: the path read for the capture rule when the predictive layer is off
const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const _rg0 = [0, 0], _rg1 = [0, 0], _rgm = [0, 0];
const regionEdges = (z, out) => PLAY.regionAt(z, out);
/** The entries of a rail: signed arc lengths, +s a forward entry at the start of a free span, -s a backward entry at its end (ridden the other way). Cached on the rail. */
/** PARAMS.straightIn: a rail's two ends as autoHopOn entries (s of each span's start, and minus its end: ridden the other way), cached apart from railEntries. */
function straightEnds(q) {
  if (q._ends) return q._ends;
  const out = [];
  // (the first entry is the engine's own, s 0, so a rail's usual hop-on is unchanged; the far end is the rail's length, ridden the other way)
  return (q._ends = q.length >= 1.5 ? [0, -q.length] : [0]);
}
function railEntries(q, both) {
  if (q._entries) return q._entries;
  const sp = q.spans || [[0, q.length]], out = [];
  for (const [a, b] of sp) {
    if (b - a < 1.5) continue;
    out.push(a);
    if (both) out.push(-b);
  }
  return (q._entries = out.length ? out : [0]);
}

export const MODE = { RIDE: 'RIDE', AIR: 'AIR', GRIND: 'GRIND' };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// Line-magnet entries: a kicker's uphill edge, a rail's first point, a ramp's foot. Each also has the
// direction the feature is ridden (`dir`, a heading) and its run (from the entry to `z1`, within `half` of its
// centre line): once on the run the magnet straightens the rider onto that direction instead of the entry.
// Dense park: an alternative feature (`alt`, layout/field.js) only pulls a rider already lined up with it (within
// RIDE.ALT_MAGNET_SIDE of its width across), so a field of options beside a line never drags the line's rider off it.
// A kicker of a line beside the lanes (`sideLine`, layout/yardlines.js: feel pass Y) only pulls a rider heading down it
// (within RIDE.MAGNET_CONE of its direction), so a rider turning in a neighbouring lane (the Luge's berms) is not pulled.
// A turned kicker (a hip) is ridden along its turn.
export const MAGNET_ENTRIES = [
  ...KICKERS.map((k) => {
    const s = kickerSpan(k), h = (k.rot || 0) * Math.PI / 180;
    const fr = k.rot ? rotFrame(k) : null, e = fr ? toWorldFrame(fr, k.c[0], s.z0) : [k.c[0], s.z0];
    // a map with turned features (the Glacier): the run and the approach are tested in the kicker's own frame (PLAN 7.3)
    const tf = PARAMS?.turnedFeatures && k.turned && k.rot ? { fr, u0: k.c[0], v0: s.z0, v1: s.lip } : null;
    return { id: k.id, x: e[0], z: e[1], dir: h, z1: e[1] + (s.lip - s.z0) * Math.cos(h), half: k.W / 2, alt: !!k.alt, side: !!k.sideLine, cluster: k.cluster || null, tf };
  }),
  ...RAILS.map((r) => ({ id: r.id, x: r.pts[0][0], z: r.pts[0][1], dir: Math.atan2(r.pts[1][0] - r.pts[0][0], r.pts[1][1] - r.pts[0][1]), z1: r.pts[0][1] + 1, half: 0.6, alt: !!r.alt })),
  ...RAMPS.map((r) => ({ id: r.id, x: r.px, z: r.pz0, dir: 0, z1: r.pz1, half: r.W / 2, alt: !!(r.part && BOXES.find((b) => b.id === r.part)?.alt) })),
  // play assist: the far end of a rail pulls a rider heading along it the other way (never in the first loop: `z1` is behind its start)
  ...(PLAY?.magnet?.bothEnds ? RAILS.map((r) => { const n = r.pts.length, a = r.pts[n - 1], b = r.pts[n - 2]; return { id: r.id, x: a[0], z: a[1], dir: Math.atan2(b[0] - a[0], b[1] - a[1]), z1: a[1] - 1, half: 0.6, alt: !!r.alt, rail: true }; }) : []),
];
for (const e of MAGNET_ENTRIES) if (!('rail' in e) && RAILS.some((r) => r.id === e.id)) e.rail = true;

// Run-in governor zones (PLAN-v2 section 6): every kicker with a design speed `v`, its width plus GOV_SIDE each
// side, from GOV_BEFORE (or its own `govBefore`) before the ramp foot to the lip. Corrections C46: gain GOV_TALL
// on ramps GOV_TALL_H m and taller, and on ramps taller than that it only pushes (a kicker may set `gov`, `oneSided`).
// Kicker clusters (FABLE-FEATURE-PLAN 3.1): a member's zone has no GOV_SIDE margin on a seam edge (its neighbour must
// not inherit its speed target), is tested in the member's own frame, and an alternative member's starts
// CLUSTER_GOV_BEFORE m before its foot (the choice of member is made by then).
const CLUSTER_GOV_BEFORE = 12;
const CLUSTER_SIDE_WALL = 0.35; // m: a member's side higher than this above the rider is a wall (the side-wall rule)
const CLUSTER_WALL_TURN = 3; // rad/s: the heading eases along the member while held off its side
const CLUSTER_DROP_AIR = 0.6; // s: a side drop off a member scores only with this much air
export const GOV_ZONES = KICKERS.filter((k) => k.v).map((k) => {
  const s = kickerSpan(k);
  const tall = k.H >= RIDE.GOV_TALL_H;
  const before = k.govBefore ?? (k.cluster && k.alt ? CLUSTER_GOV_BEFORE : RIDE.GOV_BEFORE);
  return { id: k.id, v: k.v, lipY: k.lipY ?? null, gain: k.gov ?? (tall ? RIDE.GOV_TALL : RIDE.GOV), oneSided: k.oneSided ?? k.H > RIDE.GOV_TALL_H,
    px0: k.c[0] - k.W / 2 - (k.seamL ? 0 : RIDE.GOV_SIDE), px1: k.c[0] + k.W / 2 + (k.seamR ? 0 : RIDE.GOV_SIDE), pz0: s.z0 - before, pz1: s.lip,
    fr: (k.cluster || (PARAMS?.turnedFeatures && k.turned)) && k.rot ? rotFrame(k) : null };
});
const _gz = [0, 0];
export function govZoneAt(x, z) {
  for (let i = 0; i < GOV_ZONES.length; i++) { // (indexed loops in the per-step lookups: no iterator garbage)
    const g = GOV_ZONES[i];
    let u = x, v = z;
    if (g.fr) { toLocal(g.fr, x, z, _gz); u = _gz[0]; v = _gz[1]; }
    if (u >= g.px0 && u <= g.px1 && v >= g.pz0 && v <= g.pz1) return g;
  }
  return null;
}

// The line guide's polylines: every suggested line, with its cumulative length.
const GUIDE_LINES = Object.entries(LINES).map(([name, pts]) => {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let z0 = Infinity, z1 = -Infinity;
  for (const p of pts) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  return { name, pts, L, z0, z1 };
});

/** The nearest suggested line within `range`: { line, s (distance along it), d } or null. */
export function nearestLine(x, z, range = RIDE.GUIDE_RANGE) {
  let best = null, bd = range;
  for (const ln of GUIDE_LINES) {
    if (z < ln.z0 - range || z > ln.z1 + range) continue;
    const P = ln.pts;
    for (let i = 0; i + 1 < P.length; i++) {
      const ax = P[i][0], az = P[i][1], vx = P[i + 1][0] - ax, vz = P[i + 1][1] - az, L2 = vx * vx + vz * vz || 1e-9;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1);
      const d = hyp(ax + vx * t - x, az + vz * t - z);
      if (d < bd) { bd = d; best = { line: ln, s: ln.L[i] + t * Math.sqrt(L2), d }; }
    }
  }
  return best;
}
/** The point `s` metres along a guide line (past its end: its end). */
function linePoint(ln, s) {
  const P = ln.pts, L = ln.L;
  if (s >= L[L.length - 1]) return P[P.length - 1];
  let i = 1;
  while (L[i] < s) i++;
  const t = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1);
  return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t];
}

/** The vertical speed of a rider riding the ground at (x, z) along its heading at its speed (0 in the Scrap
 *  Garden, as today: its spawns are on gentle snow and its tested approaches start from rest vertically). */
function groundVy(r) {
  if (inGarden(r.x, r.z)) return 0;
  const sl = slopeAlong(r.x, r.z, r.heading, 0.25);
  return Math.abs(sl) < slopeCap(r.x, r.z) ? -Math.tan(sl) * r.speed : 0;
}
/** The steepest ground that counts as a slope at (x, z), not a step: 0.7 rad (40 degrees) by a box and inside the
 *  Scrap Garden, as today; on the mountain's snow RIDE.SNOW_SLOPE_MAX, so the cornice and the Last Send's 50 degree
 *  lip are ridden as slopes (park v2 step 4). */
function slopeCap(x, z) {
  return inGarden(x, z) || solidAt(x, z) ? 0.7 : RIDE.SNOW_SLOPE_MAX;
}
/** The kicker a takeoff at (x, z) left from (within its width, between its run-up start and 1 m past the lip). A
 *  turned kicker (a hip) is tested in its own unturned frame. */
const KICKER_BOXES = KICKERS.filter((k) => !k.cluster).map((k) => { const s = kickerSpan(k); return { id: k.id, cx: k.c[0], half: k.W / 2 + 0.5, z0: s.z0, z1: s.lip + 1, fr: k.rot ? rotFrame(k) : null }; });
const _kl = [0, 0];
// Kicker clusters (layout/field.js cluster, FABLE-FEATURE-PLAN 3.1): members touch, so the first box in a list would
// name a neighbour at a seam. A member is found in its own (turned) frame, the one whose strip holds the point.
const CLUSTER_Q = KICKERS.filter((k) => k.cluster).map((k) => ({ k, s: kickerSpan(k), fr: k.rot ? rotFrame(k) : null }));
const _cl = [0, 0];
/** The cluster member under (x, z): the one whose strip holds the point (or comes nearest, within `margin` m
 *  outside it), in its own frame, from its foot to 1 m past its lip; with `toEnd`, to the end of its shape (its deck
 *  and back face). Null when no member does. */
export function clusterMemberAt(x, z, margin = 0.25, toEnd = false) {
  let best = null, bd = margin, inside = 0;
  for (let i = 0; i < CLUSTER_Q.length; i++) {
    const q = CLUSTER_Q[i];
    let u = x, v = z;
    if (q.fr) { toLocal(q.fr, x, z, _cl); u = _cl[0]; v = _cl[1]; }
    if (v < q.s.z0 || v > (toEnd ? q.s.z1 : q.s.lip + 1)) continue;
    const d = Math.abs(u - q.k.c[0]) - q.k.W / 2;
    if (d <= 0) inside++;
    if (d < bd) { bd = d; best = q.k; }
  }
  // inside two strips (a turned member's foot under its neighbour's): the face that is higher there is ridden
  if (inside > 1) { const sh = shapeInfo(x, z); if (sh.id && CLUSTER_Q.some((q) => q.k.id === sh.id)) return CLUSTER_Q.find((q) => q.k.id === sh.id).k; }
  return best;
}
/**
 * Control review L1: the STOMP window for an air of T s coming down at vyDown m/s: { W, arm, Wd } (s). Active-reload
 * plan R2: Wd, the gold block, is W x d (the tricks' difficulty, BAR.DIFF), never under BAR.W_FLOOR; ARM stays ARM_K W.
 */
export function landWindow(T, vyDown = 0, d = 1) {
  const W = clamp(LANDING.W_BASE + LANDING.W_PER_S * (T - 1), LANDING.W_MIN, LANDING.W_MAX) + (vyDown > LANDING.FAST_FALL ? LANDING.FAST_ADD : 0);
  return { W, arm: LANDING.ARM_K * W, Wd: BAR.RULES ? Math.max(BAR.W_FLOOR, W * d) : W };
}

export function kickerAt(x, z) {
  if (CLUSTER_Q.length) { const m = clusterMemberAt(x, z); if (m) return m.id; }
  for (let i = 0; i < KICKER_BOXES.length; i++) {
    const b = KICKER_BOXES[i];
    let u = x, v = z;
    if (b.fr) { toLocal(b.fr, x, z, _kl); u = _kl[0]; v = _kl[1]; }
    if (Math.abs(u - b.cx) <= b.half && v >= b.z0 && v <= b.z1) return b.id;
  }
  return null;
}
const SPINE_BOXES = SPINES.map((s) => ({ id: s.id, px: s.px, half: s.W / 2 + 0.5, z0: s.pz0, z1: s.pz1 + 1 }));
const ROLLERS = TERRAFORM.filter((t) => t.kind === 'roller'), ROLLER_IDS = new Set(ROLLERS.map((t) => t.id));
/** The feature a take-off at (x, z) leaves from: a kicker (turned or not), a spine (either side of its ridge), a
 *  quarter or bank (its face or deck), or a terrain roller. Null on plain snow. */
export function takeoffIdAt(x, z) {
  const k = kickerAt(x, z);
  if (k) return k;
  for (const s of SPINE_BOXES) if (Math.abs(x - s.px) <= s.half && z >= s.z0 && z <= s.z1) return s.id;
  const sh = shapeInfo(x, z);
  if (sh.kind === 'quarter' && sh.h > 0.05) return sh.id;
  // a terrain kicker: a roller of the mountain's terraform (FABLE-REVIEW 3.5)
  for (const t of ROLLERS) if (Math.abs(x - t.c[0]) <= t.a && Math.abs(z - t.c[1]) <= t.b) return t.id;
  return null;
}

// ---- Contour walls: each mountain quarter and bank (FABLE-REVIEW 2a), in its own unturned frame ----
// `contour: false` keeps a quarter on the old launch (the Scrap Garden's Q1 and Q2 by default).
export const isContour = (q) => q.contour ?? q.zone !== 'garden';
const smooth01 = (t) => { const x = t < 0 ? 0 : t > 1 ? 1 : t; return x * x * (3 - 2 * x); };
export const WALL_GEOM = Object.fromEntries(QUARTERS.filter(isContour).map((q) => {
  const e = quarterExtent(q), fr = q.rot ? rotFrame(q) : null;
  const U = fr ? [fr.cos, -fr.sin] : [1, 0], V = fr ? [fr.sin, fr.cos] : [0, 1];
  const N = [U[0] * e.side, U[1] * e.side];
  const sR = Math.sign(N[0] * V[1] - N[1] * V[0]) || 1; // turning right turns the motion from along V toward N
  return [q.id, { q, e, fr, side: e.side, xr: e.xr, H: q.H, R: q.R, V, N, sR, fall: q.endFall || GROUND.SHAPE_SIDE_FALL }];
}));
// The pipe floor (between the feet of the `pipe` walls), where the floor assist runs
const PIPE_WALLS = QUARTERS.filter((q) => q.pipe && isContour(q) && !q.rot);
const PIPE_FLOOR = PIPE_WALLS.length >= 2 ? (() => {
  const L = PIPE_WALLS.filter((q) => q.side < 0), R = PIPE_WALLS.filter((q) => q.side > 0);
  const z0 = Math.min(...PIPE_WALLS.map((q) => q.pz0));
  // a roll-in wall: a contour bank that ends where the pipe starts, on the same lane (TRB0, D-065): the assist
  // also runs on its run-in, toward it, so the first hit into the pipe is that wall
  const rollIn = QUARTERS.find((q) => q.bank && isContour(q) && !q.rot && q.zone === PIPE_WALLS[0].zone && Math.abs(q.pz1 - z0) < 1);
  return { x0: Math.max(...L.map((q) => quarterExtent(q).x0)), x1: Math.min(...R.map((q) => quarterExtent(q).x0)),
    z0, z1: Math.max(...PIPE_WALLS.map((q) => q.pz1)), left: L[0].id, right: R[0].id,
    rollIn: rollIn ? { id: rollIn.id, side: rollIn.side, z0: rollIn.pz0 - PIPE.ROLL_IN_LOOK, x0: rollIn.lipPx, x1: Math.min(...R.map((q) => quarterExtent(q).x0)),
      // the point it heads for: high on the wall's face, 4 m past its start (where it stands at full height)
      aim: [quarterExtent(rollIn).x0 + rollIn.side * quarterExtent(rollIn).xr * 0.9, rollIn.pz0 + 4] } : null };
})() : null;
export function pipeFloorAt(x, z) {
  const f = PIPE_FLOOR;
  if (!f) return null;
  if (x > f.x0 - 0.5 && x < f.x1 + 0.5 && z > f.z0 - 4 && z < f.z1) return f;
  const ri = f.rollIn;
  return ri && z >= ri.z0 && z <= f.z0 && x > Math.min(ri.x0, ri.x1) && x < Math.max(ri.x0, ri.x1) ? f : null;
}
const _wl = [0, 0];
/** (x, z) -> [d from the foot toward the wall, v along] in the wall's frame. */
export function wallLocal(g, x, z) {
  let u = x, v = z;
  if (g.fr) { toLocal(g.fr, x, z, _wl); u = _wl[0]; v = _wl[1]; }
  return [(u - g.e.x0) * g.side, v];
}
/** A point of a wall's face: d m from its foot across, v along (world [x, z]); for the view's gold zones. */
export const wallSurfacePoint = (g, d, v) => wallPoint(g, d, v);
/** Pipe plan P3 (the lip marker): the profile left from d to the lip, and the lip's height at v. */
export const wallArcLeft = (g, d, v) => wallArc(g, d, v);
function wallPoint(g, d, v) {
  const u = g.e.x0 + g.side * d;
  return g.fr ? toWorldFrame(g.fr, u, v) : [u, v];
}
/** The share of the wall's height left by its end taper at v. */
function taperAt(g, v) {
  const q = g.q, along = v < q.pz0 ? q.pz0 - v : v > q.pz1 ? v - q.pz1 : 0;
  return along <= 0 ? 1 : 1 - smooth01(along / g.fall);
}
function wallHeight(g, d, v) {
  const dd = clamp(d, 0, g.xr);
  return taperAt(g, v) * (g.q.bank ? g.H * dd / g.q.run : g.R - Math.sqrt(Math.max(0, g.R * g.R - dd * dd)));
}
/** The profile's angle at d (radians from level), with the taper. */
function wallTheta(g, d, v) {
  const dd = clamp(d, 0, g.xr);
  const t = g.q.bank ? g.H / g.q.run : dd / Math.sqrt(Math.max(1e-6, g.R * g.R - dd * dd));
  return Math.atan(taperAt(g, v) * t);
}
/** Pipe plan P4: the d across the profile where the face stands h high (the inverse of wallHeight), at v. */
function wallDAt(g, h, v) {
  const f = Math.max(1e-3, taperAt(g, v)), hh = clamp(h / f, 0, g.q.bank ? g.H : g.R);
  return clamp(g.q.bank ? hh * g.q.run / g.H : Math.sqrt(Math.max(0, g.R * g.R - (g.R - hh) * (g.R - hh))), 0, g.xr);
}
/** The length of profile from d up to the lip. */
function wallArc(g, d, v) {
  const dd = clamp(d, 0, g.xr), f = taperAt(g, v);
  if (g.q.bank) return (g.xr - dd) * hyp(1, f * g.H / g.q.run);
  const a = (x) => Math.asin(Math.min(1, x / g.R));
  return f > 0.999 ? g.R * (a(g.xr) - a(dd)) : hyp(g.xr - dd, wallHeight(g, g.xr, v) - wallHeight(g, dd, v));
}

/** The gold pop zone under (x, z), or null. */
// a cluster member's gold zone is tested in its own frame (a turned outer member), and a seam belongs to one member
const POP_FR = Object.fromEntries(KICKERS.filter((k) => (k.cluster || (PARAMS?.turnedFeatures && k.turned)) && k.rot).map((k) => [k.id, rotFrame(k)]));
const _pz = [0, 0];
export function popZoneAt(x, z) {
  for (let i = 0; i < POP_ZONES.length; i++) {
    const p = POP_ZONES[i];
    let u = x, v = z;
    const fr = POP_FR[p.id];
    if (fr) { toLocal(fr, x, z, _pz); u = _pz[0]; v = _pz[1]; }
    if (u >= p.px0 && u <= p.px1 && v >= p.pz0 && v <= p.pz1) return p;
  }
  return null;
}

// kickers under a set piece (a block to tap upside down): a pop on their run is not kept for the lip
const SET_PIECE_KICKERS = new Set(SCENERY_BOXES.filter((b) => b.setPiece).map((b) => b.setPiece));
const SHAPED_KINDS = new Set(['lip', 'pop', 'perfect-pop', 'drop']);
/** The launch law at (x, z) for ground speed v and the ground's upward speed vyGround: { vy, speed }. */
const _nat = { id: '', kind: '', size: '', dist: 0.5, rec: null }, _natG = { id: '', kind: '', size: '', dist: 0.5, rec: null };
export function launchShape(x, z, v, vyGround, heading = null) {
  const kid = kickerAt(x, z), k = kid ? KICKER_BY_ID[kid] : null;
  // S4: off a natural hit of the real terrain (no kicker under the board) the launch law is the map's own
  const nat = NAT && !k && heading !== null && naturalAt(x, z, heading, _natG, NAT.back, NAT.near) ? NAT.launch : null;
  return shapeLaunch(v, vyGround, k, k ? k.zone === 'garden' : inGarden(x, z), nat);
}

const ROOF_HEAD = PARAMS?.meshRoofs ? COLLIDE.BODY_LEN + COLLIDE.BODY_R : 1.7; // m: feet to the top of the head. 2.0 on a map with roofs (the body capsule's own reach, REVIEW_C 6.4 D); 1.7 on the others (they have no roofs)
const HAS_CEIL = !!PARAMS?.meshRoofs;
const ROOF_BELOW = 0.35; // m: a rider whose feet are within this of a roof's surface is on it, not under it
// PARAMS.govLipTarget (Three Lines: the packs' take-off speeds are speeds AT THE LIP): the run-in governor's target below a lip is the speed that climbs to it,
// as PARAMS.play.gov.lipTarget (540 INDY) does, without the rest of a play layer. False elsewhere
const LIP_TARGET = !!PARAMS?.govLipTarget;
// PARAMS.check (Peak Park, Maple & Petrov): the speed check's own floor and bite (CHECK.A_MAX); elsewhere the engine's
const checkFloor = () => (CHECK.MAP !== false && PARAMS?.check?.floor) || CHECK.FLOOR, checkAMax = () => (CHECK.MAP !== false && PARAMS?.check?.aMax) || CHECK.A_MAX || Infinity; // (?brake=old: CHECK.MAP false)
// PARAMS.landSettle (Peak Park, Maple & Petrov): for this many s after a touchdown on the snow, off the kickers and features, the board stays down
// unless the snow drops away as a ledge (more than RIDE.HUG.STEP in one step). A landing set the board's vertical speed from the slope at the touchdown,
// so landing at a knuckle where the slope steepens, the next steps found the snow 'falling away' and the rider was thrown into a second air of up to
// 0.7 s over the landing (10 % of the free-ride landings on Peak Park, tools/threelines/freeride-bumps.mjs). Shredders' land action holds the board on
// the ground for its minTime 0.2 s (ActionLand) and the ride keeps it there (LimitTargetVelocityY). JJ_LAND_SETTLE=0: off, for an A/B
const LAND_SETTLE = (typeof process !== 'undefined' && process.env?.JJ_LAND_SETTLE === '0') ? 0 : PARAMS?.landSettle || 0;
const STRAIGHT_IN = process.env.JJ_STRAIGHT_IN === '0' ? null : PARAMS?.straightIn || null; // { angle, side, up }: a neighbour rail ridden straight into is taken without a tap (autoHopOn)
const TERRAIN_GLUE = PARAMS?.terrainGlue || null; // { time, height }: per map, the glue for a hop off the snow (not off a kicker)
// PARAMS.hopOnLineOnly (Three Lines): the automatic hop-on takes only the line's own rails; a neighbour rail beside the line (alt) is ridden from the
// air or a tap, as in Shredders, which has no automatic hop-on at all. Null elsewhere
const RIDE_INTO_EITHER = PARAMS?.rideIntoEither || 0; // a tap rides into a low rail either way along it (Three Lines; the rail reach pass)
const HOP_ALT_TAP = PARAMS?.hopOnLineOnly ? new Set(RAILS.filter((q) => q.alt).map((q) => q.id)) : null;
const SHRED_GROUND = PARAMS?.ground || null;
// Feel pass (Three Lines; null elsewhere): PARAMS.turn, the sharp carve (Shredders' turn law at full lean, added on top of the engine's as the thumb goes
// far); PARAMS.popApproach, a pop just short of a kicker's ramp is kept for its lip; PARAMS.railSnap, a tap beside or across a rail hops onto it
const TURN_LAW = PARAMS?.turn || null, POP_APPROACH = PARAMS?.popApproach || null, RAIL_SNAP = PARAMS?.railSnap || null;
const SURF_TABLE = PARAMS?.surfaces || null; // Three Lines: Shredders' groomed / deep snow / rock frictions (layout/threelines/index.js)
// PARAMS.railLaw (Three Lines): the rail speed follows Shredders' law, a = g (sin - mu cos) - k v^2 (rail mu 0.04, the ground's drag), in place of the
// engine's SLOPE_ACCEL * sin - FRICTION; GRIND.SPEED_MIN still floors it. Null elsewhere
const RAIL_LAW = PARAMS?.railLaw || null;
// PARAMS.govPushOnly (Three Lines): the run-in governor pushes a slow rider up to the design speed and never brakes a faster one (Shredders has no
// governor: with its own ground law the natural speed is the pack's). False elsewhere
const GOV_PUSH_ONLY = !!PARAMS?.govPushOnly;
const LAND_TANGENT = PARAMS?.landTangent || null; // Three Lines: a landing keeps the speed along the ground (land() below); null elsewhere // Three Lines: Shredders' ground law (accel() below); null elsewhere
const LIP_CARRY = PARAMS?.lipCarry || 0; // s (Three Lines): see the air step
const AIR_DRAG = PARAMS?.airDrag || 0;
// Shredders movement port B2 (movement-port/PLAN.md; tools/shredParity): PARAMS.turnLag, the carve answers the thumb as Shredders' does: the body's lean
// chases the stick (CharacterRotationPhysics RotationTime 0.15 s) and the turn rate is low-passed at 12/s (PhysicsTurnData.SmoothSpeed), both in Shredders'
// seconds. PARAMS.skid, the speed check turns the board across its travel (ActionRotationAngles: brake yaw 90, skid yaw 25; ActionRide
// SlideIntentionRotationSpeed 150 deg/s) and the side brake takes speed by the share of the travel that is sideways, up to aMax (PhysicsBrake
// MaxGravityCounter 9 m/s^2: fitted, the side-brake formula is not decoded), down to `floor`, with the lean's grip fading by cos(slip) (UpdateFromLean).
// JJ_SHRED_RIDE=0 (or ?ride=old) turns both off. Null on the other maps
const SHRED_OFF = (typeof process !== 'undefined' && process.env?.JJ_SHRED_RIDE === '0') || (typeof location !== 'undefined' && /[?&]ride=old\b/.test(location.search || ''));
const SLOPE_TRAVEL = !SHRED_OFF && !!PARAMS?.slopeTravel;
// (PARAMS.crouchPlain, movement port, coin 11 Dec "fix them"): Shredders' crouch (ActionPrepare) loads the pop and adds no speed: no tuck's push or drag cut
const CROUCH_PLAIN = !SHRED_OFF && !!PARAMS?.crouchPlain;
// (PARAMS.pop, movement port B3) Shredders' ollie on the snow (crouch-pop/SHREDDERS_CROUCH_POP.md): the charge fills over ActionPrepare's 0.3 s, the pop's
// upward speed is (tap + (1 - tap) x charge) x full, and the board leaves the snow `extension` s after the thumb (the 0.15 s extension). Off a kicker's
// run, a gold zone or a natural lip the game's own pop laws stay. All in sim units (the map's PARAMS convert)
const SHRED_POP = SHRED_OFF ? null : PARAMS?.pop || null;
// (PARAMS.slopeTravel, Shredders movement port B2) the engine's ground speed is the speed ACROSS the ground (every launch reads it so); Shredders' law is
// for the speed ALONG the snow, u = speed / cos(slope). With it on, the law runs on u (the v^2 drag on u^2) and its result is taken back across the
// ground (x cos). Before, it ran on the speed across the ground: on a 20 degree pitch the rider gained 6% too much and the Peak Park line ran 11% fast
// against the developer's ghost. (Where the pitch changes the speed across the ground is kept: into a flatter pitch that loses the share of the speed
// that pointed into the snow, as Shredders' velocity does; tried keeping u instead, the line ran 14% fast)
const slopeCos = (sl) => (SLOPE_TRAVEL ? Math.cos(Math.max(-1.2, Math.min(1.2, sl))) : 1);
const alongSq = (s, sl) => { const c = slopeCos(sl); return (s * s) / (c * c); };
const TURN_LAG = SHRED_OFF ? null : PARAMS?.turnLag || null, SHRED_SKID = SHRED_OFF ? null : PARAMS?.skid || null;
 // per map: horizontal air drag per metre (Three Lines); 0 elsewhere
const ROOF_STEP = PARAMS?.meshRoofs ? (PARAMS.roofStep ?? 1.0) : null; // per map: null on map 1 and the Glacier (no roofs)

const _gp = { d: 0, nx: 0, nz: 0 };
export function createRider({ spawn = SPAWN } = {}) {
  const r = {
    mode: MODE.RIDE,
    x: spawn.x, y: groundTopAt(spawn.x, spawn.z), z: spawn.z,
    heading: spawn.heading || 0,
    // a spawn may carry its own start speed (Three Lines' Petrov start: the pack rides it from rest, 17 m before its first kicker); others as before
    speed: Number.isFinite(spawn.speed) ? spawn.speed : inGarden(spawn.x, spawn.z) ? RIDE.CRUISE : RIDE.SPAWN_SPEED,
    vx: 0, vy: 0, vz: 0, // vy always; vx, vz in the air
    slip: 0, turnLean: 0, turnW: 0, // (PARAMS.skid / turnLag) the board's yaw off its travel (rad), the chased lean's turn rate and the low-passed one (rad/s)
    steer: 0, // the smoothed steer actually applied (-1..1), before assists
    lean: 0, // radians, LEAN_MAX * steer: the tracks, the spray and the sound read it; the figure's roll is the render's (carveLean.js)
    boost: 0, // FLOW: the floor (or in the Garden the cruise) rises by this
    slowT: 0, // time under SLOW_PUSH_SPEED without being stuck
    pushing: false, // the slow push is on
    switch: false,
    time: 0,
    airTime: 0,
    grabWait: null, // a grab asked for before AIRFLOW.GRAB_FROM s of air (or inside AIRFLOW.REGRAB_GAP of a let-go), waiting for it
    grabSide: null, // (slice 2) the thumb the grab now on came from ('hold' | 'throw'): the other one's tap is the second hand
    twoWait: false, // (slice 2) the second hand was asked while a grab waits in grabWait: it goes on with it
    assistV: 0, // the landing assist: the horizontal speed this air eases toward (m/s), 0 off (landAssist.js)
    landing: null, // the last air prediction
    predictIn: 0,
    takeoffFrom: null,
    takeIn: 0, // feel pass S1: the speed into the last take-off (across the ground, or on the rail or wall), m/s
    stuckT: 0,
    magnetId: null, dispT: 0, dispX: 0, dispZ: 0, // the displacement guard (PARAMS.stuckDisplacement)
    wall: null, // { target, left, id } while turning along a wall
    wallCooldown: 0,
    // stage C3 (FABLE-OBJECT-COLLISION-PLAN.md 2.2): the law on the snow. The knock state is plain numbers (no
    // allocation): knockT s left, the back velocity, the face's normal and the side the hit glanced to
    knockT: 0, knockVx: 0, knockVz: 0, knockNx: 0, knockNz: 0, knockSide: 0, knockWin: -9, knockCount: 0,
    hitId: null, hitAt: -9, // the last object that responded (it cannot again for DEFLECT.AGAIN s)
    hitGrace: 0, // s left of push-out-only after a respawn
    airKnock: null, // stage C4: { nx, nz, side } after a dead-on hit in the air: the landing leaves along the face
    airBump: false, // stage C4: a BUMP in this air (stage C6: the landing grades CLEAN at best)
    events: [],
    stats: { pumps: 0, bursts: 0, respawns: 0, laps: 0, takeoffs: 0, landings: 0, minSpeed: Infinity, invalid: 0, walls: 0, hops: 0, grinds: 0, gaps: 0, bonks: 0, tows: 0, lifts: 0 },
    // this run (park v2): from the drop-in (or the lift) to the finish arch; `chain` is the TRIPLE CROWN's progress
    run: { t0: 0, top: 0, finished: false, chain: [] },
    grind: null, // { kind: 'rail', q, s, dir, style, press, t, zone } or { kind: 'tow', tow, s, off }
    air: { exclude: null, off: false, target: null }, // the rail lock options of the current air
    excludeUntil: 0,
    hopCands: null, hopPick: -1, // S2: the last hop-on's candidate list and pick (tests)
    predM: -1, predH: '', predRamp: 0, lockBlend: null, // D19 (PARAMS.play.predict): the entry chosen by the predicted path (magnet index, hop-on key), the steering ramp, the blend at a lock
    gapFrom: null, // the rail a gap pop left from
    bonked: new Set(),
    hoop: null, // the armed ring (sim/objects.js RINGS): after a take-off from its parent, until its plane
    railZone: false, // inside a rail's gold pop zone
    pressHeld: false,
    meter: 0, // fun pass 1d: the boost meter 0..1, filled by tricks, grabs, rails and perfects
    burstT: 0, // the burst's time left (s)
    snowWallAt: -1e9, // the last snow-wall slide's speed cost (physics audit L1)
    popBuf: null, // time a crouch's lift was read in the air (kept CROUCH.BUFFER_S for the touchdown)
    popDue: null, // (PARAMS.pop) a pop on the snow waiting out its extension: { t, up }
    popAt: null, // a pop kept for the kicker's lip: { up, perfect, t, dir, loaded }
    // control review C1: the take-off set (config.js SET)
    crouchZone: false, // controls plan: a kicker's run, or a kicker or locking wall within CROUCH.AHEAD s ahead: a thumb down is the crouch
    popPrep: false, // the thumb-down this step is the pop crouch (the pose shows the jump crouch, never a press)
    checkT: 0, checkSide: 1, checkGov: 0, checkHeld: 0, braking: false, // the speed check: s left, the edge it skids on, the governor guard, the kept thumb
    kickerRun: false, // on a kicker's run-in (a duck there is a crouch; a diagonal swipe up pops into a spin)
    setZone: false, // on a kicker's run, SET.WINDOW s or less from its lip (the finger's lean steers at half)
    leanRing: [], // [dt, lean] over the last SET.WINDOW s of riding
    duckT: 0, duckKeep: 0, // s the duck (a drag down kept) has been held, and how long a lifted one still counts
    prewind: null, // { dir, t }: a quiet side flick on the snow, starting its spin at a take-off inside JIB.PREWIND
    takeoffSet: null, // the set handed to the director at the last take-off
    // control review L1: the landing touch (config.js LANDING)
    airTouches: [], // sim times of this air's touches (a finger down, a grab let go)
    prevHold: false,
    landTouch: null, // the first touch inside ARM by the live prediction (it starts no shifty and no grab)
    landJam: null, // active-reload plan R2: 'EARLY' when this air's landing tap was spent early (a jam)
    grabJam: false, // a grab tap after the cut-off this air
    lastAirTouch: -1e9, // when the last finger went down in the air (a tap's grab is judged there)
    landFine: null, // the per-step touchdown prediction of the last LANDING.REPREDICT s: { time, at, x, z }
    landJudge: null, // after a touchdown with no touch yet: the AFTER window for a late STOMP
    landGuardUntil: -1e9, // taps do not pop until then
    lastLandTouchAt: -1e9,
    latePop: null, // a lip take-off a tap may still pop: { t, k }
    contacts: newContacts(), // physics audit C.4: this air's contacts with the park's colliders (sim/collide.js)
    contact: null, // { id, how, nx, ny, nz } while a ceiling slide lasts (for the animation)
    stagger: 0, // s left of the stagger after a smack (for the animation)
    tapAt: -1e9, // the last tap or pop gesture in the air
    pump: { side: 0, at: -1e9, pulse: 0, landAt: -1e9 }, // fun pass 1b: the last stroke's side and time, the pulse left
    wallRide: null, // riding a contour wall (FABLE-REVIEW 2a): see stepWall
    wallZone: false, // inside a wall's perfect band (pipe plan P1: the last PIPE.PERFECT_ARC m or PERFECT_TIME s before its lip)
    steerAt: -Infinity, // pipe plan P5: the last time the finger steered (a steer of PIPE.ASSIST_STEER or more)
    exitFrom: null, // pipe plan P5: the pipe wall an exit left over (for OVER THE WALL on the landing)
    wallPre: null, // pipe plan P1: the time of a pop made on the floor just before a locking wall, kept for its lip
    wallPreDir: null, wallPreCharge: 0, // pipe plan P2: that pop's swiped direction and duck charge
    wallAhead: false, // pipe plan P2: on the floor within PRE_BUFFER s of a locking wall's foot (control.js reads it)
    lateWall: null, // pipe plan P1: an unpopped lip take-off a tap may still pop: { t, ws, sin, ca, N, inward, H, id }
    wallTheta: 0, // the wall's angle under the board (signed by the wall's side), for the view
    pipeLast: null, // the pipe wall ridden last (the floor assist heads for the other one)
  };

  // start moving with the ground, so a spawn on a steep face rides on instead of taking off
  r.vy = groundVy(r);
  const emit = (e) => { r.events.push({ t: r.time, ...e }); };
  const touches = createTouches(emit); // collisions C5: gate poles flex, taps wobble, canopies brush, low rocks bump
  const objects = createObjectSense(emit, addMeter); // N1: a GOLD target fills the meter as a perfect pop does
  const tricks = createTricks(r, emit);
  // trick-depth stage 1: rail stances, switch-ups and the grind summary (src/sim/jib.js)
  // (a butter spin of odd halves lands switch)
  const jib = r.jib = createJib((e) => { if (e.type === 'press' && e.switch) r.switch = !r.switch; emit(e); });
  r.tricks = tricks;
  r.pressT = 0;

  function respawn(reason, to = null) {
    if (r.mode === MODE.AIR) tricks.land();
    let p = to;
    if (!p) {
      // the nearest respawn point behind the rider
      let best = null, bd = Infinity;
      const rr = PARAMS?.respawn;
      if (rr) {
        // a map whose run does not go down +pz (the Glacier): the nearest point not below the rider (within rr.below m of its
        // height) inside rr.reach m; else the nearest such point at any distance (up the run)
        let far = null, fd = Infinity;
        for (const q of RESPAWN_POINTS) {
          if (q.y < r.y - rr.below) continue;
          const d = hyp(q.x - r.x, q.z - r.z);
          if (d <= rr.reach && d < bd) { bd = d; best = q; }
          if (d < fd) { fd = d; far = q; }
        }
        best = best || far;
      } else for (const q of RESPAWN_POINTS) {
        if (q.z > r.z + 1) continue;
        const d = hyp(q.x - r.x, q.z - r.z);
        if (d < bd) { bd = d; best = q; }
      }
      p = best || SPAWN;
    }
    r.mode = MODE.RIDE;
    r.x = p.x; r.z = p.z; r.y = groundTopAt(p.x, p.z);
    r.heading = p.heading || 0;
    r.speed = inGarden(p.x, p.z) ? RIDE.CRUISE : RIDE.SPAWN_SPEED; r.vx = r.vy = r.vz = 0;
    r.landJudge = null; r.airTouches.length = 0; r.landTouch = null; r.landFine = null; r.landJam = null; r.grabJam = false;
    r.slowT = 0; r.pushing = false; r.popAt = null; r.popDir = null; r.prewind = null; r.leanRing.length = 0; r.duckT = 0;
    r.checkT = 0; r.checkGov = 0; r.checkHeld = 0; r.braking = false; r.popPrep = false; r.crouchZone = false;
    r.vy = groundVy(r);
    r.airTime = 0; r.stuckT = 0; r.dispT = 0; r.wall = null; r.landing = null; r.grind = null; r.railZone = false;
    r.knockT = 0; r.hitGrace = DEFLECT.GRACE; touches.reset();
    if (r.sledSim) r.sledSim.reset();
    r.wallRide = null; r.wallZone = false; r.wallTheta = 0;
    jib.groundEnd('respawn');
    emit({ type: 'respawn', reason, wipe: RIDE.RESPAWN_WIPE });
    r.stats.respawns++;
    r.run.chain.length = 0;
    if (reason === 'restart') newRun();
  }

  function newRun() { r.run = { t0: r.time, top: 0, finished: false, chain: [] }; }

  // ---- park v2, step 4: the finish arch and the lift (only a white wipe back to the summit until step 9) ----
  /** A lift gate's spared rail (LIFT_GATES[].spare { rail, side, ext }): the rider is within `side` m of its line, or of its line extended `ext` m back
   *  from its first point (its run-in). */
  function spared(sp) {
    const q = RAIL_Q_BY_ID[sp.rail], P = sp.pts;
    if (!q || !P) return false;
    if (nearestOnRail(q, r.x, r.z, _rn).d <= sp.side) return true;
    const a = P[0], b = P[1], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    const al = (r.x - a[0]) * ux + (r.z - a[1]) * uz, lat = Math.abs((r.x - a[0]) * uz - (r.z - a[1]) * ux);
    return al <= 0 && al >= -(sp.ext || 0) && lat <= sp.side;
  }
  function finishAndLift() {
    if (!r.run.finished && ((r.z >= FINISH.pz && r.x >= FINISH.px0 - 30 && r.x <= FINISH.px1 + 30) || (FINISH.zone && hyp(r.x - FINISH.zone.x, r.z - FINISH.zone.z) <= FINISH.zone.r) || (FINISH.zones && FINISH.zones.some((q) => hyp(r.x - q.x, r.z - q.z) <= q.r)))) {
      r.run.finished = true;
      emit({ type: 'finish', time: r.time - r.run.t0, top: r.run.top, respawns: r.stats.respawns });
    }
    // PARAMS.liftAir (Three Lines): a rider in the air over a gate takes the lift too (Peak Park's gate sits just past a roll that throws a fast rider
    // over it: the bot then rode on past the line's end and stuck there)
    if (r.mode !== MODE.RIDE && !(PARAMS?.liftAir && r.mode === MODE.AIR)) return;
    for (const g of LIFT_GATES) {
      if (hyp(r.x - g.at[0], r.z - g.at[1]) > g.r) continue;
      if (g.spare && g.spare.some((sp) => spared(sp))) continue; // (a rail set inside the catch: its riders, and its run-in, are spared)
      // a free-ride map (FINISH.atLift, Frozen Wood) has no finish line: riding into a lift's bottom station ends the run, its card first, then the tow
      if (FINISH.atLift && !r.run.finished) { r.run.finished = true; emit({ type: 'finish', time: r.time - r.run.t0, top: r.run.top, respawns: r.stats.respawns, gate: g.id }); }
      const T = g.to || SPAWN; // a map with several lifts names each gate's arrival (`to`); the others return to the one spawn
      r.x = T.x; r.z = T.z; r.y = groundTopAt(T.x, T.z);
      r.heading = T.heading || 0;
      r.speed = RIDE.SPAWN_SPEED; r.vx = r.vz = 0; r.vy = groundVy(r);
      r.slowT = 0; r.pushing = false; r.airTime = 0; r.stuckT = 0; r.wall = null; r.landing = null; r.railZone = false;
      r.wallRide = null; r.wallZone = false; r.wallTheta = 0;
      r.stats.lifts++;
      if (r.sledSim) r.sledSim.reset();
      emit({ type: 'lift', gate: g.id, phase: 'off', wipe: RIDE.LIFT_WIPE });
      newRun();
      return;
    }
  }

  // the edges move with pz (limitsAt): their slope along pz, for the distance across and the inward normal
  // (one scratch result, read at once by its two callers; limitsAt's own scratch is read by index: no garbage a step)
  const _E = { l: 0, r: 0, sl: 0, sr: 0, nl: 1, nr: 1 };
  function edgeLines(z) {
    let lim = limitsAt(z - 0.5); const l0 = lim[0], r0 = lim[1];
    lim = limitsAt(z + 0.5); const l1 = lim[0], r1 = lim[1];
    lim = limitsAt(z);
    _E.l = lim[0]; _E.r = lim[1];
    _E.sl = l1 - l0; _E.sr = r1 - r0;
    _E.nl = hyp(1, _E.sl); _E.nr = hyp(1, _E.sr);
    return _E;
  }
  const _edges = new Float64Array(12); // edgeAssist's four edges: [d, nx, nz] each

  function edgeAssist() {
    // steer away from the hard edges, rising from 0 at EDGE_ASSIST_RANGE to full at the edge
    const R = RIDE.EDGE_ASSIST_RANGE;
    const dx = Math.sin(r.heading), dz = Math.cos(r.heading);
    let assist = 0;
    const E = edgeLines(r.z), edges = _edges;
    edges[0] = (E.r - r.x) / E.nr; edges[1] = -1 / E.nr; edges[2] = E.sr / E.nr; // right edge, inward normal toward -x
    edges[3] = (r.x - E.l) / E.nl; edges[4] = 1 / E.nl; edges[5] = -E.sl / E.nl; // left edge
    edges[6] = r.z - PARK.PZ_MIN; edges[7] = 0; edges[8] = 1; // rear edge
    edges[9] = PARK.PZ_MAX - r.z; edges[10] = 0; edges[11] = -1; // bottom edge
    // play assist: the playable region's edges steer the same way, from further out, and harder once outside
    if (PLAY?.region) {
      const rg = PLAY.region, [l0, r0] = regionEdges(r.z - 0.5, _rg0), [l1, r1] = regionEdges(r.z + 0.5, _rg1), [lm, rm] = regionEdges(r.z, _rgm);
      const sl = l1 - l0, sr = r1 - r0, nl = hyp(1, sl), nr = hyp(1, sr);
      for (const [d, nx, nz] of [[(rm - r.x) / nr, -1 / nr, sr / nr], [(r.x - lm) / nl, 1 / nl, -sl / nl]]) {
        if (d >= rg.range) continue;
        const toward = -(dx * nx + dz * nz);
        if (toward < -0.2) continue;
        const cross = dz * nx - dx * nz;
        const s = Math.abs(cross) < 1e-3 ? (r.x >= 0 ? -1 : 1) * Math.sign(dz || 1) : Math.sign(cross);
        assist += s * Math.min(1.5, 1 - d / rg.range);
      }
    }
    for (let i = 0; i < 12; i += 3) {
      const d = edges[i], nx = edges[i + 1], nz = edges[i + 2];
      if (d >= R) continue;
      const toward = -(dx * nx + dz * nz); // > 0 when heading toward the edge
      if (toward < -0.2) continue;
      // turn toward the inward normal: the sign of cross(dir, normal) in this handedness
      const cross = dz * nx - dx * nz; // > 0: the normal lies to the right
      const s = Math.abs(cross) < 1e-3 ? (r.x >= 0 ? -1 : 1) * Math.sign(dz || 1) : Math.sign(cross);
      assist += s * (1 - d / R);
    }
    return assist;
  }

  /** The line magnet. Returns true when it acted (the line guide then stays off). */
  const diffDir = (e) => wrap(e.dir - r.heading);
  function magnet(dt) {
    r.magnetId = null; // (which entry acted: for tools and tests)
    let best = 0, found = false, bd = Math.max(RIDE.MAGNET_RANGE, RIDE.MAGNET_TIME * r.speed); // (a number, never null: no boxing)
    let pIdx = -1, pRail = false; // D19: the entry chosen by the predicted path, whether it is a rail
    // on a feature's run: line up with it (index loops: no iterator per step, perf plan stage 3.4)
    for (let i = 0; i < MAGNET_ENTRIES.length; i++) {
      const e = MAGNET_ENTRIES[i];
      if (e.tf) { // a turned kicker: on its run in its own frame, heading within 90 degrees of its own
        toLocal(e.tf.fr, r.x, r.z, _mg);
        if (_mg[1] >= e.tf.v0 && _mg[1] <= e.tf.v1 && Math.abs(_mg[0] - e.tf.u0) <= e.half && Math.abs(wrap(e.dir - r.heading)) < Math.PI / 2) {
          r.heading = wrap(r.heading + clamp(wrap(e.dir - r.heading), -RIDE.MAGNET_RATE * dt, RIDE.MAGNET_RATE * dt));
          r.magnetId = e.id;
          return true;
        }
        continue;
      }
      if (r.z >= e.z && r.z <= e.z1 && Math.abs(r.x - e.x) <= e.half && Math.abs(wrap(e.dir - r.heading)) < Math.PI / 2) {
        const diff = wrap(e.dir - r.heading);
        r.heading = wrap(r.heading + clamp(diff, -RIDE.MAGNET_RATE * dt, RIDE.MAGNET_RATE * dt));
        r.magnetId = e.id;
        return true;
      }
    }
    const range0 = bd; let scBest = Infinity, latBest = Infinity, hdBest = Infinity; // turned kickers (the Glacier's only; map 1 has none): the smallest lateral offset wins, then the smallest heading error, then the nearest ahead
    for (let i = 0; i < MAGNET_ENTRIES.length; i++) {
      const e = MAGNET_ENTRIES[i];
      const dx = e.x - r.x, dz = e.z - r.z;
      const d = hyp(dx, dz);
      if (d < 1.5 || d > (e.tf || (PLAY?.magnet && e.rail) ? range0 : bd)) continue;
      // a turned kicker pulls only a rider lined up with its own heading (within magnetTurnMax) and inside its width across
      let lat = 0;
      if (e.tf) {
        if (Math.abs(wrap(e.dir - r.heading)) > PARAMS.magnetTurnMax) continue;
        toLocal(e.tf.fr, r.x, r.z, _mg);
        lat = Math.abs(_mg[0] - e.tf.u0);
        if (lat > e.half + RIDE.ALT_MAGNET_SIDE || _mg[1] > e.tf.v0) continue;
      }
      // a cluster member pulls only a rider already inside its own width: the magnet never drags across a seam
      if ((e.alt || e.cluster) && Math.abs(dx * Math.cos(r.heading) - dz * Math.sin(r.heading)) > e.half + (e.cluster ? 0 : RIDE.ALT_MAGNET_SIDE)) continue;
      if (e.side && Math.abs(wrap(e.dir - r.heading)) > RIDE.MAGNET_CONE) continue;
      const diff = wrap(Math.atan2(dx, dz) - r.heading);
      // play assist: a rail pulls inside its own cone, and only a rider heading along it (within railAlign of its direction)
      const pm = e.rail ? PLAY?.magnet : null;
      if (pm) {
        const ov = PLAY.features?.[e.id]?.magnet;
        if (Math.abs(diff) > (ov?.cone ?? pm.railCone) || Math.abs(wrap(e.dir - r.heading)) > (ov?.align ?? pm.railAlign)) continue;
      } else if (Math.abs(diff) > ((e.tf && PLAY?.magnet?.kickCone) || RIDE.MAGNET_CONE)) continue;
      if (pm) lat = Math.abs(dx * Math.cos(r.heading) - dz * Math.sin(r.heading)); // a rail's: how far its entry lies from the heading line
      if (pm && pm.railSide !== undefined && lat > pm.railSide) continue; // a rail entry further than railSide m off the heading line does not pull (REVIEW_C 6.4 C; only a map that sets it)
      if (e.tf || pm) { // a neighbour's magnet at 7 to 8 m must not capture a rider standing on another kicker's own line
        const hd = Math.abs(diffDir(e)), tol = pm ? 0.4 : 0.05;
        if (PLAY?.choose) { // play assist (choose): the best fit by score (lateral offset, heading error, nearer ahead), kickers and rails alike
          let sc = PLAY.choose.wSide * Math.max(0, lat - tol) + PLAY.choose.mAng * hd + PLAY.choose.mAhead * d - (e.tf ? PLAY.choose.mKick : 0); // (lateral offsets within the engine's tolerance tie)
          if (PRED) { // D19: the path's closest approach to the entry decides (a rail: to its first railLen m), the D18 fit is the tie-break; the entry already chosen keeps a margin (no flicker)
            const spd = Math.max(4, r.speed);
            let miss = lat, tc = d / spd;
            if (e.rail) { pathMiss(r.x, r.z, Math.sin(r.heading), Math.cos(r.heading), Math.min(PRED.maxLen, PRED.horizon * spd), e.x, e.z, Math.sin(e.dir), Math.cos(e.dir), PRED.railLen, _pm); miss = _pm.miss; tc = _pm.s / spd; if (PLAY.capture && miss > PLAY.capture.magnetMiss) continue; /* S2c: the magnet steers toward a rail entry only while the path already passes within magnetMiss */ }
            sc = predictScore(PRED, miss, tc, 0, sc) - (e.tf ? PLAY.choose.mKick : 0) - (i === r.predM ? PRED.hyst : 0);
          }
          if (scBest <= sc) continue;
          scBest = sc; latBest = lat; hdBest = hd; pIdx = i; pRail = !!e.rail;
        } else if (latBest < Infinity && !(lat < latBest - tol || (lat <= latBest + tol && (hd < hdBest - 1e-6 || (hd <= hdBest + 1e-6 && d < bd))))) continue;
        latBest = lat; hdBest = hd;
      }
      best = diff; bd = d; found = true; r.magnetId = e.id;
    }
    if (found) {
      let rate = RIDE.MAGNET_RATE;
      if (PRED && pRail) { r.predRamp = Math.min(1, r.predRamp + dt / PRED.ramp); rate += (PRED.turnRate - rate) * smooth(r.predRamp); } // D19: the assist's turn rate eases in, never above what a player turns
      else r.predRamp = 0;
      r.predM = PRED ? pIdx : -1;
      r.heading = wrap(r.heading + clamp(best, -rate * dt, rate * dt)); return true;
    }
    r.predM = -1; r.predRamp = 0;
    return false;
  }

  /** The line guide: ease the heading toward a point GUIDE_AHEAD seconds ahead on the nearest line. */
  function lineGuide(dt) {
    const n = nearestLine(r.x, r.z);
    if (!n) return;
    const p = linePoint(n.line, n.s + RIDE.GUIDE_AHEAD * r.speed);
    const dx = p[0] - r.x, dz = p[1] - r.z;
    if (dx * dx + dz * dz < 1) return;
    const diff = wrap(Math.atan2(dx, dz) - r.heading);
    r.heading = wrap(r.heading + clamp(diff, -RIDE.GUIDE_RATE * dt, RIDE.GUIDE_RATE * dt));
  }

  /** Fall-line turn: the heading drifts toward the fall line on a side slope (banks, gully walls, hips). */
  function fallTurn(dt) {
    const e = 0.5, c = Math.cos(r.heading), sn = Math.sin(r.heading);
    // the drop across the heading, toward the rider's right (+heading turns that way)
    const rx = c, rz = -sn;
    const drop = (groundAt(r.x - rx * e, r.z - rz * e) - groundAt(r.x + rx * e, r.z + rz * e)) / (2 * e);
    if (Math.abs(drop) > 1.0) return; // a box edge or a step, not a slope
    const sinSide = drop / hyp(1, drop);
    r.heading = wrap(r.heading + (RIDE.FALL_TURN * RIDE.SLOPE_ACCEL * sinSide / Math.max(1, r.speed)) * dt);
  }

  /** Look 0.35 s ahead for a box side: hop onto a low one, turn along a tall one. */
  /** The ground speed that clears a box: above its top by GAP_CARRY_ABOVE at GAP_CARRY_PAST beyond its far side. */
  function gapCarrySpeed(box, popUp) {
    const cz = Math.cos(r.heading);
    const zt = box.pz1 + AIR.GAP_CARRY_PAST;
    const most = Math.min(RIDE.SPEED_MAX, r.speed + AIR.GAP_CARRY_MAX_GAIN);
    for (let sp = r.speed; sp < most; sp += 0.25) {
      // the launch this speed would have (the ground's upward speed goes with the speed)
      const s = launchShape(r.x, r.z, sp, r.vy * sp / Math.max(1e-6, r.speed));
      const vy = s.vy + popUp, vz = s.speed * cz;
      if (vz <= 0) break;
      const t = (zt - r.z) / vz;
      if (r.y + vy * t - 0.5 * AIR.GRAVITY * t * t >= box.top + AIR.GAP_CARRY_ABOVE) return sp;
    }
    // collisions stage C9: a pop too early to clear it at least reaches the roof (the box's side is a wall under the law
    // now, no longer a turn along it): the least speed that meets the near face no lower than AIR.STEP_UP under the top
    for (let sp = r.speed; sp < most; sp += 0.25) {
      const s = launchShape(r.x, r.z, sp, r.vy * sp / Math.max(1e-6, r.speed));
      const vy = s.vy + popUp, vz = s.speed * cz;
      if (vz <= 0) break;
      const t = (box.pz0 - r.z) / vz;
      if (t <= 0) break;
      if (r.y + vy * t - 0.5 * AIR.GRAVITY * t * t >= box.top - AIR.STEP_UP + 0.35) return sp;
    }
    return r.speed; // (else it flies as before)
  }

  function boxSide() {
    if (r.wall || r.wallCooldown > 0) return;
    const look = r.speed * RIDE.BOX_LOOKAHEAD;
    const dx = Math.sin(r.heading), dz = Math.cos(r.heading);
    const here = solidAt(r.x, r.z);
    // slab test: where does the look-ahead ray enter a box? (one closure a call, not one a box: stage 3.4)
    let t0 = 0, t1 = look;
    const slab = (o, d, lo, hi) => {
      if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
      let a = (lo - o) / d, b = (hi - o) / d;
      if (a > b) { const t = a; a = b; b = t; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      return t0 <= t1;
    };
    for (let si = 0; si < SOLIDS.length; si++) {
      const s = SOLIDS[si];
      if (here && here.id === s.id) continue;
      t0 = 0; t1 = look;
      if (!slab(r.x, dx, s.px0, s.px1) || !slab(r.z, dz, s.pz0, s.pz1)) continue;
      const ex = r.x + dx * t0, ez = r.z + dz * t0;
      // a snow ramp leads up onto this box here (W1 onto D2, W5 onto the dock): ride it, do not hop (step 12)
      if (RAMPS.some((rp) => rp.h1 === `box:${s.id}` && Math.abs(ex - rp.px) <= rp.W / 2 && Math.abs(ez - rp.pz1) < 0.6)) continue;
      const dh = s.top - r.y;
      if (dh <= RIDE.BOX_HOP_MIN) continue; // rides straight on (or it is below us)
      if (dh <= RIDE.BOX_HOP_MAX) {
        // hop: enough upward speed to be above the top when we reach the edge, plus a little
        const tEdge = Math.max(0.12, t0 / Math.max(1, r.speed));
        const need = dh + 0.25;
        const vy = Math.max(Math.sqrt(2 * AIR.GRAVITY * need), (need + 0.5 * AIR.GRAVITY * tEdge * tEdge) / tEdge);
        takeoff(vy, 'hop');
        r.stats.hops++;
        emit({ type: 'hop', solid: s.id });
        return;
      }
      // stage C9: too tall to hop: the side answers with the law when it is met (blockSolids); no turn ahead of it
      if (DEFLECT.LAW && DEFLECT.BOX_LAW) continue;
      // too tall: turn along the wall within WALL_TURN_TIME and lose 15% of the speed
      const onX = Math.abs(ex - s.px0) < 1e-6 || Math.abs(ex - s.px1) < 1e-6;
      const tx = onX ? 0 : 1, tz = onX ? 1 : 0; // wall tangent
      // turn the short way round: along the travel direction, or toward the nearer end when head-on
      const along = dx * tx + dz * tz;
      const sgn = Math.abs(along) > 0.2 ? Math.sign(along) : onX ? (ez - s.pz0 < s.pz1 - ez ? -1 : 1) : (ex - s.px0 < s.px1 - ex ? -1 : 1);
      r.wall = { target: Math.atan2(tx * sgn, tz * sgn), left: RIDE.WALL_TURN_TIME, id: s.id };
      r.speed *= RIDE.WALL_SPEED_MUL;
      r.wallCooldown = 0.6;
      r.stats.walls++;
      jib.wallHit(r.time, { solid: s.id }); // trick depth W4: a tap inside WALL_TAP_AFTER is a WALL TAP
      emit({ type: 'wall', solid: s.id });
      return;
    }
    // physics audit C3: the objects that stand on the snow (buildings, vehicles, masts, trees, fences) are walls with
    // no top: the same look-ahead turn along the face and the same speed cost
    for (const w of wallsNear(r.z, r.x)) {
      if (w.post || w.ceil) continue; // (stage C4: a post is never hopped nor turned along; a roof's underside is no wall to hop)
      const k = wallAhead(w, r.x, r.z, dx, dz, look);
      if (!k) continue;
      const [y0, y1] = wallSpan(w, r.x + dx * k.t, r.z + dz * k.t);
      if (r.y + 1.5 < y0 || r.y > y1 - 0.3) continue;
      // as low as a box the rider hops (a catch fence, a low hut): hop it, as the box rule does
      const dh = y1 - r.y;
      if (dh <= RIDE.BOX_HOP_MAX) {
        const tEdge = Math.max(0.12, k.t / Math.max(1, r.speed)), need = dh + 0.25;
        // never more than a strong ollie: right at the fence a hop that would clear it in time would fly 8 m up
        const vMax = 1.1 * Math.sqrt(2 * AIR.GRAVITY * need);
        takeoff(Math.min(vMax, Math.max(Math.sqrt(2 * AIR.GRAVITY * need), (need + 0.5 * AIR.GRAVITY * tEdge * tEdge) / tEdge)), 'hop');
        r.stats.hops++;
        emit({ type: 'hop', solid: w.id });
        return;
      }
      // stage C3 (plan D7): no turn along an object's face; the rider meets it and the law answers (objectHit)
      if (DEFLECT.LAW) continue;
      const along = dx * k.tx + dz * k.tz;
      const sgn = Math.abs(along) > 0.05 ? Math.sign(along) : 1;
      r.wall = { target: Math.atan2(k.tx * sgn, k.tz * sgn), left: RIDE.WALL_TURN_TIME, id: w.id };
      r.speed *= RIDE.WALL_SPEED_MUL;
      r.wallCooldown = 0.6;
      r.stats.walls++;
      emit({ type: 'wall', solid: w.id, object: true });
      return;
    }
  }
  /** Where a look-ahead ray from (x, z) along (dx, dz) first meets a ground wall within `look` m: its face tangent. */
  function wallAhead(w, x, z, dx, dz, look) {
    if (Math.max(x, x + dx * look) < w.px0 - 0.5 || Math.min(x, x + dx * look) > w.px1 + 0.5 || Math.max(z, z + dz * look) < w.pz0 - 0.5 || Math.min(z, z + dz * look) > w.pz1 + 0.5) return null;
    if (wallDist(w, x, z).d <= 0) return null; // already inside (a spawn, a landing): blockSolids pushes out
    for (let t = 0.5; t <= look; t += 0.5) {
      const k = wallDist(w, x + dx * t, z + dz * t);
      if (k.d <= 0.05) {
        const n = wallDist(w, x + dx * (t - 0.5), z + dz * (t - 0.5));
        return { tx: -n.nz, tz: n.nx, t };
      }
    }
    return null;
  }

  // ---- stage C3 (FABLE-OBJECT-COLLISION-PLAN.md 2 and 4): objects on the snow answer with the law ----
  // gapTo: the plan distance from (x, z) to a wall's face (negative inside), its outward normal in GNX, GNZ. A round
  // object (a trunk, a mast) is a circle, a box a box, a fence a segment with its thickness. No allocation.
  let GNX = 0, GNZ = 0;
  function gapTo(w, x, z) {
    if (w.round) {
      const dx = x - w.round.x, dz = z - w.round.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > 1e-9) { GNX = dx / d; GNZ = dz / d; } else { GNX = 0; GNZ = -1; }
      return d - w.round.r;
    }
    if (w.kind === 'poly') { polyQuery(w.poly, x, z, _gp); GNX = _gp.nx; GNZ = _gp.nz; return _gp.d; } // E4: an oriented solid's plan polygon (signed gap, negative inside)
    if (w.kind === 'box') {
      const qx = Math.min(w.px1, Math.max(w.px0, x)), qz = Math.min(w.pz1, Math.max(w.pz0, z));
      const dx = x - qx, dz = z - qz, d = Math.sqrt(dx * dx + dz * dz);
      if (d > 1e-9) { GNX = dx / d; GNZ = dz / d; return d; }
      // inside: out through the nearest face
      const a = x - w.px0, b = w.px1 - x, c = z - w.pz0, e = w.pz1 - z, m = Math.min(a, b, c, e);
      if (m === a) { GNX = -1; GNZ = 0; } else if (m === b) { GNX = 1; GNZ = 0; } else if (m === c) { GNX = 0; GNZ = -1; } else { GNX = 0; GNZ = 1; }
      return -m;
    }
    const [ax, az] = w.a, [bx, bz] = w.b, ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), dx = x - (ax + ex * t), dz = z - (az + ez * t);
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d > 1e-9) { GNX = dx / d; GNZ = dz / d; } else { GNX = -ez / Math.sqrt(L2); GNZ = ex / Math.sqrt(L2); }
    return d - w.half;
  }
  /** Is a wall in reach of a body with its feet at footY at (x, z) (not under it, not over it, not hopped over)? */
  function wallInReach(w, x, z, footY) {
    if (x < w.px0 - 1 || x > w.px1 + 1 || z < w.pz0 - 1 || z > w.pz1 + 1) return false;
    // E6 (a roof's underside, w.ceil = the plane y = A x + B z + C): a wall only to a rider whose feet are under the surface (not riding on it) and whose head reaches it
    if (w.ceil) { const t = Math.min(w.y1, Math.max(w.y0, w.ceil[0] * Math.min(w.px1, Math.max(w.px0, x)) + w.ceil[1] * Math.min(w.pz1, Math.max(w.pz0, z)) + w.ceil[2])); return footY < t - ROOF_BELOW && footY + ROOF_HEAD >= t; }
    // (stage C9: a rideable box's side only out of the hop's reach; under it the box rules hop or ride on. Checked
    // before the snow's height: riding on its top passes every step)
    if (RIDE_BOX.has(w)) return w.y1 - footY > RIDE.BOX_HOP_MAX + 0.1 && footY + 1.5 >= Math.min(w.y0, groundAt(x, z));
    // (a fence follows the snow under it: a long segment's straight line between its ends does not)
    // (and a box that stands on the snow reaches down to it on a slope: its y0 is the snow at its centre)
    const boxy = w.kind === 'box' || w.kind === 'poly';
    const y0 = boxy ? Math.min(w.y0, groundAt(x, z)) : groundAt(x, z), y1 = boxy ? w.y1 : y0 + 2 * w.r;
    return !(footY + 1.5 < y0 || y1 - footY <= RIDE.BOX_HOP_MIN);
  }
  /** Is the ray from (x, z) along (dx, dz) clear of every object for `len` m? */
  function rayClear(x, z, dx, dz, len, footY) {
    for (let t = 0.25; t <= len; t += 0.25) {
      const px = x + dx * t, pz = z + dz * t;
      for (const w of wallsNear(pz, px)) if (wallInReach(w, px, pz, footY) && gapTo(w, px, pz) <= DEFLECT.RIDER_R) return false;
      if (DEFLECT.BOX_LAW) for (const w of BOX_WALLS) if (wallInReach(w, px, pz, footY) && gapTo(w, px, pz) <= DEFLECT.RIDER_R) return false;
    }
    return true;
  }

  /**
   * The step from (ox, oz) to (nx, nz) swept against the objects on the snow (no tunnelling: sampled every
   * DEFLECT.SAMPLE m against each face inflated by the rider's radius). The first contact answers with the law:
   * CLIP, BUMP, SMACK (heading and speed from sim/deflect.js), a POLE's nudge, or a KNOCKBACK (the knock state). Inside
   * already, in the grace after a respawn, in a knock, or the same object again within DEFLECT.AGAIN s: push out and
   * slide only. Returns [x, z, blocked] or null when the step meets nothing.
   */
  function objectHit(ox, oz, nx, nz, footY) {
    const R = DEFLECT.RIDER_R, mx = nx - ox, mz = nz - oz;
    const n = Math.max(1, Math.ceil(Math.sqrt(mx * mx + mz * mz) / DEFLECT.SAMPLE));
    let hw = null, hs = 2, hnx = 0, hnz = 0, hg = 0, inside = false;
    const near = wallsNear(nz, nx), nNear = near.length, nAll = nNear + (DEFLECT.BOX_LAW ? BOX_WALLS.length : 0);
    for (let wi = 0; wi < nAll; wi++) {
      const w = wi < nNear ? near[wi] : BOX_WALLS[wi - nNear]; // (stage C9: then the rideable boxes' tall sides)
      if (Math.max(ox, nx) < w.px0 - R - 0.1 || Math.min(ox, nx) > w.px1 + R + 0.1 || Math.max(oz, nz) < w.pz0 - R - 0.1 || Math.min(oz, nz) > w.pz1 + R + 0.1) continue;
      // (the feet where the step ends: on a slope they are lower than where it starts)
      // (a rideable box's top is level: the feet now, not the snow's)
      if (!wallInReach(w, nx, nz, RIDE_BOX.has(w) ? footY : Math.min(footY, groundAt(nx, nz)))) continue;
      const again = w.id === r.hitId && r.time - r.hitAt < DEFLECT.AGAIN;
      if (again && w.thick === 'pole') continue; // a pole is ignored once it has nudged
      const g0 = gapTo(w, ox, oz);
      if (g0 <= R) { // already touching: out along its normal, the rest of the step slid along the face
        if (hs > 0 || !inside) { hw = w; hs = 0; hnx = GNX; hnz = GNZ; hg = g0; inside = true; }
        continue;
      }
      for (let i = 1; i <= n && i / n < hs; i++) {
        const s = i / n, g = gapTo(w, ox + mx * s, oz + mz * s);
        if (g <= R) { hw = w; hs = s; hnx = GNX; hnz = GNZ; hg = g; break; }
      }
    }
    if (!hw) return null;
    const w = hw, sFree = inside ? 0 : hs - 1 / n;
    let px = ox + mx * sFree, pz = oz + mz * sFree;
    const vx = Math.sin(r.heading) * r.speed, vz = Math.cos(r.heading) * r.speed;
    const slide = () => {
      // the rest of the step without its part into the face, then clear of it
      const rx = mx * (1 - sFree), rz = mz * (1 - sFree), into = -(rx * hnx + rz * hnz);
      let qx = px + rx + (into > 0 ? into * hnx : 0), qz = pz + rz + (into > 0 ? into * hnz : 0);
      const g = gapTo(w, qx, qz);
      if (g < R + DEFLECT.CLEAR) { qx += GNX * (R + DEFLECT.CLEAR - g); qz += GNZ * (R + DEFLECT.CLEAR - g); }
      return [qx, qz, true];
    };
    if (inside || r.hitGrace > 0 || r.knockT > 0 || (w.id === r.hitId && r.time - r.hitAt < DEFLECT.AGAIN)) return slide();
    // the thumb steering away from the object reads the hit more glancing (plan 2.4)
    const turnX = Math.cos(r.heading), turnZ = -Math.sin(r.heading); // where a positive steer turns the travel
    const away = Math.abs(r.steer) > 0.2 && r.steer * (turnX * hnx + turnZ * hnz) > 0;
    const o = deflect(vx, 0, vz, hnx, 0, hnz, w.thick, { away });
    if (o.leaving || freeGraze(R - hg, o.th)) return slide();
    r.hitId = w.id; r.hitAt = r.time;
    // clear of the face
    const g = gapTo(w, px, pz);
    if (g < R + DEFLECT.CLEAR) { px += GNX * (R + DEFLECT.CLEAR - g); pz += GNZ * (R + DEFLECT.CLEAR - g); }
    const sev = o.sev, out = { x: o.vx, z: o.vz, speed: o.speed, turned: o.turned, I: o.I, th: o.th };
    if (w.thick === 'pole') {
      // a pole never reflects: the law's nudge and speed, and a sideways shove past it (then it is ignored)
      const rr = w.round ? w.round.r : 0.1, b = w.round ? (px - w.round.x) * turnX + (pz - w.round.z) * turnZ : 0;
      const side = b >= 0 ? 1 : -1, shove = Math.max(0, Math.min(DEFLECT.POLE_SHOVE, R + rr - Math.abs(b)));
      px += turnX * side * shove; pz += turnZ * side * shove;
      if (out.speed > 1e-6) r.heading = Math.atan2(out.x, out.z);
    } else if (sev === 'knockback') {
      startKnock(w, hnx, hnz, vx, vz, out.speed);
    } else if (out.turned >= DEFLECT.KNOCK_TURN) {
      // a slow square hit (a BUMP or a CLIP that comes straight back): no knock, but out along the face as a knock
      // leaves (never riding back up the hill)
      r.knockNx = hnx; r.knockNz = hnz; r.knockSteer = Math.abs(r.steer) > DEFLECT.KNOCK_STEER ? r.steer : 0;
      const tang = vx * -hnz + vz * hnx;
      r.knockSide = Math.abs(tang) > 0.05 * hyp(vx, vz) ? Math.sign(tang) : 0;
      r.x = px; r.z = pz;
      knockExit(false);
    } else {
      // out along the law's direction, at least OUT_MIN m/s away from the face
      let ex = out.x, ez = out.z;
      const outward = ex * hnx + ez * hnz;
      if (outward < 1.5) { ex += hnx * (1.5 - outward); ez += hnz * (1.5 - outward); }
      r.heading = Math.atan2(ex, ez);
    }
    if (sev !== 'knockback') r.speed = clamp(out.speed, RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    if (sev !== 'knockback' && w.thick !== 'pole' && out.turned >= DEFLECT.KNOCK_TURN) r.speed = Math.max(r.speed, DEFLECT.KNOCK_EXIT);
    r.wall = null;
    if (sev === 'bump') r.stagger = Math.max(r.stagger, DEFLECT.BUMP_STAGGER);
    const hard = sev === 'smack' || sev === 'knockback';
    if (hard) { r.stagger = COLLIDE.STAGGER; r.stats.smacks = (r.stats.smacks || 0) + 1; r.wallSmackAt = r.time; }
    // stage C6 (plan 2.2, 2.4): a KNOCKBACK drops the trick chain a step; a BUMP or SMACK on a wall or trunk can be
    // saved by a tap inside WALL_TAP_AFTER (a WALL TAP: the speed back to TAP_SAVE_KEEP, no stagger, no LINE cost)
    if (sev === 'knockback') tricks.dropChain();
    // (stage C9: a rideable box's side keeps its WALL TAP after a CLIP too, as its wall turn had it)
    else if ((sev === 'bump' || sev === 'smack' || (sev === 'clip' && RIDE_BOX.has(w))) && DEFLECT.TAP_SAVE_THICK.includes(w.thick)) jib.wallHit(r.time, { solid: w.id, save: { speed: hyp(vx, vz), sev } });
    r.stats.walls++;
    // (stage C7: where and which way, for the hit's snow, roll kick and camera push)
    emit({ type: 'wall', solid: w.id, object: true, sev, smack: hard, thick: w.thick, mat: w.mat, I: out.I, turned: out.turned, x: px, y: r.y, z: pz, nx: hnx, nz: hnz });
    if (hard) emit({ type: 'smack', id: w.id, kind: 'solid', part: 'body', ground: true, inverted: false, knockback: sev === 'knockback', sev, thick: w.thick, mat: w.mat, I: out.I, speed: out.I, lost: Math.max(0, hyp(vx, vz) - out.speed), cancelled: false, x: r.x, y: r.y, z: r.z, nx: hnx, ny: 0, nz: hnz });
    if (sev === 'knockback') {
      if (r.time - r.knockWin > DEFLECT.BOXED_T) { r.knockWin = r.time; r.knockCount = 0; }
      if (++r.knockCount >= DEFLECT.BOXED_N) { r.knockCount = 0; respawn('boxed'); return [r.x, r.z, false]; }
    }
    return [px, pz, false];
  }

  /** The knock state (plan 2.2): slide back from the face, the board still facing it, then out along the face. */
  function startKnock(w, nx, nz, vx, vz, vOut) {
    const k = knockOf(vOut);
    r.knockT = k.T;
    r.knockVx = nx * k.vb; r.knockVz = nz * k.vb;
    r.knockNx = nx; r.knockNz = nz;
    // the side the hit glanced to (the tangent (-nz, nx) is side +1)
    const tang = vx * -nz + vz * nx;
    r.knockSide = Math.abs(tang) > 0.05 * hyp(vx, vz) ? Math.sign(tang) : 0;
    r.knockSteer = 0;
    r.speed = k.vb;
  }
  /** One step of the knock: returns the move; at its end, the exit heading and speed. */
  function knockStep(dt) {
    if (Math.abs(r.steer) > DEFLECT.KNOCK_STEER) r.knockSteer = r.steer;
    const mx = r.knockVx * dt, mz = r.knockVz * dt, f = Math.exp(-dt / DEFLECT.KNOCK_TAU);
    r.knockVx *= f; r.knockVz *= f;
    r.speed = Math.max(1, hyp(r.knockVx, r.knockVz));
    r.knockT -= dt;
    if (r.knockT <= 0) knockExit();
    return [mx, mz];
  }
  function knockExit(knocked = true) {
    r.knockT = 0;
    const nx = r.knockNx, nz = r.knockNz, c = Math.cos(DEFLECT.KNOCK_EXIT_OUT * Math.PI / 180), s = Math.sin(DEFLECT.KNOCK_EXIT_OUT * Math.PI / 180);
    // side: the steer held during the knock, else the side the hit glanced to, else downhill (+z)
    let side;
    if (r.knockSteer) { const tx = Math.cos(r.heading), tz = -Math.sin(r.heading); side = Math.sign(r.knockSteer * (tx * -nz + tz * nx)) || 1; }
    else if (r.knockSide) side = r.knockSide;
    else side = nx >= 0 ? 1 : -1; // the tangent (-nz, nx) points downhill when nx > 0
    let ex = 0, ez = 0, found = false;
    for (const sd of [side, -side]) {
      ex = -nz * sd * c + nx * s; ez = nx * sd * c + nz * s;
      if (rayClear(r.x, r.z, ex, ez, DEFLECT.KNOCK_EXIT_RAY, r.y)) { found = true; break; }
    }
    if (!found) { ex = nx; ez = nz; } // both blocked: straight back
    r.heading = Math.atan2(ex, ez);
    r.speed = DEFLECT.KNOCK_EXIT;
    if (knocked) emit({ type: 'knock-exit', heading: r.heading });
  }

  /** Collisions stage C9: a rideable box's side met in the air, face normal (nx, 0, nz): the AIR law (deflect.js), as
   *  collide.js answers an object's side: a tap just before is a WALL BONK (TAP_SAVE_KEEP of the speed), a dead-on hit
   *  comes back at most AIR_BACK m/s and the landing leaves along the face, a SMACK cancels the trick. */
  function airBoxHit(s, nx, nz) {
    const hs0 = hyp(r.vx, r.vz), sp0 = hyp(r.vx, r.vy, r.vz), vin0x = r.vx, vin0z = r.vz;
    const o = deflect(r.vx, r.vy, r.vz, nx, 0, nz, 'wall', BOX_AIR);
    if (o.leaving) return;
    r.vx = o.vx; r.vy = o.vy; r.vz = o.vz;
    const hs = hyp(r.vx, r.vz), mat = BOX_MAT[s.kind] || 'wood';
    const ev = { solid: s.id, I: o.I, turned: o.turned, thick: 'wall', mat, x: r.x, y: r.y, z: r.z, nx, ny: 0, nz };
    const wb = (o.sev === 'smack' || o.sev === 'bump') && o.turned < DEFLECT.KNOCK_TURN ? jib.wallHit(r.time, { air: true, solid: s.id }) : null;
    if (wb) {
      const keep = DEFLECT.TAP_SAVE_KEEP * hs0;
      if (hs > 1e-3) { r.vx *= keep / hs; r.vz *= keep / hs; }
      r.vy = Math.max(r.vy, wb.vy);
      tricks.touched();
      emit({ type: 'wall-tap', ...ev, air: true, points: wb.points, saved: o.sev });
      return;
    }
    if (o.turned >= DEFLECT.KNOCK_TURN) {
      if (hs > DEFLECT.AIR_BACK) { r.vx *= DEFLECT.AIR_BACK / hs; r.vz *= DEFLECT.AIR_BACK / hs; }
      const tang = vin0x * -nz + vin0z * nx;
      r.airKnock = { nx, nz, side: Math.abs(tang) > 0.05 * hs0 ? Math.sign(tang) : 0 };
    } else if (hs < RIDE.SPEED_MIN && hs0 >= RIDE.SPEED_MIN) {
      const m = hs > 1e-3 ? RIDE.SPEED_MIN / hs : 0;
      if (m) { r.vx *= m; r.vz *= m; } else { r.vx = nx * RIDE.SPEED_MIN; r.vz = nz * RIDE.SPEED_MIN; }
    }
    emit({ type: 'wall', solid: s.id, air: true }); // (as the box side's air event was; the hit is the smack or air-hit)
    if (o.sev === 'smack') {
      const cancelled = CONTACT_CB.smack();
      emit({ type: 'smack', id: s.id, kind: 'solid', part: 'body', inverted: false, speed: o.I, sev: 'smack', I: o.I, turned: o.turned, thick: 'wall', mat, lost: sp0 - hyp(r.vx, r.vy, r.vz), cancelled, x: r.x, y: r.y, z: r.z, nx, ny: 0, nz });
    } else if (o.sev === 'bump' || o.sev === 'clip') {
      if (o.sev === 'bump') r.airBump = true;
      emit({ type: 'air-hit', id: s.id, kind: 'solid', sev: o.sev, part: 'body', inverted: false, I: o.I, turned: o.turned, thick: 'wall', mat, lost: sp0 - hyp(r.vx, r.vy, r.vz), x: r.x, y: r.y, z: r.z, nx, ny: 0, nz });
    }
  }

  /** REVIEW_C 6.4 E: headroom at (x, z) for feet at footY: the lowest roof underside (a CEIL plane whose plan triangle holds the point) over the feet, less footY; Infinity with none. */
  function headroom(x, z, footY) {
    let h = Infinity;
    for (const w of wallsNear(z)) {
      if (!w.ceil || x < w.px0 || x > w.px1 || z < w.pz0 || z > w.pz1) continue;
      const t = Math.min(w.y1, Math.max(w.y0, w.ceil[0] * x + w.ceil[1] * z + w.ceil[2]));
      if (footY < t - ROOF_BELOW && gapTo(w, x, z) <= 0.02) h = Math.min(h, t - footY);
    }
    return h;
  }
  /** A step that goes to a point with less headroom than a body needs, and less than where it stands, is not made: the move slides in the direction in which the headroom does not shrink (or stays).
 *  The plan-polygon ceiling walls (objectHit) stay behind it as the backstop for a rider that arrives from the air or is already inside a triangle (measured: 24 penetrating steps of 96,000 with the walls alone, 365 with the height test alone, 11 with both). */
  function ceilingStep(ox, oz, nx, nz, footY) {
    if (!HAS_CEIL) return null;
    const fy = Math.min(footY, groundAt(nx, nz)), hn = headroom(nx, nz, fy);
    if (hn >= ROOF_HEAD) return null;
    const ho = headroom(ox, oz, Math.min(footY, groundAt(ox, oz)));
    if (hn >= ho - 1e-6) return null;
    const mx = nx - ox, mz = nz - oz, L = Math.hypot(mx, mz) || 1;
    let best = [ox, oz], bh = ho;
    for (const sgn of [1, -1]) {
      const qx = ox - mz * sgn, qz = oz + mx * sgn, hq = headroom(qx, qz, Math.min(footY, groundAt(qx, qz)));
      if (hq >= bh + 1e-6 || (hq >= ROOF_HEAD && bh < ROOF_HEAD)) { best = [ox + (qx - ox) * 1, oz + (qz - oz) * 1]; bh = hq; }
    }
    return [best[0], best[1], true];
  }
  /** Never move into a box whose top is out of reach: slide along its wall instead. */
  function blockSolids(ox, oz, nx, nz, footY) {
    const cs = ceilingStep(ox, oz, nx, nz, footY);
    if (cs) return cs;
    // physics audit C3: never into an object that stands on the snow; slide along its face, and a hard hit is a smack
    if (DEFLECT.LAW) {
      const h = objectHit(ox, oz, nx, nz, footY);
      if (h) return h;
    }
    const w = DEFLECT.LAW ? null : wallAt(nx, nz, footY);
    if (w && !w.post && wallSpan(w, nx, nz)[1] - footY > RIDE.BOX_HOP_MAX + 0.1) {
      const n = wallDist(w, ox, oz), mx = nx - ox, mz = nz - oz, into = -(mx * n.nx + mz * n.nz);
      const sx = into > 0 ? mx + into * n.nx : mx, sz = into > 0 ? mz + into * n.nz : mz;
      let px = ox + sx, pz = oz + sz;
      if (wallAt(px, pz, footY)) { px = ox; pz = oz; }
      const closing = r.dt > 0 ? into / r.dt : 0;
      if (closing > COLLIDE.WALL_SMACK && r.time - (r.wallSmackAt || -9) > COLLIDE.SMACK_AGAIN) {
        r.wallSmackAt = r.time;
        r.stagger = COLLIDE.STAGGER;
        r.speed = Math.max(RIDE.SPEED_MIN, r.speed * COLLIDE.SMACK_KEEP);
        r.stats.smacks = (r.stats.smacks || 0) + 1;
        emit({ type: 'wall', solid: w.id, object: true, smack: true });
        emit({ type: 'smack', id: w.id, kind: 'solid', part: 'body', ground: true, inverted: false, speed: closing, lost: closing * (1 - COLLIDE.SMACK_KEEP), cancelled: false, x: r.x, y: r.y, z: r.z, nx: n.nx, ny: 0, nz: n.nz });
      }
      return [px, pz, true];
    }
    const s = solidAt(nx, nz);
    if (!s || s.top === undefined || s.top - footY <= RIDE.BOX_HOP_MAX + 0.1) return [nx, nz, false];
    const inX = ox >= s.px0 && ox <= s.px1, inZ = oz >= s.pz0 && oz <= s.pz1;
    // keep the coordinate that does not cross into the box
    if (!inX && inZ) return [ox, nz, true];
    if (inX && !inZ) return [nx, oz, true];
    return [ox, oz, true];
  }

  /** Keep a move inside the edges. Returns [x, z, hit, along]: `along` is the heading along the edge that was hit. */
  function clampEdges(nx, nz) {
    let hit = false, along = 0;
    if (nz < PARK.PZ_MIN) { nz = PARK.PZ_MIN; hit = 'z'; }
    if (nz > PARK.PZ_MAX) { nz = PARK.PZ_MAX; hit = 'z'; }
    const E = edgeLines(nz);
    if (nx > E.r) { nx = E.r; hit = 'x'; along = Math.atan2(E.sr, 1); }
    if (nx < E.l) { nx = E.l; hit = 'x'; along = Math.atan2(E.sl, 1); }
    const o = _ce; o[0] = nx; o[1] = nz; o[2] = hit; o[3] = along; // (a reused result, read at once by index: no garbage a step)
    return o;
  }
  const _ce = [0, 0, false, 0];

  // (physics audit C3: with the park's colliders, so r.landing.hit names a solid or overhead object ahead)
  // rails 2 (?rails=2): a rail the predicted path passes within the commit distance becomes the air's target, and the lock on it is promised (the wide window, no angle limit, an uncapped pull)
  const _wide = { side: 1.5, above: 0.55, below: 0.7 };
  const commitWide = () => { _wide.side = PARAMS?.play?.railCommit ?? RAILS2.COMMIT; _wide.above = RAILS2.LOCK_ABOVE; _wide.below = RAILS2.LOCK_BELOW; return _wide; };
  const railsOpts = () => {
    const o = { ...r.air, exclude: r.time < r.excludeUntil ? r.air.exclude : null };
    if (RAILS2.ON && !r.air.off) { o.wide = commitWide(); o.wideAll = !r.air.target; }
    return o;
  };
  const predict = () => {
    const p = predictAir(r, { rails: railsOpts(), colliders: true, assist: assistNow() });
    if (RAILS2.ON && p.rail && !r.air.off) {
      const q = p.rail.q;
      if (!r.air.target) {
        const n = nearestOnRail(q, p.x, p.z, _rn);
        r.air.target = q.id; r.air.committed = true; r.air.miss = n.d; r.air.ang = 0; r.air.loose = false;
      }
      // the rail's signed sideways miss before the pull, in the travel frame (+ on the side the heading turns toward as it grows): what the entry rule reads for the contact
      if (q.id === r.air.target && r.air.missS === undefined) {
        const n = nearestOnRail(q, p.x, p.z, _rn), c = railAt(q, n.s, _ra), h = Math.atan2(r.vx, r.vz);
        r.air.missS = (c.x - p.x) * Math.cos(h) - (c.z - p.z) * Math.sin(h);
      }
    }
    return p;
  };
  /** The landing assist's target speed now: off on an air aimed at a rail (a kicker's flight trued onto one). */
  const assistNow = () => (r.assistV > 0 && !r.air.target ? r.assistV : 0);
  const _slopes = [];
  /** The landing assist (landAssist.js): an air off a kicker (no rail aim) that would come down past the end of its
   *  landing slope eases its horizontal speed toward the one that lands it AIR.ASSIST.MARGIN short of that end. Past
   *  the last slope (the run-out, the next feature) it trims at most MAX_CUT; short of a further slope it trims only
   *  when that lands it back on the nearer one. Sets r.assistV (0: the free flight lands on a slope, short of the
   *  first, or there is none). */
  // PARAMS.landAssist false (Three Lines): the flights are held to the pack's own flight model (pack_sim), so the engine's trim is off
  function planAssist() {
    const A = AIR.ASSIST;
    r.assistV = 0;
    const k = A && A.ON && PARAMS?.landAssist !== false && SHAPED_KINDS.has(r.takeoffKind) ? KICKER_BY_ID[r.takeoffFrom] : null;
    if (!k || k.zone === 'garden' || r.air.target || r.mode !== MODE.AIR) return;
    const hs = hyp(r.vx, r.vz);
    if (hs < 1) return;
    const sx = r.vx / hs, sz = r.vz / hs;
    const n = landingSlopes(k, r.x, r.z, Math.atan2(r.vx, r.vz), _slopes);
    if (!n) return;
    const along = (p) => (p.x - r.x) * sx + (p.z - r.z) * sz;
    const free = predictAir(r, { rails: null, colliders: false });
    if (!Number.isFinite(free.time) || free.surface !== 'snow') return;
    const fd = along(free), at = placeOn(_slopes, n, fd, A.TOL, kickerAt(free.x, free.z) ? -90 : fallAt(r.x, r.z, fd, sx, sz)); // (on a kicker: an overshoot)
    if (at.where !== 'OVER') return;
    const s = _slopes[at.i], aim = Math.max(s.start, s.end - Math.min(A.MARGIN, A.MARGIN_SHARE * (s.end - s.start)));
    // the target speed: bisection on the flight as it will be flown (the same easing in the prediction)
    let lo = hs * (1 - A.MAX_CUT), hi = hs;
    const dist = (v) => along(predictAir(r, { rails: null, colliders: false, assist: v }));
    if (dist(lo) > aim) { if (at.i === n - 1) r.assistV = lo; return; } // too far to bring back: trim the most only past the last slope
    for (let i = 0; i < 14; i++) { const m = 0.5 * (lo + hi); if (dist(m) > aim) hi = m; else lo = m; }
    r.assistV = 0.5 * (lo + hi);
  }

  function takeoff(vy, kind, { from = null, air = null, pop = false, perfect = false, trick = {}, over = null } = {}) {
    r.grabWait = null; r.grabSide = null; r.twoWait = false;
    // (PARAMS.turnLag / skid) off the snow the board comes back along the travel; the body's lean keeps chasing the thumb in the air, so on the
    // touchdown it is already where the thumb is (only the 12/s low-pass starts again): NaN marks it
    r.slip = 0; r.turnLean = NaN; r.turnW = 0; r.popDue = null;
    r.takeIn = r.speed; // feel pass S1: before the launch law takes its upward share (a clean landing gives it back)
    r.exitFrom = null; jib.lip = null;
    // park v2 (corrections C48, C54): off a mountain kicker the rider's speed is its speed along the lip, so the
    // launch keeps that speed in the lip's direction: horizontal v cos(lip), upward v sin(lip). (On the ground the
    // speed is the speed across the ground; the Scrap Garden's kickers launch as today.)
    // Physics audit (launch.js): every take-off from the snow goes through one launch law, capped at the feature's
    // lip and with a knee at its design speed; a pop adds its upward speed on top. Rails, tows' pops off the rope,
    // hops, quarters and the pipe keep their own launches.
    if (r.mode === MODE.RIDE && !from && SHAPED_KINDS.has(kind)) {
      const s = launchShape(r.x, r.z, r.speed, r.vy, r.heading);
      // animation plan A1: a pop in a gold zone or on a kicker's run goes up to SET.CHARGE_GAIN_KICKER higher with
      // the duck's charge (a kept pop hands its charge over in r.popCharge)
      const ck = pop && (perfect || r.kickerRun) && !SHRED_POP ? 1 + SET.CHARGE_GAIN_KICKER * clamp(r.popCharge ?? chargeNow(), 0, 1) : 1;
      const up = vy - r.vy;
      vy = s.vy + up * ck;
      r.speed = s.speed;
      // phone test 3: a pop off a mountain kicker adds apex by the kicker's size, not a fixed upward speed on top
      const pk = pop && KICKER_BY_ID[kickerAt(r.x, r.z)];
      // (animation plan A1: and the duck's charge on top of that, past the size cap, so a loaded pop goes higher)
      // (PARAMS.pop: Shredders' ollie off a lip is the same ollie as on the snow, on top of the lip's own launch: no size law)
      if (pk && pk.zone !== 'garden' && up > 0 && !SHRED_POP) vy = popLaunch(s.vy, up, pk, perfect, AIR.GRAVITY) * ck;
    }
    // trick-depth stage 2: a take-off ends a ground press (it still scores); a butter spin cut short hands its side
    // to the air as a pre-wind, so "butter 180 into a spin" comes out of the model
    if (jib.ground) { const pe = jib.groundEnd('takeoff'); if (pe && pe.prewind) r.prewind = { dir: pe.prewind, t: r.time }; }
    if (r.burstT > 0 && kind !== 'hop-on' && kind !== 'hop') r.speed = Math.min(RIDE.SPEED_MAX, r.speed * BOOST.REACH); // fun pass 1d: wider reach
    r.mode = MODE.AIR;
    r.airKnock = null; r.airBump = false;
    r.pump.pulse = 0;
    r.vx = Math.sin(r.heading) * r.speed;
    r.vz = Math.cos(r.heading) * r.speed;
    r.vy = vy;
    r.airTime = 0;
    r.takeoffFrom = from || takeoffIdAt(r.x, r.z);
    // S4: a take-off off a natural hit is a feature of its own (it links like a terrain roller: with LINK.TERRAIN_AIR s of air or more)
    if (!r.takeoffFrom && NAT && r.mode === MODE.AIR && (kind === 'lip' || kind === 'pop' || kind === 'perfect-pop') && naturalAt(r.x, r.z, r.heading, _nat, NAT.back, kind === 'pop' ? NAT.ahead : NAT.near)) r.takeoffFrom = _nat.id;
    r.takeoffKind = kind; // active-reload plan A4: no timing bar off a pipe push-off or wall hop
    r.takeoffY = r.y;
    r.air = air || { exclude: null, off: false, target: null };
    r.air.popped = !!pop; // (PARAMS.hopOnLineOnly: a neighbour rail is taken off a kicker only with a pop)
    r.bonked.clear();
    r.popAt = null;
    // a lip take-off off a mountain kicker with no pop: a tap just after it still pops (physics audit, RIDE-TEST.md 2, 6)
    const lk = kind === 'lip' && !pop ? KICKER_BY_ID[r.takeoffFrom] : null;
    r.latePop = lk && lk.zone !== 'garden' ? { t: r.time, k: lk, duck: r.duckT > 0 } : null; // (duck: the rider was crouched for the pop)
    endContact();
    r.contacts = newContacts(); // physics audit C.4: this air's taps, close calls and smacks
    r.hoop = ringFrom(r.takeoffFrom, perfect); // the ring this take-off arms (sim/objects.js; a GOLD ring only on a PERFECT POP), or null
    // control review C1: the take-off set from the approach, the duck and the pop (only off the snow)
    const set = r.pendingSet !== undefined ? r.pendingSet : setKind(kind) ? readSet({ pop, perfect }) : null;
    r.pendingSet = undefined;
    tricks.takeoff(set, { from, ...trick }); // trick: a pop off a rail's { out, stance, onSide } (trick depth)
    r.takeoffSet = set;
    r.leanRing.length = 0; r.duckT = 0; r.duckKeep = 0;
    r.checkT = 0; r.checkHeld = 0; r.braking = false; r.popPrep = false; r.crouchZone = false; // a check ends at take-off
    r.airTouches.length = 0; r.landTouch = null; r.landFine = null; r.landJudge = null; r.airTop = null; r.landJam = null; r.grabJam = false;
    r.railEta = -1;
    r.predictIn = 0;
    kickRailAim();
    r.assistV = 0;
    planAssist(); // the landing assist (after the rail aim: a flight trued onto a rail is not trimmed)
    r.landing = predict();
    r.landingAt = r.time;
    // a hop over a terrain roller is no feature: it is one with LINK.TERRAIN_AIR s of air or more
    if ((ROLLER_IDS.has(r.takeoffFrom) || NAT_IDS.has(r.takeoffFrom)) && r.landing.time < LINK.TERRAIN_AIR) r.takeoffFrom = null;
    // a side drop off a cluster member scores (and links) only with CLUSTER_DROP_AIR s of air or more
    if (kind === 'drop' && r.landing.time < CLUSTER_DROP_AIR) r.takeoffFrom = null;
    tricks.setAir(r.landing.time); // controls fix: each flick trick takes a share of this air
    r.stats.takeoffs++;
    emit({ type: 'takeoff', kind, from: r.takeoffFrom, vy, speed: r.speed, x: r.x, z: r.z, air: r.landing.time, lands: r.landing.surface, ...(pop ? { pop, perfect } : {}), ...(over !== null ? { over } : {}),
      ...(set ? { tier: tricks.tierName(), set: { carve: set.carve, flat: set.flat, loaded: set.loaded, dir: set.dir || null } } : {}) });
    // the pop's direction (or a pre-wind) starts its spin at the lip
    if (set && set.dir) tricks.flick(set.dir, airLeft(), { thrown: true });
  }

  // ---- control review C1: the take-off set (FABLE-CONTROL-SCHEME-REVIEW 3.6, 4.2)
  const SET_KINDS = new Set(['lip', 'pop', 'perfect-pop', 'drop', 'hop']);
  const setKind = (kind) => SET_KINDS.has(kind);
  /** The duck's charge 0..1 (full at SET.CHARGE_FULL s), kept SET.CHARGE_KEEP s after the finger leaves it. */
  const chargeNow = () => SHRED_POP ? clamp(r.duckT / SHRED_POP.chargeTime, 0, 1) : clamp((r.duckT - SET.CHARGE_FROM) / (SET.CHARGE_FULL - SET.CHARGE_FROM), 0, 1);
  /** The approach over the last SET.WINDOW s of riding: carved one way (-1 | 1), a flat base, or neither. */
  function readApproach() {
    // (active-reload A2: past FLAT_PEAK only counts against a flat base when held FLAT_STROKE s or more in one stroke)
    let T = 0, sum = 0, run = 0, peak = 0;
    for (const [dt, l] of r.leanRing) {
      T += dt; sum += l * dt;
      run = Math.abs(l) > SET.FLAT_PEAK ? run + dt : 0;
      if (run >= SET.FLAT_STROKE - 1e-9) peak = Math.max(peak, Math.abs(l));
    }
    if (T < SET.WINDOW_MIN) return { carve: 0, flat: false, mean: T ? sum / T : 0 };
    const m = sum / T;
    if (Math.abs(m) >= SET.CARVE_IN) {
      let keep = 0;
      for (const [dt, l] of r.leanRing) if (Math.sign(l) === Math.sign(m) && Math.abs(l) > SET.FLAT_MAX) keep += dt;
      if (keep >= SET.CARVE_KEEP * T) return { carve: Math.sign(m), flat: false, mean: m };
    }
    return { carve: 0, flat: Math.abs(m) < SET.FLAT_MAX && peak <= SET.FLAT_PEAK, mean: m };
  }
  /** The set for a take-off from the snow now: the approach, the duck's charge, the pop and its direction. */
  function readSet({ pop = false, perfect = false, wall = false } = {}) {
    const a = readApproach();
    // (a pop kept for the lip hands its charge and direction over in r.popCharge and r.popDir)
    const loaded = pop && (r.popCharge ?? chargeNow()) >= SET.CHARGE_POINT;
    let dir = r.popDir || null;
    if (!dir && r.prewind && r.time - r.prewind.t <= JIB.PREWIND + 1e-9) dir = r.prewind.dir;
    // active-reload A2: a flick a little too early for the buffer is dropped with the soft tick, so the player learns
    else if (!dir && r.prewind && TRICK.FILL && r.time - r.prewind.t <= JIB.PREWIND + JIB.PREWIND_REFUSE) emit({ type: 'trick-refused', why: 'early' });
    r.prewind = null; r.popDir = null; r.popCharge = undefined;
    // pipe plan P2: off a wall's lip the approach is the carve up it (no flat base there), and a pop is the pop point
    if (wall) return { carve: a.carve, flat: false, loaded, perfect: !!perfect, thrown: !!dir, dir, wallPop: !!pop };
    return { carve: a.carve, flat: a.flat, loaded, perfect: !!perfect, thrown: !!dir, dir };
  }
  /** Read-only, for the animation and the HUD: the approach, the lean, the duck's charge, the last tier. */
  r.setView = () => {
    const a = readApproach();
    return { carve: a.carve, flat: a.flat, lean: a.mean, charge: chargeNow(), tier: r.takeoffSet ? tricks.tierName() : null, zone: r.setZone };
  };

  function land(g) {
    r.y = g;
    const hs = hyp(r.vx, r.vz);
    r.heading = Math.atan2(r.vx, r.vz);
    // collisions stage C4: after a dead-on hit in the air the landing leaves along the face, as a knock does on the
    // snow (never riding back up the hill)
    if (r.airKnock) {
      const a = r.airKnock;
      r.airKnock = null;
      r.knockNx = a.nx; r.knockNz = a.nz; r.knockSteer = Math.abs(r.steer) > DEFLECT.KNOCK_STEER ? r.steer : 0; r.knockSide = a.side;
      knockExit(false);
      r.vx = Math.sin(r.heading) * r.speed; r.vz = Math.cos(r.heading) * r.speed;
    }
    // back down inside a quarter pipe: turn the travel toward the centre so the rider rides out
    const sh = shapeInfo(r.x, r.z);
    const contour = sh.kind === 'quarter' && WALL_GEOM[sh.id];
    if (contour) return landWall(g);
    if (sh.kind === 'quarter' && sh.h > 0.2) {
      const qq = QUARTER_BY_ID[sh.id];
      const toward = -(qq.side || 1); // the open side, as a sign of x
      const turn = qq.landTurn ? qq.landTurn * Math.PI / 180 : AIR.QP_LAND_TURN; // a pipe's walls turn the rider further
      const want = Math.atan2(toward * Math.sin(turn), Math.cos(r.heading) >= 0 ? Math.cos(turn) : -Math.cos(turn));
      if (Math.sign(Math.sin(r.heading)) !== toward || Math.abs(Math.sin(r.heading)) < Math.sin(turn)) r.heading = want;
    }
    // physics audit L3: a landing on a face that rises along the travel by more than LAUNCH.CASE_SLOPE is a case: the
    // part of the speed that runs into the face is lost and the landing grades SKETCHY at best
    const upFace = -slopeAlong(r.x, r.z, r.heading, 0.25);
    const cased = !inGarden(r.x, r.z) && upFace > LAUNCH.CASE_SLOPE * Math.PI / 180;
    const res = finishAir(cased);
    const { grade } = res;
    let speed = Math.max(hs * landSpeedK(res) * (cased ? Math.cos(upFace) : 1), keptSpeed(res));
    // PARAMS.landTangent (Three Lines): Shredders' landing keeps the velocity's component along the ground (inelastic in the normal, friction mu x the
    // normal impulse): on a steep landing the fall becomes speed down the slope, as the pack's simulation does (Peak Park's drop-in: 24.3 m/s in,
    // 22.8 out). The engine's rule keeps the horizontal speed or the take-off speed. Off elsewhere
    if (LAND_TANGENT && !cased) {
      const a = slopeAlong(r.x, r.z, r.heading, 0.5), vt = hs * Math.cos(a) - r.vy * Math.sin(a), vn = Math.abs(hs * Math.sin(a) + r.vy * Math.cos(a));
      speed = Math.max(speed, (vt - LAND_TANGENT.mu * vn) * landSpeedK(res));
    }
    r.speed = clamp(speed, RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    r.mode = MODE.RIDE;
    const solid = solidAt(r.x, r.z);
    const surface = solid && g > snowAt(r.x, r.z) + 1e-3 ? solid.id : 'snow';
    // carry on along the ground from here
    const sl = slopeAlong(r.x, r.z, r.heading, 0.25);
    r.vy = Math.abs(sl) < slopeCap(r.x, r.z) ? -Math.tan(sl) * r.speed : 0; // a box edge under the board is not a slope
    r.stats.landings++;
    r.pump.landAt = r.time;
    emit({ type: 'land', grade, airTime: r.airTime, from: r.takeoffFrom, surface, x: r.x, z: r.z, speed: r.speed, e: res.e, drop: r.takeoffY - g, tricks: res.tricks, finished: res.finished, absorbed: res.absorbed, switch: r.switch, ...(cased ? { cased: true } : {}), ...stompFields(res) });
    afterLand(res, 'snow');
    overTheWall();
    if (surface !== 'snow' && BOX_BY_ID[surface] && BOX_BY_ID[surface].roofRide) emit({ type: 'roof', solid: surface });
    // gaps over a box: CONTAINER HOP (K1 over D1) and BUS GAP (K4 over D3), landing past the box's far side;
    // park v2: landing past a pz (CABIN FEVER, HAUL ROAD, THE LAST SEND), onto a box (ROOF GAP), and a chain of
    // kickers each landed inside its landing zone, one after the other (TRIPLE CROWN)
    for (const gp of GAPS) {
      let hit = false;
      if (gp.chain) {
        if (!gp.chain.includes(r.takeoffFrom)) continue;
        hit = chainStep(r.run.chain, gp.chain, r.takeoffFrom, inLandingZone(r.takeoffFrom, r.z));
      } else if (gp.from !== r.takeoffFrom) continue;
      else if (gp.over) hit = surface === 'snow' && r.z > BOX_BY_ID[gp.over].pz1;
      else if (gp.past !== undefined) hit = surface === 'snow' && r.z > gp.past;
      else if (gp.onto) hit = surface === gp.onto;
      else if (gp.reach !== undefined) hit = surface === 'snow' && reachHit(gp, r.x, r.z);
      if (hit) { r.stats.gaps++; emit({ type: 'gap', id: gp.id, label: gp.label, points: gp.points }); }
    }
    r.airTime = 0; r.landing = null; r.wall = null; r.hoop = null; r.gapFrom = null;
  }

  /** Back down on a contour wall (FABLE-REVIEW 2a item 7): no heading snap; the velocity is projected on the wall
   *  (with the landing grade's speed cost) and the rider rides it from there. On its deck: a plain landing. */
  function landWall(g) {
    const vx = r.vx, vz = r.vz, vy = r.vy;
    const res = finishAir();
    const k = landSpeedK(res);
    r.mode = MODE.RIDE;
    const on = wallEnter(vx, vy, vz, true, k);
    const hs = hyp(vx, vz);
    if (!on) {
      r.heading = Math.atan2(vx, vz);
      r.speed = clamp(Math.max(hs * k, keptSpeed(res)), RIDE.SPEED_MIN, RIDE.SPEED_MAX);
      r.vy = groundVy(r);
    } else { wallMinSpeed(r.wallRide); r.speed = hyp(r.wallRide.va, r.wallRide.ws); }
    r.stats.landings++;
    r.pump.landAt = r.time;
    emit({ type: 'land', grade: res.grade, airTime: r.airTime, from: r.takeoffFrom, surface: 'snow', x: r.x, z: r.z, speed: r.speed, e: res.e, drop: r.takeoffY - g, tricks: res.tricks, finished: res.finished, absorbed: res.absorbed, switch: r.switch, wall: on ? r.wallRide.g.q.id : null, ...stompFields(res) });
    overTheWall();
    afterLand(res, 'wall');
    r.airTime = 0; r.landing = null; r.wall = null; r.hoop = null; r.gapFrom = null;
  }

  /** The end of an air (onto snow, a box or a rail): the landing snap, the grade and this air's tricks. */
  function finishAir(cased = false, landOpts = {}) {
    endContact();
    const stomp = judgeTouch(); // control review L1: the landing touch already made (or null)
    const res = tricks.land(landOpts); // landOpts.on: a rail lock's stance (trick depth: spin ON)
    if (res.switched) r.switch = !r.switch;
    let grade = cased ? 'SKETCHY' : res.e < AIR.PERFECT_E && res.endedEarly >= AIR.PERFECT_EARLY ? 'PERFECT' : res.e < AIR.CLEAN_E ? 'CLEAN' : 'SKETCHY';
    // collisions stage C6 (plan 2.4): a BUMP in the air caps the landing at CLEAN
    if (r.airBump && grade === 'PERFECT') grade = 'CLEAN';
    // a STOMP saves a SKETCHY rotation (CLEAN, chain kept, no speed lost); a case it cannot save
    const saved = stomp === 'STOMPED' && grade === 'SKETCHY' && !cased && LANDING.SAVE;
    if (saved) grade = 'CLEAN';
    // fun pass 1d: a rough landing drops the trick chain one step (never more); the tricks fill the boost meter
    if (grade === 'SKETCHY') tricks.dropChain();
    if (stomp === 'STOMPED') tricks.bumpChain(); // a STOMP raises the chain a step, as a flick trick does
    let fill = 0;
    for (const t of res.tricks) fill += t.family === 'grab' ? BOOST.PER_GRAB + BOOST.PER_GRAB_S * (t.time || 0) : t.family === 'other' ? BOOST.PER_SHIFTY : BOOST.PER_TRICK;
    if (res.tricks.length && (grade === 'PERFECT' || stomp === 'STOMPED')) fill += BOOST.PERFECT_LAND;
    addMeter(fill);
    return { ...res, grade, stomp, saved, cased };
  }

  // ---- control review L1: the landing touch (FABLE-CONTROL-SCHEME-REVIEW 5.2 to 5.6)
  /** At the touchdown: the first touch inside ARM grades STOMPED or GOOD; with none, the late window opens. */
  function judgeTouch() {
    const T = r.airTime;
    const touches = r.airTouches.slice();
    const jam = r.landJam;
    r.airTouches.length = 0; r.landTouch = null; r.landFine = null; r.landJam = null; r.grabJam = false;
    if (!LANDING.ON || T < LANDING.MIN_AIR) return null;
    const { W, arm, Wd } = landWindow(T, -r.vy, tricks.difficulty());
    r.landGuardUntil = r.time + LANDING.GUARD;
    // active-reload plan R2: an early landing jam spent the landing tap: the grade is the landing's own, no late STOMP
    if (jam) { r.lastLandTouchAt = touches.length ? touches[touches.length - 1] : r.lastLandTouchAt; return null; }
    const first = touches.find((t) => r.time - t <= arm + 1e-9);
    if (first !== undefined) { r.lastLandTouchAt = touches[touches.length - 1]; return r.time - first <= Wd + 1e-9 ? 'STOMPED' : 'GOOD'; }
    r.landJudge = { at: r.time, until: r.time + LANDING.AFTER, W, jamUntil: r.time + BAR.LATE_JAM };
    return null;
  }
  /** The landing's speed factor: the rotation's cost (feel pass L1: only on a SKETCHY landing; none when a STOMP saved
   *  it), and the PERFECT or STOMP gain. */
  const rotK = (grade, e, saved) => (saved || grade !== 'SKETCHY' ? 1 : 1 - AIR.SLOPPY_COST * e);
  const landSpeedK = (res) => rotK(res.grade, res.e, res.saved) * (res.grade === 'PERFECT' || res.stomp === 'STOMPED' ? AIR.PERFECT_SPEED : 1);
  /** Feel pass S1: a landing that is neither cased nor SKETCHY gives back the speed of the take-off (x PERFECT_SPEED on
   *  a PERFECT or a STOMP): the launch law's upward share is not lost. 0 (no floor) otherwise, or with AIR.LAND_KEEP off. */
  const keptSpeed = (res) => (AIR.LAND_KEEP && !res.cased && res.grade !== 'SKETCHY' ? Math.min(r.takeIn, RIDE.SPEED_MAX) * (res.grade === 'PERFECT' || res.stomp === 'STOMPED' ? AIR.PERFECT_SPEED : 1) : 0);
  /** The land event's extra fields: only with a touch, so a landing with none is the same event as before. */
  // (and trick depth 3.4: how long a grab overlapped a rotation, for the GRABBED style mark)
  const stompFields = (res) => ({ yawOff: res.yawOff || 0, ...(res.overlap ? { overlap: res.overlap } : {}), ...(res.stomp ? { stomp: res.stomp, ...(res.saved ? { saved: true } : {}) } : {}) });
  /** After the land event: the stomp event (for the HUD), or the late window keeps what a late STOMP needs. */
  function afterLand(res, on) {
    if (res.stomp) { emit({ type: 'stomp', kind: res.stomp, grade: res.grade, saved: !!res.saved, on }); return; }
    if (r.landJudge) Object.assign(r.landJudge, { grade: res.grade, cased: !!res.cased, e: res.e, tricks: res.tricks.length, on, k: landSpeedK(res), takeIn: r.takeIn });
  }
  /** A touch up to AFTER s after the touchdown: STOMPED, applied to the landing just made. */
  function lateStomp() {
    const j = r.landJudge;
    r.landJudge = null;
    r.lastLandTouchAt = r.time;
    if (!j.grade) return; // (the landing paths always fill it; a respawn clears it)
    const saved = j.grade === 'SKETCHY' && !j.cased && LANDING.SAVE;
    const grade = saved ? 'CLEAN' : j.grade;
    if (saved) tricks.bumpChain(); // the step the SKETCHY landing dropped
    tricks.bumpChain();
    if (j.tricks && grade !== 'PERFECT') addMeter(BOOST.PERFECT_LAND);
    // the speed: as if the STOMP had been there at the touchdown
    const k = rotK(j.grade, j.e, saved) * AIR.PERFECT_SPEED;
    if (!r.wallRide && j.k > 0) {
      const lo = r.mode === MODE.GRIND ? GRIND.SPEED_MIN : RIDE.SPEED_MIN, hi = r.mode === MODE.GRIND ? GRIND.SPEED_MAX : RIDE.SPEED_MAX;
      // (feel pass S1: and, as a STOMP at the touchdown would, never under the take-off's speed x PERFECT_SPEED)
      const keep = AIR.LAND_KEEP && !j.cased && grade !== 'SKETCHY' && r.mode !== MODE.GRIND ? Math.min(j.takeIn, RIDE.SPEED_MAX) * AIR.PERFECT_SPEED : 0;
      r.speed = clamp(Math.max(r.speed * k / j.k, keep), lo, hi);
    }
    emit({ type: 'stomp', kind: 'STOMPED', late: true, grade, was: j.grade, saved, on: j.on });
  }
  /**
   * Read-only, for the HUD and the autopilot: the landing window now, or null outside an air of LANDING.MIN_AIR or
   * more. { left, T, W, arm, d, Wd, x, z, touched, jam } (left by the per-step prediction in the last REPREDICT s).
   */
  r.landView = () => {
    if (r.mode !== MODE.AIR || !r.landing || !LANDING.ON) return null;
    const f = r.landFine;
    const left = f ? Math.max(0, f.time - (r.time - f.at)) : airLeft();
    const T = r.airTime + left;
    if (T < LANDING.MIN_AIR) return null;
    const d = tricks.difficulty();
    const { W, arm, Wd } = landWindow(T, -Math.min(r.vy, r.vy - AIR.GRAVITY * left), d);
    const L = f || r.landing;
    // (air plan L2: y, the rail flag and the smack; active-reload A4: the take-off's kind, no bar off a push-off or hop)
    return { left, T, W, arm, d, Wd, kind: r.takeoffKind, x: L.x, z: L.z, y: L.y, rail: !!L.rail, hit: !!(r.landing.hit && (r.landing.hit.cls === 'solid' || r.landing.hit.cls === 'overhead')), touched: r.landTouch !== null, jam: r.landJam || (r.grabJam ? 'LATE' : null) };
  };
  /** Every step, before the mode's own step: the late STOMP window and the tap guard after a touchdown. */
  function landingTouch(input) {
    if (r.landJudge && r.mode !== MODE.AIR) {
      if (input.land && r.time <= r.landJudge.until + 1e-9) lateStomp();
      // (not on a rail: a thumb put down just after locking on is a lean or a press, not a late landing tap)
      else if (input.land && BAR.RULES && r.landJudge.jamUntil && r.mode !== MODE.GRIND && r.time <= r.landJudge.jamUntil + 1e-9) { // active-reload R2
        r.landJudge = null; r.lastLandTouchAt = r.time;
        emit({ type: 'land-jam', when: 'LATE' });
      } else if (r.time > (r.landJudge.jamUntil ?? r.landJudge.until) + 1e-9) r.landJudge = null;
    }
    // a tap just after a touchdown, or one whose finger went down as a landing touch, does not pop
    if (input.pop && input.popTap && r.mode !== MODE.AIR && (r.time < r.landGuardUntil || r.time - r.lastLandTouchAt < LANDING.TAP_GUARD)) {
      return { ...input, pop: false, tap: false };
    }
    return input;
  }

  /** Fun pass 1d: fill the boost meter (0..1); `boost-ready` once when it becomes full. */
  function addMeter(v) {
    if (!(v > 0)) return;
    const was = r.meter;
    r.meter = Math.min(1, r.meter + v * ((LANE_STAKES[laneAt(r.x, r.z)] || {}).fill || 1)); // lane themes L1: the yard fills faster
    if (was < BOOST.COST && r.meter >= BOOST.COST) emit({ type: 'boost-ready' });
  }
  /** Spend a full meter on a burst: BOOST.TIME s of a higher floor, a kick on the snow, more reach in the air. */
  function burst() {
    if (r.meter < BOOST.COST || r.burstT > 0) return false;
    r.meter -= BOOST.COST;
    r.burstT = BOOST.TIME;
    if (r.mode === MODE.RIDE) r.speed = Math.min(RIDE.SPEED_MAX, r.speed + BOOST.KICK);
    else if (r.mode === MODE.AIR) { const k = Math.min(RIDE.SPEED_MAX / Math.max(1e-6, hyp(r.vx, r.vz)), BOOST.REACH); r.vx *= k; r.vz *= k; }
    r.stats.bursts++;
    emit({ type: 'boost', speed: r.speedNow });
    return true;
  }
  r.addMeter = addMeter;

  /** Predicted air time left now. */
  /** The grab a hold picks: by board geometry when the input carries the drag direction (control review C2: the
   *  toe edge on the right unless the air was taken off switch), else the old named grab (tests, tools). */
  function grabFor(input) {
    // (JIB.GRAB_DRAG off: a held finger's drag no longer picks; the hold keeps the corner tapped, or an indy)
    return 'grabDir' in input ? grabOf(JIB.GRAB_DRAG ? input.grabDir : null, input.grabPlace, !tricks.state.switchAtTakeoff) : input.grab || null;
  }
  /**
   * Air plan G1: the top of this air and the PEAKED half-width: { T, top, w, from } (s after the take-off) or null.
   * The top is where vy crosses 0, clamped to AIRFLOW.TOP_MIN..TOP_MAX of the air (a step-down's top is early).
   */
  function peakOf() {
    if (r.mode !== MODE.AIR || !r.landing) return null;
    const T = r.airTime + airLeft();
    if (!(T > 0)) return null;
    const { top, w } = peakWindow(T, r.airTop ?? r.airTime);
    // active-reload plan R2: PERFECT GRAB is the timing bar's lime block (null: this air has none); the cut-off
    const lay = BAR.RULES ? barLayout(T, r.airTop ?? r.airTime, landWindow(T).W) : null;
    return { T, top, w, from: AIRFLOW.GRAB_FROM, block: lay ? lay.grab : [top - w, top + w], cut: lay ? lay.cut : Infinity };
  }
  r.peakOf = peakOf;
  function airLeft() {
    if (!r.landing) return 0;
    let left = r.landing.time - (r.time - r.landingAt);
    if (r.railEta > r.time) left = Math.min(left, r.railEta - r.time);
    return Math.max(0, left);
  }

  // ---- GRIND: rails, ledges and pipes ----
  function startGrind(q, s, dir, how) {
    const a = railAt(q, s, _ra);
    if (jib.ground) jib.groundEnd('rail');
    // trick depth: the stance the finger holds at the lock is the stance landed in (a wall ride has none)
    const inp = r.input || {}, wall = q.shape === 'wall';
    let lockStance = wall ? '5050' : stanceCell(leanOf(inp.steer || 0, 0, !!inp.pressDir), inp.pressDir || null);
    let onSpin = null;
    const hs = r.mode === MODE.AIR ? hyp(r.vx, r.vz) : r.speed;
    const fromAir = r.mode === MODE.AIR;
    const preVx = r.vx, preVy = r.vy, preVz = r.vz, yawNow = RAILS2.ON && r.mode === MODE.AIR ? tricks.view().yaw : 0, yawAtLock = yawNow + (RAILS2.ON && r.mode === MODE.AIR ? tricks.quarterLeft() : 0); // (the turn the board is still making goes on on the rail: the entry reads where it is going)
    const preX = r.x, preZ = r.z; // (the position before the lock: the event's `miss` of an unaimed lock is its plan distance to the rail)
    let entry = null;
    if (RAILS2.ON && !wall) {
      // rails 2: the flight picks the stance. The board's yaw from the take-off to the lock (a spin or the hop's quarters) is settled to the nearest quarter, the rail meets the part of the board
      // the sideways miss and the board's angle say, and a straight-on drop or hop sets nose or tail (railEntry)
      const hLock = Math.atan2(a.tx * dir, a.tz * dir), th = hyp(a.tx, a.tz) || 1;
      const travel = fromAir ? Math.atan2(preVx, preVz) : r.heading;
      const slope = Math.atan(-a.ty * dir / th), path = fromAir ? Math.atan2(-preVy, Math.max(0.1, hs)) : slope;
      entry = railEntry({ travel, rail: hLock, spin: yawAtLock + (fromAir && tricks.state.switchAtTakeoff ? Math.PI : 0), miss: fromAir && r.air.target === q.id ? (r.air.missS || 0) : 0, descent: path - slope });
      if (entry) { lockStance = entry.stance; entry.lag = yawNow - yawAtLock; }
    }
    const air = r.airTime;
    // D19: the rider's state at the lock (air path: position, heading, speed) is blended onto the rail over PRED.blend (stepRail), not snapped to it
    const bl = PRED && fromAir && !wall && hs > 0.5 ? { t: 0, ap: 0, k: 1, ox: r.x - a.x, oy: r.y - a.y, oz: r.z - a.z, h: Math.atan2(r.vx, r.vz), dh: 0, sp: hs, dsp: 0 } : null;
    r.mode = MODE.GRIND;
    r.speed = clamp(Math.max(hs, GRIND.SPEED_MIN), GRIND.SPEED_MIN, GRIND.SPEED_MAX);
    r.grind = { kind: 'rail', q, s, dir, style: '5050', press: null, pressSeq: 0, t: 0, zone: false };
    r.x = a.x; r.y = a.y; r.z = a.z;
    r.heading = Math.atan2(a.tx * dir, a.tz * dir);
    r.vy = 0; r.wall = null;
    r.stats.grinds++;
    // a landing from the air grades like any other landing; a sloppy one costs speed (never under the rail minimum)
    if (fromAir) {
      const res = finishAir(false, { on: { stance: lockStance } });
      if (res.onSide) onSpin = { side: res.onSide };
      r.speed = clamp(r.speed * landSpeedK(res), GRIND.SPEED_MIN, GRIND.SPEED_MAX);
      r.stats.landings++;
      emit({ type: 'land', grade: res.grade, airTime: air, from: r.takeoffFrom, surface: q.id, x: r.x, z: r.z, speed: r.speed, e: res.e, rail: true, tricks: res.tricks, finished: res.finished, absorbed: res.absorbed, switch: r.switch, ...stompFields(res) });
      afterLand(res, 'rail');
    }
    r.grind.vIn = r.speed; // feel pass S2: the speed at the lock (after the landing's grade), given back on a clean leave of a park rail
    if (bl) {
      bl.dh = wrap(bl.h - r.heading); bl.th = clamp(1.5 * Math.abs(bl.dh) / RIDE.TURN_RATE, PRED.blend, 0.5); bl.dsp = bl.sp - r.speed; // (the heading and speed the rider arrived with, less what the rail gives)
      r.lockBlend = bl; r.x += bl.ox; r.y += bl.oy; r.z += bl.oz; r.heading = wrap(r.heading + bl.dh); r.speed += bl.dsp;
    } else r.lockBlend = null;
    emit({ type: 'grind', rail: q.id, shape: q.shape, material: q.material, how, dir, speed: r.speed, miss: fromAir && r.air.target === q.id && r.air.miss !== undefined ? r.air.miss : hyp(preX - a.x, preZ - a.z), ang: fromAir && r.air.ang !== undefined ? r.air.ang : 0, loose: !!(fromAir && r.air.loose) });
    if (entry) {
      r.switch = entry.quarter === 2; // (the board is turned to face back along the rail only at the quarter 2)
      emit({ type: 'rail-entry', rail: q.id, quarter: entry.quarter, contact: entry.contact, stance: entry.stance, name: entry.name, off: entry.off, spin: yawAtLock });
      if (fromAir && Math.abs(yawAtLock) > 0.4 && !onSpin) onSpin = { side: yawAtLock < 0 ? 'left' : 'right' }; // (a quarter or more turned on: the spin ON multiplier)
    }
    r.grind.style = jib.railStart({ wall, steer: inp.steer || 0, pressDir: inp.pressDir || null, on: onSpin, entry });
    if (entry) r.grind.style = BASE_STANCE[r.grind.style] || r.grind.style;
    const gp = r.gapFrom && GAP_BY_RAIL[r.gapFrom];
    if (gp && gp.to === q.id) { r.stats.gaps++; emit({ type: 'gap', id: gp.id, label: gp.label, points: gp.points }); }
    r.airTime = 0; r.landing = null; r.hoop = null; r.gapFrom = null;
  }

  /** S6: rails that touch. A rail's end within PLAY.capture.transfer.none m (horizontal) of another rail's entry, at most a 1 m step down (0.3 m up) and 40 degrees in direction, is one line: the grind goes on
   *  along the second (no hop, no air). Returns true when it did. (XR6 ends 0.3 m from LR55's start: the video's chain.) */
  function railChain() {
    const T = PLAY?.capture?.transfer || PLAY?.chain; // (540 INDY: PLAY.chain, without the rest of the capture rule)
    if (!T) return false;
    const ANG = PLAY.capture ? PLAY.capture.angle : T.angle;
    const g = r.grind, q = g.q, a = railAt(q, g.dir > 0 ? q.length : 0, _ra);
    const tx = a.tx * g.dir, tz = a.tz * g.dir, th = hyp(tx, tz) || 1;
    let best = null, bd = T.none * T.none + 1e-9, bes = 0;
    for (let qi = 0; qi < RAILS_Q.length; qi++) {
      const q2 = RAILS_Q[qi];
      if (q2 === q || a.x < q2.x0 - T.none || a.x > q2.x1 + T.none || a.z < q2.z0 - T.none || a.z > q2.z1 + T.none) continue;
      const ents = railEntries(q2, true);
      for (let ei = 0; ei < ents.length; ei++) {
        const es = ents[ei], back = es < 0, b = railAt(q2, Math.abs(es), _rb);
        const d2 = (b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z);
        if (d2 > bd || a.y - b.y > 1.0 || b.y - a.y > 0.3) continue; // (a step down of up to 1 m is a drop onto it, a step up of 0.3 m is a lip)
        const ux = back ? -b.tx : b.tx, uz = back ? -b.tz : b.tz, uh = hyp(ux, uz) || 1;
        if ((tx * ux + tz * uz) / (th * uh) < Math.cos(ANG)) continue;
        bd = d2; best = q2; bes = es;
      }
    }
    if (!best) return false;
    const sum = jib.railEnd();
    emit({ type: 'grind-end', rail: q.id, how: 'chain', time: g.t, style: sum ? sum.last : g.style, sum });
    addMeter(BOOST.PER_RAIL);
    r.grind = null; r.railZone = false;
    startGrind(best, Math.abs(bes), bes < 0 ? -1 : 1, 'chain');
    return true;
  }
  /** S6 (RA7): the rail a pop off a rail's end zone aims at when the rail has no `gapTo`: another rail's entry within PLAY.capture.transfer.dist m ahead, no more than `miss` m off the heading line and within the rule's
   *  angle: { q, es } (es: the entry, negative for the far end) or null. The nearest miss wins. */
  const _tn = { q: null, es: 0 };
  function transferNext(q, x, z, heading) {
    const T = PLAY?.capture?.transfer;
    if (!T) return null;
    const dx = Math.sin(heading), dz = Math.cos(heading);
    let bm = T.miss + 1e-9;
    _tn.q = null;
    for (let qi = 0; qi < RAILS_Q.length; qi++) {
      const q2 = RAILS_Q[qi];
      if (q2 === q || x < q2.x0 - T.dist || x > q2.x1 + T.dist || z < q2.z0 - T.dist || z > q2.z1 + T.dist) continue;
      const ents = railEntries(q2, true);
      for (let ei = 0; ei < ents.length; ei++) {
        const es = ents[ei], back = es < 0, b = railAt(q2, Math.abs(es), _rb);
        const ox = b.x - x, oz = b.z - z, ahead = ox * dx + oz * dz, side = Math.abs(ox * dz - oz * dx);
        if (ahead < 0.3 || ahead > T.dist || side > bm) continue;
        const ux = back ? -b.tx : b.tx, uz = back ? -b.tz : b.tz, uh = hyp(ux, uz) || 1;
        if ((dx * ux + dz * uz) / uh < Math.cos(PLAY.capture.angleTap)) continue;
        bm = side; _tn.q = q2; _tn.es = es;
      }
    }
    return _tn.q ? _tn : null;
  }

  /** Leave the rail: 'perfect' and 'pop' (a tap or flick) look for the next rail, 'end' hops off to the snow. */
  function leaveRail(kind, flick = null, { redirect = false } = {}) {
    r.lockBlend = null;
    const g = r.grind, q = g.q;
    const sum = jib.railEnd(); // trick depth: the grind's stances, switch-ups and points
    const a = railAt(q, g.s, _ra);
    const tx = a.tx * g.dir, ty = a.ty * g.dir, tz = a.tz * g.dir;
    const th = hyp(tx, tz) || 1;
    let heading = Math.atan2(tx, tz);
    const railVy = ty * r.speed;
    let up = kind === 'perfect' ? GRIND.PERFECT_POP_UP : kind === 'pop' ? GRIND.EARLY_POP_UP : GRIND.END_HOP_UP;
    if (redirect) up = JIB.REDIRECT_UP; // a wall ride's flick down drops off it early
    if (kind === 'perfect') r.speed = clamp(r.speed * GRIND.PERFECT_POP_SPEED, RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    r.speed = clamp(r.speed * th, RIDE.SPEED_MIN, RIDE.SPEED_MAX); // horizontal part of the rail speed
    // feel pass S2: leaving a park rail cleanly (its end or a pop) gives back the speed at the lock; street rails keep braking
    if (GRIND.KEEP && !q.rail.street && q.rail.keep !== false && g.vIn) r.speed = clamp(Math.max(r.speed, Math.min(g.vIn, GRIND.SPEED_MAX)), RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    let next = q.gapTo && g.dir > 0 ? RAIL_Q_BY_ID[q.gapTo] : null; // (`let`: the Glacier's transferNext may set it)
    let target = null, aimVy = NaN, nextEs = 0;
    // S6 (RA7, Glacier only: PLAY.capture.transfer): a pop at the end of a rail with no gapTo aims at the rail ahead. Frozen Wood's aimed transfer (PARAMS.railTransfer, XFER) is the block below; each is gated on its own flag
    if (!next && kind !== 'end') { const t = transferNext(q, r.x, r.z, heading); if (t) { next = t.q; nextEs = t.es; } }
    if (next) {
      const b = railAt(next, nextEs < 0 ? Math.max(0, -nextEs - 2) : nextEs + Math.min(2, next.length / 2), _rb);
      const toNext = Math.atan2(b.x - r.x, b.z - r.z);
      const d = wrap(toNext - heading);
      if (kind !== 'end') {
        heading = wrap(heading + clamp(d, -GRIND.GAP_AIM_MAX, GRIND.GAP_AIM_MAX));
        target = next.id;
      } else {
        // with no input, hop off to the side away from the next rail so the rider lands on the snow
        const away = Math.abs(d) < 1e-3 ? 1 : -Math.sign(d);
        heading = wrap(heading + away * GRIND.END_HOP_AWAY);
      }
    }
    // REDIRECT: turned up to REDIRECT_TURN toward the fall line (heading 0 is straight downhill)
    if (redirect) heading = wrap(heading - clamp(wrap(heading), -JIB.REDIRECT_TURN, JIB.REDIRECT_TURN));
    if (XFER && !redirect && !target) { // PARAMS.railTransfer: aimed at the nearest other rail within reach
      let bq = null, bs = Infinity, bh = 0, bvy = NaN;
      const stv = XFER.aimed && r.input ? r.input.steer || 0 : 0, held = Math.abs(stv) >= (XFER.steerMin || 0);
      const cands = railsNear(r.x, r.z, _nearX);
      for (let qi = 0; qi < cands.length; qi++) {
        const c = cands[qi];
        if (c.id === q.id) continue;
        const n = nearestOnRail(c, r.x, r.z, _rn);
        const dy = n.y - r.y;
        if (n.d > (XFER.aimed ? XFER.aimReach : XFER.reach) || dy > (XFER.aimed ? XFER.aimAbove : XFER.above) || dy < -XFER.below) continue;
        const b = railAt(c, n.s, _rb), px = b.x - r.x, pz = b.z - r.z;
        if (n.d > 0.05 && px * Math.sin(heading) + pz * Math.cos(heading) < -XFER.behind) continue; // not one already passed
        // the way along it: the one with at least 0.5 m of rail ahead (the lock's own rule) and the smaller turn
        const bh0 = Math.atan2(b.tx, b.tz), d0 = c.length - n.s >= 0.5 ? wrap(bh0 - heading) : Infinity, d1 = n.s >= 0.5 ? wrap(bh0 + Math.PI - heading) : Infinity;
        const turn = Math.abs(d0) <= Math.abs(d1) ? d0 : d1;
        if (!(Math.abs(turn) <= XFER.turnMax)) continue;
        let aim = heading + turn, d = n.d, avy = NaN;
        if (XFER.aimed) { // the owner's rule: a rail is taken when the rider is on its line (a joint, a turn of autoTurn or less) or steers to it, flying at it; never against the steer
          const lat = px * Math.cos(heading) - pz * Math.sin(heading); // + is to the right, as a positive steer turns the travel
          let side = Math.abs(lat) > XFER.sideMin ? Math.sign(lat) : Math.abs(turn) > XFER.autoTurn ? Math.sign(turn) : 0;
          if (side === 0) { // a rail on the line: the side its body (its middle) lies on
            const bf = railAt(c, c.length / 2, _rb), lf = (bf.x - r.x) * Math.cos(heading) - (bf.z - r.z) * Math.sin(heading);
            if (Math.abs(lf) > 1e-6) side = Math.sign(lf);
          }
          // a rail that starts at the rider's end is on the side it turns to
          if (held && stv * side < 0) continue; // steered away from it: no hand-over
          const toward = held && stv * side > 0;
          if (!toward && (Math.abs(turn) > XFER.autoTurn || (n.d > XFER.reach && Math.abs(lat) > XFER.sideMin))) continue; // unaimed: only a rail that continues the line, close by
          { // flown at: a point of the rail the rider arrives at within `arrive` of the rail's direction (the lock takes a travel within 50 degrees of it), the first such 0.2 m step along it from the nearest point, with 0.6 m of rail still ahead
            const fw = Math.abs(d0) <= Math.abs(d1), sg = fw ? 1 : -1, smax = fw ? c.length - 0.6 : 0.6;
            let ba = null, bestA = Infinity;
            for (let k = 0; k <= 12; k++) {
              const sa = fw ? Math.min(n.s + k * 0.2, smax) : Math.max(n.s - k * 0.2, smax), pa = railAt(c, Math.max(0, Math.min(c.length, sa)), _ra);
              const ab = Math.atan2(pa.x - r.x, pa.z - r.z), rd = Math.atan2(pa.tx * sg, pa.tz * sg), an = Math.abs(wrap(ab - rd));
              if (an < bestA) { bestA = an; ba = { x: pa.x, y: pa.y, z: pa.z, ab }; }
              if (an <= XFER.arrive || sa === smax) break;
            }
            if (ba && toward && Math.abs(wrap(ba.ab - heading)) <= XFER.turnMax) aim = heading + wrap(ba.ab - heading);
            if (ba) { // the flight is thrown at it (the hop-on's own arithmetic), whatever the pop's height
              const Dd = Math.max(0.3, hyp(ba.x - r.x, ba.z - r.z)), T = Dd / Math.max(1, r.speed);
              avy = (ba.y - r.y + 0.5 * AIR.GRAVITY * T * T) / T;
            }
          }
        }
        const sc = hyp(d, dy) + XFER.turnW * Math.abs(turn);
        if (sc < bs) { bs = sc; bq = c; bh = wrap(aim); bvy = avy; }
      }
      if (bq) { heading = bh; target = bq.id; if (bvy === bvy) aimVy = clamp(bvy, XFER.vyMin, XFER.vyMax); }
    }
    r.heading = heading;
    r.excludeUntil = r.time + (kind === 'end' && PLAY?.choose?.transfer ? PLAY.choose.endExclude : GRIND.EXCLUDE_TIME); // (a hop off the end that may lock a neighbour must not lock the rail it left, either way)
    emit({ type: 'grind-end', rail: q.id, how: kind, time: g.t, style: sum ? sum.last : g.style, sum });
    addMeter(BOOST.PER_RAIL + (kind === 'perfect' ? BOOST.PER_PERFECT_POP : 0));
    if (kind !== 'end') emit({ type: 'pop', perfect: kind === 'perfect', zone: kind === 'perfect' ? q.id : null, rail: q.id });
    r.grind = null; r.railZone = false;
    r.mode = MODE.RIDE; // takeoff switches to AIR at once
    // trick depth + control review: a pop off a rail is a new take-off with its set from the rail: the slide's lean
    // counts as the carve when the flick goes the same way (the plan's quarter credit); a flick is thrown
    const fside = flick ? (flick.includes('left') ? -1 : flick.includes('right') ? 1 : 0) : 0;
    const lean = sum ? (columnOf(sum.last) || sum.lean) : 0;
    if (kind !== 'end') r.pendingSet = { carve: fside && lean === fside ? lean : 0, flat: false, loaded: false, perfect: kind === 'perfect', thrown: !!flick, dir: null };
    takeoff(aimVy === aimVy ? aimVy : Math.max(up * 0.6, up + railVy), kind === 'end' ? 'rail-end' : kind === 'perfect' ? 'perfect-pop' : 'pop',
      { from: q.id, air: { exclude: q.id, off: kind === 'end' && !PLAY?.choose?.transfer && !target, target },
        trick: flick && sum ? { out: true, stance: sum.last, onSide: sum.on ? sum.on.side : null } : {} });
    // PARAMS.hopOnLineOnly: a pop off a rail is a choice, as a pop off a lip is: the neighbour rail it carries the rider to may take it (rail to rail; the
    // connection pass found Peak's thin bars 9607 into 2277 passing through the lock window 0 of 38 times). A roll off the end chooses nothing
    if (HOP_ALT_TAP && kind !== 'end' && r.mode === MODE.AIR) r.air.popped = true;
    // play assist (PARAMS.play.sideHop, 540 INDY): the steer held at the hop adds a sideways speed, so a rail 2 to 3 m to the side is a hop away (rail to rail across a gap)
    if (PLAY?.sideHop && r.input && r.mode === MODE.AIR) {
      const st = clamp(r.input.steer || 0, -1, 1) * PLAY.sideHop.speed, ch = Math.cos(r.heading), sh = Math.sin(r.heading);
      r.vx += ch * st; r.vz -= sh * st; // right of the heading is (cos, -sin), as a positive steer turns the travel
    }
    if (kind !== 'end') tricks.touched(); // touching the rail frees the spin commitment
    r.gapFrom = kind !== 'end' ? q.id : null;
    // rails 2: the board leaves at the yaw it had on the rail and turns to a square landing; a swipe spins out in quarters (90 or 180 to the first square landing), never half-wrong
    if (RAILS2.ON && sum && sum.yaw !== null && sum.yaw !== undefined && r.mode === MODE.AIR) {
      const nHalf = Math.round(sum.yaw / Math.PI);
      r.switch = Math.abs(nHalf) % 2 === 1;
      tricks.state.switchAtTakeoff = r.switch;
      tricks.exitYaw(sum.yaw - nHalf * Math.PI, flick ? (flick.includes('left') ? -1 : flick.includes('right') ? 1 : 0) : 0);
      r.air.exit = true; r.railExit = { t: r.time, swiped: !!(flick && (flick.includes('left') || flick.includes('right'))) };
      r.landing = predict(); r.landingAt = r.time;
      return;
    }
    // popping off with a sideways or diagonal flick spins (or corks) off the rail: a spin OUT
    if (flick) { r.landing = predict(); r.landingAt = r.time; tricks.flick(flick, airLeft(), { thrown: true }); }
  }

  function stepRail(dt, input) {
    const g = r.grind, q = g.q;
    const target = clamp(input.steer || 0, -1, 1);
    r.steer += clamp(target - r.steer, -RIDE.STEER_FOLLOW * dt, RIDE.STEER_FOLLOW * dt);
    const a = railAt(q, g.s, _ra);
    const down = -a.ty * g.dir; // sin of the rail's downhill slope along the travel
    const acc = RAIL_LAW ? RAIL_LAW.g * (down - RAIL_LAW.mu * Math.sqrt(Math.max(0, 1 - down * down))) - RAIL_LAW.k * r.speed * r.speed
      : GRIND.SLOPE_ACCEL * down - (q.friction ?? GRIND.FRICTION);
    r.speed = clamp(r.speed + acc * dt, GRIND.SPEED_MIN, GRIND.SPEED_MAX);
    const bl = r.lockBlend;
    if (bl) { bl.t += dt; bl.k = 1 - smooth(bl.t / PRED.blend); const d = bl.dsp * bl.k; r.speed += d - bl.ap; bl.ap = d; } // D19: the speed eases to the rail's over the blend
    const left = g.dir > 0 ? q.length - g.s : g.s;
    g.zone = (q.spans ? spanLeft(q, g.s, g.dir) : left) / r.speed < GRIND.POP_ZONE_TIME; // D20: a rail with a buried stretch pops at the end of its free span
    r.railZone = g.zone;
    // trick depth stage 1: the stance pad (lean x press), switch-ups, the wall ride's redirect (src/sim/jib.js). The
    // stance never changes the rail's speed
    const act = jib.railStep(dt, input, { left: left / Math.max(1, r.speed) });
    if (jib.rail) g.style = BASE_STANCE[jib.rail.stance] || jib.rail.stance;
    r.lean = g.style === '5050' ? RIDE.LEAN_MAX * 0.3 * r.steer : 0;
    if (act && act.switched) r.switch = !r.switch;
    if (act && act.pop) { leaveRail(g.zone ? 'perfect' : 'pop', act.side); return; }
    if (act && act.redirect) { leaveRail('pop', null, { redirect: true }); return; }
    if (input.pop || input.flick) { leaveRail(g.zone ? 'perfect' : 'pop', input.flick || null); return; }
    const ds = r.speed * dt;
    if (ds >= left) { g.s = g.dir > 0 ? q.length : 0; if (railChain()) return; leaveRail('end'); return; }
    g.s += g.dir * ds;
    g.t += dt;
    const b = railAt(q, g.s, _rb);
    // a rail chain (E3) whose stretch ahead is under the ground ends the grind at the last point above it: the rider leaves it there
    if (q.spans && !inSpan(q, g.s)) { g.s -= g.dir * ds; r.y = Math.max(r.y, groundAt(r.x, r.z)); leaveRail('end'); return; }
    if (bl) { // D19: the offset the rider arrived with decays by a smooth-step: position, heading
      const k = bl.k, ny = b.y + bl.oy * k;
      r.vy = (ny - r.y) / dt;
      r.x = b.x + bl.ox * k; r.y = ny; r.z = b.z + bl.oz * k;
      r.heading = wrap(Math.atan2(b.tx * g.dir, b.tz * g.dir) + bl.dh * (1 - smooth(bl.t / bl.th))); // (the heading takes no more than a player's turn rate: its own time)
      if (bl.t >= bl.th) r.lockBlend = null;
      return;
    }
    r.vy = (b.y - r.y) / dt;
    r.x = b.x; r.y = b.y; r.z = b.z;
    r.heading = Math.atan2(b.tx * g.dir, b.tz * g.dir);
  }

  // ---- The tow ropes ----
  function startTow(t) {
    r.mode = MODE.GRIND;
    r.grind = { kind: 'tow', tow: t, s: 0, off: 0 };
    r.wall = null; r.vy = 0;
    r.stats.tows++;
    emit({ type: 'tow', tow: t.id, phase: 'on' });
  }

  function stepTow(dt, input) {
    const g = r.grind, t = g.tow;
    const target = clamp(input.steer || 0, -1, 1);
    r.steer += clamp(target - r.steer, -RIDE.STEER_FOLLOW * dt, RIDE.STEER_FOLLOW * dt);
    r.lean = RIDE.LEAN_MAX * 0.4 * r.steer;
    r.speed = Math.min(t.speed || GRIND.TOW_SPEED, r.speed + GRIND.TOW_ACCEL * dt);
    const offTarget = r.steer * GRIND.TOW_SWING;
    g.off += clamp(offTarget - g.off, -GRIND.TOW_SWING_RATE * dt, GRIND.TOW_SWING_RATE * dt);
    // the swing fades out over the last 10 m so the release point is exact
    const fade = clamp((t.length - g.s) / 10, 0, 1);
    if (input.pop) { releaseTow(true); return; }
    g.s += r.speed * dt;
    const p = towAt(t, g.s, _tw);
    const nx = p.x + p.dz * g.off * fade, nz = p.z - p.dx * g.off * fade;
    const ny = groundAt(nx, nz);
    r.vy = (ny - r.y) / dt;
    r.x = nx; r.z = nz; r.y = ny;
    r.heading = Math.atan2(p.dx, p.dz);
    if (g.s >= t.length) releaseTow(false);
  }

  function releaseTow(pop) {
    const t = r.grind.tow;
    r.grind = null;
    r.mode = MODE.RIDE;
    const rel = t.releaseSpeed || GRIND.TOW_RELEASE_SPEED;
    r.speed = Math.min(r.speed, rel);
    r.stats.laps++;
    emit({ type: 'tow', tow: t.id, phase: pop ? 'pop' : 'release' });
    emit({ type: 'lap', reason: 'tow' });
    if (pop) { takeoff(r.vy + RIDE.POP_UP, 'pop'); return; }
    r.speed = rel;
    const [ax, az] = t.aim || TOW_RELEASE_AIM; // a side-line tow names its own aim
    r.heading = Math.atan2(ax - r.x, az - r.z);
    r.vy = 0;
  }

  /** In RIDE: a rail's first point under HOP_ON_RANGE ahead, lined up within HOP_ON_ANGLE and HOP_ON_SIDE: hop on.
   *  Play assist (PARAMS.play.hop): the far end of a rail is an entry too (ridden the other way), the window widens (side, angle, range), a tap (`loose`)
   *  widens it again, per-rail `assist.hop` overrides apply, and the entry nearest the heading line wins (not the first in the list). */
  function autoHopOn(loose = false) {
    // on a kicker's run-up the kicker launches the rider (PARAMS.tapRailOnRun: a tap with a rail just ahead still hops onto it, a rail mounted over a
    // spine or kicker run: Maple's Street 02 (4) over the spine take-off 118)
    const onRun = kickerAt(r.x, r.z);
    if (onRun && !(loose && PARAMS?.tapRailOnRun)) return false;
    // (only a rail that starts before the lip: a rail past the lip is the kicker's kick-to-rail, met off the lip)
    const kRun = onRun ? KICKER_BY_ID[onRun] : null, kh = kRun ? (kRun.rot || 0) * Math.PI / 180 : 0;
    const lipCap = kRun ? (kRun.c[0] - r.x) * Math.sin(kh) + (kRun.c[1] - r.z) * Math.cos(kh) - 0.5 : Infinity;
    const dx = Math.sin(r.heading), dz = Math.cos(r.heading);
    // the rail starts ahead, in range and lined up; riding the lane between two of them (the stairs between the
    // handrail and a side ledge) takes neither, unless one is much nearer (step 12)
    // (stage 3.4: the candidates go into a reused list, and the lane test's minima are kept in the loop)
    const cands = _hopCands; cands.length = 0;
    let nL = 0, nR = 0, minL = Infinity, minR = Infinity;
    const ph = PLAY?.hop || null, cap = PLAY?.capture || null; // S2c: the capture rule (play.js): the path's miss decides, never the entry's offset alone
    const look = ph && PLAY.choose && !loose ? PLAY.choose.look : 0; // play assist (choose): entries up to `look` m beyond the reach are weighed too (see below)
    const snap = loose && RAIL_SNAP && !ph ? RAIL_SNAP : null; // PARAMS.railSnap: a tap's own, wider windows (the automatic hop-on keeps the engine's)
    const range0 = Math.max(ph ? ph.range : GRIND.HOP_ON_RANGE, (ph ? ph.time : snap ? snap.entryTime : GRIND.HOP_ON_TIME) * r.speed) * (ph && loose ? ph.looseK : 1);
    for (let qi = 0; qi < RAILS_Q.length; qi++) {
      const q = RAILS_Q[qi];
      if (q.id === r.air.exclude && r.time < r.excludeUntil) continue;
      // PARAMS.hopOnLineOnly: a neighbour rail is not hopped onto by itself, unless the rider rides straight into its end (PARAMS.straightIn, below)
      const alt = !!(HOP_ALT_TAP && !loose && HOP_ALT_TAP.has(q.id));
      if (alt && !STRAIGHT_IN) continue;
      const ov = PLAY?.features?.[q.id]?.hop || null;
      const sideMax = (ov?.side ?? ph?.side ?? (snap ? snap.entrySide : GRIND.HOP_ON_SIDE)) * (loose && ph ? ph.looseK : 1);
      const angMax = ov?.angle ?? (cap ? (loose ? cap.angleTap : cap.angle) : ph?.angle ?? (snap ? snap.entryAngle : GRIND.HOP_ON_ANGLE));
      const range = ov?.range ? Math.max(ov.range, range0) : range0;
      const ents = ph ? railEntries(q, ph.bothEnds) : STRAIGHT_IN ? straightEnds(q) : null; // (PARAMS.straightIn: either end, the far one only ridden straight into)
      for (let ei = 0, ne = ents ? ents.length : 1; ei < ne; ei++) {
        const es = ents ? ents[ei] : 0, back = ents ? ents[ei] < 0 : false, s0 = Math.abs(es);
        const a = railAt(q, s0, _ra);
        const tx = back ? -a.tx : a.tx, tz = back ? -a.tz : a.tz;
        const ox = a.x - r.x, oz = a.z - r.z;
        const ahead = ox * dx + oz * dz, signed = ox * dz - oz * dx, side = Math.abs(signed);
        // (rails starting up to 2 m beyond the range count for the lane test only)
        if (ahead < 0.3 || ahead > range + 2 + look || side > sideMax + 0.5 || ahead > lipCap) continue;
        const tgt = Math.min(GRIND.HOP_ON_TARGET_S, q.length / 3);
        if ((!ents || (!ph && !back)) && q.spans && !inSpan(q, tgt)) continue; // E3: the hop-on target must be above the ground
        const th = hyp(tx, tz) || 1;
        if (Math.abs(wrap(Math.atan2(tx / th, tz / th) - r.heading)) > angMax) continue;
        if ((alt || (back && !ph)) && (Math.abs(wrap(Math.atan2(tx / th, tz / th) - r.heading)) > STRAIGHT_IN.angle || side > STRAIGHT_IN.side || a.y - r.y > STRAIGHT_IN.up)) continue;
        // (the candidate records are pooled: a fresh object per rail per step was most of the step's garbage)
        const c = _hopPool[cands.length] || (_hopPool[cands.length] = {});
        c.q = q; c.signed = signed; c.side = side; c.ahead = ahead; c.s0 = ents ? es : 0; c.hop = ahead <= range && side <= sideMax;
        c.ang = Math.abs(wrap(Math.atan2(tx / th, tz / th) - r.heading)); c.dy = a.y - r.y; c.score = undefined; c.miss = side;
        if (cap) { // the straight path's closest approach to the rail's first railLen m from this entry: the hop needs it within the reach (auto, or tap with a tap), never beyond `never`
          const spd = Math.max(4, r.speed), PP = PRED || CAP_PP;
          pathMiss(r.x, r.z, dx, dz, Math.min(PP.maxLen, PP.horizon * spd), a.x, a.z, tx / th, tz / th, PP.railLen, _pm);
          c.miss = _pm.miss;
          const reach = (loose ? cap.tap : cap.auto) + (q.shape === 'pipe' || q.shape === 'wall' ? cap.pipe : 0);
          if (c.miss > Math.min(reach, loose ? cap.neverTap : cap.never)) c.hop = false;
        }
        cands.push(c);
        if (signed < 0) { nL++; minL = Math.min(minL, side); } else if (signed > 0) { nR++; minR = Math.min(minR, side); }
      }
    }
    // play assist: a rider lined up with a kicker's run (inside its width, heading within `kickerClaim` of its own, within 14 m of its foot) is aiming at the kicker:
    // no rail takes it before the lip (a rail past the lip, or one more than 0.8 m off the line, is for the flight)
    const toLip = ph && ph.kickerClaim && !loose ? kickerClaims(ph.kickerClaim) : -1; // (a tap is the player choosing the rail: no claim)
    if (toLip >= 0) for (let ci = 0; ci < cands.length; ci++) if (cands[ci].ahead > toLip - 0.5 || cands[ci].side > 0.8) cands[ci].hop = false;
    const between = !ph && !snap && nL && nR && Math.abs(minL - minR) < GRIND.HOP_ON_BETWEEN; // (a tap between two rails takes the nearer: the player asked)
    let pick = -1;
    for (let ci = 0; !between && ci < cands.length; ci++) {
      if (!ph && snap) { if (cands[ci].hop && (pick < 0 || cands[ci].side < cands[pick].side)) pick = ci; continue; }
      // play assist (choose): the best entry by score (lateral offset with the steering intent, heading error, reach, height), not the nearest to the line
      if (PLAY?.choose) {
        const c = cands[ci];
        c.score = entryScore(PLAY.choose, c, r.steer);
        if (PRED) { // D19: the path's closest approach to the rail's first railLen m from this entry decides, the D18 score is the tie-break; the entry chosen last step keeps a margin
          const spd = Math.max(4, r.speed), a = railAt(c.q, Math.abs(c.s0), _ra), sg = c.s0 < 0 ? -1 : 1, th = hyp(a.tx, a.tz) || 1;
          pathMiss(r.x, r.z, dx, dz, Math.min(PRED.maxLen, PRED.horizon * spd), a.x, a.z, sg * a.tx / th, sg * a.tz / th, PRED.railLen, _pm);
          c.score = predictScore(PRED, _pm.miss, _pm.s / spd, 0, c.score) - (c.q.id + ':' + c.s0 === r.predH ? PRED.hyst : 0);
        }
        if (c.hop && (pick < 0 || c.score < cands[pick].score)) pick = ci;
        continue;
      }
      if (!cands[ci].hop) continue;
      // the entry nearest the heading line wins; within 0.4 m of each other, the nearer one ahead
      if (pick < 0 || cands[ci].side < cands[pick].side - 0.4 || (cands[ci].side <= cands[pick].side + 0.4 && cands[ci].ahead < cands[pick].ahead)) pick = ci;
    }
    // S2c: the nearest to the trajectory wins: of the hop-able entries only those within `tie` m of the smallest miss compete (their scores decide: steering side, heading error, nearer ahead)
    if (cap && pick >= 0) {
      let mm = Infinity;
      for (let ci = 0; ci < cands.length; ci++) if (cands[ci].hop && cands[ci].miss < mm) mm = cands[ci].miss;
      if (cands[pick].miss > mm + cap.tie) {
        pick = -1;
        for (let ci = 0; ci < cands.length; ci++) if (cands[ci].hop && cands[ci].miss <= mm + cap.tie && (pick < 0 || cands[ci].score < cands[pick].score)) pick = ci;
      }
    }
    // ... and a better fit just beyond the reach is waited for (the nearer entry does not steal the hop; a tap says hop now, no waiting)
    if (pick >= 0 && look > 0) {
      for (let ci = 0; ci < cands.length; ci++) {
        const c = cands[ci];
        if (!c.hop && c.q !== cands[pick].q && c.score < cands[pick].score - PLAY.choose.waitMargin) { pick = -1; break; } // (not the other end of the same rail)
      }
    }
    if (PRED) { // D19: the best predicted entry in view (hop-able or not yet) is the incumbent of the next step
      let bi = -1;
      for (let ci = 0; ci < cands.length; ci++) if (bi < 0 || cands[ci].score < cands[bi].score) bi = ci;
      r.predH = bi >= 0 ? cands[bi].q.id + ':' + cands[bi].s0 : '';
    }
    // (PARAMS.play.rideIntoFirst, a tap: a low rail the board is already riding into beats an entry more than this many m ahead: Peak's thin bar go8384
    // rising up the ramp of ParkKickFeature08 (154), the Moustache bar go9445 10 m on)
    // (and while a tap is held for a kicker's lip, a low rail rising out of it 2 m ahead is waited for)
    if (pick >= 0 && loose && PLAY?.rideIntoFirst && cands[pick].ahead > PLAY.rideIntoFirst) {
      if (rideIntoHop(loose)) return true;
      if (r.popAt && rideIntoHop(loose, 2.0, true)) return false;
    }
    if (pick >= 0) {
      const q = cands[pick].q, es = cands[pick].s0, back = es < 0;
      let tgt = Math.min(GRIND.HOP_ON_TARGET_S, q.length / 3);
      // (PARAMS.play.hopAboveGround: a rail whose end is buried in the snow or a deck, as one that rises out of it, is aimed at where it stands clear;
      // aimed at its buried end the hop came down on the snow beside it: Peak's Battleship bar go9919 past ParkKickFeature08 (148))
      if (PLAY?.hopAboveGround) {
        const HG = PLAY.hopAboveGround;
        for (let k = 0; k < 40; k++) {
          const a = railAt(q, back ? Math.max(0, -es - tgt) : es + tgt, _rb);
          if (a.y - groundAt(a.x, a.z) >= HG.clear || tgt >= q.length * HG.maxFrac) break;
          tgt += HG.step;
        }
      }
      const b = railAt(q, back ? Math.max(0, -es - tgt) : es + tgt, _rb);
      const D = hyp(b.x - r.x, b.z - r.z);
      const T = D / Math.max(1, r.speed);
      let vy = (b.y - r.y + 0.5 * AIR.GRAVITY * T * T) / T;
      // S6: a rail that lies well below the rider (UR3 and UR4 fall 28 degrees from the crest: the hop is taken 0.6 s out, 3 to 5 m above the target) is reached on its own ballistic path: the engine's minimum upward
      // speed would carry the rider over it, never in the lock window. The ground's own upward speed (at least 0.3 m/s) is the floor there.
      const minUp = PLAY && b.y - r.y < -0.5 ? Math.max(r.vy, 0.3) : GRIND.HOP_ON_MIN_UP;
      vy = Math.max(vy, minUp, Math.sqrt(2 * AIR.GRAVITY * Math.max(0, b.y - r.y + 0.12)));
      r.heading = Math.atan2(b.x - r.x, b.z - r.z);
      // trick depth: a pre-wind pending spins the hop-on (a spin ON): enough air for a finished 180, and the set
      // (with the pre-wind's direction) starts the spin at the take-off
      if (r.prewind && r.time - r.prewind.t <= JIB.PREWIND + 1e-9) { vy = jib.hopOnVy(vy); r.pendingSet = readSet(); }
      r.hopCands = cands; r.hopPick = pick; // (read by the audit tests at the hop's own step: the pooled candidate list, no allocation)
      takeoff(vy, 'hop-on', { air: { exclude: null, off: false, target: q.id, miss: cands[pick].miss, ang: cands[pick].ang, loose, ...(snap ? { wide: snap.wide } : {}) } });
      r.stats.hops++;
      emit({ type: 'hop', rail: q.id });
      return true;
    }
    // PARAMS.railSnap: a tap with a rail beside the rider, or across the way, hops onto it where it is: the rail nearest the point `lead` s ahead, within `side`
    // m of it and `up` m above the board (never from under it), ridden the way the rider is going. The hop is solved to come down on its line and the
    // lock there is promised (rails 2's wide window, for this rail only). A kicker the rider is lined up with keeps the tap (it is that kicker's pop)
    if (snap && !onRun && !(POP_APPROACH && kickerAhead(POP_APPROACH.time))) {
      const spd = Math.max(4, r.speed), la = Math.max(snap.leadMin, spd * snap.lead), px = r.x + dx * la, pz = r.z + dz * la;
      let bq = null, bsc = Infinity, bS = 0, bDir = 0, bD = 0;
      for (let qi = 0; qi < RAILS_Q.length; qi++) {
        const q = RAILS_Q[qi];
        if (px < q.x0 - snap.side || px > q.x1 + snap.side || pz < q.z0 - snap.side || pz > q.z1 + snap.side) continue;
        if (q.id === r.air.exclude && r.time < r.excludeUntil) continue;
        const n = nearestOnRail(q, px, pz, _rn);
        if (n.d > snap.side) continue;
        const dh = n.y - r.y;
        if (dh < -snap.down || dh > snap.up) continue;
        const a = railAt(q, n.s, _ra), th = hyp(a.tx, a.tz) || 1, c = (dx * a.tx + dz * a.tz) / th;
        const dir = c >= Math.cos(snap.angle) ? 1 : c <= -Math.cos(snap.angle) ? -1 : 0;
        if (!dir || spanLeft(q, n.s, dir) < snap.minLeft) continue;
        if (dir < 0 && a.ty * -1 > 0.2) continue; // (never up a rail that climbs the other way)
        const sc = n.d + 0.5 * Math.abs(dh);
        if (sc < bsc) { bsc = sc; bq = q; bS = n.s; bDir = dir; bD = n.d; }
      }
      if (bq) {
        const b = railAt(bq, clamp(bS + bDir * 0.4, 0, bq.length), _rb), D = Math.max(0.5, hyp(b.x - r.x, b.z - r.z)), T = D / spd;
        const vy = Math.max((b.y - r.y + 0.5 * AIR.GRAVITY * T * T) / T, GRIND.HOP_ON_MIN_UP, Math.sqrt(2 * AIR.GRAVITY * Math.max(0, b.y - r.y + 0.12)));
        r.heading = Math.atan2(b.x - r.x, b.z - r.z);
        if (r.prewind && r.time - r.prewind.t <= JIB.PREWIND + 1e-9) r.pendingSet = readSet();
        takeoff(vy, 'hop-on', { air: { exclude: null, off: false, target: bq.id, miss: bD, ang: 0, loose: true, wide: snap.wide } });
        r.stats.hops++;
        emit({ type: 'hop', rail: bq.id, snap: true });
        return true;
      }
    }
    // riding into a low rail part way along (never under it): hop up onto it where it is
    return rideIntoHop(loose);
  }

  /** Riding into a low rail part way along (never under it): hop up onto it where it is (autoHopOn). */
  function rideIntoHop(loose, probe = 0.5, dry = false) {
    const dx = Math.sin(r.heading), dz = Math.cos(r.heading);
    // (PARAMS.play.rideIntoSide: a tap takes a rail this far across, the engine's RIDE_INTO_SIDE with no tap)
    const sideMax = loose && PLAY?.rideIntoSide ? PLAY.rideIntoSide : GRIND.RIDE_INTO_SIDE, dhMin = dry ? -0.3 : 0.1;
    const into = railsNear(r.x, r.z, _nearHop);
    for (let qi = 0; qi < into.length; qi++) {
      const q = into[qi];
      if (q.id === r.air.exclude && r.time < r.excludeUntil) continue;
      if (HOP_ALT_TAP && !loose && HOP_ALT_TAP.has(q.id)) continue; // PARAMS.hopOnLineOnly: nor ridden into
      const n = nearestOnRail(q, r.x + dx * probe, r.z + dz * probe, _rn);
      const dh = n.y - r.y;
      if (n.d > sideMax || dh < dhMin || dh > RIDE.BOX_HOP_MAX) continue;
      const a = railAt(q, n.s, _ra), th = hyp(a.tx, a.tz) || 1;
      const c = (dx * a.tx + dz * a.tz) / th;
      // (PARAMS.rideIntoEither, a tap: a rail that rises out of the snow the way the rider goes, stored the other way round, is ridden up it too: Peak's
      // thin bar on the ramp of ParkKickFeature08 (154))
      const back = loose && RIDE_INTO_EITHER && c <= -Math.cos(AIR.RAIL_LOCK_ANGLE);
      if (c < Math.cos(AIR.RAIL_LOCK_ANGLE) && !back) continue; // only along its direction of travel
      if ((back ? n.s : q.length - n.s) < 2) continue;
      if (dry) return true;
      r.heading = back ? Math.atan2(-a.tx, -a.tz) : Math.atan2(a.tx, a.tz);
      takeoff(Math.sqrt(2 * AIR.GRAVITY * (dh + 0.2)), 'hop-on', { air: { exclude: null, off: false, target: q.id } });
      r.stats.hops++;
      emit({ type: 'hop', rail: q.id, into: true });
      return true;
    }
    return false;
  }

  /** Quarter pipes: high on the face and heading up it, the rider launches straight up and comes back down. */
  function quarterLaunch(ox, oz) {
    const sh = shapeInfo(r.x, r.z);
    if (sh.kind !== 'quarter') return false;
    const q = QUARTER_BY_ID[sh.id], side = q.side || 1;
    if (isContour(q)) return false; // contour walls are ridden (stepWall)
    const across = Math.sin(r.heading) * side; // > 0 heading up the face
    if (across < 0.2) return false;
    const run = hyp(r.x - ox, r.z - oz) || 1e-6;
    const steep = Math.abs(sh.h - shapeInfo(ox, oz).h) / run;
    if (sh.h < AIR.QP_TRIGGER * q.H && steep < AIR.QP_STEEP) return false;
    const along = Math.cos(r.heading) * r.speed;
    const up = Math.max(q.minUp ?? AIR.QP_MIN_UP, across * r.speed * 0.75); // C32: the Trough's walls launch higher
    r.speed = Math.max(RIDE.SPEED_MIN, hyp(along, AIR.QP_RETURN)); // never under the floor, even riding up into it
    r.heading = Math.atan2(-side * AIR.QP_RETURN, along);
    takeoff(up, 'quarter', { from: q.id });
    return true;
  }

  // ---- Contour walls (FABLE-REVIEW 2a): quarters and banks ridden in cross-section with energy ----
  // r.wallRide = { g (WALL_GEOM), d (m from the foot, across), v (m along, in the wall's frame), ws (speed along the
  // profile, up +), va (speed along the wall's axis, which falls at the lane's slope a), a, top, pop, perfect,
  // flick, pumped, steerWas }. The mode stays RIDE. The axis T = (V cos a, -sin a); the cross-section's up
  // Up' = (V sin a, cos a); the profile at angle th is P = N cos th + Up' sin th.

  /** The lane's slope along the wall's +V at the foot beside (x, z) (radians, downhill positive). */
  function wallSlope(g, x, z, d) {
    const fx = x - g.N[0] * d, fz = z - g.N[1] * d;
    // (another shape's end can stand at the foot: a lane is never steeper than 35 degrees there)
    return clamp(Math.atan2(groundAt(fx - g.V[0] * 0.5, fz - g.V[1] * 0.5) - groundAt(fx + g.V[0] * 0.5, fz + g.V[1] * 0.5), 1), -0.6, 0.6);
  }

  /** The motion's horizontal direction on the wall. */
  function wallHeading(w, th) {
    const g = w.g, h = w.va * Math.cos(w.a), c = w.ws * Math.cos(th);
    const hx = g.V[0] * h + g.N[0] * c, hz = g.V[1] * h + g.N[1] * c;
    if (hx * hx + hz * hz > 1e-8) r.heading = Math.atan2(hx, hz);
  }

  /** Leave the wall for the floor (or the snow past a tapered end, or an edge). */
  function wallExit(kind) {
    const w = r.wallRide, g = w.g;
    wallHeading(w, wallTheta(g, w.d, w.v));
    r.speed = clamp(hyp(w.va, w.ws), RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    r.wallRide = null; r.wallZone = false; r.wallTheta = 0;
    r.vy = groundVy(r);
    if (kind === 'floor' || kind === 'end') r.pipeLast = g.q.id;
  }

  /** Pipe plan P1: on the snow, heading into a locking wall at LOCK_MIN or more, its foot within PRE_BUFFER s of travel. */
  function wallAheadLocks() {
    if (shapeInfo(r.x, r.z).kind === 'quarter') return false;
    const hx = Math.sin(r.heading), hz = Math.cos(r.heading);
    for (let fi = 1; fi <= 4; fi++) {
      const f = fi / 4, look = r.speed * PIPE.PRE_BUFFER * f, sh = shapeInfo(r.x + hx * look, r.z + hz * look);
      if (sh.kind !== 'quarter' || !sh.id) continue;
      const g = WALL_GEOM[sh.id];
      return !!(g && wallLocks(g) && hx * g.N[0] + hz * g.N[1] >= Math.sin(PIPE.LOCK_MIN));
    }
    return false;
  }

  /** Pipe plan P1: does this wall lock on (a quarter, not a bank, H of LOCK_MIN_H or more, no `lock: false`)? */
  function wallLocks(g) { return PIPE.LOCK && !g.q.bank && g.H >= PIPE.LOCK_MIN_H && g.q.lock !== false; }

  /** Pipe plan P1, the pop law: the speed up the profile a pop at the lip gives, from the arrival speed `ws`. */
  function wallPopUp(g, ws, perfect, k = 0) {
    const f = Math.sqrt(Math.min(1, g.H / PIPE.POP_H)); // lower walls: lower minimums
    const lo = (perfect ? PIPE.PERFECT_MIN : PIPE.POP_MIN) * f + PIPE.CHARGE_ADD * k;
    return clamp(ws + (perfect ? PIPE.PERFECT_ADD : PIPE.POP_ADD) + PIPE.CHARGE_ADD * k, lo, Math.max(PIPE.POP_CAP, ws));
  }

  /** Pipe plan P1, the lock-on: turn speed along the wall into speed up it (energy kept, never under VA_KEEP
   *  along), then pump up to AUTO_PUMP, so the rider reaches the lip at LIP_ARRIVE. A rider fast enough is not touched. */
  function wallLock(dt, w, g, ca) {
    const hLeft = wallHeight(g, g.xr, w.v) - wallHeight(g, w.d, w.v);
    const need = Math.sqrt(PIPE.LIP_ARRIVE * PIPE.LIP_ARRIVE + 2 * AIR.GRAVITY * ca * Math.max(0, hLeft)) + PIPE.FRICTION * wallArc(g, w.d, w.v) / Math.max(4, w.ws);
    if (w.ws >= need) return;
    const S2 = w.va * w.va + w.ws * w.ws, S = Math.sqrt(S2);
    const target = Math.min(need, Math.sqrt(Math.max(0, S2 - PIPE.VA_KEEP * PIPE.VA_KEEP)));
    if (target > w.ws && S > 1e-6) {
      const ang = Math.atan2(w.ws, Math.abs(w.va)), want = Math.asin(Math.min(1, target / S));
      const na = Math.min(want, ang + PIPE.LOCK_RATE * dt);
      if (na > ang) { w.ws = S * Math.sin(na); w.va = (w.va < 0 ? -1 : 1) * S * Math.cos(na); }
    }
    if (w.ws < need && w.pumpLeft > 0) {
      const add = Math.min(need - w.ws, PIPE.AUTO_PUMP_ACC * dt, w.pumpLeft);
      w.ws += add; w.pumpLeft -= add;
    }
  }

  /** Riding a contour wall: energy up the profile, the lane's speed rule along it, the lip, the pop zone. */
  function stepWall(dt, input) {
    const w = r.wallRide, g = w.g, q = g.q, wsIn = w.ws;
    if (w.plant) { stepPlant(dt, input); return; } // pipe plan P4: on the lip, planted or stalled
    // carve: steering turns the speed between along the wall and up it
    const phi = PIPE.CARVE * r.steer * dt * g.sR;
    if (phi) {
      const c = Math.cos(phi), sn = Math.sin(phi), va = w.va, nva = va * c - w.ws * sn;
      // (never carved round past straight up or down the wall: the rider keeps going the way it goes along it)
      if (nva * va > 0 && Math.abs(nva) > 1) { w.va = nva; w.ws = va * sn + w.ws * c; }
    }
    // one pump a wall: a steer stroke on the lower half of the transition
    const stroke = Math.abs(r.steer) > PUMP.STEER;
    if (stroke && !w.steerWas && !w.pumped && w.d < g.xr / 2) {
      w.pumped = true; w.ws += (w.ws < 0 ? -1 : 1) * PIPE.PUMP_UP;
      r.stats.pumps++;
      emit({ type: 'pump', side: Math.sign(r.steer), speed: hyp(w.va, w.ws), gain: true, wall: q.id });
    }
    w.steerWas = stroke;
    w.a = wallSlope(g, r.x, r.z, w.d);
    const th = wallTheta(g, w.d, w.v), ca = Math.cos(w.a);
    // pipe plan P1: the lock-on. Steering away from the wall past LOCK_RELEASE for LOCK_RELEASE_T s lets go (a carve)
    if (w.lock) {
      const away = r.steer * g.sR * (w.va < 0 ? -1 : 1) < -PIPE.LOCK_RELEASE;
      w.awayT = away ? (w.awayT || 0) + dt : 0;
      if (w.awayT > 0) w.exit = false; // steering back under the threshold clears the exit
      if (w.awayT >= PIPE.LOCK_RELEASE_T) w.lock = false;
      else if (w.ws > 0) wallLock(dt, w, g, ca);
    }
    // the perfect band: the last PERFECT_ARC m of the profile or the last PERFECT_TIME s, whichever starts earlier
    const arc = wallArc(g, w.d, w.v);
    r.wallZone = w.ws > 0 && (arc <= PIPE.PERFECT_ARC || arc / Math.max(0.5, w.ws) < PIPE.PERFECT_TIME);
    // pipe plan P2: what pops on a wall: a tap, a flick up, the slow swipe up kept down (control.js), a flick up-left
    // or up-right (popDir: that spin thrown at the lip), and the duck's release (a charged pop; the lift is the pop)
    const charge = chargeNow();
    // (animation plan A1: the charge now starts with the duck; a release pops only after SET.RELEASE_DUCK s of it,
    // so a slide down that the recogniser made a press-kick is still no pop)
    const popIn = input.pop || input.tap || (input.release === 'down' && r.duckT >= SET.RELEASE_DUCK);
    const popDir = input.popDir || null; // (kept whole: an up-left off a wall's lip is a cork when the air allows)
    // a pop just after a lip slash (LATE_POP: the tap's lift came after the lip) still pops off that lip
    if (popIn && w.slash && r.time - w.slash.t <= PIPE.LATE_POP) {
      w.d = g.xr; w.ws = w.slash.ws; w.pop = 1; w.slash = null; w.popDir = popDir; w.charge = charge;
      wallLaunch(); return;
    }
    // pipe plan P4: a push-off read just after a lip slash (within LATE_POP) still pushes off that lip
    if (input.push && w.slash && r.time - w.slash.t <= PIPE.LATE_POP) { w.slash = null; r.wallZone = true; wallLeave('push', input.push); return; }
    // (and just after the top of a carve, within LATE_POP: the flick's read came after the top)
    if (input.push && w.ws <= 0 && w.topAt != null && r.time - w.topAt <= PIPE.LATE_POP) { wallLeave('push', input.push); return; }
    // a pop on the way up is kept for the lip; a later one replaces it (a tap in the band upgrades it to PERFECT)
    if (popIn && w.ws > 0) {
      // (pipe plan P3: the pop taken, for the display: the ring flashes and the rider compresses)
      if (!w.pop || (r.wallZone && !w.perfect)) emit({ type: 'pop-held', wall: q.id, zone: !!r.wallZone });
      w.pop = 1;
      w.perfect = w.perfect || r.wallZone;
      if (popDir) w.popDir = popDir;
      w.charge = Math.max(w.charge || 0, charge);
    }
    // pipe plan P4: the push-off (a flick away from the wall, or down: a cutback), kept PUSH_KEEP s until the rider
    // is PUSH_AT of the way up, in the perfect band, or at the top of a carve
    if (input.push && w.ws > 0) w.push = { dir: input.push, t: r.time };
    if (w.push && r.time - w.push.t > PIPE.PUSH_KEEP) w.push = null;
    // (the band by distance only: on a fast wall the band by time starts low, and a push from there lands too deep)
    if (w.push && w.ws > 0 && (arc <= PIPE.PERFECT_ARC || wallHeight(g, w.d, w.v) >= PIPE.PUSH_AT * wallHeight(g, g.xr, w.v) - 1e-9)) { wallLeave('push', w.push.dir); return; }
    // up the profile: gravity across the axis and friction (the same gravity as the air: what the wall takes the
    // air gives back)
    const ws0 = w.ws, fr = PIPE.FRICTION * dt;
    w.ws -= AIR.GRAVITY * ca * Math.sin(th) * dt;
    w.ws = Math.abs(w.ws) <= fr ? 0 : w.ws - Math.sign(w.ws) * fr;
    // a berm's end taper takes the speed up its face the way its lip does, so the rider leaves along its axis
    if (q.berm && w.ws > 0 && w.v > q.pz1) w.ws *= Math.exp(-dt / PIPE.BERM_TAU);
    // a berm sets the rider back down its face turned down the gully, not mirrored off it: on the way down, the
    // speed across is held to BERM_EXIT of the motion's angle from the axis (the rest turns into speed along it),
    // so a steep entry no longer throws the rider back across the gully at the same steep angle
    if (q.berm && w.ws < 0) {
      // (and always down the gully: a rider who rode up it square, or turning uphill, comes back down its fall line)
      if (w.va * g.V[1] < 0) w.va = -w.va;
      const S = hyp(w.va, w.ws), cap = S * Math.sin(PIPE.BERM_EXIT);
      if (-w.ws > cap) { w.ws = -cap; w.va = (w.va < 0 ? -1 : 1) * S * Math.cos(PIPE.BERM_EXIT); }
    }
    // along the axis: the lane's speed rule (no floor pull), capped at VA_MAX
    const dir = w.va < 0 ? -1 : 1;
    const acc = RIDE.SLOPE_ACCEL * Math.sin(w.a) * dir - RIDE.FRICTION / 2 - RIDE.DRAG * w.va * w.va;
    let sp = Math.abs(w.va) + acc * dt;
    // on a half pipe's wall, over VA_MAX (a re-entry turns the drop along the pipe into speed along it) it eases
    // back at VA_RELAX: this sets the pipe's floor speed and the size of its airs
    if (q.pipe && sp > PIPE.VA_MAX) sp = Math.max(PIPE.VA_MAX, Math.min(sp, Math.abs(w.va) - (Math.abs(w.va) - PIPE.VA_MAX) * PIPE.VA_RELAX * dt));
    w.va = dir * sp;
    // the top of a carve that turns below the lip
    // (pipe plan P1: also when the steer turns it down; a lock released by a hard steer away does)
    if (Math.max(ws0, wsIn) > 0 && w.ws <= 0) {
      w.top = wallHeight(g, w.d, w.v);
      // pipe plan P4: a kept push-off fires here; a kept pop on a wall not topped is a WALL HOP from HOP_AT up
      w.topAt = r.time;
      if (w.push) { wallLeave('push', w.push.dir); return; }
      if (w.pop && w.top >= PIPE.HOP_AT * wallHeight(g, g.xr, w.v) - 1e-9) { wallLeave('hop', w.popDir); return; }
      // (pipe plan P3: `short`, a locked wall that still turned under its lip: the display says MORE SPEED)
      emit({ type: 'wall', id: q.id, kind: 'carve', top: w.top, height: g.H * taperAt(g, w.v), ...(w.lock ? { short: true } : {}) });
    }
    w.d += w.ws * Math.cos(th) * dt;
    w.v += w.va * ca * dt;
    // the lip
    if (w.d >= g.xr && w.ws > 0) {
      w.d = g.xr;
      // pipe plan P4: the duck kept through a slow lip: a HANDPLANT (a steep lip) or a LIP STALL (a press up kept: the
      // nose); a pop wins
      const plantOn = !w.pop && !popIn && w.ws < PIPE.PLANT_WS && (input.pressDir === 'down' || (input.pressDir === 'up' && thL(g, w.v) < PIPE.PLANT_ANGLE));
      if (plantOn) { startPlant(input.pressDir); return; }
      if (q.berm && !w.pop) {
        // a berm (the Luge): its lip never throws the rider. The speed up the face is taken smoothly while the rider
        // runs the crest, then gravity brings it back down the face: carried, and dropped back in
        if (!w.crest) { w.crest = true; w.top = wallHeight(g, w.d, w.v); emit({ type: 'wall', id: q.id, kind: 'lip', top: w.top, height: g.H * taperAt(g, w.v), berm: true }); }
        w.ws *= Math.exp(-dt / PIPE.BERM_TAU);
        if (w.ws < 0.3) w.ws = -0.05;
      } else if (!w.pop && w.ws < PIPE.AIR_MIN) {
        w.top = wallHeight(g, w.d, w.v);
        emit({ type: 'wall', id: q.id, kind: 'lip', top: w.top, height: g.H * taperAt(g, w.v) });
        w.slash = { t: r.time, ws: w.ws };
        w.ws = -0.9 * w.ws; w.pop = 0; w.perfect = false; w.popDir = null; w.charge = 0;
      } else { wallLaunch(); return; }
    }
    // back on the floor, or off a tapered end
    if (w.d <= 0 && w.ws < 0) { w.d = 0; wallPlace(dt); if (r.wallRide) wallExit('floor'); return; }
    // (a berm's end lets the rider go along its axis, which points back down the gully: never up and over its end)
    if (taperAt(g, w.v) < PIPE.TAPER_EXIT) { if (q.berm && w.ws > 0) w.ws = 0; wallPlace(dt); if (r.wallRide) wallExit('end'); return; }
    wallPlace(dt);
    if (!r.wallRide) return;
    // another shape stands higher here (where two walls meet): ride on over it as snow
    const sh = shapeInfo(r.x, r.z);
    if (sh.id !== q.id && sh.h > 0.05) { wallExit('end'); return; }
    // a rail on the wall's face or above it (a wall ride on a quarter: YDWR1): hop onto it from the wall
    if (w.ws > 0) {
      r.wallRide = null;
      if (autoHopOn()) { r.wallZone = false; r.wallTheta = 0; return; }
      r.wallRide = w;
    }
  }

  /** Never under the floor speed (RIDE.SPEED_MIN), as on the snow: the speed along the wall makes it up. */
  function wallMinSpeed(w) {
    const need = Math.sqrt(Math.max(0, RIDE.SPEED_MIN * RIDE.SPEED_MIN - w.ws * w.ws)) + 1e-6;
    if (Math.abs(w.va) < need) w.va = (w.va < 0 ? -1 : 1) * need;
  }

  /** Put the rider where the wall state says: position, height, heading, speed and vertical speed. */
  function wallPlace(dt) {
    const w = r.wallRide, g = w.g;
    wallMinSpeed(w);
    const p = wallPoint(g, w.d, w.v);
    const ce = clampEdges(p[0], p[1]), nx = ce[0], nz = ce[1], hit = ce[2];
    const y = groundAt(nx, nz);
    r.vy = (y - r.y) / dt;
    r.x = nx; r.z = nz; r.y = y;
    const th = wallTheta(g, w.d, w.v);
    wallHeading(w, th);
    r.speed = hyp(w.va, w.ws);
    r.wallTheta = th * g.side;
    r.lean = RIDE.LEAN_MAX * r.steer;
    if (hit) wallExit('edge');
  }

  /** Off the lip: up the profile at ws + pop, along the axis at va. A quarter brings the rider down REENTRY m inside
   *  its lip (the speed across is set so); a bank turns its speed across back toward the floor. A flick starts its
   *  trick at the take-off. */
  function wallLaunch() {
    const w = r.wallRide, g = w.g, q = g.q;
    const thL = wallTheta(g, g.xr, w.v), ca = Math.cos(w.a), sa = Math.sin(w.a);
    // pipe plan P1: the pop law sets the speed up the profile at the lip
    const total = w.pop ? wallPopUp(g, w.ws, !!w.perfect, w.charge || 0) : w.ws;
    if (w.exit && w.pop && total >= PIPE.EXIT_MIN_UP) { wallExitLaunch(total); return; }
    const U = total * Math.sin(thL); // up in the cross-section
    let inward;
    if (q.bank) inward = total * Math.cos(thL);
    else {
      const drop = Math.max(0.3, wallHeight(g, g.xr, w.v) - wallHeight(g, g.xr - PIPE.REENTRY, w.v));
      const ge = AIR.GRAVITY * ca, T = (U + Math.sqrt(U * U + 2 * ge * drop)) / ge;
      inward = PIPE.REENTRY / T;
    }
    const h = w.va * ca + U * sa; // horizontal along V
    const hx = g.V[0] * h - g.N[0] * inward, hz = g.V[1] * h - g.N[1] * inward;
    const vy = U * ca - w.va * sa;
    const p = wallPoint(g, g.xr - 0.02, w.v);
    r.x = p[0]; r.z = p[1]; r.y = groundTopAt(p[0], p[1]);
    r.heading = Math.atan2(hx, hz);
    r.speed = clamp(hyp(hx, hz), RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    const popped = !!w.pop, perfect = !!w.perfect, trick = wallSet(w, popped, perfect);
    r.wallRide = null; r.wallZone = false; r.wallTheta = 0;
    // a tap just after an unpopped lip still pops it (LATE_POP)
    r.lateWall = popped ? null : { t: r.time, ws: w.ws, sin: Math.sin(thL), ca, N: g.N, inward, g, id: q.id, drop: q.bank ? 0 : Math.max(0.3, wallHeight(g, g.xr, w.v) - wallHeight(g, g.xr - PIPE.REENTRY, w.v)) };
    if (popped) { emit({ type: 'pop', perfect, zone: perfect ? q.id : null, wall: q.id }); if (perfect) addMeter(BOOST.PER_PERFECT_POP); }
    // (pipe plan P3: `over`, the height the air rises over the lip, for the HUD: U^2 / 2 g cos(a) across the pipe)
    takeoff(vy, 'quarter', { from: q.id, pop: popped, perfect, trick, over: U * U / (2 * AIR.GRAVITY * ca) });
    if (trick.thrown) tricks.flick(trick.thrown, airLeft(), { thrown: true }); // a bank: no set, the spin still starts
  }

  /** Pipe plan P2: the standard take-off rules off a wall's lip. A locking wall reads the set (the carve up it, the
   *  duck's charge, the pop, the swiped direction) through takeoff(); a bank keeps the default tier and only throws
   *  the swiped spin. Returns takeoff()'s `trick` options: the ALLEY-OOP sign, and a bank's spin (thrown). */
  function wallSet(w, popped, perfect) {
    const g = w.g, dir = w.va < 0 ? -1 : 1;
    // the spin whose first quarter turn takes the nose from the lip's outward normal toward the way back up the pipe
    // (against the travel along its axis): heading + sign x 90 degrees points along -dir V
    const alley = g.q.pipe ? Math.sign((g.N[1] * -dir * g.V[0]) + (-g.N[0] * -dir * g.V[1])) || 0 : 0;
    if (!wallLocks(g)) return { alley, thrown: w.popDir || null };
    r.popDir = w.popDir || null; r.popCharge = w.charge || 0;
    r.pendingSet = readSet({ pop: popped, perfect, wall: true });
    return { alley };
  }

  /** Pipe plan P4: leave the wall from where the rider is (not the lip): a push-off (`push`, its flick's direction)
   *  or a wall hop (`hop`, a kept pop's direction or none). Solved to come down on the same wall PUSH_AIR (HOP_AIR)
   *  s later, PUSH_DROP of the height lower (kept between PUSH_LAND_LO and PUSH_LAND_HI of it); va kept. */
  function wallLeave(kind, dir) {
    const w = r.wallRide, g = w.g, q = g.q;
    const ca = Math.cos(w.a), sa = Math.sin(w.a), ge = AIR.GRAVITY * ca;
    const H = wallHeight(g, g.xr, w.v), h = wallHeight(g, w.d, w.v), atLip = r.wallZone || w.d >= g.xr - 1e-6;
    const hl = clamp(h - PIPE.PUSH_DROP * H, PIPE.PUSH_LAND_LO * H, Math.min(h, PIPE.PUSH_LAND_HI * H));
    const T = kind === 'hop' ? PIPE.HOP_AIR : PIPE.PUSH_AIR;
    const U = (hl - h + 0.5 * ge * T * T) / T; // up in the cross-section
    const inward = Math.max(0.3, w.d - wallDAt(g, hl, w.v)) / T;
    const hh = w.va * ca + U * sa;
    const hx = g.V[0] * hh - g.N[0] * inward, hz = g.V[1] * hh - g.N[1] * inward;
    const vy = U * ca - w.va * sa;
    const p = wallPoint(g, w.d - 0.02, w.v);
    r.x = p[0]; r.z = p[1]; r.y = groundTopAt(p[0], p[1]) + 0.02;
    r.heading = Math.atan2(hx, hz);
    r.speed = clamp(hyp(hx, hz), RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    const trick = wallSet(w, false, false);
    r.pendingSet = undefined; r.popDir = null; r.popCharge = undefined; // (no pop: the default tier)
    r.wallRide = null; r.wallZone = false; r.wallTheta = 0; r.lateWall = null;
    const side = dir && dir.includes('left') ? 'left' : dir && dir.includes('right') ? 'right' : null;
    const name = kind === 'hop' ? 'WALL HOP' : side ? 'PUSH-OFF' : atLip ? 'LIP SLASH' : 'SLASH';
    const points = kind === 'hop' ? PIPE.WALL_HOP : side ? PIPE.PUSH_OFF : atLip ? PIPE.CUT_LIP : PIPE.CUT_LOW;
    emit({ type: 'wall-trick', id: q.id, name, points, kind, share: h / Math.max(1e-6, H) });
    takeoff(vy, kind === 'hop' ? 'wall-hop' : 'push', { from: q.id, trick: { alley: trick.alley } });
    // a push-off turns toward the flick's side, sized to the air by the director (a 180 under 0.9 s, a 360 over)
    if (kind === 'push' && side) tricks.flick(side, airLeft(), { thrown: true });
    else if (kind === 'hop' && dir) tricks.flick(dir, airLeft(), { thrown: true });
  }

  /** The profile's angle at the lip (radians from level). */
  const thL = (g, v) => wallTheta(g, g.xr, v);

  /** Pipe plan P4: the duck (or a press up) kept through a slow lip: planted there, along-speed stopped. */
  function startPlant(press) {
    const w = r.wallRide, g = w.g;
    const steep = thL(g, w.v) >= PIPE.PLANT_ANGLE;
    w.plant = { name: steep ? 'HANDPLANT' : 'LIP STALL', press, t: 0, ws0: w.ws, va0: w.va };
    w.ws = 0; w.pop = 0; w.push = null; r.wallZone = false;
    // (the animator reads r.jib.lip: C9 board_handplant, C8 board_lip_stall on the end on the coping)
    jib.lip = { kind: steep ? 'plant' : 'stall', end: press === 'up' ? 'nose' : 'tail', side: g.side };
    emit({ type: 'wall-plant', id: g.q.id, name: w.plant.name, phase: 'start' });
    plantPlace();
  }
  function plantPlace() {
    const w = r.wallRide, g = w.g;
    const p = wallPoint(g, g.xr - 0.02, w.v);
    r.vy = 0; r.x = p[0]; r.z = p[1]; r.y = groundTopAt(p[0], p[1]);
    r.speed = RIDE.SPEED_MIN; r.wallTheta = wallTheta(g, g.xr, w.v) * g.side;
  }
  /** Held while the thumb keeps its press, up to PLANT_T s; then back down the wall at PLANT_OUT m/s or more. */
  function stepPlant(dt, input) {
    const w = r.wallRide, pl = w.plant;
    pl.t += dt;
    if (input.pressDir === pl.press && pl.t < PIPE.PLANT_T - 1e-6) { plantPlace(); return; }
    w.plant = null; w.plantDone = true; jib.lip = null;
    w.ws = -Math.max(pl.ws0, PIPE.PLANT_OUT); w.va = pl.va0;
    const hand = pl.name === 'HANDPLANT';
    const points = Math.round(hand ? PIPE.HANDPLANT + PIPE.HANDPLANT_PER_S * pl.t : PIPE.LIP_STALL + PIPE.LIP_STALL_PER_S * pl.t);
    emit({ type: 'wall-plant', id: w.g.q.id, name: pl.name, phase: 'end', time: pl.t });
    emit({ type: 'wall-trick', id: w.g.q.id, name: pl.name, points, kind: 'plant', time: pl.t });
    wallPlace(dt);
  }

  /** Pipe plan P5: an exit landed outside the pipe's lip is the gap OVER THE WALL. */
  function overTheWall() {
    if (!r.exitFrom) return;
    const eg = WALL_GEOM[r.exitFrom], [ed] = wallLocal(eg, r.x, r.z);
    if (ed > eg.xr + 0.5) { r.stats.gaps++; emit({ type: 'gap', id: 'OVER_THE_WALL', label: 'OVER THE WALL', points: PIPE.OVER_THE_WALL }); }
    r.exitFrom = null;
  }

  /** Pipe plan P5: out over the lip. The pop's speed up the profile, tilted EXIT_TILT outward from straight up,
   *  along the wall at va; started EXIT_CLEAR m over the deck just past the lip, so the first step is in the air. */
  function wallExitLaunch(total) {
    const w = r.wallRide, g = w.g, q = g.q;
    const ca = Math.cos(w.a), sa = Math.sin(w.a);
    const out = Math.max(PIPE.EXIT_OUT_MIN, total * Math.sin(PIPE.EXIT_TILT)), U = total * Math.cos(PIPE.EXIT_TILT);
    const h = w.va * ca + U * sa;
    const hx = g.V[0] * h + g.N[0] * out, hz = g.V[1] * h + g.N[1] * out;
    const vy = U * ca - w.va * sa;
    const p = wallPoint(g, g.xr + 0.1, w.v);
    r.x = p[0]; r.z = p[1]; r.y = groundTopAt(p[0], p[1]) + PIPE.EXIT_CLEAR;
    r.heading = Math.atan2(hx, hz);
    r.speed = clamp(hyp(hx, hz), RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    const perfect = !!w.perfect, trick = wallSet(w, true, perfect);
    r.wallRide = null; r.wallZone = false; r.wallTheta = 0; r.lateWall = null;
    emit({ type: 'pop', perfect, zone: perfect ? q.id : null, wall: q.id });
    if (perfect) addMeter(BOOST.PER_PERFECT_POP);
    emit({ type: 'wall', id: q.id, kind: 'exit', x: r.x, z: r.z });
    takeoff(vy, 'quarter', { from: q.id, pop: true, perfect, trick, over: U * U / (2 * AIR.GRAVITY * ca) });
    r.exitFrom = q.id;
    if (trick.thrown) tricks.flick(trick.thrown, airLeft(), { thrown: true });
  }

  /** Onto a contour wall: from the floor crossing its foot heading into it, or landing on it from the air (`air`).
   *  The velocity (vx, vy, vz) is projected on the wall's axis and profile; `k` is a landing's speed cost. */
  function wallEnter(vx, vy, vz, air = false, k = 1) {
    const sh = shapeInfo(r.x, r.z);
    if (sh.kind !== 'quarter' || !sh.id) return false;
    const g = WALL_GEOM[sh.id];
    if (!g) return false;
    const [d, v] = wallLocal(g, r.x, r.z);
    if (d < 0 || d > g.xr || taperAt(g, v) < PIPE.TAPER_EXIT) return false;
    const out = vx * g.N[0] + vz * g.N[1]; // horizontal speed toward the wall (up it)
    if (!air && out < 0.3) return false; // riding along or away from it: plain riding
    const a = wallSlope(g, r.x, r.z, d), ca = Math.cos(a), sa = Math.sin(a);
    const th = wallTheta(g, d, v), alongH = vx * g.V[0] + vz * g.V[1];
    let va, ws;
    if (air) { // the whole velocity, projected on the axis and the profile
      va = alongH * ca - vy * sa;
      ws = out * Math.cos(th) + Math.sin(th) * (alongH * sa + vy * ca);
    } else { // riding on: the speed keeps its size, split between along the axis and across toward the wall
      const sp = hyp(vx, vz), n = hyp(alongH, out) || 1;
      va = sp * alongH / n; ws = sp * out / n;
    }
    r.wallRide = { g, d, v, a, ws: ws * k, va: va * k, top: 0, pop: 0, perfect: false, popDir: null, charge: 0, pumped: false, steerWas: Math.abs(r.steer) > PUMP.STEER };
    if (!air) {
      // pipe plan P1: ridden on from the floor at LOCK_MIN or more, a locking wall locks on; a pop made just before
      // its foot is kept for the lip
      const w = r.wallRide;
      w.lock = wallLocks(g) && out >= Math.sin(PIPE.LOCK_MIN) * hyp(alongH, out);
      w.pumpLeft = PIPE.AUTO_PUMP;
      // pipe plan P3: tell the display whether this wall locked (no: the line was too shallow: MORE ANGLE)
      if (wallLocks(g)) emit({ type: 'wall-lock', id: g.q.id, lock: w.lock, why: w.lock ? null : 'angle' });
      // pipe plan P5: a steered line into a pipe wall at EXIT_ANGLE or more is an exit line (it leaves on a pop)
      w.exit = !!(g.q.pipe && g.q.exit !== false && out >= Math.sin(PIPE.EXIT_ANGLE) * hyp(alongH, out) && r.time - r.steerAt <= PIPE.EXIT_STEER_T);
      if (r.wallPre !== null && r.time - r.wallPre <= PIPE.PRE_BUFFER + 0.1) { w.pop = 1; w.popDir = r.wallPreDir; w.charge = r.wallPreCharge; }
    }
    r.wallPre = null; r.wallPreDir = null; r.wallPreCharge = 0; r.wallAhead = false;
    return true;
  }

  /** ds/dt on the snow (PLAN-v2 section 6); inside the Scrap Garden today's rule, exactly. */
  function accel(slope, garden) {
    // fun pass 1d: during a burst the floor rises by BOOST.FLOOR_ADD, pulled toward at BOOST.KUP, and no run-in
    // governor brakes (it only pushes), so the burst carries into the lip
    const burst = r.burstT > 0;
    if (garden) return (RIDE.CRUISE + r.boost + (burst ? BOOST.FLOOR_ADD : 0) - r.speed) * (burst ? BOOST.KUP : RIDE.RELAX) + RIDE.SLOPE_ACCEL * Math.sin(slope);
    const s = r.speed, kind = surfaceAt(r.x, r.z), surf = (SURF_TABLE && SURF_TABLE[kind]) || RIDE.SURFACES[kind] || RIDE.SURFACES.groomed;
    r.surface = kind;
    // S4: open backcountry snow (no placed feature within PARAMS.play.natural.clear m) is faster: its drag is scaled
    const D = RIDE.DRAG * surf.D * (r.boost > 0 ? RIDE.FLOW_DRAG_MUL : 1) * (NAT && isBackcountry(r.x, r.z) ? NAT.drag : 1);
    // coin (7 Dec): the crouch is a tuck: less drag and a small push (not on a kicker's own ramp: there the crouch only
    // loads the pop). In a run-in governor the tuck is let past the design speed up to CROUCH.GOV_CAP x it (below)
    const tuck = CROUCH.ANYWHERE && r.popPrep && !r.kickerRun && !CROUCH_PLAIN;
    let a = SHRED_GROUND
      // PARAMS.ground (Three Lines): Shredders' own ground law (physics/FRICTION_DRAG_RECOVERED.md), in our gravity: g sin - mu g cos (x (1 + edge |steer|)
      // when carving: the edge friction) - k v^2, mu and k unscaled (k is per metre); its floor is the map's own (a push from a near stop only). The tuck
      // scales its v^2 drag and adds its push as on the other maps
      ? slopeCos(slope) * (SHRED_GROUND.g * (Math.sin(slope) - SHRED_GROUND.mu * surf.F * (1 + SHRED_GROUND.edge * Math.abs(r.steer)) * (SHRED_SKID ? Math.abs(Math.cos(r.slip)) + Math.abs(Math.sin(r.slip)) : 1) * Math.cos(slope)) - SHRED_GROUND.k * surf.D * (tuck ? CROUCH.TUCK_DRAG : 1) * alongSq(s, slope)) + (tuck ? CROUCH.TUCK_ACCEL : 0)
        + (burst ? BOOST.KUP : RIDE.KUP) * Math.max(0, SHRED_GROUND.floor + (burst ? BOOST.FLOOR_ADD : 0) - s)
      : RIDE.SLOPE_ACCEL * Math.sin(slope) - RIDE.FRICTION * surf.F - D * (tuck ? CROUCH.TUCK_DRAG : 1) * s * s - RIDE.SCRUB * Math.abs(r.steer) * s + (tuck ? CROUCH.TUCK_ACCEL : 0)
      + (burst ? BOOST.KUP : RIDE.KUP) * Math.max(0, RIDE.FLOOR + (r.boost > 0 ? RIDE.FLOW_FLOOR_ADD : 0) + (burst ? BOOST.FLOOR_ADD : 0) - s);
    const gov = govZoneAt(r.x, r.z);
    if (gov && r.checkGov > 0) { const lo = gov.v * CHECK.GOV_SHARE; a += (gov.gain ?? RIDE.GOV) * (s < lo ? lo - s : s > gov.v && !gov.oneSided ? gov.v - s : 0); }
    else if (gov) {
      // S6: PARAMS.play.gov { brake: false, cap }: the run-in governor still pushes a slow rider up to the design speed but does not slow a fast one, up to cap x the design speed; above that it eases down to the cap
      const G = PLAY?.gov;
      // 540 INDY (PARAMS.play.gov.lipTarget): the design speed is the speed AT THE LIP; below the lip the target is the speed that climbs to it (v^2 + 2 SLOPE_ACCEL dy), so a tall ramp out of a dip is not left short
      const dyLip = (G?.lipTarget || LIP_TARGET) && gov.lipY != null ? gov.lipY - r.y : 0;
      const gv = dyLip > 0 ? Math.sqrt(gov.v * gov.v + 2 * (SHRED_GROUND ? SHRED_GROUND.g : RIDE.SLOPE_ACCEL) * dyLip) : gov.v; // (the climb at the map's own slope gravity)
      // (a tuck: the governor still pushes a slow rider up, and lets a tucked one run up to CROUCH.GOV_CAP x the design speed)
      const capT = Math.max(tuck ? CROUCH.GOV_CAP : 1, G && !G.brake ? G.cap : 1);
      const target = (tuck || (G && !G.brake)) && !gov.oneSided && !burst && s > gv ? (s > gv * capT ? gv * capT : s) : gv;
      a += (G?.gain ?? gov.gain ?? RIDE.GOV) * (gov.oneSided || burst || GOV_PUSH_ONLY ? Math.max(0, gv - s) : target - s);
    }
    if (r.pushing) a += RIDE.SLOW_PUSH;
    if (r.pump.pulse > 0 && s < PUMP.MAX_SPEED) a += PUMP.ACCEL;
    return a;
  }

  /** Fun pass 1b: a steer stroke to the other side, in rhythm, on a roller, berm or landing transition: a pump. */
  function pump(dt) {
    const P = r.pump;
    P.pulse = Math.max(0, P.pulse - dt);
    const side = r.steer > PUMP.STEER ? 1 : r.steer < -PUMP.STEER ? -1 : 0;
    if (!side || side === P.side) return;
    const gap = r.time - P.at;
    P.side = side; P.at = r.time;
    if (gap < PUMP.GAP[0] || gap > PUMP.GAP[1]) return;
    const L = PUMP.LOOK, dx = Math.sin(r.heading) * L, dz = Math.cos(r.heading) * L;
    const curve = Math.abs(slopeAlong(r.x + dx, r.z + dz, r.heading) - slopeAlong(r.x - dx, r.z - dz, r.heading));
    if (curve < PUMP.CURVE && r.time - P.landAt > PUMP.LAND) return;
    P.pulse = PUMP.PULSE;
    r.stats.pumps++;
    emit({ type: 'pump', side, speed: r.speed, gain: r.speed < PUMP.MAX_SPEED });
  }

  /** Kicker clusters, the side-wall rule (FABLE-FEATURE-PLAN 3.1): a member's side is a wall from below. A step that
   *  would carry the rider onto member B from beside it (a lower neighbour, or the snow outside the cluster) when
   *  B's surface just inside its edge is more than CLUSTER_SIDE_WALL m above the rider loses its sideways part, and
   *  the heading eases along the member's direction. The choice of member is made at the feet, where the sides are
   *  lower than that; crossing from high to low is a drop. Returns the step's end [nx, nz]. */
  /** The member whose side a move from (ox, oz) to (nx, nz) at height y runs into (its surface just inside its edge
   *  more than CLUSTER_SIDE_WALL above y), with the member the move came from: [ka, kb], or null when there is none.
   *  The member's span runs to the end of its shape (a table's deck and back face too). */
  function clusterWall(ox, oz, nx, nz, y) {
    const kb = clusterMemberAt(nx, nz, 0.7, true);
    if (!kb) return null;
    const ka = clusterMemberAt(ox, oz, 0, true);
    if (ka === kb) return null;
    const q = CLUSTER_Q.find((c) => c.k === kb);
    let u = nx, v = nz;
    if (q.fr) { toLocal(q.fr, nx, nz, _cl); u = _cl[0]; v = _cl[1]; }
    const ui = kb.c[0] + Math.sign(u - kb.c[0]) * (kb.W / 2 - 0.1);
    const w = q.fr ? toWorldFrame(q.fr, ui, v) : [ui, v];
    return groundAt(w[0], w[1]) - y > CLUSTER_SIDE_WALL ? [ka, kb] : [ka, null, kb];
  }
  function clusterSide(ox, oz, nx, nz, dt) {
    const hit = clusterWall(ox, oz, nx, nz, r.y);
    if (!hit) return [nx, nz];
    const [ka, kb, low] = hit;
    if (!kb) { r.seamStep = low; return [nx, nz]; } // a crossing onto a member lower than a wall: a step, not a slope
    const h = ((ka || kb).rot || 0) * Math.PI / 180, dxm = Math.sin(h), dzm = Math.cos(h);
    const al = (nx - ox) * dxm + (nz - oz) * dzm;
    r.heading = wrap(r.heading + clamp(wrap(h - r.heading), -CLUSTER_WALL_TURN * dt, CLUSTER_WALL_TURN * dt));
    r.seamHit = r.time;
    return [ox + dxm * al, oz + dzm * al];
  }

  /** The side-wall rule, one call for every snow shape (physics audit L1, FABLE-FEATURE-PLAN 3.1): a cluster
   *  member's side (its seam rule), then any snow wall the step would climb (launch.js: snowWall) is slid along,
   *  turning the heading along it and costing LAUNCH.WALL_SPEED_MUL once per LAUNCH.WALL_COOLDOWN s. */
  function sideWalls(ox, oz, nx, nz, dt) {
    if (CLUSTER_Q.length) [nx, nz] = clusterSide(ox, oz, nx, nz, dt);
    const w = snowWall(ox, oz, nx, nz, r.y);
    if (!w) return [nx, nz];
    const mx = w.x - ox, mz = w.z - oz;
    if (mx * mx + mz * mz > 1e-10) r.heading = Math.atan2(mx, mz);
    else {
      // boxed in (a steep face ahead and on both sides: a concave corner of the terrain): no slide is free, so the rider
      // turns down the fall line and rides out, as it would slide back off the face, instead of standing still at it
      const gx = groundAt(ox + 0.5, oz) - groundAt(ox - 0.5, oz), gz = groundAt(ox, oz + 0.5) - groundAt(ox, oz - 0.5);
      if (gx * gx + gz * gz > 1e-8) r.heading = Math.atan2(-gx, -gz);
    }
    if (!(r.time < r.snowWallAt + LAUNCH.WALL_COOLDOWN)) {
      r.speed = Math.max(RIDE.SPEED_MIN, r.speed * LAUNCH.WALL_SPEED_MUL);
      r.snowWallAt = r.time;
      r.stats.walls++;
      emit({ type: 'wall', solid: w.id, snow: true });
    }
    return [w.x, w.z];
  }

  /** The ground falls away: a lip take-off, with the pop kept for this lip if there is one. */
  function lipTakeoff() {
    const p = r.popAt;
    r.popAt = null;
    if (p) { r.popDir = p.dir; r.popCharge = p.charge; takeoff(r.vy + p.up, p.perfect ? 'perfect-pop' : 'pop', { pop: true, perfect: p.perfect }); }
    else takeoff(r.vy, 'lip');
  }
  /** The kicker whose ramp the heading line meets within `time` s of travel, ridden the way it faces (within 40 degrees) and short of its lip; else null. */
  function kickerAhead(time) {
    if (r.speed < 1) return null;
    const hx = Math.sin(r.heading), hz = Math.cos(r.heading), reach = r.speed * time;
    for (let d = 1; d <= reach + 1e-6; d += 1) {
      const id = kickerAt(r.x + hx * d, r.z + hz * d);
      if (!id) continue;
      const k = KICKER_BY_ID[id];
      if (!k || k.zone === 'garden' || SET_PIECE_KICKERS.has(id)) continue;
      if (Math.abs(wrap((k.rot || 0) * Math.PI / 180 - r.heading)) > 40 * Math.PI / 180 || toLip(k, r.x + hx * d, r.z + hz * d) <= 0) continue;
      return k;
    }
    return null;
  }
  /** Controls plan v3: a kicker's run, or a kicker's ramp or a locking wall within CROUCH.AHEAD s of travel ahead. */
  function crouchZoneNow() {
    if (r.kickerRun || r.wallAhead) return true;
    if (r.mode !== 'RIDE' || r.speed < 1) return false;
    const hx = Math.sin(r.heading), hz = Math.cos(r.heading);
    for (let f = 1 / 3; f <= 1.0001; f += 1 / 3) {
      const d = r.speed * CROUCH.AHEAD * f;
      if (kickerAt(r.x + hx * d, r.z + hz * d)) return true;
    }
    return false;
  }
  /** How far short of its lip (x, z) is, along a kicker's run (in its own frame). */
  function toLip(k, x, z) {
    let v = z;
    if (k.rot) { toLocal(rotFrame(k), x, z, _kl); v = _kl[1]; }
    return k.c[1] - v;
  }

  // make duck and pop never miss, rule B: how long a crouch must have been on for its lift to pop. In touch time (the
  // lift's own `ms`, so a late frame or a different frame rate cannot shorten it); input with no ms (tools, tests) counts
  // simulation steps as before
  const longEnough = (input) => (CROUCH.TOUCH_TIME && Number.isFinite(input.releaseMs) ? input.releaseMs >= CROUCH.RELEASE_MS : r.duckT >= SET.RELEASE_DUCK);

  function stepRide(dt, input) {
    r.dt = dt;
    const garden = inGarden(r.x, r.z);
    const target = clamp(input.steer || 0, -1, 1);
    r.steer += clamp(target - r.steer, -RIDE.STEER_FOLLOW * dt, RIDE.STEER_FOLLOW * dt);
    r.wallCooldown = Math.max(0, r.wallCooldown - dt);
    r.hitGrace = Math.max(0, r.hitGrace - dt);
    if (Math.abs(input.steer || 0) >= PIPE.ASSIST_STEER) r.steerAt = r.time;

    // controls plan v3: the slash is a speed check (never in the crouch zone, where a stroke down is the crouch)
    const zone = CROUCH.ON ? crouchZoneNow() : r.kickerRun;
    r.crouchZone = zone;
    // coin (7 Dec): a crouch must never brake. A stroke down is the crouch at once (gestures.js), so the SLASH is the
    // flick down that lifts straight off: a release under SET.RELEASE_DUCK s of duck, away from a kicker
    if (CROUCH.ANYWHERE && !CROUCH.UP_BRAKE && input.release === 'down' && r.duckT < SET.RELEASE_DUCK && !zone && !r.wallRide && !input.slash) input = { ...input, slash: true };
    // coin (7 Dec, CROUCH.UP_BRAKE): down builds speed, up takes it off. A swipe up kept up (the old nose manual's
    // drag) is the SLASH, skidding for as long as it is held (never under CHECK.FLOOR); a quick flick up still pops.
    // Near a jump too, but not on a kicker's own ramp, a box top or toward a locking wall (where up pops)
    const sbU = solidAt(r.x, r.z), onTopU = !!(sbU && r.y > snowAt(r.x, r.z) + 1e-3);
    const brakeUp = CROUCH.ON && CROUCH.UP_BRAKE && CHECK.ON && input.pressDir === 'up' && !r.kickerRun && !r.wallRide && !r.wallAhead && !onTopU;
    if (brakeUp && !r.braking) {
      r.checkSide = Math.abs(input.steer || 0) > 0.05 ? Math.sign(input.steer) : (r.checkSide || 1);
      emit({ type: 'slash', check: true, from: r.speed, brake: true });
      r.checkT = CHECK.T; r.checkGov = CHECK.GOV_OFF; r.checkHeld = 0; r.burstT = 0;
    } else if (brakeUp) { r.checkT = Math.max(r.checkT, dt * 1.5); r.checkGov = CHECK.GOV_OFF; }
    r.braking = brakeUp;
    if (brakeUp) input = { ...input, pressDir: null, butter: null };
    if (brakeUp) { /* the held brake, above */ } else if (input.slash && CHECK.ON && !zone && !r.wallRide) {
      r.checkSide = Math.abs(input.steer || 0) > 0.05 ? Math.sign(input.steer) : (r.checkSide || 1);
      emit({ type: 'slash', check: true, from: r.speed });
      r.checkT = CHECK.T; r.checkGov = CHECK.GOV_OFF; r.checkHeld = 0; r.burstT = 0;
    } else if (input.slash) emit({ type: 'slash' });
    else if (r.checkT > 0 && input.hold && CHECK.ON && (r.checkHeld += dt) < CHECK.HOLD_MAX) r.checkT = Math.max(r.checkT, dt * 1.5);
    r.checkGov = Math.max(0, r.checkGov - dt);
    // control review C1: where the set is read (a kicker's run, its last SET.WINDOW s), the approach's lean ring,
    // the duck (a drag down kept: on a kicker's run a crouch that scores nothing) and a quiet side flick's pre-wind
    const kRun = KICKER_BY_ID[kickerAt(r.x, r.z)];
    r.kickerRun = !!kRun;
    r.setZone = !!kRun && toLip(kRun, r.x, r.z) <= SET.WINDOW * Math.max(r.speed, 1);
    const lean = clamp(input.lean ?? input.steer ?? 0, -1, 1);
    r.leanRing.push([dt, lean]);
    for (let T = r.leanRing.reduce((s, x) => s + x[0], 0); r.leanRing.length > 1 && T - r.leanRing[0][0] >= SET.WINDOW - 1e-9;) T -= r.leanRing.shift()[0];
    if (input.pressDir === 'down') { r.duckT += dt; r.duckKeep = SET.CHARGE_KEEP; }
    else if ((r.duckKeep -= dt) <= 0) { r.duckT = 0; r.duckKeep = 0; }
    if (input.preFlick) r.prewind = { dir: input.preFlick.includes('left') ? 'left' : 'right', t: r.time };
    // trick-depth stage 2: presses, manuals and butter spins (src/sim/jib.js). On a kicker's run a drag down is the
    // duck (control review C1): a crouch that scores nothing and keeps the full turn rate
    const sb0 = solidAt(r.x, r.z), onTop = !!(sb0 && r.y > snowAt(r.x, r.z) + 1e-3);
    // (coin, 7 Dec: with CROUCH.ANYWHERE the duck is the crouch on any snow, not only near a kicker; a box top keeps
    // the tail press)
    const crouchHere = CROUCH.ON ? r.crouchZone || (CROUCH.ANYWHERE && !onTop && !r.wallRide) : r.kickerRun;
    // (an input with only the old `press` boolean, as tools and tests send, is a tail press)
    const downNow = input.pressDir === 'down' || (!input.pressDir && input.press);
    const crouch = crouchHere && downNow;
    r.popPrep = crouch;
    const gin = crouch ? { ...input, pressDir: null, press: false, butter: null, pressKick: false } : input.pressDir || !input.press ? input : { ...input, pressDir: 'down' };
    const gr = r.wallRide ? { turnMul: 1, drag: 0, pop: null } : jib.groundStep(dt, gin, { speed: r.speed, surface: onTop ? (sb0.pad ? 'pad' : 'solid') : 'snow', flat: onTop && Math.abs(slopeAlong(r.x, r.z, r.heading)) < JIB.FLAT_SLOPE });
    r.pressTurn = gr.turnMul; r.pressDrag = gr.drag;
    r.pressT = jib.ground ? jib.ground.t : 0; // (the view's butter clip reads it)
    // decision 3: lifting the finger off a charged press pops (a flick up or a tap pops through the path below)
    if (gr.pop && gr.pop.release) input = { ...input, pop: true };
    // coin (7 Dec): lifting the thumb off a crouch pops, with the crouch's charge (a short dip is no pop)
    else if (CROUCH.ANYWHERE && CROUCH.RELEASE_POP && !r.wallRide && input.release === 'down' && crouchHere && longEnough(input)) input = { ...input, pop: true };
    else if (r.popBuf !== null && !r.wallRide && crouchHere) { if (r.time - r.popBuf <= CROUCH.BUFFER_S) input = { ...input, pop: true }; r.popBuf = null; }
    else if (input.release === 'down' && ilog.on) ilog.note(r.wallRide ? 'wall' : !crouchHere ? 'box-top' : !longEnough(input) ? 'too-short' : 'unknown'); // (the missed-input log only)
    r.pressPop = gr.pop; // a pop this step from a press: its charge and its OLLIE or NOLLIE name
    tricks.ground(dt, AIR.LAND_SNAP);
    if (r.wallRide) { stepWall(dt, input); return; }
    // pipe plan P1: a pop within PRE_BUFFER s of travel of a locking wall's foot, heading into it, is kept for that
    // wall's lip (no floor ollie)
    // (pipe plan P2: with its swiped direction and its charge, a duck's or a press's; r.wallAhead tells control.js)
    r.wallAhead = !r.popAt && wallAheadLocks();
    if (input.pop && r.wallAhead) {
      r.wallPre = r.time;
      r.wallPreDir = input.popDir || null;
      r.wallPreCharge = Math.max(chargeNow(), r.pressPop ? r.pressPop.k || 0 : 0);
      input = { ...input, pop: false };
    }
    if (r.wallPre !== null && r.time - r.wallPre > PIPE.PRE_BUFFER + 0.1) r.wallPre = null;
    // (a pop already kept for the lip ignores more presses: one pop per take-off; PARAMS.rideIntoEither: but a second tap with a rail to hop onto takes it)
    // (and a tap kept for a kicker's lip stays a tap for `rideIntoEither` s: a rail that rises out of the ramp under the rider in that time is hopped onto)
    if (r.popAt && RIDE_INTO_EITHER && (input.pop || r.time - r.popAt.t <= RIDE_INTO_EITHER) && autoHopOn(true)) { r.popAt = null; return; }
    // (PARAMS.pop) the extension done, the board leaves the snow with the pop's upward speed on top of the snow's own
    if (r.popDue && r.time >= r.popDue.t) { const up = r.popDue.up; r.popDue = null; takeoff(r.vy + up, 'pop', { pop: true }); return; }
    if (input.pop && !r.popAt && !r.popDue) {
      if ((PLAY?.hop?.tapHops || HOP_ALT_TAP) && autoHopOn(true)) return; // play assist: a tap with a rail ahead is the hop onto it (PARAMS.hopOnLineOnly: how a neighbour rail is taken)
      const zone = popZoneAt(r.x, r.z);
      const perfect = !!zone;
      // S4: no gold zone: a natural hit's lip ahead makes this a natural pop (its upward speed by size; no speed gain, no meter)
      const nat = !zone && NAT && naturalAt(r.x, r.z, r.heading, _nat, 0) ? NAT.up[_nat.size] : 0;
      const natId = nat ? _nat.id : null;
      // fun pass 1c: on the mountain a PERFECT POP goes bigger and faster than in the Garden
      const kz = perfect ? KICKER_BY_ID[zone.id] : null, mtn = !!(kz && kz.zone !== 'garden');
      if (perfect && !SHRED_POP) r.speed = clamp(r.speed * (mtn ? RIDE.PERFECT_POP_SPEED_MOUNTAIN : RIDE.PERFECT_POP_SPEED), RIDE.SPEED_MIN, RIDE.SPEED_MAX);
      // physics audit: a PERFECT POP off a mountain kicker adds upward speed by the kicker's size (launch.js)
      // control review C1: a charged duck pops up to 1 + CHARGE_GAIN higher, but never in a gold zone or on a
      // kicker's run (no tuned landing moves); there it raises the take-off's tier instead
      // (trick depth: a nose press charges the same way, for the NOLLIE; off a kicker's run only)
      const charge = Math.max(chargeNow(), !r.kickerRun && r.pressPop ? r.pressPop.k : 0);
      // (animation plan A1: there the take-off's launch adds SET.CHARGE_GAIN_KICKER for a full charge, below)
      const flatShred = SHRED_POP && !perfect && !r.kickerRun && !nat;
      // (PARAMS.pop: a pop on a kicker's run or in its gold zone is Shredders' ollie too: no PERFECT POP height or speed, which are the game's own)
      const popUp = SHRED_POP && !nat ? SHRED_POP.full * (SHRED_POP.tap + (1 - SHRED_POP.tap) * charge)
        : (perfect ? (mtn ? perfectPopUp(kz) : RIDE.PERFECT_POP_UP) : nat || RIDE.POP_UP) * (perfect || r.kickerRun || nat ? 1 : 1 + SET.CHARGE_GAIN * charge);
      const vy = r.vy + popUp;
      // the swipe's diagonal starts that spin at the take-off (control.js sends it on a kicker's run or from a duck)
      const popDir = SET.DIAG_POP && input.popDir ? (input.popDir.includes('left') ? 'left' : 'right') : null;
      r.popDir = popDir;
      if (popDir && SET.LAUNCH_AIM) r.heading += (popDir === 'left' ? -1 : 1) * SET.LAUNCH_AIM_DEG * (Math.PI / 180);
      // a PERFECT POP off a kicker that starts a named gap over a box (K1 over D1, K4 over the bus) carries the
      // rider clear of the box, as a PERFECT POP on a rail carries them to the next rail of a gap (step 12)
      const gp = perfect && GAPS.find((g) => g.over && g.from === zone.id);
      if (gp) r.speed = gapCarrySpeed(BOX_BY_ID[gp.over], popUp);
      emit({ type: 'pop', perfect, zone: zone ? zone.id : null, charge, ...(natId ? { natural: natId } : {}) });
      // trick depth G4: a charged pop from a press is an OLLIE (tail) or NOLLIE (nose)
      if (r.pressPop && r.pressPop.name) emit({ type: 'ollie', name: r.pressPop.name, charge });
      // W4: a tap just after meeting a box side on the snow is a WALL TAP: the speed back, and off along the wall
      const wt = jib.tap(r.time);
      if (wt && wt.type === 'wall-tap' && wt.save) {
        // collisions stage C6: the tap saves a BUMP or SMACK under the law: off the face at TAP_SAVE_KEEP of the
        // speed before the hit, no stagger, and the hit no longer counts (score.js gives the LINE step back)
        const sv = wt.save;
        r.speed = clamp(Math.max(r.speed, sv.speed * DEFLECT.TAP_SAVE_KEEP), RIDE.SPEED_MIN, RIDE.SPEED_MAX);
        r.stagger = 0;
        if (sv.sev === 'smack') r.stats.smacks = Math.max(0, (r.stats.smacks || 0) - 1);
        r.wall = null;
        emit({ type: 'wall-tap', solid: wt.solid, points: wt.points, saved: sv.sev });
        takeoff(r.vy + wt.up, 'pop', { pop: true });
        return;
      }
      if (wt && wt.type === 'wall-tap') {
        r.speed = clamp(r.speed * wt.speedMul, RIDE.SPEED_MIN, RIDE.SPEED_MAX);
        if (r.wall) r.heading = r.wall.target; // off along the wall
        r.wall = null;
        emit({ type: 'wall-tap', solid: wt.solid, points: wt.points });
        takeoff(r.vy + wt.up, 'pop', { pop: true });
        return;
      }
      if (perfect) addMeter(BOOST.PER_PERFECT_POP);
      // physics audit: a pop on a mountain kicker's run, short of its lip, is kept for the lip (the launch law flies
      // flatter than the ramp still rising ahead, so popping off the ramp itself would come down on its face)
      const kr = KICKER_BY_ID[kickerAt(r.x, r.z)];
      // A set piece's kicker (the Plumb's YDK5) pops where it is popped: the trick there is timed off the ramp.
      if (kr && kr.zone !== 'garden' && !SET_PIECE_KICKERS.has(kr.id) && toLip(kr, r.x, r.z) > LAUNCH.POP_AT_LIP) { r.popAt = { up: popUp, perfect, t: r.time, dir: popDir, charge }; r.popDir = null; emit({ type: 'pop-armed', perfect, charge }); }
      else {
        // PARAMS.popApproach: a pop up to `time` s short of a kicker's ramp, heading onto it, is kept for its lip too (a plain pop there). Before, it was
        // an ollie on the flat that landed on the ramp, and the lip was then taken with no pop at all (10 of 18 line kickers at 0.5 s early)
        const ka = !kr && !nat && POP_APPROACH ? kickerAhead(POP_APPROACH.time) : null;
        if (ka) { r.popAt = { up: SHRED_POP ? popUp : RIDE.POP_UP, perfect: false, t: r.time, dir: popDir, charge, approach: ka.id, on: false, keep: LAUNCH.POP_KEEP }; r.popDir = null; emit({ type: 'pop-armed', perfect: false, charge, approach: ka.id }); }
        else if (flatShred && SHRED_POP.extension > 0) { r.popDue = { t: r.time + SHRED_POP.extension, up: popUp }; return; } // (the legs extend first: below)
        else { takeoff(vy, perfect ? 'perfect-pop' : 'pop', { pop: true, perfect }); return; }
      }
    }
    else if (input.pop && r.popAt && ilog.on) ilog.note('one-pop-per-takeoff'); // (the missed-input log only)
    // a kept pop that never met its lip (the rider rode off the kicker's side): it pops where the rider is
    if (r.popAt && r.popAt.approach && !r.popAt.on) {
      // (kept on the way to the ramp: once on it the keep runs to its lip; a rider who turns away pops where they are)
      const p = r.popAt, on = kickerAt(r.x, r.z);
      if (on) { p.on = true; p.t = r.time; p.keep = Math.max(LAUNCH.POP_KEEP, toLip(KICKER_BY_ID[on], r.x, r.z) / Math.max(4, r.speed) + 0.3); }
      else if (r.time - p.t > POP_APPROACH.time + 0.3 || !kickerAhead(POP_APPROACH.time + 0.3)) { p.on = true; p.keep = -1; }
    }
    if (r.popAt && (!r.popAt.approach || r.popAt.on) && (r.time - r.popAt.t > (r.popAt.keep ?? LAUNCH.POP_KEEP) || !kickerAt(r.x, r.z))) {
      const p = r.popAt; r.popAt = null;
      r.popDir = p.dir; r.popCharge = p.charge;
      takeoff(r.vy + p.up, p.perfect ? 'perfect-pop' : 'pop', { pop: true, perfect: p.perfect });
      return;
    }

    // the tow gates at the berm
    for (const t of TOWS_Q) if (hyp(t.gate[0] - r.x, t.gate[1] - r.z) < GRIND.TOW_GRAB_RANGE) { startTow(t); return; }
    if (autoHopOn()) return;
    boxSide();
    if (r.mode !== MODE.RIDE) return;

    // heading: wall turn, else steer plus assists, plus the line magnet when the finger is nearly still
    // (stage C3: during a knock the board keeps facing the object; the steer only picks the exit side)
    if (r.knockT > 0) { /* held */ } else if (r.wall) {
      const k = Math.min(1, dt / Math.max(dt, r.wall.left));
      r.heading = wrap(r.heading + wrap(r.wall.target - r.heading) * k);
      r.wall.left -= dt;
      if (r.wall.left <= 0) r.wall = null;
    } else {
      // (PARAMS.turnLag: the turn reads the thumb itself, as Shredders reads its raw stick; the lean's chase below is the smoothing, not STEER_FOLLOW)
      const st = clamp((TURN_LAG ? target : r.steer) + edgeAssist(), -1, 1);
      const scale = clamp(RIDE.TURN_SPEED_REF / Math.max(1, r.speed), RIDE.TURN_SCALE_MIN, RIDE.TURN_SCALE_MAX);
      let rate = st * RIDE.TURN_RATE * scale;
      if (TURN_LAW && !r.input?.linearTurn) { // (linearTurn: a line autopilot whose gain was set on the plain rate keeps it)
        // Shredders' carve (PhysicsTurnData.UpdateFromLean, riding-feel/CHECK.md 1): omega = K s / v, s = min(1, (v + vOff) / vSpan) in real m/s, K in our
        // units; the engine's own rate is kept where it is the tighter one (slow riding), and the rest comes in with |steer|^sharp, so a small thumb
        // movement steers as before and a full one carves as tight as Shredders does
        const v = Math.max(1, r.speed), full = Math.min(TURN_LAW.max, TURN_LAW.K * Math.min(1, (v / TURN_LAW.sf + TURN_LAW.vOff) / TURN_LAW.vSpan) / v), base = RIDE.TURN_RATE * scale;
        if (full > base) rate += Math.sign(st) * Math.pow(Math.abs(st), TURN_LAW.sharp) * (full - base);
      }
      if (SHRED_SKID) rate *= Math.cos(r.slip); // the lean's grip fades as the board turns across the travel (VelocityGrip.x = |cos slip| x control)
      if (TURN_LAG) {
        // the lean chases the thumb (RotationTime), then the turn rate follows it at SmoothSpeed: Shredders' seconds are sim seconds x sf
        const dts = dt * TURN_LAG.sf;
        if (!Number.isFinite(r.turnLean)) r.turnLean = rate;
        r.turnLean += (rate - r.turnLean) * (1 - Math.exp(-dts / TURN_LAG.lean));
        r.turnW += (r.turnLean - r.turnW) * Math.min(1, dts * TURN_LAG.smooth);
        rate = r.turnW;
      }
      r.heading = wrap(r.heading + rate * (r.pressTurn || 1) * dt);
      const floor = pipeFloorAt(r.x, r.z);
      const magnetOn = !floor && Math.abs(r.steer) < RIDE.MAGNET_STEER_MAX && magnet(dt);
      // the pipe floor (FABLE-REVIEW 2a): with the finger still, ease toward ASSIST_ANGLE to the wall ahead
      if (floor) pipeAssist(dt, floor);
      // the Scrap Garden keeps today's steering: no fall-line turn and no line guide there
      else if (!garden) {
        fallTurn(dt);
        if (!magnetOn && Math.abs(r.steer) < RIDE.GUIDE_STEER_MAX && PARAMS?.lineGuide !== false) lineGuide(dt);
      }
    }
    r.lean = RIDE.LEAN_MAX * r.steer;

    // speed (stage C3: a knock slides back at its own speed, exempt from the floor)
    const knock = r.knockT > 0 ? knockStep(dt) : null;
    if (!knock) {
      const slope = slopeAlong(r.x, r.z, r.heading);
      if (!garden) pump(dt);
      r.speed += accel(slope, garden) * dt;
      if (SHRED_SKID) {
        // the board turns across the travel while the check lasts (held: the brake's 90 degrees, a flick: the skid's 25), back along it after
        const on = r.checkT > 0, want = on ? (r.checkSide || 1) * (r.braking ? SHRED_SKID.brakeYaw : SHRED_SKID.checkYaw) : 0, step = SHRED_SKID.yawRate * dt;
        r.slip += clamp(want - r.slip, -step, step);
        if (on) r.checkT -= dt;
        const gz = govZoneAt(r.x, r.z), fl = Math.max(SHRED_SKID.floor, gz ? CHECK.GOV_SHARE * gz.v : 0);
        if (r.speed > fl) r.speed = Math.max(fl, r.speed - SHRED_SKID.aMax * Math.abs(Math.sin(r.slip)) * dt);
      } else if (r.checkT > 0) {
        r.checkT -= dt;
        const gz = govZoneAt(r.x, r.z), fl = Math.max(checkFloor(), gz ? CHECK.GOV_SHARE * gz.v : 0);
        if (r.speed > fl) r.speed = Math.max(fl, r.speed - Math.min(CHECK.K * (r.speed - fl), checkAMax()) * dt);
      }
      if (r.pressDrag) r.speed = Math.max(Math.min(r.speed, JIB.PRESS_DRAG_ABOVE), r.speed - r.pressDrag * dt); // never under PRESS_DRAG_ABOVE
      r.speed = clamp(r.speed, SHRED_SKID ? Math.min(RIDE.SPEED_MIN, SHRED_SKID.floor) : RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    }

    // move
    const ox = r.x, oz = r.z;
    let nx = knock ? ox + knock[0] : ox + Math.sin(r.heading) * r.speed * dt, nz = knock ? oz + knock[1] : oz + Math.cos(r.heading) * r.speed * dt;
    let hit, along;
    { const ce = clampEdges(nx, nz); nx = ce[0]; nz = ce[1]; hit = ce[2]; along = ce[3]; }
    if (hit === 'x') r.heading = Math.cos(r.heading) >= 0 ? along : wrap(along + Math.PI);
    if (hit === 'z') r.heading = (Math.sin(r.heading) >= 0 ? 1 : -1) * Math.PI / 2;
    let blocked;
    [nx, nz, blocked] = blockSolids(ox, oz, nx, nz, r.y);
    if (blocked && !(r.knockT > 0)) { const mx = nx - ox, mz = nz - oz; if (mx * mx + mz * mz > 1e-10) r.heading = Math.atan2(mx, mz); }
    r.seamStep = null;
    [nx, nz] = sideWalls(ox, oz, nx, nz, dt);

    const g1 = groundAt(nx, nz);
    const yb = r.y + r.vy * dt - 0.5 * AIR.GRAVITY * dt * dt;
    if (g1 < yb - RIDE.LEAVE_GROUND_GAP) {
      // the snow falls away: fly unless the hop would be tiny (glue)
      // judged on the launch it would have (the launch law), not the raw ground speed
      const ls = r.vy > 0 ? launchShape(ox, oz, r.speed, r.vy, r.heading) : { vy: r.vy, speed: r.speed };
      const p = predictAir({ x: ox, y: r.y, z: oz, vx: Math.sin(r.heading) * ls.speed, vy: ls.vy, vz: Math.cos(r.heading) * ls.speed });
      const k = KICKER_BY_ID[kickerAt(ox, oz)];
      // physics audit (RIDE-TEST.md 1 and 6): a hop off a crease or knuckle on a mountain kicker's run that would come
      // down on the same run is glued too: the rider rides on to the lip (and its gold zone) instead
      const sameRun = k && k.zone !== 'garden' && p.surface === 'snow' && kickerAt(p.x, p.z) === k.id && toLip(k, p.x, p.z) > 0.3;
      // S4: inside a natural hit's 6 m (3 before the lip, 3 after) the glue is off: a roll-over flies
      const nat = NAT && naturalAt(ox, oz, r.heading, _natG, NAT.back, NAT.near);
      // ground hug: plain snow keeps the board down over a roll-over whose flight stays within the legs' reach
      const hug = RIDE.HUG?.ON && HUG_MAP && !garden && !nat && !k && p.maxAbove < RIDE.HUG.GAP && yb - g1 < RIDE.HUG.STEP && !takeoffIdAt(ox, oz) && !takeoffIdAt(nx, nz);
      // PARAMS.terrainGlue (Three Lines): off the kickers, a longer, higher hop is glued too (the real terrain's creases and step edges are not launches)
      const gT = !k && TERRAIN_GLUE ? TERRAIN_GLUE.time : RIDE.GLUE_TIME, gH = !k && TERRAIN_GLUE ? TERRAIN_GLUE.height : RIDE.GLUE_HEIGHT;
      // the landing settle (PARAMS.landSettle): just after a touchdown on plain snow the board stays down unless the snow drops away as a ledge
      const held = LAND_SETTLE > 0 && r.time - r.pump.landAt <= LAND_SETTLE && !k && !nat && !garden && (yb - g1) < RIDE.HUG.STEP && !takeoffIdAt(ox, oz) && !takeoffIdAt(nx, nz);
      if ((!(p.time < gT && p.maxAbove < gH) || nat) && !hug && !sameRun && !held) {
        // off a cluster member's side onto a lower neighbour (or the snow beside it): a drop, not a launch
        const ma = CLUSTER_Q.length ? clusterMemberAt(ox, oz, 0, true) : null;
        if (ma && clusterMemberAt(nx, nz, 0, true) !== ma) {
          takeoff(r.vy, 'drop');
          stepAir(dt, input);
          return;
        }
        if (k ? k.zone !== 'garden' : !garden) {
          // off a mountain kicker (physics audit: or any mountain take-off): this step's flight ends past the lip
          // (above the snow there), and the launch law turns the speed (takeoff) from there; flying this step at
          // the slower launch speed from short of the lip would meet the last of the ramp
          r.x = nx; r.z = nz; r.y = yb;
          lipTakeoff();
          r.airTime = dt;
          return;
        }
        lipTakeoff();
        stepAir(dt, input);
        return;
      }
    }
    // stay on the ground; vertical speed is the ground's. A step (onto or off a box top, steeper than 45
    // degrees) is not a slope and gives no vertical speed
    // (park v2: on the mountain's snow, away from boxes, up to RIDE.SNOW_SLOPE_MAX is a slope: the Last Send's lip)
    const rise = g1 - r.y, run = hyp(nx - ox, nz - oz);
    const stepRatio = garden || solidAt(nx, nz) || solidAt(ox, oz) ? 1.0 : Math.tan(RIDE.SNOW_SLOPE_MAX);
    r.vy = Math.abs(rise) > run * stepRatio + 1e-4 ? 0 : rise / dt;
    // stepping up across a cluster seam (a low step the side-wall rule lets through): the vertical speed is the new
    // member's slope along the rider's travel, not the step (which would throw the rider at its lip)
    if (r.seamStep && r.vy > 0) {
      const k = r.seamStep, h = (k.rot || 0) * Math.PI / 180, sx = Math.sin(h) * 0.25, sz = Math.cos(h) * 0.25;
      const vm = (snowAt(nx + sx, nz + sz) - snowAt(nx - sx, nz - sz)) / 0.5 * r.speed * Math.max(0, Math.cos(r.heading - h));
      r.vy = Math.min(r.vy, Math.max(0, vm));
    }
    r.x = nx; r.z = nz; r.y = g1;
    // FABLE-REVIEW 3.5: riding a box's top for LINK.BOX_RIDE s is a feature for the LINE link (event `box-ride`)
    const sb = solidAt(nx, nz), onBox = sb && g1 > snowAt(nx, nz) + 1e-3 ? sb.id : null;
    if (onBox && r.boxRide && r.boxRide.id === onBox) {
      const t0 = r.boxRide.t;
      r.boxRide.t += dt;
      if (t0 < LINK.BOX_RIDE && r.boxRide.t >= LINK.BOX_RIDE) emit({ type: 'box-ride', solid: onBox, x: nx, z: nz });
    } else r.boxRide = onBox ? { id: onBox, t: dt } : null;
    if (!wallEnter(Math.sin(r.heading) * r.speed, r.vy, Math.cos(r.heading) * r.speed)) quarterLaunch(ox, oz);
  }

  /** The pipe floor's assist: the heading eases toward PIPE.ASSIST_ANGLE to the wall ahead (the wall not ridden
   *  last when heading straight down), so an idle rider weaves; a steering finger rides its own line. */
  function pipeAssist(dt, floor) {
    if (Math.abs(r.steer) >= PIPE.ASSIST_STEER) return;
    const sn = Math.sin(r.heading);
    const ri = floor.rollIn;
    let side = Math.abs(sn) > 0.05 ? Math.sign(sn) : (r.pipeLast === floor.right ? -1 : 1);
    if (Math.cos(r.heading) < 0) return; // never steered back up the pipe
    let want = side * PIPE.ASSIST_ANGLE;
    // on the roll-in: into its wall first, aimed at the middle of its face
    if (ri && r.z < floor.z0 && r.pipeLast !== ri.id && r.z < ri.aim[1]) want = clamp(Math.atan2(ri.aim[0] - r.x, ri.aim[1] - r.z), -PIPE.ASSIST_ANGLE, PIPE.ASSIST_ANGLE);
    r.heading = wrap(r.heading + clamp(wrap(want - r.heading), -RIDE.MAGNET_RATE * dt, RIDE.MAGNET_RATE * dt));
  }

  /** Distance to the lip when the rider is on the approach of a take-off (a turned kicker's own frame, inside its width, within 26 m of its foot, heading within `ang` of its own), else -1. */
  function kickerClaims(ang) {
    for (let i = 0; i < MAGNET_ENTRIES.length; i++) {
      const e = MAGNET_ENTRIES[i];
      if (!e.tf || Math.abs(wrap(e.dir - r.heading)) > ang) continue;
      toLocal(e.tf.fr, r.x, r.z, _mg);
      if (Math.abs(_mg[0] - e.tf.u0) <= e.half + 0.5 && _mg[1] >= e.tf.v0 - 26 && _mg[1] <= e.tf.v1) return e.tf.v1 - _mg[1];
    }
    return -1;
  }

  /** Play assist (PARAMS.play.airAim): an airborne rider with no target whose heading line meets a rail's entry (either end of a free span) within `range` m ahead and
   *  `side` m across, and who will arrive no more than `above` over and `below` under its riding line, is taken as aiming at it: it becomes the target (the wider lock window and the
   *  magnet of a hop-on). The entry nearest the heading line wins. */
  function airAim(ux, uz) {
    if (r.landing && r.landing.rail) return; // the engine's own prediction already lands on a rail
    const pa = PLAY.airAim, T0 = pa.range / Math.max(4, hyp(r.vx, r.vz));
    let best = null, bs = Infinity, bestMiss = 0, bestAng = 0;
    for (let qi = 0; qi < RAILS_Q.length; qi++) {
      const q = RAILS_Q[qi];
      if (q.id === r.air.exclude && r.time < r.excludeUntil) continue;
      const ents = railEntries(q, pa.bothEnds);
      for (let ei = 0; ei < ents.length * 2; ei++) {
        // S2d (LR54 out of LJ12): a take-off whose lip IS the rail's low end has passed the entry when it leaves the lip; the point 2.5 m along the rail from the entry is the second mark to aim at
        const eq = ei >> 1, es = ents[eq], late = ei & 1;
        if (late && !(PLAY.capture && PLAY.airAim.late)) continue;
        const ss = Math.abs(es) + (late ? (es < 0 ? -2.5 : 2.5) : 0);
        if (ss < 0 || ss > q.length) continue;
        const a = railAt(q, ss, _ra);
        const ox = a.x - r.x, oz = a.z - r.z, ahead = ox * ux + oz * uz, side = Math.abs(ox * uz - oz * ux);
        if (ahead < 0.5 || ahead > pa.range || side > pa.side) continue;
        const sgn = es < 0 ? -1 : 1, th = hyp(a.tx, a.tz) || 1;
        if ((ux * a.tx + uz * a.tz) * sgn / th < Math.cos(pa.angle)) continue;
        const T = ahead / Math.max(4, hyp(r.vx, r.vz)), yA = r.y + r.vy * T - 0.5 * AIR.GRAVITY * T * T, dy = yA - a.y;
        if (dy > pa.above || dy < -pa.below || T > T0 + 0.01) continue;
        let sc = PLAY.choose ? entryScore(PLAY.choose, { signed: ox * uz - oz * ux, ang: Math.acos(Math.min(1, (ux * a.tx + uz * a.tz) * sgn / th)), ahead, dy: 0 }, r.steer) + PLAY.choose.wAimDy * Math.abs(dy) : ahead + 4 * side;
        if (PRED) { // D19: the ballistic path's closest approach to the rail's first railLen m (its horizontal line, and the height there), the D18 fit as the tie-break; the aimed rail keeps a margin
          const spd = Math.max(4, hyp(r.vx, r.vz));
          pathMiss(r.x, r.z, ux, uz, Math.min(PRED.maxLen, PRED.horizon * spd), a.x, a.z, sgn * a.tx / th, sgn * a.tz / th, PRED.railLen, _pm);
          const tc = _pm.s / spd, yc = r.y + r.vy * tc - 0.5 * AIR.GRAVITY * tc * tc, ry = railAt(q, clamp(ss + sgn * _pm.w, 0, q.length), _rb).y;
          sc = predictScore(PRED, _pm.miss, tc, yc - ry, sc) - (r.air.aimed && q.id === r.air.target ? PRED.hyst : 0);
          if (PLAY.capture && _pm.miss > PLAY.capture.never) continue; // S2c: well off: no aim
          if (sc < bs) { bs = sc; best = q.id; bestMiss = _pm.miss; bestAng = Math.acos(Math.min(1, (ux * a.tx + uz * a.tz) * sgn / th)); continue; }
        }
        if (sc < bs) { bs = sc; best = q.id; bestMiss = side; bestAng = Math.acos(Math.min(1, (ux * a.tx + uz * a.tz) * sgn / th)); } // the best fit on the line (play.choose), else the first rail met
      }
    }
    if (best) { if (r.air.target !== best) { r.air.miss = bestMiss; r.air.ang = bestAng; r.air.loose = false; } r.air.target = best; if (PRED) r.air.aimed = true; }
  }

  /** PARAMS.play.railCatch { below, side, ahead, angle }: the rail ahead (its nearest point to where the rider is `ahead` m on) within `side` m across, from `below` under its line to the
   *  air lock's `above` over it, travelling along it within `angle`, with 0.5 m or more left: { q, s, dir } (the best by lateral offset), else null. */
  const _rc = [], _rcn = {}, _rca = {};
  function railCatch(C) {
    const hs = hyp(r.vx, r.vz) || 1, ux = r.vx / hs, uz = r.vz / hs, px = r.x + ux * C.ahead, pz = r.z + uz * C.ahead;
    let best = null, bd = Infinity;
    for (const q of railsNear(px, pz, _rc)) {
      if (q.id === r.air.exclude && r.time < r.excludeUntil) continue;
      const unchosen = C.chosen && HOP_ALT_TAP && HOP_ALT_TAP.has(q.id) && !r.air.popped && r.air.target !== q.id; // (chosen: a neighbour rail only when popped for or aimed at, as railLock)
      if (unchosen && !C.under) continue;
      const n = nearestOnRail(q, px, pz, _rcn);
      if (n.d > C.side) continue;
      const dy = r.y - n.y;
      // C.under: an unchosen neighbour rail is still caught when the flight comes in under its line and the body is about to meet a solid there (the
      // panel or wall the rail sits on: Peak's thin bars on Panels 02 and 03 off kicker 142), so the rider grinds instead of smacking. A flight over the
      // line, or one that passes the rail clear of anything, is left alone, so a passive rider is never stolen onto it
      if (unchosen && (dy >= 0 || !(bodyInside(px, r.y, pz) || bodyInside(px + ux * 0.6, r.y, pz + uz * 0.6)))) continue; // (only when the body would be inside a solid there)
      if (dy < -C.below || dy > (PLAY.railLock?.above ?? AIR.RAIL_LOCK_ABOVE)) continue;
      const a = railAt(q, n.s, _rca), th = hyp(a.tx, a.tz) || 1, c = (ux * a.tx + uz * a.tz) / th;
      const dir = c >= Math.cos(C.angle) ? 1 : c <= -Math.cos(C.angle) ? -1 : 0;
      if (!dir || (dir > 0 ? q.length - n.s : n.s) < 0.5) continue;
      if (n.d < bd) { bd = n.d; best = { q, s: n.s, dir }; }
    }
    return best;
  }

  /** Air magnets: toward the rail a pop aims at, toward a rail the landing nearly meets, and toward the hoop. */
  /** Frozen Wood: off a kicker, the rail ahead on the launch line is the air's target and the flight is trued onto it (KICK_RAIL). */
  function kickRailAim() {
    if (!KICK_RAIL || r.air.target || r.air.off || !KICKER_BY_ID[r.takeoffFrom]) return;
    const K = KICK_RAIL, hs = hyp(r.vx, r.vz) || 1, ux = r.vx / hs, uz = r.vz / hs, g = AIR.GRAVITY;
    // PARAMS.hopOnLineOnly: with no pop, a neighbour rail ahead is not the kicker's target (Petrov's kicker 2129 points along WallRAIL 2881)
    const altOk = (id) => !HOP_ALT_TAP || r.air.popped || !HOP_ALT_TAP.has(id);
    const nat = predictAir(r, { rails: { ...r.air }, colliders: false });
    if (nat.rail && altOk(nat.rail.q.id)) { r.air.target = nat.rail.q.id; r.air.kick = true; return; } // the flight meets a rail already: it is the target (its wider window holds it)
    const reach = Math.min(K.reach, (Number.isFinite(nat.time) ? hs * nat.time : K.reach) + K.past), cosA = Math.cos(K.angle);
    let best = null, bs = Infinity;
    for (let qi = 0; qi < RAILS_Q.length; qi++) {
      const q = RAILS_Q[qi];
      if (!altOk(q.id)) continue;
      if (r.x < q.x0 - reach || r.x > q.x1 + reach || r.z < q.z0 - reach || r.z > q.z1 + reach) continue;
      const ents = railEntries(q, true);
      for (let ei = 0; ei < ents.length; ei++) {
        const es = ents[ei], back = es < 0, s0 = Math.abs(es);
        const into = Math.min(K.into, q.length / 3), sT = back ? Math.max(0, s0 - into) : Math.min(q.length, s0 + into);
        const b = railAt(q, sT, _rb), dx = b.x - r.x, dz = b.z - r.z;
        const al = dx * ux + dz * uz, lat = dx * uz - dz * ux;
        if (al < 1 || al > reach || Math.abs(lat) > K.side) continue;
        const tx = back ? -b.tx : b.tx, tz = back ? -b.tz : b.tz, th = hyp(tx, tz) || 1;
        if ((tx * ux + tz * uz) / th < cosA) continue;
        const D = hyp(dx, dz), T = D / hs, vyNeed = (b.y - r.y + 0.5 * g * T * T) / T;
        if (vyNeed - r.vy > K.up || r.vy - vyNeed > K.down) continue;
        const sc = al + 3 * Math.abs(lat);
        if (sc < bs) { bs = sc; best = { q, vy: vyNeed, x: b.x, z: b.z, D }; }
      }
    }
    if (!best) return;
    r.vy = best.vy;
    r.vx = (best.x - r.x) / best.D * hs; r.vz = (best.z - r.z) / best.D * hs; // (at most `side` m across over the flight: a small turn)
    r.heading = Math.atan2(r.vx, r.vz);
    r.air.target = best.q.id; r.air.kick = true;
    emit({ type: 'kick-rail', rail: best.q.id, from: r.takeoffFrom });
  }

  /** PARAMS.play.flightAim (Three Lines): the rail this flight is coming down onto, anywhere along it, not only at its entry (a kicker that points into a
   *  rail's middle: Peak's Jump Takeoff 03 Small (1) into the fallen tree, whose start is buried and whose ridden part rises beside the flight). The
   *  ballistic path (gravity and the map's air drag, `horizon` s, every `step` s) is read for the first point that is falling and passes within `side` m
   *  across a rail, from `below` under its riding line to `above` over it, travelling along it within `angle`, with `left` m of rail still ahead. That
   *  rail becomes the air's target: the air magnet trues the flight onto it and the target's wider lock window catches it. A neighbour rail is taken
   *  only when chosen (a pop off the lip, or a tap in this air), as every other hopOnLineOnly rule. Read every `every` s. */
  const _fa = [], _fan = {}, _faa = {};
  function flightAim() {
    const FA = PLAY.flightAim;
    if (r.time < (r.faNext || 0)) return;
    r.faNext = r.time + FA.every;
    if (r.landing && r.landing.rail) return;
    const chosen = r.air.popped || r.tapAt >= r.time - r.airTime - 1e-6, g = AIR.GRAVITY, cosA = Math.cos(FA.angle);
    let px = r.x, py = r.y, pz = r.z, vx = r.vx, vy = r.vy, vz = r.vz;
    for (let t = FA.step; t <= FA.horizon + 1e-9; t += FA.step) {
      const hs = hyp(vx, vz) || 1;
      if (AIR_DRAG) { const f = 1 / (1 + AIR_DRAG * hs * FA.step); vx *= f; vz *= f; }
      px += vx * FA.step; pz += vz * FA.step; py += vy * FA.step - 0.5 * g * FA.step * FA.step; vy -= g * FA.step;
      if (py < groundAt(px, pz) - 0.3) return; // down on the snow (or a feature) first
      if (vy > 0) continue;
      const ux = vx / hs, uz = vz / hs;
      for (const q of railsNear(px, pz, _fa)) {
        if (q.id === r.air.exclude && r.time < r.excludeUntil) continue;
        if (HOP_ALT_TAP && HOP_ALT_TAP.has(q.id) && !chosen) continue;
        const n = nearestOnRail(q, px, pz, _fan);
        if (n.d > FA.side) continue;
        const dy = py - n.y;
        if (dy > FA.above || dy < -FA.below) continue;
        const a = railAt(q, n.s, _faa), th = hyp(a.tx, a.tz) || 1, c = (ux * a.tx + uz * a.tz) / th;
        if (Math.abs(c) < cosA) continue;
        if ((c > 0 ? spanLeft(q, n.s, 1) : spanLeft(q, n.s, -1)) < FA.left) continue;
        r.air.target = q.id; r.air.miss = n.d; r.air.ang = Math.acos(Math.min(1, Math.abs(c))); r.air.loose = false;
        // and the flight is trued across onto it, as the kicker's own rail aim does at the lip: the sideways miss over the time left, speed unchanged
        const rp = railAt(q, n.s, _faa), ex = rp.x - px, ez = rp.z - pz, side = ex * uz - ez * ux, h0 = hyp(r.vx, r.vz) || 1;
        r.vx += (side * uz) / t; r.vz += (-side * ux) / t;
        { const k = h0 / (hyp(r.vx, r.vz) || 1); r.vx *= k; r.vz *= k; }
        r.heading = Math.atan2(r.vx, r.vz);
        emit({ type: 'flight-aim', rail: q.id, t: +t.toFixed(2), miss: +n.d.toFixed(2) });
        return;
      }
    }
  }

  /** PARAMS.play.flightCapture (Three Lines, the rail reach pass): a flight the rider chose (popped off the lip, or tapped in this air) is caught by the
   *  rail its path is roughly heading for, anywhere along it: a kicker next to the rail, a big air that skipped the kicker beside it, a rail set 2 to 7 m
   *  off a landing. The ballistic path (gravity and air drag, `horizon` s, every `step` s) is read for points that pass within reach of a rail: across,
   *  `side0` m plus `sideRate` m per second still to fly (a far rail can be steered to, a near one only if the flight is already on it), at most `side`
   *  (`sideTap` after a tap in the air; `steerAdd` m more while the thumb steers toward it); along it within `angle` either way with `left` m still ahead; and in height, the upward speed that arrives
   *  `over` m above its line at that moment must be within `up` more or `down` less than the flight's. The best fit (offset, the height change, how
   *  soon) becomes the air's target and the flight is trued onto it (across and in height, speed along it unchanged); it is read again every `every` s
   *  and stays on that rail. A flight nobody chose is left alone (flightAim's narrow rule still holds), so a passive landing is never pulled. */
  const _fc = [], _fcn = {}, _fca = {};
  function flightCapture() {
    const FC = PLAY.flightCapture;
    if (r.time < (r.fcNext || 0)) return;
    r.fcNext = r.time + FC.every;
    const tapped = r.tapAt >= r.time - r.airTime - 1e-6 && r.airTime > 0;
    if (!(r.air.popped || tapped)) return;
    if (!r.air.cap && r.landing && r.landing.rail) return; // already coming down on a rail
    const sideMax = tapped ? FC.sideTap : FC.side, g = AIR.GRAVITY, cosA = Math.cos(FC.angle), keep = r.air.cap ? r.air.target : null;
    let px = r.x, py = r.y, pz = r.z, vx = r.vx, vy = r.vy, vz = r.vz, best = null, bs = Infinity;
    for (let t = FC.step; t <= FC.horizon + 1e-9; t += FC.step) {
      const hs = hyp(vx, vz) || 1;
      if (AIR_DRAG) { const f = 1 / (1 + AIR_DRAG * hs * FC.step); vx *= f; vz *= f; }
      px += vx * FC.step; pz += vz * FC.step; py += vy * FC.step - 0.5 * g * FC.step * FC.step; vy -= g * FC.step;
      if (py < groundAt(px, pz) - 0.3 && t > FC.step * 2) break; // the path is down on the snow: nothing past it
      const ux = vx / hs, uz = vz / hs, reach = Math.min(sideMax, FC.side0 + FC.sideRate * t);
      for (const q of railsNear(px, pz, _fc)) {
        if (keep && q.id !== keep) continue;
        if (q.id === r.air.exclude && r.time < r.excludeUntil) continue;
        const n = nearestOnRail(q, px, pz, _fcn);
        if (n.d > reach + FC.steerAdd) continue;
        const a = railAt(q, n.s, _fca), th = hyp(a.tx, a.tz) || 1, c = (ux * a.tx + uz * a.tz) / th;
        // intent: a tap in this air, or a thumb steering toward the rail's side (`steerAdd` m more reach then). A pop alone is the passive tier: the
        // rail must already be on the flight's line (`passive.side` across) and the height is trued only a little, so a pop meant for the snow beside
        // a rail, or over one, still lands there
        const steerTo = Math.abs(r.steer) >= FC.steerMin && r.steer * ((a.x - px) * uz - (a.z - pz) * ux) > 0, intent = tapped || steerTo;
        if (n.d > (intent ? reach + (steerTo ? FC.steerAdd : 0) : Math.min(reach, FC.passive.side))) continue;
        if (Math.abs(c) < cosA) continue;
        if (spanLeft(q, n.s, c > 0 ? 1 : -1) < FC.left) continue;
        // the upward speed that arrives `over` m above the line then, within `up` / `down` of the flight's; a flight that is already inside the
        // target's lock window there (a rail that rises away from a low flight) needs only what it can be given
        // (a pop flying straight along a rail, on its line, is meeting it: the passive tier trues its height as far as intent does)
        const along = !intent && n.d <= FC.passive.alongSide && Math.abs(c) >= Math.cos(FC.passive.alongAngle);
        const dv = clamp((n.y + FC.over - r.y + 0.5 * g * t * t) / t - r.vy, -(intent || along ? FC.down : FC.passive.down), intent || along ? FC.up : FC.passive.up), dyArr = py + dv * t - n.y;
        if (dyArr > FC.above || dyArr < -FC.below) continue;
        const sc = n.d + FC.wDv * Math.abs(dv) + FC.wT * t;
        if (sc < bs) {
          bs = sc;
          const side = (a.x - px) * uz - (a.z - pz) * ux;
          best = { q, t, side, vyNeed: r.vy + dv, ux, uz, d: n.d, ang: Math.acos(Math.min(1, Math.abs(c))) };
        }
      }
    }
    if (!best) return;
    const h0 = hyp(r.vx, r.vz) || 1;
    r.vx += (best.side * best.uz) / best.t; r.vz += (-best.side * best.ux) / best.t;
    { const k = h0 / (hyp(r.vx, r.vz) || 1); r.vx *= k; r.vz *= k; }
    r.vy = best.vyNeed;
    r.heading = Math.atan2(r.vx, r.vz);
    if (r.air.target !== best.q.id) emit({ type: 'flight-capture', rail: best.q.id, t: +best.t.toFixed(2), miss: +best.d.toFixed(2) });
    r.air.target = best.q.id; r.air.cap = true; r.air.miss = best.d; r.air.ang = best.ang; r.air.loose = false;
    r.landing = predict(); r.landingAt = r.time;
  }

  function airMagnet(dt) {
    const hs = hyp(r.vx, r.vz) || 1;
    const ux = r.vx / hs, uz = r.vz / hs;
    let ax = 0, az = 0;
    if (PLAY?.airAim && (!r.air.target || (PRED && r.air.aimed)) && !r.air.off) airAim(ux, uz);
    if (PLAY?.flightAim && !r.air.target && !r.air.off) flightAim();
    if (PLAY?.flightCapture && (!r.air.target || r.air.cap) && !r.air.off) flightCapture();
    const tq = r.air.target ? RAIL_Q_BY_ID[r.air.target] : null;
    const pull = (q, sideOnly) => {
      // where the rider comes down to the rail's height, and how far that is from the rail
      let px = r.x, pz = r.z, T = 0;
      for (let k = 0; k < 2; k++) {
        const n = nearestOnRail(q, px, pz, _rn);
        T = timeToHeight(r.y, r.vy, n.y);
        if (!Number.isFinite(T)) return false;
        if (RAILS2.ON && T <= 0) return false; // (rails 2: the rider is already under the line it reads: the lock window decides, no pull from a nonsense time)
        px = r.x + r.vx * T; pz = r.z + r.vz * T;
      }
      const n = nearestOnRail(q, px, pz, _rn);
      const p = railAt(q, clamp(n.s, 0.6, Math.max(0.6, q.length - 0.6)), _ra);
      let ex = p.x - px, ez = p.z - pz;
      if (sideOnly) { const l = ex * uz - ez * ux; ex = l * uz; ez = -l * ux; }
      const d = hyp(ex, ez);
      const am = PLAY?.airMagnet;
      if (!sideOnly || d <= (am ? am.range : RAIL_MAGNET_RANGE)) {
        r.railEta = r.time + T; // the trick director sizes to the rail the magnet is pulling onto
        const T2 = Math.max(0.08, T);
        // rails 2: the pull onto the committed rail is not capped: it is sized to arrive exactly (a miss far past the commit distance keeps the cap)
        const exact = RAILS2.ON && q === tq && !sideOnly && d <= 2 * (PARAMS?.play?.railCommit ?? RAILS2.COMMIT);
        const a = exact ? (2 * d) / (T2 * T2) : Math.min(am ? am.accel : AIR.RAIL_MAGNET, (2 * d) / (T2 * T2));
        if (d > 1e-4) { ax += (ex / d) * a; az += (ez / d) * a; }
        return true;
      }
      return false;
    };
    if (tq) pull(tq, false);
    else if (!r.air.off && r.vy < 0 && r.landing && !r.landing.rail) {
      // the nearest rail around the landing that the rider is still above
      const cands = railsNear(r.landing.x, r.landing.z, _nearLand);
      let bq = null, bd = Infinity; // PARAMS.railNearest: of the rails the landing nearly meets, the magnet pulls toward the nearest, not the first in the list
      for (let qi = 0; qi < cands.length; qi++) {
        const q = cands[qi];
        if (q.id === r.air.exclude && r.time < r.excludeUntil) continue;
        const n = nearestOnRail(q, r.landing.x, r.landing.z, _rn);
        if (n.d > (PLAY?.airMagnet ? PLAY.airMagnet.range * 2 : RAIL_MAGNET_RANGE * 2) || r.y < n.y + 0.1) continue;
        const a = railAt(q, n.s, _ra), th = hyp(a.tx, a.tz) || 1;
        if (Math.abs(ux * a.tx + uz * a.tz) / th < Math.cos(AIR.RAIL_LOCK_ANGLE)) continue;
        if (PLAY && !PARAMS?.railNearest) { if (pull(q, true)) break; continue; } // (map 1, no play layer: the nearest wins too)
        if (n.d < bd) { bd = n.d; bq = q; }
      }
      if (bq) pull(bq, true);
    }
    r.vx += ax * dt; r.vz += az * dt;
    // a pull never slows the rider under the speed floor
    const h2 = hyp(r.vx, r.vz);
    if (h2 < RIDE.SPEED_MIN) { const k = RIDE.SPEED_MIN / Math.max(1e-6, h2); r.vx *= k; r.vz *= k; }
    // the armed ring (H1 or a world object's ring): pull toward its centre where the rider crosses its plane
    objects.magnet(r, dt);
  }

  const _ur = {};
  const CONTACT_CB = {
    smack: () => { r.stagger = COLLIDE.STAGGER; r.stats.smacks = (r.stats.smacks || 0) + 1; return tricks.smack(); },
    // collisions stage C6: a tap just before a BUMP or SMACK on a wall or trunk in the air is a WALL BONK (W5's rule)
    wallBonk: (id) => { const wb = jib.wallHit(r.time, { air: true, solid: id }); if (wb) tricks.touched(); return wb; },
    tapRecent: () => r.time - r.tapAt <= COLLIDE.TAP_BUFFER,
    // (PARAMS.play.underRail: an object (box or hull) whose underside is within `clear` m over the target rail, the rider within `side` m of the rail's line)
    underRail: PLAY?.underRail ? (c) => {
      const q = r.air.target ? RAIL_Q_BY_ID[r.air.target] : null;
      if (!q) return false;
      let y0 = c.box ? c.box.y0 : NaN;
      if (c.shape === 'hull' && c.planes) for (let i = 0; i < c.n; i++) if (c.planes[i * 4 + 1] < -0.99) { y0 = -c.planes[i * 4 + 3]; break; }
      if (!(y0 === y0)) return false;
      const n = nearestOnRail(q, r.x, r.z, _ur);
      return n.d <= PLAY.underRail.side && y0 - n.y <= PLAY.underRail.clear && y0 > n.y + 0.2;
    } : null,
  };
  /** The end of an air: a ceiling slide in progress ends with it. */
  function endContact() {
    if (r.contacts && r.contacts.slide) emit({ type: 'graze-end', id: r.contacts.slide.c.id, time: r.contacts.slide.t });
    if (r.contacts) r.contacts.slide = null;
    r.contact = null;
  }

  function airEvents(oz) {
    // bonks: passing close to a target in the air, once each per air
    for (const b of BONK_TARGETS) {
      if (r.bonked.has(b.id)) continue;
      const d = hyp(b.x - r.x, b.z - r.z) - b.r;
      if (d < SCORE.BONK_RANGE && r.y + 1.2 > b.y0 && r.y < b.y1 + 0.4) {
        r.bonked.add(b.id); r.stats.bonks++;
        const bt = jib.bonk(r.time); // trick depth W8: a tap inside BONK_TAP of it doubles it
        emit({ type: 'bonk', id: b.id, kind: b.kind, ...(bt.tapped ? { tapped: true } : {}) });
        if (bt.tapped) tricks.touched();
      }
    }
    // threading the armed ring (sim/objects.js)
    objects.thread(r, oz);
  }

  function stepAir(dt, input) {
    // make duck and pop never miss, rule A: the lift of a crouch read in the air. Just after an unpopped lip it is the late
    // pop (a tap's pop, for LAUNCH.LATE_POP_RELEASE); otherwise it is kept for the touchdown (stepRide, CROUCH.BUFFER_S)
    if (input.airRelease) {
      if (r.latePop && r.time - r.latePop.t <= LAUNCH.LATE_POP_RELEASE) input = { ...input, pop: true, releasePop: true };
      else { r.popBuf = r.time; ilog.note('airborne', 'kept for the touchdown'); }
    }
    const latePopWin = input.releasePop ? LAUNCH.LATE_POP_RELEASE : LAUNCH.LATE_POP;
    // air plan G1: the top of the air (while rising it is ahead; once falling it stays where it was)
    if (r.vy > 0 || r.airTop == null) r.airTop = r.airTime + Math.max(0, r.vy) / AIR.GRAVITY;
    // control review L1: a finger going down, or a grab let go, is a landing touch; inside the live ARM the first one
    // is the landing's, and it (and its tap at the lift) starts no shifty and no new grab
    // Throw and Hold: the left thumb lifting off a swiped or pressed grab lets it go, and is a landing touch as a grab let go is
    const stickUp = !!input.stickUp && !!tricks.state.latched && !!tricks.state.latched.held;
    const touch = !!input.land || (r.prevHold && !input.hold) || stickUp;
    r.prevHold = !!input.hold;
    if (LANDING.ON) {
      if (touch) { r.airTouches.push(r.time); r.lastAirTouch = r.time; }
      const lv = touch && r.landTouch === null && !r.landJam ? r.landView() : null;
      if (lv && lv.left <= lv.arm + 1e-9) {
        r.landTouch = r.time;
        tricks.release(); // air plan G1: the landing touch lets a latched grab go
      } else if (lv && BAR.RULES && lv.T >= BAR.MIN_AIR && !lv.hit && input.land) {
        // active-reload plan R2: a tap after the grab cut-off, before the pale LAND block. With a grab on (or no lime
        // block on this air) it is the landing tap, early: a jam (spent; the landing grades as with no touch)
        const pk = peakOf();
        if (pk && r.airTime >= pk.cut - 1e-9 && (tricks.state.latches > 0 || !pk.block)) {
          r.landJam = 'EARLY';
          tricks.release();
          emit({ type: 'land-jam', when: 'EARLY' });
        }
      }
      if (r.landTouch !== null || r.landJam) {
        if ((input.pop || input.tap || input.grabTap || input.still) && !input.flick && !(r.latePop && r.time - r.latePop.t <= latePopWin)) input = { ...input, pop: false, tap: false, grabTap: null, still: false };
        if (input.hold && !tricks.state.grabHeld && tricks.state.grabBlend === 0) input = { ...input, hold: false };
      }
    }
    if (stickUp) tricks.release();
    const target = clamp(input.steer || 0, -1, 1);
    r.steer += clamp(target - r.steer, -RIDE.STEER_FOLLOW * dt, RIDE.STEER_FOLLOW * dt);
    r.lean = RIDE.LEAN_MAX * r.steer * 0.5;
    // physics audit (RIDE-TEST.md 2 and 6): a tap read just after a kicker's lip, because the finger lifted there or the
    // kicker's knuckle threw the rider before the gold zone ended, is the PERFECT POP it was meant to be, not a shifty
    // pipe plan P1: a tap just after an unpopped lip pops it: the pop law's speed up, and the re-entry solved again
    const lw = r.lateWall;
    if (lw && r.time - lw.t > PIPE.LATE_POP) r.lateWall = null;
    else if (lw && (input.pop || input.tap || input.grabTap) && !input.flick) {
      r.lateWall = null;
      const U0 = lw.ws * lw.sin, U1 = wallPopUp(lw.g, lw.ws, false) * lw.sin;
      r.vy += (U1 - U0) * lw.ca;
      if (lw.drop > 0) { // a quarter: still come down REENTRY m inside the lip
        const ge = AIR.GRAVITY * lw.ca, vUp = r.vy / lw.ca;
        const T = (vUp + Math.sqrt(vUp * vUp + 2 * ge * lw.drop)) / ge, inward = PIPE.REENTRY / T;
        r.vx += lw.N[0] * (lw.inward - inward); r.vz += lw.N[1] * (lw.inward - inward);
      }
      r.air.popped = true; // (a late pop is a pop: hopOnLineOnly's neighbour rails take it)
      emit({ type: 'pop', perfect: false, zone: null, wall: lw.id, late: true });
      if (tricks.state.set) tricks.state.set.wallPop = true; // pipe plan P2: a late pop is still the pop point
      input = { ...input, pop: false, tap: false, grabTap: null };
      r.landing = predict(); r.landingAt = r.time; r.predictIn = AIR.PREDICT_EVERY;
    }
    // a swipe up just off an unpopped lip, out of a crouch, is the pop it was meant to be, not a backflip (coin, 8 Dec: down, up, right off
    // the lip turned into a backflip with no pop, and the spin waited behind it); a diagonal one pops into that spin
    // (only out of a crouch: the crouch says the swipe up was the pop; with none it is still a flip off the lip)
    const lateUp = !!(input.flick && input.flick.startsWith('up') && r.latePop && r.latePop.duck && r.time - r.latePop.t <= latePopWin);
    if (lateUp) input = { ...input, flick: input.flick === 'up' ? null : input.flick === 'up-left' ? 'left' : 'right' };
    if ((lateUp || ((input.pop || input.tap || input.grabTap) && !input.flick)) && r.latePop && r.time - r.latePop.t <= latePopWin) {
      input = { ...input, grabTap: null };
      const k = r.latePop.k;
      r.latePop = null;
      r.vy = popLaunch(r.vy, perfectPopUp(k), k, true, AIR.GRAVITY); // (phone test 3: by the kicker's size)
      const hs0 = hyp(r.vx, r.vz) || 1, f = clamp(hs0 * RIDE.PERFECT_POP_SPEED_MOUNTAIN, RIDE.SPEED_MIN, RIDE.SPEED_MAX) / hs0;
      r.vx *= f; r.vz *= f;
      if (r.air.kick) { r.air.target = null; r.air.kick = false; kickRailAim(); } // (the late pop re-aims at the rail ahead)
      planAssist(); // (and the landing assist plans the higher air again)
      r.air.popped = true; // (a late pop is a pop: hopOnLineOnly's neighbour rails take it)
      emit({ type: 'pop', perfect: true, zone: k.id, late: true });
      addMeter(BOOST.PER_PERFECT_POP);
      input = { ...input, pop: false, tap: false };
      r.landing = predict(); r.landingAt = r.time; r.predictIn = AIR.PREDICT_EVERY;
    }
    // tricks: re-predict on a gesture so the sizing uses the freshest air time
    if (input.flick || input.pop || input.tap) { r.landing = predict(); r.landingAt = r.time; r.predictIn = AIR.PREDICT_EVERY; }
    airMagnet(dt);
    // rails 2: on a hop onto a rail (no kicker under the take-off) the right thumb's swipe left or right is a quarter turn toward the rail, never a half-turn spin
    if (RAILS2.ON && (input.flick === 'left' || input.flick === 'right' || input.flick === 'up-left' || input.flick === 'up-right' || input.flick === 'down-left' || input.flick === 'down-right')) {
      const sg = input.flick.includes('left') ? -1 : 1;
      if (r.air.exit && !r.air.target) {
        // an air off a rail: a swipe inside 0.1 s of the take-off is the spin out; later ones add half turns (the board still lands square)
        if (r.railExit && !r.railExit.swiped && r.time - r.railExit.t <= RAILS2.LATE_OUT) { tricks.exitSpin(sg); r.railExit.swiped = true; }
        else tricks.exitMore(sg);
        input = { ...input, flick: null, wind: null };
      } else if (r.air.target && !r.air.off && !r.air.kick && !KICKER_BY_ID[r.takeoffFrom] && (input.flick === 'left' || input.flick === 'right')) {
        tricks.quarter(sg);
        input = { ...input, flick: null, wind: null };
      }
    }
    if (input.flick) tricks.flick(input.flick, airLeft());
    else if (input.pop || input.tap) tricks.tap(airLeft());
    if (input.wind) for (const ax of input.wind) tricks.wind(ax, airLeft()); // Throw and Hold: the winding thumb
    // air plan G1: a tap with a place latches that quarter's grab (from GRAB_FROM s after the take-off); near the top
    // of the air it is PEAKED
    // a grab asked for in the first GRAB_FROM s waits for it, not dropped (coin, 8 Dec: a grab swiped straight off the lip
    // did nothing); a newer one replaces it
    // (slice 2) the other thumb. With a grab on, its tap or still press is the second hand (tricks.grabTwo); while a
    // grab waits (grabWait) it is kept and goes on with it; with free hands the still press asks for the lawn dart
    // and its lift lets the stretch go
    const ts = tricks.state;
    if (input.throwMode) {
      const gt = input.grabTap;
      const other = (side) => !!gt && gt.stick === 'tap' && (gt.side || 'hold') !== (side || 'hold');
      // (two-thumb bot test) a throw-thumb tap just off a kicker's lip with no grab on or waiting: a pop that came late, not an INDY
      if (gt && gt.stick === 'tap' && gt.side === 'throw' && AIRFLOW.THROW_TAP_POP > 0 && !ts.latched && !r.grabWait && r.airTime <= AIRFLOW.THROW_TAP_POP + 1e-9 && KICKER_BY_ID[r.takeoffFrom]) {
        input = { ...input, grabTap: null };
      }
      if (ts.latched && (input.still || other(r.grabSide))) { if (tricks.grabTwo() && gt && gt.stick === 'tap') input = { ...input, grabTap: null }; }
      else if (!ts.latched && r.grabWait && (input.still || other(r.grabWait.side))) { r.twoWait = true; if (gt) input = { ...input, grabTap: null }; }
      else if (input.still) tricks.stretch(true);
      if (input.stillUp) tricks.stretch(false);
    }
    // (slice 2) a regrab: a grab asked inside REGRAB_GAP of the let-go waits for it too (the hand leaves the board first)
    const ready = r.airTime >= AIRFLOW.GRAB_FROM - 1e-9 && r.time - ts.letGoAt >= AIRFLOW.REGRAB_GAP - 1e-9;
    if (input.grabTap && !ready) { r.grabWait = input.grabTap; input = { ...input, grabTap: null }; }
    else if (!input.grabTap && r.grabWait && ready) { input = { ...input, grabTap: r.grabWait }; r.grabWait = null; }
    else if (input.grabTap) r.grabWait = null;
    if (input.grabTap && ready) {
      const pk = peakOf();
      // active-reload plan R2: judged at the finger's down (the tap lifts ~60 ms later); PERFECT GRAB in the lime block
      const at = r.time - r.lastAirTouch <= 0.4 ? r.airTime - (r.time - r.lastAirTouch) : r.airTime;
      // (slice 2) only the first grab of an air can be PERFECT
      const peaked = !ts.latches && !!pk && !!pk.block && at >= pk.block[0] - 1e-9 && at <= pk.block[1] + 1e-9;
      const late = BAR.RULES && pk && pk.T >= BAR.MIN_AIR && at > pk.cut + 1e-9;
      if (late && !ts.latches) {
        // after the cut-off there is no time to show a grab: a jam (the landing tap is still there); a thumb resting
        // down for the landing (the left stick's press) is not one
        if (input.grabTap.stick === 'press') { /* ignored: no grab, no jam */ } else if (!r.grabJam) { r.grabJam = true; emit({ type: 'grab-jam' }); }
      } else if (late) {
        // (slice 2) the cut-off covers the second grab too: no latch, the soft tick (a resting press: nothing)
        if (input.grabTap.stick !== 'press') emit({ type: 'trick-refused', why: 'grab' });
      } else if ((!AIRFLOW.GRAB_STRICT || peaked) && tricks.grabLatch(input.grabTap, { peaked, air: pk && pk.T ? pk.T : Infinity })) {
        r.grabSide = input.grabTap.side || 'hold';
        if (peaked && BAR.RULES) addMeter(BAR.PERFECT_GRAB_METER);
        if (r.twoWait) tricks.grabTwo();
      }
      r.twoWait = false;
    }
    // a ceiling slide holds the body as it is (inverted against the underside) until it ends (physics audit C.4)
    if (!r.contacts.slide) tricks.step(dt, { hold: !!input.hold, grab: grabFor(input), left: airLeft() });
    // sideways drift only: it turns the travel, it never adds speed (physics audit L3)
    const hs = hyp(r.vx, r.vz) || 1;
    const rx = r.vz / hs, rz = -r.vx / hs;
    r.vx += rx * AIR.STEER_ACCEL * r.steer * dt;
    r.vz += rz * AIR.STEER_ACCEL * r.steer * dt;
    { const k = hs / (hyp(r.vx, r.vz) || 1); r.vx *= k; r.vz *= k; }
    // PARAMS.airDrag (Three Lines, PLAN 6.3): horizontal air drag dv/dt = -k v^2 (k per metre, so no gravity scaling), solved exactly over the step;
    // nothing on the vertical. Null on every other map
    if (AIR_DRAG) { const f = 1 / (1 + AIR_DRAG * hs * dt); r.vx *= f; r.vz *= f; }
    // the landing assist: the horizontal speed eases toward the speed that keeps the touchdown on the landing
    { const v = assistNow(); if (v > 0 && hs > v) { const k = assistStep(hs, v, dt) / hs; r.vx *= k; r.vz *= k; } }
    const nvy = r.vy - AIR.GRAVITY * dt;
    let ny = r.y + (r.vy + nvy) * 0.5 * dt;
    r.vy = nvy;
    const ox = r.x, oz = r.z;
    let nx = ox + r.vx * dt, nz = oz + r.vz * dt, hit, along;
    { const ce = clampEdges(nx, nz); nx = ce[0]; nz = ce[1]; hit = ce[2]; along = ce[3]; }
    if (hit === 'x') {
      // slide along the edge (which may run at an angle now), never slower than the floor
      const tx = Math.sin(along), tz = Math.cos(along), v = r.vx * tx + r.vz * tz;
      const sp = Math.max(Math.abs(v), RIDE.SPEED_MIN) * (v < 0 ? -1 : 1);
      r.vx = tx * sp; r.vz = tz * sp;
    }
    if (hit === 'z') r.vz = 0;
    // kicker clusters: a member's side met in the air below its surface is a wall too (the side-wall rule): the
    // sideways part of the velocity goes, the rider flies on along the member and comes down beside it
    if (CLUSTER_Q.length) {
      const cw = clusterWall(ox, oz, nx, nz, ny);
      if (cw && cw[1]) {
        const h = ((cw[0] || cw[1]).rot || 0) * Math.PI / 180, dxm = Math.sin(h), dzm = Math.cos(h);
        const v = r.vx * dxm + r.vz * dzm;
        r.vx = dxm * v; r.vz = dzm * v;
        nx = ox + r.vx * dt; nz = oz + r.vz * dt;
        r.seamHit = r.time;
      }
    }
    // a box side met in the air: step up onto its top if nearly there (AIR_STEP_UP), else turn along the wall
    // keeping 85% of the speed, as on the ground, and fall beside it
    const s = solidAt(nx, nz);
    if (s && s.top !== undefined && ny < s.top && !solidAt(ox, oz)) {
      if (s.top - ny > AIR.STEP_UP && DEFLECT.LAW && DEFLECT.BOX_LAW) {
        // collisions stage C9: the side answers with the law in the air, as an object's does (sim/collide.js)
        const inX = ox >= s.px0 && ox <= s.px1;
        const fnx = inX ? 0 : ox < s.px0 ? -1 : 1, fnz = inX ? (oz < s.pz0 ? -1 : 1) : 0;
        airBoxHit(s, fnx, fnz);
        nx = r.x + r.vx * dt; nz = r.z + r.vz * dt;
        if (solidAt(nx, nz)) { nx = r.x; nz = r.z; }
      } else if (s.top - ny > AIR.STEP_UP) {
        const inX = ox >= s.px0 && ox <= s.px1; // crossed a z face: the wall runs along x
        // trick depth W5: a tap just before the hit is a WALL BONK: no speed lost, and a lift off the wall
        const wb = jib.wallHit(r.time, { air: true, solid: s.id });
        const hs0 = Math.max(RIDE.SPEED_MIN, hyp(r.vx, r.vz) * (wb ? 1 : RIDE.WALL_SPEED_MUL));
        if (wb) { r.vy = Math.max(r.vy, wb.vy); emit({ type: 'wall-tap', solid: s.id, air: true, points: wb.points }); tricks.touched(); }
        if (inX) {
          const sg = Math.abs(r.vx) > 0.2 * hs0 ? Math.sign(r.vx) : (ox - s.px0 < s.px1 - ox ? -1 : 1);
          nz = oz; r.vx = sg * hs0; r.vz = 0;
        } else {
          const sg = Math.abs(r.vz) > 0.2 * hs0 ? Math.sign(r.vz) : (oz - s.pz0 < s.pz1 - oz ? -1 : 1);
          nx = ox; r.vz = sg * hs0; r.vx = 0;
        }
        nx = r.x + r.vx * dt; nz = r.z + r.vz * dt;
        if (solidAt(nx, nz)) { nx = r.x; nz = r.z; }
        emit({ type: 'wall', solid: s.id, air: true });
      } else ny = s.top;
    }
    r.x = nx; r.z = nz; r.y = ny;
    r.heading = Math.atan2(r.vx, r.vz);
    r.airTime += dt;
    airEvents(oz);
    // physics audit C.4: the body against the park's colliders (taps, slides, wire taps, close calls, smacks)
    if (input.pop || input.tap) {
      r.tapAt = r.time;
      // PARAMS.tapRailInAir: a tap in the air picks the neighbour rail ahead (its line within reach of the flight), as a pop for it would (hopOnLineOnly)
      if (PARAMS?.tapRailInAir && HOP_ALT_TAP && !r.air.popped && !r.air.target) for (const ahead of [0.6, 1.5, 2.5, 3.5]) { const ck = railCatch({ below: 0.8, side: 1, ahead, angle: 30 * Math.PI / 180 }); if (ck) { r.air.target = ck.q.id; r.air.loose = true; break; } }
      const bt = jib.tap(r.time); // a tap just after a bonk taps it (W8); else remembered for a wall bonk (W5)
      if (bt && bt.type === 'bonk-tap') { emit({ type: 'bonk-tapped' }); tricks.touched(); }
    }
    r.dt = dt;
    // 540 INDY (PARAMS.play.railCatch): a rail whose start sits on a body (ST1's rail box under RL05 / RL06) is caught from up to `below` m under its top, `ahead` m before the body's face meets the rider,
    // so a rider who comes off the deck a little low rides the rail instead of smacking the box's end. Checked before the contacts; nothing else changes.
    if (PLAY?.railCatch && r.vy <= 0 && !r.air.off) { const ck = railCatch(PLAY.railCatch); if (ck) { startGrind(ck.q, ck.s, ck.dir, 'air'); return; } }
    if (airContacts(r, tricks.view(), emit, CONTACT_CB).length) r.heading = Math.atan2(r.vx, r.vz);
    const lk = railLock(r.x, r.y, r.z, r.vx, r.vy, r.vz, RAILS2.ON ? railsOpts() : { ...r.air, exclude: r.time < r.excludeUntil ? r.air.exclude : null });
    // PARAMS.hopOnLineOnly: a neighbour rail the flight passes is locked onto only when it was chosen (a pop off the lip, or a tap's hop-on aimed at it)
    const altSkip = lk && HOP_ALT_TAP && HOP_ALT_TAP.has(lk.q.id) && !r.air.popped && r.air.target !== lk.q.id;
    if (lk && !altSkip) { startGrind(lk.q, lk.s, lk.dir, r.air.target === lk.q.id ? 'aimed' : 'air'); return; }
    r.predictIn -= dt;
    if (r.predictIn <= 0) { r.landing = predict(); r.landingAt = r.time; r.predictIn = AIR.PREDICT_EVERY; }
    // control review L1: the ring's own touchdown, predicted every step near the end (it never sizes a trick)
    if (LANDING.ON && airLeft() < LANDING.REPREDICT) {
      const p = predict();
      const left = r.railEta > r.time ? Math.min(p.time, r.railEta - r.time) : p.time;
      r.landFine = { time: left, at: r.time, x: p.x, z: p.z };
    }
    const g = groundAt(r.x, r.z);
    // PARAMS.lipCarry (Three Lines): a take-off at a kicker's knee (the pack's launch point sits 0.75 to 1.5 m before the lip) that meets the rest of its own
    // ramp within lipCarry s is carried up over it, not landed: a landing there threw the pop away (the rider rolled off the lip again with no pop; the
    // connection pass: 3 in 20 pops at Peak's Jump Takeoff 03 Small (1) flew under the fallen tree that way)
    if (r.y <= g && LIP_CARRY && r.airTime < LIP_CARRY && r.vy > -1 && KICKER_BY_ID[r.takeoffFrom] && kickerAt(r.x, r.z) === r.takeoffFrom) r.y = g;
    else if (r.y <= g) land(g);
  }

  // S3: the snowmobile tow (sim/sled.js; Glacier only, PARAMS.sled). `r.sled` always exists (inert where the map has none).
  const sled = createSled(r, {
    emit, takeoff: (vy, kind) => takeoff(vy, kind), kickerAt, govZoneAt, clampEdges: (x, z) => clampEdges(x, z), blockSolids: (a, b, c, d, e) => blockSolids(a, b, c, d, e),
    onSolid: () => { const sl = solidAt(r.x, r.z); return !!(sl && groundAt(r.x, r.z) > snowAt(r.x, r.z) + 0.3) || !!shapeInfo(r.x, r.z).kind; }, // (a box top, a pipe floor, a shape)
  });
  r.sledSim = sled;

  r.step = (dt, input = {}) => {
    const ox = r.x, oy = r.y, oz = r.z, ev0 = r.events.length;
    if (ROOF_STEP !== null) setRoofRef(oy + ROOF_STEP); // E6 (PARAMS.meshRoofs): a roof's top is ground only up to the feet plus a step: the rider passes beneath a roof above its head
    r.time += dt;
    tricks.state.throw = !!input.throwMode; // Throw and Hold (the autopilot passes none: the title ride is as before)
    r.burstT = Math.max(0, r.burstT - dt);
    r.stagger = Math.max(0, r.stagger - dt);
    if (input.boost) burst();
    input = landingTouch(input);
    r.input = input; // trick depth: the stance at a rail lock reads the finger
    sled.tick(dt, input);
    if (r.mode === MODE.AIR) stepAir(dt, input);
    else if (r.mode === MODE.GRIND) { if (r.grind.kind === 'tow') stepTow(dt, input); else if (r.grind.kind === 'sled') sled.stepTow(dt, input); else stepRail(dt, input); }
    else stepRide(dt, input);
    if (r.mode !== MODE.GRIND) r.railZone = false;
    r.speedNow = r.mode === MODE.AIR ? hyp(r.vx, r.vz) : r.speed;
    r.stats.minSpeed = Math.min(r.stats.minSpeed, r.speedNow);
    objects.step(r, ox, oy, oz, ev0); // world objects' sensors (sim/objects.js): events only
    touches.step(r);
    r.run.top = Math.max(r.run.top, r.speedNow);
    finishAndLift();

    // stuck guard: too slow for 1 s, or an invalid position, or under the ground
    // a grinding rider is held to its rail, which may lie under a roof top (a panel or box roof beside the line, the D19 blend below it): on a map with roofs the 'under the ground' test uses the snow only
    const g = HAS_ROOFS && r.mode === MODE.GRIND ? snowAt(r.x, r.z) : groundAt(r.x, r.z);
    const [lx, rx] = limitsAt(r.z);
    const valid = Number.isFinite(r.x + r.y + r.z + r.heading + r.speed)
      && r.x >= lx - 0.01 && r.x <= rx + 0.01 && r.z >= PARK.PZ_MIN - 0.01 && r.z <= PARK.PZ_MAX + 0.01
      && r.y >= g - 0.3;
    if (!valid) { r.stats.invalid++; respawn('invalid'); return; }
    r.stuckT = r.speedNow < RIDE.STUCK_SPEED ? r.stuckT + dt : 0;
    if (r.stuckT >= RIDE.STUCK_TIME) { respawn('stuck'); return; }
    // displacement guard (a map that sets it: a rider pinned on a wall keeps its speed): under `dist` m in `time` s on the ground
    const sd = PARAMS?.stuckDisplacement;
    if (sd) {
      if (r.mode !== MODE.RIDE) r.dispT = 0;
      else {
        if (!(r.dispT > 0)) { r.dispT = dt; r.dispX = r.x; r.dispZ = r.z; }
        else if ((r.dispT += dt) >= sd.time) {
          const moved = hyp(r.x - r.dispX, r.z - r.dispZ);
          r.dispT = 0;
          if (moved < sd.dist) { respawn('stuck'); return; }
        }
      }
    }
    // slow push: under SLOW_PUSH_SPEED for SLOW_PUSH_TIME (and not stuck): push until back at the floor
    r.slowT = r.mode === MODE.RIDE && r.speedNow < RIDE.SLOW_PUSH_SPEED ? r.slowT + dt : 0;
    if (r.slowT >= RIDE.SLOW_PUSH_TIME) r.pushing = true;
    if (r.pushing && (r.mode !== MODE.RIDE || r.speed >= RIDE.FLOOR)) r.pushing = false;
  };

  r.speedKmh = () => r.speedNow / KMH;
  r.respawn = respawn;
  return r;
}
