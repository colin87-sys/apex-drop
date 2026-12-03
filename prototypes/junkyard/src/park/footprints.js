// Ground footprints of every feature, in park coordinates: oriented rectangles, capsules (rails, pipes) and
// circles (bonk targets). Used for the snow-noise clearance, the overlap test and the debug map. Pure data.
import { kickerSpan, KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, BOXES, STAIRS, RAILS, BONKS, START_PAD } from './layout.js';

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
const groupOf = (id) => GROUP[id] || id;

export function quarterExtent(q) {
  const xr = Math.sqrt(q.R * q.R - (q.R - q.H) * (q.R - q.H));
  return { x0: q.lipPx - xr, deck: 1.5, back: q.H };
}

/** All footprints: { id, group, type: 'rect'|'capsule'|'circle', ... }. rect: cx, cz, hx, hz (axis aligned). */
export function buildFootprints() {
  const out = [];
  const rect = (id, px0, px1, pz0, pz1, extra = {}) => out.push({
    id, group: groupOf(id), type: 'rect', cx: (px0 + px1) / 2, cz: (pz0 + pz1) / 2, hx: Math.abs(px1 - px0) / 2, hz: Math.abs(pz1 - pz0) / 2, ...extra,
  });
  rect(START_PAD.id, START_PAD.px0, START_PAD.px1, START_PAD.pz0, START_PAD.pz1, { kind: 'pad' });
  for (const k of KICKERS) {
    const s = kickerSpan(k);
    rect(k.id, k.c[0] - k.W / 2, k.c[0] + k.W / 2, s.z0, s.z1, { kind: 'kicker', lip: s.lip });
  }
  for (const r of RAMPS) {
    const back = r.backFace && typeof r.h1 === 'number' ? r.h1 : 0;
    rect(r.id, r.px - r.W / 2, r.px + r.W / 2, r.pz0, r.pz1 + back, { kind: 'ramp' });
  }
  for (const m of MOUNDS) rect(m.id, m.px - m.W / 2, m.px + m.W / 2, m.pz0, m.pz1, { kind: 'mound', keepClear: !!m.keepClear });
  for (const s of SPINES) rect(s.id, s.px - s.W / 2, s.px + s.W / 2, s.pz0, s.pz1, { kind: 'spine' });
  for (const q of QUARTERS) {
    const e = quarterExtent(q);
    rect(q.id, e.x0, q.lipPx + e.deck + e.back, q.pz0, q.pz1, { kind: 'quarter' });
  }
  for (const b of BOXES) rect(b.id, b.c[0] - b.sx / 2, b.c[0] + b.sx / 2, b.c[1] - b.sz / 2, b.c[1] + b.sz / 2, { kind: b.kind });
  for (const s of STAIRS) rect(s.id, s.px0, s.px1, s.pz0, s.pz1, { kind: 'stairs' });
  for (const r of RAILS) {
    const rad = Math.max(0.05, (r.d || 0.08) / 2);
    for (let i = 0; i + 1 < r.pts.length; i++) {
      out.push({ id: r.id, group: groupOf(r.id), type: 'capsule', ax: r.pts[i][0], az: r.pts[i][1], bx: r.pts[i + 1][0], bz: r.pts[i + 1][1], r: rad, kind: 'rail' });
    }
  }
  for (const b of BONKS) out.push({ id: b.id, group: groupOf(b.id), type: 'circle', cx: b.at[0], cz: b.at[1], r: b.r, kind: 'bonk' });
  return out;
}

export const FOOTPRINTS = buildFootprints();

/** Distance from a point to a footprint (0 inside). */
export function distanceTo(f, px, pz) {
  if (f.type === 'rect') {
    const dx = Math.max(0, Math.abs(px - f.cx) - f.hx), dz = Math.max(0, Math.abs(pz - f.cz) - f.hz);
    return Math.hypot(dx, dz);
  }
  if (f.type === 'circle') return Math.max(0, Math.hypot(px - f.cx, pz - f.cz) - f.r);
  const vx = f.bx - f.ax, vz = f.bz - f.az;
  const t = Math.max(0, Math.min(1, ((px - f.ax) * vx + (pz - f.az) * vz) / (vx * vx + vz * vz || 1)));
  return Math.max(0, Math.hypot(px - (f.ax + vx * t), pz - (f.az + vz * t)) - f.r);
}

/** Do two footprints overlap? Uses separating distance on sample points: exact for rect/circle/capsule mixes
 *  at the sizes in this park (segments sampled every 5 cm). */
export function footprintsOverlap(a, b) {
  const samples = (f) => {
    if (f.type === 'circle') return [{ x: f.cx, z: f.cz, r: f.r }];
    if (f.type === 'capsule') {
      const n = Math.max(2, Math.ceil(Math.hypot(f.bx - f.ax, f.bz - f.az) / 0.05));
      return Array.from({ length: n + 1 }, (_, i) => ({ x: f.ax + (f.bx - f.ax) * i / n, z: f.az + (f.bz - f.az) * i / n, r: f.r }));
    }
    return null;
  };
  const sa = samples(a), sb = samples(b);
  if (!sa && !sb) {
    return Math.abs(a.cx - b.cx) < a.hx + b.hx && Math.abs(a.cz - b.cz) < a.hz + b.hz;
  }
  if (!sa) return sb.some((p) => distanceTo(a, p.x, p.z) < p.r);
  if (!sb) return sa.some((p) => distanceTo(b, p.x, p.z) < p.r);
  return sa.some((p) => sb.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r));
}
