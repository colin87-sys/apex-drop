// FROZEN WOOD F1: the records' side of the take-off fit and its test. Loads the map's modules with JJ_MAP=frozenwood and gives, per take-off record, the spec's seed, the first ground
// collider's triangles within 40 m (world axes, Float64) and the "other colliders' tops" lookup that H needs. Used by takeoffs-frozenwood.mjs and tests/frozenTakeoffs.test.mjs.
process.env.JJ_MAP = 'frozenwood';
const { FEATURES } = await import('../../src/park/layout/frozenwood/data/features.real.js');
const B = await import('../../src/park/layout/frozenwood/build.js');
const H = await import('../../src/park/heightfield.js');
const { prepTris, triTop } = await import('./takeoff-measure.mjs');
export { FEATURES, B, H };
export const Y0 = H.HF.y0;
const tmp = [0, 0];
export const frame = { ex: [H.HF.r[0], H.HF.r[1]], ez: [H.HF.u[0], H.HF.u[1]] };
export const toWorldTri = (t) => { const o = new Float64Array(t.length); for (let i = 0; i < t.length; i += 3) { H.mapToWorld(t[i], t[i + 2], tmp); o[i] = tmp[0]; o[i + 1] = t[i + 1] + Y0; o[i + 2] = tmp[1]; } return o; };
export const terrainW = (x, z) => { H.worldToMap(x, z, tmp); return H.hfAt(tmp[0], tmp[1]) + Y0; };
export const TAKEOFF = new Set(['PK', 'AJ', 'HIP', 'GAP', 'SPINE']);
export const isTakeoff = (r) => TAKEOFF.has(r.cls) && r.takeoff?.launch_point_map && r.status !== 'duplicate' && r.status !== 'no_collider' && r.grade !== 'NOT AVAILABLE';

// every other live collider with a top: bounding box + prepared triangles (built lazily) or an analytic sphere
const all = [];
for (const r of FEATURES) for (const p of B.expandParts(r.parts)) {
  if (p.role === 'visual' || p.is_trigger || p.shape === 'capsule' || p.shape === 'none') continue;
  all.push({ rec: r.id, p });
}
const boxes = new Map();
function boxOf(row) {
  if (boxes.has(row)) return boxes.get(row);
  const p = row.p; let b;
  if (p.shape === 'sphere') { const s = p.sphere, c = s.world_center, R = s.world_radius; b = { sphere: { c, R }, lo: [c[0] - R, c[2] - R], hi: [c[0] + R, c[2] + R] }; }
  else {
    const t = B.topTriangles(p); if (!t) { boxes.set(row, null); return null; }
    const w = toWorldTri(t); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < w.length; i += 3) { x0 = Math.min(x0, w[i]); x1 = Math.max(x1, w[i]); z0 = Math.min(z0, w[i + 2]); z1 = Math.max(z1, w[i + 2]); }
    b = { w, lo: [x0, z0], hi: [x1, z1] };
  }
  boxes.set(row, b); return b;
}
/** What the measure of a take-off record reads: { seed, V (prepared ground triangles), near (the raw ones), others(x, z, yMax) } (null for a record without a ground collider). */
export function recordInputs(r) {
  const gp = B.expandParts(r.parts).find((p) => p.role === 'ground'); if (!gp) return null;
  const t = r.takeoff, lp = t.launch_point_map, w0 = H.mapToWorld(lp[0], lp[1], [0, 0]);
  const seed = { c: [w0[0], w0[1]], rot: B.rotOf(r.heading_deg), W: t.lip_width_m };
  const gw = toWorldTri(B.topTriangles(gp)), near = [];
  for (let i = 0; i < gw.length; i += 9) { const cx = (gw[i] + gw[i + 3] + gw[i + 6]) / 3, cz = (gw[i + 2] + gw[i + 5] + gw[i + 8]) / 3; if (Math.hypot(cx - seed.c[0], cz - seed.c[1]) < 40) for (let k = 0; k < 9; k++) near.push(gw[i + k]); }
  const V = prepTris(Float64Array.from(near));
  const cand = all.filter((o) => o.p !== gp && (() => { const b = boxOf(o); return b && b.lo[0] <= seed.c[0] + 10 && b.hi[0] >= seed.c[0] - 10 && b.lo[1] <= seed.c[1] + 10 && b.hi[1] >= seed.c[1] - 10; })());
  const others = (x, z, ymax) => {
    let best = NaN;
    for (const o of cand) {
      const b = boxOf(o); let y = NaN;
      if (b.sphere) { const d2 = (x - b.sphere.c[0]) ** 2 + (z - b.sphere.c[2]) ** 2; if (d2 <= b.sphere.R ** 2) y = b.sphere.c[1] + Math.sqrt(b.sphere.R ** 2 - d2); }
      else { if (!b.prep) b.prep = prepTris(b.w); y = triTop(b.prep, x, z); }
      if (!Number.isNaN(y) && y < ymax && !(y <= best)) best = y;
    }
    return best;
  };
  return { seed, V, near, others };
}
