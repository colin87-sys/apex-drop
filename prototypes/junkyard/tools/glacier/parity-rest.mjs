// Parity checks of everything that is not a kicker, jump or rail (P3 anchors, P5 lines, P6 counts, P8 handedness, P10 honesty; PLAN 10).
// Not measured here, and said so in the report: footprint IoU of hips, pads and structures (the mesh footprint is not in the pack),
// the lip spacing of the pipes (the two coping pairs are built from the coping lines, exact by construction), the drawn mesh P2
// (tests/tiles.test.mjs and dist-check D2 read the tile worker's own vertices) and the overlay P7 (tools/glacier/overlay.mjs).
export async function check(C) {
  const { add, SPEC, L, T, H, man } = C;
  const DEG = Math.PI / 180, tmp = [0, 0];
  const BYID = (a) => Object.fromEntries(a.map((x) => [x.id, x]));
  const poles = BYID(L.POLES), trees = BYID(L.TREES), props = BYID(L.PROPS);
  const fences = BYID(L.FENCES);
  const lift = { ...BYID(L.LIFT.stations), ...BYID(L.LIFT.supports) };
  const row = (rec, check, quantity, spec, built, tol, extra = {}) => add({ id: rec.id, cls: rec.cls, check, quantity, spec, built, tol, approx: rec.grade !== 'EXACT', ...extra });
  const dyaw = (a, b) => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; };
  for (const rec of SPEC.features) {
    if (rec.cls === 'GATE') {
      const p = poles[rec.id];
      row(rec, 'P3', 'anchor: plan distance (m)', 0, Math.hypot(p.px - rec.map[0], p.pz - rec.map[1]), 0.10);
      row(rec, 'P3', 'anchor: height (m)', rec.map[2], p.py, 0.05);
      row(rec, 'P4', 'yaw (degrees)', rec.rot_deg, p.rot, 0.1, { diff: dyaw(rec.rot_deg, p.rot) });
      row(rec, 'P4', 'scale', rec.scale[0], p.scale, 0, { diff: Math.abs(rec.scale[0] - p.scale) });
    } else if (rec.cls === 'FENCE') {
      const f = fences[rec.id];
      let worst = 0;
      rec.posts.forEach(([x, , z], i) => { H.worldToMap(x, z, tmp); const q = f.posts[i]; worst = Math.max(worst, q ? Math.hypot(q[0] - tmp[0], q[1] - tmp[1]) : 99); });
      row(rec, 'P3', `all ${rec.posts.length} posts: worst plan distance (m)`, 0, worst, 0.10);
      row(rec, 'P4', 'post count', rec.posts.length, f.posts.length, 0, { diff: Math.abs(rec.posts.length - f.posts.length) });
    } else if (rec.cls === 'LIFT' && lift[rec.id]) {
      const p = lift[rec.id];
      row(rec, 'P3', 'anchor: plan distance (m)', 0, Math.hypot(p.px - rec.map[0], p.pz - rec.map[1]), 0.10);
      row(rec, 'P3', 'anchor: height (m)', rec.map[2] ?? p.py, p.py, 0.05);
      if (rec.scale) row(rec, 'P4', 'scale', rec.scale[0], p.scale, 0.0001, { diff: Math.abs(rec.scale[0] - p.scale) });
    } else if (rec.cls === 'TREE') {
      const p = trees[rec.id];
      row(rec, 'P3', 'anchor: plan distance (m)', 0, Math.hypot(p.px - rec.map[0], p.pz - rec.map[1]), 0.10);
    } else if (rec.cls === 'PROP') {
      const p = props[rec.id];
      row(rec, 'P3', 'anchor: plan distance (m)', 0, Math.hypot(p.px - rec.map[0], p.pz - rec.map[1]), 0.10);
    } else if (rec.cls === 'EDGE') {
      const walls = L.PROFILES.filter((q) => q.edge === rec.id);
      if (!walls.length) continue;
      const a = rec.start_map || null, b = rec.end_map || null;
      const w = walls[0].profile, sd = Math.sin(w.rot * DEG), cd = Math.cos(w.rot * DEG), len = w.pts[w.pts.length - 1][0];
      if (a && b) {
        const e0 = [w.c[0], w.c[1]], e1 = [w.c[0] + sd * len, w.c[1] + cd * len];
        row(rec, 'P3', 'coping line start (m)', 0, Math.min(Math.hypot(e0[0] - a[0], e0[1] - a[1]), Math.hypot(e0[0] - b[0], e0[1] - b[1])), 0.05);
        row(rec, 'P3', 'coping line end (m)', 0, Math.min(Math.hypot(e1[0] - a[0], e1[1] - a[1]), Math.hypot(e1[0] - b[0], e1[1] - b[1])), 0.05);
      }
    } else if (rec.cls === 'MARK') {
      const s = L.BUILT.START_MARK;
      if (s) row(rec, 'P3', 'anchor: plan distance (m)', 0, Math.hypot(s.px - rec.map[0], s.pz - rec.map[1]), 0.10);
    }
  }

  // ---- P5: the fall line at the pack's 10 m stations (tests/fixtures/glacier-fall10m.json, from out/geom_runlines_10m.csv), the lift drop
  {
    const fs = await import('node:fs');
    const F = JSON.parse(fs.readFileSync(new URL('../../tests/fixtures/glacier-fall10m.json', import.meta.url), 'utf8')).rows;
    const Y0 = H.HF.y0;
    let worst = 0, worstG = [], byZone = { Upper: [], Mid: [], Lower: [] };
    const built = F.map(([d, x, z, el]) => { H.worldToMap(x, z, tmp); return [d, T.baseAt(tmp[0], tmp[1]) + Y0, el]; });
    for (const [, y, el] of built) worst = Math.max(worst, Math.abs(y - el));
    add({ id: 'fall line', cls: 'LINE', check: 'P5', quantity: `built elevation at the ${F.length} stations of the pack's 10 m table: max difference (m)`, spec: 0, built: worst, tol: 0.05, note: 'the pack table rounds elevations to 0.01 m and positions to 0.1 m; at a 28 degree slope a 0.05 m position error is 0.03 m of height' });
    // the pack's 10 m grade is the centred difference over +-5 m along the line (checked: rms 0.27 degrees with this definition, 2 to 6 with others)
    const baseY = (x, z) => { H.worldToMap(x, z, tmp); return T.baseAt(tmp[0], tmp[1]) + Y0; };
    for (let i = 0; i + 1 < F.length; i++) {
      const P = F[Math.max(0, i - 1)], dx = F[i + 1][1] - P[1], dz = F[i + 1][2] - P[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      const g = Math.atan2(baseY(F[i][1] - ux * 5, F[i][2] - uz * 5) - baseY(F[i][1] + ux * 5, F[i][2] + uz * 5), 10) / DEG;
      if (F[i][5] !== null) worstG.push(Math.abs(g - F[i][5]));
      byZone[F[i][4]]?.push(g);
    }
    const rms = Math.sqrt(worstG.reduce((a, v) => a + v * v, 0) / worstG.length);
    add({ id: 'fall line', cls: 'LINE', check: 'P5', quantity: '10 m grade against the table: rms (degrees)', spec: 0, built: rms, tol: 0.3 });
    add({ id: 'fall line', cls: 'LINE', check: 'P5', quantity: '10 m grade against the table: max (degrees)', spec: 0, built: Math.max(...worstG), tol: 1.5 });
    const want = { Upper: 29.0, Mid: 20.0, Lower: 13.9 };
    for (const z of Object.keys(want)) add({ id: 'fall line', cls: 'LINE', check: 'P5', quantity: `mean 10 m grade in zone ${z} (degrees)`, spec: want[z], built: byZone[z].reduce((a, v) => a + v, 0) / byZone[z].length, tol: 0.1 });
    const A = L.LIFT.stations.find((s) => s.id === 'LST_A'), Bst = L.LIFT.stations.find((s) => s.id === 'LST_B');
    add({ id: 'lift', cls: 'LIFT', check: 'P5', quantity: 'lift drop, top to bottom station (m)', spec: 694.8, built: A.py - Bst.py, tol: 0.1, note: "the plan's 694.8; the spec's own two station records give 838.38 - 143.08 = 695.30 (both anchors are exact data): the plan figure is inconsistent with its own records" });
  }

  // ---- P6: counts per class and grade; the missing list (PLAN 10.3)
  {
    const want = SPEC.counts, have = {};
    for (const rec of SPEC.features) { const k = `${rec.cls}/${rec.grade}`; have[k] = (have[k] || 0) + 1; }
    for (const [k, n] of Object.entries(want)) add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: `spec records ${k}`, spec: n, built: have[k] || 0, tol: 0 });
    add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: 'manifest rows = spec records', spec: SPEC.features.length, built: L.MANIFEST.length, tol: 0 });
    add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: 'stamp lines', spec: 110, built: L.STAMP_LINES.length, tol: 0 });
    const missing = L.MANIFEST.filter((m) => m.status === 'marker' || m.status === 'not built').map((m) => m.id).sort().join(',');
    const wantMissing = ['X2', 'X3', 'X7', 'X8', 'X9', 'X10', 'X11', 'X12', 'MP1'];
    add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: `the missing list (markers and not built): ${missing}`, spec: 9 + 2, built: L.MANIFEST.filter((m) => m.status === 'marker' || m.status === 'not built').length, tol: 0, note: `plan: ${wantMissing.join(', ')} (the mini pipe mesh is MP1 or its record); plus XR7 and XR8, whose transform makes the pipe axis vertical (upright pieces, not rails)` });
  }

  // ---- P8: handedness. The clockwise order of three landmarks in the built map equals the order in the data's world frame
  {
    const pts = ['LST_A', 'SBX_START', 'LK47'].map((id) => SPEC.features.find((f) => f.id === id));
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const world = pts.map((f) => [f.pos[0], f.pos[2]]), built = pts.map((f) => [f.map[0], f.map[1]]);
    const bx = (id) => { const o = { LST_A: L.LIFT.stations.find((s) => s.id === 'LST_A'), SBX_START: L.BUILT.START_MARK, LK47: L.KICKERS.find((k) => k.id === 'LK47') }[id]; return o.px !== undefined ? [o.px, o.pz] : o.c; };
    const builtPts = ['LST_A', 'SBX_START', 'LK47'].map(bx);
    // map pz runs down the hill like the world's -x; the frame has no mirror: the sign of the signed area flips with the axis choice, and both are compared in map axes
    const spec = Math.sign(cross(...built)), got = Math.sign(cross(...builtPts));
    add({ id: 'landmarks', cls: 'FRAME', check: 'P8', quantity: 'orientation of lift top, boardercross start, LK47 (sign of the signed area)', spec, built: got, tol: 0, note: `data world axes sign ${Math.sign(cross(...world))}; the boardercross start is on +px: ${builtPts[1][0] > 0}` });
    add({ id: 'landmarks', cls: 'FRAME', check: 'P8', quantity: 'the boardercross start is on +px', spec: 1, built: builtPts[1][0] > 0 ? 1 : 0, tol: 0 });
  }

  // ---- P10: honesty. Every record that is not EXACT is in the manifest with its reason and approx = true
  {
    let bad = 0;
    for (const rec of SPEC.features) { const m = man[rec.id]; if (rec.grade !== 'EXACT' && (!m || !m.approx || !m.reason)) bad++; }
    add({ id: 'manifest', cls: 'HONESTY', check: 'P10', quantity: 'non-EXACT records missing approx, grade or reason in the manifest', spec: 0, built: bad, tol: 0 });
  }
}
