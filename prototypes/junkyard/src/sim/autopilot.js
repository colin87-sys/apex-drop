// The autopilot: a scripted rider that follows one of the park's suggested lines with steer input only, the
// way a person would with a finger. Used by tests, the screenshots, the title screen and an idle player.
// Pure: no three.js, no DOM.
import { LINES } from '../park/layout.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/**
 * createAutopilot({ line, lookAhead, gain }) -> { input(rider) -> { steer, pop }, line }
 * Steers toward the point `lookAhead` metres further along the line than the rider's projection onto it.
 */
export function createAutopilot({ line = 'centre', lookAhead = 10, gain = 2.0, pops = null } = {}) {
  const pts = typeof line === 'string' ? LINES[line] : line;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];

  function project(x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1);
      const d = Math.hypot(ax + vx * t - x, az + vz * t - z);
      if (d < bd) { bd = d; best = cum[i] + t * Math.sqrt(L2); }
    }
    return { s: best, d: bd };
  }
  function pointAt(s) {
    s = clamp(s, 0, total);
    let i = 0;
    while (i + 2 < cum.length && cum[i + 1] < s) i++;
    const t = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1);
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
  }

  return {
    line: pts,
    total,
    progress(r) { return project(r.x, r.z).s / total; },
    input(r) {
      const { s } = project(r.x, r.z);
      const [tx, tz] = pointAt(s + lookAhead);
      const err = wrap(Math.atan2(tx - r.x, tz - r.z) - r.heading);
      const steer = r.mode === 'AIR' ? clamp(err * gain * 0.5, -1, 1) : clamp(err * gain, -1, 1);
      // optional scripted pops: a function of the rider (step 5 uses it for gold-zone taps)
      const pop = pops ? !!pops(r) : false;
      return { steer, pop };
    },
  };
}
