// Profile shapes: snow built from a measured centre-line profile (docs: glacier-faithful PLAN 7.4, 7.5, 7.7). One
// machinery for the parametric kickers, the authored jumps, the hips, pads and structures and the pipe walls of the
// Glacier map; map 1 does not use it. Pure: no three.js, no DOM.
//
// A shape lives in its own frame: origin `c` (map px, pz), heading `rot` degrees from +pz toward +px, `s` metres along the
// heading, `u` metres to the rider's right. Its centre line is a polyline of (s, y) points (y absolute, map frame), made
// single-valued by taking the upper envelope and resampled every DS metres (linear between samples, exact at the
// rows to 0.01 m). The snow is max(terrain, shape): the shape returns the height it adds over the base terrain there.
//   'wall'    flat across `halfW`, then a side wall of slope `side` (tan, 80 degrees for a cut block); `tilt` (tan) rolls the top
//   'taper'   as 'wall' but the height over the terrain falls linearly to 0 over the outer `taper` share of the half width
//   `rel`     the centre-line profile is height ABOVE THE TERRAIN (not absolute); the snow is base + profile across the width
//   `excl`    footprints (kickers, rails) inside which the shape never adds height: [{ q: [x0,z0,x1,z1,x2,z2,x3,z3] } | { ax, az, bx, bz, r }]
//   'quarter' a pipe wall: from the coping line (u = 0, running along s, inward toward `dir`) a quarter circle of radius R
//             whose tangent is vertical at the coping and level at the floor R below it
const DEG = Math.PI / 180;
export const DS = 0.025;
export const SIDE_80 = Math.tan(80 * DEG);

/** Upper envelope of a polyline [[s, y], ...] on a uniform grid: { s0, n, y: Float32Array } (NaN where nothing). */
export function envelope(pts, ds = DS) {
  let s0 = Infinity, s1 = -Infinity;
  for (const p of pts) { s0 = Math.min(s0, p[0]); s1 = Math.max(s1, p[0]); }
  const n = Math.max(2, Math.round((s1 - s0) / ds) + 1);
  const y = new Float32Array(n).fill(-Infinity);
  for (let i = 0; i + 1 < pts.length; i++) {
    let [a, ya] = pts[i], [b, yb] = pts[i + 1];
    if (a > b) { [a, b] = [b, a]; [ya, yb] = [yb, ya]; }
    const i0 = Math.max(0, Math.ceil((a - s0) / ds - 1e-9)), i1 = Math.min(n - 1, Math.floor((b - s0) / ds + 1e-9));
    for (let k = i0; k <= i1; k++) {
      const s = s0 + k * ds, t = b > a ? (s - a) / (b - a) : 0, v = ya + (yb - ya) * t;
      if (v > y[k]) y[k] = v;
    }
  }
  // grid points a near-vertical segment skipped: take the nearest neighbour's value (never lower than a vertex there)
  for (let i = 0; i < pts.length; i++) {
    const k = Math.round((pts[i][0] - s0) / ds);
    if (k >= 0 && k < n && pts[i][1] > y[k]) y[k] = pts[i][1];
  }
  return { s0, s1: s0 + (n - 1) * ds, ds, n, y };
}

/** Height of the envelope at s (-Infinity outside). */
export function envAt(e, s) {
  const f = (s - e.s0) / e.ds;
  if (f < 0 || f > e.n - 1) return -Infinity;
  const i = Math.min(e.n - 2, Math.floor(f)), t = f - i, a = e.y[i], b = e.y[i + 1];
  if (a === -Infinity || b === -Infinity) return a > b ? a : b;
  return a + (b - a) * t;
}

/**
 * def: { id, c, rot, pts: [[s, y]...], halfW, mode = 'wall', side = SIDE_80, tilt = 0, taper = 0.2, reach, R, dir }
 * Returns the shape with its world bounds x0..x1, z0..z1 (for the bins).
 */
export function makeProfile(def) {
  const mode = def.mode || 'wall';
  const r = (def.rot || 0) * DEG, cos = Math.cos(r), sin = Math.sin(r);
  const o = { ...def, mode, reach: def.reach ?? (mode === 'taper' ? 0 : 2), cx: def.c[0], cz: def.c[1], cos, sin, side: def.side ?? SIDE_80, tilt: def.tilt || 0, taper: def.taper ?? 0.2 };
  if (mode === 'quarter') {
    const A = def.pts[0], B = def.pts[def.pts.length - 1];
    o.env = null; o.sA = A[0]; o.yA = A[1]; o.sB = B[0]; o.yB = B[1]; o.len = B[0] - A[0];
    o.u0 = def.dir > 0 ? 0 : -def.R; o.u1 = def.dir > 0 ? def.R : 0;
    o.s0 = A[0]; o.s1 = B[0];
  } else {
    o.env = envelope(def.pts);
    o.s0 = o.env.s0; o.s1 = o.env.s1;
    const reach = (def.halfW || 0) + o.reach;
    o.u0 = -reach; o.u1 = reach;
  }
  const xs = [], zs = [];
  for (const s of [o.s0, o.s1]) for (const u of [o.u0, o.u1]) { xs.push(o.cx + s * sin + u * cos); zs.push(o.cz + s * cos - u * sin); }
  o.x0 = Math.min(...xs); o.x1 = Math.max(...xs); o.z0 = Math.min(...zs); o.z1 = Math.max(...zs);
  return o;
}

/** The top surface of the shape at (px, pz) regardless of the terrain (-Infinity where the shape is not). */
export function topAt(o, px, pz, base = 0) {
  const dx = px - o.cx, dz = pz - o.cz;
  const s = dx * o.sin + dz * o.cos, u = dx * o.cos - dz * o.sin;
  if (o.mode === 'quarter') {
    if (s < o.sA || s > o.sB) return -Infinity;
    const d = o.dir > 0 ? u : -u;
    if (d < 0 || d > o.R) return -Infinity;
    const yc = o.yA + (o.yB - o.yA) * ((s - o.sA) / (o.len || 1)), k = o.R - d;
    return yc - Math.sqrt(Math.max(0, o.R * o.R - k * k));
  }
  const t = envAt(o.env, s);
  if (t === -Infinity) return -Infinity;
  const a = Math.abs(u), over = a - o.halfW;
  if (over > o.reach) return -Infinity;
  let top = t + o.tilt * u + (o.rel ? base : 0);
  if (o.mode === 'wall') { if (over > 0) top -= over * o.side; return top; }
  return top;
}

/** The height the shape adds over a base terrain of height `base` at (px, pz); 0 where it adds none. */
export function profileAddAt(o, px, pz, base) {
  if (px < o.x0 || px > o.x1 || pz < o.z0 || pz > o.z1) return 0;
  const top = topAt(o, px, pz, base);
  if (top === -Infinity) return 0;
  let h = top - base;
  if (h <= 0) return 0;
  if (o.excl && excluded(o.excl, px, pz)) return 0;
  if (o.mode === 'taper') {
    const u = (px - o.cx) * o.cos - (pz - o.cz) * o.sin, a = Math.abs(u);
    const w = Math.min(1, Math.max(0, (o.halfW - a) / (o.taper * o.halfW || 1)));
    h *= w;
  }
  return h;
}

/** Is (px, pz) inside any exclusion footprint (convex quad, or capsule round a segment)? */
export function excluded(list, px, pz) {
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.q) {
      const q = e.q; let pos = 0, neg = 0;
      for (let k = 0; k < 4; k++) {
        const ax = q[2 * k], az = q[2 * k + 1], bx = q[(2 * k + 2) % 8], bz = q[(2 * k + 3) % 8];
        const c = (bx - ax) * (pz - az) - (bz - az) * (px - ax);
        if (c > 0) pos++; else if (c < 0) neg++;
      }
      if (pos === 0 || neg === 0) return true;
    } else {
      const dx = e.bx - e.ax, dz = e.bz - e.az, l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - e.ax) * dx + (pz - e.az) * dz) / l2)) : 0;
      const ex = e.ax + dx * t - px, ez = e.az + dz * t - pz;
      if (ex * ex + ez * ez <= e.r * e.r) return true;
    }
  }
  return false;
}
