// PEAK PARK AAA look: the shared lighting function and the near shadow target options (PLAN.md 2.3; owner: WP1).
// GLSL_PEAK_LIGHT needs the SHARED uniforms uSunDir, uSunCol, uSkyAmb, uGndAmb, uSssCol (shaderLib.js; values from tables/sky.js RIG, linear RGB).
// WP2 (snow), WP5b (props) and the mountains (WP1) include it. The rig numbers (tables/sky.js RIG) are tuned with this body and the grade's knee 0.70.
import * as THREE from 'three';

/** `vec3 jjPeakLight(vec3 albedo, vec3 N, vec3 V, float shadow, float ao, float sss, float gloss)`: linear radiance. shadow 1 lit / 0 shade; ao 0..1;
 *  sss 0..1 (how much blue subsurface fills the shade: snow 1, rock 0); gloss 0..1 (broad Blinn lobe and Fresnel sheen). */
export const GLSL_PEAK_LIGHT = /* glsl */ `
uniform vec3 uSunCol, uSkyAmb, uGndAmb, uSssCol;
vec3 jjPeakLight(vec3 albedo, vec3 N, vec3 V, float shadow, float ao, float sss, float gloss) {
  float ndl = dot(N, uSunDir);
  float wrap = clamp((ndl + 0.2) / 1.2, 0.0, 1.0);
  vec3 amb = mix(uGndAmb, uSkyAmb, N.y * 0.5 + 0.5) * ao;
  vec3 col = albedo * (uSunCol * wrap * shadow + amb);
  col += uSssCol * sss * (1.0 - shadow * wrap) * ao;
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), mix(8.0, 48.0, gloss)) * gloss * 0.25;
  float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0) * gloss * 0.2;
  return col + uSunCol * spec * shadow * step(0.0, ndl) + uSkyAmb * fres;
}`;

/** Extra options for shadows.js createNearShadow: { colour: 'r8' | 'rgba8', depthBits: 16 | 32 } from LOOK.aaa.rig.shadow (tables/sky.js SHADOW). */
export function peakShadowOpts({ rig } = {}) {
  const s = rig?.shadow;
  return s ? { colour: s.colour, depthBits: s.depthBits } : {};
}

/** A Peak texture by name (public/assets/peak/<name>.png) with loadPeakTexture's options ({ colour, repeat, anisotropy, fallback }): a THREE.Texture at once,
 *  holding a 1 x 1 canvas of `fallback` until the PNG arrives (no program changes when it does). `onLoad(tex)` runs when the image is in; a missing file
 *  keeps the fallback. WP1 stand-in until WP5a's loadPeakTexture (peak/textures.js) fetches (KTX2 with PNG fallback): swap the call there at integration. */
const texCache = new Map();
export function peakTexture(name, opts = {}, onLoad = null) {
  if (texCache.has(name)) { const t = texCache.get(name); if (onLoad) { if (t.userData.loaded) onLoad(t); else t.userData.waiting.push(onLoad); } return t; }
  const f = opts.fallback || [255, 255, 255, 255];
  let img = null;
  if (typeof document !== 'undefined') {
    img = document.createElement('canvas'); img.width = img.height = 1;
    const g = img.getContext('2d'); g.fillStyle = `rgba(${f[0]},${f[1]},${f[2]},${(f[3] ?? 255) / 255})`; g.fillRect(0, 0, 1, 1);
  }
  const t = new THREE.Texture(img);
  t.name = `peak:${name}`;
  if (opts.colour) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = opts.anisotropy || 1;
  t.userData = { loaded: false, waiting: onLoad ? [onLoad] : [] };
  t.needsUpdate = !!img;
  texCache.set(name, t);
  if (typeof Image !== 'undefined') {
    new THREE.ImageLoader().load(`${import.meta.env?.BASE_URL ?? '/'}assets/peak/${name}.png`, (im) => {
      t.image = im; t.needsUpdate = true; t.userData.loaded = true;
      for (const cb of t.userData.waiting.splice(0)) cb(t);
    }, undefined, () => { /* missing: the fallback stays */ });
  }
  return t;
}
