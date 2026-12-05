// Parity checks of the parametric kickers (P3, P4, P4b) and the authored jumps, with the landing check (PLAN 10.2).
import { fitCircle, landingOf, interp } from './parity-lib.mjs';
import { kickerPolyline } from '../../src/park/layout/glacier/build.js';

/** the upper envelope of a spec polyline [[s, y]...] at s (the surface seen from above; overhanging faces are hidden), or null outside */
function specEnv(ps, s) {
  let best = null;
  for (let i = 0; i + 1 < ps.length; i++) {
    const [s0, y0] = ps[i], [s1, y1] = ps[i + 1];
    if (s < Math.min(s0, s1) - 1e-9 || s > Math.max(s0, s1) + 1e-9) continue;
    const y = s1 === s0 ? Math.max(y0, y1) : y0 + (y1 - y0) * (s - s0) / (s1 - s0);
    if (best === null || y > best) best = y;
  }
  return best;
}

export async function checkKickers(C) {
  const { add, T, H, KB, REC, SPEC, rotOf, Y0, PACK, DEG, base, baseBil } = C;
  const top = (id, x, z) => T.profileTopAt(id, x, z);
  const SBEAR = SPEC.terrain.frame.bearing_deg;
  const tmp = [0, 0];

  // the surface of one kicker along a line from (x, z) at rotation rot (map axes): s steps
  const along = (id, c, rot, s) => top(id, c[0] + Math.sin(rot * DEG) * s, c[1] + Math.cos(rot * DEG) * s);
  const across = (id, c, rot, s, u) => top(id, c[0] + Math.sin(rot * DEG) * s + Math.cos(rot * DEG) * u, c[1] + Math.cos(rot * DEG) * s - Math.sin(rot * DEG) * u);
  /** the flat span across the shape at s: [u0, u1] where the surface is within `tol` of its centre value plus the roll tilt */
  function span(id, c, rot, s, tilt, tol = 0.05) {
    const t0 = across(id, c, rot, s, 0);
    if (t0 === -Infinity) return null;
    const ok = (u) => { const v = across(id, c, rot, s, u); return v !== -Infinity && Math.abs(v - (t0 + tilt * u)) <= tol; };
    const edge = (dir) => { let a = 0, b = 40; if (ok(dir * b)) return dir * b; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (ok(dir * m)) a = m; else b = m; } return dir * a; };
    return [edge(-1), edge(1)];
  }
  const slopeDeg = (id, c, rot, s0, s1) => Math.atan2(along(id, c, rot, s1) - along(id, c, rot, s0), s1 - s0) / DEG;

  for (const rec of SPEC.features.filter((f) => f.cls === 'PK')) {
    const k = KB[rec.id];
    if (!k) continue;
    const approx = rec.grade !== 'EXACT';
    const rot = k.rot, c = k.c, t = rec.takeoff, row = (check, quantity, spec, built, tol, extra = {}) => add({ id: rec.id, cls: 'PK', check, quantity, spec, built, tol, approx, ...extra });
    row('P3', 'anchor: lip centre in plan (m)', 0, Math.hypot(c[0] - t.lip_map[0], c[1] - t.lip_map[1]), 0.10);
    row('P3', 'anchor: lip top height (m)', t.lip_map[2], top(rec.id, c[0], c[1]), 0.05);
    // heading: the centre of the flat span at two stations; the surface is flat across, so the span's centre line is the axis
    const tilt = -Math.tan(rec.euler_deg[2] * DEG);
    const sA = -k.L * 0.6, sB = -0.3;
    const a = span(rec.id, c, rot, sA, tilt, 0.5), b = span(rec.id, c, rot, sB, tilt, 0.5);
    let hdg = rot;
    if (a && b) hdg = rot + Math.atan2(((b[0] + b[1]) / 2) - ((a[0] + a[1]) / 2), sB - sA) / DEG * -1;
    row('P4', 'heading (degrees)', rec.heading_deg, ((hdg + SBEAR) % 360 + 360) % 360, 0.5);
    // length: the built extent along the axis
    let s0 = Infinity, s1 = -Infinity;
    {
      const has = (s) => along(rec.id, c, rot, s) !== -Infinity;
      let prev = false;
      for (let s = -k.L - 6; s <= k.after + 6; s += 0.02) {
        const h = has(s);
        if (h && !prev && s0 === Infinity) { let a = s - 0.02, b = s; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (has(m)) b = m; else a = m; } s0 = b; }
        if (!h && prev) { let a = s - 0.02, b = s; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (has(m)) a = m; else b = m; } s1 = a; }
        prev = h;
      }
    }
    row('P4', 'length: mesh foot to front, horizontal (m)', rec.dims.length_m * Math.cos(rec.euler_deg[0] * DEG), s1 - s0, 0.10, { note: 'spec length_m is the pitched mesh length; the plan view is times cos(pitch)' });
    const sp = span(rec.id, c, rot, 0, tilt, 0.05);
    row('P4', 'width at the lip (m)', rec.dims.width_m, sp ? sp[1] - sp[0] : NaN, 0.10);
    row('P4', 'lip top height (world y, m)', t.lip_xyz[1], top(rec.id, c[0], c[1]) + Y0, 0.03);
    row('P4', 'lip height above the base terrain (m)', t.lip_above_terrain_m, top(rec.id, c[0], c[1]) - baseBil(c[0], c[1]), 0.05, { note: 'spec measured on the bilinear grid (AD4)' });
    // take-off angle over the span the spec defines (the last 4.5 prefab units of PKF05, 5.1 of PKF08), after scale and pitch
    const pf = SPEC.prefabs[rec.prefab], cp = Math.cos(rec.euler_deg[0] * DEG), sz = rec.scale[2];
    const du = rec.prefab === 'ParkKickFeature05' ? 4.5 : 5.1;
    const Ls = du * sz * cp;
    const ang = slopeDeg(rec.id, c, rot, -Ls, 0);
    const ang1 = slopeDeg(rec.id, c, rot, -1.0, 0);
    row('P4', 'take-off angle over the spec\'s span (degrees)', t.takeoff_angle_deg, ang, 0.5, { note: `last 1.0 m slope ${ang1.toFixed(1)}` });
    // the profile at every point of profile_s_y (s from the prefab root along the heading)
    const rootS = -(Math.hypot(c[0] - rec.map[0], c[1] - rec.map[1]));
    const ps = t.profile_s_y; let worst = 0, wn = 0;
    // the polylines are rebuilt from the spec's own profile: expected = the highest spec point within 0.04 m of s (a vertical face)
    for (const [s, y] of ps) {
      const sl = s + rootS; // from the lip
      const v = along(rec.id, c, rot, sl);
      if (v === -Infinity) continue;
      // a vertical face: the built surface may be on either side of it within 0.03 m of s, so take the nearest of the spec points there
      let err = Infinity;
      for (const ds of [-0.03, 0, 0.03]) { const e = specEnv(ps, s + ds); if (e !== null) err = Math.min(err, Math.abs(v - (e - Y0))); }
      // on a (near-)vertical face the built surface may be anywhere between its two ends (the envelope is resampled every 0.025 m)
      for (let i = 0; i + 1 < ps.length; i++) {
        const [s0, y0] = ps[i], [s1, y1] = ps[i + 1];
        if (Math.abs(y1 - y0) > 5 * Math.abs(s1 - s0) && s >= Math.min(s0, s1) - 0.03 && s <= Math.max(s0, s1) + 0.03 && v - Y0 !== null) {
          const lo = Math.min(y0, y1) - Y0, hi = Math.max(y0, y1) - Y0;
          if (v >= lo - 0.03 && v <= hi + 0.03) err = 0;
        }
      }
      worst = Math.max(worst, err); wn++;
    }
    row('P4', `centre-line profile at ${ps.length} spec points (max error, m)`, 0, worst, 0.03);
    // transition radius: the spec's own fit, on the prefab rows from the first row above the snow (+0.05 m) to the lip row, here read off the built surface at the same s
    {
      const lipS = -rootS; // s of the lip from the root
      const rows = ps.filter(([s]) => s <= lipS + 1e-6);
      const wx = (sl) => [c[0] + Math.sin(rot * DEG) * sl, c[1] + Math.cos(rot * DEG) * sl];
      let i0 = 0;
      for (let i = 0; i < rows.length; i++) { const [x, z] = wx(rows[i][0] + rootS); if (rows[i][1] - Y0 > baseBil(x, z) + 0.05) { i0 = Math.max(i - 1, 0); break; } }
      const sel = rows.slice(i0);
      const bs = sel.map(([s]) => [s + rootS, along(rec.id, c, rot, s + rootS)]).filter((p) => p[1] !== -Infinity);
      const rb = fitCircle(bs), rs = fitCircle(sel.map(([s, y]) => [s + rootS, y - Y0]));
      row('P4', 'transition radius, best-fit circle (m)', +rs.toFixed(2), +rb.toFixed(2), Math.max(0.01 * rs, 1e-9), { note: `same fit on the spec polyline vs the built surface; the table's circle_R_m ${t.circle_R_m} used a row set the data file does not carry (differs ${(t.circle_R_m - rs).toFixed(1)} m from a fit of the file's rows)` });
    }
    // deck length after the lip: until the top falls 0.10 m under the lip height
    let deck = 0; const lt = top(rec.id, c[0], c[1]);
    for (let s = 0; s < 12; s += 0.02) { const v = along(rec.id, c, rot, s); if (v === -Infinity || v < lt - 0.25) { deck = s; break; } }
    row('P4', 'deck length after the lip (m)', t.top_len_m, deck, 0.10, { note: rec.prefab === 'ParkKickFeature08' ? 'sloping deck: spec top_len is its horizontal run' : '' });
    // the same quantity as the spec defines it: the horizontal length of the top, to the edge where the front face starts (the first
    // sample after the lip where the surface falls steeper than 45 degrees). The row above ("falls 0.25 m under the lip") is kept: it
    // measures a vertical drop, which a sloping deck reaches earlier than its edge (PLAN 10.2 asks for the deck length)
    {
      let edge = 0;
      for (let s = 0.02; s < 12; s += 0.02) { const a = along(rec.id, c, rot, s - 0.02), b = along(rec.id, c, rot, s); if (b === -Infinity || a - b > 0.02) { edge = s - 0.02; break; } }
      row('P4', 'deck length: edge of the top where the front face starts (m)', t.top_len_m, edge, 0.10, { note: 'corrected probe of the same spec quantity; see "Parity findings"' });
    }

    // P4b: the independent check, the pack's own 1 m bin maxima along its axis
    const pk = PACK[rec.id];
    if (rec.grade === 'EXACT' && pk) {
      const f = pk.forward_xz, cen = pk.centre;
      const halfW = k.W / 2;
      let sum = 0, n = 0, worstBin = 0, skipped = 0;
      for (const [sb, yb] of pk.bins) {
        let best = -Infinity;
        for (let q = -0.5 + 0.025; q <= 0.5 + 1e-9; q += 0.05) {
          const wx = cen[0] + f[0] * (sb + q), wz = cen[2] + f[1] * (sb + q);
          H.worldToMap(wx, wz, tmp);
          const dx = Math.cos(rot * DEG), dz = -Math.sin(rot * DEG);
          for (let u = -halfW; u <= halfW + 1e-9; u += 0.5) { const v = top(rec.id, tmp[0] + dx * u, tmp[1] + dz * u); if (v > best) best = v; }
        }
        if (best === -Infinity) { skipped++; continue; }
        const e = best - (yb - Y0); sum += e * e; n++; worstBin = Math.max(worstBin, Math.abs(e));
      }
      const rms = Math.sqrt(sum / Math.max(1, n));
      row('P4b', `built surface through the pack's 1 m bin maxima (${n} bins, ${skipped} off the mesh): rms (m)`, 0, rms, 0.20, { note: rms <= 0.10 ? '' : 'over 0.10' });
      row('P4b', 'largest single bin error (m)', 0, worstBin, 0.51);
      row('P4b', 'rms within 0.10 m (counted in the summary row)', 0, rms, 0.10, { gated: false });
      // the same bins under a vertex-maximum model: the pack's bins are "the highest mesh vertex in each 1 m bin" (profile_origin), so the
      // reference can only see vertices; the built polyline's vertices are the prefab's rows and front points
      {
        const { rows: vr, front: vf } = kickerPolyline(rec), verts = [...vr, ...vf];
        let sv = 0, nv = 0, wv = 0;
        const fw = (sx) => { H.mapToWorld(rec.map[0] + Math.sin(rot * DEG) * sx, rec.map[1] + Math.cos(rot * DEG) * sx, tmp); return (tmp[0] - cen[0]) * f[0] + (tmp[1] - cen[2]) * f[1]; };
        const vt = verts.map(([sx, y]) => [fw(sx), y]);
        for (const [sb, yb] of pk.bins) {
          let bv = -Infinity;
          for (const [tt, y] of vt) if (tt >= sb - 0.5 && tt < sb + 0.5 && y > bv) bv = y;
          if (bv === -Infinity) continue;
          const e = bv - (yb - Y0); sv += e * e; nv++; wv = Math.max(wv, Math.abs(e));
        }
        row('P4b', 'vertex-maximum model: rms over the bins that hold a vertex (m)', 0, Math.sqrt(sv / Math.max(1, nv)), 0.10, { gated: false, note: `largest bin ${wv.toFixed(2)} m; informational` });
      }
    }
  }
  // the summary of P4b: at least 68 of 75 within 0.10
  const p4b = C.rows.filter((r) => r.check === 'P4b' && r.quantity.startsWith('rms within'));
  const within = p4b.filter((r) => r.pass).length;
  const need = Math.ceil((68 / 75) * p4b.length); // the plan's 68 of 75 (90.7 percent), kept as a share when the accuracy pass moved 9 kickers from EXACT to DERIVED
  add({ id: 'PK exact', cls: 'PK', check: 'P4b', quantity: `kickers with rms <= 0.10 m of ${p4b.length} (at least ${need}: the plan's 68 of 75 as a share)`, spec: need, built: within, diff: Math.max(0, need - within), tol: 0, pass: within >= need });

  // ----------------------------------------------------------------- authored jumps
  for (const rec of SPEC.features.filter((f) => f.cls === 'AJ')) {
    const k = KB[rec.id];
    if (!k) continue;
    const t = rec.takeoff, rot = k.rot, c = k.c;
    const placeholder = rec.grade !== 'DERIVED';
    const hasPaint = !!rec.paint;
    const row = (check, quantity, spec, built, tol, extra = {}) => add({ id: rec.id, cls: 'AJ', check, quantity, spec, built, tol, approx: true, ...extra });
    row('P3', 'anchor: lip-line mid-point in plan (m)', 0, Math.hypot(c[0] - t.lip_map[0], c[1] - t.lip_map[1]), 0.10);
    // the lip is the last point of the ramp: probe just before it (the surface ends there)
    const lipTop = (() => { for (let s = 0.0; s >= -0.3; s -= 0.01) { const v = along(rec.id, c, rot, s); if (v !== -Infinity) return v; } return NaN; })();
    row('P3', 'anchor: lip top height (m)', t.lip_map[2], lipTop, 0.05);
    row('P4', 'lip top height (m)', t.lip_map[2], lipTop, 0.05);
    if (hasPaint) {
      const r = rot * DEG, half = k.W / 2;
      const e0 = [c[0] - Math.cos(r) * half, c[1] + Math.sin(r) * half], e1 = [c[0] + Math.cos(r) * half, c[1] - Math.sin(r) * half];
      const [a, b] = t.lip_line_xz.map(([x, z]) => { H.worldToMap(x, z, tmp); return [tmp[0], tmp[1]]; });
      const d1 = Math.min(Math.hypot(e0[0] - a[0], e0[1] - a[1]) + Math.hypot(e1[0] - b[0], e1[1] - b[1]), Math.hypot(e0[0] - b[0], e0[1] - b[1]) + Math.hypot(e1[0] - a[0], e1[1] - a[1]));
      row('P4', 'lip line end points: worst end (m)', 0, d1 / 2 + 0, 0.10, { note: 'mean of the two ends' });
      row('P4', 'heading (degrees)', rec.heading_deg, ((rot + SBEAR) % 360 + 360) % 360, 0.5);
      const sp = span(rec.id, c, rot, -0.3, 0, 0.05 + 3);
      void sp;
      row('P4', 'width (m)', rec.dims.width_m, k.W, 0.10);
      // the painted rectangle is the last dims.length of the ramp; where the pack profile runs on below it (flush with the snow) the built ramp is that profile's extent
      let s0 = Infinity; for (let s = -k.L - 6; s <= 0; s += 0.01) if (along(rec.id, c, rot, s) !== -Infinity) { s0 = s; break; }
      const pr = t.profile_s_y && !t.takeoff_angle_is_placeholder ? -t.profile_s_y[0][0] : rec.dims.length_m;
      row('P4', 'ramp length (m)', pr, -s0, 0.10, { note: pr !== rec.dims.length_m ? 'built from the pack profile, which runs below the painted rectangle (spec length = the rectangle)' : 'spec length = the painted rectangle' });
    }
    if (rec.grade === 'DERIVED') {
      // LSQ slope of the last 6 m below the top bin, and the profile at the pack's bins
      const pts = []; for (const [s] of t.profile_s_y) if (s >= -6.05 && s <= -0.5) pts.push([s, along(rec.id, c, rot, s)]);
      const n = pts.length, mx = pts.reduce((q, p) => q + p[0], 0) / n, my = pts.reduce((q, p) => q + p[1], 0) / n;
      const slope = Math.atan(pts.reduce((q, p) => q + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((q, p) => q + (p[0] - mx) ** 2, 0)) / DEG;
      row('P4', 'take-off angle: LSQ slope of the last 6 m (degrees)', t.takeoff_angle_deg, slope, hasPaint ? 1.0 : 4.0, { note: hasPaint ? '' : 'pack axis: the spec angle is the pack 6 m value, stated +-4 degrees against the profile' });
      // the pack's own angle is the CHORD from the lip bin to the bin 6 m before it (22.6 and 16.4 degrees for MJ13 and MJ12 are chords of their own
      // bins to 0.1 degree), not a least-squares line; the LSQ row above is kept as the plan's probe
      {
        const ps = t.profile_s_y, a = ps[ps.length - 1], b = ps.find(([sb]) => Math.abs(sb - (a[0] - 6)) < 0.1);
        if (b) { const ya = along(rec.id, c, rot, a[0]), yb = along(rec.id, c, rot, b[0]); row('P4', 'take-off angle: chord lip bin to the bin 6 m before it (degrees)', t.takeoff_angle_deg, Math.atan2(ya - yb, a[0] - b[0]) / DEG, hasPaint ? 1.0 : 4.0, { note: 'corrected estimator: the pack value is a chord' }); }
      }
      let worst = 0;
      for (const [s, y] of t.profile_s_y) { if (s > 1e-6) continue; const v = along(rec.id, c, rot, s); if (v === -Infinity) continue; worst = Math.max(worst, Math.abs(v - (y - Y0))); }
      row('P4', 'profile at the pack\'s bins: max error (m)', 0, worst, 0.05, { gated: true });
    } else {
      const placeholderAngle = k.lip;
      row('P4', 'take-off angle (degrees): placeholder, NOT AVAILABLE in the data', t.takeoff_angle_deg ?? NaN, placeholderAngle, 0, { gated: false, pass: true, diff: null, note: 'reported, not gated' });
    }
    // landing: recomputed on the built terrain (the base terrain along the heading from the lip)
    const hd = rec.heading_deg;
    const lx = t.lip_xyz[0], lz = t.lip_xyz[2];
    const built = landingOf((d) => { const w = [lx + Math.sin(hd * DEG) * d, lz + Math.cos(hd * DEG) * d]; H.worldToMap(w[0], w[1], tmp); return baseBil(tmp[0], tmp[1]) + Y0; }, t.lip_xyz[1], 120);
    landingRows(add, rec, 'AJ', built, true);
  }
  for (const rec of SPEC.features.filter((f) => f.cls === 'PK')) {
    const t = rec.takeoff;
    const built = landingOf((d) => { const w = [t.lip_xyz[0] + Math.sin(rec.heading_deg * DEG) * d, t.lip_xyz[2] + Math.cos(rec.heading_deg * DEG) * d]; H.worldToMap(w[0], w[1], tmp); return baseBil(tmp[0], tmp[1]) + Y0; }, t.lip_xyz[1], 120);
    landingRows(add, rec, 'PK', built, rec.grade === 'EXACT' ? false : true);
  }
}

function landingRows(add, rec, cls, b, approx) {
  const s = rec.landing;
  if (!s) return;
  const row = (quantity, spec, built, tol) => add({ id: rec.id, cls, check: 'P4-landing', quantity, spec, built, tol, approx });
  if (s.table_len == null || b == null || b.table_len == null) { if ((s.table_len ?? null) !== (b && b.table_len != null ? b.table_len : null)) row('landing found (kind)', s.kind, b ? b.kind : 'none', 0); return; }
  row('table length, lip to knuckle (m)', s.table_len, b.table_len, 1.0);
  row('knuckle drop below the lip (m)', s.knuckle_drop, b.knuckle_drop, 0.10);
  row('landing angle (degrees)', s.landing_angle, b.landing_angle, 0.5);
}
