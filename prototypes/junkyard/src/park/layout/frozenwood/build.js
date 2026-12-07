// FROZEN WOOD (map 4): the builder. Turns the records of feature_spec.json (data/features.real.js) into the engine's own data shapes, as indy540/build.js does: every live collider
// is built from its own geometry through its own matrix, at scale 1:1 and in its real place; nothing is fitted, resized, moved or hidden.
//   ground    snow you ride (take-offs, hips, spines, quarters, the pipe, ground pillows): mesh surfaces (E1; a convex body from its cooked hull)
//   roof      a top you ride on and pass beneath (snow bodies, bridges, roof pillows, rideable boxes, rocks, buildings' tops): E6 ROOFS (+ ceilings)
//   solid     oriented boxes, hulls, spheres, capsules (E4): buildings, props, lift poles, rail bodies, sign letters; overhead: the same, passed beneath
//   rail      every capsule of a rail chain: control points a0, b0, a1, b1 ... (E5)
//   soft      fences, gates, nets, flags (a wobble or tear); thin: the snow poles
//   trees     7,379 solid capsules from the vegetation storage (DERIVED), built apart (trees.js)
// Every record of the spec has one MANIFEST row. Batches (parts with batch: true) are expanded item by item. Pure: no three.js, no DOM.
import { FEATURES as SPEC, FRAME } from './data/features.real.js';
import { MESHES } from './data/meshes.js';
import { makeMeshes } from '../real/meshes.js';
import { makeMeshSurface, meshAddAt } from '../../meshSurface.js';
import { worldToMap, hfAt, HF } from '../../heightfield.js';
import { makeObb, makeHull } from '../../../sim/convex.js';
import { designSpeedOf } from './adapt.js';
import { exitOf, makeRotOf } from '../real/lib.js';
import { ceilingBodies } from '../real/ceilings.js';
import { TAKEOFFS } from './data/takeoffs.real.js';

const { instanceTriangles, instanceMesh } = makeMeshes({ MESHES, PATCHES: {} });
const DEG = Math.PI / 180;
const Y0 = FRAME.y0;
export const rotOf = makeRotOf(FRAME.bearing_deg);
const RX = HF.r[0], RZ = HF.r[1], UX = HF.u[0], UZ = HF.u[1];
const tmp = [0, 0];
/** A world point (x, y, z) as a park-axes point [px, py, pz] in the map frame. */
export const toMap = (x, y, z) => { worldToMap(x, z, tmp); return [tmp[0], y - Y0, tmp[1]]; };
const dirMap = (x, y, z) => [x * RX + z * RZ, y, x * UX + z * UZ];
const hyp = Math.hypot;
const approxOf = (r) => r.grade !== 'EXACT';
const livePart = (p) => p.role !== 'visual';

// ---------------------------------------------------------------------------------------------------------
// Parts: a batch (one part holding n items of one kind) is expanded to n single parts
// ---------------------------------------------------------------------------------------------------------
export function expandParts(parts) {
  const out = [];
  for (const p of parts) {
    if (!p.batch) { out.push(p); continue; }
    for (let i = 0; i < p.n; i++) {
      const q = { id: p.cids[i], cid: p.cids[i], role: p.role, shape: p.shape, matrix: p.matrices[i], is_trigger: p.is_trigger, overhead: p.overhead };
      if (p.kind === 'box') q.box = { center: p.center[i], size: p.size[i] };
      else if (p.kind === 'capsule') q.capsule = p.capsule[i];
      else if (p.kind === 'sphere') q.sphere = p.sphere[i];
      out.push(q);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// Shapes of a collider part, in the map frame
// ---------------------------------------------------------------------------------------------------------
const BOX_IDX = [0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 3, 7, 1, 7, 5];
const tris9 = (verts, idx) => { const t = new Float32Array(idx.length * 3); for (let i = 0; i < idx.length; i++) { const v = verts[idx[i]]; t[i * 3] = v[0]; t[i * 3 + 1] = v[1]; t[i * 3 + 2] = v[2]; } return t; };

/** A BoxCollider through its matrix as an oriented box in the map frame (null `sheared` obb when the matrix shears: the caller then uses the hull of its 8 corners). */
export function obbOfPart(p) {
  const M = p.matrix, b = p.box, c = b.center;
  const w = [M[0] * c[0] + M[1] * c[1] + M[2] * c[2] + M[3], M[4] * c[0] + M[5] * c[1] + M[6] * c[2] + M[7], M[8] * c[0] + M[9] * c[1] + M[10] * c[2] + M[11]];
  const cols = [[M[0], M[4], M[8]], [M[1], M[5], M[9]], [M[2], M[6], M[10]]], s = cols.map((v) => hyp(v[0], v[1], v[2]));
  const u = cols.map((v, i) => v.map((x) => x / s[i]));
  const dot = (a, q) => a[0] * q[0] + a[1] * q[1] + a[2] * q[2];
  const sheared = Math.abs(dot(u[0], u[1])) > 1e-5 || Math.abs(dot(u[0], u[2])) > 1e-5 || Math.abs(dot(u[1], u[2])) > 1e-5;
  const cm = toMap(w[0], w[1], w[2]);
  const ax = u.map((v) => dirMap(v[0], v[1], v[2])), half = [0, 1, 2].map((i) => (b.size[i] / 2) * s[i]);
  return { obb: makeObb(cm, ax, half), sheared };
}
function boxCorners(p) {
  const M = p.matrix, b = p.box, out = [];
  for (const a of [-1, 1]) for (const bb of [-1, 1]) for (const cc of [-1, 1]) {
    const x = b.center[0] + a * b.size[0] / 2, y = b.center[1] + bb * b.size[1] / 2, z = b.center[2] + cc * b.size[2] / 2;
    out.push(toMap(M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]));
  }
  return out;
}
/** The solid body of a collider part: { body } (obb, hull), { sphere: { c, r } } or { capsule: { a, b, r } }. */
function bodyOf(p) {
  if (p.shape === 'sphere') { const s = p.sphere; return { sphere: { c: toMap(...s.world_center), r: s.world_radius } }; }
  if (p.shape === 'capsule') { const c = p.capsule; return { capsule: { a: toMap(...c.a), b: toMap(...c.b), r: c.world_radius } }; }
  if (p.shape === 'box') {
    const o = obbOfPart(p);
    if (!o.sheared) return { body: o.obb };
    const v = boxCorners(p); return { body: { ...makeHull(v, BOX_IDX), verts: v } };
  }
  const m = instanceMesh(p.hull, p.matrix); // a convex collider is its real PhysX-cooked hull (key `<mesh>#cooked`)
  return { body: { ...makeHull(m.verts, m.idx), verts: m.verts } };
}
const surf = (id, tri) => makeMeshSurface({ id, tri, strict: true });
const SPHERE_NU = 192, SPHERE_NV = 96;
export function topTriangles(p) {
  // a ground mesh (a take-off, a transition) keeps Float64 triangles: the take-off lip is read off its near-flat run, where 6e-5 m of Float32 rounding moves the launch point by centimetres
  if (p.shape === 'mesh') return p.role === 'ground' ? instanceTriangles(p.mesh, p.matrix, new Float64Array(MESHES[p.mesh].nt * 9)) : instanceTriangles(p.mesh, p.matrix);
  if (p.shape === 'hull') return instanceTriangles(p.hull, p.matrix);
  if (p.shape === 'box') return tris9(boxCorners(p), BOX_IDX);
  if (p.shape === 'capsule') return null;
  const s = p.sphere, c = toMap(...s.world_center), R = s.world_radius, pts = [];
  for (let j = 0; j <= SPHERE_NV; j++) { const th = (j / SPHERE_NV) * Math.PI; for (let i = 0; i < SPHERE_NU; i++) { const ph = (i / SPHERE_NU) * 2 * Math.PI; pts.push([c[0] + R * Math.sin(th) * Math.cos(ph), c[1] + R * Math.cos(th), c[2] + R * Math.sin(th) * Math.sin(ph)]); } }
  const idx = [];
  for (let j = 0; j < SPHERE_NV; j++) for (let i = 0; i < SPHERE_NU; i++) { const a = j * SPHERE_NU + i, b = j * SPHERE_NU + ((i + 1) % SPHERE_NU), c2 = (j + 1) * SPHERE_NU + i, d = (j + 1) * SPHERE_NU + ((i + 1) % SPHERE_NU); idx.push(a, b, d, a, d, c2); }
  return tris9(pts, idx);
}

// ---------------------------------------------------------------------------------------------------------
// Take-offs: the surface is the record's own collider mesh; the rider's kicker record is cut from the spec's F11 take-off fields (launch_point = the transition top, launch_angle_deg,
// lip_width_m, the ramp from profile_t[0]); QP's lip is the coping, no kicker record is made for a quarter.
// ---------------------------------------------------------------------------------------------------------
function afterOf(surface, c, rotDeg) {
  const r = rotDeg * DEG, dx = Math.sin(r), dz = Math.cos(r), STEP = 0.05, MAX = 80;
  const add = (s) => meshAddAt(surface, c[0] + dx * s, c[1] + dz * s, hfAt(c[0] + dx * s, c[1] + dz * s));
  let lo = 0;
  for (let s = STEP; s <= MAX; s += STEP) {
    if (add(s) === 0) {
      let hi = s; lo = s - STEP;
      for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (add(m) === 0) hi = m; else lo = m; }
      return +hi.toFixed(4);
    }
  }
  return MAX;
}
/**
 * The rider's kicker record of a take-off. Its launch point (c, lipY), heading (rot), width at the launch line (W), launch angle (lip) and H are the table data/takeoffs.real.js
 * (tools/realmap/takeoffs-frozenwood.mjs): fitted to the record's own collider mesh from the spec's F11 fields (launch_point, heading, lip width), so that the take-off measure of
 * PLAN D1 (the transition top, the angle over the 0.4 m before it, the skew of the line, the width at the launch line, H) returns the record's own numbers. A record the measure
 * cannot settle on (PK-SOFTPEAK_TOP-01 and -02: a slab that falls away from its first metre, the measure's window edge follows the point) keeps the spec's fields.
 */
function gkick(rec, surface) {
  const t = rec.takeoff, ds = designSpeedOf(rec), fit = TAKEOFFS[rec.id];
  const lp = t.launch_point_map, L0 = Math.max(1, (t.transition_top?.t ?? 0) - (t.profile_t?.[0] ?? -5));
  let c = [lp[0], lp[1]], rot = rotOf(rec.heading_deg), W = t.lip_width_m, lip = t.launch_angle_deg, lipY = lp[2], L = L0, H = Math.max(0, lp[2] - hfAt(c[0], c[1]));
  if (fit) {
    const r0 = rot * DEG;
    L = Math.max(1, L0 + (fit.c[0] - c[0]) * Math.sin(r0) + (fit.c[1] - c[1]) * Math.cos(r0));
    c = [fit.c[0], fit.c[1]]; rot = fit.rot; W = fit.W; lip = fit.lip; lipY = fit.lipY; H = fit.H;
  }
  return {
    id: rec.id, name: `${rec.id} ${rec.scene_name}`, c, L: +L.toFixed(3), W, H, lip,
    rot, v: ds.v, vReal: ds.vReal, after: afterOf(surface, c, rot), alt: false, zone: rec.zone, noProps: true, turned: true, mesh: true,
    exact: rec.grade === 'EXACT', approx: approxOf(rec), grade: rec.grade, src: rec.id, lipY, deck: t.deck_length_m, fitted: !!fit,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Rails (E5): every capsule of a chain is its own segment, control points a0, b0, a1, b1 ...; a gap between b_i and a_(i+1) is a straight piece between them, marked in `gaps`;
// joints under 1e-4 m collapse to one point. The segment's a and b are the capsule's sphere centres (the axis); contact = axis + radius.
// ---------------------------------------------------------------------------------------------------------
const GAP_EPS = 1e-4;
const mp3 = (w) => { const m = toMap(w[0], w[1], w[2]); return [m[0], m[2], m[1]]; }; // world -> [px, pz, py] (the rail format)
export function chainPoints(rec) {
  const pts = [], gaps = [], rs = [];
  const segs = rec.parts.filter((p) => p.role === 'rail').slice().sort((a, b) => a.segment_index - b.segment_index);
  segs.forEach((sg) => {
    const A = mp3(sg.capsule.a), B = mp3(sg.capsule.b), r = sg.capsule.world_radius;
    if (!pts.length) { pts.push(A); rs.push(r); }
    else {
      const l = pts[pts.length - 1], g = hyp(A[0] - l[0], A[1] - l[1], A[2] - l[2]);
      if (g > GAP_EPS) { gaps.push([pts.length - 1, pts.length]); pts.push(A); rs.push(r); }
    }
    pts.push(B); rs.push(r);
  });
  return { pts, gaps, rs, n: segs.length };
}
const polyLen = (pts) => pts.slice(1).reduce((s, p, i) => s + hyp(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
function gtail(rec) {
  const { pts, gaps, rs, n } = chainPoints(rec);
  const r = rs[0], len = polyLen(pts);
  return {
    id: rec.id, name: `${rec.id} ${rec.scene_name}`, shape: 'round', colour: 'orange', material: undefined, d: 2 * r, r, rs,
    path: 'linear', ref: 'abs', street: true, zone: rec.zone, alt: false, kind: 'rail', approx: approxOf(rec), grade: rec.grade, src: rec.id, noProps: false,
    pts, exit: exitOf(pts), len: +len.toFixed(3), flatTop: 0, gaps, segments: n,
    how: `rail chain: ${n} capsule(s), ${pts.length} control points (a0, b0, a1, b1 ...), radius ${r} m, ${gaps.length} gap(s) bridged straight (contact = axis + radius)`,
  };
}

// ---------------------------------------------------------------------------------------------------------
// The assembler
// ---------------------------------------------------------------------------------------------------------
const GROUND_CLS = new Set(['PK', 'AJ', 'QP', 'HIP', 'GAP', 'SPINE', 'SLOPE', 'PIPE']);
const TAKEOFF_CLS = new Set(['PK', 'AJ', 'HIP', 'GAP', 'SPINE']);
const SNOW_CLS = new Set(['SNOW', 'BRIDGE', 'PILLOW', 'SLOPE', 'AJ', 'PK', 'PIPE']); // roof bodies that are snow (the others are solids' tops)
const SOLID_CLS = new Set(['BLDG', 'BOX', 'BALL', 'LIFT', 'PROP', 'ROCK', 'SIGN', 'PILLOW']);
const SOFT_CLS = new Set(['SFENCE', 'WFENCE', 'POLES', 'RFENCE', 'CFENCE', 'GATE', 'NET', 'FLAG', 'SIGN', 'PIPE']);
export const BOX_FACES = BOX_IDX;
const mkRoof = (id, tri, solid) => ({ id, surface: surf(id, tri), solid, tri });

/** pz-ordered zone anchors and polygons (map frame) for the zone rule of A1b: the zone of the nearest anchor among the polygons that contain the point. */
export function makeZoneAt(ZONES) {
  const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  return (px, pz) => {
    let best = null, bd = Infinity;
    for (const zn of ZONES) if (inPoly(zn.polygon_map, px, pz)) { const d = Math.hypot(px - zn.pos_map[0], pz - zn.pos_map[1]); if (d < bd) { bd = d; best = zn.id; } }
    return best || 'OUT';
  };
}

export function build() {
  const M = []; // manifest
  const row = (r, o) => M.push({ id: r.id, cls: r.cls, kind: r.kind || null, zone: r.zone, grade: r.grade, specGrade: r.spec_grade || r.grade, approx: approxOf(r), reason: r.reason || '', status: 'built', as: null, ref: null, notes: '', ...o });
  const KICKERS = [], MESH_SURFACES = [], ROOFS = [], SOLIDS3D = [], SOFTS = [], RAILS = [], FLAGS = [], PROPS = [], MARKERS = [], COPING = [], PENDING = [];
  const cnt = (o, k) => { o[k] = (o[k] || 0) + 1; };

  for (const r of SPEC) {
    if (r.cls === 'MOLD') { row(r, { status: 'not built', notes: 'baked into the heightmap; position only' }); continue; }
    if (r.cls === 'OFF') { row(r, { status: 'not built', notes: 'inactive in the scene' }); continue; }
    if (r.cls === 'PAINT') { row(r, { as: 'paint only', ref: r.id, notes: 'no collider; no game artwork' }); continue; }
    if (r.status === 'duplicate') { row(r, { status: 'not built', as: 'duplicate', ref: r.duplicate_of_records || null, notes: 'the same physical surface as another record: built once' }); continue; }
    if (r.status === 'no_collider' || r.grade === 'NOT AVAILABLE') { row(r, { status: 'not built', as: 'no_collider', notes: 'the prefab has no collider mesh' }); continue; }
    const parts = expandParts(r.parts).filter(livePart);

    // ---- rails: every capsule of the chain ----
    if (r.cls === 'RL') {
      const rail = gtail(r); RAILS.push(rail);
      row(r, { as: `rail: ${rail.how}`, ref: rail.id, notes: `${rail.segments} capsule(s), length ${rail.len} m, gaps ${rail.gaps.length}` });
      continue;
    }
    const used = {}, usedAs = (k) => cnt(used, k);
    let surface = null;
    parts.forEach((p, i) => {
      const id = `${r.id}.${i}`;
      if (p.role === 'buried') { usedAs('buried (not built)'); return; }
      if (p.role === 'ground') {
        const s = surf(r.id, topTriangles(p)); MESH_SURFACES.push(s); surface = surface || s; usedAs('ground mesh'); return;
      }
      if (p.role === 'roof') {
        const tri = topTriangles(p); if (!tri) return;
        ROOFS.push(mkRoof(i ? id : r.id, tri, !SNOW_CLS.has(r.cls))); usedAs('roof top'); return;
      }
      if (p.role === 'soft') {
        if (p.shape === 'mesh') return;
        const b = bodyOf(p), cls = r.cls === 'POLES' ? 'thin' : 'soft';
        if (b.capsule) SOFTS.push({ id, name: `${r.id} ${r.cls.toLowerCase()}`, cls, body: { shape: 'capsule', a: b.capsule.a, b: b.capsule.b, r: b.capsule.r }, extra: { group: r.id } });
        else if (b.body) SOFTS.push({ id, name: `${r.id} ${r.cls.toLowerCase()}`, cls, body: b.body, extra: { group: r.id } });
        else if (b.sphere) SOFTS.push({ id, name: `${r.id} ${r.cls.toLowerCase()}`, cls, body: { shape: 'capsule', a: b.sphere.c, b: b.sphere.c, r: b.sphere.r }, extra: { group: r.id } });
        usedAs(`${cls} ${p.shape}`); if (r.cls === 'FLAG') FLAGS.push({ id, px: r.map[0], pz: r.map[1], py: r.map[2], rot: rotOf(r.heading_deg ?? 0) });
        return;
      }
      // solid and overhead: the body (E4); a rideable record's boxes, hulls, spheres and meshes also have a top (E6)
      const cls = p.role === 'overhead' ? 'overhead' : 'solid';
      if (r.rideable && p.shape !== 'capsule' && !p.is_trigger) { const tri = topTriangles(p); if (tri) ROOFS.push(mkRoof(id, tri, true)); }
      if (p.shape === 'mesh') { usedAs(r.rideable ? 'roof mesh top (DERIVED: no trimesh solid, the record\'s hulls and boxes carry the walls)' : 'mesh not built (the record\'s hulls and boxes carry the walls)'); return; }
      const b = bodyOf(p);
      if (b.sphere) SOLIDS3D.push({ id, name: `${r.id} ${r.scene_name}`, cls, shape: 'sphere', c: b.sphere.c, r: b.sphere.r, extra: { group: r.id } });
      else if (b.capsule) SOLIDS3D.push({ id, name: `${r.id} ${r.scene_name}`, cls, body: { shape: 'capsule', a: b.capsule.a, b: b.capsule.b, r: b.capsule.r }, extra: { group: r.id } });
      else SOLIDS3D.push({ id, name: `${r.id} ${r.scene_name}`, cls, body: b.body, extra: { group: r.id } });
      usedAs(`${cls} ${p.shape}`);
    });
    if (TAKEOFF_CLS.has(r.cls) && r.takeoff && r.takeoff.launch_point_map && surface) {
      const k = gkick(r, surface); KICKERS.push(k);
      PENDING.push(k.id);
    }
    if (r.cls === 'LIFT') MARKERS.push({ id: r.id, name: r.scene_name, kind: 'lift', px: r.map[0], pz: r.map[1], py: r.map[2], rot: rotOf(r.heading_deg ?? 0) });
    if (r.cls === 'PROP' || r.cls === 'GATE') PROPS.push({ id: r.id, kind: r.cls === 'GATE' ? 'arch' : 'prop', name: r.scene_name, px: r.map[0], pz: r.map[1], py: r.map[2], rot: r.rot_deg ?? 0 });
    row(r, { as: Object.entries(used).map(([k, n]) => `${n} ${k}`).join(', ') || 'nothing', ref: r.id, notes: r.reason && r.grade !== 'EXACT' ? r.reason : '' });
  }
  // ceilings (E6): a roof's underside is a wall for a rider beneath it
  SOLIDS3D.push(...ceilingBodies(ROOFS));
  // SOLIDS3D capsule bodies carry their own shape field
  return { KICKERS, MESH_SURFACES, ROOFS, SOLIDS3D, SOFTS, RAILS, PROPS, MARKERS, FLAGS, STAMP_LINES: [], DECALS: [], COPING, MANIFEST: M, VISUALS: [] };
}
