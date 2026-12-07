// FROZEN WOOD: the 7,379 tree obstacles (spec obstacles.TREE, DERIVED from the vegetation storage): solid capsules, layer 0, collide with the rider. Decoded from data/trees.js
// (float32 rows of world coordinates) into the map frame. Pure.
import { TREE_CAPS, TREE_ITEM, TREE_ZONE, TREE_ITEMS, TREE_ZONES, TREE_N, TREES_SHA } from './data/trees.js';
import { inflateZlib } from '../../inflate.js';
import { worldToMap, HF } from '../../heightfield.js';

const bytes = (b64, n) => { const bin = atob(b64), z = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i); return new Uint8Array(inflateZlib(z, n)); };
export { TREE_N, TREES_SHA, TREE_ITEMS, TREE_ZONES };
/** The decoded trees: { n, w: Float32Array (n x 7 world rows), item: Uint8Array, zone: Uint8Array }. */
export function decodeTrees() {
  const w = new Float32Array(bytes(TREE_CAPS, TREE_N * 28).buffer);
  return { n: TREE_N, w, item: bytes(TREE_ITEM, TREE_N), zone: bytes(TREE_ZONE, TREE_N) };
}
/** Tree capsules in the map frame: { a: [px, py, pz], b, r } per tree as flat Float64Array rows [ax, ay, az, bx, by, bz, r] (py relative to the frame's y0), and the same SOLIDS3D entries. */
export function treeSolids(T = decodeTrees()) {
  const rows = new Float64Array(T.n * 7), out = [], t = [0, 0];
  for (let i = 0; i < T.n; i++) {
    const w = T.w, o = i * 7;
    worldToMap(w[o], w[o + 2], t); rows[o] = t[0]; rows[o + 2] = t[1]; rows[o + 1] = w[o + 1] - HF.y0;
    worldToMap(w[o + 3], w[o + 5], t); rows[o + 3] = t[0]; rows[o + 5] = t[1]; rows[o + 4] = w[o + 4] - HF.y0; rows[o + 6] = w[o + 6];
    out.push({ id: `TREE-${i}`, name: 'Tree', cls: 'solid', body: { shape: 'capsule', a: [rows[o], rows[o + 1], rows[o + 2]], b: [rows[o + 3], rows[o + 4], rows[o + 5]], r: rows[o + 6] }, extra: { group: 'TREES' } });
  }
  return { rows, solids: out };
}
