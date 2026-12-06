// The glacier PLAY LAYER: assists on top of the faithful map, as data. Read by the shared systems as `PARAMS.play` (sim/rider.js, sim/predict.js); map 1 has none.
// Nothing here moves, resizes or alters a feature or the terrain, and no collision code is glacier-specific: these are the engine's own assist mechanisms
// (hop-on, line magnets, the air rail lock and magnet, the edge guide) given wider windows on this map. GLACIER.PLAY_ASSIST (env JJ_GLACIER_PLAY=0) turns it off.
const DEG = Math.PI / 180;

/** The playable region (tools/glacier/play-region.mjs, MARGIN 60 m): every feature, run line (A to E, fall, sbx), gate pole and the lift stations, plus 60 m. Outside it is
 *  dead space (no feature within 60 m, on no route; 30% of the band). Keys are (pz, left px, right px), linear between. The band of LIMIT_KEYS (the faithful bounds) is untouched. */
export const REGION = {
  pz: [-130, -70, -10, 50, 110, 170, 230, 290, 350, 410, 470, 530, 590, 615.3, 650, 710, 770, 830, 890, 950, 1010, 1070, 1130, 1190, 1250, 1310, 1370, 1430, 1490, 1550, 1610, 1660.6, 1670, 1730, 1740],
  left: [-182, -182, -182, -182, -280, -293, -304, -309, -343, -348, -365, -365, -443, -443, -443, -443, -443, -443, -443, -428, -417, -361, -343, -654, -654, -654, -740, -740, -740, -740, -740, -740, -708, -501, -466],
  right: [70, 70, 70, 70, 70, 241, 297, 328, 340, 340, 340, 340, 340, 340, 340, 340, 333, 307, 298, 298, 298, 298, 262, 262, 270, 270, 273, 273, 273, 273, 273, 273, 273, 63, 63],
};
/** The region's edge at pz (linear between keys): [left, right]. */
export function regionAt(z, out = [0, 0]) {
  const k = REGION.pz, n = k.length;
  if (z <= k[0]) { out[0] = REGION.left[0]; out[1] = REGION.right[0]; return out; }
  if (z >= k[n - 1]) { out[0] = REGION.left[n - 1]; out[1] = REGION.right[n - 1]; return out; }
  let i = 0;
  while (i + 2 < n && z > k[i + 1]) i++;
  const t = (z - k[i]) / (k[i + 1] - k[i]);
  out[0] = REGION.left[i] + (REGION.left[i + 1] - REGION.left[i]) * t; out[1] = REGION.right[i] + (REGION.right[i + 1] - REGION.right[i]) * t;
  return out;
}
/** The boundary as fence data: { id, posts: [[px, pz]...] (every `step` m along the edge), signs: [[px, pz, yaw]...] (a NO RUN board every `signEvery` m, facing the playable side) }. */
export function regionFences(step = 4.5, signEvery = 150) {
  const out = [];
  for (const side of ['left', 'right']) {
    const posts = [], signs = [], k = REGION.pz, v = REGION[side];
    let acc = 0, next = signEvery / 2;
    for (let i = 0; i + 1 < k.length; i++) {
      const dx = v[i + 1] - v[i], dz = k[i + 1] - k[i], len = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(len / step));
      for (let j = (i ? 1 : 0); j <= n; j++) {
        const t = j / n, x = v[i] + dx * t, z = k[i] + dz * t;
        posts.push([+x.toFixed(2), +z.toFixed(2)]);
        const arc = acc + len * t;
        if (arc >= next) { next += signEvery; const inward = side === 'left' ? 1 : -1; signs.push([+x.toFixed(2), +z.toFixed(2), Math.atan2(inward * dz, -inward * dx)]); }
      }
      acc += len;
    }
    out.push({ id: `PLAY-FENCE-${side}`, posts, signs });
  }
  // the top and the bottom close the polygon
  for (const [id, i] of [['top', 0], ['bottom', REGION.pz.length - 1]]) {
    const z = REGION.pz[i], x0 = REGION.left[i], x1 = REGION.right[i], n = Math.max(1, Math.ceil((x1 - x0) / step)), posts = [];
    for (let j = 0; j <= n; j++) posts.push([+(x0 + (x1 - x0) * j / n).toFixed(2), z]);
    out.push({ id: `PLAY-FENCE-${id}`, posts, signs: [] });
  }
  return out;
}

/** D20: the START. The lift top station is at the map origin (0, 0; ground 0.1 m) on a shelf under the summit; the ridge above it rises to a crest 30 m higher at (-30, -115) (the
 *  ground's own height, nothing built or moved). The rider spawns on the crest, facing down the fall line, and the START ROW (a gate line across the ridge, drawn by render/props/glacier.js
 *  startGate) spans from the right shoulder (-100) to the left (+20): every line is reachable from any x on it by steering. `respawns`: the two shoulders and the lift-top shelf,
 *  facing the line starts; the nearest to a crashed rider is used (rider.respawn), so a rider who falls on the right comes back on the right. No feature or terrain is changed. */
export const START = {
  px: -30, pz: -112, heading: 0, // the spawn: centred on the row, on the crest
  row: { pz: -100, px0: -100, px1: 20 },
  respawns: [[-95, -101, -0.35], [-5, -96, 0.4]],
};

/** Rails that run across the slope (their axis 60 degrees or more from the fall line, or entered against it): the rider meets them from the side, so hop and lock accept travel up to 100 degrees from the rail. */
const CROSS = ['MR24', 'XR3', 'LR39', 'LR33', 'LR16', 'LR5', 'LR45', 'LR1', 'MR25', 'LR44', 'LR28'];

import { ASSIST } from '../real/play.js';

export const PLAY = {
  ...ASSIST,
  /** The soft guide at the region's edge (rider.edgeAssist): the heading eases back inside from `range` m before the edge, to full steer at it, as at the hard edges. The fence
   *  (regionFences, drawn by render/props/glacier.js) stands on the same line. Nothing is solid and nothing is removed. */
  region: { range: 18, REGION },
  regionAt, // (the same edges, for the guide)
  fences: regionFences(4.5, 150).map((f) => ({ ...f, H: 1.5 })),
  /** Per-feature overrides, by feature id: { hop: { side, angle, range }, lock: { side, above, below }, magnet: { cone, align } }. */
  features: {
    UR6: { hop: { range: 16 } },
    ...Object.fromEntries(CROSS.map((id) => [id, { hop: { angle: 100 * DEG }, lock: { angle: 100 * DEG } }])),
  },
};
