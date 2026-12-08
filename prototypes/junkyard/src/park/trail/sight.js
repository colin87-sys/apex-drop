// TRAIL: sight lines. The trail rule: from every point on the trail, at least one tall marker of the way ahead is within `range` m, inside a `cone` degree cone of the
// direction of travel, and not hidden by the ground. visibleMarkers(T, x, z, heading) lists them (eye 1.6 m up, to the marker's top, the snow height sampled every 2 m).
import { DEG } from './geom.js';

/** Every tall marker of the trail as { x, z, h, kind, line }: banners, rail flags, option banners and gates. */
export function allMarkers(T) {
  if (T._markers) return T._markers;
  const out = [];
  for (const [k, pc] of Object.entries(T.pieces)) {
    for (const b of pc.banners || []) out.push({ x: b.x, z: b.z, h: b.h, kind: b.kind, line: k, id: b.id });
    for (const g of pc.gates || []) out.push({ x: g.x, z: g.z, h: 2.3, kind: 'gate', line: k });
    for (const b of pc.boards || []) out.push({ x: b.x, z: b.z, h: b.h ?? 1.5 + 0.8, kind: 'board', line: k });
  }
  return (T._markers = out);
}
/** Is the top of a marker seen from the eye, over the snow? */
export function seen(T, x, z, m, eye = T.P.sight.eye) {
  const hAt = T.input.hAt, y0 = hAt(x, z) + eye, y1 = hAt(m.x, m.z) + m.h, d = Math.hypot(m.x - x, m.z - z);
  for (let t = 2; t < d - 1; t += 2) { const u = t / d; if (hAt(x + (m.x - x) * u, z + (m.z - z) * u) > y0 + (y1 - y0) * u - 0.05) return false; }
  return true;
}
/** The markers a rider at (x, z) facing `heading` sees: within range, inside the cone, not hidden. `line` limits it to one line's markers (the rider is on a line). */
export function visibleMarkers(T, x, z, heading, { line = null, range = T.P.sight.range, cone = T.P.sight.cone } = {}) {
  const fx = Math.sin(heading), fz = Math.cos(heading), out = [], half = (cone / 2) * DEG;
  for (const m of allMarkers(T)) {
    if (line && m.line !== line) continue;
    const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz);
    if (d > range || d < 1) continue;
    if (Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d))) > half) continue;
    if (seen(T, x, z, m)) out.push({ ...m, d });
  }
  return out;
}
