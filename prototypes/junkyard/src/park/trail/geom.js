// TRAIL (map-neutral): plane geometry helpers. Map coordinates: px east, pz north; a heading is 0 = +pz, turning clockwise toward +px, so the unit forward vector
// is (sin h, cos h) and the rider's right is (cos h, -sin h) = (tz, -tx). Pure; no map names.
export const DEG = Math.PI / 180;
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const r2 = (v) => Math.round(v * 100) / 100; // (1 cm: the trail data is plain numbers in a fixed order)

/** Arc length of a polyline [[x, z], ...] at each point. */
export function arcOf(pts) { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; }

/** A line resampled every `step` m: { n, s0 (spacing), x[], z[], tx[], tz[], h[] (heading), len }. Sample i is at arc length i * step. */
export function resample(pts, step = 1) {
  const S = arcOf(pts), len = S[S.length - 1], n = Math.floor(len / step) + 1;
  const x = new Float64Array(n), z = new Float64Array(n), tx = new Float64Array(n), tz = new Float64Array(n), h = new Float64Array(n);
  let j = 1;
  for (let i = 0; i < n; i++) {
    const d = i * step; while (j < pts.length - 1 && S[j] < d) j++;
    const a = pts[j - 1], b = pts[j], l = S[j] - S[j - 1] || 1, u = Math.min(1, Math.max(0, (d - S[j - 1]) / l));
    x[i] = a[0] + (b[0] - a[0]) * u; z[i] = a[1] + (b[1] - a[1]) * u;
    tx[i] = (b[0] - a[0]) / l; tz[i] = (b[1] - a[1]) / l;
  }
  // smooth the tangent a little (a 5 m window) so a bend's heading does not jitter with the polyline's vertices
  const W = Math.max(1, Math.round(2.5 / step));
  for (let i = 0; i < n; i++) {
    let sx = 0, sz = 0; for (let k = Math.max(0, i - W); k <= Math.min(n - 1, i + W); k++) { sx += x[Math.min(n - 1, k + 1)] - x[Math.max(0, k - 1)]; sz += z[Math.min(n - 1, k + 1)] - z[Math.max(0, k - 1)]; }
    const l = Math.hypot(sx, sz) || 1; tx[i] = sx / l; tz[i] = sz / l; h[i] = Math.atan2(tx[i], tz[i]);
  }
  return { n, step, x, z, tx, tz, h, len };
}
/** The sample at arc length d (clamped): { x, z, tx, tz, h }. */
export function sampleAt(R, d) {
  const f = Math.min(R.n - 1, Math.max(0, d / R.step)), i = Math.floor(f), j = Math.min(R.n - 1, i + 1), u = f - i;
  const tx = R.tx[i] + (R.tx[j] - R.tx[i]) * u, tz = R.tz[i] + (R.tz[j] - R.tz[i]) * u, l = Math.hypot(tx, tz) || 1;
  return { x: R.x[i] + (R.x[j] - R.x[i]) * u, z: R.z[i] + (R.z[j] - R.z[i]) * u, tx: tx / l, tz: tz / l, h: Math.atan2(tx, tz) };
}
/** The arc length of the sample nearest (x, z), searched from index `from` for `span` samples (default: the whole line). */
export function nearestS(R, x, z, from = 0, span = R.n) {
  let bi = from, bd = Infinity; const end = Math.min(R.n, from + span);
  for (let i = Math.max(0, from); i < end; i++) { const d = (R.x[i] - x) ** 2 + (R.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  return { s: bi * R.step, d: Math.sqrt(bd), i: bi };
}
/** Signed offset of (x, z) from the line at arc length s: positive to the rider's right. */
export function lateral(R, s, x, z) { const p = sampleAt(R, s); return (x - p.x) * p.tz - (z - p.z) * p.tx; }

/** Cubic Hermite from p0 (tangent unit m0) to p1 (m1), about every `step` m. */
export function hermite(p0, m0, p1, m1, step = 1) {
  const D = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(2, Math.round(D / step)), out = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n, h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t, h01 = -2 * t ** 3 + 3 * t * t, h11 = t ** 3 - t * t;
    out.push([h00 * p0[0] + h10 * m0[0] * D + h01 * p1[0] + h11 * m1[0] * D, h00 * p0[1] + h10 * m0[1] * D + h01 * p1[1] + h11 * m1[1] * D]);
  }
  return out;
}
export const segDist = (px, pz, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
  return Math.hypot(px - a[0] - dx * u, pz - a[1] - dz * u);
};
/** A paler tint of a '#rrggbb' colour (45 percent toward white). */
export const pale = (hex, k = 0.45) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('');

/** A uniform-grid index of points: nearest(x, z, cap) is the distance to the closest indexed point within cap. */
export function pointGrid(points, cell = 32) {
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const p of points) { const k = key(Math.floor(p[0] / cell), Math.floor(p[1] / cell)); (grid.get(k) || grid.set(k, []).get(k)).push(p); }
  return (x, z, cap = 96) => {
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell), rr = Math.ceil(cap / cell); let m = cap;
    for (let i = -rr; i <= rr; i++) for (let j = -rr; j <= rr; j++) for (const p of grid.get(key(cx + i, cz + j)) || []) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < m) m = d; }
    return m;
  };
}
/** A polyline [[x, z]...] resampled every `step` m along its length (first and last points kept). */
export function alongPath(pts, step = 1) {
  const out = [pts[0].slice()]; let carry = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!len) continue;
    for (let d = step - carry; d <= len + 1e-9; d += step) out.push([a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len]);
    carry = (carry + len) % step;
  }
  const l = pts[pts.length - 1], q = out[out.length - 1]; if (Math.hypot(l[0] - q[0], l[1] - q[1]) > step * 0.3) out.push(l.slice());
  return out;
}
