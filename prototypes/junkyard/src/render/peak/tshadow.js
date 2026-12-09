// PEAK PARK AAA look: the terrain shadow baked offline at 1.5 m (PLAN.md 2.3; owner: WP2, tools/peakpark/bake-tshadow.mjs).

/** Load the baked terrain shadow. rect: { x0, z0, x1, z1 } (park m); sun: [x, y, z] (park axes, toward the sun).
 *  Resolves to { data: Uint8Array (R8, metres of shadow ceiling / 16 * 255), nx, nz, cell } when the file's header matches rect and sun, else null
 *  (lookScene.js then computes the shadow at run time as today). WP0: null. */
export async function loadPeakTShadow(/* { rect, sun, url } */) { return null; }
