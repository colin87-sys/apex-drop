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
import { makeMeshes } from '../real/meshes.js';
import { makeMeshSurface, meshAddAt } from '../../meshSurface.js';
import { worldToMap, hfAt } from '../../heightfield.js';
import { exitOf, makeRotOf } from '../real/lib.js';
import { ourSpeed, TL } from './adapt.js';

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
export const builtRecords = (step = BUILT_STEP) => RECORDS.filter((r) => r.step <= step);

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
  return {
    id: rec.id, name: `${rec.id} ${rec.name}`, c, L: Math.max(1, extent(surface, c, rot, -1)), W: t.width_m, H: +(lp[1] - hfAt(c[0], c[1])).toFixed(3), lip: t.angle_deg,
    rot, v: +ourSpeed(vReal).toFixed(2), vReal, after: extent(surface, c, rot, 1), alt: rec.role !== 'line', zone: rec.line.toUpperCase(), noProps: true, turned: true, mesh: true,
    exact: true, approx: false, grade: 'EXACT', src: rec.src, lipY: lp[1], line: rec.line, role: rec.role, order: rec.order,
  };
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
      else if (p.role === 'visual') VISUALS.push({ id: `${r.id}.${i}`, rec: r.id, tri: tri64(p) });
      used[p.role] = (used[p.role] || 0) + 1;
    });
    const chains = new Map();
    for (const p of r.parts) if (p.role === 'rail') { if (!chains.has(p.chain)) chains.set(p.chain, []); chains.get(p.chain).push(p); }
    for (const [ci, segs] of chains) RAILS.push(rail(r, ridden(r, segs.sort((a, b) => a.segment_index - b.segment_index)), ci));
    if (r.takeoff && surface) KICKERS.push(kicker(r, surface));
    MANIFEST.push({ id: r.id, line: r.line, src: r.src, name: r.name, kind: r.kind, role: r.role, step: r.step, status: 'built', as: Object.entries(used).map(([k, n]) => `${n} ${k}`).join(', ') });
  }
  for (const q of RAILS) trimInKicker(q, KICKERS);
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

/** The rideable scenery (data/scenery.js, the scenes' own colliders beside each line: the owner's playtest found rails, pipes and buildings that could not
 *  be ridden). Rails: neighbour rails (a tap hops on), unless one already built from a pack runs within 0.5 m of it. Solids: box and mesh colliders,
 *  ridden on top and walls at the sides (drawn by the dressing, not again). Posts: tree trunks, lift poles and pillars. */
export function addScenery(B) {
  const segD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); return hyp(p[0] - a[0] - dx * u, p[1] - a[1] - dz * u, p[2] - (a[2] + (b[2] - a[2]) * u)); };
  const nearBuilt = (q) => B.RAILS.some((r) => { const R = r.ptsFull || r.pts; return q.pts.every((p) => { for (let i = 1; i < R.length; i++) if (segD(p, R[i - 1], R[i]) < 0.5) return true; return false; }); }); // (a trimmed rail: its whole pipe)
  const rails = [], posts = [];
  for (const q of SCENERY.rails) {
    if (nearBuilt(q)) continue;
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
  if (!env('TL_NO_SC_SOLIDS')) for (const q of SCENERY.solids) { const tri = Float64Array.from(q.tri); B.ROOFS.push({ id: q.id, surface: makeMeshSurface({ id: q.id, tri, strict: true }), solid: true, tri, scenery: true }); }
  if (!env('TL_NO_SC_POSTS')) for (const q of SCENERY.posts) posts.push({ ...q });
  return { rails: rails.length, solids: SCENERY.solids.length, posts };
}
