// Ground footprints of every feature, in park coordinates: rectangles (turned by a shape's `rot`), capsules
// (rails, pipes, gullies) and circles (bonk targets, bowls). Used for the snow-noise clearance (the feature
// distance field), the overlap test, the bins and the debug maps. Pure data.
import { kickerSpan, KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, BOXES, STAIRS, RAILS, BONKS, START_PAD, GARDEN_DECK, TERRAFORM, PROFILES, MESH_SURFACES, PATCH_SURFACES, STAMP_SURFACES, HEIGHTFIELD } from './layout.js';
import { meshOutline } from './meshSurface.js';
import { patchOutline } from './heightPatch.js';
import { makeProfile } from './profileShape.js';
import { hyp } from '../sim/hyp.js';

const DEG = Math.PI / 180;

// Features in the same group are designed to touch (a box and its ramp, a rail on a box, a lip onto a pipe).
const GROUP = {
  B1: 'D1', B2: 'D1',
  W1: 'D2', R2: 'D2',
  F1a: 'F1', F1b: 'F1', R5: 'F1',
  W5: 'D5', S1: 'D5', R7: 'D5', R8: 'D5', R9: 'D5', B5: 'D5',
  R6: 'SP',
  K0: 'P1',
  W2: 'R3a',
};
// A kicker cluster (layout/field.js cluster) is one group, and that overrides a member's own: a feature grouped with a
// member (a bonk past its lip, a rail on its deck) joins the cluster's group too.
const CLUSTER_OF = Object.fromEntries(KICKERS.filter((k) => k.cluster).map((k) => [k.id, k.cluster]));
const groupOf = (f) => { const g = f.cluster || GROUP[f.id] || f.group || f.id; return CLUSTER_OF[g] || g; };

/** World point of a shape's local point: the shape is written as if rot were 0 and turned by rot about c. */
export function rotFrame(f) {
  const r = (f.rot || 0) * DEG;
  const c = f.c || [f.px ?? 0, f.pz0 ?? 0];
  return { cx: c[0], cz: c[1], cos: Math.cos(r), sin: Math.sin(r), rot: r };
}
/** World (px, pz) -> the shape's unturned frame. */
export function toLocal(fr, px, pz, out) {
  const dx = px - fr.cx, dz = pz - fr.cz;
  out[0] = fr.cx + dx * fr.cos - dz * fr.sin;
  out[1] = fr.cz + dx * fr.sin + dz * fr.cos;
  return out;
}
/** The shape's unturned frame -> world. */
export function toWorldFrame(fr, u, v, out = [0, 0]) {
  const dx = u - fr.cx, dz = v - fr.cz;
  out[0] = fr.cx + dx * fr.cos + dz * fr.sin;
  out[1] = fr.cz - dx * fr.sin + dz * fr.cos;
  return out;
}

/** A quarter pipe's or bank's extent across, in its unturned frame: the foot x0, the deck and the back. */
export function quarterExtent(q) {
  const xr = q.bank ? q.run : Math.sqrt(q.R * q.R - (q.R - q.H) * (q.R - q.H));
  const s = q.side || 1;
  return { x0: q.lipPx - s * xr, xr, deck: q.deck ?? 1.5, back: q.H, side: s };
}
/** px range of a quarter's footprint (unturned frame). */
export function quarterRect(q) {
  const e = quarterExtent(q);
  const a = e.x0, b = q.lipPx + e.side * (e.deck + e.back);
  return [Math.min(a, b), Math.max(a, b)];
}

/** All footprints: { id, group, type: 'rect'|'capsule'|'circle', ... }. rect: cx, cz, hx, hz and rot (radians). */
export function buildFootprints() {
  const out = [];
  const rect = (f, px0, px1, pz0, pz1, extra = {}) => {
    const cx = (px0 + px1) / 2, cz = (pz0 + pz1) / 2;
    const fr = f.rot ? rotFrame(f) : null;
    const w = fr ? toWorldFrame(fr, cx, cz) : [cx, cz];
    out.push({ id: f.id, group: groupOf(f), type: 'rect', cx: w[0], cz: w[1], hx: Math.abs(px1 - px0) / 2, hz: Math.abs(pz1 - pz0) / 2, rot: fr ? fr.rot : 0, ...extra });
  };
  // the two groomed pads measure distance as today's start pad did: the larger of the two axis gaps (`cheb`)
  rect(START_PAD, START_PAD.px0, START_PAD.px1, START_PAD.pz0, START_PAD.pz1, { kind: 'pad', cheb: true });
  if (GARDEN_DECK) rect(GARDEN_DECK, GARDEN_DECK.px0, GARDEN_DECK.px1, GARDEN_DECK.pz0, GARDEN_DECK.pz1, { kind: 'pad', cheb: true });
  for (const k of KICKERS) {
    const s = kickerSpan(k);
    rect(k, k.c[0] - k.W / 2, k.c[0] + k.W / 2, s.z0, s.z1, { kind: 'kicker', lip: s.lip });
  }
  // the Glacier's profile shapes (hips, pads, structures, pipe walls): the shape's own extent, in its frame (ground shapes: kept
  // out of the overlap test, as the terraform shapes are)
  for (const p of PROFILES || []) {
    const o = makeProfile(p.profile);
    rect({ id: p.id, c: p.profile.c, rot: p.profile.rot }, o.cx + o.u0, o.cx + o.u1, o.cz + o.s0, o.cz + o.s1, { kind: 'profile', terrain: true });
  }
  // the Glacier's mesh surfaces (E1): the convex hull in plan of the vertices more than 0.2 m above the terrain (a ground shape: kept out of the overlap test)
  for (const m of MESH_SURFACES || []) {
    const hull = HEIGHTFIELD ? meshOutline(m, HEIGHTFIELD.at) : [];
    if (hull.length >= 3) out.push({ id: m.id, group: m.id, type: 'poly', pts: hull, kind: 'mesh', terrain: true });
  }
  for (const m of [...(PATCH_SURFACES || []), ...(STAMP_SURFACES || [])]) { // (S7 dense: the invented backcountry shapes too, so the tiles split their cells there and G4 keeps clear of them)
    const hull = HEIGHTFIELD ? patchOutline(m, HEIGHTFIELD.at) : [];
    if (hull.length >= 3) out.push({ id: m.id, group: m.id, type: 'poly', pts: hull, kind: 'patch', terrain: true });
  }
  for (const r of RAMPS) {
    const back = r.backFace && typeof r.h1 === 'number' ? r.h1 : 0;
    rect(r, r.px - r.W / 2, r.px + r.W / 2, r.pz0, r.pz1 + back, { kind: 'ramp' });
  }
  for (const m of MOUNDS) rect(m, m.px - m.W / 2, m.px + m.W / 2, m.pz0, m.pz1, { kind: 'mound', keepClear: !!m.keepClear });
  for (const s of SPINES) rect(s, s.px - s.W / 2, s.px + s.W / 2, s.pz0, s.pz1, { kind: 'spine' });
  for (const q of QUARTERS) {
    const [a, b] = quarterRect(q);
    rect(q, a, b, q.pz0, q.pz1, { kind: q.bank ? 'bank' : 'quarter' });
  }
  for (const b of BOXES) rect(b, b.c[0] - b.sx / 2, b.c[0] + b.sx / 2, b.c[1] - b.sz / 2, b.c[1] + b.sz / 2, { kind: b.kind });
  for (const s of STAIRS) rect(s, s.px0, s.px1, s.pz0, s.pz1, { kind: 'stairs' });
  for (const r of RAILS) {
    const rad = Math.max(0.05, (r.d || 0.08) / 2);
    for (let i = 0; i + 1 < r.pts.length; i++) {
      out.push({ id: r.id, group: groupOf(r), type: 'capsule', ax: r.pts[i][0], az: r.pts[i][1], bx: r.pts[i + 1][0], bz: r.pts[i + 1][1], r: rad, kind: 'rail' });
    }
  }
  for (const b of BONKS) out.push({ id: b.id, group: groupOf(b), type: 'circle', cx: b.at[0], cz: b.at[1], r: b.r, kind: 'bonk' });
  // terraform shapes that are features of the run (not the tree-covered spurs): ground shapes, never in the
  // overlap test, but the noise keeps clear of them
  for (const t of TERRAFORM) {
    const extra = { terrain: true, group: t.id };
    if (t.kind === 'roller') out.push({ id: t.id, type: 'rect', cx: t.c[0], cz: t.c[1], hx: t.a, hz: t.b, rot: 0, kind: 'roller', ...extra });
    else if (t.kind === 'pad') out.push({ id: t.id, type: 'rect', cx: (t.px0 + t.px1) / 2, cz: (t.pz0 + t.pz1) / 2, hx: (t.px1 - t.px0) / 2, hz: (t.pz1 - t.pz0) / 2, rot: 0, kind: 'pad', ...extra });
    else if (t.kind === 'bowl') out.push({ id: t.id, type: 'circle', cx: t.c[0], cz: t.c[1], r: t.r, kind: 'bowl', ...extra });
    else if (t.kind === 'ridge' && t.field !== false) {
      for (let i = 0; i + 1 < t.pts.length; i++) out.push({ id: t.id, type: 'capsule', ax: t.pts[i][0], az: t.pts[i][1], bx: t.pts[i + 1][0], bz: t.pts[i + 1][1], r: t.foot ?? t.hw * 0.6, kind: 'gully', ...extra });
    }
  }
  for (const f of out) if (f.type === 'rect') { f.cos = Math.cos(f.rot || 0); f.sin = Math.sin(f.rot || 0); }
  return out;
}

export const FOOTPRINTS = buildFootprints();

/** Distance from a point to a footprint (0 inside). */
export function distanceTo(f, px, pz) {
  if (f.type === 'rect') {
    let ux = px - f.cx, uz = pz - f.cz;
    if (f.rot) { const a = ux * f.cos - uz * f.sin, b = ux * f.sin + uz * f.cos; ux = a; uz = b; }
    const dx = Math.max(0, Math.abs(ux) - f.hx), dz = Math.max(0, Math.abs(uz) - f.hz);
    return f.cheb ? Math.max(dx, dz) : hyp(dx, dz);
  }
  if (f.type === 'circle') return Math.max(0, hyp(px - f.cx, pz - f.cz) - f.r);
  if (f.type === 'poly') return polyDistance(f.pts, px, pz);
  const vx = f.bx - f.ax, vz = f.bz - f.az;
  const t = Math.max(0, Math.min(1, ((px - f.ax) * vx + (pz - f.az) * vz) / (vx * vx + vz * vz || 1)));
  return Math.max(0, hyp(px - (f.ax + vx * t), pz - (f.az + vz * t)) - f.r);
}

/** Distance from a point to a convex polygon given counter-clockwise (0 inside). */
function polyDistance(pts, px, pz) {
  let inside = true, best = Infinity;
  for (let i = 0, n = pts.length; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1];
    if (ex * (pz - a[1]) - ez * (px - a[0]) < 0) inside = false;
    const t = Math.max(0, Math.min(1, ((px - a[0]) * ex + (pz - a[1]) * ez) / (ex * ex + ez * ez || 1)));
    const d = hyp(px - (a[0] + ex * t), pz - (a[1] + ez * t));
    if (d < best) best = d;
  }
  return inside ? 0 : best;
}

/** World bounding box of a footprint plus a margin: [px0, px1, pz0, pz1]. */
export function footprintBounds(f, m = 0) {
  if (f.type === 'poly') {
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const [x, z] of f.pts) { if (x < a) a = x; if (x > b) b = x; if (z < c) c = z; if (z > d) d = z; }
    return [a - m, b + m, c - m, d + m];
  }
  if (f.type === 'rect') {
    const ex = Math.abs(f.hx * f.cos) + Math.abs(f.hz * f.sin), ez = Math.abs(f.hx * f.sin) + Math.abs(f.hz * f.cos);
    return [f.cx - ex - m, f.cx + ex + m, f.cz - ez - m, f.cz + ez + m];
  }
  if (f.type === 'circle') return [f.cx - f.r - m, f.cx + f.r + m, f.cz - f.r - m, f.cz + f.r + m];
  return [Math.min(f.ax, f.bx) - f.r - m, Math.max(f.ax, f.bx) + f.r + m, Math.min(f.az, f.bz) - f.r - m, Math.max(f.az, f.bz) + f.r + m];
}

function rectCorners(f) {
  const out = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const u = sx * f.hx, v = sz * f.hz;
    out.push([f.cx + u * f.cos + v * f.sin, f.cz - u * f.sin + v * f.cos]);
  }
  return out;
}

/** Do two footprints overlap? Rectangles by separating axes; anything with a capsule or circle by distance on
 *  sample points (segments sampled every 5 cm). */
export function footprintsOverlap(a, b) {
  const samples = (f) => {
    if (f.type === 'poly') return f.pts.map(([x, z]) => ({ x, z, r: 0 })); // vertices only: a mesh footprint is a ground shape, never in the overlap test
    if (f.type === 'circle') return [{ x: f.cx, z: f.cz, r: f.r }];
    if (f.type === 'capsule') {
      const n = Math.max(2, Math.ceil(hyp(f.bx - f.ax, f.bz - f.az) / 0.05));
      return Array.from({ length: n + 1 }, (_, i) => ({ x: f.ax + (f.bx - f.ax) * i / n, z: f.az + (f.bz - f.az) * i / n, r: f.r }));
    }
    return null;
  };
  const sa = samples(a), sb = samples(b);
  if (!sa && !sb) {
    if (!a.rot && !b.rot) return Math.abs(a.cx - b.cx) < a.hx + b.hx && Math.abs(a.cz - b.cz) < a.hz + b.hz;
    const ca = rectCorners(a), cb = rectCorners(b);
    for (const f of [a, b]) {
      for (const [ax, az] of [[f.cos, -f.sin], [f.sin, f.cos]]) {
        const pa = ca.map(([x, z]) => x * ax + z * az), pb = cb.map(([x, z]) => x * ax + z * az);
        if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
      }
    }
    return true;
  }
  if (!sa) return sb.some((p) => distanceTo(a, p.x, p.z) < p.r);
  if (!sb) return sa.some((p) => distanceTo(b, p.x, p.z) < p.r);
  return sa.some((p) => sb.some((q) => hyp(p.x - q.x, p.z - q.z) < p.r + q.r));
}
