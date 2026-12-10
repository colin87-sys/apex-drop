// Rail queries for the simulation: the riding line of every rail, ledge and pipe (the path plus the height of
// its top above the path), nearest-point lookups and the tow ropes as paths. Pure: no three.js.
import { RAIL_PATHS, railPointAt } from '../park/rails.js';
import { TOW_LINES } from '../park/zones.js';
import { groundAt } from '../park/terrain.js';
import { AIR, GRIND } from '../config.js';
import { PARAMS } from '../park/layout.js';
import { hyp } from './hyp.js';

// How far the riding surface sits above the path line (pipes are described by their top already).
function feetOffset(r) {
  if (r.r !== undefined) return r.r; // a rail chain (E3): the grind line is the axis, the contact is axis + radius
  if (r.shape === 'pipe' || r.shape === 'angle' || r.shape === 'wall') return 0;
  if (r.shape === 'ledge') return 0.08;
  if (r.shape === 'boom') return 0.3;
  if (r.shape === 'flat') return 0.04;
  return (r.d || 0.06) / 2;
}

export const RAILS_Q = RAIL_PATHS.map((p) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const n = p.cum.length;
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, p.pts[i * 3]); x1 = Math.max(x1, p.pts[i * 3]);
    z0 = Math.min(z0, p.pts[i * 3 + 2]); z1 = Math.max(z1, p.pts[i * 3 + 2]);
  }
  const r = p.rail;
  return {
    id: p.id, path: p, rail: r, shape: r.shape, gapTo: r.gapTo || null,
    // m/s^2 on this rail: its own, or the street rails' (park v2: BT, YD, CT, PL codes), else GRIND.FRICTION
    friction: r.friction ?? (r.street ? GRIND.STREET_FRICTION : null),
    feet: feetOffset(r), length: p.length, spans: p.spans || null, // E3: the arc-length ranges not under the ground (null: the whole rail)
    // how far to the side an airborne rider is caught: wide bodies (pipes, booms) catch from their whole top
    // (a wall ride is wide and forgiving: GRIND.WALL_LOCK_SIDE)
    lockSide: Math.max(AIR.RAIL_LOCK_SIDE, PARAMS?.rail?.lockSide ?? 0, r.flatTop ? r.flatTop / 2 : 0, r.shape === 'pipe' || r.shape === 'boom' ? (r.d || 0) / 2 + 0.1 : 0, r.shape === 'wall' ? GRIND.WALL_LOCK_SIDE : 0),
    material: r.shape === 'pipe' ? (r.material || 'concrete') : r.shape === 'ledge' ? 'concrete' : 'steel',
    x0: x0 - 2, x1: x1 + 2, z0: z0 - 2, z1: z1 + 2,
  };
});
export const RAIL_Q_BY_ID = Object.fromEntries(RAILS_Q.map((r) => [r.id, r]));

const _p = [0, 0, 0], _q = [0, 0, 0];

/** The riding point on rail q at arc length s: { x, y, z, tx, ty, tz } (unit tangent along +s). */
export function railAt(q, s, out = {}) {
  const p = q.path;
  railPointAt(p, s, _p);
  railPointAt(p, Math.min(p.length, s + 0.25), _q);
  let tx = _q[0] - _p[0], ty = _q[1] - _p[1], tz = _q[2] - _p[2];
  if (s + 0.25 > p.length) { railPointAt(p, Math.max(0, s - 0.25), _q); tx = _p[0] - _q[0]; ty = _p[1] - _q[1]; tz = _p[2] - _q[2]; }
  const L = hyp(tx, ty, tz) || 1;
  out.x = _p[0]; out.y = _p[1] + q.feet; out.z = _p[2];
  out.tx = tx / L; out.ty = ty / L; out.tz = tz / L;
  return out;
}

/** Nearest point of rail q to (x, z) in plan: { s, d (horizontal distance), y (riding height there) }. */
export function nearestOnRail(q, x, z, out = {}) {
  const p = q.path, n = p.cum.length, sp = q.spans;
  let best = Infinity, bs = 0;
  for (let i = 0; i + 1 < n; i++) {
    const ax = p.pts[i * 3], az = p.pts[i * 3 + 2], bx = p.pts[i * 3 + 3], bz = p.pts[i * 3 + 5];
    const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1e-9;
    const t0 = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
    if (!sp) {
      const d = hyp(ax + vx * t0 - x, az + vz * t0 - z);
      if (d < best) { best = d; bs = p.cum[i] + (p.cum[i + 1] - p.cum[i]) * t0; }
      continue;
    }
    // E3: only inside a span (a buried stretch cannot be locked onto): the point is clamped into each span's part of this segment
    const c0 = p.cum[i], dc = p.cum[i + 1] - c0;
    for (let k = 0; k < sp.length; k++) {
      if (sp[k][1] < c0 || sp[k][0] > c0 + dc) continue;
      const a = dc > 0 ? Math.max(0, (sp[k][0] - c0) / dc) : 0, b = dc > 0 ? Math.min(1, (sp[k][1] - c0) / dc) : 1;
      const t = t0 < a ? a : t0 > b ? b : t0, d = hyp(ax + vx * t - x, az + vz * t - z);
      if (d < best) { best = d; bs = c0 + dc * t; }
    }
  }
  if (best === Infinity) { out.s = 0; out.d = Infinity; out.y = -Infinity; return out; }
  railPointAt(p, bs, _p);
  out.s = bs; out.d = best; out.y = _p[1] + q.feet;
  return out;
}

/** Is arc length s inside a span of rail q (always true for a rail with no buried stretch)? */
/** D20: the pop zone's arc-length range [s0, s1] at one end of a rail (`end` 'end' or 'start'), `len` m long: at the rail's own end, or, for a rail with a buried stretch (E3 spans),
 *  at the end of the free span nearest that end (the rider leaves the rail there). Map 1 has no spans: the last/first `len` m. */
export function zoneRange(q, end, len) {
  const sp = q.spans && q.spans.length ? q.spans : null; // [] = buried all along: fall back to the whole rail rather than read spans[0]
  const a = sp ? sp[0][0] : 0, b = sp ? sp[sp.length - 1][1] : q.length;
  return end === 'end' ? [Math.max(sp ? sp[sp.length - 1][0] : 0, b - len), b] : [a, Math.min(sp ? sp[0][1] : q.length, a + len)];
}
/** Distance along the travel (dir +1 / -1) from s to the end of the free span it is in (the rail's end without spans). */
export function spanLeft(q, s, dir) {
  const sp = q.spans;
  if (!sp) return dir > 0 ? q.length - s : s;
  for (let k = 0; k < sp.length; k++) if (s >= sp[k][0] - 1e-6 && s <= sp[k][1] + 1e-6) return dir > 0 ? sp[k][1] - s : s - sp[k][0];
  return 0;
}

export function inSpan(q, s) {
  const sp = q.spans;
  if (!sp) return true;
  for (let k = 0; k < sp.length; k++) if (s >= sp[k][0] - 1e-6 && s <= sp[k][1] + 1e-6) return true;
  return false;
}

/** Rails whose plan bounds contain (x, z), into `out` (each caller passes its own reused list: no garbage per step). */
export function railsNear(x, z, out = []) {
  out.length = 0;
  for (let i = 0; i < RAILS_Q.length; i++) { const q = RAILS_Q[i]; if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) out.push(q); }
  return out;
}

// ---- Tow ropes as ground paths ----
export const TOWS_Q = TOW_LINES.map((t) => {
  const pts = t.pts.map(([x, , z]) => [x, z]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { id: t.id, pts, cum, length: cum[cum.length - 1], gate: pts[0], release: pts[pts.length - 1] };
});

/** Point on a tow path at s, with the unit direction and the ground height: { x, z, y, dx, dz }. */
export function towAt(t, s, out = {}) {
  const c = Math.max(0, Math.min(t.length, s));
  let i = 0;
  while (i + 2 < t.cum.length && t.cum[i + 1] < c) i++;
  const a = t.pts[i], b = t.pts[i + 1];
  const L = t.cum[i + 1] - t.cum[i] || 1;
  const f = (c - t.cum[i]) / L;
  out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f;
  out.dx = (b[0] - a[0]) / L; out.dz = (b[1] - a[1]) / L;
  out.y = groundAt(out.x, out.z);
  return out;
}
