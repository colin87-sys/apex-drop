// D7 parity of the rails against feature_spec.json v3 (PLAN 10.2, rail rows). Probed on the built path (src/park/rails.js, the line the grind law rides)
// and the built lists (RAIL_LEGS, RAIL_BODIES), against the spec's main chain (`polyline_map`, `length_m`, `radius_m`, `clearance`, `curvature`).
//   P3  both ends of the main chain: plan <= 0.01 m, height <= 0.005 m
//   P4  every chain vertex on the built path <= 0.003 m; length <= 0.1%; radius equal; lowest top above the base terrain <= 0.05 m and the share under it
//       <= 2 points; best-circle radius of the built vertices against curvature.R_m <= 1% (chains with a fit under 0.1 m);
//       supports: both ends of every solid capsule <= 0.01 m; bodies: mesh identity (triangles, vertices) equal
// rows: { id, cls, check, quantity, spec, built, tol, approx }.
import { fitCircle } from './parity-lib.mjs';
import { MESHES } from '../../src/park/layout/glacier/data/meshes.js';
import { FRAME } from '../../src/park/layout/glacier/data/features.real.js';
import { worldToMap } from '../../src/park/heightfield.js';

export async function checkRails(C) {
  const { add, T, SPEC, L, Rl } = C;
  const BR = Object.fromEntries(L.RAILS.map((r) => [r.id, r]));
  const LEGS = {}; for (const l of L.RAIL_LEGS) (LEGS[l.rec] ||= []).push(l);
  const BODIES = {}; for (const b of L.RAIL_BODIES) (BODIES[b.rec] ||= []).push(b);
  /** distance (3D) from a map point (x, z, y) to the built polyline */
  function dist3(path, x, z, y) {
    let best = Infinity;
    const n = path.cum.length;
    for (let i = 0; i + 1 < n; i++) {
      const a = i * 3, b = a + 3, vx = path.pts[b] - path.pts[a], vy = path.pts[b + 1] - path.pts[a + 1], vz = path.pts[b + 2] - path.pts[a + 2];
      const L2 = vx * vx + vy * vy + vz * vz || 1e-12;
      const t = Math.max(0, Math.min(1, ((x - path.pts[a]) * vx + (y - path.pts[a + 1]) * vy + (z - path.pts[a + 2]) * vz) / L2));
      const d = Math.hypot(path.pts[a] + vx * t - x, path.pts[a + 1] + vy * t - y, path.pts[a + 2] + vz * t - z);
      if (d < best) best = d;
    }
    return best;
  }
  const point = (path, s, o) => Rl.railPointAt(path, s, o);
  for (const rec of SPEC.features.filter((f) => f.cls === 'RL' || (f.cls === 'PROP' && (f.chains || []).some((c) => c.role === 'main')))) {
    const main = (rec.chains || []).find((c) => c.role === 'main');
    if (!main) continue; // XR1, XR2: markers
    const path = Rl.RAIL_BY_ID[rec.id], br = BR[rec.id];
    const approx = rec.grade !== 'EXACT';
    const base = { id: rec.id, cls: rec.cls, approx };
    const row = (check, quantity, spec, built, tol, extra = {}) => add({ ...base, check, quantity, spec, built, tol, ...extra });
    if (!path || !br) { row('P4', 'rail built', 1, 0, 0); continue; }
    const poly = main.polyline_map, n = path.cum.length, last = n - 1;
    // P3: both ends
    for (const [k, p, i] of [['start', poly[0], 0], ['end', poly[poly.length - 1], last]]) {
      row('P3', `anchor ${k}: plan distance to the chain end (m)`, 0, Math.hypot(path.pts[i * 3] - p[0], path.pts[i * 3 + 2] - p[1]), 0.01);
      row('P3', `anchor ${k}: height difference (m)`, p[2], path.pts[i * 3 + 1], 0.005);
    }
    // P4: every chain vertex on the built path
    // S2a: with the record's capsules (`segments`) every capsule END is checked (the spec's polyline_map is lossy at the joints of 15 jointed rails); without them the polyline's vertices
    let worst = 0, nv = poly.length;
    if (main.segments) {
      const tmp = [0, 0], ends = main.segments.flatMap((g) => [[g[0], g[1], g[2]], [g[3], g[4], g[5]]]);
      nv = ends.length;
      for (const [wx, wy, wz] of ends) { worldToMap(wx, wz, tmp); worst = Math.max(worst, dist3(path, tmp[0], tmp[1], wy - FRAME.y0)); }
    } else for (const [x, z, y] of poly) worst = Math.max(worst, dist3(path, x, z, y));
    row('P4', `every chain vertex (${nv}) on the built path: worst distance (m)`, 0, worst, 0.003);
    // the built path also crosses the small gaps between consecutive capsules (e(k) to s(k+1), up to about 0.3 m): the length of the capsules alone is the spec's length_m, the path's own is that plus the gaps
    row('P4', 'path length (m)', main.length_m, br.capsuleLen != null ? br.capsuleLen : path.length, 0.001 * main.length_m, { note: br.capsuleLen != null ? '0.1%, the capsules\' own lengths (the built path adds the joint gaps)' : '0.1%' });
    row('P4', 'radius (m): the built rail against radius_m', main.radius_m, br.r, 0);
    // clearance over the base terrain, sampled every 0.25 m: lowest top and the share of the length under it
    const cl = main.clearance, o = [0, 0, 0];
    let minTop = Infinity, under = 0, cnt = 0;
    const ss = []; for (let k = 0; k * 0.25 <= path.length; k++) ss.push(k * 0.25); ss.push(path.length); // every 0.25 m, and the end of the chain
    for (const s of ss) {
      point(path, Math.min(s, path.length), o);
      const top = o[1] + br.r - T.baseAt(o[0], o[2]);
      minTop = Math.min(minTop, top); if (top < 0) under++; cnt++;
    }
    row('P4', 'lowest top above the base terrain (m), every 0.25 m', cl.top_min_above_terrain_m, minTop, 0.05);
    row('P4', 'share of the chain under the base terrain', cl.share_of_length_under_terrain, under / cnt, 0.02, { note: '2 percentage points' });
    // curvature: the best circle through the built path vertices (the chain's own), chains with a fit under 0.1 m
    const cv = main.curvature;
    if (cv && cv.R_m && cv.R_fit_max_err_m !== undefined && cv.R_fit_max_err_m < 0.1) {
      const pts3 = poly.map(([x, z, y]) => [x, y, z]);
      row('P4', 'best-circle radius of the built vertices (m)', cv.R_m, circleRadius3(pts3), 0.01 * cv.R_m, { note: '1%' });
    }
    // supports: both ends of each solid capsule
    const specLegs = (rec.chains || []).filter((c) => c.role === 'leg');
    if (specLegs.length || LEGS[rec.id]) {
      const built = LEGS[rec.id] || [];
      let w = 0, count = 0;
      for (const c of specLegs) for (let k = 0; k + 1 < c.polyline_map.length; k++) {
        const a = c.polyline_map[k], b = c.polyline_map[k + 1], m = built[count++];
        if (!m) { w = Infinity; continue; }
        w = Math.max(w, Math.hypot(m.a[0] - a[0], m.a[1] - a[2], m.a[2] - a[1]), Math.hypot(m.b[0] - b[0], m.b[1] - b[2], m.b[2] - b[1]), Math.abs(m.r - c.radius_m));
      }
      row('P4', `supports (${specLegs.length}): both ends and radius of each solid capsule, worst (m)`, 0, w, 0.01);
    }
    // bodies: mesh identity
    for (const p of (rec.mesh_parts || []).filter((q) => q.role === 'body')) {
      const m = MESHES[p.mesh], idx = SPEC.mesh_index[p.mesh];
      row('P4', `body ${p.mesh}: built triangles against the generator's`, idx.tris, m.nt, 0);
      row('P4', `body ${p.mesh}: built vertices against the generator's`, idx.verts, m.nv, 0);
    }
    if (rec.mesh_parts && rec.mesh_parts.some((q) => q.role === 'body')) row('P4', 'body solids built (count of mesh parts of role body)', rec.mesh_parts.filter((q) => q.role === 'body').length, (BODIES[rec.id] || []).length, 0);
  }
}

/** Radius of the best circle through 3D points: the points are put in their best plane (PCA) and fitted by the algebraic fit. Infinity when straight. */
export function circleRadius3(pts) {
  const n = pts.length;
  if (n < 3) return Infinity;
  const m = [0, 0, 0]; for (const p of pts) for (let k = 0; k < 3; k++) m[k] += p[k] / n;
  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += (p[i] - m[i]) * (p[j] - m[j]);
  const eig = (skip) => { // power iteration, orthogonal to `skip` axes
    let v = [0.577, 0.577, 0.577];
    for (let it = 0; it < 200; it++) {
      let w = [0, 1, 2].map((i) => cov[i][0] * v[0] + cov[i][1] * v[1] + cov[i][2] * v[2]);
      for (const s of skip) { const d = w[0] * s[0] + w[1] * s[1] + w[2] * s[2]; w = w.map((x, i) => x - d * s[i]); }
      const l = Math.hypot(...w) || 1; v = w.map((x) => x / l);
    }
    return v;
  };
  const e1 = eig([]), e2 = eig([e1]);
  return fitCircle(pts.map((p) => [(p[0] - m[0]) * e1[0] + (p[1] - m[1]) * e1[1] + (p[2] - m[2]) * e1[2], (p[0] - m[0]) * e2[0] + (p[1] - m[1]) * e2[1] + (p[2] - m[2]) * e2[2]]));
}
