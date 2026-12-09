// Shared GLSL and the shared lighting uniforms for every custom material (snow, junk, outline, sky).
// Colours go into uniforms as THREE.Color (linear); shaders output through three's colour-space conversion,
// with no tone mapping, so the plan's palette shows as written.
import * as THREE from 'three';
import { PALETTE, LIGHT, PAINT } from '../config.js';
import { rockUniforms, LOOK } from './look.js'; // (first: it edits PALETTE and LIGHT for a map with a look profile before the uniforms below read them)
import { gradeGLSL } from './peak/grade.js';

/** Bonk wobble slots (builder.js WOBBLE_IDS: the park's eight, then the world objects'). */
export const WOBBLE_SLOTS = 48;

/** Sun direction in world space (unit, toward the sun): 22 degrees up, 25 degrees left of downhill. */
export function sunDirection(out = new THREE.Vector3()) {
  const e = LIGHT.SUN_ELEVATION, a = LIGHT.SUN_AZIMUTH;
  // downhill is world -z; the rider's left (facing downhill) is world -x
  return out.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}

const C = (hex) => new THREE.Color(hex);

/** One object shared by every material, so the shadow map and sun are set in one place. */
export const SHARED = {
  uSunDir: { value: sunDirection() },
  uSnowSun: { value: C(PALETTE.snowSun) },
  uSnowAway: { value: C(PALETTE.snowAway) },
  uSnowShadow: { value: C(PALETTE.snowShadow) },
  uInk: { value: C(PALETTE.ink) },
  uRust: { value: C(PALETTE.rust) },
  uHaze: { value: C(PALETTE.haze) },
  uShadowMap: { value: null },
  uShadowMatrix: { value: new THREE.Matrix4() },
  uShadowTexel: { value: new THREE.Vector2(1 / 2048, 1 / 2048) },
  uShadowOn: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uPixelRatio: { value: 1 },
  uTime: { value: 0 },
  uSparkle: { value: 1 },
  // bonk wobble: per target the pivot (xyz, world) and the tilt angle (w, radians, about world z)
  uWobble: { value: Array.from({ length: WOBBLE_SLOTS }, () => new THREE.Vector4(0, 0, 0, 0)) }, // xyz pivot, w angle (Vector4 defaults w to 1)
  // the ground map (src/render/tracks.js; look plan L1): R groove, G paint field, B colour slot
  uGround: { value: null },
  uGroundOn: { value: 0 },
  uGroundRect: { value: new THREE.Vector4(0, 0, 1 / 112.64, 6 / 112.64) }, // origin pz, origin px, 1 / span, edge fade (uv)
  uTrackTint: { value: C(PALETTE.track) },
  // the paint colours by slot (primary, secondary, accent, the zone) and the stripe band: x on (0..1), y 1 = FLOW
  // (the stripe takes the zone's colour, slot 3), else the next slot's
  uPaint: { value: PAINT.DEFAULT.map((h) => C(h)) },
  uStripe: { value: new THREE.Vector2(0, 0) },
  // look plan L3: the props' saturation (junk.js): the world is pale and quiet, the rider is the saturated thing
  uPropSat: { value: 0.8 },
  // PR 6: the baked terrain shadow (terrainShadow.js): r = metres of shadow ceiling over the ground, 0..16; rect = origin px, origin pz, 1 / width, 1 / depth (park axes)
  uTShadow: { value: null },
  uTShadowRect: { value: new THREE.Vector4(0, 0, 1, 1) },
  // depth haze (look.js `haze`): inert on a map without it (the materials only call jjHaze under JJ_HAZE)
  uHazeCol: { value: C(LOOK?.haze?.col || '#ffffff') },
  uHazeSunCol: { value: C(LOOK?.haze?.sunCol || '#ffffff') },
  uHazeLen: { value: LOOK?.haze?.len || 4000 },
  uHazeBase: { value: LOOK?.haze?.base ?? -800 },
  uHazeScale: { value: LOOK?.haze?.scale || 1500 },
  uHazeMax: { value: LOOK?.haze?.max ?? 0.92 },
  ...rockUniforms(), // slope-keyed rock (look.js): inert on a map without a look profile
  // PEAK PARK AAA look (peak/README.md): the lighting rig of peak/lighting.js jjPeakLight (linear RGB, tables/sky.js RIG; inert defaults elsewhere), the
  // resolution governor's level (main.js writes it every frame) and the ground map's texel size (uv)
  uSunCol: { value: new THREE.Vector3(...(LOOK?.aaa?.rig?.sunCol || [1, 1, 1])) },
  uSkyAmb: { value: new THREE.Vector3(...(LOOK?.aaa?.rig?.skyAmb || [0, 0, 0])) },
  uGndAmb: { value: new THREE.Vector3(...(LOOK?.aaa?.rig?.gndAmb || [0, 0, 0])) },
  uSssCol: { value: new THREE.Vector3(...(LOOK?.aaa?.rig?.sssCol || [0, 0, 0])) },
  uLod: { value: 0 },
  uGroundTexel: { value: new THREE.Vector2(1 / PAINT.SIZE, 1 / PAINT.SIZE) },
};

/** The Glacier's aerial perspective (PLAN.md PR 3): near snow stays crisp, each further layer is paler and bluer; thicker low in the valley and
 *  warmer-white toward the sun. One exp and one pow per fragment. Used by snow, props and the backdrop under JJ_HAZE; the other fog materials get
 *  the same distance falloff from the fog_fragment chunk below (no height or sun term: they are all near the camera). */
export const GLSL_HAZE = /* glsl */ `
uniform vec3 uHazeCol, uHazeSunCol;
uniform float uHazeLen, uHazeBase, uHazeScale, uHazeMax;
vec3 jjHaze(vec3 col, vec3 world) {
  vec3 v = world - cameraPosition; float d = max(length(v), 0.001);
  float hMid = 0.5 * (world.y + cameraPosition.y);
  float thick = exp(-max(hMid - uHazeBase, 0.0) / uHazeScale);
  float f = min(uHazeMax, 1.0 - exp(-d * thick / uHazeLen));
  float toSun = pow(max(dot(v / d, uSunDir), 0.0), 8.0);
  return mix(col, mix(uHazeCol, uHazeSunCol, toSun), f);
}`;
// the glacier: every other fog material (effects, rider, outlines, flurry) falls off with the same exponential (first power) instead of three's squared one
if (LOOK?.haze) THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  float fogFactor = min(${(LOOK.haze.max).toFixed(3)}, 1.0 - exp(-fogDepthHaze()));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`.replace('fogDepthHaze()', 'fogDensity * vFogDepth');

// PEAK PARK AAA look (PLAN.md 2.2): the grade, in every non-raw program (three puts colorspace_pars_fragment in each fragment prefix), before the sRGB
// encode. A material opts out with defines.JJ_NO_GRADE (data targets, additive glare, the painted panorama). Set once at module load: no define flips.
if (LOOK?.aaa?.grade) {
  THREE.ShaderChunk.colorspace_pars_fragment = THREE.ShaderChunk.colorspace_pars_fragment + '\n' + gradeGLSL(LOOK.aaa.grade) + '\n';
  THREE.ShaderChunk.colorspace_fragment = /* glsl */ `
#ifndef JJ_NO_GRADE
  gl_FragColor.rgb = jjGrade(gl_FragColor.rgb);
#endif
` + THREE.ShaderChunk.colorspace_fragment;
}

/** Vertex motion for props: wind sway and bonk wobble (needs the move attribute; absent = no motion). */
export const GLSL_MOVE = /* glsl */ `
attribute vec2 move;
uniform float uTime;
uniform vec4 uWobble[${WOBBLE_SLOTS}];
vec3 jjMove(vec3 wp) {
  if (move.x > 0.0) {
    float ph = uTime * 1.7 + wp.x * 0.35 + wp.z * 0.23;
    wp.x += sin(ph) * 0.07 * move.x;
    wp.z += cos(ph * 1.31) * 0.05 * move.x;
    wp.y += sin(ph * 2.1 + wp.x) * 0.025 * move.x;
  }
  float slot = floor(move.y + 0.5);
  if (slot > 0.5) {
    vec4 w = uWobble[int(slot) - 1];
    vec2 d = wp.xy - w.xy;
    float c = cos(w.w), s = sin(w.w);
    wp.xy = w.xy + vec2(d.x * c - d.y * s, d.x * s + d.y * c);
  }
  return wp;
}
`;

export const GLSL_COMMON = /* glsl */ `
float jjHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float jjHash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float jjNoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float a = jjHash13(i), b = jjHash13(i + vec3(1, 0, 0)), c = jjHash13(i + vec3(0, 1, 0)), d = jjHash13(i + vec3(1, 1, 0));
  float e = jjHash13(i + vec3(0, 0, 1)), f1 = jjHash13(i + vec3(1, 0, 1)), g = jjHash13(i + vec3(0, 1, 1)), h = jjHash13(i + vec3(1, 1, 1));
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, f1, u.x), mix(g, h, u.x), u.y), u.z);
}
float jjFbm3(vec3 p) {
  return jjNoise3(p) * 0.55 + jjNoise3(p * 2.03 + 7.1) * 0.3 + jjNoise3(p * 4.11 + 3.7) * 0.15;
}
`;

// The one-time park shadow: a depth texture rendered from the sun, sampled with a 3x3 filter and then
// sharpened to a hard cel edge. Returns 1 in sun, 0 in shadow.
export const GLSL_SHADOW = /* glsl */ `
uniform sampler2D uShadowMap;
uniform mat4 uShadowMatrix;
uniform vec2 uShadowTexel;
uniform float uShadowOn;
float jjShadowRaw(vec3 world, vec3 n, vec3 sunDir) {
  // normal offset grows at grazing angles; a small constant depth bias on top
  float ndl = clamp(dot(n, sunDir), 0.0, 1.0);
  vec3 p = world + n * (0.06 + 0.12 * (1.0 - ndl)) + sunDir * 0.04;
  vec4 sc = uShadowMatrix * vec4(p, 1.0);
  vec3 c = sc.xyz / sc.w;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  // 3x3 box PCF, bilinearly weighted over a 4x4 tap grid: the edge moves smoothly between texels, so a low
  // sun stretching each texel across a slope leaves no stair steps. Casters are built at least two texels thick
  vec2 g = c.xy / uShadowTexel - 0.5;
  vec2 f = fract(g);
  vec2 base = (floor(g) + 0.5) * uShadowTexel;
  float z = c.z - 0.0004;
  float lit = 0.0;
#ifdef JJ_SHADOW_CHEAP
  // the phone tier: one bilinearly weighted texel (4 taps); the smoothstep in jjShadow keeps the edge soft
  float s00 = step(z, texture2D(uShadowMap, base).r);
  float s10 = step(z, texture2D(uShadowMap, base + vec2(uShadowTexel.x, 0.0)).r);
  float s01 = step(z, texture2D(uShadowMap, base + vec2(0.0, uShadowTexel.y)).r);
  float s11 = step(z, texture2D(uShadowMap, base + uShadowTexel).r);
  lit = mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
#else
  for (int y = -1; y <= 2; y++) {
    float wy = y == -1 ? 1.0 - f.y : (y == 2 ? f.y : 1.0);
    for (int x = -1; x <= 2; x++) {
      float wx = x == -1 ? 1.0 - f.x : (x == 2 ? f.x : 1.0);
      lit += wx * wy * step(z, texture2D(uShadowMap, base + vec2(float(x), float(y)) * uShadowTexel).r);
    }
  }
  lit /= 9.0;
#endif
  // fade to lit over the last 2% of the map, so the far banks have no hard border
  float edge = min(min(c.x, 1.0 - c.x), min(c.y, 1.0 - c.y));
  return mix(1.0, lit, smoothstep(0.0, 0.02, edge));
}
float jjShadow(vec3 world, vec3 n, vec3 sunDir) {
  if (uShadowOn < 0.5) return 1.0;
#ifdef JJ_SHADOW_CHEAP
  return smoothstep(0.2, 0.8, jjShadowRaw(world, n, sunDir)); // one texel of filtering: keep all of it
#else
  return smoothstep(0.38, 0.62, jjShadowRaw(world, n, sunDir));
#endif
}
`;

/** The terrain's own cast shadow (PLAN.md PR 6): 1 lit, 0 shadow. One bilinear read; world-fixed, so it never swims. */
export const GLSL_TSHADOW = /* glsl */ `
uniform sampler2D uTShadow;
uniform vec4 uTShadowRect;
float jjTerrainShadow(vec3 world) {
  vec2 uv = vec2((world.x - uTShadowRect.x) * uTShadowRect.z, (-world.z - uTShadowRect.y) * uTShadowRect.w);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 1.0;
  float m = texture2D(uTShadow, uv).r * ${16.0.toFixed(1)};
  float lit = 1.0 - smoothstep(0.06, 0.16 + 0.06 * m, m);          // a longer throw gets a softer edge
  float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  return mix(1.0, lit, smoothstep(0.0, 0.01, e));                  // gone at the texture's border
}`;

/** Merge the shared uniforms with a material's own (the shared ones are referenced, not copied). */
export function withShared(own = {}) {
  return { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...SHARED, ...own };
}
