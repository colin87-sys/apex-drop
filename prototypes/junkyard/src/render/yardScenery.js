// Yard look pass (map 1): RENDER-ONLY tree stands on the flanks, outside the hard edges (terrain.js limitsAt) plus CLEAR m, so the ride is framed
// by trees as in the reference footage. Nothing in src/sim or src/park reads this file: no collider, no layout list, no autopilot input. The rider
// cannot reach them (the edges are hard walls). Deterministic (seeded); render/trees.js adds them to its instanced firs and birches when the look
// profile asks (look.js YARD_LOOK.edgeTrees). `?scenery=0` leaves them out.
import { rng, hash } from '../park/scatter.js';
import { groundAt, limitsAt } from '../park/terrain.js';

export const YARD_EDGE = {
  CLEAR: 10, // m outside the hard edge
  STANDS: 70, PER_STAND: [8, 20], STAND_R: 14, SPACING: 3.4,
  PZ: [30, 2300], OUT: 110, // along the hill; how far past CLEAR a stand centre can sit
  MAX_SLOPE: 0.75, // rise over run: none on the cut walls
  FIR_SCALE: 1.8, BIRCH_SCALE: 1.5, VARIATION: 0.18,
};

/** [{ px, pz, kind: 'fir' | 'birch', scale, rot, solid: false }] */
export function plantYardEdgeTrees(avoid = []) {
  const E = YARD_EDGE, r = rng(hash('YARD-EDGE-TREES')), lim = [0, 0], out = [];
  const slope = (px, pz) => Math.hypot(groundAt(px + 2, pz) - groundAt(px - 2, pz), groundAt(px, pz + 2) - groundAt(px, pz - 2)) / 4;
  const outside = (px, pz) => {
    for (const dz of [-8, 0, 8]) { limitsAt(pz + dz, lim); if (px > lim[0] - E.CLEAR && px < lim[1] + E.CLEAR) return false; }
    return true;
  };
  const ok = (px, pz) => {
    if (pz < E.PZ[0] - 40 || pz > E.PZ[1] + 40 || Math.abs(px) > 480) return false;
    if (!outside(px, pz) || slope(px, pz) > E.MAX_SLOPE) return false;
    for (const t of avoid) if (Math.abs(t.pz - pz) < 4 && Math.hypot(t.px - px, t.pz - pz) < 4) return false;
    for (const t of out) if (Math.abs(t.pz - pz) < E.SPACING && Math.hypot(t.px - px, t.pz - pz) < E.SPACING) return false;
    return true;
  };
  for (let s = 0; s < E.STANDS; s++) {
    const side = r() < 0.5 ? -1 : 1, cz = E.PZ[0] + r() * (E.PZ[1] - E.PZ[0]);
    limitsAt(cz, lim);
    const off = E.CLEAR + 6 + E.OUT * Math.pow(r(), 1.6), cx = side < 0 ? lim[0] - off : lim[1] + off;
    const want = E.PER_STAND[0] + Math.round(r() * (E.PER_STAND[1] - E.PER_STAND[0])), firStand = r() < 0.75; // mostly firs: a far birch draws as a pale card
    for (let i = 0, n = 0; n < want && i < want * 12; i++) {
      const a = r() * Math.PI * 2, d = E.STAND_R * Math.sqrt(r()), px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
      if (!ok(px, pz)) continue;
      const kind = r() < (firStand ? 0.92 : 0.55) ? 'fir' : 'birch', base = kind === 'fir' ? E.FIR_SCALE : E.BIRCH_SCALE;
      out.push({ px: +px.toFixed(2), pz: +pz.toFixed(2), kind, scale: +(base * (1 - E.VARIATION + 2 * E.VARIATION * r())).toFixed(2), rot: +(r() * Math.PI * 2).toFixed(3), solid: false });
      n++;
    }
  }
  return out;
}
