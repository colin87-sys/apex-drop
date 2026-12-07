// The south cliff guard (backcountry-flow S1): ground steeper than 45 degrees whose fall bearing (world, degrees from north) is 140..230, i.e. the cliff into the next valley.
// The playable region's left edge must stay at least 15 m from it. Needs process.env.JJ_MAP = 'glacier' before import.
const { baseAt } = await import('../../src/park/terrain.js');
const { mapToWorld } = await import('../../src/park/heightfield.js');
const E = 2;
/** { slope (deg), bearing (world degrees 0..360 of the downhill direction) } at a map point. */
export function fallInfo(px, pz) {
  const gx = (baseAt(px + E, pz) - baseAt(px - E, pz)) / (2 * E), gz = (baseAt(px, pz + E) - baseAt(px, pz - E)) / (2 * E), l = Math.hypot(gx, gz) || 1;
  const a = mapToWorld(px, pz), b = mapToWorld(px - (gx / l) * 5, pz - (gz / l) * 5);
  const A = Array.isArray(a) ? a : [a.x, a.z], B = Array.isArray(b) ? b : [b.x, b.z];
  let br = (Math.atan2(B[0] - A[0], B[1] - A[1]) * 180) / Math.PI; if (br < 0) br += 360;
  return { slope: (Math.atan(l) * 180) / Math.PI, bearing: br };
}
export const isCliff = (px, pz) => { const f = fallInfo(px, pz); return f.slope > 45 && f.bearing >= 140 && f.bearing <= 230; };
/** Distance (m) from (px, pz) to the nearest cliff cell within `r` m (cells on a 3 m grid), or Infinity. */
export function cliffDistance(px, pz, r = 15) {
  let best = Infinity;
  for (let dx = -r; dx <= r; dx += 3) for (let dz = -r; dz <= r; dz += 3) { const d = Math.hypot(dx, dz); if (d <= r && d < best && isCliff(px + dx, pz + dz)) best = d; }
  return best;
}
