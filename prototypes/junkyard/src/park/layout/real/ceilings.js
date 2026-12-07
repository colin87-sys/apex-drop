// Real maps (540 INDY, Frozen Wood): ceilings (REVIEW_C fix 5, E6) of the roof meshes. Moved out of indy540/build.js unchanged so that both maps use one implementation.
import { hfAt } from '../../heightfield.js';
import { meshTopAt } from '../../meshSurface.js';
import { makeHull } from '../../../sim/convex.js';

const PRISM_IDX = [0, 2, 1, 3, 4, 5, 0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 2, 0, 3, 2, 3, 5];
export const CEIL = { CLEAR_MAX: 2.0, CAVITY_MIN: 0.9, THICK: 0.05, NY_MIN: 0.02 };
/**
 * opts (Frozen Wood; omitted: exactly as 540 INDY): `grounds` = mesh surfaces that are ground too (a rider under a roof may stand on a ramp), `samples` = n: a triangle is tested on an
 * n x n barycentric grid, not only its corners and centre (a long triangle that dips under a cavity between its corners).
 */
export function ceilingBodies(roofs, opts = {}) {
  const grounds = opts.grounds || [], NS = opts.samples || 0;
  const out = [], solidTops = roofs.filter((r) => r.solid && !/^PANEL/.test(r.id)).map((r) => r.surface); // what a rider stands on under a roof: the terrain or a box, stair, ball or rock top
  const baseAt = (x, y, z) => { let g = hfAt(x, z); for (const s of solidTops) { const t = meshTopAt(s, x, z); if (t > -1e8 && t < y - 0.05 && t > g) g = t; } for (const s of grounds) { const t = meshTopAt(s, x, z); if (t > -1e8 && t < y - 0.05 && t > g) g = t; } return g; };
  for (const r of roofs) {
    if (r.solid && !/^PANEL/.test(r.id)) continue; // a solid's (box, stair, ball, rock) body is already a solid; the panel is a sheet you can pass under
    const t = r.tri, rid = r.id.split('.')[0];
    let n = 0;
    for (let i = 0; i + 8 < t.length; i += 9) {
      const P = [[t[i], t[i + 1], t[i + 2]], [t[i + 3], t[i + 4], t[i + 5]], [t[i + 6], t[i + 7], t[i + 8]]];
      const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], vx = P[2][0] - P[0][0], vy = P[2][1] - P[0][1], vz = P[2][2] - P[0][2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
      if (len < 1e-9 || Math.abs(ny) / len < CEIL.NY_MIN) continue; // a sliver or a wall face: no plane to stand under
      const S = [...P, [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3, (P[0][2] + P[1][2] + P[2][2]) / 3]];
      if (NS > 0) for (let a = 0; a <= NS; a++) for (let b = 0; a + b <= NS; b++) { const u = a / NS, v = b / NS, w = 1 - u - v; S.push([w * P[0][0] + u * P[1][0] + v * P[2][0], w * P[0][1] + u * P[1][1] + v * P[2][1], w * P[0][2] + u * P[1][2] + v * P[2][2]]); }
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
