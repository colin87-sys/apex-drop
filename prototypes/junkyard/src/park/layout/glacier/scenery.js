// Glacier look PR 8: SCENERY trees. Frosted firs and birches planted only OUTSIDE the playable region (play.js regionAt) plus 6 m, on both sides of it, to give the park its scale.
// RENDER ONLY: this list is not part of FOREST, no collider or sim code reads it (src/park/colliders.js never imports this file), and every record has solid:false. Nothing here can touch gameplay.
// Planted deterministically (seeded scatter rng) in stands, mostly close to the edge, on ground that is not too steep. render/trees.js adds them to the instanced meshes.
import { rng, hash } from '../../scatter.js';
import { regionAt } from './play.js';

export const EDGE = {
  CLEAR: 6, // m outside the region edge
  STANDS: 84, PER_STAND: [10, 22], STAND_R: 13, SPACING: 3.2,
  PZ: [60, 1700], OUT: [0, 120], // along the hill; how far past CLEAR a stand can sit
  PX: [-740, 480], // inside the terrain tiles
  MAX_SLOPE: 0.6, // rise over run: no trees on the cliffs
  FIR: 0.68, FIR_SCALE: 1.9, BIRCH_SCALE: 1.4, VARIATION: 0.15,
};

/** Plant the scenery. groundAt(px, pz) -> y. Returns [{ px, pz, kind: 'fir' | 'birch', scale, rot, solid: false }], deterministic. */
export function plantEdgeTrees(groundAt, avoid = []) {
  const r = rng(hash('GLACIER-EDGE-TREES')), reg = [0, 0], out = [];
  const slope = (px, pz) => Math.hypot(groundAt(px + 2, pz) - groundAt(px - 2, pz), groundAt(px, pz + 2) - groundAt(px, pz - 2)) / 4;
  const ok = (px, pz) => {
    if (px < EDGE.PX[0] || px > EDGE.PX[1] || pz < EDGE.PZ[0] || pz > EDGE.PZ[1]) return false;
    regionAt(pz, reg);
    if (px > reg[0] - EDGE.CLEAR && px < reg[1] + EDGE.CLEAR) return false; // the playable region and its 6 m margin
    // the region edge is linear between keys, so also test a short way up and down the hill (a tree 6 m out sideways may sit inside it a few metres along)
    for (const dz of [-6, 6]) { regionAt(pz + dz, reg); if (px > reg[0] - EDGE.CLEAR + 2 && px < reg[1] + EDGE.CLEAR - 2) return false; }
    if (slope(px, pz) > EDGE.MAX_SLOPE) return false;
    for (const t of avoid) if (Math.abs(t.pz - pz) < 5 && Math.hypot(t.px - px, t.pz - pz) < 5) return false;
    for (const t of out) if (Math.abs(t.pz - pz) < EDGE.SPACING && Math.hypot(t.px - px, t.pz - pz) < EDGE.SPACING) return false;
    return true;
  };
  for (let s = 0; s < EDGE.STANDS; s++) {
    const side = r() < 0.5 ? -1 : 1, cz = EDGE.PZ[0] + r() * (EDGE.PZ[1] - EDGE.PZ[0]);
    regionAt(cz, reg);
    const off = EDGE.CLEAR + 4 + (EDGE.OUT[1] - EDGE.OUT[0]) * Math.pow(r(), 1.7) + EDGE.OUT[0];
    const cx = side < 0 ? reg[0] - off : reg[1] + off;
    const want = EDGE.PER_STAND[0] + Math.round(r() * (EDGE.PER_STAND[1] - EDGE.PER_STAND[0])), fir = r() < 0.8; // most stands are mostly fir, a few mostly birch
    for (let i = 0, n = 0; n < want && i < want * 12; i++) {
      const a = r() * Math.PI * 2, d = EDGE.STAND_R * Math.sqrt(r()), px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
      if (!ok(px, pz)) continue;
      const kind = r() < (fir ? EDGE.FIR + 0.2 : 0.25) ? 'fir' : 'birch', base = kind === 'fir' ? EDGE.FIR_SCALE : EDGE.BIRCH_SCALE;
      out.push({ px: +px.toFixed(2), pz: +pz.toFixed(2), kind, scale: +(base * (1 - EDGE.VARIATION + 2 * EDGE.VARIATION * r())).toFixed(2), rot: +(r() * Math.PI * 2).toFixed(3), solid: false });
      n++;
    }
  }
  return out;
}
