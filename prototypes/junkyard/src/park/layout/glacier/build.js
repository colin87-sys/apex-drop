// Glacier map: the builder. Turns the records of feature_spec.json (data/features.real.js) into the engine's own data
// shapes, with new geometry for every feature: nothing of map 1 is reused. Pure: no three.js, no DOM.
//   build()  -> { KICKERS, MESH_SURFACES, OBSTACLES, COPING, PROFILES (empty), RAILS, POLES, GATES, LIFT, FENCES, TREE_LIST, PROPS, MARKERS, STAMP_LINES, MANIFEST }
// Every record of the spec has one MANIFEST row: { id, cls, grade, approx, status: 'built' | 'marker' | 'not built' |
// 'hidden', as, ref, reason, notes }. `approx` is true for every record that is not EXACT (derived or placeholder), and
// the switch GLACIER.SHOW_APPROX = false leaves those out. Plan: glacier-faithful/PLAN.md sections 3, 5, 7, 14.
import { FEATURES as SPEC_FEATURES, STAMPS, FRAME, BOARDERCROSS } from './data/features.real.js';
import { makeMeshSurface, meshAddAt } from '../../meshSurface.js';
import { recordTriangles, patchSurfaceOf, instanceTriangles } from './meshes.js';
import { MESHES } from './data/meshes.js';
import { worldToMap, hfAt } from '../../heightfield.js';
import { ADAPT, GLACIER, designSpeedOf, insideBand } from './adapt.js';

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
  GATE_POLE_H: 2.2, GATE_POLE_R: 0.05,
  TREE_SCALE: 1.5, // a tree of 9 m (the engine's fir model is 6 m at scale 1)
  LIFT_STATION_H: 6,
};

/** Rail kinds: the drawing style of each of the pack's 22 kinds (colour, shape, material). The section is the chain's own radius (D7: `rail.r`). */
export const RAIL_KINDS = {
  log: { shape: 'pipe', material: 'log', colour: null },
  bar: { shape: 'round', colour: 'orange' }, bar_curve: { shape: 'round', colour: 'orange' },
  bar_kink: { shape: 'round', colour: 'orange' }, bar_step: { shape: 'round', colour: 'orange' },
  arc: { shape: 'round', colour: 'orange' }, wave: { shape: 'round', colour: 'orange' },
  polejam: { shape: 'round', colour: 'cyan' },
  tube: { shape: 'pipe', material: 'steel', colour: null }, tube_kink: { shape: 'pipe', material: 'steel', colour: null },
  tube_machete: { shape: 'pipe', material: 'steel', colour: null }, wall_pipe: { shape: 'pipe', material: 'steel', colour: null },
  tanker: { shape: 'pipe', material: 'teal', colour: null },
  rainbow: { shape: 'round', colour: 'pink' },
  mailbox: { shape: 'flat', colour: 'craneYellow' }, mailbox_c: { shape: 'flat', colour: 'craneYellow' },
  mailbox_jam: { shape: 'flat', colour: 'craneYellow' }, mailbox_kink: { shape: 'flat', colour: 'craneYellow' },
  mailbox_rainbow: { shape: 'flat', colour: 'craneYellow' },
  battleship: { shape: 'flat', colour: 'cyan' }, mailbox_battleship: { shape: 'flat', colour: 'cyan' },
  wood_double: { shape: 'flat', colour: null, material: 'log' },
};

// The spec's own inconsistencies that regrade a record (the data is built as it is; the record says so). LJ6: the spec's stored hf/LJ6 is the top of
// all THREE LOD meshes of the prefab (shared:594, 615, 669: max over the three equals the stored field to 3e-5 m) while its mesh_parts and
// take-off rows hold only shared:669, so the mesh and its stored field cannot agree (BUILD_NOTES D5); its circle_R_m (514) is not the circle
// through its own 3 vertices (470).
const LODR = 'the spec\'s stored heightfield is the top of every mesh of the prefab (the full mesh and its Simplification LODs) while mesh_parts holds one collider mesh, so heightfield and mesh cannot agree (BUILD_NOTES D6: max over the LODs reproduces it far better)';
const STAMPR = 'the spec\'s stored heightfield includes the prefab\'s paint-stamp child (a decal mesh with no collider, 0.08 to 0.11 m proud of the surface) which mesh_parts does not hold: rms 0.0145 to 0.0011 m once the stamp mesh is added (BUILD_NOTES D11)';
const REGRADE = {
  LJ6: { grade: 'DERIVED', reason: 'the spec holds one mesh (shared:669, the full LOD) but its stored heightfield is the top of all three LOD meshes of the prefab (594, 615, 669), so heightfield and mesh disagree (rms 0.027 m, 353 cells with no mesh under them); its circle_R_m (514) is not the circle through its own 3 vertices (470)' },
  UP1: { grade: 'DERIVED', reason: LODR + ': UP1 rms 0.193 m, 0.012 m with Simplification 1' },
  MP1: { grade: 'DERIVED', reason: LODR + ': MP1 rms 0.323 m, 0.0028 m with Simplifications 1 and 2' },
  LC1: { grade: 'DERIVED', reason: LODR + ': LC1 rms 0.038 m, 0.0010 m with Simplifications 1 and 2' },
  UP2: { grade: 'DERIVED', reason: 'the stored heightfield of the superpipe P2 agrees with its collider mesh to rms 0.0011 m but differs by up to 0.104 m on 9 cells at the mesh end; its LOD meshes make it worse, cause not found (every pipe station passes at 0.02 m)' },
  MH1: { grade: 'DERIVED', reason: STAMPR + ' (Hip 04 - Stamp)' },
  LH2: { grade: 'DERIVED', reason: STAMPR + ' (Hip 03 - Stamp)' },
  LH3: { grade: 'DERIVED', reason: STAMPR + ' (QP - Stamp)' },
  LP1: { grade: 'DERIVED', reason: 'the collider is the convex hull of the drawn mesh (shared:628) while the stored heightfield is the drawn mesh (shared:643: rms 0.0004 m against the field), so the hull stands up to 0.023 m above the stored surface' },
};
// (S2a: the 15 jointed rails MR8 .. UR4 were regraded here for a lossy polyline; the build now rides their capsules' own ends, so they are EXACT again)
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
// Rails (D7, PLAN 7.6 and 7.11 E3): one engine rail per record, from its one chain of role `main`: the collider axis straight between its vertices
// (`polyline_map`, every vertex kept), its own radius (contact = axis + r). The chains of role `leg` are solid capsules; the `body` meshes are static solids.
// ---------------------------------------------------------------------------------------------------------
const mainChain = (rec) => (rec.chains || []).find((c) => c.role === 'main');
const polyLen = (pts) => pts.slice(1).reduce((s, p, i) => s + hyp(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
const FLAT_TOP = { MR25: 1.234, LR1: 1.234 }; // 'Zone 02 - Rail 02': flat-topped, 1.23 m wide (the box law): the lock reaches over the whole top
/** D20: the end of a rail's polyline the rider leaves by when riding it downhill: 'end' (the last vertex is lower), 'start' (the first is lower) or 'both' (within EXIT_FLAT m). The
 *  gold pop zone is drawn there (render/fx.js railZoneList), not always at the polyline's last vertex. Geometry untouched: the polyline keeps the pack's vertex order. */
export const EXIT_FLAT = 0.3;
export const exitOf = (pts) => { const d = pts[0][2] - pts[pts.length - 1][2]; return d > EXIT_FLAT ? 'end' : d < -EXIT_FLAT ? 'start' : 'both'; };
function gtail(rec) {
  const K = RAIL_KINDS[rec.kind] || { shape: 'round', colour: 'orange' }, main = mainChain(rec);
  // S2a: where the record carries its capsules (`segments`, world [sx, sy, sz, ex, ey, ez] in path order) the path is s0, e0, s1, e1, ... (a joint vertex is dropped only where e(k) and s(k+1)
  // coincide within 1 mm); the spec's polyline is lossy at the joints of 15 jointed rails (0.026 to 0.119 m). LR16, LR17 and UR1 have no capsule data: the polyline as before.
  let pts;
  if (main.segments && main.segments.length) {
    pts = [];
    const add = (x, y, z) => { const [px, pz] = m2(x, z), p = [px, pz, y - Y0], q = pts[pts.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) >= 0.001) pts.push(p); };
    for (const sg of main.segments) { add(sg[0], sg[1], sg[2]); add(sg[3], sg[4], sg[5]); }
  } else pts = main.polyline_map.map(([x, z, y]) => [x, z, y]); // px, pz, y (map frame)
  const len = polyLen(pts);
  return {
    id: rec.id, name: `${rec.id} ${rec.scene_name}`, shape: K.shape, colour: K.colour, material: K.material, d: 2 * main.radius_m, r: main.radius_m,
    path: 'linear', ref: 'abs', street: true, zone: 'glacier', alt: false, kind: rec.kind, approx: approxOf(rec), grade: rec.grade, src: rec.id, noProps: false,
    pts, exit: exitOf(pts), len: +len.toFixed(3), pathSpec: main.length_m, flatTop: FLAT_TOP[rec.id] || 0,
    capsuleLen: main.segments ? +main.segments.reduce((a, g) => a + Math.hypot(g[3] - g[0], g[4] - g[1], g[5] - g[2]), 0).toFixed(4) : null,
    how: `rail chain: ${pts.length} vertices straight between them, radius ${main.radius_m} m (contact = axis + radius)${approxOf(rec) ? '; ' + rec.grade : ''}`,
  };
}
/** The rail legs: one solid capsule per segment of every chain of role `leg`. */
function railLegs(rec) {
  const out = [];
  (rec.chains || []).forEach((c, ci) => {
    if (c.role !== 'leg') return;
    for (let k = 0; k + 1 < c.polyline_map.length; k++) {
      const a = c.polyline_map[k], b = c.polyline_map[k + 1];
      out.push({ id: `${rec.id}-leg${ci}${c.polyline_map.length > 2 ? '-' + k : ''}`, rec: rec.id, a: [a[0], a[2], a[1]], b: [b[0], b[2], b[1]], r: c.radius_m }); // park axes: x, y up, z
    }
  });
  return out;
}
/** The static solids of the rail bodies (mesh_parts of role `body`): a log is a capsule along its mesh's principal axis, the box and the hull their
 *  extent in the map frame (approx: the engine's solids are capsules and axis-aligned boxes). */
function railBodies(rec) {
  const out = [];
  (rec.mesh_parts || []).forEach((p, pi) => {
    if (p.role !== 'body') return;
    const tri = new Float32Array(MESHES[p.mesh].nt * 9); instanceTriangles(p.mesh, p.matrix, tri, 0);
    const n = tri.length / 3;
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < tri.length; i += 3) { mx += tri[i]; my += tri[i + 1]; mz += tri[i + 2]; }
    mx /= n; my /= n; mz /= n;
    const id = `${rec.id}-body${pi}`;
    if (rec.kind === 'log') {
      let ax = [1, 0.3, 0.2];
      for (let it = 0; it < 40; it++) { // power iteration on the covariance
        const o = [0, 0, 0];
        for (let i = 0; i < tri.length; i += 3) { const dx = tri[i] - mx, dy = tri[i + 1] - my, dz = tri[i + 2] - mz, d = dx * ax[0] + dy * ax[1] + dz * ax[2]; o[0] += dx * d; o[1] += dy * d; o[2] += dz * d; }
        const l = hyp(o[0], o[1], o[2]) || 1; ax = [o[0] / l, o[1] / l, o[2] / l];
      }
      let lo = Infinity, hi = -Infinity, rad = 0;
      for (let i = 0; i < tri.length; i += 3) {
        const dx = tri[i] - mx, dy = tri[i + 1] - my, dz = tri[i + 2] - mz, d = dx * ax[0] + dy * ax[1] + dz * ax[2];
        lo = Math.min(lo, d); hi = Math.max(hi, d); rad = Math.max(rad, hyp(dx - ax[0] * d, dy - ax[1] * d, dz - ax[2] * d));
      }
      const e0 = lo + rad, e1 = hi - rad; // the capsule's end caps reach the mesh's extremes
      out.push({ id, rec: rec.id, mesh: p.mesh, shape: 'capsule', a: [mx + ax[0] * e0, my + ax[1] * e0, mz + ax[2] * e0], b: [mx + ax[0] * e1, my + ax[1] * e1, mz + ax[2] * e1], r: rad, approx: true });
    } else {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < tri.length; i += 3) { x0 = Math.min(x0, tri[i]); x1 = Math.max(x1, tri[i]); y0 = Math.min(y0, tri[i + 1]); y1 = Math.max(y1, tri[i + 1]); z0 = Math.min(z0, tri[i + 2]); z1 = Math.max(z1, tri[i + 2]); }
      out.push({ id, rec: rec.id, mesh: p.mesh, shape: 'box', x0, x1, z0, z1, y0, y1, approx: true });
    }
  });
  return out;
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
  const row = (r, o) => M.push({ id: r.id, cls: r.cls, kind: r.kind || null, grade: r.grade, specGrade: r.spec_grade || r.grade, approx: approxOf(r), reason: r.reason || '', status: 'built', as: null, ref: null, notes: '', ...o });

  const KICKERS = [], PROFILES = [], RAILS = [], MARKERS = []; // PROFILES stays empty on the glacier: every shape is a mesh surface now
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

  // rails (D7): one engine rail per record with a main chain (79 RL records, plus the bench edge UR1, a PROP record with one), leg capsules, body solids
  const RAIL_LEGS = [], RAIL_BODIES = [];
  const railRecs = [...byCls.RL, ...byCls.PROP.filter((r) => mainChain(r))];
  for (const r of railRecs) {
    if (!shown(r)) { row(r, { status: 'hidden' }); continue; }
    if (!mainChain(r)) { // XR1, XR2: a mesh prop with no Rail component
      const mp = r.map;
      MARKERS.push({ id: r.id, name: r.scene_name, px: mp[0], pz: mp[1], py: mp[2], rot: rotOf(r.heading_deg ?? 0) });
      row(r, { status: 'marker', as: 'marker only: no Rail component and no collider (a mesh prop)', approx: true, notes: 'NOT BUILT as a rail' }); continue;
    }
    const rail = gtail(r); RAILS.push(rail);
    const legs = railLegs(r), bodies = railBodies(r); RAIL_LEGS.push(...legs); RAIL_BODIES.push(...bodies);
    row(r, { as: `rail: ${rail.how}`, ref: rail.id, approx: approxOf(r), notes: `${legs.length} leg capsule(s), ${bodies.length} body solid(s)` });
  }

  // gates, lift, fences, trees, props, start marker
  const POLES = byCls.GATE.map((g) => ({ id: g.id, colour: g.kind === 'gate_red' ? 'red' : 'blue', px: g.map[0], pz: g.map[1], py: g.map[2], yaw: g.heading_deg, rot: g.rot_deg, scale: g.scale[0], h: PLACEHOLDER.GATE_POLE_H * g.scale[0], approx: false, sizeApprox: true, nameIndex: g.name_index }));
  for (const g of byCls.GATE) row(g, { as: 'gate pole', ref: g.id, approx: false, notes: 'transform exact; pole size is a placeholder (not in the pack)' });
  const GATES = GATE_ORDER.map(([colour, a, b], i) => ({ order: i + 1, colour, a, b, width: BOARDERCROSS.gates[i].width_m }));
  const LIFT = { stations: [], supports: [], cables: [], SUPPORT_H: 19.51, SUPPORT_W: 10.06 }; // the support's impostor box (R11): 19.5 m tall, 10.1 m wide at the prefab scale
  for (const l of byCls.LIFT) {
    if (l.kind === 'lift_station') LIFT.stations.push({ id: l.id, px: l.map[0], pz: l.map[1], py: l.map[2], rot: l.rot_deg ?? rotOf(l.heading_deg), yaw: l.heading_deg, scale: l.scale ? l.scale[0] : 1 });
    else if (l.kind === 'lift_support') LIFT.supports.push({ id: l.id, px: l.map[0], pz: l.map[1], py: l.map[2], yaw: l.heading_deg, rot: l.rot_deg, scale: l.scale[0], h: l.size.height_m, w: l.size.width_m });
    else LIFT.cables.push({ id: l.id, pts: l.polyline_map.map(([x, z, y]) => [x, z, y]), length: l.length_m }); // the lift cable's 85 vertices (drawn; grindable only with PARAMS.cableGrind)
    row(l, { as: l.kind, ref: l.id, approx: approxOf(l), notes: l.kind === 'lift_cable_spline' ? `cable polyline, ${l.polyline_map.length} vertices (drawn, not grindable)` : l.kind === 'lift_support' ? `solid tower from the impostor box ${l.size.height_m} x ${l.size.width_m} m (the shape is batched)` : 'transform exact; mesh size placeholder' });
  }
  LIFT.supports.sort((a, b) => a.pz - b.pz);
  const FENCES = GLACIER.OPEN_INTERIOR && GLACIER.PLAY_ASSIST ? [] : byCls.FENCE.map((f) => ({ id: f.id, posts: f.posts.map(([x, y, z]) => [...m2(x, z), y - Y0]), length: f.length_m, H: f.size.panel_height_m, panel: f.size.panel_length_m })); // panel 1.00 m high, 3.04 m long (R11)
  for (const f of byCls.FENCE) row(f, { as: 'snow fence', ref: f.id, approx: false, notes: GLACIER.OPEN_INTERIOR && GLACIER.PLAY_ASSIST ? 'removed: an interior barrier (the play region fence is the perimeter)' : 'every post position exact; panel 1.00 x 3.04 m (R11)', ...(GLACIER.OPEN_INTERIOR && GLACIER.PLAY_ASSIST ? { status: 'not built' } : {}) });
  const TREE_LIST = byCls.TREE.map((t) => ({ id: t.id, px: t.map[0], pz: t.map[1], py: t.map[2], kind: 'fir', scale: PLACEHOLDER.TREE_SCALE, solid: true }));
  for (const t of byCls.TREE) row(t, { as: 'tree', ref: t.id, approx: true, notes: 'position exact; species and size are placeholders (9 m fir)' });
  const PROPS = byCls.PROP.filter((p) => !isObstacle(p) && !mainChain(p)).map((p) => ({ id: p.id, kind: p.kind, name: p.scene_name, px: p.map[0], pz: p.map[1], py: p.map[2], rot: p.rot_deg ?? 0 }));
  for (const p of byCls.PROP.filter((q) => !isObstacle(q) && !mainChain(q))) row(p, { as: `prop panel (${p.kind})`, ref: p.id, approx: true, notes: 'position only; plain placeholder, no artwork' });
  for (const m of byCls.MARK) row(m, { as: 'start marker (second start)', ref: m.id, approx: false });
  // scenery (D10): the 37 flags and 2 signs from their visual mesh (no collider), O056 (a flag outside the left bound) not built, the 3 snowmobiles,
  // the finish line and the water (no mesh) as markers. A flag record has two visual parts, the flag (shared:697) and its wind-test variant (shared:640,
  // 3,088 triangles) at the same transform: the flag is drawn, the variant is not (both would double the geometry, 114,000 of the 250,000 triangles).
  const SCENERY_MESHES = [];
  for (const r of byCls.SCENERY) {
    const vis = (r.mesh_parts || []).filter((p) => p.role === 'visual');
    if (!vis.length) {
      MARKERS.push({ id: r.id, name: r.scene_name, kind: r.kind, px: r.map[0], pz: r.map[1], py: r.map[2], rot: rotOf(r.heading_deg ?? 0) });
      row(r, { status: 'marker', as: `marker: ${r.kind} (no mesh in the data)`, approx: approxOf(r), notes: 'position only; NOT BUILT as a mesh' }); continue;
    }
    if (!insideBand(r.map[0], r.map[1])) { row(r, { status: 'not built', as: null, approx: approxOf(r), notes: `outside the left bound (px ${r.map[0]}, pz ${r.map[1]})` }); continue; }
    const part = vis[0]; // the flag or the sign itself
    const tri = new Float32Array(MESHES[part.mesh].nt * 9); instanceTriangles(part.mesh, part.matrix, tri, 0);
    SCENERY_MESHES.push({ id: r.id, kind: r.kind, tri });
    row(r, { as: `visual mesh ${part.mesh} (${part.name}), no collider`, ref: r.id, approx: approxOf(r), notes: vis.length > 1 ? 'the wind-test variant part is not drawn' : '' });
  }
  const START_MARK = byCls.MARK[0] ? { px: byCls.MARK[0].map[0], pz: byCls.MARK[0].map[1], py: byCls.MARK[0].map[2] } : null;
  const STAMP_LINES = STAMPS.map((s) => ({ name: s.name, kind: s.kind, nodes: s.nodes.map(([x, y, z]) => [...m2(x, z), y - Y0]), conn: s.connections }));

  return { KICKERS, MESH_SURFACES, PATCH_SURFACES, SBX_START, RAIL_LEGS, RAIL_BODIES, SCENERY_MESHES, OBSTACLES, COPING, PROFILES, RAILS, POLES, GATES, LIFT, FENCES, TREE_LIST, PROPS, MARKERS, STAMP_LINES, START_MARK, MANIFEST: M };
}

export { rotOf, m2 };
