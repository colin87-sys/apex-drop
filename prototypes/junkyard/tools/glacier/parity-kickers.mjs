// Parity of the kickers and authored take-offs against feature_spec.json v3 (PLAN 10.2, rows P4 and P4c).
// Built values are probed on the built mesh surface of the feature by itself (`meshTopOf`), at points the spec gives in metres, and the
// lip, the take-off angle and the radius are recomputed from the probed heights by the spec's own definitions (`takeoff.definitions`).
import { fitCircle } from './parity-lib.mjs'; // the least-squares (Kasa) circle: it reproduces the spec's circle_R_m from its own vertices to 0.01% (median)

/** Rows for the 132 jumps with a riding axis (P4) and, when the sidecar is given, P4c for all 134 meshes. add(row) takes
 *  { id, cls, check, quantity, spec, built, tol, pass?, approx?, note? }. */
export async function checkKickers(C) {
  const { add, T, H, SPEC, geom } = C;
  const Y0 = H.HF.y0, p = [0, 0];
  const worldY = (id, x, z) => { H.worldToMap(x, z, p); return T.meshTopOf(id, p[0], p[1]) + Y0; };
  const jumps = SPEC.features.filter((r) => (r.cls === 'PK' || r.cls === 'AJ') && r.takeoff);
  let n = 0;
  for (const r of jumps) {
    const t = r.takeoff, f = r.geometry.frame, [ox, oz] = f.origin_xz, [fx, fz] = f.forward_xz;
    const at = (s, tt = 0) => worldY(r.id, ox + s * fx - tt * fz, oz + s * fz + tt * fx); // t is to the LEFT of forward: (-fz, fx)
    const V = t.transition_vertices_s_y, built = V.map(([s]) => at(s));
    let worst = 0;
    for (let i = 0; i < V.length; i++) worst = Math.max(worst, Math.abs(built[i] - V[i][1]));
    const base = { id: r.id, cls: r.cls, check: 'P4', approx: r.grade !== 'EXACT' };
    add({ ...base, quantity: `transition vertices (${V.length}): max |built - spec| y (m)`, spec: 0, built: worst, tol: 0.003 });
    // lip: the world y of the surface at lip_xyz
    H.worldToMap(t.lip_xyz[0], t.lip_xyz[2], p);
    const lipTop = T.meshTopOf(r.id, p[0], p[1]) + Y0;
    add({ ...base, quantity: 'lip top height (m)', spec: t.lip_xyz[1], built: lipTop, tol: 0.005 });
    add({ ...base, quantity: 'lip above the terrain (m)', spec: t.lip_above_terrain_m, built: lipTop - (T.baseAt(p[0], p[1]) + Y0), tol: 0.01 });
    // take-off angle: the slope of the built surface between the last two transition vertices
    const k = V.length - 1, ang = Math.atan2(built[k] - built[k - 1], V[k][0] - V[k - 1][0]) * 180 / Math.PI;
    add({ ...base, quantity: 'take-off angle (degrees)', spec: t.takeoff_angle_deg, built: ang, tol: Math.max(0.01 * Math.abs(t.takeoff_angle_deg), 0.05) });
    // radius: the same least-squares circle through the built heights at the spec vertices
    if (t.circle_R_m) {
      const R = fitCircle(V.map(([s], i) => [s, built[i]]));
      add({ ...base, quantity: 'transition radius (m)', spec: t.circle_R_m, built: R, tol: 0.01 * t.circle_R_m });
    }
    n++;
  }
  // P4c: the built surface at every interior cell centre of the stored heightfield
  if (geom) {
    for (const r of SPEC.features) {
      if (r.cls !== 'PK' && r.cls !== 'AJ') continue;
      const h = r.geometry.heightfield_025, f = r.geometry.frame, [ox, oz] = f.origin_xz, [fx, fz] = f.forward_xz;
      const { dims: [ns, nt], data } = geom.get(h.key);
      const fin = (i, j) => i >= 0 && j >= 0 && i < ns && j < nt && Number.isFinite(data[i * nt + j]);
      let sum = 0, cnt = 0, max = 0, bcnt = 0;
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
        const y = data[i * nt + j];
        if (!Number.isFinite(y)) continue;
        const s = h.origin_s + (i + 0.5) * h.ds, tt = h.origin_t + (j + 0.5) * h.dt;
        const d = worldY(r.id, ox + s * fx - tt * fz, oz + s * fz + tt * fx) - y;
        let interior = true;
        for (let a = -1; a <= 1 && interior; a++) for (let b = -1; b <= 1; b++) if (!fin(i + a, j + b)) { interior = false; break; }
        if (!interior) { bcnt++; continue; }
        sum += d * d; cnt++; if (Math.abs(d) > max) max = Math.abs(d);
      }
      const base = { id: r.id, cls: r.cls, check: 'P4c', approx: r.grade !== 'EXACT' };
      add({ ...base, quantity: `heightfield interior cells (${cnt}; ${bcnt} boundary not gated): rms (m)`, spec: 0, built: cnt ? Math.sqrt(sum / cnt) : 0, tol: 0.005 });
      add({ ...base, quantity: 'heightfield interior cells: max (m)', spec: 0, built: max, tol: 0.03 });
    }
  }
  return n;
}
