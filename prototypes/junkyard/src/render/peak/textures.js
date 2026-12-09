// PEAK PARK AAA look: texture loading (PLAN.md 3.1; owner: WP5a): KTX2 via KTX2Loader with a PNG/WebP fallback (3 s timeout, ?ktx2=0).
import * as THREE from 'three';

const cache = new Map();
/** A texture for `name` (public/assets/peak/<name>.{ktx2,png,webp}) returned at once as a 1 x 1 placeholder whose image is swapped when it loads, so
 *  no program is compiled after the start (PLAN.md 3.4). opts: { colour: bool (sRGB), repeat: bool, anisotropy, fallback: [r, g, b, a] (0..255) }.
 *  WP0: the placeholder only (nothing is fetched). */
export function loadPeakTexture(name, opts = {}) {
  if (cache.has(name)) return cache.get(name);
  const t = new THREE.DataTexture(new Uint8Array(opts.fallback || [255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  t.name = `peak:${name}`;
  if (opts.colour) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  cache.set(name, t);
  return t;
}

/** Start loading every texture registered so far and upload them (renderer.initTexture) before the first frame; resolves when done or timed out.
 *  lookScene.js awaits it. WP0: resolves at once. */
export async function preloadPeakTextures(renderer) { void renderer; }
