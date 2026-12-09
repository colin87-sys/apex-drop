// PEAK PARK AAA look: the shared lighting function and the near shadow target options (PLAN.md 2.3; owner: WP1).
// GLSL_PEAK_LIGHT needs the SHARED uniforms uSunDir, uSunCol, uSkyAmb, uGndAmb, uSssCol (shaderLib.js; values from tables/sky.js RIG, linear RGB).
// WP0: a working v0 of the function; nothing calls it yet. WP2 (snow), WP5b (props) and the mountains (WP1) include it.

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

/** Extra options for shadows.js createNearShadow (WP1 adds R8 colour + 16-bit depth). WP0: {} (today's RGBA8 + 32-bit depth). */
export function peakShadowOpts(/* { tier, rig } */) { return {}; }
