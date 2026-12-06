// Parity of everything that is not a kicker, jump, shape or rail (PLAN 10.2 and 10.3): P3 anchors, P4 poles / lift / fences / trees / props / scenery /
// edges / stamps / patches, P5 run lines, P6 counts, P8 handedness, P9 faithful numbers, P10 honesty. Rows: { id, cls, check, quantity, spec, built, tol, approx }.
import fs from 'node:fs';

export async function check(C) {
  const { add, SPEC, L, T, H, man, Y0, geom, stat } = C;
  const tmp = [0, 0];
  const m2 = (x, z) => { H.worldToMap(x, z, tmp); return [tmp[0], tmp[1]]; };
  const BYID = (a) => Object.fromEntries(a.map((x) => [x.id, x]));
  const poles = BYID(L.POLES), trees = BYID(L.TREES), props = BYID(L.PROPS), fences = BYID(L.FENCES), markers = BYID(L.MARKERS), obst = BYID(L.OBSTACLES);
  const lift = { ...BYID(L.LIFT.stations), ...BYID(L.LIFT.supports), ...BYID(L.LIFT.cables) };
  const sceneMesh = BYID(L.SCENERY_MESHES);
  const row = (rec, check, quantity, spec, built, tol, extra = {}) => add({ id: rec.id, cls: rec.cls, check, quantity, spec, built, tol, approx: rec.grade !== 'EXACT', ...extra });
  const dyaw = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
  const anchor = (rec, p, name = 'anchor') => {
    row(rec, 'P3', `${name}: plan distance (m)`, 0, Math.hypot(p.px - rec.map[0], p.pz - rec.map[1]), 0.01);
    row(rec, 'P3', `${name}: height (m)`, rec.map[2], p.py, 0.005);
  };

  for (const rec of SPEC.features) {
    if (rec.cls === 'GATE') {
      const p = poles[rec.id];
      anchor(rec, p);
      row(rec, 'P4', 'yaw (degrees)', rec.rot_deg, p.rot, 0.1, { diff: dyaw(rec.rot_deg, p.rot) });
      row(rec, 'P4', 'pole foot above the built ground (m)', 0, Math.abs(p.py - T.groundAt(p.px, p.pz)), 0.10);
    } else if (rec.cls === 'FENCE') {
      const f = fences[rec.id];
      let wp = 0, wh = 0;
      rec.posts.forEach(([x, y, z], i) => { const q = f.posts[i], mp = m2(x, z); wp = Math.max(wp, q ? Math.hypot(q[0] - mp[0], q[1] - mp[1]) : 99); wh = Math.max(wh, q ? Math.abs(q[2] - (y - Y0)) : 99); });
      row(rec, 'P3', `all ${rec.posts.length} posts: worst plan distance (m)`, 0, wp, 0.01);
      row(rec, 'P3', 'all posts: worst height difference (m)', 0, wh, 0.005);
      row(rec, 'P4', 'post count', rec.posts.length, f.posts.length, 0);
      row(rec, 'P4', 'panel height and length (m)', rec.size.panel_height_m + rec.size.panel_length_m, f.H + f.panel, 0);
    } else if (rec.cls === 'LIFT') {
      const p = lift[rec.id];
      if (rec.kind === 'lift_cable_spline') {
        let w = 0;
        rec.polyline_map.forEach((v, i) => { const q = p.pts[i]; w = Math.max(w, q ? Math.hypot(q[0] - v[0], q[1] - v[1], q[2] - v[2]) : 99); });
        row(rec, 'P4', `every cable vertex (${rec.polyline_map.length}): worst distance (m)`, 0, w, 0.01);
        // the record's anchor is its first spline control point, which lies on the cable (not at its first vertex): 3D distance from it to the built polyline
        let dmin = Infinity;
        for (let i = 0; i + 1 < p.pts.length; i++) {
          const a = p.pts[i], b = p.pts[i + 1], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [rec.map[0] - a[0], rec.map[1] - a[1], rec.map[2] - a[2]];
          const t = Math.max(0, Math.min(1, (q[0] * v[0] + q[1] * v[1] + q[2] * v[2]) / ((v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1e-12)));
          dmin = Math.min(dmin, Math.hypot(q[0] - v[0] * t, q[1] - v[1] * t, q[2] - v[2] * t));
        }
        row(rec, 'P3', 'anchor: distance from the stored map point to the built cable (m)', 0, dmin, 0.01);
      } else {
        anchor(rec, p);
        if (rec.heading_deg !== undefined && p.yaw !== undefined) row(rec, 'P4', 'yaw (degrees)', rec.heading_deg, p.yaw, 0.1, { diff: dyaw(rec.heading_deg, p.yaw) });
      }
    } else if (rec.cls === 'TREE') anchor(rec, trees[rec.id]);
    else if (rec.cls === 'PROP' && props[rec.id]) anchor(rec, props[rec.id]);
    else if (rec.cls === 'PROP' && obst[rec.id]) { // an obstacle: the record's anchor lies in or on its built box
      const o = obst[rec.id], dx = Math.max(o.x0 - rec.map[0], 0, rec.map[0] - o.x1), dz = Math.max(o.z0 - rec.map[1], 0, rec.map[1] - o.z1);
      row(rec, 'P3', 'anchor: distance to the built box (m)', 0, Math.hypot(dx, dz), 0.01);
    } else if (rec.cls === 'OBSTACLE') {
      const o = obst[rec.id], dx = Math.max(o.x0 - rec.map[0], 0, rec.map[0] - o.x1), dz = Math.max(o.z0 - rec.map[1], 0, rec.map[1] - o.z1);
      row(rec, 'P3', 'anchor: distance to the built box (m)', 0, Math.hypot(dx, dz), 0.01);
    } else if (rec.cls === 'MARK') {
      const s = L.BUILT.START_MARK;
      if (s) anchor(rec, s);
    } else if (rec.cls === 'SCENERY') {
      const b = markers[rec.id];
      if (b) anchor(rec, b);
      else if (sceneMesh[rec.id]) { // a flag or a sign: the scene position through the engine's frame equals the stored map point (the mesh part is a child with its own offset)
        const mp = m2(rec.pos[0], rec.pos[2]);
        row(rec, 'P3', 'anchor: scene position through the engine frame, plan distance (m)', 0, Math.hypot(mp[0] - rec.map[0], mp[1] - rec.map[1]), 0.01);
        row(rec, 'P3', 'anchor: scene height through the engine frame (m)', rec.map[2], rec.pos[1] - Y0, 0.005);
      }
    } else if (rec.cls === 'EDGE') {
      const e = L.COPING.find((q) => q.id === rec.id), a = m2(rec.start[0], rec.start[2]), b = m2(rec.end[0], rec.end[2]);
      row(rec, 'P3', 'anchor: both ends, plan distance (m)', 0, Math.max(Math.hypot(e.a[0] - a[0], e.a[1] - a[1]), Math.hypot(e.b[0] - b[0], e.b[1] - b[1])), 0.01);
      row(rec, 'P3', 'anchor: both ends, height (m)', 0, Math.max(Math.abs(e.a[2] - (rec.start[1] - Y0)), Math.abs(e.b[2] - (rec.end[1] - Y0))), 0.005);
    }
  }
  // shapes: anchor = the stored heightfield's own centre cell against the built surface (the meshes carry no separate anchor point)
  if (geom) {
    for (const rec of SPEC.features.filter((r) => ['PIPE', 'HIP', 'COMBO', 'WALL', 'PAD', 'EXTRA', 'SNOW'].includes(r.cls) && r.geometry?.heightfield && r.id !== 'LB11' && r.id !== 'LB12' && !(r.cls === 'PAD' && r.grade !== 'EXACT'))) {
      const h = rec.geometry.heightfield, { dims: [ns, nt], data } = geom.get(h.key), [cx, cz] = h.centre_xz, [fx, fz] = h.forward_xz;
      let best = null;
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
        const y = data[i * nt + j]; if (!Number.isFinite(y)) continue;
        const s = h.origin_s + (i + 0.5) * h.ds, t = h.origin_t + (j + 0.5) * h.dt, d = Math.hypot(s, t);
        if (!best || d < best.d) best = { d, s, t, y };
      }
      if (!best) continue;
      const mp = m2(cx + best.s * fx - best.t * fz, cz + best.s * fz + best.t * fx);
      const top = Math.max(T.meshTopOf(rec.id, mp[0], mp[1]), T.patchTopOf(rec.id, mp[0], mp[1])) + Y0;
      if (!L.MESH_SURFACES.some((m) => m.id === rec.id) && !L.PATCH_SURFACES.some((m) => m.id === rec.id)) continue;
      row(rec, 'P3', `anchor: built surface at the finite cell nearest the centre, ${best.d.toFixed(2)} m from it: height (m)`, best.y, top, rec.grade === 'EXACT' ? 0.03 : 0.001);
    }
  }
  // stamps (110): each polyline node on the decal
  {
    let w = 0;
    SPEC.stamps.forEach((s, i) => s.nodes.forEach(([x, y, z], k) => { const mp = m2(x, z), q = L.STAMP_LINES[i]?.nodes[k]; w = Math.max(w, q ? Math.hypot(q[0] - mp[0], q[1] - mp[1], q[2] - (y - Y0)) : 99); }));
    add({ id: 'stamps', cls: 'STAMP', check: 'P4', quantity: `${SPEC.stamps.length} stamps: every polyline node, worst 3D distance (m)`, spec: 0, built: w, tol: 0.05 });
  }
  // the boardercross course
  {
    const bc = SPEC.boardercross.gates, byName = Object.fromEntries(SPEC.features.filter((f) => f.cls === 'GATE').map((f) => [f.name_index, f.id]));
    let ok = 0;
    bc.forEach((g, i) => { const b = L.GATES[i]; if (b && b.order === g.order && b.colour === g.colour && b.a === byName[g.poles_name_index[0]] && b.b === byName[g.poles_name_index[1]]) ok++; });
    add({ id: 'course', cls: 'GATE', check: 'P4', quantity: 'boardercross: gates in the built course equal to boardercross.gates (order, colour, pair)', spec: bc.length, built: ok, tol: 0 });
    const mz = L.GATES.map((g) => (poles[g.a].pz + poles[g.b].pz) / 2);
    add({ id: 'course', cls: 'GATE', check: 'P4', quantity: 'boardercross: pz of the gate midpoints is monotone (violations)', spec: 0, built: mz.slice(1).filter((v, i) => v < mz[i] - 1e-9).length, tol: 0 });
  }
  // timber pads: patchTop at every finite cell centre
  if (geom) {
    for (const rec of SPEC.features.filter((r) => r.cls === 'PAD' && r.grade !== 'EXACT')) {
      const h = rec.geometry.heightfield, { dims: [ns, nt], data } = geom.get(h.key), [cx, cz] = h.centre_xz, [fx, fz] = h.forward_xz;
      let w = 0, n = 0;
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
        const y = data[i * nt + j]; if (!Number.isFinite(y)) continue;
        const s = h.origin_s + (i + 0.5) * h.ds, t = h.origin_t + (j + 0.5) * h.dt, mp = m2(cx + s * fx - t * fz, cz + s * fz + t * fx);
        w = Math.max(w, Math.abs(T.patchTopOf(rec.id, mp[0], mp[1]) + Y0 - y)); n++;
      }
      row(rec, 'P4c', `height patch at ${n} finite cell centres: max |built - stored| (m)`, 0, w, 0.001, { approx: true });
    }
  }

  // ---- P5: run lines re-sampled every 10 m in full precision on the built base terrain, against the same computed from the native raster here
  {
    const { RUN_LINES } = await import('../../src/park/layout/glacier/data/lines.real.js');
    const S = H.samples(), NX = H.HF.nx, SC = H.HF.scale;
    const raster = (px, pz) => { // independent bilinear read of the native samples (the engine's baseAt is checked against it)
      H.mapToWorld(px, pz, tmp);
      const fx = (tmp[0] - H.HF.x0) / H.HF.spacing, fz = (tmp[1] - H.HF.z0) / H.HF.spacing, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      const a = S[j * NX + i], b = S[j * NX + i + 1], c = S[(j + 1) * NX + i], d = S[(j + 1) * NX + i + 1];
      return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * SC;
    };
    const resample = (pts, step) => {
      const out = [], cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      for (let s = 0, k = 0; s <= cum[cum.length - 1]; s += step) { while (k + 2 < cum.length && cum[k + 1] < s) k++; const t = (s - cum[k]) / ((cum[k + 1] - cum[k]) || 1); out.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t]); }
      return out;
    };
    for (const [name, ln] of Object.entries(RUN_LINES)) {
      const P = resample(ln.pts, 10);
      let we = 0; const gb = [], gr = [];
      // the polyline's point at arc length s (full precision)
      const cumL = [0]; for (let i = 1; i < ln.pts.length; i++) cumL.push(cumL[i - 1] + Math.hypot(ln.pts[i][0] - ln.pts[i - 1][0], ln.pts[i][1] - ln.pts[i - 1][1]));
      const atS = (sv) => { sv = Math.max(0, Math.min(cumL[cumL.length - 1], sv)); let k = 0; while (k + 2 < cumL.length && cumL[k + 1] < sv) k++; const t = (sv - cumL[k]) / ((cumL[k + 1] - cumL[k]) || 1); return [ln.pts[k][0] + (ln.pts[k + 1][0] - ln.pts[k][0]) * t, ln.pts[k][1] + (ln.pts[k + 1][1] - ln.pts[k][1]) * t]; };
      for (let i = 0; i < P.length; i++) {
        we = Math.max(we, Math.abs(T.baseAt(P[i][0], P[i][1]) + Y0 - raster(P[i][0], P[i][1])));
        if (i > 0 && i + 1 < P.length) { // the 10 m grade: the centred difference over +-5 m along the line (the pack's definition)
          const a = atS(i * 10 - 5), b = atS(i * 10 + 5), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          gb.push(Math.atan2(T.baseAt(a[0], a[1]) - T.baseAt(b[0], b[1]), l) / C.DEG); gr.push(Math.atan2(raster(a[0], a[1]) - raster(b[0], b[1]), l) / C.DEG);
        }
      }
      const rms = Math.sqrt(gb.reduce((a, v, i) => a + (v - gr[i]) ** 2, 0) / Math.max(1, gb.length));
      add({ id: `line ${name}`, cls: 'LINE', check: 'P5', quantity: `${P.length} stations every 10 m: elevation, built against the raster, max (m)`, spec: 0, built: we, tol: 0.02 });
      add({ id: `line ${name}`, cls: 'LINE', check: 'P5', quantity: '10 m grade, built against the raster: rms (degrees)', spec: 0, built: rms, tol: 0.1 });
      if (name === 'fall') {
        const th = { UPPER: [], MID: [], LOWER: [] };
        // the thirds are the pack's zones along the line: 0 to 430 m, 430 to 1010 m, 1010 m on (the table's own Upper / Mid / Lower labels)
        P.forEach((q, i) => { if (i < 1 || i + 1 >= P.length) return; const d = i * 10; th[d < 430 ? 'UPPER' : d < 1010 ? 'MID' : 'LOWER'].push(gb[i - 1]); });
        const want = { UPPER: 29.0, MID: 20.0, LOWER: 13.9 };
        for (const z of Object.keys(want)) add({ id: 'line fall', cls: 'LINE', check: 'P5', quantity: `mean 10 m grade, ${z} third (degrees; computed on the old registration in the plan)`, spec: want[z], built: th[z].reduce((a, v) => a + v, 0) / th[z].length, tol: 0.2 });
      }
    }
  }

  // ---- P6: counts per class and grade (the spec's grade), 461 rows, tiers 372 / 17 / 72, the not-built list
  {
    const have = {};
    for (const m of L.MANIFEST) { const k = `${m.cls}/${m.specGrade}`; have[k] = (have[k] || 0) + 1; }
    for (const [k, n] of Object.entries(SPEC.counts)) add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: `manifest rows ${k}`, spec: n, built: have[k] || 0, tol: 0 });
    add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: 'manifest rows = spec records', spec: SPEC.features.length, built: L.MANIFEST.length, tol: 0 });
    add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: 'stamp lines', spec: 110, built: L.STAMP_LINES.length, tol: 0 });
    const tier = { EXACT: 0, DERIVED: 0, 'POSITION-ONLY': 0 };
    for (const m of L.MANIFEST) tier[m.specGrade]++;
    for (const [g, n] of [['EXACT', 372], ['DERIVED', 17], ['POSITION-ONLY', 72]]) add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: `tier ${g} (the spec's grade)`, spec: n, built: tier[g], tol: 0 });
    const missing = L.MANIFEST.filter((m) => m.status !== 'built').map((m) => m.id).sort();
    const want = ['O017', 'O032', 'O035', 'O036', 'O055', 'O056', 'XR1', 'XR2'];
    add({ id: 'counts', cls: 'COUNT', check: 'P6', quantity: `the not-built list: ${missing.join(',')}`, spec: want.length, built: missing.filter((m, i) => m === want[i]).length, tol: 0, diff: missing.length === want.length && missing.every((m, i) => m === want[i]) ? 0 : 1 });
  }

  // ---- P8: handedness
  {
    const ids = ['LST_A', 'SBX_START', 'LK47'], pts = ids.map((id) => SPEC.features.find((f) => f.id === id));
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const built = ids.map((id) => { const o = { LST_A: L.LIFT.stations.find((s) => s.id === 'LST_A'), SBX_START: L.BUILT.START_MARK, LK47: L.KICKERS.find((k) => k.id === 'LK47') }[id]; return o.px !== undefined ? [o.px, o.pz] : o.c; });
    add({ id: 'landmarks', cls: 'FRAME', check: 'P8', quantity: 'orientation of lift top, boardercross start, LK47 (sign of the signed area)', spec: Math.sign(cross(...pts.map((f) => [f.map[0], f.map[1]]))), built: Math.sign(cross(...built)), tol: 0 });
    add({ id: 'landmarks', cls: 'FRAME', check: 'P8', quantity: 'the boardercross start is on +px', spec: 1, built: L.BUILT.SBX_START.px > 0 ? 1 : 0, tol: 0 });
  }

  // ---- P9: the faithful numbers
  {
    const A = await import('../../src/park/layout/glacier/adapt.js');
    add({ id: 'adapt', cls: 'ADAPT', check: 'P9', quantity: 'GRAVITY.REAL (PhysicsManager gravity -10)', spec: 10, built: A.GRAVITY.REAL, tol: 0 });
    add({ id: 'adapt', cls: 'ADAPT', check: 'P9', quantity: 'SPEED_FACTOR = sqrt(15 / 10)', spec: Math.sqrt(1.5), built: A.ADAPT.SPEED_FACTOR, tol: 1e-6 });
    let w = 0;
    for (const k of L.KICKERS) w = Math.max(w, A.ADAPT.SPEED_MAP ? Math.abs(k.v - k.vReal * 1.224745) : Math.abs(k.v - k.vReal));
    add({ id: 'adapt', cls: 'ADAPT', check: 'P9', quantity: `design speeds of ${L.KICKERS.length} kickers against vReal x 1.224745 (SPEED_MAP ${A.ADAPT.SPEED_MAP ? 'on' : 'off'}): worst (m/s)`, spec: 0, built: w, tol: 0.01 });
  }

  // ---- P10: honesty
  {
    let bad = 0;
    for (const rec of SPEC.features) { const m = man[rec.id]; const g = m ? m.grade : null; if ((rec.grade !== 'EXACT' || (m && m.grade !== 'EXACT')) && (!m || !m.approx || !(m.reason || rec.reason))) bad++; }
    add({ id: 'manifest', cls: 'HONESTY', check: 'P10', quantity: 'records not EXACT (or regraded) that are missing approx or a reason in the manifest', spec: 0, built: bad, tol: 0 });
  }
  void fs; void stat;
}
