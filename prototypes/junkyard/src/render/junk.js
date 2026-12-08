// The one toon material for every prop. Base colour from vertex colours; light in three flat steps (100%,
// 72%, and a violet-shifted 55% shadow); procedural grain, rust splotches and chipped paint from world position
// (no textures, no UVs); any surface facing up gets snow with a ragged edge.
//
// Per-vertex `junk` attribute (vec3): x = rust amount, y = chipped paint amount, z = snow cap allowed (0..1).
// Optional decal mode (map): the texture's colour replaces the base where its alpha is set (graffiti).
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_SHADOW, GLSL_HAZE, GLSL_MOVE, withShared } from './shaderLib.js';
import { LOOK } from './look.js';

const VERT = /* glsl */ `
  attribute vec3 junk;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vJunk;
  #ifdef USE_DECAL
  varying vec2 vUv;
  #endif
  #include <fog_pars_vertex>
  ${GLSL_MOVE}
  void main() {
    vec4 lp = vec4(position, 1.0);
    vec3 ln = normal;
    #ifdef USE_INSTANCING
    lp = instanceMatrix * lp;
    ln = mat3(instanceMatrix) * ln;
    #endif
    vec4 wp = modelMatrix * lp;
    wp.xyz = jjMove(wp.xyz);
    vWorld = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * ln);
    vColor = color;
    vJunk = junk;
    #ifdef USE_DECAL
    vUv = uv;
    #endif
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAG = /* glsl */ `
  uniform vec3 uSunDir, uSnowSun, uSnowAway, uSnowShadow, uRust;
  uniform float uCapThreshold, uPropSat;
  #ifdef USE_DECAL
  uniform sampler2D map;
  varying vec2 vUv;
  #endif
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vJunk;
  #include <fog_pars_fragment>
  ${GLSL_COMMON}
  ${GLSL_SHADOW}
  ${GLSL_HAZE}
  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 base = vColor;
    float alpha = 1.0;
    #ifdef USE_DECAL
    // the vertex colour's green channel fades a decal (tag spots spraying in); other decals carry 1
    vec4 tex = texture2D(map, vUv);
    alpha = tex.a * vColor.g;
    if (alpha < 0.04) discard;
    base = tex.rgb;
    #endif
    // (look plan L3, owner decision 4) the world grade: props at uPropSat of their saturation, so bus and crane
    // yellow drop below the rider
    base = mix(vec3(dot(base, vec3(0.2126, 0.7152, 0.0722))), base, uPropSat);
    vec3 w = vWorld;
    // grain
    float g = jjNoise3(w * 22.0) * 0.5 + jjNoise3(w * 7.0) * 0.5;
    base *= 0.9 + 0.12 * g;
    // rust splotches: low-frequency blobs plus streaks running down from edges
    float r = jjFbm3(w * vec3(0.9, 0.55, 0.9));
    float streak = jjNoise3(vec3(w.x * 6.0, w.y * 0.35, w.z * 6.0));
    float rustMask = smoothstep(0.62, 0.70, r + 0.18 * streak - 0.25 + 0.35 * vJunk.x) * vJunk.x;
    vec3 rustCol = uRust * (0.75 + 0.5 * jjNoise3(w * 3.1));
    base = mix(base, rustCol, rustMask);
    // chipped paint: small sharp flecks of lighter primer / bare steel
    float c = jjNoise3(w * 4.3 + 11.0) * 0.6 + jjNoise3(w * 11.0) * 0.4;
    float chip = smoothstep(0.74, 0.76, c) * vJunk.y;
    base = mix(base, mix(vec3(0.55, 0.53, 0.5), base * 1.6, 0.4), chip * 0.85);

    // snow caps on anything facing up, ragged edge
    float capN = n.y + (jjNoise3(w * 2.7) - 0.5) * 0.32 + (jjNoise3(w * 9.0) - 0.5) * 0.12;
    float cap = smoothstep(uCapThreshold, uCapThreshold + 0.03, capN) * vJunk.z;

    float ndl = dot(n, uSunDir);
    float sh = jjShadow(vWorld, n, uSunDir);
    float light = max(ndl, 0.0) * sh;
    // three flat steps: 100% / 72% / violet-shifted 55%. The percentages are display (sRGB) values, so they
    // become linear factors here: 0.72 -> 0.486, 0.55 -> 0.268 (with the violet shift on the shadow).
    float s1 = smoothstep(0.30, 0.34, light);
    float s2 = smoothstep(0.035, 0.065, light);
    vec3 shadowTint = vec3(0.27, 0.25, 0.43);
    vec3 lit = mix(base * shadowTint, mix(base * 0.486, base, s1), s2);
    // snow on caps follows the snow palette
    float tone = smoothstep(-0.05, 0.62, ndl);
    vec3 snowCol = mix(uSnowShadow, mix(uSnowAway, uSnowSun * 0.985, tone), sh * smoothstep(-0.02, 0.06, ndl));
    vec3 col = mix(lit, snowCol, cap);
    gl_FragColor = vec4(col, alpha);
    #ifdef JJ_HAZE
    gl_FragColor.rgb = jjHaze(gl_FragColor.rgb, vWorld);
    #else
    #include <fog_fragment>
    #endif
    #include <colorspace_fragment>
  }`;

/** The junk toon material. opts: { map } for a decal, { capThreshold } for how flat a surface must be to hold snow. */
export function createJunkMaterial({ map = null, capThreshold = 0.72, side = THREE.FrontSide, name = 'Junk' } = {}) {
  const m = new THREE.ShaderMaterial({
    name,
    fog: true,
    vertexColors: true,
    side,
    uniforms: withShared({ uCapThreshold: { value: capThreshold }, map: { value: map } }),
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  m.defines = { ...(LOOK?.haze ? { JJ_HAZE: 1 } : {}) };
  if (map) {
    m.defines.USE_DECAL = 1;
    m.transparent = true;
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
  }
  return m;
}
