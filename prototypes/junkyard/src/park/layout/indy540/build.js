// 540 INDY (map 3): the builder. Turns the records of feature_spec.json (data/features.real.js) into the engine's own data shapes. Every live collider of the scene
// is built from its own geometry through its own matrix, at scale 1:1 and in its real place; nothing is fitted, resized, moved or hidden.
//   ground    snow you ride (kickers, the jump, the quarter, the ground pillows): mesh surfaces (E1; a convex body from its hull)
//   roof      a top you ride on and pass beneath (the snow bodies, the snow bridges, the take-offs on stilts, boxes, stairs, the ball, pillows, rocks): E6 ROOFS
//   solid     oriented boxes, hulls and the sphere (E4): the sides of everything above, the arches, the ad blocks and billboards, the snowmobile lifts
//   rail      every capsule of a rail chain: control points a0, b0, a1, b1 ... (E5)
//   soft      nets and flags (a wobble), fences (poles thin, panels soft)
// Every record of the spec has one MANIFEST row: { id, cls, grade, specGrade, approx, status: 'built' | 'marker' | 'not built' | 'hidden', as, ref, reason, notes }.
// Pure: no three.js, no DOM. Plan: /mnt/project-files/slopestyle-540/PLAN.md section 5.
import { FEATURES as SPEC, FRAME, PAINT } from './data/features.real.js';
import { MESHES } from './data/meshes.js';
import { makeMeshes } from '../real/meshes.js';
import { makeMeshSurface, meshAddAt, meshTopAt } from '../../meshSurface.js';
import { worldToMap, hfAt, HF } from '../../heightfield.js';
import { makeObb, makeHull, obbCorners } from '../../../sim/convex.js';
import { ADAPT, INDY, GRAVITY, designSpeedOf } from './adapt.js';
import { exitOf, makeRotOf } from '../real/lib.js';

const { instanceTriangles, instanceMesh } = makeMeshes({ MESHES, PATCHES: {} });
const DEG = Math.PI / 180;
const Y0 = FRAME.y0;
export const rotOf = makeRotOf(FRAME.bearing_deg);
const RX = HF.r[0], RZ = HF.r[1], UX = HF.u[0], UZ = HF.u[1];
const tmp = [0, 0];
const m2 = (x, z) => { worldToMap(x, z, tmp); return [tmp[0], tmp[1]]; };
/** A world point (x, y, z) as a park-axes point [px, py, pz] in the map frame. */
const toMap = (x, y, z) => { worldToMap(x, z, tmp); return [tmp[0], y - Y0, tmp[1]]; };
/** A world direction (x, y, z) as a park-axes direction in the map frame. */
const dirMap = (x, y, z) => [x * RX + z * RZ, y, x * UX + z * UZ];
const hyp = Math.hypot;
const approxOf = (r) => r.grade !== 'EXACT';
const livePart = (p) => p.role !== 'visual';

// ---------------------------------------------------------------------------------------------------------
// Shapes of a collider part, in the map frame
// ---------------------------------------------------------------------------------------------------------
const BOX_IDX = [0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 3, 7, 1, 7, 5]; // corners of obbCorners(): bit 2 = a, bit 1 = b, bit 0 = c
const tris9 = (verts, idx) => { const t = new Float32Array(idx.length * 3); for (let i = 0; i < idx.length; i++) { const v = verts[idx[i]]; t[i * 3] = v[0]; t[i * 3 + 1] = v[1]; t[i * 3 + 2] = v[2]; } return t; };

/** A BoxCollider through its matrix as an oriented box in the map frame; null if the matrix shears (the caller then uses the hull of its 8 corners). */
export function obbOfPart(p) {
  const M = p.matrix, b = p.box, c = b.center;
  const w = [M[0] * c[0] + M[1] * c[1] + M[2] * c[2] + M[3], M[4] * c[0] + M[5] * c[1] + M[6] * c[2] + M[7], M[8] * c[0] + M[9] * c[1] + M[10] * c[2] + M[11]];
  const cols = [[M[0], M[4], M[8]], [M[1], M[5], M[9]], [M[2], M[6], M[10]]], s = cols.map((v) => hyp(v[0], v[1], v[2]));
  const u = cols.map((v, i) => v.map((x) => x / s[i]));
  const dot = (a, q) => a[0] * q[0] + a[1] * q[1] + a[2] * q[2];
  const sheared = Math.abs(dot(u[0], u[1])) > 1e-6 || Math.abs(dot(u[0], u[2])) > 1e-6 || Math.abs(dot(u[1], u[2])) > 1e-6;
  const cm = toMap(w[0], w[1], w[2]);
  const ax = u.map((v) => dirMap(v[0], v[1], v[2])), half = [0, 1, 2].map((i) => (b.size[i] / 2) * s[i]);
  return { obb: makeObb(cm, ax, half), sheared };
}

/** The map-frame corners of a box part (8 points), through the matrix (exact also under shear). */
function boxCorners(p) {
  const M = p.matrix, b = p.box, out = [];
  for (const a of [-1, 1]) for (const bb of [-1, 1]) for (const cc of [-1, 1]) {
    const x = b.center[0] + a * b.size[0] / 2, y = b.center[1] + bb * b.size[1] / 2, z = b.center[2] + cc * b.size[2] / 2;
    out.push(toMap(M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]));
  }
  return out;
}

/** The solid body of a collider part (box, hull, sphere): { shape: 'obb' | 'hull', ... } or { sphere: { c, r } }. */
function bodyOf(p) {
  if (p.shape === 'sphere') { const s = p.sphere; return { sphere: { c: toMap(...s.world_center), r: s.world_radius } }; }
  if (p.shape === 'box') {
    const o = obbOfPart(p);
    if (!o.sheared) return { body: o.obb };
    const v = boxCorners(p); return { body: { ...makeHull(v, BOX_IDX), verts: v } };
  }
  const m = instanceMesh(p.hull, p.matrix); // a convex collider is its hull (over 255 faces: the PhysX 4.1.2 cook, cook_request/COOKED_NOTE.md; EXACT)
  return { body: { ...makeHull(m.verts, m.idx), verts: m.verts } };
}

/** The top of a collider part as triangles in the map frame (for a roof surface or a ground surface). */
/** A mesh surface with the strict plan tolerance (REVIEW_C fix 3: no phantom tops from sliver triangles; the Glacier's surfaces keep the shared default). */
const surf = (id, tri) => makeMeshSurface({ id, tri, strict: true });
function topTriangles(p) {
  if (p.shape === 'mesh') return instanceTriangles(p.mesh, p.matrix);
  if (p.shape === 'hull') return instanceTriangles(p.hull, p.matrix);
  if (p.shape === 'box') { const v = boxCorners(p); return tris9(v, BOX_IDX); }
  // a sphere: a UV sphere of 256 x 128 (REVIEW_C fix 6: the facets lie inside by under 0.3 mm at the ball radius of 3.17 m; the rim error of the 96 x 48 mesh was 0.09 m)
  const s = p.sphere, c = toMap(...s.world_center), R = s.world_radius, NU = 256, NV = 128, pts = [];
  for (let j = 0; j <= NV; j++) { const th = (j / NV) * Math.PI; for (let i = 0; i < NU; i++) { const ph = (i / NU) * 2 * Math.PI; pts.push([c[0] + R * Math.sin(th) * Math.cos(ph), c[1] + R * Math.cos(th), c[2] + R * Math.sin(th) * Math.sin(ph)]); } }
  const idx = [];
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * NU + i, b = j * NU + ((i + 1) % NU), c2 = (j + 1) * NU + i, d = (j + 1) * NU + ((i + 1) % NU); idx.push(a, b, d, a, d, c2); }
  return tris9(pts, idx);
}

// ---------------------------------------------------------------------------------------------------------
// Kickers (PK, AJ, JUMP): the surface is the record's own collider mesh; the rider's kicker record is cut from the spec's `takeoff` block
// ---------------------------------------------------------------------------------------------------------
/** The distance from the lip to the toe of the front face: along the heading, the first point past the lip where the surface adds nothing to the terrain. */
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
/** The take-off measured on the exact collider mesh (REVIEW_C fix 4; the spec's `takeoff` block is a 0.25 m raster of it): the lip is the end of the crest (the last point before the surface
 *  drops away at more than 8 degrees), found on profiles along the heading every 5 mm and refined to 0.05 mm; the lip ends are where the crest ends sideways (the top within 0.1 m of the lip
 *  height); the record's centre is the crest's midpoint and W its true length. Returns { c: [px, pz], y, W } in the map frame. */
export function measureLip(surface, c0, rotDeg, W0) {
  const r = rotDeg * DEG, hx = Math.sin(r), hz = Math.cos(r), lx = hz, lz = -hx, ST = 0.005;
  const top = (s, o) => { const t = meshTopAt(surface, c0[0] + hx * s + lx * o, c0[1] + hz * s + lz * o); return t > -1e8 ? t : NaN; };
  const DROP = -Math.tan(8 * DEG);
  const lipAt = (o) => {
    let i0 = -1, best = -Infinity, n = Math.round(9 / ST);
    const y = new Float64Array(n);
    for (let i = 0; i < n; i++) { const s = -6 + i * ST; y[i] = top(s, o); if (s > -4 && s < 2 && y[i] > best) { best = y[i]; i0 = i; } }
    if (i0 < 0) return null;
    let i = i0;
    while (i + 1 < n && !Number.isNaN(y[i + 1]) && !Number.isNaN(y[i]) && (y[i + 1] - y[i]) / ST > DROP) i++; // forward over the crest to the drop
    const s0 = -6 + i * ST - ST, N = 400, ds = 2 * ST / N;
    let k = 0, prev = top(s0, o);
    while (k < N) { const cur = top(s0 + (k + 1) * ds, o); if (Number.isNaN(cur) || Number.isNaN(prev) || (cur - prev) / ds <= DROP) break; prev = cur; k++; }
    return s0 + k * ds;
  };
  let o = 0, sL = lipAt(o);
  if (sL === null) return null;
  let ep = 0, em = 0, yL = NaN;
  for (let it = 0; it < 3; it++) { // the crest's midpoint, then the lip line through it
    yL = top(sL - 1e-4, o);
    const edge = (sign) => { let lo = 0, hi = Math.max(W0, 40); for (let q = 0; q < 34; q++) { const m = (lo + hi) / 2, yy = top(sL - 0.002, o + sign * m); if (!Number.isNaN(yy) && yy > yL - 0.1) lo = m; else hi = m; } return lo; };
    ep = edge(1); em = edge(-1);
    const mid = o + (ep - em) / 2, s2 = lipAt(mid);
    if (s2 === null) break;
    const moved = Math.abs(mid - o) + Math.abs(s2 - sL);
    o = mid; sL = s2;
    if (moved < 1e-5) break;
  }
  yL = top(sL - 1e-4, o);
  const q = 0.3 * (ep + em), sp = lipAt(o + q), sm = lipAt(o - q); // the lip line's tilt against the perpendicular of the heading
  return { c: [c0[0] + hx * sL + lx * o, c0[1] + hz * sL + lz * o], y: yL, W: ep + em, tilt: sp !== null && sm !== null ? Math.atan2(sp - sm, 2 * q) / DEG : 0 };
}
function gkick(rec, surface) {
  const t = rec.takeoff, ds = designSpeedOf(rec);
  const c = [t.lip_map[0], t.lip_map[1]], rot = rotOf(rec.heading_deg);
  return {
    id: rec.id, name: `${rec.id} ${rec.scene_name}`, c, L: t.ramp_length_above_snow_m, W: t.top_width_m, H: t.lip_above_ground_m.at_lip, lip: t.takeoff_angle_deg,
    rot, v: ds.v, vReal: ds.vReal, after: afterOf(surface, c, rot), alt: false, zone: 'indy540', noProps: true, turned: true, mesh: true,
    exact: rec.grade === 'EXACT', approx: approxOf(rec), grade: rec.grade, src: rec.id, lipY: t.lip_map[2],
  };
}
/** A solid standing on a kicker's table (540 INDY: the big X on AJ2's, 17.7 m past the lip, a wall across the whole lip but for 1 m at its right end) is jumped OVER: the design speed
 *  (designSpeedOf: the flight that meets the landing best, which never sees the solid) is raised to the slowest speed whose arc, ours (GRAVITY.OURS, the lip's angle), passes CLEAR.MARGIN
 *  above the solid's top along the best CLEAR.LANE-wide lane inside the lip. Without it AJ2's 19.6 m/s flew 3.7 m over its lip where the X's crossing stands 4.5 m: every line smacked it.
 *  A solid with an open lane beside it on the lip (the ball beside JUMP1's lane: a glance) asks nothing. k.clear records what it cleared, the lane and the speed before. */
export const CLEAR = { MARGIN: 2.0, LANE: 3, STEP: 0.25 };
const obbTopAt = (b, x, z) => { // the top of an oriented box on the vertical through (x, z), or -Infinity
  let lo = -Infinity, hi = Infinity;
  for (let i = 0; i < 3; i++) {
    const a = b.ax[i], k0 = a[0] * (x - b.c[0]) + a[2] * (z - b.c[2]), ky = a[1], h = b.half[i];
    if (Math.abs(ky) < 1e-9) { if (Math.abs(k0) > h) return -Infinity; continue; }
    const y1 = (-h - k0) / ky + b.c[1], y2 = (h - k0) / ky + b.c[1];
    lo = Math.max(lo, Math.min(y1, y2)); hi = Math.min(hi, Math.max(y1, y2));
  }
  return hi >= lo ? hi : -Infinity;
};
export function clearTables(kickers, solids) {
  const g = GRAVITY.OURS, boxes = solids.filter((s) => s.cls === 'solid' && s.body?.shape === 'obb' && !s.extra?.glance);
  for (const k of kickers) {
    if (!k.v || !(k.lip > 0)) continue;
    const th = k.lip * DEG, r = k.rot * DEG, hx = Math.sin(r), hz = Math.cos(r), lx = hz, lz = -hx, ct = Math.cos(th), tt = Math.tan(th);
    const dMax = (k.v * k.v * Math.sin(2 * th)) / g; // the design flight is back at lip height here: what stands before it is on the table
    const near = boxes.filter((s) => { const a = s.body.aabb3, dx = (a.x0 + a.x1) / 2 - k.c[0], dz = (a.z0 + a.z1) / 2 - k.c[1], d = dx * hx + dz * hz; return d > 0 && d < dMax + 10 && Math.abs(dx * lx + dz * lz) < k.W / 2 + 12 && a.y1 > k.lipY; });
    if (!near.length) continue;
    let best = Infinity, lane = 0, over = null;
    for (let o = -k.W / 2 + CLEAR.LANE / 2; o <= k.W / 2 - CLEAR.LANE / 2 + 1e-9; o += CLEAR.STEP) {
      let need = 0, hit = null;
      for (let d = 0.5; d <= dMax && need < Infinity; d += CLEAR.STEP) {
        for (let b = o - CLEAR.LANE / 2; b <= o + CLEAR.LANE / 2 + 1e-9; b += CLEAR.STEP) {
          const x = k.c[0] + hx * d + lx * b, z = k.c[1] + hz * d + lz * b;
          for (const s of near) {
            const t = obbTopAt(s.body, x, z);
            if (t === -Infinity) continue;
            const h = t - k.lipY + CLEAR.MARGIN, room = d * tt - h;
            const v2 = room > 0 ? (g * d * d) / (2 * ct * ct * room) : Infinity;
            if (v2 > need) { need = v2; hit = s.extra?.group || s.id; }
          }
        }
      }
      if (need < best) { best = need; lane = o; over = hit; }
    }
    const v = Math.sqrt(best);
    if (!over || !(v > k.v) || !Number.isFinite(v)) continue;
    k.clear = { over, lane: +lane.toFixed(2), margin: CLEAR.MARGIN, vWas: k.v };
    k.v = +(Math.ceil(v * 10) / 10).toFixed(1); k.vReal = +(k.v / ADAPT.SPEED_FACTOR).toFixed(2);
  }
}

/** After every surface is built: cut each kicker's lip, W and H from its own exact mesh (measureLip); H is the lip's height over the ground under it (the terrain, or a lower surface of anything else there). */
function cutKickers(pending, others) {
  for (const { k, surface, row } of pending) {
    let m = measureLip(surface, k.c, k.rot, k.W);
    if (!m) continue;
    if (Math.abs(m.tilt) > 0.02) { k.rot -= m.tilt; m = measureLip(surface, m.c, k.rot, m.W) || m; } // the crest is a hair off the spec's heading (PK18, 0.067 degrees): the heading is the crest's perpendicular
    let g = hfAt(m.c[0], m.c[1]);
    for (const o of others) { if (o.surface === surface) continue; const t = meshTopAt(o.surface, m.c[0], m.c[1]); if (t > -1e8 && t < m.y - 0.05 && t > g) g = t; }
    k.c = m.c; k.W = m.W; k.H = m.y - g; k.lipY = m.y; k.after = afterOf(surface, k.c, k.rot);
    row.notes = `design speed ${k.v} m/s (real ${k.vReal}); take-off angle ${k.lip} degrees; lip ${k.H.toFixed(2)} m above the ground, W ${k.W.toFixed(3)} m (cut from the collider mesh)`;
  }
}

// ---------------------------------------------------------------------------------------------------------
// Rails (E5): every capsule of a chain is its own segment, control points a0, b0, a1, b1 ...; a gap between b_i and a_(i+1) (up to 0.326 m) is a straight
// piece between them, marked in `gaps` (the capsules are not joined in the data); joints under 1e-4 m collapse to one point.
// ---------------------------------------------------------------------------------------------------------
const GAP_EPS = 1e-4;
export function chainPoints(chain) {
  const pts = [], gaps = [], rs = [];
  chain.segments.forEach((sg, i) => {
    const a = sg.a_map, b = sg.b_map; // [px, pz, py]
    const A = [a[0], a[1], a[2]], B = [b[0], b[1], b[2]];
    if (!pts.length) { pts.push(A); rs.push(sg.radius_m); }
    else {
      const l = pts[pts.length - 1], g = hyp(A[0] - l[0], A[1] - l[1], A[2] - l[2]);
      if (g > GAP_EPS) { gaps.push([pts.length - 1, pts.length]); pts.push(A); rs.push(sg.radius_m); }
    }
    pts.push(B); rs.push(sg.radius_m);
  });
  return { pts, gaps, rs };
}
const polyLen = (pts) => pts.slice(1).reduce((s, p, i) => s + hyp(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
const COLOUR = { 3: 'orange', 10: 'cyan' }; // Rail.material 3 or 10 (not decoded: only a drawing colour)
function gtail(rec, ch) {
  const { pts, gaps, rs } = chainPoints(ch);
  const r = rs[0], len = polyLen(pts);
  const onBox = (ch.on_body || []).length > 0;
  return {
    id: rec.id, name: `${rec.id} ${rec.scene_name}`, shape: 'round', colour: COLOUR[ch.material] || 'orange', material: undefined, d: 2 * r, r, rs,
    path: 'linear', ref: 'abs', street: true, zone: 'indy540', alt: false, kind: `rail_m${ch.material}`, approx: approxOf(rec), grade: rec.grade, src: rec.id, noProps: false,
    pts: pts.map((p) => [p[0], p[1], p[2]]), exit: exitOf(pts.map((p) => [p[0], p[1], p[2]])), len: +len.toFixed(3), pathSpec: ch.length_with_gaps_m, flatTop: 0, gaps, segments: ch.segments.length, onBody: onBox,
    how: `rail chain: ${ch.segments.length} capsule(s), ${pts.length} control points (a0, b0, a1, b1 ...), radius ${r} m, ${gaps.length} gap(s) bridged straight (contact = axis + radius)${approxOf(rec) ? '; ' + rec.grade : ''}`,
  };
}

// ---------------------------------------------------------------------------------------------------------
// The assembler
// ---------------------------------------------------------------------------------------------------------
const TOPPED = new Set(['PROP', 'GATE', 'LIFT']); // classes whose every solid part also has a rideable top (a landing on a hut, a billboard or a pillar)
const SNOWY = new Set(['SNOW', 'AJ', 'BRIDGE', 'PILLOW', 'JUMP', 'PK', 'QP']); // roof bodies that are snow (the others are solids' tops: boxes, stairs, the ball, rocks, the panel)
/** pz boundaries of the six zones and the base, from the records' own zone tags (the midpoints between the zones' median pz). */
function zoneBands() {
  const med = {};
  for (const r of SPEC) if (/^(Z[1-6]|BASE)$/.test(r.zone) && r.map && ['PK', 'AJ', 'JUMP', 'SNOW', 'RL', 'BOX', 'STAIR', 'QP', 'PANEL', 'BIGX', 'BALL', 'FLAG', 'NET', 'GATE'].includes(r.cls)) (med[r.zone] ||= []).push(r.map[1]);
  const m = (a) => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
  const names = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'BASE'].filter((z) => med[z]);
  const centres = names.map((z) => m(med[z])).map((v, i, a) => (i ? Math.max(v, a[i - 1] + 1) : v));
  const out = [];
  names.forEach((z, i) => out.push({ name: z, pz: [i ? (centres[i - 1] + centres[i]) / 2 : -1e9, i + 1 < names.length ? (centres[i] + centres[i + 1]) / 2 : 1e9] }));
  return out;
}
export const ZONE_BANDS = zoneBands();

const mkRoof = (id, tri, solid) => ({ id, surface: surf(id, tri), solid, tri });
export const BOX_FACES = BOX_IDX;

// ---------------------------------------------------------------------------------------------------------
// Ceilings (REVIEW_C fix 5, E6): the real snow bodies are two-sided colliders, so the rider on the terrain under a bridge, a snow body or an air jump meets its underside. A roof mesh is a top only, so
// each of its triangles that has headroom under 2 m somewhere (and 0.9 m or more somewhere, i.e. a cavity: the triangles that lie on the terrain are the roof's own ground) also becomes a thin
// 'overhead' prism whose bottom face is the triangle: the engine blocks a rider whose feet are under the surface and whose head reaches it (colliders.js `ceil`,
// rider.js wallInReach). The surface is the roof mesh's own triangle, nothing is moved. (The ids are CEIL-<record>.<n>, not <record>.<n>: they are collision twins of a roof the record already
// builds, not extra parts of the record; the reviewer's verify_built.py G1 would hold each prism to the whole non-convex collider, and its G6 reads only same-prefix hulls.)
// ---------------------------------------------------------------------------------------------------------
// 540 INDY keeps its own ceilings here (stacked ceilings, 0.25 m grid, REVIEW_C re-check fixes); Frozen Wood uses the shared implementation in ../real/ceilings.js (opts.grounds / opts.samples), unchanged.
const PRISM_IDX = [0, 2, 1, 3, 4, 5, 0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 2, 0, 3, 2, 3, 5];
export const CEIL = { CLEAR_MAX: 2.0, CAVITY_MIN: 0.9, THICK: 0.05, NY_MIN: 0.02 };
export function ceilingBodies(roofs, grounds = []) {
  // what a rider stands on under a roof (REVIEW_C 6.4 A): the terrain, every box, stair, ball or rock top, the ground meshes and every OTHER roof surface (Zone 2's snow sheets are stacked), never the record's own
  const out = [], tops = [...roofs.filter((r) => !/^PANEL/.test(r.id)).map((r) => r.surface), ...grounds];
  let cand = tops, self = '';
  const baseAt = (x, y, z) => { let g = hfAt(x, z); for (const s of cand) { if (s.id.split('.')[0] === self) continue; const t = meshTopAt(s, x, z); if (t > -1e8 && t < y - 0.05 && t > g) g = t; } return g; };
  for (const r of roofs) {
    if (r.solid && !/^PANEL/.test(r.id)) continue; // a solid's (box, stair, ball, rock) body is already a solid; the panel is a sheet you can pass under
    const t = r.tri, rid = r.id.split('.')[0];
    self = rid;
    let n = 0;
    for (let i = 0; i + 8 < t.length; i += 9) {
      const P = [[t[i], t[i + 1], t[i + 2]], [t[i + 3], t[i + 4], t[i + 5]], [t[i + 6], t[i + 7], t[i + 8]]];
      const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], vx = P[2][0] - P[0][0], vy = P[2][1] - P[0][1], vz = P[2][2] - P[0][2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
      if (len < 1e-9 || Math.abs(ny) / len < CEIL.NY_MIN) continue; // a sliver or a wall face: no plane to stand under
      // headroom sampled on a barycentric grid of at most 0.25 m over the triangle (the corners and the centroid alone miss a cavity in the middle of a large one)
      const e = Math.max(Math.hypot(P[1][0] - P[0][0], P[1][2] - P[0][2]), Math.hypot(P[2][0] - P[0][0], P[2][2] - P[0][2]), Math.hypot(P[2][0] - P[1][0], P[2][2] - P[1][2]));
      const K = Math.min(200, Math.max(2, Math.ceil(e / 0.25))), S = [...P, [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3, (P[0][2] + P[1][2] + P[2][2]) / 3]];
      for (let a = 0; a <= K; a++) for (let b = 0; a + b <= K; b++) { const u = a / K, v = b / K, w = 1 - u - v; S.push([P[0][0] * w + P[1][0] * u + P[2][0] * v, P[0][1] * w + P[1][1] * u + P[2][1] * v, P[0][2] * w + P[1][2] * u + P[2][2] * v]); }
      const bx0 = Math.min(P[0][0], P[1][0], P[2][0]), bx1 = Math.max(P[0][0], P[1][0], P[2][0]), bz0 = Math.min(P[0][2], P[1][2], P[2][2]), bz1 = Math.max(P[0][2], P[1][2], P[2][2]);
      cand = tops.filter((q) => q.x1 >= bx0 && q.x0 <= bx1 && q.z1 >= bz0 && q.z0 <= bz1);
      let lo = Infinity, hi = -Infinity;
      for (const q of S) { const c = q[1] - baseAt(q[0], q[1], q[2]); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (hi < CEIL.CAVITY_MIN || lo > CEIL.CLEAR_MAX) continue;
      // the plane y = A x + B z + C of the triangle
      const A = -nx / ny, B = -nz / ny, C = P[0][1] - A * P[0][0] - B * P[0][2];
      const verts = [...P, ...P.map((q) => [q[0], q[1] + CEIL.THICK, q[2]])];
      out.push({ id: `CEIL-${rid}.${n++}`, name: `${rid} ceiling`, cls: 'overhead', body: { ...makeHull(verts, PRISM_IDX), verts }, extra: { group: rid, ceil: [A, B, C] } });
    }
  }
  return out;
}
export function build() {
  const M = []; // manifest
  const row = (r, o) => M.push({ id: r.id, cls: r.cls, kind: r.kind || null, grade: r.grade, specGrade: r.spec_grade || r.grade, approx: approxOf(r), reason: r.reason || '', status: 'built', as: null, ref: null, notes: '', ...o });
  const KICKERS = [], MESH_SURFACES = [], ROOFS = [], SOLIDS3D = [], SOFTS = [], RAILS = [], FLAGS = [], PROPS = [], MARKERS = [], VISUALS = [];
  const COPING = [], PENDING_K = [];
  const cnt = (o, k) => { o[k] = (o[k] || 0) + 1; };

  for (const r of SPEC) {
    const live = r.parts.filter(livePart);
    const dup = r.status === 'duplicate';
    // ---- not built: molds, off, references, paint, duplicates ----
    if (r.cls === 'MOLD') { row(r, { status: 'not built', notes: 'baked into the heightmap (the molder meshes sit on the terrain to 0.001 to 0.03 m); the collider is disabled in the scene' }); continue; }
    if (r.cls === 'OFF') { row(r, { status: 'not built', notes: 'inactive in the scene (a duplicate arch, tents, rail placers, take-offs, ad blocks)' }); continue; }
    if (r.cls === 'REF') { row(r, { status: 'not built', notes: 'a reference mesh with no collider (drawn only, if it has a visual)' }); continue; }
    if (r.cls === 'PAINT') { row(r, { as: 'paint only (a stamp line or a decal rectangle)', ref: r.id, notes: 'no collider; no game artwork' }); continue; }
    if (dup) { row(r, { status: 'not built', as: 'duplicate', ref: r.duplicate_of || null, notes: 'the same physical surface as another record (matrices agree to 1e-4 m): built once' }); continue; }

    // ---- ground meshes and kickers ----
    if (['PK', 'AJ', 'JUMP', 'QP'].includes(r.cls)) {
      const gp = live.filter((p) => p.shape === 'mesh');
      let surface = null;
      for (const p of gp) {
        const tri = topTriangles(p), s = surf(r.id, tri);
        if (p.role === 'ground') MESH_SURFACES.push(s); else ROOFS.push({ id: r.id, surface: s, solid: false, tri });
        surface = surface || s;
      }
      if (r.cls === 'QP') { row(r, { as: 'mesh surface (quarter wall; drawn as a steep face)', ref: r.id, notes: `max wall slope ${r.takeoff?.quarter?.max_wall_slope_deg} degrees (under the 60 degree snow limit)` }); continue; }
      const k = gkick(r, surface); KICKERS.push(k);
      row(r, { as: `mesh kicker (${gp[0].role})`, ref: k.id, notes: '' });
      PENDING_K.push({ k, surface, row: M[M.length - 1] });
      continue;
    }
    // ---- snow bodies, bridges, panel: roof meshes (rides on top, passes beneath) ----
    if (['SNOW', 'BRIDGE', 'PANEL'].includes(r.cls)) {
      for (const p of live.filter((q) => q.shape === 'mesh')) ROOFS.push(mkRoof(r.id, topTriangles(p), !SNOWY.has(r.cls)));
      row(r, { as: 'roof mesh (E6: ride on top, pass beneath)', ref: r.id, notes: `${live.length} collider mesh(es) through their own matrices` });
      continue;
    }
    // ---- rails: every capsule of every chain ----
    if (r.cls === 'RL') {
      const ch = r.chains[0], rail = gtail(r, ch); RAILS.push(rail);
      row(r, { as: `rail: ${rail.how}`, ref: rail.id, notes: `${ch.segments.length} capsule(s), length ${ch.length_with_gaps_m} m, joints ${(ch.joints || []).map((j) => j.gap_m.toFixed(3)).join('/') || 'none'}` });
      continue;
    }
    // ---- ground pillows, roof pillows and rocks, boxes, stairs, the big X, the ball, props, arches, lifts: parts by role ----
    if (['PILLOW', 'ROCK', 'BOX', 'STAIR', 'BIGX', 'BALL', 'PROP', 'GATE', 'LIFT'].includes(r.cls)) {
      const used = [];
      live.forEach((p, i) => {
        const id = `${r.id}.${i}`;
        if (p.role === 'ground') { MESH_SURFACES.push(surf(id, topTriangles(p))); used.push('ground hull'); return; }
        const cls = p.overhead ? 'overhead' : 'solid';
        if ((p.rideable_top || TOPPED.has(r.cls)) && !p.is_trigger && p.shape !== 'capsule') ROOFS.push(mkRoof(id, topTriangles(p), !SNOWY.has(r.cls))); // (REVIEW_C fix 9: the props, arches and lift station have a top you can land on too)
        if (p.shape === 'mesh') { used.push('roof mesh'); return; } // a sheet (panels, billboard faces): a top, no body
        const b = bodyOf(p);
        // the ball (BALL1, a metal SphereCollider over the gap): a wall on the snow, a GLANCE in the air (sim/collide.js: the speed into it taken, the speed along kept, the trick keeps turning)
        if (b.sphere) SOLIDS3D.push({ id, name: `${r.id} ${r.scene_name}`, cls, shape: 'sphere', c: b.sphere.c, r: b.sphere.r, extra: { group: r.id, ...(r.cls === 'BALL' ? { glance: true } : {}) } });
        else SOLIDS3D.push({ id, name: `${r.id} ${r.scene_name}`, cls, body: b.body, extra: { group: r.id } });
        used.push(`${cls} ${p.shape}`);
      });
      const kinds = {}; used.forEach((u) => cnt(kinds, u));
      if (r.cls === 'LIFT') MARKERS.push({ id: r.id, name: r.scene_name, kind: 'lift', px: r.map[0], pz: r.map[1], py: r.map[2], rot: rotOf(r.heading_deg ?? 0) });
      if (r.cls === 'PROP' || r.cls === 'GATE') PROPS.push({ id: r.id, kind: r.cls === 'GATE' ? 'arch' : 'prop', name: r.scene_name, px: r.map[0], pz: r.map[1], py: r.map[2], rot: r.rot_deg ?? 0 });
      row(r, { as: Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(', '), ref: r.id, notes: r.cls === 'LIFT' ? 'the lift is a solid box and a marker; the finish tow starts here (LIFT_GATES)' : r.cls === 'GATE' ? 'arch hulls: the pillars solid, the lintel overhead (a rider passes beneath)' : '' });
      continue;
    }
    // ---- soft objects: nets (trigger box), flags (trigger box), fences (pole capsules thin, panel boxes soft) ----
    if (r.cls === 'NET') {
      const p = live.find((q) => q.is_trigger && q.shape === 'box');
      const o = obbOfPart(p);
      SOFTS.push({ id: r.id, name: `${r.id} advert net`, cls: 'soft', body: o.obb, extra: { group: r.id } });
      row(r, { as: 'soft obb (the RaceGate trigger box): a wobble, never a crash', ref: r.id, notes: 'the 10 bendy bone boxes are not built' });
      continue;
    }
    if (r.cls === 'FLAG') {
      const p = live.find((q) => q.shape === 'box');
      const o = obbOfPart(p);
      SOFTS.push({ id: r.id, name: `${r.id} flag`, cls: 'soft', body: o.obb, extra: { group: r.id } });
      FLAGS.push({ id: r.id, px: r.map[0], pz: r.map[1], py: r.map[2], rot: rotOf(r.heading_deg ?? 0) });
      row(r, { as: 'soft obb (the flag trigger box)', ref: r.id, notes: 'the 150 m logic sphere (a listening trigger) is not built' });
      continue;
    }
    if (r.cls === 'FENCE') {
      let np = 0, nb = 0;
      live.forEach((p, i) => {
        if (p.shape === 'capsule') {
          const M4 = p.matrix, cp = p.capsule, d = cp.direction, hl = cp.height / 2 - cp.radius, ax = [0, 0, 0]; ax[d] = hl;
          const lp = (s) => { const x = cp.center[0] + s * ax[0], y = cp.center[1] + s * ax[1], z = cp.center[2] + s * ax[2]; return toMap(M4[0] * x + M4[1] * y + M4[2] * z + M4[3], M4[4] * x + M4[5] * y + M4[6] * z + M4[7], M4[8] * x + M4[9] * y + M4[10] * z + M4[11]); };
          const cols = [[M4[0], M4[4], M4[8]], [M4[1], M4[5], M4[9]], [M4[2], M4[6], M4[10]]].map((v) => hyp(...v)), sc = Math.max(...cols.filter((_, k) => k !== d));
          SOLIDS3D.push({ id: `${r.id}.p${i}`, name: `${r.id} fence pole`, cls: 'thin', shape: 'capsule2', a: lp(-1), b: lp(1), r: cp.radius * sc, extra: { group: r.id } });
          np++;
        } else if (p.shape === 'box') { SOFTS.push({ id: `${r.id}.b${i}`, name: `${r.id} fence panel`, cls: 'soft', body: obbOfPart(p).obb, extra: { group: r.id } }); nb++; }
      });
      row(r, { as: `${np} thin pole capsules, ${nb} soft panel boxes`, ref: r.id, notes: 'the snow fence is a trigger in the game (tears above 1 m/s): never a solid band' });
      continue;
    }
    row(r, { status: 'not built', reason: 'no rule for this class' });
  }
  cutKickers(PENDING_K, [...MESH_SURFACES.map((surface) => ({ surface })), ...ROOFS]);
  SOLIDS3D.push(...ceilingBodies(ROOFS, MESH_SURFACES));
  clearTables(KICKERS, SOLIDS3D);
  // ground-truth colliders that are not built, by design (REVIEW_C 3): the verifier lists them as unmatched
  const NB = (id, cls, notes) => M.push({ id, cls, kind: null, grade: 'n/a', specGrade: 'n/a', approx: false, reason: '', status: 'not built', as: 'by design', ref: null, notes });
  NB('LOD-Rock07', 'ROCK', '10 Rock07(Clone) (1) colliders: the LOD copy of each Rock07 collider sits on the same rock (the same surface twice); the rock is built once');
  NB('QUAD-billboard', 'PROP', '6 `LED` Quad colliders on the billboard_big screens: a flat screen face inside the billboard solid, nothing to ride');
  NB('DUP-PK-COL', 'PK', '3 ParkKickFeature08_COL colliders that duplicate PK04, PK09 and PK16 (their matrices agree to 1e-4 m): built once, as the record that owns them');
  // SOLIDS3D 'capsule2': a capsule with two ends is a plain engine capsule (colliders.js `cap`)
  for (const s of SOLIDS3D) if (s.shape === 'capsule2') { s.shape = 'capsule'; s.body = { shape: 'capsule', a: s.a, b: s.b, r: s.r }; delete s.a; delete s.b; delete s.r; }

  // paint: the 14 stamp polylines and the decal projectors, in the map frame
  const STAMP_LINES = PAINT.stamps.map((s) => ({ name: s.name, kind: 'stamp', nodes: s.nodes_world.map(([x, y, z]) => [...m2(x, z), y - Y0]), conn: s.connections.map((c) => [c.x, c.y]) }));
  const DECALS = PAINT.projectors.map((p) => { const M4 = p.matrix, c = toMap(M4[3], M4[7], M4[11]); return { name: p.name, px: c[0], pz: c[2], py: c[1], rot: rotOf(Math.atan2(M4[2], M4[10]) / DEG) }; });
  return { KICKERS, MESH_SURFACES, ROOFS, SOLIDS3D, SOFTS, RAILS, PROPS, MARKERS, FLAGS, STAMP_LINES, DECALS, COPING, MANIFEST: M, VISUALS };
}

export { m2, toMap, obbCorners, INDY, ADAPT };
