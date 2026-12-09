// PEAK PARK AAA look: the powder depth under a point (PLAN.md 2.8), shared by the deep-snow filter (WP3) and the spray planner (WP4). Pure.
// The weights are the snow shader's (snow.js: grm = smoothstep(0.40, 0.58, groomed), rockW = smoothstep(0.24, 0.42, rock)) on Shredders' surface map
// (SURFACE_MAP.at, bilinear), without the shader's noise jitter; a built shape (kicker, stamp, pad) is groomed, as in terrain.js surfaceAt.
import { SURFACE_MAP } from '../../park/layout.js';
import { shapesAt } from '../../park/terrain.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tmp = [0, 0];

/** { powder, groomed, rock } in 0..1 at (px, pz) (park m); powder + groomed = 1, rock a separate weight (0 on a built shape). Writes into and returns
 *  `out`. A map without a surface map is groomed everywhere. */
export function powderAt(px, pz, out = { powder: 0, groomed: 1, rock: 0 }) {
  if (!SURFACE_MAP) { out.powder = 0; out.groomed = 1; out.rock = 0; return out; }
  const built = shapesAt(px, pz) > 0.05 ? 1 : 0;
  SURFACE_MAP.at(px, pz, tmp);
  const g = Math.max(ss(0.40, 0.58, tmp[0]), built);
  out.groomed = g; out.powder = 1 - g; out.rock = ss(0.24, 0.42, tmp[1]) * (1 - built);
  return out;
}
