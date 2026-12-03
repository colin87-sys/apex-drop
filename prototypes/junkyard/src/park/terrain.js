// The park's height function. Pure: no three.js, no DOM.
//
//   baseAt(px, pz)   base slope + berm + valley + edges (the surface rail heights refer to)
//   shapesAt(px, pz) snow shapes: kickers, ramps, mounds, spine, quarter pipes (added to the base)
//   snowAt(px, pz)   base + shapes + noise (noise fades to zero within 3 m of any feature)
//   groundAt(px, pz) the higher of the snow and any solid top under the point (boxes, stairs)
//   normalAt, slopeAlong
import { kickerSpan, SLOPE_KNOTS, GROUND, KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, BOXES, STAIRS, PARK } from './layout.js';
import { FOOTPRINTS, distanceTo, quarterExtent } from './footprints.js';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth01 = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// ---- base slope: a smooth monotone curve through the knots ----
// A plain monotone cubic through these knots rounds each 12 m rollover into a curve that is steeper than the
// stated slope in the middle and flattens the 5 degree terraces to 2-3 degrees. To keep the plan's "slope into
// this knot" on each segment, a shoulder point is added on the straight line SHOULDER m inside each end of every
// segment. The cubic Hermite pieces use the segment slope as the tangent at shoulders and the mean of the two
// neighbouring slopes at the knots, so the curve passes exactly through every knot, is straight at the stated
// slope between shoulders, and rounds each corner over 2 x SHOULDER metres. It stays monotone (tested).
const SHOULDER = 3;
const [KX, KY, KM] = (() => {
  const x = [], y = [], m = [];
  const P = SLOPE_KNOTS.pz, Y = SLOPE_KNOTS.y, n = P.length;
  const seg = (i) => (Y[i + 1] - Y[i]) / (P[i + 1] - P[i]);
  for (let i = 0; i < n; i++) {
    const s0 = i > 0 ? seg(i - 1) : 0, s1 = i < n - 1 ? seg(i) : 0;
    x.push(P[i]); y.push(Y[i]);
    // level at the two ends (start pad, berm run-out) and wherever a flat meets a slope
    m.push(i === 0 || i === n - 1 || s0 === 0 || s1 === 0 ? 0 : (s0 + s1) / 2);
    if (i < n - 1) {
      const h = P[i + 1] - P[i], s = Math.min(SHOULDER, h / 4);
      for (const f of [s / h, 1 - s / h]) { x.push(P[i] + f * h); y.push(Y[i] + f * (Y[i + 1] - Y[i])); m.push(s1); }
    }
  }
  return [x, y, m];
})();

/** Base slope height at pz (flat before the first knot, level after the last). */
export function slopeY(pz) {
  if (pz <= KX[0]) return KY[0];
  const n = KX.length;
  if (pz >= KX[n - 1]) return KY[n - 1];
  let i = 0;
  while (pz > KX[i + 1]) i++;
  const h = KX[i + 1] - KX[i], t = (pz - KX[i]) / h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * KY[i] + (t3 - 2 * t2 + t) * h * KM[i] + (-2 * t3 + 3 * t2) * KY[i + 1] + (t3 - t2) * h * KM[i + 1];
}

// quadratic term k d^2 inside the park, easing off past `limit` (scenery banks), C1 at the join
function easedQuad(d, k, limit) {
  if (d <= 0) return 0;
  if (d <= limit) return k * d * d;
  const v = k * limit * limit, s = 2 * k * limit, tau = GROUND.BANK_TAU;
  return v + s * tau * (1 - Math.exp(-(d - limit) / tau));
}

/** The lateral term: valley everywhere plus the edges, easing off past the rideable limit. */
export function lateralY(px) {
  const a = Math.abs(px);
  const lim = PARK.PX_LIMIT;
  const edge = easedQuad(a - GROUND.EDGE_START, GROUND.EDGE_K, lim - GROUND.EDGE_START);
  if (a <= lim) return GROUND.VALLEY_K * a * a + edge;
  const v = GROUND.VALLEY_K * lim * lim, s = 2 * GROUND.VALLEY_K * lim, tau = GROUND.BANK_TAU;
  return v + s * tau * (1 - Math.exp(-(a - lim) / tau)) + edge;
}

export function bermY(pz) {
  return easedQuad(pz - GROUND.BERM_START, GROUND.BERM_K, PARK.PZ_MAX - GROUND.BERM_START);
}

export function rearY(pz) {
  return easedQuad(GROUND.REAR_START - pz, GROUND.EDGE_K, 6);
}

/** Base snow: slope, berm, valley and edges. */
export function baseAt(px, pz) {
  return slopeY(pz) + bermY(pz) + lateralY(px) + rearY(pz);
}

// ---- boxes ----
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

// ---- snow shapes ----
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

function kickerAt(k, px, pz) {
  const { z0, lip } = kickerSpan(k);
  if (pz < z0 || pz > lip + k.H) return 0;
  const side = sideFall(px, k.c[0], k.W / 2);
  if (side <= 0) return 0;
  if (pz <= lip) {
    // the lip angle is from the horizontal, so the shape adds the fall of the hill under the lip
    const fall = slopeY(lip - 0.5) - slopeY(lip + 0.5);
    const kk = (Math.tan(k.lip * DEG) + fall) * k.L / k.H;
    return k.H * kickerCurve((pz - z0) / k.L, kk) * side;
  }
  return Math.max(0, k.H - (pz - lip)) * side; // 45 degree back face
}

function rampEnd(v, px, pz) {
  if (typeof v === 'number') return v;
  const id = v.slice(4);
  return boxTop(id) - baseAt(px, pz);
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

function quarterAt(q, px, pz) {
  const e = quarterExtent(q);
  if (px < e.x0) return 0;
  const along = pz < q.pz0 ? q.pz0 - pz : pz > q.pz1 ? pz - q.pz1 : 0;
  const endFall = 1 - smooth01(along / GROUND.SHAPE_SIDE_FALL);
  if (endFall <= 0) return 0;
  let h;
  const d = px - e.x0;
  if (px <= q.lipPx) h = q.R - Math.sqrt(Math.max(0, q.R * q.R - d * d));
  else if (px <= q.lipPx + e.deck) h = q.H;
  else h = Math.max(0, q.H - (px - q.lipPx - e.deck));
  return h * endFall;
}

/** Which shape (if any) is under a point, and its added height: { h, kind, id }. */
export function shapeInfo(px, pz) {
  let h = 0, id = null, kind = null;
  const take = (v, f, kd) => { if (v > h) { h = v; id = f.id; kind = kd; } };
  for (const k of KICKERS) take(kickerAt(k, px, pz), k, 'kicker');
  for (const r of RAMPS) take(rampAt(r, px, pz), r, 'ramp');
  for (const m of MOUNDS) take(moundAt(m, px, pz), m, 'mound');
  for (const s of SPINES) take(spineAt(s, px, pz), s, 'spine');
  for (const q of QUARTERS) take(quarterAt(q, px, pz), q, 'quarter');
  return { h, id, kind };
}

export function shapesAt(px, pz) {
  let h = 0;
  for (const k of KICKERS) h = Math.max(h, kickerAt(k, px, pz));
  for (const r of RAMPS) h = Math.max(h, rampAt(r, px, pz));
  for (const m of MOUNDS) h = Math.max(h, moundAt(m, px, pz));
  for (const s of SPINES) h = Math.max(h, spineAt(s, px, pz));
  for (const q of QUARTERS) h = Math.max(h, quarterAt(q, px, pz));
  return h;
}

// ---- snow texture noise ----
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

// Distance-to-nearest-feature field on a 1 m grid over the park (plus margin), for the noise clearance.
const FIELD = (() => {
  const x0 = -PARK.PX_LIMIT - 6, z0 = PARK.PZ_MIN - 6;
  const nx = Math.ceil(2 * (PARK.PX_LIMIT + 6)) + 1, nz = Math.ceil(PARK.PZ_MAX - PARK.PZ_MIN + 12) + 1;
  const d = new Float32Array(nx * nz);
  const fps = FOOTPRINTS.filter((f) => f.kind !== 'pad');
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const px = x0 + i, pz = z0 + j;
    let m = 99;
    for (const f of fps) { const v = distanceTo(f, px, pz); if (v < m) m = v; }
    // the start pad is groomed flat
    const pad = Math.max(0, Math.max(-12 - px, px - 12, -14 - pz, pz - 0));
    d[j * nx + i] = Math.min(m, pad);
  }
  return { x0, z0, nx, nz, d };
})();

/** Distance to the nearest feature footprint (bilinear on a 1 m grid; 99 well outside the park). */
export function featureDistance(px, pz) {
  const fx = px - FIELD.x0, fz = pz - FIELD.z0;
  if (fx < 0 || fz < 0 || fx >= FIELD.nx - 1 || fz >= FIELD.nz - 1) return 99;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = FIELD.nx, d = FIELD.d;
  const a = d[j * n + i], b = d[j * n + i + 1], c = d[(j + 1) * n + i], e = d[(j + 1) * n + i + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
}

export function noiseAt(px, pz) {
  const fade = smooth01(featureDistance(px, pz) / GROUND.NOISE_CLEAR);
  if (fade <= 0) return 0;
  let n = 0;
  GROUND.NOISE.forEach((L, i) => { n += L.amp * valueNoise(px / L.wavelength, pz / L.wavelength, 17 + i * 101); });
  return n * fade;
}

/** Snow surface: base + shapes + noise. */
export function snowAt(px, pz) {
  return baseAt(px, pz) + shapesAt(px, pz) + noiseAt(px, pz);
}

// ---- solids: box tops and stairs ----
const STAIR_DEFS = STAIRS.map((s) => ({ ...s, top: () => boxTop(s.from) }));

/** Top of a solid under the point, or -Infinity. Stairs ride as a smooth ramp from the box top to the snow. */
export function solidTopAt(px, pz) {
  let top = -Infinity;
  for (const b of BOXES) {
    if (Math.abs(px - b.c[0]) <= b.sx / 2 && Math.abs(pz - b.c[1]) <= b.sz / 2) top = Math.max(top, boxTop(b));
  }
  for (const s of STAIR_DEFS) {
    if (px >= s.px0 && px <= s.px1 && pz >= s.pz0 && pz <= s.pz1) {
      const t = (pz - s.pz0) / (s.pz1 - s.pz0);
      const y0 = s.top(), y1 = baseAt(px, s.pz1);
      top = Math.max(top, y0 + (y1 - y0) * t);
    }
  }
  return top;
}

/** The ground the rider stands on: the higher of the snow and any solid top. */
export function groundAt(px, pz) {
  return Math.max(snowAt(px, pz), solidTopAt(px, pz));
}

/** Surface normal of the ground (central differences), as [nx, ny, nz] in park axes (x = px, y up, z = pz). */
export function normalAt(px, pz, e = 0.25) {
  const hx = groundAt(px + e, pz) - groundAt(px - e, pz);
  const hz = groundAt(px, pz + e) - groundAt(px, pz - e);
  const nx = -hx / (2 * e), nz = -hz / (2 * e);
  const l = Math.hypot(nx, 1, nz);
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
