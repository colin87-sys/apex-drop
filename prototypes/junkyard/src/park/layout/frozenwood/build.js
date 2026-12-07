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
import { makeMeshSurface, meshAddAt, meshTopAt } from '../../meshSurface.js';
import { worldToMap, hfAt, HF } from '../../heightfield.js';
import { makeObb, makeHull } from '../../../sim/convex.js';
import { designSpeedOf } from './adapt.js';
import { exitOf, makeRotOf } from '../real/lib.js';
import { ceilingBodies } from '../real/ceilings.js';
import { TAKEOFFS } from './data/takeoffs.real.js';
import { COPING_EDGES } from './data/coping.real.js';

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
const tris9 = (verts, idx) => { const t = new Float64Array(idx.length * 3); for (let i = 0; i < idx.length; i++) { const v = verts[idx[i]]; t[i * 3] = v[0]; t[i * 3 + 1] = v[1]; t[i * 3 + 2] = v[2]; } return t; };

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
/** Unity's built-in Plane is a 10 x 10 grid of quads (121 vertices, 200 triangles); the spec stores its 4 corners. The quad of `t` (2 triangles, map frame) cut into the 10 x 10 grid it is. */
function planeTriangles(t) {
  const P = []; for (let i = 0; i < 18; i += 3) P.push([t[i], t[i + 1], t[i + 2]]);
  const key = (p) => p.join(','), uniq = []; for (const p of P) if (!uniq.some((q) => key(q) === key(p))) uniq.push(p);
  if (uniq.length !== 4) return t;
  // corners in order around the quad: the vertex farthest from uniq[0] is opposite to it
  let o = 1; for (let i = 2; i < 4; i++) if (hyp(uniq[i][0] - uniq[0][0], uniq[i][2] - uniq[0][2]) > hyp(uniq[o][0] - uniq[0][0], uniq[o][2] - uniq[0][2])) o = i;
  const [a, b] = [1, 2, 3].filter((i) => i !== o), A = uniq[0], B = uniq[a], C = uniq[o], D = uniq[b], N = 10, out = new Float64Array(N * N * 18);
  const at = (i, j) => { const u = i / N, v = j / N; return [0, 1, 2].map((k) => (1 - u) * ((1 - v) * A[k] + v * D[k]) + u * ((1 - v) * B[k] + v * C[k])); };
  let m = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1)]; for (const v of q) { out[m++] = v[0]; out[m++] = v[1]; out[m++] = v[2]; } }
  return out;
}
export function topTriangles(p) {
  // the tops keep Float64 triangles (map frame): the take-off lip is read off a near-flat run, where 6e-5 m of Float32 rounding moves the launch point by centimetres, and a point on the
  // edge of a 0.1 m wide rail top is inside or outside by that much (G2). The engine reads them as numbers; nothing needs Float32.
  if (p.shape === 'mesh' && MESHES[p.mesh].nv === 4 && MESHES[p.mesh].nt === 2) return planeTriangles(instanceTriangles(p.mesh, p.matrix, new Float64Array(18)));
  if (p.shape === 'mesh') return instanceTriangles(p.mesh, p.matrix, new Float64Array(MESHES[p.mesh].nt * 9));
  if (p.shape === 'hull') return instanceTriangles(p.hull, p.matrix, new Float64Array(MESHES[p.hull].nt * 9));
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
 * PLAN D1 (the transition top, the angle over the 0.4 m before it, the skew of the line, the lip ends, H) returns the record's own numbers. F15: the measure is the reviewer's r3 verifier (V2: lip ends
 * read against the lip's own tilted line; V1: a lip with a negative angle is launched from its drop edge); every row is the fixed point of that measure (launch point centred between the lip ends,
 * W = their distance), so no record is exempt from G3. The two spec-DERIVED hips (HIP-BIGPARK-01, HIP-SOFTPEAK_PARK-01) are fitted the same way and stay DERIVED in the fidelity grade (F16).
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

/** The lowest triangle plane over (x, z) of a triangle list (NaN: none). Only for the few pillows asked below. */
function underAt(t, x, z) {
  let lo = NaN;
  for (let i = 0; i + 8 < t.length; i += 9) {
    const ax = t[i], ay = t[i + 1], az = t[i + 2], bx = t[i + 3], by = t[i + 4], bz = t[i + 5], cx = t[i + 6], cy = t[i + 7], cz = t[i + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-12) continue;
    const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
    if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
    const y = l1 * ay + l2 * by + l3 * cy; if (!(y >= lo)) lo = y;
  }
  return lo;
}
/** F3: which ground meshes are roofs for a rider beneath them. A mesh that overlaps another record's roof (or solid top) in plan, 4 or more samples of 0.5 m, at more than 0.5 m of height apart; and a pillow whose underside stands 1 m or more over the terrain for 1 m2. */
export function markStacked(grounds, roofs) {
  for (const s of grounds) {
    if (/^WATER/.test(s.id)) continue; // the lake is ground
    const rid = s.id, hit = (o) => o.x0 <= s.x1 && o.x1 >= s.x0 && o.z0 <= s.z1 && o.z1 >= s.z0;
    // the bodies it may stand over: other records' roofs; for a pillow also the other ground pillows (a pillow pushed into another's overhang)
    const near = roofs.filter((r) => r.id.split('.')[0] !== rid && hit(r.surface));
    if (/^PILLOW/.test(rid)) for (const o of grounds) if (o !== s && /^PILLOW/.test(o.id) && hit(o)) near.push({ id: o.id, surface: o });
    let n = 0;
    if (near.length) for (let x = s.x0; x <= s.x1; x += 0.5) for (let z = s.z0; z <= s.z1; z += 0.5) {
      const g = meshTopAt(s, x, z); if (!(g > -1e8)) continue;
      for (const r of near) { const t = meshTopAt(r.surface, x, z); if (t > -1e8 && Math.abs(t - g) > 0.5) { n++; break; } }
    }
    if (n >= 4) s.refAware = true;
    if (/^PILLOW/.test(rid) && !s.refAware) {
      let cav = 0;
      for (let x = s.x0; x <= s.x1; x += 0.25) for (let z = s.z0; z <= s.z1; z += 0.25) { const u = underAt(s.tri, x, z); if (u - hfAt(x, z) >= 1.0) cav++; }
      if (cav * 0.0625 >= 1.0) s.refAware = true;
    }
  }
}

export function build() {
  const M = []; // manifest
  const row = (r, o) => M.push({ id: r.id, cls: r.cls, kind: r.kind || null, zone: r.zone, grade: r.grade, specGrade: r.spec_grade || r.grade, approx: approxOf(r), reason: r.reason || '', status: 'built', as: null, ref: null, notes: '', ...o });
  const KICKERS = [], MESH_SURFACES = [], ROOFS = [], SOLIDS3D = [], SOFTS = [], RAILS = [], FLAGS = [], PROPS = [], MARKERS = [], COPING = [], PENDING = [];
  const cnt = (o, k) => { o[k] = (o[k] || 0) + 1; };
  const addSolid = (r, p, id, cls) => {
    const b = bodyOf(p), name = `${r.id} ${r.scene_name}`;
    if (b.sphere) SOLIDS3D.push({ id, name, cls, shape: 'sphere', c: b.sphere.c, r: b.sphere.r, extra: { group: r.id } });
    else if (b.capsule) SOLIDS3D.push({ id, name, cls, body: { shape: 'capsule', a: b.capsule.a, b: b.capsule.b, r: b.capsule.r }, extra: { group: r.id } });
    else SOLIDS3D.push({ id, name, cls, body: b.body, extra: { group: r.id } });
  };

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
    let noTrimesh = false; // a non-convex solid mesh (a hotel, a chairlift station, the snowcat hull): its walls are carried by the record's hulls and boxes, not by the triangle mesh (E7 is not built)
    let surface = null;
    parts.forEach((p, i) => {
      const id = `${r.id}.${i}`;
      // the lake: the one "buried" collider that is not (the plane at y 119.2 stands above the terrain over 170,000 m2 of lake bed: every vertex is under the terrain, the plane is not)
      const role = r.cls === 'WATER' ? 'ground' : p.role;
      if (role === 'buried') { usedAs('buried (not built)'); return; }
      if (role === 'ground') {
        const s = surf(r.id, topTriangles(p)); MESH_SURFACES.push(s); surface = surface || s; usedAs('ground mesh'); return;
      }
      if (p.role === 'roof') {
        const tri = topTriangles(p); if (!tri) return;
        const solidRoof = !SNOW_CLS.has(r.cls);
        ROOFS.push(mkRoof(i ? id : r.id, tri, solidRoof)); usedAs('roof top');
        // a roof that is a building's (a box, a hull) is a solid too: its walls (F2); a snow roof (a bridge, a pillow, an overhang) has none
        if (solidRoof && !p.is_trigger && (p.shape === 'box' || p.shape === 'hull')) { addSolid(r, p, `${id}.wall`, 'solid'); usedAs('roof walls'); }
        return;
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
      if (p.shape === 'mesh') { noTrimesh = true; usedAs(r.rideable ? 'roof mesh top (DERIVED: no trimesh solid, the record\'s hulls and boxes carry the walls)' : 'mesh not built (DERIVED: no trimesh solid, the record\'s hulls and boxes carry the walls)'); return; }
      addSolid(r, p, id, cls);
      usedAs(`${cls} ${p.shape}`);
    });
    if (TAKEOFF_CLS.has(r.cls) && r.takeoff && r.takeoff.launch_point_map && surface) {
      const k = gkick(r, surface); KICKERS.push(k);
      PENDING.push(k.id);
    }
    if (r.cls === 'LIFT') MARKERS.push({ id: r.id, name: r.scene_name, kind: 'lift', px: r.map[0], pz: r.map[1], py: r.map[2], rot: rotOf(r.heading_deg ?? 0) });
    if (r.cls === 'PROP' || r.cls === 'GATE') PROPS.push({ id: r.id, kind: r.cls === 'GATE' ? 'arch' : 'prop', name: r.scene_name, px: r.map[0], pz: r.map[1], py: r.map[2], rot: r.rot_deg ?? 0 });
    // a record whose triangle-mesh solid is not built is not 1:1: DERIVED, and the manifest says so (the plan's fallback for E7)
    const derive = noTrimesh && r.grade === 'EXACT' ? { grade: 'DERIVED', approx: true, reason: 'its non-convex collider mesh is built as a top only (no triangle-mesh solid, E7 not built); the walls are the record\'s convex hulls and boxes' } : {};
    row(r, { as: Object.entries(used).map(([k, n]) => `${n} ${k}`).join(', ') || 'nothing', ref: r.id, notes: derive.reason || (r.reason && r.grade !== 'EXACT' ? r.reason : ''), ...derive });
  }
  // the pipe's coping: its two live WorldEdge lip lines (exact lines; the walls are the pipe's roof meshes)
  for (const e of COPING_EDGES) { const a = toMap(...e.start), b = toMap(...e.end); COPING.push({ id: e.id, a: [a[0], a[2], a[1]], b: [b[0], b[2], b[1]] }); }
  const pipe = M.find((m) => m.cls === 'PIPE'); if (pipe) pipe.notes = `${COPING.length} coping lines (the WorldEdge lip lines, exact)`;
  // a ground mesh that stands over another record's body, or a pillow with a cavity under it, is a roof for a rider beneath (terrain.js: the top counts up to the reference height)
  markStacked(MESH_SURFACES, ROOFS);
  // ceilings (E6): a roof's underside is a wall for a rider beneath it; the rider under it may stand on a ramp (grounds), and a long triangle is sampled over its area
  SOLIDS3D.push(...ceilingBodies([...ROOFS, ...MESH_SURFACES.filter((s) => s.refAware && /^PILLOW/.test(s.id)).map((s) => ({ id: s.id, tri: s.tri, solid: false }))], { grounds: MESH_SURFACES, samples: 6 }));
  // SOLIDS3D capsule bodies carry their own shape field
  return { KICKERS, MESH_SURFACES, ROOFS, SOLIDS3D, SOFTS, RAILS, PROPS, MARKERS, FLAGS, STAMP_LINES: [], DECALS: [], COPING, MANIFEST: M, VISUALS: [] };
}
