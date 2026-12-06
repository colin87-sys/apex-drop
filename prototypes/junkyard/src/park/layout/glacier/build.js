// Glacier map: the builder. Turns the records of feature_spec.json (data/features.real.js) into the engine's own data
// shapes, with new geometry for every feature: nothing of map 1 is reused. Pure: no three.js, no DOM.
//   build()  -> { KICKERS, MESH_SURFACES, OBSTACLES, COPING, PROFILES (empty), RAILS, POLES, GATES, LIFT, FENCES, TREE_LIST, PROPS, MARKERS, STAMP_LINES, MANIFEST }
// Every record of the spec has one MANIFEST row: { id, cls, grade, approx, status: 'built' | 'marker' | 'not built' |
// 'hidden', as, ref, reason, notes }. `approx` is true for every record that is not EXACT (derived or placeholder), and
// the switch GLACIER.SHOW_APPROX = false leaves those out. Plan: glacier-faithful/PLAN.md sections 3, 5, 7, 14.
import { FEATURES as SPEC_FEATURES, STAMPS, FRAME, BOARDERCROSS } from './data/features.real.js';
import { makeMeshSurface, meshAddAt } from '../../meshSurface.js';
import { recordTriangles, patchSurfaceOf } from './meshes.js';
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
  RAINBOW_RISE: 0.08, // rise of a rainbow rail as a share of its span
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

// The spec's own inconsistencies that regrade a record (the data is built as it is; the record says so). LJ6: the spec's stored hf/LJ6 is the top of
// all THREE LOD meshes of the prefab (shared:594, 615, 669: max over the three equals the stored field to 3e-5 m) while its mesh_parts and
// take-off rows hold only shared:669, so the mesh and its stored field cannot agree (BUILD_NOTES D5); its circle_R_m (514) is not the circle
// through its own 3 vertices (470).
const REGRADE = {
  LJ6: { grade: 'DERIVED', reason: 'the spec holds one mesh (shared:669, the full LOD) but its stored heightfield is the top of all three LOD meshes of the prefab (594, 615, 669), so heightfield and mesh disagree (rms 0.027 m, 353 cells with no mesh under them); circle_R_m 514 is not the circle through its own 3 vertices (470). Built from shared:669 as stated.' },
};
export const FEATURES = SPEC_FEATURES.map((r) => (REGRADE[r.id] ? { ...r, ...REGRADE[r.id], spec_grade: r.grade } : r));
const approxOf = (r) => r.grade !== 'EXACT';
const shown = (r) => GLACIER.SHOW_APPROX || !approxOf(r);

// ---------------------------------------------------------------------------------------------------------
// Kickers and authored take-offs (D5, PLAN 7.4 and 7.5): one path. The surface is the record's own collider mesh (E1); the rider's
// kicker record is cut from the spec's `takeoff` block: nothing is fitted, nothing is resized.
// ---------------------------------------------------------------------------------------------------------
const NO_KICKER = new Set(['MJ4', 'MJ25']); // the two corner berms: snow only, the spec has no take-off for them
const TABLE = new Set(['LK31']); // take-off angle 0.09 degrees: a table (no kicker record)
const SKEWED = /Angle|Crater|SBX/; // the 11 skewed take-offs (angle, crater, SBX): the pop zone is the top's real extent

/** The mesh surface of a record: its collider parts through their matrices, in the map frame. */
export function meshSurfaceOf(rec) {
  return makeMeshSurface({ id: rec.id, tri: recordTriangles(rec) });
}

/** The distance from the lip to the toe of the front face: along the heading, the first point past the lip where the surface adds nothing
 *  to the terrain (meshAddAt = 0), found by 0.02 m steps and refined by bisection. */
function afterOf(surface, c, rotDeg) {
  const r = rotDeg * DEG, dx = Math.sin(r), dz = Math.cos(r), STEP = 0.02, MAX = 80;
  const add = (s) => meshAddAt(surface, c[0] + dx * s, c[1] + dz * s, hfAt(c[0] + dx * s, c[1] + dz * s));
  let lo = 0;
  for (let s = STEP; s <= MAX; s += STEP) {
    if (add(s) === 0) {
      let hi = s; lo = s - STEP;
      for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (add(m) === 0) hi = m; else lo = m; }
      return +hi.toFixed(4);
    }
  }
  return MAX;
}

/** The rider's kicker record of a jump (spec `takeoff`), on a built mesh surface. */
function gkick(rec, surface) {
  const t = rec.takeoff, ds = designSpeedOf(rec);
  const c = [t.lip_map[0], t.lip_map[1]], rot = rotOf(rec.heading_deg);
  const k = {
    id: rec.id, name: `${rec.id} ${rec.scene_name}`, c, L: t.ramp_len_above_snow_m, W: t.top_width_m, H: t.lip_above_terrain_m, lip: t.takeoff_angle_deg,
    rot, v: ds.v, vReal: ds.vReal, after: afterOf(surface, c, rot), alt: false, zone: 'glacier', noProps: true, turned: true, mesh: true,
    exact: rec.grade === 'EXACT', approx: approxOf(rec), grade: rec.grade, src: rec.id, lipY: t.lip_map[2],
  };
  if (SKEWED.test(rec.scene_name + ' ' + (rec.kind || ''))) { k.skewed = true; k.popU = [-t.top_left_t, -t.top_right_t]; } // u = -t (the engine's u points right)
  return k;
}


// Snow shapes and obstacles (D6, PLAN 7.11 E1): every record of class PIPE, HIP, COMBO, WALL, PAD (grade EXACT), EXTRA with a collider
// mesh (X7 to X12) and SNOW is a mesh surface, exactly as a kicker is; nothing is fitted. The obstacles are solid boxes (below).
// ---------------------------------------------------------------------------------------------------------
const SNOW_CLASSES = ['PIPE', 'HIP', 'COMBO', 'WALL', 'PAD', 'EXTRA', 'SNOW'];
const hasCollider = (r) => (r.mesh_parts || []).some((q) => q.role === 'collider');
/** Does D6 build this record as a snow mesh? (PAD: the EXACT ones; the 10 derived timber pads are D8's.) */
const isSnowMesh = (r) => SNOW_CLASSES.includes(r.cls) && hasCollider(r) && !(r.cls === 'PAD' && r.grade !== 'EXACT');
/** The 7 obstacles (5 OBSTACLE records, and LR15 and MR10: PROP records of a Glacier 3D Logo, a solid mesh). */
const isObstacle = (r) => r.cls === 'OBSTACLE' || ((r.id === 'LR15' || r.id === 'MR10') && hasCollider(r));
/** An obstacle's solid box: the extent of its collider mesh in the map frame (approx: the mesh is not an axis-aligned box). */
function obstacleBox(rec) {
  const t = recordTriangles(rec);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < t.length; i += 3) {
    if (t[i] < x0) x0 = t[i]; if (t[i] > x1) x1 = t[i];
    if (t[i + 1] < y0) y0 = t[i + 1]; if (t[i + 1] > y1) y1 = t[i + 1];
    if (t[i + 2] < z0) z0 = t[i + 2]; if (t[i + 2] > z1) z1 = t[i + 2];
  }
  return { id: rec.id, name: `${rec.id} ${rec.scene_name}`, x0, x1, z0, z1, y0, y1, approx: true, grade: rec.grade, src: rec.id };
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
// Gate pairs in course order (D9: from the spec's `boardercross.gates`: order, colour and the two pole name indices; each pole record carries its
// `name_index`): [colour, poleIdA, poleIdB] in order 1 to 14.
const POLE_BY_NAME_INDEX = new Map(SPEC_FEATURES.filter((r) => r.cls === 'GATE').map((r) => [r.name_index, r.id]));
export const GATE_ORDER = BOARDERCROSS.gates.slice().sort((a, b) => a.order - b.order)
  .map((g) => [g.colour, POLE_BY_NAME_INDEX.get(g.poles_name_index[0]), POLE_BY_NAME_INDEX.get(g.poles_name_index[1])]);
/** The second start: the centre of the start net, `boardercross.start_line_centre_map` (px, pz, py). */
export const SBX_START = { px: BOARDERCROSS.start_line_centre_map[0], pz: BOARDERCROSS.start_line_centre_map[1], py: BOARDERCROSS.start_line_centre_map[2] };

export function build() {
  const byCls = {};
  for (const f of FEATURES) (byCls[f.cls] ||= []).push(f);
  const M = []; // manifest
  const row = (r, o) => M.push({ id: r.id, cls: r.cls, kind: r.kind || null, grade: r.grade, approx: approxOf(r), reason: r.reason || '', status: 'built', as: null, ref: null, notes: '', ...o });

  const KICKERS = [], PROFILES = [], RAILS = [], MARKERS = []; // PROFILES stays empty on the glacier: every shape is a mesh surface now
  // D2 interim: the revision 2 builders read keys of the v2 spec; a record they cannot read is a manifest row 'not built' until
  // its step (D5 kickers and jumps, D6 shapes, D7 rails) replaces the builder. Removed with them.
  const attempt = (r, fn) => { try { return fn(); } catch (e) { row(r, { status: 'not built', notes: `D2 to D6 interim: ${e.message}` }); return null; } };

  const MESH_SURFACES = [], PATCH_SURFACES = [];
  for (const r of [...byCls.PK, ...byCls.AJ]) {
    if (!shown(r)) { row(r, { status: 'hidden', notes: 'approximate records hidden (GLACIER.SHOW_APPROX = false)' }); continue; }
    const surface = meshSurfaceOf(r); MESH_SURFACES.push(surface);
    if (NO_KICKER.has(r.id) || !r.takeoff) { row(r, { as: 'mesh surface (corner berm: snow only)', ref: r.id, notes: 'curved banked corner: no single riding axis, no take-off, no kicker record' }); continue; }
    if (TABLE.has(r.id)) { // LK31: 0.09 degrees, a table, not a take-off
      row(r, { as: 'mesh surface (table)', ref: r.id, notes: `table: true; take-off angle ${r.takeoff.takeoff_angle_deg} degrees, no kicker record`, table: true }); continue;
    }
    const k = gkick(r, surface); KICKERS.push(k);
    row(r, { as: `mesh kicker${k.skewed ? ' (skewed)' : ''}`, ref: k.id, notes: `design speed ${k.v} m/s (real ${k.vReal}); take-off angle ${k.lip} degrees` });
  }
  // D6: pipes, hips, the combo wave, the wall, pads, X7 to X12 and the snow bodies: one loop, one mesh surface each
  for (const cls of SNOW_CLASSES) {
    for (const r of byCls[cls]) {
      if (cls === 'EXTRA' && !hasCollider(r)) continue; // X1 to X6: below
      if (cls === 'PAD' && r.grade !== 'EXACT') { // D8 (E2): the 10 timber pads are a baked height patch; LB4, LB8, MB7 also have their snow mesh, the higher wins
        if (!shown({ grade: 'DERIVED' })) { row(r, { status: 'hidden', approx: true, notes: 'approximate records hidden (GLACIER.SHOW_APPROX = false)' }); continue; }
        const snow = hasCollider(r);
        if (snow) MESH_SURFACES.push(meshSurfaceOf(r));
        PATCH_SURFACES.push(patchSurfaceOf(r.id));
        row(r, { as: snow ? 'height patch + snow mesh (the higher wins)' : 'height patch', ref: r.id, approx: true, notes: `baked 0.25 m top surface (${r.geometry.heightfield.cells_with_surface} cells)${snow ? ' and its snow mesh (D6 path)' : ''}` });
        continue;
      }
      if (!isSnowMesh(r)) { row(r, { status: 'not built', notes: 'no collider mesh' }); continue; }
      if (!shown(r)) { row(r, { status: 'hidden', notes: 'approximate records hidden (GLACIER.SHOW_APPROX = false)' }); continue; }
      MESH_SURFACES.push(meshSurfaceOf(r));
      row(r, { as: 'mesh surface', ref: r.id, notes: `${r.mesh_parts.filter((q) => q.role === 'collider').length} collider mesh(es)` });
    }
  }
  // the former unmeasured placements: X1, X4, X5, X6 are children of a wood pad (built with their host), X2 and X3 are paint
  for (const r of byCls.EXTRA) {
    if (hasCollider(r)) continue;
    const host = /\(([A-Z]{2}\d+)\)/.exec(r.reason || '');
    if (r.id === 'X2' || r.id === 'X3') row(r, { as: 'paint only (a stamp of its host hip: no geometry)', ref: host && host[1], notes: 'the stamp line is drawn by the STAMPS records' });
    else row(r, { as: `built with host ${host ? host[1] : ''}`, ref: host && host[1], notes: 'a child object of its host pad: no separate geometry' });
  }
  // obstacles: solid boxes from the collider mesh's extent (colliders.js)
  const OBSTACLES = [];
  for (const r of [...byCls.OBSTACLE, ...byCls.PROP.filter(isObstacle)]) {
    if (!shown({ grade: 'DERIVED' })) { row(r, { status: 'hidden', approx: true }); continue; }
    OBSTACLES.push(obstacleBox(r));
    row(r, { as: 'solid box from the collider mesh extent', ref: r.id, approx: true, notes: 'the mesh is not an axis-aligned box: its map-frame extent is used' });
  }
  // the coping lines EDGE1 to EDGE5 are kept as lip markers (exact lines, drawn as paint)
  const COPING = byCls.EDGE.map((e) => ({ id: e.id, a: [...m2(e.start[0], e.start[2]), e.start[1] - Y0], b: [...m2(e.end[0], e.end[2]), e.end[1] - Y0] }));
  for (const e of byCls.EDGE) row(e, { as: 'coping line (lip marker)', ref: e.id, approx: false, notes: 'exact line, drawn as paint; the walls are the mesh surfaces of the pipes' });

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
  const POLES = byCls.GATE.map((g) => ({ id: g.id, colour: g.kind === 'gate_red' ? 'red' : 'blue', px: g.map[0], pz: g.map[1], py: g.map[2], yaw: g.heading_deg, rot: g.rot_deg, scale: g.scale[0], h: PLACEHOLDER.GATE_POLE_H * g.scale[0], approx: false, sizeApprox: true, nameIndex: g.name_index }));
  for (const g of byCls.GATE) row(g, { as: 'gate pole', ref: g.id, approx: false, notes: 'transform exact; pole size is a placeholder (not in the pack)' });
  const GATES = GATE_ORDER.map(([colour, a, b], i) => ({ order: i + 1, colour, a, b, width: BOARDERCROSS.gates[i].width_m }));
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
  const PROPS = byCls.PROP.filter((p) => !isObstacle(p)).map((p) => ({ id: p.id, kind: p.kind, name: p.scene_name, px: p.map[0], pz: p.map[1], py: p.map[2], rot: p.rot_deg ?? 0 }));
  for (const p of byCls.PROP.filter((q) => !isObstacle(q))) row(p, { as: `prop panel (${p.kind})`, ref: p.id, approx: true, notes: 'position only; plain placeholder, no artwork' });
  for (const m of byCls.MARK) row(m, { as: 'start marker (second start)', ref: m.id, approx: false });
  const START_MARK = byCls.MARK[0] ? { px: byCls.MARK[0].map[0], pz: byCls.MARK[0].map[1], py: byCls.MARK[0].map[2] } : null;
  const STAMP_LINES = STAMPS.map((s) => ({ name: s.name, kind: s.kind, nodes: s.nodes.map(([x, y, z]) => [...m2(x, z), y - Y0]), conn: s.connections }));

  return { KICKERS, MESH_SURFACES, PATCH_SURFACES, SBX_START, OBSTACLES, COPING, PROFILES, RAILS, POLES, GATES, LIFT, FENCES, TREE_LIST, PROPS, MARKERS, STAMP_LINES, START_MARK, MANIFEST: M };
}

export { rotOf, m2 };
