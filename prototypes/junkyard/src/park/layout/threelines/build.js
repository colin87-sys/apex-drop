// THREE LINES: the builder. Turns the records (data/features.real.js, tools/threelines/spec.py) into the engine's data shapes, as frozenwood/build.js does:
// every part is built from its own mesh or capsule through its own matrix (the pack's world matrix moved by the line's block), at scale 1:1 and in its
// real place; nothing is fitted, resized, moved or hidden.
//   ground  a ride mesh (take-offs, pads, spines, the volcano): MESH_SURFACES; a take-off also gets the rider's kicker record
//   roof    a top ridden and passed beside (stairs, decks, platforms): ROOFS (solid)
//   rail    one capsule of a rail chain: RAILS (control points a0, b0, a1, b1 ...; contact = axis + radius)
//   visual  drawn only (rail bodies with no collider in the pack, molders the game does not collide with): VISUALS
// Only records of a plan step up to BUILT_STEP are built (PLAN 8: one PR per row). Pure: no three.js, no DOM.
import { RECORDS, FRAME, LINES as GUIDES } from './data/features.real.js';
import { MESHES } from './data/meshes.js';
import { SCENERY } from './data/scenery.js';
import { DRESS_SOLIDS } from './data/dressSolids.js';
import { DECOR_MODELS, DECOR_ITEMS } from './data/peakDecor.js';
import { MAP_ID } from '../../map.js';
import { GROUND_SHIFT, GROUND_HIDE } from './data/groundShift.js';
import { makeMeshes } from '../real/meshes.js';
import { makeMeshSurface, meshAddAt } from '../../meshSurface.js';
import { makeHull, planPolygon } from '../../../sim/convex.js';
import { worldToMap, hfAt } from '../../heightfield.js';
import { exitOf, makeRotOf } from '../real/lib.js';
import { ourSpeed, TL } from './adapt.js';
import { IN_TILE_WORKER } from '../../map.js';

/** The last plan step built (PLAN 8). 1: the bare map (no features). */
export const BUILT_STEP = 17;
const { instanceTriangles } = makeMeshes({ MESHES, PATCHES: {} });
const DEG = Math.PI / 180;
const Y0 = FRAME.y0;
export const rotOf = makeRotOf(FRAME.bearing_deg);
const tmp = [0, 0];
/** A spec-world point as a map point [px, py, pz]. */
export const toMap = (x, y, z) => { worldToMap(x, z, tmp); return [tmp[0], y - Y0, tmp[1]]; };
const hyp = Math.hypot;
export const tri64 = (p) => instanceTriangles(p.mesh, p.matrix, new Float64Array(MESHES[p.mesh].nt * 9));
// Maple Acres' stair rail 136 is the line, not an option: the video rides the top-deck rail 138, then down 136 into 134, 1.5 s apart (VIDEO_CHECK.md, V1
// and V2; 136 ends 0.2 m above 134's start, one rail with a kink). As an option it was never hopped onto (PARAMS.hopOnLineOnly): 1 bot run in 48 rode it
for (const r of RECORDS) if (r.id === 'MAPLE-cat136') { r.role = 'line'; r.order = 1.5; }
// Peak Park's terrain molders (the Gnarnia park molding's 57 blanket meshes and the Landing 02/03/04 pieces): in Shredders they shape the heightmap in the
// editor and are neither drawn nor collided with (tools/threelines/render_original.py skips them for the same reason). Built as ride meshes they stood up
// to 13 m proud of the real ground or lay up to 90 m under it: slabs with walls the mission ghost rides straight through (222 of 250 ghost samples over
// a molder sit on the terrain, 0 to 0.3 m off, not on the molder), and the walls trapped riders and buried kickers in BOTTOM. They are not built.
// The feature audit (tools/threelines/featureaudit.mjs) found one more: Rail Platform 02 - Down rails (go5847), a MeshTerrainMolder whose renderer is off
// in Shredders (placements_all.json), drawn here as a grey slab 7.8 m deep with its top poking out of the snow beside the TP4 garden, with no collider.
export const isMolder = (r) => r.line === 'peak' && /^(Gnarnia park molding|Landing 0\d - |Rail Platform 0\d - )/.test(r.name);
// ---- the feature audit (tools/threelines/featureaudit.mjs, 9 Dec 2026: "some just have random pipes or rails in the air") ----
// Ground: every record stands at its real Shredders height, but near the hub and the other lines our composite ground is not Shredders' terrain (it keeps
// their cells and blends Peak's ground into them): ParkKickFeature08 (106) stood as a 9 m wall, (105) 3 m, the Helipad hung 4 m over the snow. Each is
// moved vertically by the difference under its footprint (data/groundShift.js, tools/threelines/ground_shift.mjs from Shredders' own terrain tiles).
// Settle: Rails 02 - Pipe 11 - Rainbow - Small (3) go8395 stands 1.3 m over the snow at its ends and 3.5 m at its crown, on the exact terrain, and no
// kicker's plain flight comes within 6 m of it (its twin (4) go8401 beside it is fed by ParkKickFeature08 (154) go1049; the same prefab (2) go8400
// stands 0.42 m at its ends). Whatever raised it in Shredders (a stamp: those meshes are not in the data) is not here, so it is set down 0.85 m, its
// ends 0.45 m over the snow, where a hop takes it.
export const SETTLE = { 'PEAK-go8395': -0.85 };
for (const r of RECORDS) {
  const dy = (GROUND_SHIFT[r.id] || 0) + (SETTLE[r.id] || 0);
  if (!dy || r.groundShift || r.settled) continue;
  if (GROUND_SHIFT[r.id]) r.groundShift = GROUND_SHIFT[r.id];
  if (SETTLE[r.id]) r.settled = SETTLE[r.id];
  for (const p of r.parts) {
    if (p.matrix) p.matrix = p.matrix.map((v, i) => (i === 7 ? v + dy : v));
    if (p.capsule) p.capsule = { ...p.capsule, a: [p.capsule.a[0], p.capsule.a[1] + dy, p.capsule.a[2]], b: [p.capsule.b[0], p.capsule.b[1] + dy, p.capsule.b[2]] };
  }
  r.wm = r.wm.map((v, i) => (i === 7 ? v + dy : v));
  if (r.takeoff) for (const k of ['launch_xyz', 'lip_xyz']) if (r.takeoff[k]) r.takeoff[k] = [r.takeoff[k][0], r.takeoff[k][1] + dy, r.takeoff[k][2]];
}
// Collider: BCM_Left_Kicker01 (go796, a lean-left kicker) is drawn in Shredders and collides with its own mesh (LeanLeftKicker, collider_mesh in
// placements_all.json), but the spec carried it as a drawn-only part: a kicker you rode straight through. Its mesh is its ride surface.
for (const r of RECORDS) if (r.id === 'PEAK-go796') for (const p of r.parts) if (p.role === 'visual') p.role = 'ground';
// Support: a rail whose own drawn body has no legs (Pipe 03 Flat Long go8158: the baked mesh the spec picked, go3176, is its 0.33 m pipe alone, where
// the prefab carries 3.8 m legs) hung 1.9 to 2.2 m over the snow with nothing under it. Its body is not drawn; the rail gets the generated tube and
// posts down to the ground, as every Peak rail with no baked mesh has.
export const LEGLESS = new Set(['PEAK-go8158']);
for (const r of RECORDS) if (LEGLESS.has(r.id)) r.parts = r.parts.filter((p) => p.role !== 'visual');
// ParkKickFeature08 (154) go1037: its lip 0.17 m under the snow and 1 m of ramp showing (the whole-park ground, MID's east end on the 7.8 m world map); no
// approach takes off from it (0 of 27 bot tries). Not built.
const BURIED = new Set(['PEAK-go1037']);
// (and the scenery of Peak's block that hangs over the hub's or another line's ground: data/groundShift.js GROUND_HIDE)
const HIDE = new Set(GROUND_HIDE || []);
export const builtRecords = (step = BUILT_STEP) => RECORDS.filter((r) => r.step <= step && !isMolder(r) && !BURIED.has(r.id) && !HIDE.has(r.id));
// take-offs the pack did not measure whose borrowed riding axis makes no kicker: the two Rounded QPs (78.8 m wide, 1 m of run, the lip under the snow; one
// "faces" 25 m up the hill) and QP Takeoff 06 Large Right (a 0 degree lip). Their meshes are built and ridden as ground (a quarter pipe is a wall you ride
// up); they get no kicker record, so no run-in governor, kicker claim or paint is laid over a 79 m strip of the hill
export const NOT_KICKERS = new Set(['PEAK-go1520', 'PEAK-go1521', 'PEAK-go9149']);

/** Along the heading from c: how far the surface stands above the snow (s > 0 ahead, s < 0 behind), to its first gap. */
function extent(surface, c, rotDeg, sign) {
  const r = rotDeg * DEG, dx = Math.sin(r) * sign, dz = Math.cos(r) * sign, STEP = 0.05, MAX = 80;
  const add = (s) => meshAddAt(surface, c[0] + dx * s, c[1] + dz * s, hfAt(c[0] + dx * s, c[1] + dz * s));
  for (let s = STEP; s <= MAX; s += STEP) {
    if (add(s) === 0) {
      let lo = s - STEP, hi = s;
      for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (add(m) === 0) hi = m; else lo = m; }
      return +hi.toFixed(3);
    }
  }
  return MAX;
}

/** The rider's kicker record of a take-off: launch point, heading, angle and width from the pack (PLAN 7.6: Peak Park launches from `launch_xyz` at
 *  `launch_angle_deg`), its run and fall-away from its own mesh. Design speed: the pack's simulated take-off speed, mapped through gravity. */
function kicker(rec, surface) {
  const t = rec.takeoff, lp = toMap(...t.launch_xyz), c = [lp[0], lp[2]], rot = rotOf(t.heading_deg);
  const vReal = t.v_real || TL.DEFAULT_REAL_V;
  // a lip derived from the collider (BOTTOM, outside the pack's box) whose run is under 2 m was read across the take-off, not along it (the feature
  // audit: Jump Takeoff 05 Large go7619 got a 58 degree lip 32.6 m wide with 1 m of run; its ramp climbs 5.8 m over 14 m at right angles to that).
  // Its axis is found again from its own mesh (axisFromMesh)
  if (/derived/.test(t.source || '') && extent(surface, c, rot, -1) < 2) { const a = axisFromMesh(surface); if (a) return { ...kickerAt(rec, surface, a.c, a.rot, a.lip, a.H, a.W, a.lipY, vReal), rederived: true }; }
  return {
    id: rec.id, name: `${rec.id} ${rec.name}`, c, L: Math.max(1, extent(surface, c, rot, -1)), W: t.width_m, H: +(lp[1] - hfAt(c[0], c[1])).toFixed(3), lip: t.angle_deg,
    rot, v: +ourSpeed(vReal).toFixed(2), vReal, after: extent(surface, c, rot, 1), alt: rec.role !== 'line', zone: rec.line.toUpperCase(), noProps: true, turned: true, mesh: true,
    exact: true, approx: false, grade: 'EXACT', src: rec.src, lipY: lp[1], line: rec.line, role: rec.role, order: rec.order,
  };
}

function kickerAt(rec, surface, c, rot, lip, H, W, lipY, vReal) {
  return {
    id: rec.id, name: `${rec.id} ${rec.name}`, c, L: Math.max(1, extent(surface, c, rot, -1)), W, H: +H.toFixed(3), lip: +lip.toFixed(3),
    rot, v: +ourSpeed(vReal).toFixed(2), vReal, after: extent(surface, c, rot, 1), alt: rec.role !== 'line', zone: rec.line.toUpperCase(), noProps: true, turned: true, mesh: true,
    exact: false, approx: true, grade: 'DERIVED', src: rec.src, lipY, line: rec.line, role: rec.role, order: rec.order,
  };
}

/** A take-off's axis from its ride mesh alone: the riding direction is the mean uphill gradient of the surface over the snow (where it stands 0.3 m or
 *  more), the lip is the front edge of its top (the cells over 80 % of its height furthest along that direction), centred across; its angle, the slope
 *  of the ramp's last 2.5 m. */
function axisFromMesh(surface) {
  const add = (x, z) => meshAddAt(surface, x, z, hfAt(x, z)), G = 0.5, cells = [];
  let gx = 0, gz = 0, top = 0;
  for (let x = surface.x0; x <= surface.x1; x += G) for (let z = surface.z0; z <= surface.z1; z += G) {
    const h = add(x, z); if (h < 0.3) continue;
    const ex = add(x + G, z), wx = add(x - G, z), nz = add(x, z + G), sz = add(x, z - G);
    if (ex > 0 && wx > 0 && nz > 0 && sz > 0) { gx += ex - wx; gz += nz - sz; }
    cells.push([x, z, h]); if (h > top) top = h;
  }
  if (top < 0.5 || !cells.length) return null;
  const l = Math.hypot(gx, gz); if (!l) return null;
  const dx = gx / l, dz = gz / l, rot = (Math.atan2(dx, dz) / DEG + 360) % 360;
  const hi = cells.filter((q) => q[2] > 0.8 * top), proj = (q) => q[0] * dx + q[1] * dz, sMax = Math.max(...hi.map(proj));
  const edge = hi.filter((q) => proj(q) > sMax - 1.0), c = [edge.reduce((m, q) => m + q[0], 0) / edge.length, edge.reduce((m, q) => m + q[1], 0) / edge.length];
  const H = add(c[0], c[1]), lip = Math.atan2(add(c[0] - dx * 0.5, c[1] - dz * 0.5) - add(c[0] - dx * 3, c[1] - dz * 3), 2.5) / DEG; // the ramp's last 2.5 m
  const across = (sgn) => { let w = 0; while (w < 40 && add(c[0] - dz * sgn * (w + 0.25) - dx * 0.5, c[1] + dx * sgn * (w + 0.25) - dz * 0.5) > 0.05) w += 0.25; return w; };
  return { c, rot: +rot.toFixed(2), lip, H, W: +(across(1) + across(-1)).toFixed(2), lipY: hfAt(c[0], c[1]) + H };
}

/** A line rail's capsules in the order it is ridden: the engine hops onto a rail at its first point only, and a pack's capsule chain may run the other way
 *  (Maple Acres' top-deck rail 138 is stored west to east and ridden east to west). A line rail's ridden end is the one its guide reaches first. */
function ridden(rec, segs) {
  const g = GUIDES?.[rec.line]?.pts;
  const rev = () => segs.slice().reverse().map((p) => ({ ...p, capsule: { ...p.capsule, a: p.capsule.b, b: p.capsule.a } }));
  // a neighbour that falls is entered at its high end (Maple Acres' rooftop rail 108 is stored from its low end: ridden up it, a rider stops)
  if (rec.role !== 'line') return segs[0].capsule.a[1] < segs[segs.length - 1].capsule.b[1] - 0.5 ? rev() : segs;
  if (!g || !g.length) return segs;
  const at = (p) => { const m = toMap(...p); let bi = 0, bd = Infinity; g.forEach((q, i) => { const d = hyp(q[0] - m[0], q[1] - m[2]); if (d < bd) { bd = d; bi = i; } }); return bi; };
  return at(segs[segs.length - 1].capsule.b) >= at(segs[0].capsule.a) ? segs : rev();
}

/** A rail chain (one chain index of a record): control points a0, b0, a1, b1 ... in [px, pz, py], gaps bridged straight. */
function rail(rec, segs, ci) {
  const pts = [], gaps = [], rs = [];
  for (const sg of segs) {
    const A = toMap(...sg.capsule.a), B = toMap(...sg.capsule.b), r = sg.capsule.r;
    const a = [A[0], A[2], A[1]], b = [B[0], B[2], B[1]];
    if (!pts.length) { pts.push(a); rs.push(r); } else {
      const l = pts[pts.length - 1];
      if (hyp(a[0] - l[0], a[1] - l[1], a[2] - l[2]) > 1e-4) { gaps.push([pts.length - 1, pts.length]); pts.push(a); rs.push(r); }
    }
    pts.push(b); rs.push(r);
  }
  const len = pts.slice(1).reduce((s, p, i) => s + hyp(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
  const id = ci ? `${rec.id}.${ci}` : rec.id;
  return {
    id, name: `${rec.id} ${rec.name}`, shape: 'round', colour: 'orange', d: 2 * rs[0], r: rs[0], rs, path: 'linear', ref: 'abs', street: true, zone: rec.line.toUpperCase(),
    alt: rec.role !== 'line', kind: 'rail', approx: false, grade: 'EXACT', src: rec.src, noProps: false, pts, exit: exitOf(pts), len: +len.toFixed(3), flatTop: 0, gaps, segments: segs.length,
    line: rec.line, role: rec.role, order: rec.order,
    // the record's own body (the pack's baked rail mesh, the fallen tree) is drawn as a visual: no generated tube or posts over it
    meshDrawn: rec.parts.some((p) => p.role === 'visual'),
  };
}

export function build(step = BUILT_STEP) {
  const KICKERS = [], MESH_SURFACES = [], ROOFS = [], RAILS = [], VISUALS = [], MANIFEST = [];
  for (const r of builtRecords(step)) {
    let surface = null;
    const used = {};
    r.parts.forEach((p, i) => {
      if (p.role === 'ground') { const s = makeMeshSurface({ id: i ? `${r.id}.${i}` : r.id, tri: tri64(p), strict: true }); MESH_SURFACES.push(s); surface = surface || s; }
      else if (p.role === 'roof') { const tri = tri64(p); ROOFS.push({ id: i ? `${r.id}.${i}` : r.id, surface: makeMeshSurface({ id: `${r.id}.${i}`, tri, strict: true }), solid: true, tri }); }
      // (drawn only: kept in float32, as drawn; not built in the snow worker, which never draws)
      else if (p.role === 'visual') { if (!IN_TILE_WORKER) VISUALS.push({ id: `${r.id}.${i}`, rec: r.id, tri: Float32Array.from(tri64(p)) }); }
      used[p.role] = (used[p.role] || 0) + 1;
    });
    const chains = new Map();
    for (const p of r.parts) if (p.role === 'rail') { if (!chains.has(p.chain)) chains.set(p.chain, []); chains.get(p.chain).push(p); }
    for (const [ci, segs] of chains) RAILS.push(rail(r, ridden(r, segs.sort((a, b) => a.segment_index - b.segment_index)), ci));
    // Maple Acres' 138 into 136 (the video's V1 to V2): a pop at 138's end aims at 136 (gapTo), 6 m on and 90 degrees round, and 136 takes the rider
    // aimed at it up to 85 degrees off its direction (Shredders snaps a rail take-off up to 2 rad off: ctor_defaults, RailTakeoffPrediction MaxAngleDiff)
    if (r.id === 'MAPLE-cat138') for (const q of RAILS) if (q.id.startsWith('MAPLE-cat138')) q.gapTo = 'MAPLE-cat136';
    if (r.id === 'MAPLE-cat136') for (const q of RAILS) if (q.id.startsWith('MAPLE-cat136')) q.targetAngle = 85 * Math.PI / 180;
    if (r.takeoff && surface && !NOT_KICKERS.has(r.id)) KICKERS.push(kicker(r, surface));
    MANIFEST.push({ id: r.id, line: r.line, src: r.src, name: r.name, kind: r.kind, role: r.role, step: r.step, status: 'built', as: Object.entries(used).map(([k, n]) => `${n} ${k}`).join(', ') });
  }
  for (const q of RAILS) trimInKicker(q, KICKERS);
  // the same pipe twice (Petrov's R8 Pipe 2886 is WallRAIL 2881's own pipe, to the millimetre): one rail; the later is its double, drawn but not a rail
  const same = (a, b) => a.pts.length === b.pts.length && a.pts.every((p, i) => hyp(p[0] - b.pts[i][0], p[1] - b.pts[i][1], p[2] - b.pts[i][2]) < 0.05);
  for (let i = RAILS.length - 1; i > 0; i--) if (RAILS[i].role !== 'line' && RAILS.slice(0, i).some((o) => same(o, RAILS[i]))) { const m = MANIFEST.find((x) => RAILS[i].id === x.id || RAILS[i].id.startsWith(x.id + '.')); if (m) m.as += ' (its pipe the same as another rail)'; RAILS.splice(i, 1); }
  return { KICKERS, MESH_SURFACES, ROOFS, RAILS, VISUALS, MANIFEST, SOLIDS3D: [], SOFTS: [], PROPS: [], MARKERS: [], FLAGS: [], STAMP_LINES: [], DECALS: [], COPING: [] };
}

/** A pipe that starts inside a kicker, on its axis, and rises on past the lip (Peak Park's Pipe 22, go4859, out of Jump Takeoff 02 Small (1), go9937):
 *  in the game the kicker throws the rider onto it. The part inside the kicker is under its ramp and is never ridden, and with it as the rail's entry
 *  the kicker's aim (PARAMS.kickRail) finds no entry ahead of the lip, so the pipe caught only at a lucky speed (the owner's playtest: "too high up, I
 *  couldn't get on"). The rail is cut to start 1 m past the lip. Its mesh is drawn whole. */
export function trimInKicker(q, KICKERS) {
  const P = q.pts;
  if (P.length < 2) return;
  for (const k of KICKERS) {
    const r = k.rot * DEG, ux = Math.sin(r), uz = Math.cos(r);
    const al = (p) => (p[0] - k.c[0]) * ux + (p[1] - k.c[1]) * uz, sd = (p) => Math.abs(-(p[0] - k.c[0]) * uz + (p[1] - k.c[1]) * ux);
    for (const rev of [false, true]) {
      const Q = rev ? P.slice().reverse() : P;
      const a = Q[0], z = Q[Q.length - 1];
      if (!(al(a) < 0 && al(a) > -k.L && sd(a) < (k.W || 3) / 2 && al(z) > 3 && sd(z) < 2.5)) continue;
      // the first point 1 m past the lip, on the polyline
      const out = [];
      for (let i = 1; i < Q.length; i++) {
        const p0 = Q[i - 1], p1 = Q[i], a0 = al(p0), a1 = al(p1);
        if (!out.length && a1 >= 1) { const t = a1 > a0 ? Math.max(0, (1 - a0) / (a1 - a0)) : 0; out.push(p0.map((v, j) => v + (p1[j] - v) * t)); }
        if (out.length) out.push(p1);
      }
      if (out.length < 2) continue;
      const pts = rev ? out.reverse() : out;
      q.ptsFull = P; q.pts = pts; q.trimmedBy = k.id;
      let len = 0; for (let i = 1; i < pts.length; i++) len += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      q.len = +len.toFixed(2);
      return;
    }
  }
}

/** The convex pieces of a collider's triangles (map x, y, z, 9 per triangle): its connected parts (shared vertices), each one body when it is closed
 *  and convex (every vertex on or behind every face, 5 cm), else the prism of its plan outline from its lowest to its highest point. */
export function solidPieces(tri) {
  const key = (i) => `${tri[i].toFixed(3)},${tri[i + 1].toFixed(3)},${tri[i + 2].toFixed(3)}`, ids = new Map(), verts = [], idx = [];
  for (let i = 0; i < tri.length; i += 3) { const k = key(i); if (!ids.has(k)) { ids.set(k, verts.length); verts.push([tri[i], tri[i + 1], tri[i + 2]]); } idx.push(ids.get(k)); }
  const par = verts.map((_, i) => i), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let t = 0; t < idx.length; t += 3) { par[find(idx[t + 1])] = find(idx[t]); par[find(idx[t + 2])] = find(idx[t]); }
  const groups = new Map();
  for (let t = 0; t < idx.length; t += 3) { const g = find(idx[t]); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(idx[t], idx[t + 1], idx[t + 2]); }
  const out = [];
  for (const gi of groups.values()) {
    const used = [...new Set(gi)], loc = new Map(used.map((v, i) => [v, i])), V = used.map((v) => verts[v]), I = gi.map((v) => loc.get(v));
    const h = makeHull(V, I);
    let convex = h.n >= 4;
    for (let f = 0; f < h.n && convex; f++) for (const v of V) if (h.planes[f * 4] * v[0] + h.planes[f * 4 + 1] * v[1] + h.planes[f * 4 + 2] * v[2] - h.planes[f * 4 + 3] > 0.05) { convex = false; break; }
    if (convex) { out.push({ verts: V, idx: I }); continue; }
    // not convex (a statue, a roof corner): its plan outline (convex) from its lowest to its highest point, a prism
    const P = planPolygon(V.map((v) => [v[0], v[2]])), y0 = Math.min(...V.map((v) => v[1])), y1 = Math.max(...V.map((v) => v[1])), n = P.length;
    if (n < 3) continue;
    const PV = [...P.map((q) => [q[0], y0, q[1]]), ...P.map((q) => [q[0], y1, q[1]])], PI = [];
    for (let k = 1; k + 1 < n; k++) PI.push(0, k + 1, k, n, n + k, n + k + 1);
    for (let k = 0; k < n; k++) { const a = k, b = (k + 1) % n; PI.push(a, b, n + b, a, n + b, n + a); }
    out.push({ verts: PV, idx: PI });
  }
  return out;
}

/** A body sunk more than 1 m into our snow that stands less than 1.5 m out of it (a wall or block set flush in the real scene's terrain, where our
 *  smoothed snow lies lower): no side, so the line's flights over it (Petrov 2129 over Wall_01_4x4m (74)) are not smacked; its top is still ridden. */
function buriedStub(V) {
  const xs = V.map((v) => v[0]), zs = V.map((v) => v[2]), ys = V.map((v) => v[1]);
  const S = [[Math.min(...xs), Math.min(...zs)], [Math.max(...xs), Math.min(...zs)], [Math.min(...xs), Math.max(...zs)], [Math.max(...xs), Math.max(...zs)]].map(([x, z]) => hfAt(x, z));
  return Math.min(...ys) < Math.min(...S) - 1 && Math.max(...ys) - Math.max(...S) < 1.5;
}

/** A low body (its top 1.8 m or less over the snow: a hop or a landing) within 2.5 m of a line's guide: the real line rides or flies over it (Petrov's
 *  stair blocks after 3712, met in the air off the rail), so it keeps its rideable top and gets no side: a side there stops the line. */
const GUIDE_PTS = Object.values(GUIDES).map((g) => g.pts);
function lowOnLine(V) {
  const xs = V.map((v) => v[0]), zs = V.map((v) => v[2]), x0 = Math.min(...xs) - 2.5, x1 = Math.max(...xs) + 2.5, z0 = Math.min(...zs) - 2.5, z1 = Math.max(...zs) + 2.5;
  if (Math.max(...V.map((v) => v[1])) - hfAt((x0 + x1) / 2, (z0 + z1) / 2) > 1.8) return false;
  for (const P of GUIDE_PTS) for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i];
    for (let u = 0; u <= 1; u += 0.1) { const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; if (x > x0 && x < x1 && z > z0 && z < z1) return true; }
  }
  return false;
}

/** The rideable scenery (data/scenery.js, the scenes' own colliders beside each line: the owner's playtest found rails, pipes and buildings that could not
 *  be ridden). Rails: neighbour rails (a tap hops on), unless one already built from a pack runs within 0.5 m of it. Solids: box and mesh colliders,
 *  ridden on top and walls at the sides (drawn by the dressing, not again). Posts: tree trunks, lift poles and pillars. */
/** A scene object of one line's block that stands in another line's strip (within 40 m of that line's guide and nearer to it than to its own): the
 *  scenes' colliders are read 100 m either side of each line, and Petrov's (turned 90 degrees) reached over Maple Acres' top street set, where four
 *  box colliders stood on Maple's guide at stair rail 134 (bot test, 8 Dec 2026: 11 of 48 runs hit one). The other block's real map is there instead. */
const GUIDE_BY_LINE = Object.fromEntries(Object.entries(GUIDES).map(([k, g]) => [k, g.pts]));
function foreign(line, x, z) {
  const d = (P) => { let m = Infinity; for (let i = 0; i < P.length; i++) m = Math.min(m, hyp(P[i][0] - x, P[i][1] - z)); return m; };
  const own = GUIDE_BY_LINE[line] ? d(GUIDE_BY_LINE[line]) : Infinity;
  for (const [k, P] of Object.entries(GUIDE_BY_LINE)) if (k !== line) { const o = d(P); if (o < 40 && o < own) return true; }
  return false;
}
/** Within `r` m of any line's guide (its segments). The drawn scenery with no collider in the game data (snow fences, poles) is not made solid there:
 *  Shredders lets a rider through them, and Maple Acres' finish had a snow fence 0.2 m and two poles 1.4 and 1.7 m off the guide (bot test, 8 Dec 2026:
 *  a smack in nearly every run in the last 60 m). */
function onGuide(x, z, r) {
  for (const P of GUIDE_PTS) for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    if (hyp(x - a[0] - dx * u, z - a[1] - dz * u) < r) return true;
  }
  return false;
}
const centre = (tri) => { let x = 0, z = 0, n = 0; for (let i = 0; i < tri.length; i += 3) { x += tri[i]; z += tri[i + 2]; n++; } return [x / n, z / n]; };

/** `on`: the lines this map rides (data/features.real.js ACTIVE; a cut map's): the scenery of another line is not built. The checks against the guides
 *  (foreign, onGuide, lowOnLine) read all three guides on every map, so a kept piece is kept or left out exactly as on Three Lines. */
export function addScenery(B, on = ['peak', 'maple', 'petrov']) {
  const mine = (line) => on.includes(String(line).toLowerCase());
  const segD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); return hyp(p[0] - a[0] - dx * u, p[1] - a[1] - dz * u, p[2] - (a[2] + (b[2] - a[2]) * u)); };
  const nearBuilt = (q) => B.RAILS.some((r) => { const R = r.ptsFull || r.pts; return q.pts.every((p) => { for (let i = 1; i < R.length; i++) if (segD(p, R[i - 1], R[i]) < 0.5) return true; return false; }); }); // (a trimmed rail: its whole pipe)
  const rails = [], posts = [];
  for (const q of SCENERY.rails) {
    if (!mine(q.line)) continue;
    if (nearBuilt(q)) continue;
    { const m = q.pts[Math.floor(q.pts.length / 2)]; if (foreign(q.line, m[0], m[1])) continue; }
    // the same pipe twice in the scene (Petrov's R8 Pipe 2886 is WallRAIL 2881's own collider again): one rail
    if (rails.some((o) => q.pts.every((p) => { for (let i = 1; i < o.pts.length; i++) if (segD(p, o.pts[i - 1], o.pts[i]) < 0.5) return true; return false; }))) continue;
    // under our snow, or over 6 m above it (the chairlift's cable colliders, named Rail in the scene): no rider ever meets it
    { const h = q.pts.reduce((m, p) => m + p[2] - hfAt(p[0], p[1]), 0) / q.pts.length; if (h < -0.5 || h > 6) continue; }
    // under our snow (the scene's terrain lies lower there than our smoothed snow): no rider ever meets it
    if (q.pts.reduce((m, p) => m + p[2] - hfAt(p[0], p[1]), 0) / q.pts.length < -0.5) continue;
    // a rail at a kicker's lip (within 8 m of the launch point and 1.5 m of its height: the coping or a kick-to-rail of a feature the packs built
    // without it) would take the kicker's flight: left out
    if (B.KICKERS.some((k) => q.pts.some((p) => hyp(p[0] - k.c[0], p[1] - k.c[1]) < 8 && Math.abs(p[2] - k.lipY) < 1.5))) continue;
    const pts = q.pts;
    rails.push({
      id: q.id, name: `${q.id} ${q.name}`, shape: 'round', colour: 'orange', d: 2 * q.r, r: q.r, rs: pts.map(() => q.r), path: 'linear', ref: 'abs', street: true, zone: q.line.toUpperCase(),
      alt: true, kind: 'rail', approx: false, grade: 'EXACT', src: q.id, noProps: false, pts, exit: exitOf(pts), len: q.len, flatTop: 0, gaps: [], segments: pts.length - 1,
      line: q.line, role: 'scenery', order: 0, meshDrawn: q.drawn, scenery: true,
    });
  }
  if (!(typeof process !== "undefined" && process.env?.TL_NO_SC_RAILS)) B.RAILS.push(...rails);
  const env = (k) => typeof process !== 'undefined' && process.env?.[k];
  // (the snow worker needs the rails, which shape the snow's detail near features; the solid scenery and posts it never reads)
  if (!env('TL_NO_SC_SOLIDS') && !IN_TILE_WORKER) SCENERY.solids.forEach((q, i) => {
    if (!mine(String(q.id).split('-')[0])) return;
    const tri = Float64Array.from(q.tri);
    { const [cx, cz] = centre(tri); if (foreign(String(q.id).split('-')[0].toLowerCase(), cx, cz)) return; }
    B.ROOFS.push({ id: q.id, surface: makeMeshSurface({ id: q.id, tri, strict: true }), solid: true, tri, scenery: true });
    // its sides: a solid body (a wall on the snow, a hit in the air), as indy540's colliders are: the owner's playtest rode through buildings whose top
    // was the only collider. A box collider is one convex body; a mesh collider, one body for each of its convex pieces (solidPieces)
    for (const [j, v] of solidPieces(tri).entries()) if (!buriedStub(v.verts) && !lowOnLine(v.verts)) B.SOLIDS3D.push({ id: `${q.id}#${i}.${j}`, name: q.name || q.id, cls: 'solid', body: { ...makeHull(v.verts, v.idx), verts: v.verts }, extra: { group: q.id } });
  });
  if (!env('TL_NO_SC_POSTS') && !IN_TILE_WORKER) for (const q of SCENERY.posts) if (mine(String(q.id).split('-')[0]) && !foreign(String(q.id).split('-')[0].toLowerCase(), (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2)) posts.push({ ...q });
  // the drawn scenery with no collider in the game data (data/dressSolids.js, tools/threelines/dress_solids.py): snow fences, walls, pipes, pillars,
  // tanks and huts as prisms from their foot to their top (a wall at the side; a top 1.5 m or taller and 2 m2 or larger is ridden), poles and trunks as posts
  if (!env('TL_NO_DRESS_SOLIDS') && !IN_TILE_WORKER) {
    DRESS_SOLIDS.prisms.forEach(([line, name, y0, y1, xz], i) => {
      if (!mine(line)) return;
      const n = xz.length / 2, P = Array.from({ length: n }, (_, k) => [xz[2 * k], xz[2 * k + 1]]);
      if (foreign(line, P.reduce((m, p) => m + p[0], 0) / n, P.reduce((m, p) => m + p[1], 0) / n)) return;
      if (P.some(([x, z]) => onGuide(x, z, 2.5))) return;
      const foot = Math.min(y0, ...P.map(([x, z]) => hfAt(x, z))) - 0.2, id = `${line.toUpperCase()}-ds${i}`;
      const V = [...P.map(([x, z]) => [x, foot, z]), ...P.map(([x, z]) => [x, y1, z])], I = [];
      for (let k = 1; k + 1 < n; k++) I.push(0, k + 1, k, n, n + k, n + k + 1);
      for (let k = 0; k < n; k++) { const a = k, b = (k + 1) % n; I.push(a, b, n + b, a, n + b, n + a); }
      B.SOLIDS3D.push({ id, name: `${id} ${name}`, cls: 'solid', body: { ...makeHull(V, I), verts: V }, extra: { group: id } });
      let area = 0; for (let k = 0; k < n; k++) { const a = P[k], b = P[(k + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
      if (y1 - foot >= 1.5 && Math.abs(area) / 2 >= 2) {
        const tri = new Float64Array((n - 2) * 9);
        for (let k = 1; k + 1 < n; k++) tri.set([P[0][0], y1, P[0][1], P[k][0], y1, P[k][1], P[k + 1][0], y1, P[k + 1][1]], (k - 1) * 9);
        B.ROOFS.push({ id, surface: makeMeshSurface({ id, tri, strict: true }), solid: true, tri, scenery: true });
      }
    });
    DRESS_SOLIDS.posts.forEach(([line, name, x, z, y0, y1, r], i) => mine(line) && !foreign(line, x, z) && !onGuide(x, z, 2.5) && posts.push({ id: `${line.toUpperCase()}-dp${i}`, name, x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: Math.min(y0, hfAt(x, z)) - 0.2, y1 }));
  }
  // PEAK PARK's own Tripo decorations (data/peakDecor.js, render/peak/decor.js): the houses, cars and helipad decks as prisms (a top 1.5 m or more
  // above the snow is ridden, as the dressing's), pillars, eagle rocks, gate posts and the flag pole as posts; the snow fences have none (they break
  // in Shredders). ?decor=0 / TL_NO_DECOR: none (and none drawn)
  const decorOff = env('TL_NO_DECOR') || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('decor') === '0');
  if (MAP_ID === 'peakpark' && mine('peak') && !decorOff && !IN_TILE_WORKER) DECOR_ITEMS.forEach((it, i) => {
    const M = DECOR_MODELS[it[0]], [, px, pz, yaw] = it, col = M.col;
    if (!col) return;
    const s = it[4] ?? M.s, sy = M.sy ?? s, c = Math.cos(yaw), sn = Math.sin(yaw);
    // a model point (x, z) -> map (px, pz): three (x c + z s, -x s + z c), pz = -three z (render/peak/decor.js decorPlacements)
    const at = (x, z) => [px + (x * c + z * sn) * s, pz + (x * sn - z * c) * s];
    const id = `PEAK-decor${i}`, name = `decor ${M.name}`;
    if (col.box) {
      const [hx, hz, top] = col.box, P = [at(-hx, -hz), at(hx, -hz), at(hx, hz), at(-hx, hz)];
      const ground = Math.min(...P.map(([x, z]) => hfAt(x, z)), hfAt(px, pz));
      const foot = ground - 0.2, y1 = ground - 0.15 + top * sy; // (decor.js sinks the model 0.15 m)
      const V = [...P.map(([x, z]) => [x, foot, z]), ...P.map(([x, z]) => [x, y1, z])], I = [];
      for (let k = 1; k + 1 < 4; k++) I.push(0, k + 1, k, 4, 4 + k, 4 + k + 1);
      for (let k = 0; k < 4; k++) { const a = k, b = (k + 1) % 4; I.push(a, b, 4 + b, a, 4 + b, 4 + a); }
      B.SOLIDS3D.push({ id, name: `${id} ${name}`, cls: 'solid', body: { ...makeHull(V, I), verts: V }, extra: { group: id } });
      if (y1 - ground >= 1.5) {
        const tri = new Float64Array([P[0][0], y1, P[0][1], P[1][0], y1, P[1][1], P[2][0], y1, P[2][1], P[0][0], y1, P[0][1], P[2][0], y1, P[2][1], P[3][0], y1, P[3][1]]);
        B.ROOFS.push({ id, surface: makeMeshSurface({ id, tri, strict: true }), solid: true, tri, scenery: true });
      }
    }
    for (const [k, [x, z, r, top]] of (col.posts || []).entries()) {
      const [cx, cz] = at(x, z), R = r * s, g = hfAt(cx, cz);
      posts.push({ id: `${id}.${k}`, name, x0: cx - R, x1: cx + R, z0: cz - R, z1: cz + R, y0: g - 0.2, y1: g - 0.15 + top * sy });
    }
  });
  return { rails: rails.length, solids: SCENERY.solids.length, posts };
}
