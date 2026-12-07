// Real maps (Glacier, 540 INDY): respawn points by the plan's rule (3.4): every 60 m along each run line where the slope is under 25 degrees
// and no object is within 8 m; one 25 m up the approach of every jump; the two starts. Pure.
import { hfAt } from '../../heightfield.js';

const DEG = Math.PI / 180;
export const RESPAWN_RULE = { SPACING: 60, MAX_SLOPE: 25, CLEAR: 8, APPROACH: 25 };

/** objects: [[px, pz], ...] (points that count as in the way). lines: { name: [[px, pz], ...] }. jumps: kickers. */
export function makeRespawns(lines, objects, jumps, starts) {
  const out = [];
  const R = RESPAWN_RULE;
  const near = (x, z, m) => { for (const o of objects) if (Math.abs(o[0] - x) < m && Math.abs(o[1] - z) < m && Math.hypot(o[0] - x, o[1] - z) < m) return true; return false; };
  const slopeAt = (x, z, hx, hz) => Math.abs(Math.atan2(hfAt(x - hx * 2.5, z - hz * 2.5) - hfAt(x + hx * 2.5, z + hz * 2.5), 5)) / DEG;
  for (const pts of Object.values(lines)) {
    let acc = 0, next = R.SPACING;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], seg = Math.hypot(dx, dz);
      if (seg < 1e-6) continue;
      while (acc + seg >= next) {
        const t = (next - acc) / seg, x = pts[i - 1][0] + dx * t, z = pts[i - 1][1] + dz * t, hx = dx / seg, hz = dz / seg;
        if (slopeAt(x, z, hx, hz) < R.MAX_SLOPE && !near(x, z, R.CLEAR)) out.push([+x.toFixed(1), +z.toFixed(1), +Math.atan2(hx, hz).toFixed(4)]);
        next += R.SPACING;
      }
      acc += seg;
    }
  }
  for (const k of jumps) {
    const r = k.rot * DEG, x = k.c[0] - Math.sin(r) * (k.L + R.APPROACH), z = k.c[1] - Math.cos(r) * (k.L + R.APPROACH);
    out.push([+x.toFixed(1), +z.toFixed(1), +r.toFixed(4)]);
  }
  for (const s of starts) out.push(s);
  return out;
}
