// Parity checks of the rails (P3, P4 rail rows; PLAN 10.2): the spec's measured points against the built rail path
// (src/park/rails.js, the path the grind law rides), the path length, and for the EXACT rails the angle and the heading.
// Rows of a record are gated as the plan says: EXACT 0.10 m plan / 0.05 m height / 0.5% length / 0.5 degrees; DERIVED and
// POSITION-ONLY: the known points on the built path within 0.10 m, the length within 2% (POSITION-ONLY rows are `approx`).
export async function check(C) {
  const { add, SPEC, L, Rl, rotOf } = C;
  const DEG = Math.PI / 180;
  const BR = Object.fromEntries(L.RAILS.map((r) => [r.id, r]));
  /** distance (plan, height) from a map point to the built path: the nearest path sample's plan distance and the height difference there */
  function nearest(path, x, z) {
    let best = Infinity, by = 0;
    const n = path.cum.length;
    for (let i = 0; i + 1 < n; i++) {
      const ax = path.pts[i * 3], az = path.pts[i * 3 + 2], bx = path.pts[i * 3 + 3], bz = path.pts[i * 3 + 5], vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1e-12;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2)), d = Math.hypot(ax + vx * t - x, az + vz * t - z);
      if (d < best) { best = d; by = path.pts[i * 3 + 1] + (path.pts[i * 3 + 4] - path.pts[i * 3 + 1]) * t; }
    }
    return { d: best, y: by };
  }
  for (const rec of SPEC.features.filter((f) => f.cls === 'RL' || f.cls === 'RL_EXTRA' || f.cls === 'RL_SPLINE')) {
    const path = Rl.RAIL_BY_ID[rec.id], br = BR[rec.id];
    if (!path || !br) continue;
    const approx = rec.grade !== 'EXACT';
    const row = (check, quantity, spec, built, tol, extra = {}) => add({ id: rec.id, cls: rec.cls, check, quantity, spec, built, tol, approx, ...extra });
    const pts = [];
    if (rec.start_map && rec.end_map && (Math.hypot(rec.start_map[0] - rec.end_map[0], rec.start_map[1] - rec.end_map[1]) > 1e-6 || rec.cls === 'RL_SPLINE')) pts.push(rec.start_map, rec.end_map);
    else pts.push(rec.map || rec.start_map);
    pts.forEach((p, i) => {
      if (!p) return;
      const n = nearest(path, p[0], p[1]);
      row('P3', `anchor ${pts.length > 1 ? (i ? 'end' : 'start') : 'point'}: plan distance to the built path (m)`, 0, n.d, 0.10);
      if (rec.grade === 'EXACT' || rec.grade === 'DERIVED') row('P3', `anchor ${pts.length > 1 ? (i ? 'end' : 'start') : 'point'}: height difference on the built path (m)`, p[2], n.y, 0.05);
    });
    const len = rec.dims?.path_length_m;
    if (len) row('P4', 'path length (m)', len, path.length, rec.grade === 'EXACT' ? 0.005 * len : 0.02 * len, { note: rec.grade === 'EXACT' ? '0.5%' : '2%' });
    if (rec.grade === 'EXACT' && rec.start_map && rec.end_map) {
      const a = rec.start_map, b = rec.end_map, h = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const specAng = Math.atan2(Math.abs(b[2] - a[2]), h) / DEG, specHdg = Math.atan2(b[0] - a[0], b[1] - a[1]) / DEG;
      const n = path.cum.length, p0 = [path.pts[0], path.pts[1], path.pts[2]], p1 = [path.pts[(n - 1) * 3], path.pts[(n - 1) * 3 + 1], path.pts[(n - 1) * 3 + 2]];
      const bh = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
      row('P4', 'angle from level (degrees)', +specAng.toFixed(2), Math.atan2(Math.abs(p1[1] - p0[1]), bh) / DEG, 0.5);
      let dh = Math.abs(Math.atan2(p1[0] - p0[0], p1[2] - p0[2]) / DEG - specHdg); dh = Math.min(dh, 360 - dh, Math.abs(dh - 180), Math.abs(dh - 180 + 360));
      row('P4', 'heading, either direction (degrees)', +specHdg.toFixed(2), Math.atan2(p1[0] - p0[0], p1[2] - p0[2]) / DEG, 0.5, { diff: dh });
    }
  }
  void rotOf;
}
