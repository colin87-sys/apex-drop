// Glacier map: the builder. Turns the records of feature_spec.json (data/features.real.js) into the engine's own data
// shapes, with new geometry for every feature: nothing of map 1 is reused. Pure: no three.js, no DOM.
//   build()  -> { KICKERS, PROFILES, RAILS, POLES, GATES, LIFT, FENCES, TREE_LIST, PROPS, MARKERS, STAMP_LINES, MANIFEST }
// Every record of the spec has one MANIFEST row: { id, cls, grade, approx, status: 'built' | 'marker' | 'not built' |
// 'hidden', as, ref, reason, notes }. `approx` is true for every record that is not EXACT (derived or placeholder), and
// the switch GLACIER.SHOW_APPROX = false leaves those out. Plan: glacier-faithful/PLAN.md sections 3, 5, 7, 14.
import { FEATURES, STAMPS, FRAME } from './data/features.real.js';
const PREFABS = {}; // D2: the revision 2 prefab rows are gone; gkick/gjump are rewritten from the meshes in D5 (glacier layout tests are red until then)
import { makeProfile } from '../../profileShape.js';
import { worldToMap, hfAt } from '../../heightfield.js';
import { ADAPT, GLACIER, designSpeedOf } from './adapt.js';

const DEG = Math.PI / 180;
const Y0 = FRAME.y0;
const BEARING = FRAME.bearing_deg;
const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const rotOf = (headingDeg) => +wrap180(headingDeg - BEARING).toFixed(4);
const hyp = Math.hypot;
const tmp = [0, 0];
const m2 = (x, z) => { worldToMap(x, z, tmp); return [tmp[0], tmp[1]]; };

// ---------------------------------------------------------------------------------------------------------
// Placeholder tables (one place, so a measurement replaces them in one line: PLAN 7.5 AJ_PLACEHOLDER, 7.6, 7.7)
// ---------------------------------------------------------------------------------------------------------
export const PLACEHOLDER = {
  SIDE_WALL_DEG: 80, // kicker and jump side walls (AD7; below the data resolution)
  AJ_BOX_RAMP_SHARE: 0.5, // a box-only take-off: the ramp is half the mesh box
  AJ_WIDTH_CAP: 12, // the width of a profiled non-paint jump: the mesh width includes the skirt
  RAINBOW_RISE: 0.08, // rise of a rainbow rail as a share of its span
  PAD_SIDE: 1.0, // butter pad sides: tan(45 degrees)
  WOOD_SIDE_DEG: 80, // wood pads and structures: box sides
  HIP_TAPER: 0.2, // hips: the outer share of the half width over which the shape falls to the snow
  PIPE_R_CAP_MARGIN: 2, // a pipe wall's radius: at most half the lip spacing minus this
  GATE_POLE_H: 2.2, GATE_POLE_R: 0.05,
  FENCE_POST_H: 1.2,
  TREE_SCALE: 1.5, // a tree of 9 m (the engine's fir model is 6 m at scale 1)
  SUPPORT_H: 12, // lift support height
  LIFT_STATION_H: 6,
};

/** Rail kinds: how the engine's rail data is shaped for each of the pack's 22 kinds. d is the placeholder section (m). */
export const RAIL_KINDS = {
  log: { shape: 'pipe', d: 0.45, material: 'log', colour: null },
  bar: { shape: 'round', d: 0.06, colour: 'orange' }, bar_curve: { shape: 'round', d: 0.06, colour: 'orange' },
  bar_kink: { shape: 'round', d: 0.06, colour: 'orange' }, bar_step: { shape: 'round', d: 0.06, colour: 'orange' },
  arc: { shape: 'round', d: 0.06, colour: 'orange' }, wave: { shape: 'round', d: 0.06, colour: 'orange' },
  polejam: { shape: 'round', d: 0.12, colour: 'cyan' },
  tube: { shape: 'pipe', d: 0.30, material: 'steel', colour: null }, tube_kink: { shape: 'pipe', d: 0.30, material: 'steel', colour: null },
  tube_machete: { shape: 'pipe', d: 0.30, material: 'steel', colour: null }, wall_pipe: { shape: 'pipe', d: 0.30, material: 'steel', colour: null },
  tanker: { shape: 'pipe', d: 1.2, material: 'teal', colour: null },
  rainbow: { shape: 'round', d: 0.30, colour: 'pink', arch: true },
  mailbox: { shape: 'flat', d: 0.35, colour: 'yellow' }, mailbox_c: { shape: 'flat', d: 0.35, colour: 'yellow' },
  mailbox_jam: { shape: 'flat', d: 0.35, colour: 'yellow' }, mailbox_kink: { shape: 'flat', d: 0.35, colour: 'yellow' },
  mailbox_rainbow: { shape: 'flat', d: 0.35, colour: 'yellow', arch: true },
  battleship: { shape: 'flat', d: 0.6, colour: 'cyan' }, mailbox_battleship: { shape: 'flat', d: 0.6, colour: 'cyan' },
  wood_double: { shape: 'flat', d: 0.9, colour: null, material: 'log' },
};

const approxOf = (r) => r.grade !== 'EXACT';
const shown = (r) => GLACIER.SHOW_APPROX || !approxOf(r);

// ---------------------------------------------------------------------------------------------------------
// Parametric kickers (PLAN 5.1, 7.4): the prefab's centre-line rows, scaled, pitched, rolled and turned
// ---------------------------------------------------------------------------------------------------------
/** The centre-line polyline of a parametric kicker as [s from the root along the heading, y absolute (map py)]. */
export function kickerPolyline(rec) {
  const pf = PREFABS[rec.prefab];
  const [pitch] = rec.euler_deg, [, sy, sz] = rec.scale;
  const cp = Math.cos(pitch * DEG), sp = Math.sin(pitch * DEG), ry = rec.map[2];
  const S = (u, v) => sz * u * cp - sy * v * sp, Y = (u, v) => ry + sy * v * cp + sz * u * sp;
  const rows = pf.rows_uv.map(([u, v]) => [S(u, v), Y(u, v)]);
  const front = pf.front_uv.map(([u, v]) => [S(u, v), Y(u, v)]);
  return { rows, front, lip: rows[rows.length - 1], pf };
}

function gkick(rec) {
  const { rows, front, lip, pf } = kickerPolyline(rec);
  const rot = rotOf(rec.heading_deg), r = rot * DEG;
  const dir = [Math.sin(r), Math.cos(r)];
  const root = rec.map;
  const sLip = lip[0];
  const c = [root[0] + dir[0] * sLip, root[1] + dir[1] * sLip];
  const pts = [...rows, ...front].map(([s, y]) => [s - sLip, y]);
  const roll = rec.euler_deg[2];
  const ds = designSpeedOf(rec);
  const t = rec.takeoff;
  const k = {
    id: rec.id, name: `${rec.id} ${rec.prefab.replace('ParkKickFeature', 'PKF')}`, c, L: +(sLip - rows[0][0]).toFixed(3), W: +(pf.W0 * rec.scale[0]).toFixed(3),
    H: t.lip_above_terrain_m, lip: t.takeoff_angle_deg, rot, v: ds.v, vReal: ds.vReal,
    after: +(front[front.length - 1][0] - sLip).toFixed(3), alt: false, zone: 'glacier', noProps: true,
    turned: true, exact: rec.grade === 'EXACT', approx: approxOf(rec), grade: rec.grade, src: rec.id,
    profile: { c, rot, pts, halfW: (pf.W0 * rec.scale[0]) / 2, mode: 'wall', tilt: -Math.tan(roll * DEG) },
    lipY: lip[1] - 0 , // absolute py of the lip top (map frame)
  };
  return k;
}

// ---------------------------------------------------------------------------------------------------------
// Authored jumps (PLAN 7.5)
// ---------------------------------------------------------------------------------------------------------
/** A circular arc from (-L, y0) to (0, y1) whose tangent at the lip is `theta` (degrees), as [s, y] points. */
function arcTo(L, y0, y1, thetaDeg, n = 24) {
  const rise = y1 - y0, phi = Math.atan2(rise, L), th = thetaDeg * DEG;
  const beta = 2 * (th - phi), chord = hyp(L, rise);
  const pts = [];
  if (Math.abs(beta) < 1e-4) { for (let i = 0; i <= n; i++) pts.push([-L + (L * i) / n, y0 + (rise * i) / n]); return pts; }
  const R = chord / (2 * Math.sin(beta / 2));
  // the arc starts at angle (phi - beta/2) and turns by beta; centre is to the left of the start tangent
  const a0 = phi - beta / 2;
  const cx = -L - R * Math.sin(a0), cy = y0 + R * Math.cos(a0);
  for (let i = 0; i <= n; i++) {
    const a = a0 + (beta * i) / n;
    pts.push([cx + R * Math.sin(a), cy - R * Math.cos(a)]);
  }
  pts[0] = [-L, y0]; pts[n] = [0, y1];
  return pts;
}

/** Placeholder angle of table A2 (PLAN 7.5): atan(1.45 x rise / length). Reproduced only where the spec carries it. */
function gjump(rec) {
  const t = rec.takeoff, pack = rec.pack || {};
  const ds = designSpeedOf(rec);
  const lipY = t.lip_map[2];
  let rot, c, halfW, pts, kind, angle, L;
  const hasPaint = !!rec.paint;
  const prof = (t.profile_s_y || null);
  if (hasPaint) {
    rot = rotOf(rec.heading_deg);
    const a = m2(...t.lip_line_xz[0]), b = m2(...t.lip_line_xz[1]);
    c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    halfW = rec.dims.width_m / 2; L = rec.dims.length_m;
    if (prof && !t.takeoff_angle_is_placeholder) {
      kind = 'paint+profile';
      pts = prof.filter((p) => p[0] <= 1e-6).map(([s, y]) => [s, y - Y0]);
      if (pts[pts.length - 1][0] < -1e-6) pts.push([0, lipY]);
      else pts[pts.length - 1][1] = lipY;
      angle = t.takeoff_angle_deg;
    } else {
      kind = 'paint+placeholder arc';
      angle = t.takeoff_angle_deg;
      pts = arcTo(L, t.start_terrain_y - Y0, lipY, angle);
    }
  } else if (prof && t.takeoff_angle_deg != null) {
    kind = 'profile on the pack axis';
    rot = rotOf(rec.heading_deg);
    c = t.lip_map.slice(0, 2);
    halfW = Math.min(rec.dims.width_m, PLACEHOLDER.AJ_WIDTH_CAP) / 2; L = t.ramp_len_mesh_m;
    pts = prof.filter((p) => p[0] <= 1e-6).map(([s, y]) => [s, y - Y0]);
    if (pts[pts.length - 1][0] < -1e-6) pts.push([0, lipY]); else pts[pts.length - 1][1] = lipY;
    angle = t.takeoff_angle_deg;
  } else {
    kind = 'box placeholder ramp';
    rot = rotOf(rec.heading_deg);
    c = t.lip_map.slice(0, 2);
    halfW = Math.min(rec.dims.width_m, PLACEHOLDER.AJ_WIDTH_CAP) / 2;
    L = +(rec.dims.length_m * PLACEHOLDER.AJ_BOX_RAMP_SHARE).toFixed(3);
    // the entry height: the pack's own centre-line bin at L before its lip (the mesh height there)
    let y0 = lipY;
    if (prof) { let best = Infinity; for (const [s, y] of prof) if (Math.abs(s + L) < best) { best = Math.abs(s + L); y0 = y - Y0; } }
    pts = [[-L, y0], [0, lipY]];
    angle = Math.atan2(lipY - y0, L) / DEG;
  }
  pts.push([0.001, -1e3]); // the lip: the surface ends there (the table beyond is terrain)
  const k = {
    id: rec.id, name: `${rec.id} ${rec.prefab}`, c, L: +L.toFixed(3), W: +(halfW * 2).toFixed(3), H: t.lip_above_terrain_m, lip: +angle.toFixed(2),
    rot, v: ds.v, vReal: ds.vReal, after: 0.5, alt: false, zone: 'glacier', noProps: true, turned: true, exact: false, approx: true, grade: rec.grade, src: rec.id,
    placeholderAngle: !!t.takeoff_angle_is_placeholder || !(prof && t.takeoff_angle_deg != null) && !hasPaint,
    jumpKind: kind,
    profile: { c, rot, pts, halfW, mode: 'wall' },
    lipY,
  };
  return k;
}

// ---------------------------------------------------------------------------------------------------------
// Hips, pads, combo wave, wall, unmeasured structures (PLAN 7.7): placeholders inside the exact mesh box
// ---------------------------------------------------------------------------------------------------------
function gshape(rec) {
  const clt = rec.centre_line_top;
  const cen = m2(rec.mesh_centroid[0], rec.mesh_centroid[2]);
  const rot = rotOf(rec.heading_deg);
  const wood = rec.kind === 'wood_pad' || rec.kind === 'wood_double_rail' || rec.kind === 'wall';
  const hip = rec.cls === 'HIP' || rec.cls === 'COMBO';
  let pts, rel = false;
  const r0 = rot * DEG, sn = Math.sin(r0), cs = Math.cos(r0);
  if (clt) { // the measured centre-line top as HEIGHT ABOVE THE TERRAIN along the centre line (a pad on a slope is not a level slab)
    rel = true;
    pts = clt.profile_s_y.map(([s, y]) => [s, Math.max(0, +(y - Y0 - hfAt(cen[0] + s * sn, cen[1] + s * cs)).toFixed(3))]);
  } else { // the wall: a flat top at the box top over the box length
    const top = rec.bbox_max[1] - Y0, h = rec.dims.length_m / 2;
    pts = [[-h, top], [h, top]];
  }
  const halfW = rec.dims.width_m / 2;
  const mode = hip ? 'taper' : 'wall';
  const side = wood ? Math.tan(PLACEHOLDER.WOOD_SIDE_DEG * DEG) : PLACEHOLDER.PAD_SIDE;
  return { id: rec.id, name: `${rec.id} ${rec.scene_name}`, kind: rec.kind, cls: rec.cls, approx: true, grade: rec.grade, src: rec.id, zone: 'glacier',
    profile: { c: cen, rot, pts, halfW, mode, side, taper: PLACEHOLDER.HIP_TAPER, reach: mode === 'taper' ? 0 : 3, rel },
    placeholderNote: rel ? 'height above terrain = measured centre-line top minus the terrain on the centre line, constant across the width (the data holds a box and one centre-line profile only)' : 'flat top at the mesh box top' };
}

/** Footprints a placeholder shape must never raise ground in: every kicker/jump (lip frame, plus a metre of side), every rail (1.5 m round it) and every gate (6 m round the pole pair). */
function exclusions(KICKERS, RAILS, POLES, GATES) {
  const ex = { k: [], r: [] };
  for (const k of KICKERS) {
    const p = k.profile; if (!p) continue;
    const rr = p.rot * DEG, sn = Math.sin(rr), cs = Math.cos(rr);
    const s0 = Math.min(...p.pts.map((q) => q[0])) - 1, s1 = Math.max(...p.pts.map((q) => q[0])) + 1, h = (p.halfW || 0) + 1;
    const P = (s, u) => [p.c[0] + s * sn + u * cs, p.c[1] + s * cs - u * sn];
    ex.k.push({ id: k.id, q: [...P(s0, -h), ...P(s0, h), ...P(s1, h), ...P(s1, -h)] });
  }
  for (const r of RAILS) for (let i = 0; i + 1 < r.pts.length; i++) ex.r.push({ id: r.id, ax: r.pts[i][0], az: r.pts[i][1], bx: r.pts[i + 1][0], bz: r.pts[i + 1][1], r: 1.5 });
  // a gate: the pole pair and the line between (the rider passes through it; the exact poles stand at their scene heights)
  const pole = (id) => POLES.find((q) => q.id === id);
  for (const g of GATES) { const a = pole(g.a), b = pole(g.b); if (a && b) ex.r.push({ id: `gate${g.order}`, ax: a.px, az: a.pz, bx: b.px, bz: b.pz, r: 6 }); }
  return ex;
}
function applyExclusions(PROFILES, KICKERS, RAILS, POLES, GATES) {
  const ex = exclusions(KICKERS, RAILS, POLES, GATES);
  for (const s of PROFILES) {
    if (!s.profile.rel) continue;
    const m = makeProfile(s.profile), pad = 3;
    const hit = (e) => { const xs = e.q ? e.q.filter((_, i) => i % 2 === 0) : [e.ax, e.bx], zs = e.q ? e.q.filter((_, i) => i % 2) : [e.az, e.bz];
      return Math.max(...xs) >= m.x0 - pad && Math.min(...xs) <= m.x1 + pad && Math.max(...zs) >= m.z0 - pad && Math.min(...zs) <= m.z1 + pad; };
    s.profile.excl = [...ex.k, ...ex.r].filter(hit).map(({ id, ...g }) => g);
  }
}

function gstructure(rec) {
  const ch = rec.children && rec.children[0];
  if (!ch) return null;
  const c = m2(ch.pos[0], ch.pos[2]);
  const yaw = ch.euler_deg[1], heading = ((yaw % 360) + 360) % 360;
  const rot = rotOf(heading);
  const top = ch.pos[1] - Y0;
  const halfL = ch.scale[2] / 2, halfW = ch.scale[0] / 2;
  return { id: rec.id, name: `${rec.id} ${rec.scene_name}`, kind: 'structure', cls: rec.cls, approx: true, grade: rec.grade, src: rec.id, zone: 'glacier',
    profile: { c, rot, pts: [[-halfL, top], [halfL, top]], halfW, mode: 'wall', side: Math.tan(PLACEHOLDER.WOOD_SIDE_DEG * DEG), reach: 3 } };
}

// ---------------------------------------------------------------------------------------------------------
// Pipes (PLAN 7.7): walls along the exact coping lines, placeholder quarter circles
// ---------------------------------------------------------------------------------------------------------
function pipeWalls(rec, edges) {
  // pair the coping lines (opposite directions, nearest mid-points); a single line gets its wall on the lower side
  const lines = edges.map((e) => ({ e, a: [...m2(e.start[0], e.start[2]), e.start[1] - Y0], b: [...m2(e.end[0], e.end[2]), e.end[1] - Y0] }));
  const out = [];
  const used = new Set();
  const midOf = (l) => [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2];
  const pairs = [];
  for (let i = 0; i < lines.length; i++) {
    if (used.has(i)) continue;
    let best = -1, bd = Infinity;
    for (let j = 0; j < lines.length; j++) { if (j === i || used.has(j)) continue; const d = hyp(...midOf(lines[i]).map((v, k) => v - midOf(lines[j])[k])); if (d < bd) { bd = d; best = j; } }
    if (lines.length > 1 && best >= 0 && bd < 40) { used.add(i); used.add(best); pairs.push([lines[i], lines[best]]); } else { used.add(i); pairs.push([lines[i], null]); }
  }
  let n = 0;
  for (const [A, B] of pairs) {
    for (const [self, other] of [[A, B], [B, A]]) {
      if (!self) continue;
      const dx = self.b[0] - self.a[0], dz = self.b[1] - self.a[1], len = hyp(dx, dz);
      const heading = Math.atan2(dx, dz); // rot of the line in map axes: (sin, cos)
      const rot = heading / DEG;
      const nx = Math.cos(heading), nz = -Math.sin(heading); // the rider's right of the line
      let dir; // +1: the inward side is the right of the line
      if (other) { const m = midOf(other), s = midOf(self); dir = (m[0] - s[0]) * nx + (m[1] - s[1]) * nz > 0 ? 1 : -1; }
      else { const m = midOf(self); dir = hfAt(m[0] + nx * 8, m[1] + nz * 8) < hfAt(m[0] - nx * 8, m[1] - nz * 8) ? 1 : -1; }
      // the radius: the coping's height over the floor (the terrain on the inward side), capped by half the lip spacing
      const m = midOf(self), yc = (self.a[2] + self.b[2]) / 2;
      const spacing = other ? hyp(...midOf(other).map((v, k) => v - m[k])) : 29.5;
      const fl = hfAt(m[0] + nx * dir * 6, m[1] + nz * dir * 6);
      const R = +Math.max(2, Math.min(yc - fl, spacing / 2 - PLACEHOLDER.PIPE_R_CAP_MARGIN)).toFixed(2);
      out.push({ id: `${rec.id}-W${++n}`, name: `${rec.id} wall ${n}`, kind: 'pipe_wall', cls: 'PIPE', approx: true, grade: rec.grade, src: rec.id, edge: self.e.id, zone: 'glacier',
        profile: { c: [self.a[0], self.a[1]], rot, pts: [[0, self.a[2]], [len, self.b[2]]], mode: 'quarter', R, dir, halfW: 0 } });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// Rails (PLAN 7.6)
// ---------------------------------------------------------------------------------------------------------
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** The rail kind of an extra rail part, from its prefab name (the pack's own naming of the listed rails of the same family). */
const extraKind = (prefab) => (/Big Rainbow/.test(prefab) ? 'rainbow' : /Mailbox 05 - Rainbow/.test(prefab) ? 'mailbox_rainbow' : /Pipe 22/.test(prefab) ? 'tube' : /Pipe 15/.test(prefab) ? 'tube' : 'bar');
function gtail(rec, ctx) {
  const K = RAIL_KINDS[rec.cls === 'RL_EXTRA' ? extraKind(rec.prefab) : rec.kind] || { shape: 'round', d: 0.06, colour: 'orange' };
  const base = { id: rec.id, name: `${rec.id} ${rec.scene_name}`, shape: K.shape, d: K.d, colour: K.colour, material: K.material, ref: 'abs', street: true, zone: 'glacier', alt: false,
    kind: rec.kind, approx: approxOf(rec), grade: rec.grade, src: rec.id, noProps: false };
  const path = rec.dims ? rec.dims.path_length_m : null;
  let pts, how;
  const A = rec.start_map ? [rec.start_map[0], rec.start_map[1], rec.start_map[2]] : null;
  const B = rec.end_map ? [rec.end_map[0], rec.end_map[1], rec.end_map[2]] : null;
  const chord = A && B ? hyp(B[0] - A[0], B[1] - A[1], B[2] - A[2]) : 0;
  if (rec.cls === 'RL_SPLINE') {
    const cp = rec.control_points.map(([x, y, z]) => [...m2(x, z), y - Y0]);
    pts = cp; how = 'straight between the two control points (spline type not decoded)';
  } else if (rec.piece) {
    // ends rebuilt from the scene piece's transform and the prefab's local axis (scripts/v2_spec.py piece_ends): position-only, the curve is not known
    pts = [A, B];
    if (K.arch) { const m = lerp3(A, B, 0.5); m[2] += PLACEHOLDER.RAINBOW_RISE * hyp(B[0] - A[0], B[1] - A[1]); pts = [A, m, B]; }
    how = `from the scene piece transform (${rec.piece.name}) and the prefab's local axis${K.arch ? '; placeholder arch (8% of the span)' : ''}; length ${rec.dims.path_length_m} m`;
  } else if (rec.grade === 'EXACT') {
    const u = lerp3([0, 0, 0], [B[0] - A[0], B[1] - A[1], B[2] - A[2]], 1 / chord);
    // each end extended by half the difference between the pack's collider path length and the measured chord (the capsule's end caps:
    // 0.05 m on a bar, 0.35 m on a mailbox or log), so the built length equals the collider path; 0.15 m where the pack gives no length
    const ext = path && path > chord ? (path - chord) / 2 : 0.15;
    pts = [[A[0] - u[0] * ext, A[1] - u[1] * ext, A[2] - u[2] * ext], [B[0] + u[0] * ext, B[1] + u[1] * ext, B[2] + u[2] * ext]];
    how = `straight through both measured ends, each extended ${ext.toFixed(2)} m (half the collider path less the chord: the capsule caps)`;
  } else if (rec.grade === 'DERIVED') {
    pts = [A, B];
    if (K.arch) { const m = lerp3(A, B, 0.5); m[2] += PLACEHOLDER.RAINBOW_RISE * hyp(B[0] - A[0], B[1] - A[1]); pts = [A, m, B]; }
    how = K.arch ? 'through both measured ends with a placeholder arch (8% of the span)' : 'straight between both measured ends (kinks and curvature not in the data)';
  } else {
    // position-only: the kind's template at the known point(s); length = the collider path; axis from the two points or a neighbour
    const mid = A && B ? lerp3(A, B, 0.5) : (A ? A.slice() : [...rec.map]);
    let ax = null;
    if (A && B && hyp(B[0] - A[0], B[1] - A[1]) > 0.5) { const l = hyp(B[0] - A[0], B[1] - A[1]); ax = [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; }
    let axisFrom = 'the two measured points';
    if (!ax) {
      let best = null, bd = 25;
      for (const o of ctx.dirRails) { const d = hyp(o.mid[0] - mid[0], o.mid[1] - mid[1]); if (d < bd) { bd = d; best = o; } }
      if (best) { ax = best.ax; axisFrom = `the nearest rail (${best.id}, ${bd.toFixed(0)} m)`; }
      else { ax = [Math.sin(0), Math.cos(0)]; axisFrom = 'the fall line'; }
    }
    const len = path || 12, h3 = len / 2; // len is the collider PATH length (3D): the horizontal half is shorter on a slope
    // heights: along the measured line when there are two points, else along the snow slope under the rail
    let yS, yE, h = h3;
    if (A && B && hyp(B[0] - A[0], B[1] - A[1]) > 0.5) {
      const tanA = (B[2] - A[2]) / hyp(B[0] - A[0], B[1] - A[1]);
      h = h3 / Math.sqrt(1 + tanA * tanA);
      yS = mid[2] - tanA * h; yE = mid[2] + tanA * h;
    } else {
      const sl = (hfAt(mid[0] + ax[0] * h3, mid[1] + ax[1] * h3) - hfAt(mid[0] - ax[0] * h3, mid[1] - ax[1] * h3)) / (2 * h3);
      h = h3 / Math.sqrt(1 + sl * sl);
      const g0 = hfAt(mid[0] - ax[0] * h, mid[1] - ax[1] * h), g1 = hfAt(mid[0] + ax[0] * h, mid[1] + ax[1] * h), gm = hfAt(mid[0], mid[1]);
      yS = mid[2] + (g0 - gm); yE = mid[2] + (g1 - gm);
    }
    pts = [[mid[0] - ax[0] * h, mid[1] - ax[1] * h, yS], [mid[0] + ax[0] * h, mid[1] + ax[1] * h, yE]];
    how = `placeholder template centred on the known point(s), ${len} m long (collider path), axis from ${axisFrom}`;
  }
  const length = pts.slice(1).reduce((s, p, i) => s + hyp(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
  return { ...base, pts: pts.map((p) => [+p[0].toFixed(4), +p[1].toFixed(4), +p[2].toFixed(4)]), len: +length.toFixed(3), how, pathSpec: path };
}

// ---------------------------------------------------------------------------------------------------------
// The assembler
// ---------------------------------------------------------------------------------------------------------
// Gate pairs in course order (PLAN table A9: nearest same-colour pole within 25 m, chained from the start marker; derived)
export const GATE_ORDER = [
  ['blue', 'GT23', 'GT25'], ['red', 'GT03', 'GT08'], ['blue', 'GT15', 'GT19'], ['red', 'GT06', 'GT12'], ['blue', 'GT17', 'GT20'],
  ['red', 'GT02', 'GT09'], ['blue', 'GT18', 'GT26'], ['red', 'GT07', 'GT11'], ['blue', 'GT24', 'GT27'], ['red', 'GT10', 'GT13'],
  ['blue', 'GT22', 'GT28'], ['red', 'GT01', 'GT14'], ['blue', 'GT16', 'GT21'], ['red', 'GT04', 'GT05'],
];

export function build() {
  const byCls = {};
  for (const f of FEATURES) (byCls[f.cls] ||= []).push(f);
  const M = []; // manifest
  const row = (r, o) => M.push({ id: r.id, cls: r.cls, kind: r.kind || null, grade: r.grade, approx: approxOf(r), reason: r.reason || '', status: 'built', as: null, ref: null, notes: '', ...o });

  const KICKERS = [], PROFILES = [], RAILS = [], MARKERS = [];
  // D2 interim: the revision 2 builders read keys of the v2 spec; a record they cannot read is a manifest row 'not built' until
  // its step (D5 kickers and jumps, D6 shapes, D7 rails) replaces the builder. Removed with them.
  const attempt = (r, fn) => { try { return fn(); } catch (e) { row(r, { status: 'not built', notes: `D2 to D6 interim: ${e.message}` }); return null; } };

  for (const r of byCls.PK) {
    if (!shown(r)) { row(r, { status: 'hidden', notes: 'approximate records hidden (GLACIER.SHOW_APPROX = false)' }); continue; }
    const k = attempt(r, () => gkick(r)); if (!k) continue; KICKERS.push(k);
    row(r, { as: 'profile kicker', ref: k.id, notes: `design speed ${k.v} m/s (real ${k.vReal})` });
  }
  for (const r of byCls.AJ) {
    if (!shown(r)) { row(r, { status: 'hidden', notes: 'approximate records hidden (GLACIER.SHOW_APPROX = false)' }); continue; }
    const k = attempt(r, () => gjump(r)); if (!k) continue; KICKERS.push(k);
    row(r, { as: `jump: ${k.jumpKind}`, ref: k.id, approx: true, notes: k.placeholderAngle ? 'take-off angle is a placeholder' : `take-off angle ${k.lip} degrees from the pack's bins` });
  }
  for (const cls of ['HIP', 'PAD', 'COMBO', 'WALL']) {
    for (const r of byCls[cls]) {
      if (!shown(r)) { row(r, { status: 'hidden' }); continue; }
      const s = attempt(r, () => gshape(r)); if (!s) continue; PROFILES.push(s);
      row(r, { as: `placeholder ${s.profile.mode} shape inside the mesh box`, ref: s.id, approx: true, notes: s.placeholderNote });
    }
  }
  // unmeasured placements
  const x4 = byCls.EXTRA.find((r) => r.id === 'X4');
  for (const r of byCls.EXTRA) {
    const dup = r.id === 'X6' && x4 && hyp(r.pos[0] - x4.pos[0], r.pos[2] - x4.pos[2]) < 0.05;
    if (dup) { row(r, { status: 'duplicate', ref: 'X4', approx: true, notes: 'the same scene object as X4 (listed twice in the pack); built once' }); continue; }
    if (r.children && r.children.length) {
      if (!shown(r)) { row(r, { status: 'hidden' }); continue; }
      const s = attempt(r, () => gstructure(r)); if (!s) continue; PROFILES.push(s);
      row(r, { as: 'box deck at the snow cap child (scale as metres)', ref: s.id, approx: true });
    } else {
      MARKERS.push({ id: r.id, name: r.scene_name, px: r.map[0], pz: r.map[1], py: r.map[2], rot: rotOf(r.heading_deg) });
      row(r, { status: 'marker', as: 'marker only (no size in the pack)', approx: true, notes: 'NOT BUILT: no mesh size or shape exists' });
    }
  }
  // pipes
  const edges = byCls.EDGE;
  const edgeBy = (id) => edges.find((e) => e.id === id);
  for (const r of byCls.PIPE) {
    if (r.kind === 'minipipe') { row(r, { status: 'not built', as: 'terrain only', approx: true, notes: 'the mesh walls are not in the data; the three heightmap channels are ridden as terrain' }); continue; }
    if (!shown(r)) { row(r, { status: 'hidden' }); continue; }
    const mine = r.id === 'UP1' ? ['EDGE1', 'EDGE2', 'EDGE4', 'EDGE5'] : ['EDGE3'];
    const w = attempt(r, () => pipeWalls(r, mine.map(edgeBy))); if (!w) continue; PROFILES.push(...w);
    row(r, { as: `${w.length} placeholder quarter-circle walls on the exact coping lines`, ref: w.map((x) => x.id).join(','), approx: true });
  }
  for (const e of edges) row(e, { as: 'coping line of a pipe wall', ref: PROFILES.filter((p) => p.edge === e.id).map((p) => p.id).join(',') || null, approx: false, status: PROFILES.some((p) => p.edge === e.id) ? 'built' : 'hidden' });

  // rails
  const ctx = { dirRails: [] };
  for (const r of byCls.RL) if (r.start_map && r.end_map && hyp(r.end_map[0] - r.start_map[0], r.end_map[1] - r.start_map[1]) > 0.5) {
    const l = hyp(r.end_map[0] - r.start_map[0], r.end_map[1] - r.start_map[1]);
    ctx.dirRails.push({ id: r.id, mid: [(r.start_map[0] + r.end_map[0]) / 2, (r.start_map[1] + r.end_map[1]) / 2], ax: [(r.end_map[0] - r.start_map[0]) / l, (r.end_map[1] - r.start_map[1]) / l] });
  }
  for (const cls of ['RL', 'RL_EXTRA', 'RL_SPLINE']) {
    for (const r of byCls[cls] || []) {
      if (!shown(r)) { row(r, { status: 'hidden' }); continue; }
      if (r.upright) { // the part's axis is vertical: an upright piece, not a rideable rail
        MARKERS.push({ id: r.id, name: r.scene_name, px: r.map[0], pz: r.map[1], py: r.map[2], rot: rotOf(r.heading_deg ?? 0) });
        row(r, { status: 'marker', as: 'marker only: the part\'s axis is vertical (upright piece), not a rideable rail', approx: true, notes: 'NOT BUILT as a rail' }); continue;
      }
      const rail = attempt(r, () => gtail(r, ctx)); if (!rail) continue; RAILS.push(rail);
      row(r, { as: `rail: ${rail.how}`, ref: rail.id, approx: approxOf(r) });
    }
  }

  // gates, lift, fences, trees, props, start marker
  const POLES = byCls.GATE.map((g) => ({ id: g.id, colour: g.kind === 'gate_red' ? 'red' : 'blue', px: g.map[0], pz: g.map[1], py: g.map[2], yaw: g.heading_deg, rot: g.rot_deg, scale: g.scale[0], h: PLACEHOLDER.GATE_POLE_H * g.scale[0], approx: false, sizeApprox: true }));
  for (const g of byCls.GATE) row(g, { as: 'gate pole', ref: g.id, approx: false, notes: 'transform exact; pole size is a placeholder (not in the pack)' });
  const GATES = GATE_ORDER.map(([colour, a, b], i) => ({ order: i + 1, colour, a, b }));
  applyExclusions(PROFILES, KICKERS, RAILS, POLES, GATES);
  const LIFT = { stations: [], supports: [], cables: [] };
  for (const l of byCls.LIFT) {
    if (l.kind === 'lift_station') LIFT.stations.push({ id: l.id, px: l.map[0], pz: l.map[1], py: l.map[2], rot: l.rot_deg ?? rotOf(l.heading_deg), yaw: l.heading_deg, scale: l.scale ? l.scale[0] : 1 });
    else if (l.kind === 'lift_support') LIFT.supports.push({ id: l.id, px: l.map[0], pz: l.map[1], py: l.map[2], yaw: l.heading_deg, scale: l.scale[0] });
    else LIFT.cables.push({ id: l.id, px: l.map[0], pz: l.map[1], py: l.map[2] });
    row(l, { as: l.kind, ref: l.id, approx: approxOf(l), notes: l.kind === 'lift_cable_spline' ? 'cable runs straight between support heads; spline points not decoded' : 'transform exact; mesh size placeholder' });
  }
  LIFT.supports.sort((a, b) => a.pz - b.pz);
  const FENCES = byCls.FENCE.map((f) => ({ id: f.id, posts: f.posts.map(([x, y, z]) => [...m2(x, z), y - Y0]), length: f.length_m }));
  for (const f of byCls.FENCE) row(f, { as: 'snow fence', ref: f.id, approx: false, notes: 'every post position exact; post height and net are placeholders' });
  const TREE_LIST = byCls.TREE.map((t) => ({ id: t.id, px: t.map[0], pz: t.map[1], py: t.map[2], kind: 'fir', scale: PLACEHOLDER.TREE_SCALE, solid: true }));
  for (const t of byCls.TREE) row(t, { as: 'tree', ref: t.id, approx: true, notes: 'position exact; species and size are placeholders (9 m fir)' });
  const PROPS = byCls.PROP.map((p) => ({ id: p.id, kind: p.kind, name: p.scene_name, px: p.map[0], pz: p.map[1], py: p.map[2], rot: p.rot_deg ?? 0 }));
  for (const p of byCls.PROP) row(p, { as: `prop panel (${p.kind})`, ref: p.id, approx: true, notes: 'position only; plain placeholder, no artwork' });
  for (const m of byCls.MARK) row(m, { as: 'start marker (second start)', ref: m.id, approx: false });
  const START_MARK = byCls.MARK[0] ? { px: byCls.MARK[0].map[0], pz: byCls.MARK[0].map[1], py: byCls.MARK[0].map[2] } : null;
  const STAMP_LINES = STAMPS.map((s) => ({ name: s.name, kind: s.kind, nodes: s.nodes.map(([x, y, z]) => [...m2(x, z), y - Y0]), conn: s.connections }));

  return { KICKERS, PROFILES, RAILS, POLES, GATES, LIFT, FENCES, TREE_LIST, PROPS, MARKERS, STAMP_LINES, START_MARK, MANIFEST: M };
}

export { rotOf, m2 };
