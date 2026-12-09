// The mountain's height function (docs-plan/PLAN-v2.md, section 2). Pure: no three.js, no DOM.
//
//   profileAt(px, pz)   the long profile: the main lane, blended with the ridge and trough lanes
//   lateralAt(px, pz)   the cross-section: valley, edge banks, flanks outside the edges
//   terraformAt(px, pz) spurs, gullies, pads, the bowl, rollers (may be negative)
//   baseAt(px, pz)      profile + lateral + terraform (the surface rail and box heights refer to)
//   shapesAt(px, pz)    built snow shapes: kickers, ramps, mounds, spines, quarters, banks (the highest one)
//   snowAt(px, pz)      base + shapes + noise (the small noise fades out within 3 m of a feature)
//   groundAt(px, pz)    the higher of the snow and any solid top under the point (boxes, stairs)
//   limitsAt(pz)        the left and right hard edges, [left, right]
//   surfaceAt(px, pz)   'groomed', 'powder' or 'fast'
//
// Everything that loops over features looks only at the 16 m bin along pz that holds the point.
import {
  kickerSpan, LANES, LANE_WEIGHTS, SHOULDER, REAR, LIMIT_KEYS, GROUND, TERRAFORM, PAD_RIM, SURFACES, SURFACE_MAP, GARDEN,
  KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, BOXES, STAIRS, HEIGHTFIELD, PROFILES, MESH_SURFACES, PATCH_SURFACES, STAMP_SURFACES, BIN_RANGE, FIELD_RANGE, ROOFS,
} from './layout.js';
import { makeProfile, profileAddAt, topAt } from './profileShape.js';
import { meshAddAt, meshTopAt } from './meshSurface.js';
import { patchAddAt, patchTopAt } from './heightPatch.js';
import { SHAPES as SHAPE_CFG } from '../config.js';
import { SKINS } from './layout/identity.js';
import { FOOTPRINTS, distanceTo, footprintBounds, quarterExtent, rotFrame, toLocal, toWorldFrame } from './footprints.js';
import { hyp } from '../sim/hyp.js';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth01 = (t) => { const x = t < 0 ? 0 : t > 1 ? 1 : t; return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------------------------------------------------
// Lanes: knots joined straight at the stated slope between shoulder points SHOULDER m inside each end of every
// segment, rounded across each knot with cubic Hermite pieces. The tangent at a knot is the mean of the two
// segment slopes (0 at the ends and wherever a level segment meets a slope), so a lane passes exactly through
// every knot, is straight between shoulders and is C1 everywhere. Counter-slopes are allowed.
// ---------------------------------------------------------------------------------------------------------
function buildLane(knots) {
  const x = [], y = [], m = [];
  const n = knots.length;
  const seg = (i) => (knots[i + 1][1] - knots[i][1]) / (knots[i + 1][0] - knots[i][0]);
  for (let i = 0; i < n; i++) {
    const s0 = i > 0 ? seg(i - 1) : 0, s1 = i < n - 1 ? seg(i) : 0;
    x.push(knots[i][0]); y.push(knots[i][1]);
    m.push(i === 0 || i === n - 1 || s0 === 0 || s1 === 0 ? 0 : (s0 + s1) / 2);
    if (i < n - 1) {
      const h = knots[i + 1][0] - knots[i][0], s = Math.min(SHOULDER, h / 4);
      for (const f of [s / h, 1 - s / h]) { x.push(knots[i][0] + f * h); y.push(knots[i][1] + f * (knots[i + 1][1] - knots[i][1])); m.push(s1); }
    }
  }
  return { x: Float64Array.from(x), y: Float64Array.from(y), m: Float64Array.from(m), n: x.length };
}

/** Height of a lane at pz (level before the first knot and after the last). */
export function laneY(L, pz) {
  const X = L.x, n = L.n;
  if (pz <= X[0]) return L.y[0];
  if (pz >= X[n - 1]) return L.y[n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (X[mid] <= pz) lo = mid; else hi = mid; }
  const h = X[hi] - X[lo], t = (pz - X[lo]) / h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * L.y[lo] + (t3 - 2 * t2 + t) * h * L.m[lo] + (-2 * t3 + 3 * t2) * L.y[hi] + (t3 - t2) * h * L.m[hi];
}

const MAIN = buildLane(LANES.main), RIDGE = buildLane(LANES.ridge), TROUGH = buildLane(LANES.trough);
export const LANE = { main: MAIN, ridge: RIDGE, trough: TROUGH };
// pz ranges where the lanes differ from the main lane (their own knots plus the rounding at the shared knots)
const RIDGE_TO = 150 + SHOULDER + 1;
const TROUGH_FROM = 900 - SHOULDER - 1, TROUGH_TO = 1620 + SHOULDER + 1;

/** Weight of the ridge lane at px (1 on the crest, smoothstep to 0 at the sides). */
export function ridgeWeight(px) {
  const a = Math.abs(px), W = LANE_WEIGHTS.ridge;
  return a <= W.inner ? 1 : a >= W.outer ? 0 : 1 - smooth01((a - W.inner) / (W.outer - W.inner));
}
/** Weight of the trough lane at px (1 at px <= -45, 0 at px >= -25). */
export function troughWeight(px) {
  const W = LANE_WEIGHTS.trough;
  return px <= W.full ? 1 : px >= W.none ? 0 : 1 - smooth01((px - W.full) / (W.none - W.full));
}

// Behind the summit the ground falls at 30 degrees for 150 m, the slope eased in and out over REAR.ROUND m.
const TAN_REAR = Math.tan(REAR.SLOPE * DEG);
function rearFall(t) {
  const R = REAR.ROUND, Lr = REAR.LENGTH;
  if (t <= 0) return 0;
  if (t <= R) return TAN_REAR * t * t / (2 * R);
  if (t <= Lr) return TAN_REAR * (R / 2 + (t - R));
  if (t <= Lr + R) { const u = t - Lr; return TAN_REAR * (R / 2 + (Lr - R) + u - u * u / (2 * R)); }
  return TAN_REAR * Lr;
}

/** The long profile at (px, pz): main lane, ridge lane on the crest, trough lane on the left of the Fork. */
export function profileAt(px, pz) {
  if (pz < REAR.FROM) return profileAt(px, REAR.FROM) - rearFall(REAR.FROM - pz);
  let y = laneY(MAIN, pz);
  if (pz < RIDGE_TO) { const w = ridgeWeight(px); if (w > 0) y += w * (laneY(RIDGE, pz) - y); }
  else if (pz > TROUGH_FROM && pz < TROUGH_TO) { const w = troughWeight(px); if (w > 0) y += w * (laneY(TROUGH, pz) - y); }
  return y;
}

// ---------------------------------------------------------------------------------------------------------
// Edges and the cross-section
// ---------------------------------------------------------------------------------------------------------
const LIM_L = buildLane(LIMIT_KEYS.pz.map((z, i) => [z, LIMIT_KEYS.left[i]]));
const LIM_R = buildLane(LIMIT_KEYS.pz.map((z, i) => [z, LIMIT_KEYS.right[i]]));
const _lim = [0, 0];
/** The hard edges at pz: [left (negative px), right]. Linear between the plan's keys, rounded at each key. */
export function limitsAt(pz, out = _lim) {
  out[0] = laneY(LIM_L, pz); out[1] = laneY(LIM_R, pz);
  return out;
}
/** Is (px, pz) inside the rideable mountain? */
export function insideLimits(px, pz, margin = 0) {
  if (pz < LIMIT_KEYS.pz[0] - margin || pz > LIMIT_KEYS.pz[LIMIT_KEYS.pz.length - 1] + margin) return false;
  const l = laneY(LIM_L, pz), r = laneY(LIM_R, pz);
  return px >= l - margin && px <= r + margin;
}

// smooth (C1) interpolation through [pz, v] keys, level beyond the ends
function smoothKeys(keys) {
  return (pz) => {
    if (pz <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (pz <= keys[i][0]) {
        const [z0, v0] = keys[i - 1], [z1, v1] = keys[i];
        return v0 + (v1 - v0) * smooth01((pz - z0) / (z1 - z0));
      }
    }
    return keys[keys.length - 1][1];
  };
}
export const valleyK = smoothKeys(GROUND.VALLEY);
export const flankF = smoothKeys(GROUND.FLANK);

// quadratic k d^2 inside, easing off past `limit` with the same slope (scenery banks), C1 at the join
function easedQuad(d, k, limit) {
  if (d <= 0) return 0;
  if (d <= limit) return k * d * d;
  const v = k * limit * limit, s = 2 * k * limit, tau = GROUND.BANK_TAU;
  return v + s * tau * (1 - Math.exp(-(d - limit) / tau));
}

/** The lateral term: the valley, the edge banks and (outside the edges) the flanks. */
export function lateralAt(px, pz, lim = limitsAt(pz)) {
  const a = Math.abs(px);
  const L = px >= 0 ? lim[1] : -lim[0];
  const k = valleyK(pz);
  const inside = GROUND.EDGE_INSIDE;
  const edge = easedQuad(a - (L - inside), GROUND.EDGE_K, inside);
  if (a <= L) return k * a * a + edge;
  const d = a - L, tau = GROUND.BANK_TAU;
  const valley = k * L * L + 2 * k * L * tau * (1 - Math.exp(-d / tau));
  const flank = flankF(pz) * (1 - Math.exp(-d / GROUND.FLANK_TAU)) * smooth01(d / GROUND.FLANK_EASE);
  return valley + edge + flank;
}

// ---------------------------------------------------------------------------------------------------------
// Bins: features sorted into 16 m bins along pz (footprint plus 2 m)
// ---------------------------------------------------------------------------------------------------------
// (a map with a wider, longer play area names its range: the Glacier's BIN_RANGE; map 1 keeps -64 to 2432)
export const BIN = { SIZE: 16, Z0: BIN_RANGE ? BIN_RANGE[0] : -64, Z1: BIN_RANGE ? BIN_RANGE[1] : 2432 };
BIN.N = Math.ceil((BIN.Z1 - BIN.Z0) / BIN.SIZE);
const binIndex = (pz) => { const i = Math.floor((pz - BIN.Z0) / BIN.SIZE); return i < 0 || i >= BIN.N ? -1 : i; };
function makeBins() { return Array.from({ length: BIN.N }, () => []); }
function addToBins(bins, item, pz0, pz1, margin = 2) {
  const a = Math.max(0, Math.floor((pz0 - margin - BIN.Z0) / BIN.SIZE)), b = Math.min(BIN.N - 1, Math.floor((pz1 + margin - BIN.Z0) / BIN.SIZE));
  for (let i = a; i <= b; i++) bins[i].push(item);
}
const EMPTY = [];
/** The bin list of a kind ('shapes', 'terraform', 'solids') for the point's pz. */
export function binAt(bins, pz) { const i = binIndex(pz); return i < 0 ? EMPTY : bins[i]; }

// ---- terraform ----
function centripetal(p0, p1, p2, p3, t) {
  const d = (u, v) => Math.pow(hyp(v[0] - u[0], v[1] - u[1]) || 1e-6, 0.5);
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const tt = t1 + (t2 - t1) * t;
  const out = [];
  for (let k = 0; k < 3; k++) {
    const A1 = (t1 - tt) / (t1 - t0) * p0[k] + (tt - t0) / (t1 - t0) * p1[k];
    const A2 = (t2 - tt) / (t2 - t1) * p1[k] + (tt - t1) / (t2 - t1) * p2[k];
    const A3 = (t3 - tt) / (t3 - t2) * p2[k] + (tt - t2) / (t3 - t2) * p3[k];
    const B1 = (t2 - tt) / (t2 - t0) * A1 + (tt - t0) / (t2 - t0) * A2;
    const B2 = (t3 - tt) / (t3 - t1) * A2 + (tt - t1) / (t3 - t1) * A3;
    out.push((t2 - tt) / (t2 - t1) * B1 + (tt - t1) / (t2 - t1) * B2);
  }
  return out;
}
/** A ridge's centre line as a smooth curve (centripetal Catmull-Rom through its points, h included), every ~1 m. */
function ridgeCurve(pts) {
  const n = pts.length;
  const ext = (i) => {
    if (i >= 0 && i < n) return pts[i];
    const a = i < 0 ? pts[0] : pts[n - 1], b = i < 0 ? pts[1] : pts[n - 2];
    return [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
  };
  const xs = [], zs = [], hs = [];
  for (let i = 0; i < n - 1; i++) {
    const m = Math.max(2, Math.ceil(hyp(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])));
    for (let j = 0; j < m; j++) { const p = centripetal(ext(i - 1), pts[i], pts[i + 1], ext(i + 2), j / m); xs.push(p[0]); zs.push(p[1]); hs.push(p[2]); }
  }
  xs.push(pts[n - 1][0]); zs.push(pts[n - 1][1]); hs.push(pts[n - 1][2]);
  // each sample's share of the curve length (half of each neighbouring step)
  const ls = new Float64Array(xs.length);
  for (let i = 0; i + 1 < xs.length; i++) { const l = hyp(xs[i + 1] - xs[i], zs[i + 1] - zs[i]) / 2; ls[i] += l; ls[i + 1] += l; }
  return { xs: Float64Array.from(xs), zs: Float64Array.from(zs), hs: Float64Array.from(hs), ls };
}

const T_RIDGE = 1, T_PAD = 2, T_BOWL = 3, T_ROLLER = 4, T_LEVEL = 5;
const TERRA = TERRAFORM.map((t) => {
  if (t.kind === 'ridge') {
    const c = ridgeCurve(t.pts);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < c.xs.length; i++) { x0 = Math.min(x0, c.xs[i]); x1 = Math.max(x1, c.xs[i]); z0 = Math.min(z0, c.zs[i]); z1 = Math.max(z1, c.zs[i]); }
    return { t, type: T_RIDGE, ...c, hw: t.hw, x0: x0 - t.hw, x1: x1 + t.hw, z0: z0 - t.hw, z1: z1 + t.hw };
  }
  if (t.kind === 'pad') return { t, type: T_PAD, x0: t.px0 - PAD_RIM, x1: t.px1 + PAD_RIM, z0: t.pz0 - PAD_RIM, z1: t.pz1, target: null };
  if (t.kind === 'level') return { t, type: T_LEVEL, x0: t.px0 - PAD_RIM, x1: t.px1 + PAD_RIM, z0: t.pz0 - PAD_RIM, z1: t.pz1 + PAD_RIM, cx: (t.px0 + t.px1) / 2 };
  if (t.kind === 'bowl') return { t, type: T_BOWL, cx: t.c[0], cz: t.c[1], r: t.r, d: t.depth, x0: t.c[0] - t.r, x1: t.c[0] + t.r, z0: t.c[1] - t.r, z1: t.c[1] + t.r };
  return { t, type: T_ROLLER, cx: t.c[0], cz: t.c[1], a: t.a, b: t.b, H: t.H, x0: t.c[0] - t.a, x1: t.c[0] + t.a, z0: t.c[1] - t.b, z1: t.c[1] + t.b };
});
const TERRA_BINS = makeBins();
for (const o of TERRA) addToBins(TERRA_BINS, o, o.z0, o.z1, 0);
// a pad is levelled to the profile and cross-section at the centre of its uphill edge (plus h)
for (const o of TERRA) if (o.type === T_PAD) { const cx = (o.t.px0 + o.t.px1) / 2; o.target = profileAt(cx, o.t.pz0) + lateralAt(cx, o.t.pz0) + (o.t.h || 0); }

// A ridge's distance is the nearest distance to its curve, measured smoothly: the curve's samples are summed as
// Gaussians of width RIDGE_SIGMA, which for a straight run gives exactly exp(-d^2 / 2 sigma^2) times
// sqrt(2 pi) sigma. Solving that for d is the true distance along straight runs and a rounded one where the
// nearest point would jump across a bend (the plain nearest distance has a crease there, and the slope breaks).
// h(s) is averaged with the same weights.
const RIDGE_SIGMA = 3;
const RIDGE_NORM = Math.sqrt(2 * Math.PI) * RIDGE_SIGMA, RIDGE_REACH = 4 * RIDGE_SIGMA;
function ridgeAt(o, px, pz) {
  const xs = o.xs, zs = o.zs, hs = o.hs, ls = o.ls, n = xs.length, inv = 1 / (2 * RIDGE_SIGMA * RIDGE_SIGMA);
  const zr = o.hw + RIDGE_REACH;
  let sw = 0, sh = 0;
  for (let i = 0; i < n; i++) {
    const dz = zs[i] - pz;
    if (dz < -zr || dz > zr) continue;
    const dx = xs[i] - px, d2 = dx * dx + dz * dz;
    if (d2 > zr * zr) continue;
    const w = ls[i] * Math.exp(-d2 * inv);
    sw += w; sh += w * hs[i];
  }
  if (sw <= 1e-12) return 0;
  const d2 = Math.max(0, -2 * RIDGE_SIGMA * RIDGE_SIGMA * Math.log(sw / RIDGE_NORM));
  if (d2 >= o.hw * o.hw) return 0;
  const c = Math.cos((Math.PI / 2) * Math.sqrt(d2) / o.hw);
  return (sh / sw) * c * c;
}

/** Sum of the terraform shapes at a point. `pl` is profile + lateral there (pads level against it). */
export function terraformAt(px, pz, pl = null) {
  const list = binAt(TERRA_BINS, pz);
  let h = 0;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (px < o.x0 || px > o.x1 || pz < o.z0 || pz > o.z1) continue;
    if (o.type === T_RIDGE) h += ridgeAt(o, px, pz);
    else if (o.type === T_ROLLER) {
      const u = (px - o.cx) / o.a, v = (pz - o.cz) / o.b, e = Math.sqrt(u * u + v * v);
      if (e < 1) { const c = Math.cos((Math.PI / 2) * e); h += o.H * c * c; }
    } else if (o.type === T_BOWL) {
      const e = hyp(px - o.cx, pz - o.cz) / o.r;
      if (e < 1) { const c = Math.cos((Math.PI / 2) * e); h -= o.d * c * c; }
    } else if (o.type === T_LEVEL) {
      // pipe plan P5: level across. The profile and cross-section of the centre line at this pz, so the strip
      // keeps its fall along the lane and loses its cross fall
      const t = o.t;
      const ds = px < t.px0 ? t.px0 - px : px > t.px1 ? px - t.px1 : 0;
      const du = pz < t.pz0 ? t.pz0 - pz : pz > t.pz1 ? pz - t.pz1 : 0;
      const w = (1 - smooth01(ds / PAD_RIM)) * (1 - smooth01(du / PAD_RIM));
      if (w > 0) h += (profileAt(o.cx, pz) + lateralAt(o.cx, pz) - (pl === null ? profileAt(px, pz) + lateralAt(px, pz) : pl)) * w;
    } else {
      const t = o.t;
      const ds = px < t.px0 ? t.px0 - px : px > t.px1 ? px - t.px1 : 0;
      const du = pz < t.pz0 ? t.pz0 - pz : 0;
      const w = (1 - smooth01(ds / PAD_RIM)) * (1 - smooth01(du / PAD_RIM));
      if (w > 0) h += (o.target - (pl === null ? profileAt(px, pz) + lateralAt(px, pz) : pl)) * w;
    }
  }
  return h;
}

/** Base snow: profile, cross-section and terraform. On a map with a HEIGHTFIELD (the Glacier) it is the real terrain, and
 *  nothing else: no lane, valley, terraform or noise (glacier-faithful PLAN 7.1). */
export function baseAt(px, pz) {
  if (HEIGHTFIELD) return HEIGHTFIELD.at(px, pz);
  const pl = profileAt(px, pz) + lateralAt(px, pz);
  return pl + terraformAt(px, pz, pl);
}

// ---------------------------------------------------------------------------------------------------------
// Boxes
// ---------------------------------------------------------------------------------------------------------
const BOX_BY_ID = Object.fromEntries(BOXES.map((b) => [b.id, b]));
const _boxTop = new Map();
/** World height of a box's level top: H above the base snow at its uphill edge (centre px). */
export function boxTop(idOrBox) {
  const b = typeof idOrBox === 'string' ? BOX_BY_ID[idOrBox] : idOrBox;
  if (!_boxTop.has(b.id)) _boxTop.set(b.id, baseAt(b.c[0], b.c[1] - b.sz / 2) + b.H);
  return _boxTop.get(b.id);
}
export function boxBounds(b) {
  return { px0: b.c[0] - b.sx / 2, px1: b.c[0] + b.sx / 2, pz0: b.c[1] - b.sz / 2, pz1: b.c[1] + b.sz / 2 };
}

// ---------------------------------------------------------------------------------------------------------
// Snow shapes
// ---------------------------------------------------------------------------------------------------------
/** Kicker profile f(u) on 0..1 with f(0)=0, f'(0)=0, f(1)=1 and f'(1)=k (k = tan(lip) * L / H). */
function kickerCurve(u, k) {
  const a = 3 - k, b = k - 2;
  return a * u * u + b * u * u * u;
}
export function kickerLipPz(k) { return kickerSpan(k).lip; }

function sideFall(px, cx, halfW, fall = GROUND.SHAPE_SIDE_FALL) {
  const d = Math.abs(px - cx) - halfW;
  return d <= 0 ? 1 : 1 - smooth01(d / fall);
}

const S_KICKER = 1, S_RAMP = 2, S_MOUND = 3, S_SPINE = 4, S_QUARTER = 5, S_PROFILE = 6, S_MESH = 7, S_PATCH = 8;
const KIND_NAME = { [S_KICKER]: 'kicker', [S_RAMP]: 'ramp', [S_MOUND]: 'mound', [S_SPINE]: 'spine', [S_QUARTER]: 'quarter', [S_PROFILE]: 'profile', [S_MESH]: 'mesh', [S_PATCH]: 'patch' };
const _loc = [0, 0];

function makeKicker(k) {
  const fr = k.rot ? rotFrame(k) : null;
  const { z0, lip } = kickerSpan(k);
  // the lip angle is from the horizontal, so the shape adds the fall of the hill under the lip (along the kicker)
  const a = fr ? toWorldFrame(fr, k.c[0], lip - 0.5) : [k.c[0], lip - 0.5];
  const b = fr ? toWorldFrame(fr, k.c[0], lip + 0.5) : [k.c[0], lip + 0.5];
  const fall = profileAt(a[0], a[1]) - profileAt(b[0], b[1]);
  const kk = (Math.tan(k.lip * DEG) + fall) * k.L / k.H;
  const knuckle = k.knuckle ?? 1.0;
  const end = k.deck ? lip + k.deck + 6 : lip + k.H;
  // zone themes Z3a: a natural-skin kicker's outer edges fall away over SKINS.natural.sideFall m (a drift, not a
  // cut block); its seam edges stay as they are
  const skinFall = k.skin ? SKINS[k.skin]?.sideFall : null;
  const sideW = skinFall || (k.zone === 'garden' ? GROUND.SHAPE_SIDE_FALL : SHAPE_CFG.KICKER_SIDE_FALL); // fidelity: crisp sides
  // a cluster member (layout/field.js cluster) has no side fall on an edge it shares with a neighbour: each member
  // owns its strip, so neighbours of different heights meet at a vertical wall (the video's side walls), no bleed
  return { f: k, kind: S_KICKER, fr, z0, lip, end, kk, knuckle, half: k.W / 2, cx: k.c[0], sideW, seamL: !!k.seamL, seamR: !!k.seamR };
}
function kickerAt(o, px, pz) {
  let u = px, v = pz;
  if (o.fr) { toLocal(o.fr, px, pz, _loc); u = _loc[0]; v = _loc[1]; }
  if (v < o.z0 || v > o.end) return 0;
  const du = u - o.cx;
  const side = du < -o.half && o.seamL ? 0 : du > o.half && o.seamR ? 0 : sideFall(u, o.cx, o.half, o.sideW);
  if (side <= 0) return 0;
  const k = o.f;
  if (v <= o.lip) return k.H * kickerCurve((v - o.z0) / k.L, o.kk) * side;
  if (k.deck) {
    const top = k.H - o.knuckle;
    if (v <= o.lip + k.deck) return top * side;
    return Math.max(0, top * (1 - (v - o.lip - k.deck) / 6)) * side;
  }
  return Math.max(0, k.H - (v - o.lip)) * side; // 45 degree back face
}

function rampEnd(v, px, pz) {
  if (typeof v === 'number') return v;
  return boxTop(v.slice(4)) - baseAt(px, pz);
}
function rampAt(r, px, pz) {
  const back = r.backFace && typeof r.h1 === 'number' ? r.h1 : 0;
  if (pz < r.pz0 || pz > r.pz1 + back) return 0;
  const side = sideFall(px, r.px, r.W / 2, 0.6);
  if (side <= 0) return 0;
  if (pz > r.pz1) return Math.max(0, r.h1 - (pz - r.pz1)) * side;
  const h0 = rampEnd(r.h0, px, r.pz0), h1 = rampEnd(r.h1, px, r.pz1);
  const t = (pz - r.pz0) / (r.pz1 - r.pz0);
  return (h0 + (h1 - h0) * t) * side;
}

function moundAt(m, px, pz) {
  if (pz < m.pz0 || pz > m.pz1) return 0;
  const half = m.W / 2;
  const d = Math.abs(px - m.px);
  if (d >= half) return 0;
  const side = 1 - smooth01((d - (half - 2)) / 2);
  let h;
  if (pz <= m.peakPz) h = m.peak * (0.5 - 0.5 * Math.cos(Math.PI * (pz - m.pz0) / (m.peakPz - m.pz0)));
  else h = m.peak * (1 - (pz - m.peakPz) / (m.pz1 - m.peakPz)); // falls evenly
  return h * side;
}

function spineAt(s, px, pz) {
  if (pz < s.pz0 || pz > s.pz1) return 0;
  const side = sideFall(px, s.px, s.W / 2);
  if (side <= 0) return 0;
  const t = pz <= s.pzPeak ? (pz - s.pz0) / (s.pzPeak - s.pz0) : (s.pz1 - pz) / (s.pz1 - s.pzPeak);
  return s.H * (0.5 - 0.5 * Math.cos(Math.PI * t)) * side;
}

// Quarter pipes and banks. `side` 1: the wall rises toward +px (-1 toward -px), in the shape's unturned frame.
// A bank has a straight face of `run` metres up to H instead of the radius R.
function makeQuarter(q) {
  const e = quarterExtent(q);
  return { f: q, kind: S_QUARTER, fr: q.rot ? rotFrame(q) : null, e };
}
function quarterAt(o, px, pz) {
  const q = o.f, e = o.e;
  let u = px, v = pz;
  if (o.fr) { toLocal(o.fr, px, pz, _loc); u = _loc[0]; v = _loc[1]; }
  const w = (u - e.x0) * e.side; // distance from the foot toward the wall
  if (w < 0) return 0;
  const along = v < q.pz0 ? q.pz0 - v : v > q.pz1 ? v - q.pz1 : 0;
  const endFall = 1 - smooth01(along / (q.endFall || GROUND.SHAPE_SIDE_FALL)); // a pipe's walls taper over `endFall` m
  if (endFall <= 0) return 0;
  let h;
  if (w <= e.xr) h = q.bank ? q.H * w / q.run : q.R - Math.sqrt(Math.max(0, q.R * q.R - w * w));
  else if (w <= e.xr + e.deck) h = q.H;
  else h = Math.max(0, q.H - (w - e.xr - e.deck));
  return h * endFall;
}

function shapeBounds(o) {
  const f = o.f;
  if (o.kind === S_PROFILE) return [o.p.x0, o.p.x1, o.p.z0, o.p.z1];
  if (o.kind === S_MESH) return [o.m.x0, o.m.x1, o.m.z0, o.m.z1];
  if (o.kind === S_PATCH) return [o.m.x0, o.m.x1, o.m.z0, o.m.z1];
  if (o.kind === S_KICKER || o.kind === S_QUARTER) {
    const fp = FOOTPRINTS.find((p) => p.id === f.id);
    return footprintBounds(fp, Math.max(GROUND.SHAPE_SIDE_FALL, f.endFall || 0, o.sideW || 0) + 0.5);
  }
  if (o.kind === S_RAMP) return [f.px - f.W / 2 - 1, f.px + f.W / 2 + 1, f.pz0, f.pz1 + (f.backFace && typeof f.h1 === 'number' ? f.h1 : 0)];
  if (o.kind === S_MOUND) return [f.px - f.W / 2, f.px + f.W / 2, f.pz0, f.pz1];
  return [f.px - f.W / 2 - 2, f.px + f.W / 2 + 2, f.pz0, f.pz1];
}

// a profile shape (the Glacier's kickers, jumps, pads and pipe walls): the snow is max(terrain, its surface)
const makeProfileShape = (f) => ({ f, kind: S_PROFILE, p: makeProfile(f.profile) });
// a mesh surface (E1, glacier-faithful PLAN 7.11): the snow is max(terrain, the top of its triangles)
const makeMeshShape = (m) => ({ f: m, kind: S_MESH, m });
// a height patch (E2): the snow is max(terrain, the patch's bilinear top)
const makePatchShape = (m) => ({ f: m, kind: S_PATCH, m });
const SHAPES = [
  ...KICKERS.filter((k) => !k.profile && !k.mesh).map(makeKicker),
  ...KICKERS.filter((k) => k.profile).map(makeProfileShape),
  ...(PROFILES || []).map(makeProfileShape),
  ...(MESH_SURFACES || []).map(makeMeshShape),
  ...(PATCH_SURFACES || []).map(makePatchShape),
  ...(STAMP_SURFACES || []).map(makePatchShape),
  ...RAMPS.map((f) => ({ f, kind: S_RAMP })),
  ...MOUNDS.map((f) => ({ f, kind: S_MOUND })),
  ...SPINES.map((f) => ({ f, kind: S_SPINE })),
  ...QUARTERS.map(makeQuarter),
];
const SHAPE_BINS = makeBins();
for (const o of SHAPES) { const b = shapeBounds(o); o.x0 = b[0]; o.x1 = b[1]; addToBins(SHAPE_BINS, o, b[2], b[3]); }

function evalShape(o, px, pz) {
  if (px < o.x0 || px > o.x1) return 0;
  switch (o.kind) {
    case S_PROFILE: return profileAddAt(o.p, px, pz, baseAt(px, pz));
    case S_MESH: {
      const base = baseAt(px, pz), add = meshAddAt(o.m, px, pz, base);
      // a ground mesh that stands over another body (Frozen Wood: a ramp on a snow overhang, a spine through a box) is a roof for the rider beneath it: its top counts only up to the reference height
      return o.m.refAware && add > 0 && base + add > ROOF_REF ? 0 : add;
    }
    case S_PATCH: return patchAddAt(o.m, px, pz, baseAt(px, pz));
    case S_KICKER: return kickerAt(o, px, pz);
    case S_RAMP: return rampAt(o.f, px, pz);
    case S_MOUND: return moundAt(o.f, px, pz);
    case S_SPINE: return spineAt(o.f, px, pz);
    default: return quarterAt(o, px, pz);
  }
}

/** Which shape (if any) is under a point, and its added height: { h, kind, id }. */
export function shapeInfo(px, pz) {
  let h = 0, id = null, kind = null;
  const list = binAt(SHAPE_BINS, pz);
  for (let i = 0; i < list.length; i++) {
    const o = list[i], v = evalShape(o, px, pz);
    if (v > h) { h = v; id = o.f.id; kind = KIND_NAME[o.kind]; }
  }
  return { h, id, kind };
}

export function shapesAt(px, pz) {
  let h = 0;
  const list = binAt(SHAPE_BINS, pz);
  for (let i = 0; i < list.length; i++) { const v = evalShape(list[i], px, pz); if (v > h) h = v; }
  return h;
}

// ---------------------------------------------------------------------------------------------------------
// Snow noise and the feature distance field
// ---------------------------------------------------------------------------------------------------------
function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function valueNoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 2 - 1;
}

// The distance to the nearest feature footprint on a grid, filled feature by feature over each footprint's
// neighbourhood (distances beyond FIELD_REACH are not needed: the rolling noise is full strength by 30 m).
// A 2 m grid over the mountain, and today's 1 m grid over the Scrap Garden so its snow is exactly today's.
const FIELD_REACH = 34;
function makeField(x0, z0, x1, z1, step) {
  const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1;
  const d = new Float32Array(nx * nz).fill(99);
  for (const f of FOOTPRINTS) {
    const b = footprintBounds(f, FIELD_REACH);
    if (b[1] < x0 || b[0] > x1 || b[3] < z0 || b[2] > z1) continue;
    const i0 = Math.max(0, Math.floor((b[0] - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((b[1] - x0) / step));
    const j0 = Math.max(0, Math.floor((b[2] - z0) / step)), j1 = Math.min(nz - 1, Math.ceil((b[3] - z0) / step));
    for (let j = j0; j <= j1; j++) {
      const pz = z0 + j * step, row = j * nx;
      for (let i = i0; i <= i1; i++) {
        const v = distanceTo(f, x0 + i * step, pz);
        if (v < d[row + i]) d[row + i] = v;
      }
    }
  }
  return { x0, z0, nx, nz, step, inv: 1 / step, d };
}
// (the Glacier has no noise but its tiles split cells near features (tilebuild): a 2 m field over its px -768 to 368, pz -160 to 1776)
const FR = FIELD_RANGE || [-768, -160, 368, 1776]; // a real map names its extent (layout FIELD_RANGE); the Glacier's is the default
const FIELD = HEIGHTFIELD ? makeField(FR[0], FR[1], FR[2], FR[3], 2) : makeField(-180, -36, 180, 2368, 2);
const FIELD_FINE = HEIGHTFIELD ? makeField(0, 0, 2, 2, 1) : makeField(-74, 1600, 74, 1860, 1);

function sampleField(F, px, pz) {
  const fx = (px - F.x0) * F.inv, fz = (pz - F.z0) * F.inv;
  if (fx < 0 || fz < 0 || fx >= F.nx - 1 || fz >= F.nz - 1) return -1;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = F.nx, d = F.d;
  const a = d[j * n + i], b = d[j * n + i + 1], c = d[(j + 1) * n + i], e = d[(j + 1) * n + i + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
}
/** Distance to the nearest feature footprint (bilinear on the field; 99 far from everything). */
export function featureDistance(px, pz) {
  let v = sampleField(FIELD_FINE, px, pz);
  if (v < 0) v = sampleField(FIELD, px, pz);
  return v < 0 ? 99 : v;
}
export const FIELD_INFO = { coarse: { nx: FIELD.nx, nz: FIELD.nz }, fine: { nx: FIELD_FINE.nx, nz: FIELD_FINE.nz } };

const GARDEN_EASE = 20;
function gardenMask(px, pz) {
  const dx = Math.max(GARDEN.px0 - px, 0, px - GARDEN.px1), dz = Math.max(GARDEN.pz0 - pz, 0, pz - GARDEN.pz1);
  if (dx >= GARDEN_EASE || dz >= GARDEN_EASE) return 0;
  return 1 - smooth01(hyp(dx, dz) / GARDEN_EASE);
}
const NZ = GARDEN.DZ; // the small noise layers are sampled at pz - DZ, so the Garden keeps today's noise exactly
const N0 = GROUND.NOISE[0], N1 = GROUND.NOISE[1], ROLL = GROUND.ROLL;
export function noiseAt(px, pz) {
  if (HEIGHTFIELD) return 0; // the real terrain carries no noise of ours
  const fd = featureDistance(px, pz);
  let n = 0;
  const fade = smooth01(fd / GROUND.NOISE_CLEAR);
  if (fade > 0) {
    const zz = pz - NZ;
    n = (N0.amp * valueNoise(px / N0.wavelength, zz / N0.wavelength, 17) + N1.amp * valueNoise(px / N1.wavelength, zz / N1.wavelength, 118)) * fade;
  }
  // the rolling layer stays out of the Scrap Garden (today's park keeps today's snow), easing in over 20 m
  const roll = smooth01((fd - ROLL.from) / (ROLL.to - ROLL.from)) * (1 - gardenMask(px, pz));
  if (roll > 0) n += ROLL.amp * valueNoise(px / ROLL.wavelength, pz / ROLL.wavelength, 333) * roll;
  return n;
}

/** Snow surface: base + shapes + noise. */
export function snowAt(px, pz) {
  return baseAt(px, pz) + shapesAt(px, pz) + noiseAt(px, pz);
}

// ---------------------------------------------------------------------------------------------------------
// Solids: box tops and stairs
// ---------------------------------------------------------------------------------------------------------
const SOLID_BINS = makeBins();
for (const b of BOXES) addToBins(SOLID_BINS, { box: b, ...boxBounds(b) }, b.c[1] - b.sz / 2, b.c[1] + b.sz / 2, 0.5);
for (const s of STAIRS) addToBins(SOLID_BINS, { stairs: s, px0: s.px0, px1: s.px1, pz0: s.pz0, pz1: s.pz1 }, s.pz0, s.pz1, 0.5);

/** Top of a solid under the point, or -Infinity. Stairs ride as a smooth ramp from the box top to the snow. */
export function solidTopAt(px, pz) {
  let top = -Infinity;
  const list = binAt(SOLID_BINS, pz);
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (px < o.px0 || px > o.px1 || pz < o.pz0 || pz > o.pz1) continue;
    if (o.box) { const t = boxTop(o.box); if (t > top) top = t; }
    else {
      const s = o.stairs, t = (pz - s.pz0) / (s.pz1 - s.pz0);
      const y0 = boxTop(s.from), y1 = baseAt(px, s.pz1);
      top = Math.max(top, y0 + (y1 - y0) * t);
    }
  }
  return top;
}

// ---------------------------------------------------------------------------------------------------------
// E6 roofs (540 INDY PLAN C8): bodies you ride on top of and pass beneath (snow bridges, elevated snow, boxes, stairs, the ball, pillows and rocks).
// A roof is a mesh surface whose TOP is rideable from above. The ground is the higher of the snow, any solid top and the highest roof top that is
// at or below the reference height ROOF_REF (the rider's feet plus a step-up, set by the sim each step): a rider on the terrain under a bridge keeps the terrain
// height (the roof is over its head), a rider dropped on the bridge from above lands on it and rides it. With no reference (ROOF_REF = Infinity:
// the renderer, the tools, spawns and respawns) the highest top wins. A map with no roofs (map 1, the Glacier) never reaches this code.
// ---------------------------------------------------------------------------------------------------------
const ROOF_LIST = (ROOFS || []).map((r) => ({ id: r.id, surface: r.surface, solid: !!r.solid, x0: r.surface.x0, x1: r.surface.x1, z0: r.surface.z0, z1: r.surface.z1 }));
const ROOF_BINS = makeBins();
for (const o of ROOF_LIST) addToBins(ROOF_BINS, o, o.z0, o.z1, 1);
export const HAS_ROOFS = ROOF_LIST.length > 0;
let ROOF_REF = Infinity;
/** Set the height under which a roof top counts as ground (Infinity: the highest roof). Returns the previous reference. */
export function setRoofRef(y) { const p = ROOF_REF; ROOF_REF = y; return p; }
/** The highest roof top under a point that is at or below `ref` (default: the current reference); -Infinity if none. `plain`: only the snow roofs (not the solids' tops: boxes, stairs, rocks). */
export function roofTopAt(px, pz, ref = ROOF_REF, plain = false) {
  let top = -Infinity;
  const list = binAt(ROOF_BINS, pz);
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (px < o.x0 || px > o.x1 || pz < o.z0 || pz > o.z1 || (plain && o.solid)) continue;
    const t = meshTopAt(o.surface, px, pz);
    if (t > top && t <= ref) top = t;
  }
  return top;
}

/** The ground the rider stands on: the higher of the snow and any solid top (and, on a map with roofs, the highest roof top under the reference height). */
export function groundAt(px, pz) {
  const s = snowAt(px, pz);
  const t = solidTopAt(px, pz);
  let g = t > s ? t : s;
  if (HAS_ROOFS) { const r = roofTopAt(px, pz); if (r > g) g = r; }
  return g;
}
/** The ground with no reference height: the highest top of everything (spawns, respawns, the renderer, the tools). */
export function groundTopAt(px, pz) {
  if (!HAS_ROOFS) return groundAt(px, pz);
  const p = ROOF_REF; ROOF_REF = Infinity;
  const g = groundAt(px, pz);
  ROOF_REF = p;
  return g;
}
/** The ground a rail's buried spans are measured against: the snow and the snow roofs, not the solids' tops (a rail rides on its box's top). */
export function spanGroundAt(px, pz) {
  const s = snowAt(px, pz);
  const t = solidTopAt(px, pz);
  let g = t > s ? t : s;
  if (HAS_ROOFS) { const r = roofTopAt(px, pz, Infinity, true); if (r > g) g = r; }
  return g;
}

/** Surface normal of the ground (central differences), as [nx, ny, nz] in park axes (x = px, y up, z = pz). */
export function normalAt(px, pz, e = 0.25) {
  const hx = groundAt(px + e, pz) - groundAt(px - e, pz);
  const hz = groundAt(px, pz + e) - groundAt(px, pz - e);
  const nx = -hx / (2 * e), nz = -hz / (2 * e);
  const l = hyp(nx, 1, nz);
  return [nx / l, 1 / l, nz / l];
}

/** Slope angle along a heading (radians, downhill positive). heading 0 = +pz, positive turns toward +px. */
export function slopeAlong(px, pz, heading, e = 0.5) {
  const dx = Math.sin(heading), dz = Math.cos(heading);
  const drop = groundAt(px - dx * e, pz - dz * e) - groundAt(px + dx * e, pz + dz * e);
  return Math.atan2(drop, 2 * e);
}

/** Groom weight 0..1: kickers and landing mounds carry grooming stripes. */
export function groomAt(px, pz) {
  const s = shapeInfo(px, pz);
  if (!s.kind || s.h < 0.02) return 0;
  return s.kind === 'kicker' || s.kind === 'mound' || s.kind === 'ramp' || s.kind === 'spine' ? clamp(s.h / 0.3, 0, 1) : 0;
}

/** The surface under a point: 'powder', 'fast' or 'groomed' (section 2, "Surfaces"). */
export function surfaceAt(px, pz) {
  // Three Lines: Shredders' own map; on a built shape (kicker, stamp, pad, mesh surface) the board is on the object, which is Snow
  if (SURFACE_MAP) return shapesAt(px, pz) > 0.05 ? 'groomed' : SURFACE_MAP.kindAt(px, pz);
  for (const s of SURFACES) {
    const [x0, x1, z0, z1] = s.rect;
    if (px < x0 || px > x1 || pz < z0 || pz > z1) continue;
    if (s.outsideCrest && ridgeWeight(px) >= 0.5) continue;
    return s.kind;
  }
  return 'groomed';
}

/** Inside the Scrap Garden, where today's speed rule and take-off gap still apply. */
export function inGarden(px, pz) {
  return pz >= GARDEN.pz0 && pz <= GARDEN.pz1 && px >= GARDEN.px0 && px <= GARDEN.px1;
}

/** The surface of one profile shape at a point, by feature id, whatever the terrain does (-Infinity where it is not):
 *  for the parity checks, which measure a feature by itself (docs: glacier PLAN 10). */
export function profileTopAt(id, px, pz) {
  for (const o of SHAPES) if (o.kind === S_PROFILE && o.f.id === id) return topAt(o.p, px, pz, baseAt(px, pz));
  return -Infinity;
}
/** The top of one mesh surface at a point, by feature id, whatever the terrain does (-Infinity where it has none): for the parity checks (PLAN 10). */
export function meshTopOf(id, px, pz) {
  for (const o of SHAPES) if (o.kind === S_MESH && o.f.id === id) return meshTopAt(o.m, px, pz);
  return -Infinity;
}
/** The top of one height patch at a point, by feature id (-Infinity where it has none): for the parity checks. */
export function patchTopOf(id, px, pz) {
  for (const o of SHAPES) if (o.kind === S_PATCH && o.f.id === id) return patchTopAt(o.m, px, pz);
  return -Infinity;
}
export { binIndex };

/** A Glacier gate pole's foot and top: a plain pole standing on the built ground (D9; the spec's pole feet are within 0.08 m of a surface). */
export function poleSpan(p) {
  const foot = groundAt(p.px, p.pz);
  return { foot, top: foot + p.h, floating: p.py - foot };
}
