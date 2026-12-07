// Engine piece E1 (glacier-faithful PLAN 7.11): a mesh surface. A set of triangles in the map frame whose TOP is the snow:
// the rider is always on the highest triangle over the point (an overhang, a tunnel or the underside of a bridge is not rideable).
// Pure, no three.js. The triangles are instanced by the layout (map frame, Float32, 9 numbers per triangle: px, py, pz three times).
//   makeMeshSurface({ id, tri })      builds the 2 m cell lists over the plan box
//   meshTopAt(o, px, pz)              the highest plane height of the triangles of that cell that contain the point in plan; -Infinity if none
//   meshAddAt(o, px, pz, base)        max(0, top - base): what the surface adds to the terrain
//   meshOutline(o, baseAt)            the convex hull in plan of the vertices more than 0.2 m above the terrain (for footprints.js)
// meshTopAt and meshAddAt do not allocate. Containment is two passes. First the plan's rule: a triangle contains the point when its barycentric
// weights are all >= -EDGE (1e-6), and the answer is the highest plane height among those. Only if no triangle contains the point, a second pass
// accepts a triangle whose plan is within MARGIN (1 mm) of the point (its height clamped to the triangle's own vertex heights). D4/D5 finding: a
// point that lies exactly on the OUTER edge of a mesh in the spec (the first transition vertex is the back edge of 44 kickers) falls 0.3 to
// 0.5 mm outside the built mesh, because the spec's vertices are good to 0.1 mm and its matrices to 5 decimals ("a point 40 m from the root moves
// under 1 mm", spec formats.precision) and the triangles are Float32 in the map frame (6e-5 m at 1,000 m). MARGIN is the spec's own stated
// precision. Seams between triangles are exact (neighbours share their Float32 vertices), so the margin never changes an answer inside a mesh.
// A triangle with no plan area (vertical in plan) is skipped.
export const CELL = 2;
export const EDGE = 1e-6;
export const MARGIN = 1e-3;
const STRICT_MARGIN = 1e-5; // m: the loose pass of a strict surface (REVIEW_C 6.4 B): a point 0.1 to 0.9 mm outside a thin box's plan edge is not a top
const STEEP_NY = 0.3;
const MIN_AREA2 = 1e-12; // twice the plan area under which a triangle is vertical in plan

export function makeMeshSurface({ id, tri, strict = false }) {
  const n = Math.floor(tri.length / 9);
  // per triangle, the barycentric form (Float64): weights l1, l2 from the point, l3 = 1 - l1 - l2, and the three heights
  const bar = new Float64Array(n * 12); // cx, cz, a, b, c, d, yA, yB, yC, t1, t2, t3  (l1 = a (px-cx) + b (pz-cz), l2 = c (px-cx) + d (pz-cz); t = -MARGIN / altitude)
  const live = new Uint8Array(n), wall = new Uint8Array(n);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ax = tri[o], ay = tri[o + 1], az = tri[o + 2], bx = tri[o + 3], by = tri[o + 4], bz = tri[o + 5], cx = tri[o + 6], cy = tri[o + 7], cz = tri[o + 8];
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(den) < MIN_AREA2) continue; // no plan area
    live[t] = 1;
    if (strict) { // a face steeper than STEEP_NY (normal's y under 0.3, about 73 degrees) is a wall: the 1 mm loose margin never lifts a point onto it (it is not a top)
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (Math.abs(ny) < STEEP_NY * Math.hypot(nx, ny, nz)) wall[t] = 1;
    }
    const k = t * 12, ad = Math.abs(den);
    bar[k + 9] = -MARGIN * Math.hypot(bx - cx, bz - cz) / ad; bar[k + 10] = -MARGIN * Math.hypot(cx - ax, cz - az) / ad; bar[k + 11] = -MARGIN * Math.hypot(ax - bx, az - bz) / ad;
    bar[k] = cx; bar[k + 1] = cz; bar[k + 2] = (bz - cz) / den; bar[k + 3] = (cx - bx) / den; bar[k + 4] = (cz - az) / den; bar[k + 5] = (ax - cx) / den;
    bar[k + 6] = ay; bar[k + 7] = by; bar[k + 8] = cy;
    x0 = Math.min(x0, ax, bx, cx); x1 = Math.max(x1, ax, bx, cx); z0 = Math.min(z0, az, bz, cz); z1 = Math.max(z1, az, bz, cz);
  }
  if (!isFinite(x0)) { x0 = x1 = z0 = z1 = 0; }
  const nx = Math.max(1, Math.ceil((x1 - x0) / CELL)), nz = Math.max(1, Math.ceil((z1 - z0) / CELL));
  // cell lists (CSR): the triangles whose plan triangle touches the cell (bounding box, then the triangle's three edges as separating lines)
  const count = new Int32Array(nx * nz + 1);
  const each = (fn) => {
    for (let t = 0; t < n; t++) {
      if (!live[t]) continue;
      const o = t * 9;
      const ax = tri[o], az = tri[o + 2], bx = tri[o + 3], bz = tri[o + 5], cx = tri[o + 6], cz = tri[o + 8];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - z0) / CELL)), j1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (touches(ax, az, bx, bz, cx, cz, x0 + i * CELL - MARGIN, z0 + j * CELL - MARGIN, x0 + (i + 1) * CELL + MARGIN, z0 + (j + 1) * CELL + MARGIN)) fn(j * nx + i, t);
      }
    }
  };
  each((c) => { count[c + 1]++; });
  for (let c = 0; c < nx * nz; c++) count[c + 1] += count[c];
  const list = new Int32Array(count[nx * nz]), fill = count.slice(0, nx * nz);
  each((c, t) => { list[fill[c]++] = t; });
  return { id, n, tri, strict, wall, bar, cellStart: count, cellTris: list, x0, x1, z0, z1, nx, nz, inv: 1 / CELL, live: live.reduce((a, b) => a + b, 0) }; // live = triangles with plan area
}

// does the plan triangle (a, b, c) touch the rectangle [rx0, rx1] x [rz0, rz1]? (separating-axis test with a small tolerance: a list may be
// larger than needed, never smaller)
function touches(ax, az, bx, bz, cx, cz, rx0, rz0, rx1, rz1) {
  const e = 1e-9;
  if (Math.max(ax, bx, cx) < rx0 - e || Math.min(ax, bx, cx) > rx1 + e || Math.max(az, bz, cz) < rz0 - e || Math.min(az, bz, cz) > rz1 + e) return false;
  const ex = [bx - ax, cx - bx, ax - cx], ez = [bz - az, cz - bz, az - cz], px = [ax, bx, cx], pz = [az, bz, cz];
  const area = ex[0] * ez[1] - ez[0] * ex[1];
  const sg = area >= 0 ? 1 : -1;
  for (let k = 0; k < 3; k++) {
    // outward normal of edge k (for the triangle's orientation); the rectangle is outside if all four corners are on the outer side
    const nx = sg * ez[k], nz = -sg * ex[k], d = nx * px[k] + nz * pz[k];
    const lo = Math.min(nx * rx0, nx * rx1) + Math.min(nz * rz0, nz * rz1); // the corner nearest the triangle's inside
    if (lo > d + e * (Math.abs(nx) + Math.abs(nz))) return false;
  }
  return true;
}

// plan distance from the point to the triangle at tri[o..o+8] is at most MARGIN (the point is outside it: the distance to its nearest edge)
function withinMargin(tri, o, px, pz) {
  for (let e = 0; e < 3; e++) {
    const a = o + e * 3, b = o + ((e + 1) % 3) * 3, ax = tri[a], az = tri[a + 2], dx = tri[b] - ax, dz = tri[b + 2] - az, l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
    if (Math.hypot(px - ax - dx * t, pz - az - dz * t) <= STRICT_MARGIN) return true;
  }
  return false;
}

/** The highest plane height among the triangles of the point's cell that contain the point in plan; -Infinity if none. */
export function meshTopAt(o, px, pz) {
  if (px < o.x0 - MARGIN || px > o.x1 + MARGIN || pz < o.z0 - MARGIN || pz > o.z1 + MARGIN) return -Infinity;
  let i = ((px - o.x0) * o.inv) | 0, j = ((pz - o.z0) * o.inv) | 0;
  if (i >= o.nx) i = o.nx - 1; if (j >= o.nz) j = o.nz - 1; if (i < 0) i = 0; if (j < 0) j = 0;
  const c = j * o.nx + i, end = o.cellStart[c + 1], bar = o.bar, list = o.cellTris;
  let top = -Infinity, loose = -Infinity;
  for (let k = o.cellStart[c]; k < end; k++) {
    const q = list[k] * 12, dx = px - bar[q], dz = pz - bar[q + 1];
    const l1 = bar[q + 2] * dx + bar[q + 3] * dz, l2 = bar[q + 4] * dx + bar[q + 5] * dz, l3 = 1 - l1 - l2;
    if (l1 < bar[q + 9] || l2 < bar[q + 10] || l3 < bar[q + 11]) continue; // more than MARGIN outside an edge
    let y = l1 * bar[q + 6] + l2 * bar[q + 7] + l3 * bar[q + 8];
    if (l1 >= -EDGE && l2 >= -EDGE && l3 >= -EDGE) { if (y > top) top = y; continue; }
    if (o.strict && (o.wall[list[k]] || !withinMargin(o.tri, list[k] * 9, px, pz))) continue; // `strict` (540 INDY): not a wall face, and the point must really lie within MARGIN of the triangle in plan, not only of its three edge lines
    const lo = Math.min(bar[q + 6], bar[q + 7], bar[q + 8]), hi = Math.max(bar[q + 6], bar[q + 7], bar[q + 8]);
    y = y < lo ? lo : y > hi ? hi : y;
    if (y > loose) loose = y;
  }
  return top > -Infinity ? top : loose;
}

/** What the surface adds to the terrain whose height is `base` at the point. */
export function meshAddAt(o, px, pz, base) {
  const t = meshTopAt(o, px, pz) - base;
  return t > 0 ? t : 0;
}

/** Convex hull in plan (counter-clockwise, [[px, pz], ...]) of the triangle vertices more than 0.2 m above the terrain `baseAt(px, pz)`. [] if none. */
export function meshOutline(o, baseAt, minAbove = 0.2) {
  const pts = [], tri = o.tri, seen = new Set();
  for (let t = 0; t < o.n; t++) {
    for (let v = 0; v < 3; v++) {
      const px = tri[t * 9 + v * 3], py = tri[t * 9 + v * 3 + 1], pz = tri[t * 9 + v * 3 + 2], key = px + ',' + pz;
      if (seen.has(key)) continue;
      seen.add(key);
      if (py - baseAt(px, pz) > minAbove) pts.push([px, pz]);
    }
  }
  return convexHull(pts);
}

export function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop();
  return lo.concat(up);
}
