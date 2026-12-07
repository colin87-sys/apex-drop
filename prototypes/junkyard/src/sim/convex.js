// Engine piece E4 (540 INDY PLAN C6): convex solids beside the box and the capsule. An oriented box (obb) and a convex hull, each answering "how far is this
// point from the solid": a signed distance (negative inside = the depth to the nearest face) and the outward normal. Pure, allocation-free in the query
// (the caller passes an `out` object), no three.js.
//   makeObb(centre, axes, half)        axes: three unit vectors (rows), half: half extents along them
//   makeHull(verts, tris)              verts [[x, y, z], ...], tris [i, j, k, ...] (any winding: the faces are oriented outward from the centroid)
//   obbQuery(o, x, y, z, out)          out = { d, nx, ny, nz }
//   hullQuery(h, x, y, z, out)
//   convexAabb(o)                      { x0, x1, y0, y1, z0, z1 }
const hyp3 = Math.hypot;

export function makeObb(c, ax, half) {
  const e = [0, 1, 2].map((i) => Math.abs(ax[0][i]) * half[0] + Math.abs(ax[1][i]) * half[1] + Math.abs(ax[2][i]) * half[2]);
  return {
    shape: 'obb', c: [c[0], c[1], c[2]], ax: ax.map((a) => [a[0], a[1], a[2]]), half: [half[0], half[1], half[2]],
    aabb3: { x0: c[0] - e[0], x1: c[0] + e[0], y0: c[1] - e[1], y1: c[1] + e[1], z0: c[2] - e[2], z1: c[2] + e[2] },
  };
}

/** Signed distance of the point to the box (negative inside) and the outward normal. */
export function obbQuery(o, x, y, z, out) {
  const dx = x - o.c[0], dy = y - o.c[1], dz = z - o.c[2], A = o.ax, H = o.half;
  const u = dx * A[0][0] + dy * A[0][1] + dz * A[0][2], v = dx * A[1][0] + dy * A[1][1] + dz * A[1][2], w = dx * A[2][0] + dy * A[2][1] + dz * A[2][2];
  const qu = u < -H[0] ? -H[0] : u > H[0] ? H[0] : u, qv = v < -H[1] ? -H[1] : v > H[1] ? H[1] : v, qw = w < -H[2] ? -H[2] : w > H[2] ? H[2] : w;
  const eu = u - qu, ev = v - qv, ew = w - qw, d = Math.sqrt(eu * eu + ev * ev + ew * ew);
  let a, b, c;
  if (d > 1e-12) { a = eu / d; b = ev / d; c = ew / d; out.d = d; } else {
    // inside: out through the nearest face
    const gu = H[0] - Math.abs(u), gv = H[1] - Math.abs(v), gw = H[2] - Math.abs(w);
    if (gu <= gv && gu <= gw) { a = u < 0 ? -1 : 1; b = 0; c = 0; out.d = -gu; } else if (gv <= gw) { a = 0; b = v < 0 ? -1 : 1; c = 0; out.d = -gv; } else { a = 0; b = 0; c = w < 0 ? -1 : 1; out.d = -gw; }
  }
  out.nx = a * A[0][0] + b * A[1][0] + c * A[2][0]; out.ny = a * A[0][1] + b * A[1][1] + c * A[2][1]; out.nz = a * A[0][2] + b * A[1][2] + c * A[2][2];
  return out;
}

export function makeHull(verts, tris) {
  const n = verts.length;
  let cx = 0, cy = 0, cz = 0;
  for (const v of verts) { cx += v[0]; cy += v[1]; cz += v[2]; }
  cx /= n; cy /= n; cz /= n;
  const nt = tris.length / 3, planes = new Float64Array(nt * 4), tv = new Float64Array(nt * 9);
  let k = 0;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const v of verts) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); z0 = Math.min(z0, v[2]); z1 = Math.max(z1, v[2]); }
  for (let t = 0; t < nt; t++) {
    let a = verts[tris[t * 3]], b = verts[tris[t * 3 + 1]], c = verts[tris[t * 3 + 2]];
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = hyp3(nx, ny, nz);
    if (l < 1e-12) continue; // a sliver
    nx /= l; ny /= l; nz /= l;
    if (nx * (cx - a[0]) + ny * (cy - a[1]) + nz * (cz - a[2]) > 0) { nx = -nx; ny = -ny; nz = -nz; const s = b; b = c; c = s; }
    planes[k * 4] = nx; planes[k * 4 + 1] = ny; planes[k * 4 + 2] = nz; planes[k * 4 + 3] = nx * a[0] + ny * a[1] + nz * a[2];
    tv.set([a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]], k * 9);
    k++;
  }
  return { shape: 'hull', n: k, planes: planes.subarray(0, k * 4), tv: tv.subarray(0, k * 9), aabb3: { x0, x1, y0, y1, z0, z1 }, centre: [cx, cy, cz] };
}

/** Signed distance of the point to the convex hull (negative inside: the depth to the nearest face) and the outward normal. Exact. */
export function hullQuery(h, x, y, z, out) {
  const P = h.planes, T = h.tv, n = h.n;
  let best = -Infinity, bi = -1;
  for (let i = 0; i < n; i++) { const s = P[i * 4] * x + P[i * 4 + 1] * y + P[i * 4 + 2] * z - P[i * 4 + 3]; if (s > best) { best = s; bi = i; } }
  if (best <= 0) { out.d = best; out.nx = P[bi * 4]; out.ny = P[bi * 4 + 1]; out.nz = P[bi * 4 + 2]; return out; }
  // outside: the nearest point of the faces the point can see (exact: the nearest point of a convex body lies on a face it sees)
  let bd = Infinity, bx = 0, by = 0, bz = 0;
  for (let i = 0; i < n; i++) {
    if (P[i * 4] * x + P[i * 4 + 1] * y + P[i * 4 + 2] * z - P[i * 4 + 3] <= 0) continue;
    const o = i * 9;
    tri(x, y, z, T[o], T[o + 1], T[o + 2], T[o + 3], T[o + 4], T[o + 5], T[o + 6], T[o + 7], T[o + 8]);
    const dx = x - Q[0], dy = y - Q[1], dz = z - Q[2], d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bd) { bd = d2; bx = dx; by = dy; bz = dz; }
  }
  const d = Math.sqrt(bd);
  out.d = d;
  if (d > 1e-12) { out.nx = bx / d; out.ny = by / d; out.nz = bz / d; } else { out.nx = P[bi * 4]; out.ny = P[bi * 4 + 1]; out.nz = P[bi * 4 + 2]; }
  return out;
}

const Q = [0, 0, 0];
// closest point of triangle (a, b, c) to p, into Q (Ericson, Real-Time Collision Detection 5.1.5)
function tri(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) { Q[0] = ax; Q[1] = ay; Q[2] = az; return; }
  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) { Q[0] = bx; Q[1] = by; Q[2] = bz; return; }
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); Q[0] = ax + abx * v; Q[1] = ay + aby * v; Q[2] = az + abz * v; return; }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) { Q[0] = cx; Q[1] = cy; Q[2] = cz; return; }
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); Q[0] = ax + acx * w; Q[1] = ay + acy * w; Q[2] = az + acz * w; return; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); Q[0] = bx + (cx - bx) * w; Q[1] = by + (cy - by) * w; Q[2] = bz + (cz - bz) * w; return; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  Q[0] = ax + abx * v + acx * w; Q[1] = ay + aby * v + acy * w; Q[2] = az + abz * v + acz * w;
}

/** The plan polygon (map x, z) of a convex body, counter-clockwise, as [[x, z], ...] (for ground walls): the hull of the body's vertices projected on the ground. */
export function planPolygon(pts) {
  const p = pts.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-12) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 1e-12) up.pop(); up.push(q); }
  lo.pop(); up.pop();
  return lo.concat(up);
}

/** The 8 corners of an obb. */
export function obbCorners(o) {
  const out = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) {
    out.push([0, 1, 2].map((i) => o.c[i] + a * o.half[0] * o.ax[0][i] + b * o.half[1] * o.ax[1][i] + c * o.half[2] * o.ax[2][i]));
  }
  return out;
}

/** A convex plan polygon for ground walls: pts CCW [[x, z], ...] -> { pts, nx, nz, d } (outward unit edge normals, offsets). */
export function makePoly(pts) {
  const n = pts.length, nx = new Float64Array(n), nz = new Float64Array(n), d = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1;
    nx[i] = ez / l; nz[i] = -ex / l; d[i] = nx[i] * a[0] + nz[i] * a[1]; // CCW in (x, z): the outward normal of edge (ex, ez) is (ez, -ex)
  }
  return { pts, n, nx, nz, d };
}
/** Signed distance of (x, z) to the plan polygon (negative inside) and the outward normal, into out = { d, nx, nz }. */
export function polyQuery(p, x, z, out) {
  const n = p.n;
  let best = -Infinity, bi = 0;
  for (let i = 0; i < n; i++) { const s = p.nx[i] * x + p.nz[i] * z - p.d[i]; if (s > best) { best = s; bi = i; } }
  if (best <= 0) { out.d = best; out.nx = p.nx[bi]; out.nz = p.nz[bi]; return out; }
  let bd = Infinity, bx = 0, bz = 0;
  for (let i = 0; i < n; i++) {
    const a = p.pts[i], b = p.pts[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / L2)), dx = x - (a[0] + ex * t), dz = z - (a[1] + ez * t), d2 = dx * dx + dz * dz;
    if (d2 < bd) { bd = d2; bx = dx; bz = dz; }
  }
  const d = Math.sqrt(bd);
  out.d = d;
  if (d > 1e-12) { out.nx = bx / d; out.nz = bz / d; } else { out.nx = p.nx[bi]; out.nz = p.nz[bi]; }
  return out;
}
