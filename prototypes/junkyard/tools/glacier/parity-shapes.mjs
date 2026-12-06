// D6 parity of the snow shapes (pipes, hips, combo, wall, pads, X7 to X12, snow bodies) against feature_spec.json v3 (PLAN 10, D6).
// Probed on the mesh surface of the record by itself (`meshTopOf`) at the points the spec gives in metres.
import { fitCircle } from './parity-lib.mjs';

/** rows: { id, cls, check, quantity, spec, built, tol, approx }. C = { add, T, H, SPEC, L, geom, MESHES, hash }. */
export async function checkShapes(C) {
  const { add, T, H, SPEC, L, geom } = C;
  const Y0 = H.HF.y0, p = [0, 0];
  const top = (id, x, z) => { H.worldToMap(x, z, p); return T.meshTopOf(id, p[0], p[1]) + Y0; };
  const recs = SPEC.features.filter((r) => ['PIPE', 'HIP', 'COMBO', 'WALL', 'PAD', 'EXTRA', 'SNOW'].includes(r.cls) && L.MESH_SURFACES.some((m) => m.id === r.id));

  // ---- the pipe sections, per 5 m station: both lips, the floor, both wall heights, the wall radius
  for (const r of recs.filter((q) => q.cls === 'PIPE')) {
    const hf = r.geometry.heightfield, [cx, cz] = hf.centre_xz, [fx, fz] = hf.forward_xz;
    const at = (s, t) => top(r.id, cx + s * fx - t * fz, cz + s * fz + t * fx); // t is to the LEFT of forward
    const base = { id: r.id, cls: r.cls, check: 'P4', approx: r.grade !== 'EXACT' };
    const w = { lipL: 0, lipR: 0, floor: 0, hL: 0, hR: 0, rL: 0, rR: 0 };
    for (const st of r.pipe_sections_5m) {
      const fl = at(st.s, st.left.wall_t_y[0][0]);
      w.floor = Math.max(w.floor, Math.abs(fl - st.floor_y));
      for (const [side, key] of [['left', 'L'], ['right', 'R']]) {
        const q = st[side], lip = at(st.s, q.lip_t);
        w['lip' + key] = Math.max(w['lip' + key], Math.abs(lip - q.lip_y));
        w['h' + key] = Math.max(w['h' + key], Math.abs((lip - fl) - q.height_m));
        // the spec's circle is the least-squares fit through the last n_vertices of wall_t_y (foot to lip: the first row is the floor point); its own rows
        // reproduce circle_R_m to 0.25% (worst of 111 stations x 2)
        // t is stored to 1 mm: on a near-vertical facet (UP2, 82 degrees: 0.16 m of height per mm at the steepest) the height at exactly t is not
        // what the row says, so the built height is the one nearest the row's y over t +- 0.5 mm.
        const R = fitCircle(q.wall_t_y.slice(q.wall_t_y.length - q.n_vertices).map(([t, y]) => {
          let b = at(st.s, t);
          for (const dt of [-0.0005, -0.00025, 0.00025, 0.0005]) { const c = at(st.s, t + dt); if (Math.abs(c - y) < Math.abs(b - y)) b = c; }
          return [t, b];
        }));
        const rel = Math.abs(R - q.circle_R_m) / q.circle_R_m;
        w['r' + key] = Math.max(w['r' + key], rel);
      }
    }
    const n = r.pipe_sections_5m.length;
    add({ ...base, quantity: `lips, left (${n} stations): max |built - spec| y (m)`, spec: 0, built: w.lipL, tol: 0.02 });
    add({ ...base, quantity: `lips, right (${n} stations): max |built - spec| y (m)`, spec: 0, built: w.lipR, tol: 0.02 });
    add({ ...base, quantity: `floor (${n} stations): max |built - spec| y (m)`, spec: 0, built: w.floor, tol: 0.02 });
    add({ ...base, quantity: `wall height, left (${n} stations): max |built - spec| (m)`, spec: 0, built: w.hL, tol: 0.02 });
    add({ ...base, quantity: `wall height, right (${n} stations): max |built - spec| (m)`, spec: 0, built: w.hR, tol: 0.02 });
    add({ ...base, quantity: `wall radius, left (${n} stations): max relative difference`, spec: 0, built: w.rL, tol: 0.01 });
    add({ ...base, quantity: `wall radius, right (${n} stations): max relative difference`, spec: 0, built: w.rR, tol: 0.01 });
  }

  // ---- coping lines: each end within 0.05 m of a built lip. The built lip is the top edge of the pipe's wall in the built mesh; the check is the
  // 3D distance from the end point to the nearest triangle of the three pipe meshes (the end lies ON the built surface), and the nearest
  // such point must be a top edge: no triangle of the same mesh within 0.5 m above it in plan (so it is the top of the wall, not its foot).
  const pipes = L.MESH_SURFACES.filter((m) => ['UP1', 'UP2', 'MP1'].includes(m.id));
  const ptTri = (q, t, o) => { // distance from q to the triangle at t (Ericson, Real-Time Collision Detection 5.1.5)
    const A = [t[o], t[o + 1], t[o + 2]], B = [t[o + 3], t[o + 4], t[o + 5]], Cc = [t[o + 6], t[o + 7], t[o + 8]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const ab = sub(B, A), ac = sub(Cc, A), ap = sub(q, A), d1 = dot(ab, ap), d2 = dot(ac, ap);
    const mk = (u, v) => Math.hypot(q[0] - (A[0] + ab[0] * u + ac[0] * v), q[1] - (A[1] + ab[1] * u + ac[1] * v), q[2] - (A[2] + ab[2] * u + ac[2] * v));
    if (d1 <= 0 && d2 <= 0) return mk(0, 0);
    const bp = sub(q, B), d3 = dot(ab, bp), d4 = dot(ac, bp);
    if (d3 >= 0 && d4 <= d3) return mk(1, 0);
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) return mk(d1 / (d1 - d3), 0);
    const cp = sub(q, Cc), d5 = dot(ab, cp), d6 = dot(ac, cp);
    if (d6 >= 0 && d5 <= d6) return mk(0, 1);
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) return mk(0, d2 / (d2 - d6));
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return mk(1 - (d4 - d3) / ((d4 - d3) + (d5 - d6)), (d4 - d3) / ((d4 - d3) + (d5 - d6)));
    const dn = 1 / (va + vb + vc); return mk(vb * dn, vc * dn);
  };
  for (const e of SPEC.features.filter((q) => q.cls === 'EDGE')) {
    for (const [name, pt] of [['start', e.start], ['end', e.end]]) {
      H.worldToMap(pt[0], pt[2], p);
      const q = [p[0], pt[1] - Y0, p[1]];
      let best = Infinity, bestId = null;
      for (const m of pipes) {
        if (q[0] < m.x0 - 1 || q[0] > m.x1 + 1 || q[2] < m.z0 - 1 || q[2] > m.z1 + 1) continue;
        for (let t = 0; t < m.n; t++) {
          const o = t * 9, t0 = m.tri;
          if (Math.min(t0[o], t0[o + 3], t0[o + 6]) > q[0] + 0.5 || Math.max(t0[o], t0[o + 3], t0[o + 6]) < q[0] - 0.5 || Math.min(t0[o + 2], t0[o + 5], t0[o + 8]) > q[2] + 0.5 || Math.max(t0[o + 2], t0[o + 5], t0[o + 8]) < q[2] - 0.5) continue;
          const d = ptTri(q, t0, o); if (d < best) { best = d; bestId = m.id; }
        }
      }
      add({ id: e.id, cls: 'EDGE', check: 'P4', approx: false, quantity: `coping line ${name}: 3D distance to the built surface of ${bestId} (m)`, spec: 0, built: best, tol: 0.05 });
    }
  }

  // ---- P4c for the shapes with a stored heightfield: the built surface equals it at interior cell centres
  if (geom) {
    // P4c covers every record with a full collider mesh: all but the 2 stairs (LB11, LB12: a convex-hull collider against the drawn stairs) and the 10 timber pads (checked through their patches)
    for (const r of recs) {
      if (r.id === 'LB11' || r.id === 'LB12' || (r.cls === 'PAD' && r.grade !== 'EXACT')) continue;
      const h = r.geometry?.heightfield; if (!h) continue;
      const [cx, cz] = h.centre_xz, [fx, fz] = h.forward_xz;
      const { dims: [ns, nt], data } = geom.get(h.key);
      const fin = (i, j) => i >= 0 && j >= 0 && i < ns && j < nt && Number.isFinite(data[i * nt + j]);
      let sum = 0, cnt = 0, max = 0, bcnt = 0, miss = 0;
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
        const y = data[i * nt + j];
        if (!Number.isFinite(y)) continue;
        const s = h.origin_s + (i + 0.5) * h.ds, tt = h.origin_t + (j + 0.5) * h.dt;
        const b = top(r.id, cx + s * fx - tt * fz, cz + s * fz + tt * fx);
        let interior = true;
        for (let a = -1; a <= 1 && interior; a++) for (let c = -1; c <= 1; c++) if (!fin(i + a, j + c)) { interior = false; break; }
        if (!interior) { bcnt++; continue; }
        if (!Number.isFinite(b)) { miss++; continue; }
        const d = b - y; sum += d * d; cnt++; if (Math.abs(d) > max) max = Math.abs(d);
      }
      const base = { id: r.id, cls: r.cls, check: 'P4c', approx: r.grade !== 'EXACT' };
      add({ ...base, quantity: `heightfield interior cells (${cnt}; ${bcnt} boundary, ${miss} with no mesh): rms (m)`, spec: 0, built: miss ? Infinity : cnt ? Math.sqrt(sum / cnt) : 0, tol: 0.005 });
      add({ ...base, quantity: 'heightfield interior cells: max (m)', spec: 0, built: miss ? Infinity : max, tol: 0.03 });
    }
  }
}
