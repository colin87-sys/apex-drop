// Rail paths: a smooth curve through each rail's points, sampled every 0.5 m. Pipes behave as rails.
// Pure: no three.js. A path is { id, pts: Float64Array [x, y, z] in park axes (x = px, y up, z = pz),
// cum: cumulative length, length }.
import { RAILS, PARAMS } from './layout.js';
import { baseAt, groundAt, boxTop, spanGroundAt } from './terrain.js';

// a map with roofs (PARAMS.meshRoofs: 540 INDY) measures a rail's buried spans against the snow and the snow roofs, not the tops of the solids it rides on
const SPAN_GROUND = PARAMS?.meshRoofs ? spanGroundAt : groundAt;
import { GRIND } from '../config.js';

/** World height of a rail control point. */
export function railPointY(rail, px, pz, h) {
  const ref = rail.ref || 'snow';
  if (ref === 'abs') return h; // an absolute height in the map frame (the Glacier's rails keep their measured ends)
  if (ref === 'ground') return groundAt(px, pz) + h;
  if (ref.startsWith('roof:')) return boxTop(ref.slice(5)) + h;
  return baseAt(px, pz) + h;
}

// centripetal Catmull-Rom between p1 and p2
function catmull(p0, p1, p2, p3, t, out) {
  const a = 0.5;
  const d = (u, v) => Math.pow(Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]) || 1e-6, a);
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const tt = t1 + (t2 - t1) * t;
  for (let k = 0; k < 3; k++) {
    const A1 = (t1 - tt) / (t1 - t0) * p0[k] + (tt - t0) / (t1 - t0) * p1[k];
    const A2 = (t2 - tt) / (t2 - t1) * p1[k] + (tt - t1) / (t2 - t1) * p2[k];
    const A3 = (t3 - tt) / (t3 - t2) * p2[k] + (tt - t2) / (t3 - t2) * p3[k];
    const B1 = (t2 - tt) / (t2 - t0) * A1 + (tt - t0) / (t2 - t0) * A2;
    const B2 = (t3 - tt) / (t3 - t1) * A2 + (tt - t1) / (t3 - t1) * A3;
    out[k] = (t2 - tt) / (t2 - t1) * B1 + (tt - t1) / (t2 - t1) * B2;
  }
  return out;
}

/** E3 (glacier-faithful PLAN 7.11): a rail chain. `rail.path === 'linear'`: straight between the control points, every control vertex kept as a sample
 *  (kinks exact), the samples at most `step` apart; the grind line is the capsule axis, the contact height is axis + rail.r. Arc length is the true
 *  length, so the samples are not equally spaced (railPointAt searches `cum` for such a path).
 *  `spans`: the arc-length ranges where the rail's top is not under the built ground (axis + r >= groundAt - SPAN_CLEAR), found by sampling every
 *  SPAN_STEP m; null where the whole rail is above it. The lock in railQuery honours them. */
export const SPAN_CLEAR = 0.05, SPAN_STEP = 0.05;
function buildLinearPath(rail, step) {
  const ctrl = rail.pts.map(([px, pz, h]) => [px, railPointY(rail, px, pz, h), pz]);
  const sx = [], sy = [], sz = [];
  for (let i = 0; i + 1 < ctrl.length; i++) {
    const a = ctrl[i], b = ctrl[i + 1], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step));
    for (let k = 0; k < m; k++) { const t = k / m; sx.push(a[0] + (b[0] - a[0]) * t); sy.push(a[1] + (b[1] - a[1]) * t); sz.push(a[2] + (b[2] - a[2]) * t); }
  }
  const e = ctrl[ctrl.length - 1]; sx.push(e[0]); sy.push(e[1]); sz.push(e[2]);
  const n = sx.length, pts = new Float64Array(n * 3), cum = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    pts[i * 3] = sx[i]; pts[i * 3 + 1] = sy[i]; pts[i * 3 + 2] = sz[i];
    if (i) cum[i] = cum[i - 1] + Math.hypot(sx[i] - sx[i - 1], sy[i] - sy[i - 1], sz[i] - sz[i - 1]);
  }
  const path = { id: rail.id, rail, pts, cum, length: cum[n - 1], ctrl, linear: true, spans: null };
  const r = rail.r || 0;
  const clear = (s) => { const q = railPointAt(path, s, _sp); return q[1] + r >= SPAN_GROUND(q[0], q[2]) - SPAN_CLEAR; };
  const L = path.length, spans = [];
  let open = -1, allClear = true;
  for (let s = 0; ; s += SPAN_STEP) {
    const ss = Math.min(s, L), ok = clear(ss);
    if (ok && open < 0) open = ss;
    if (!ok) { allClear = false; if (open >= 0) { spans.push([open, ss - SPAN_STEP > open ? ss - SPAN_STEP : open]); open = -1; } }
    if (ss >= L) break;
  }
  if (open >= 0) spans.push([open, L]);
  path.spans = allClear ? null : spans;
  return path;
}
const _sp = [0, 0, 0];

export function buildRailPath(rail, step = GRIND.SAMPLE) {
  if (rail.path === 'linear') return buildLinearPath(rail, step);
  const ctrl = rail.pts.map(([px, pz, h]) => [px, railPointY(rail, px, pz, h), pz]);
  const n = ctrl.length;
  const ext = (i) => {
    if (i >= 0 && i < n) return ctrl[i];
    const a = i < 0 ? ctrl[0] : ctrl[n - 1], b = i < 0 ? ctrl[1] : ctrl[n - 2];
    return [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
  };
  // dense polyline first, then resample at equal arc length
  const dense = [];
  const tmp = [0, 0, 0];
  for (let i = 0; i < n - 1; i++) {
    const segLen = Math.hypot(ctrl[i + 1][0] - ctrl[i][0], ctrl[i + 1][1] - ctrl[i][1], ctrl[i + 1][2] - ctrl[i][2]);
    const m = Math.max(4, Math.ceil(segLen / 0.05));
    for (let j = 0; j < m; j++) {
      if (n === 2) { const t = j / m; dense.push(ctrl[0].map((v, k) => v + (ctrl[1][k] - v) * t)); continue; }
      dense.push([...catmull(ext(i - 1), ctrl[i], ctrl[i + 1], ext(i + 2), j / m, tmp)]);
    }
  }
  dense.push([...ctrl[n - 1]]);
  const dc = [0];
  for (let i = 1; i < dense.length; i++) dc.push(dc[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1], dense[i][2] - dense[i - 1][2]));
  const length = dc[dc.length - 1];
  const count = Math.max(2, Math.round(length / step) + 1);
  const pts = new Float64Array(count * 3), cum = new Float64Array(count);
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = (length * i) / (count - 1);
    while (j < dc.length - 2 && dc[j + 1] < s) j++;
    const t = (s - dc[j]) / ((dc[j + 1] - dc[j]) || 1);
    for (let k = 0; k < 3; k++) pts[i * 3 + k] = dense[j][k] + (dense[j + 1][k] - dense[j][k]) * t;
    cum[i] = s;
  }
  return { id: rail.id, rail, pts, cum, length, ctrl };
}

export const RAIL_PATHS = RAILS.map((r) => buildRailPath(r));
export const RAIL_BY_ID = Object.fromEntries(RAIL_PATHS.map((p) => [p.id, p]));

/** Point on a rail path at arc length s: [x, y, z] (park axes). */
export function railPointAt(path, s, out = [0, 0, 0]) {
  const c = Math.max(0, Math.min(path.length, s));
  const n = path.cum.length;
  if (path.linear) { // unequal sample spacing: binary search of the arc length
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (path.cum[mid] <= c) lo = mid; else hi = mid; }
    const d = path.cum[hi] - path.cum[lo], t = d > 0 ? (c - path.cum[lo]) / d : 0;
    for (let k = 0; k < 3; k++) out[k] = path.pts[lo * 3 + k] + (path.pts[hi * 3 + k] - path.pts[lo * 3 + k]) * t;
    return out;
  }
  const f = (c / path.length) * (n - 1);
  const i = Math.min(n - 2, Math.floor(f)), t = f - i;
  for (let k = 0; k < 3; k++) out[k] = path.pts[i * 3 + k] + (path.pts[(i + 1) * 3 + k] - path.pts[i * 3 + k]) * t;
  return out;
}
