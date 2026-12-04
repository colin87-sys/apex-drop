// Kicker cluster seams (FABLE-FEATURE-PLAN 3.1, "Render"): where two members of a cluster meet, the snow is a vertical
// step from the lower face to the taller one (terrain.js gives a seam edge no side fall). The snow tiles sample on a
// 1 m grid (0.5 m where split), so the step draws as a slope up to half a metre wide on the lower side; the render
// covers it with a thin side wall (render/props/mainline.js), the video's side walls between ramps. This lists them.
// Pure: no three.js.
import { kickerSpan } from './layout.js';
import { snowAt } from './terrain.js';

const STEP = 0.5; // m along the seam
const MIN_STEP = 0.05; // m: a seam lower than this is no wall

/**
 * The seam walls of every cluster in `kickers`: [{ cluster, x, pts: [[pz, top, bottom, side]...] }], one entry per
 * run of a seam where the two sides differ by MIN_STEP or more. `x` is the seam's px (a whole metre), `top` and
 * `bottom` the snow just either side, `side` the sign of px toward the lower side.
 */
export function seamWalls(kickers) {
  const by = {};
  for (const k of kickers) if (k.cluster) (by[k.cluster] ||= []).push(k);
  const out = [];
  for (const [id, ms] of Object.entries(by)) {
    ms.sort((a, b) => a.slot - b.slot);
    for (let i = 0; i + 1 < ms.length; i++) {
      const a = ms[i], b = ms[i + 1], x = a.e1;
      const sa = kickerSpan(a), sb = kickerSpan(b);
      const z0 = Math.min(sa.z0, sb.z0), z1 = Math.max(sa.z1, sb.z1);
      let run = null;
      for (let z = z0; z <= z1 + 1e-9; z += STEP) {
        const l = snowAt(x - 0.05, z), r = snowAt(x + 0.05, z);
        if (Math.abs(l - r) >= MIN_STEP) {
          (run ||= { cluster: id, x, pts: [] }).pts.push([z, Math.max(l, r), Math.min(l, r), l > r ? 1 : -1]);
        } else if (run) { if (run.pts.length > 1) out.push(run); run = null; }
      }
      if (run && run.pts.length > 1) out.push(run);
    }
  }
  return out;
}
