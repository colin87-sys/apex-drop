// PEAK PARK AAA look: the powder depth under a point (PLAN.md 2.8), shared by the deep-snow filter (WP3) and the spray planner (WP4). Pure.
// The rule is the game's own (src/park/layout/threelines/surfaceMap.js: groomed where the map's R >= 0.49, rock where G > 0.3, else deep snow; a built
// shape (kicker, stamp, pad) is groomed, as in terrain.js surfaceAt), with the look's soft edges (tables/snow.js SNOW.surface): the same ramps the snow
// shader draws (snowMaterial.js), so the rider sinks, digs a trench and throws powder exactly where the snow looks like powder.
import { SURFACE_MAP } from '../../park/layout.js';
import { shapesAt } from '../../park/terrain.js';
import { SNOW } from './tables/snow.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tmp = [0, 0];

/** The ramps' ends on the surface map's two channels: groomed 0 at g0 and 1 at g1; rock 0 at r0 and 1 at r1 (the game's thresholds: SURFACE_MAP's
 *  GROOMED 0.49 and ROCK 0.3). The snow shader compiles the same numbers in. */
export function surfaceRamps(map = SURFACE_MAP) {
  const g = map?.GROOMED ?? 0.49, r = map?.ROCK ?? 0.3, S = SNOW.surface;
  return { g0: g - S.soft, g1: g + S.over, r0: r - S.rockSoft, r1: r + S.rockSoft, groomed: g, rock: r };
}
const R = surfaceRamps();

/** { powder, groomed, rock } in 0..1 at (px, pz) (park m); powder + groomed = 1, rock a separate weight (0 on a built shape). Writes into and returns
 *  `out`. A map without a surface map is groomed everywhere. */
export function powderAt(px, pz, out = { powder: 0, groomed: 1, rock: 0 }) {
  if (!SURFACE_MAP) { out.powder = 0; out.groomed = 1; out.rock = 0; return out; }
  const built = shapesAt(px, pz) > 0.05 ? 1 : 0;
  SURFACE_MAP.at(px, pz, tmp);
  const g = Math.max(ss(R.g0, R.g1, tmp[0]), built);
  out.groomed = g; out.powder = 1 - g; out.rock = ss(R.r0, R.r1, tmp[1]) * (1 - built);
  return out;
}
