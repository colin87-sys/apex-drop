// The one toon material for every prop. Base colour from vertex colours; light in three flat steps (100%,
// 72%, and a violet-shifted 55% shadow); procedural grain, rust splotches and chipped paint from world position
// (no textures, no UVs); any surface facing up gets snow with a ragged edge.
//
// Per-vertex `junk` attribute (vec3): x = rust amount, y = chipped paint amount, z = snow cap allowed (0..1).
// Optional decal mode (map): the texture's colour replaces the base where its alpha is set (graffiti).
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_SHADOW, GLSL_HAZE, GLSL_MOVE, withShared } from './shaderLib.js';
import { LOOK } from './look.js';
import { GLSL_PEAK_LIGHT } from './peak/lighting.js';
import { loadPeakTexture } from './peak/textures.js';
import { tshadowEncoding, TSHADOW_SIGNED } from './peak/tshadow.js';
import { peakPropDefines, CLASS_IDS } from './peak/propsShading.js';
import { pickTier } from './quality.js';

const VERT = /* glsl */ `
  attribute vec3 junk;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vJunk;
  #if defined(USE_DECAL) || defined(JJ_DECOR_MAP)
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
    #if defined(USE_DECAL) || defined(JJ_DECOR_MAP)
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

// ---- PEAK PARK AAA (LOOK.aaa.props.shading 'peak'; PLAN.md 2.7, PLAN_REV2 R2.4.3): the JJ_AAA program ----
// jjPeakLight (the WP1 rig) in place of the three flat steps; the material class from junk.x (class / 8, peak/propsShading.js CLASS_IDS); one material
// tap a pixel: the shared rock texture on the rock class (one planar tap, the dominant axis), else prop_detail (R wood grain, G fine grain, B plank
// edge, A height); the terrain's baked shadow (one more tap). Snow caps cut by the detail height, lit as snow. No noise calls.
// The trail's lane is class 'snow': groomed snow lit as the terrain's, with a faint corduroy along its travel (in its vertex colour's R and B).
const C = CLASS_IDS, f1 = (x) => Number(x).toFixed(4);
const FRAG_AAA = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uCapThreshold;
  uniform sampler2D uPropDetail, uPropRock;
  uniform vec3 uSnowAlb, uShadeTint, uRockGain, uCoolGrey;
  #ifdef PROP_TSHADOW
  uniform sampler2D uTShadow;
  uniform vec4 uTShadowRect;
  #endif
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vJunk;
  #ifdef JJ_DECOR_MAP
  uniform sampler2D uDecorMap;
  varying vec2 vUv;
  #endif
  #include <fog_pars_fragment>
  ${GLSL_SHADOW}
  ${GLSL_HAZE}
  ${GLSL_PEAK_LIGHT}
  #ifdef PROP_TSHADOW
  float propTerrainShadow(vec3 world) {
    vec2 uv = vec2((world.x - uTShadowRect.x) * uTShadowRect.z, (-world.z - uTShadowRect.y) * uTShadowRect.w);
    float t = texture2D(uTShadow, clamp(uv, 0.0, 1.0)).r;
    float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    #ifdef PROP_TSHADOW_SIGNED
    float m = t * TS_SPAN + TS_LO;
    float lit = 1.0 - smoothstep(-0.05, 0.20 + 0.08 * max(m, 0.0), m);
    #else
    float m = t * 16.0;
    float lit = 1.0 - smoothstep(0.06, 0.16 + 0.06 * m, m);
    #endif
    return mix(1.0, lit, smoothstep(0.0, 0.01, e));
  }
  #endif
  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    float cls = floor(vJunk.x * 8.0 + 0.5);
    vec3 base = vColor, w = vWorld, V = normalize(cameraPosition - w);
    #ifdef JJ_DECOR_MAP
    base *= texture2D(uDecorMap, vUv).rgb; // our textured decorations (peak/decor.js): the model's own base colour, lit by its class
    #endif
    float dC = distance(w, cameraPosition);
    // the one material tap: planar on the dominant axis (gradients taken outside the class branch)
    vec3 an = abs(n);
    vec2 uv = an.y > max(an.x, an.z) ? w.xz : (an.x > an.z ? vec2(w.z, w.y) : vec2(w.x, w.y));
    vec4 d = vec4(0.5, 0.5, 0.0, 0.5);
    bool isRock = abs(cls - ${f1(C.rock)}) < 0.5, isSnow = cls > ${f1(C.snow - 0.5)}, isFol = abs(cls - ${f1(C.foliage)}) < 0.5;
    if (isFol) { // foliage: its authored normals turn too freely for the dominant axis; the face's own normal picks the projection (one per triangle)
      vec3 fn = abs(cross(dFdx(w), dFdy(w)));
      uv = fn.y > max(fn.x, fn.z) ? w.xz : (fn.x > fn.z ? vec2(w.z, w.y) : vec2(w.x, w.y));
    }
    float ao = 1.0;
    #if PROP_TAPS >= 1
    vec2 uvD = uv * (1.0 / DETAIL_TILE), gx = dFdx(uvD), gy = dFdy(uvD);
    if (isRock) d = textureGrad(uPropRock, uvD * (DETAIL_TILE / ROCK_TILE), gx * (DETAIL_TILE / ROCK_TILE), gy * (DETAIL_TILE / ROCK_TILE));
    else if (!isSnow) d = textureGrad(uPropDetail, uvD, gx, gy);
    #else
    if (isRock) d = vec4(0.048, 0.056, 0.107, 0.5);
    #endif
    // albedo and gloss by class
    vec3 alb = base; float gloss = G_GENERIC, sss = 0.0;
    if (isRock) { alb = d.rgb * uRockGain; gloss = G_ROCK; }
    else if (abs(cls - ${f1(C.wood)}) < 0.5 || abs(cls - ${f1(C.bark)}) < 0.5) { alb = base * (0.55 + 0.9 * d.r) * (1.0 - 0.45 * d.b); gloss = G_WOOD; }
    else if (abs(cls - ${f1(C.roof)}) < 0.5) { alb = base * (0.85 + 0.3 * d.g) * (1.0 - 0.35 * d.b); gloss = G_ROOF; }
    else if (abs(cls - ${f1(C.metal)}) < 0.5) { alb = base * (0.92 + 0.16 * d.g); gloss = G_METAL; }
    else if (isFol) { alb = base * (0.72 + 0.56 * d.g); gloss = G_FOLIAGE; sss = 0.3; ao = vJunk.y; } // needles: the bough's own occlusion in junk.y (peak/fir.js)
    else if (isSnow) {
      // the groomed lane: the snow's albedo, the core a shade darker (G), faint corduroy along the travel (R, B: the direction), gone by 40 m
      vec2 t = normalize(vec2(base.r, base.b) * 2.0 - 1.0 + 1e-4);
      float cord = 0.5 + 0.5 * sin(6.2832 * dot(w.xz, vec2(-t.y, t.x)) / CORD_SPACING);
      alb = uSnowAlb * base.g * (1.0 - CORD * cord * (1.0 - smoothstep(12.0, 40.0, dC)));
      gloss = G_GROOMED; sss = 0.6;
    } else {
      alb = base * (0.92 + 0.16 * d.g); gloss = abs(cls - ${f1(C.painted)}) < 0.5 ? G_PAINTED : G_GENERIC;
      // a grey (low chroma) pulled toward the cool tint: no neutral grey survives the lavender rule
      float mx = max(alb.r, max(alb.g, alb.b)), sat = (mx - min(alb.r, min(alb.g, alb.b))) / max(mx, 1e-4);
      alb *= mix(uCoolGrey, vec3(1.0), smoothstep(0.1, 0.3, sat));
    }
    // snow caps on what faces up, the edge cut by the detail height: a cap is whole snow or none (junk.z says how readily a class takes it, never a
    // half-blend: that read as dirty speckle). Foliage: the bough's authored snow load (junk.z) cut through the height instead of the facing
    float cap = isSnow ? 0.0 : smoothstep(uCapThreshold, uCapThreshold + 0.05, n.y + (d.a - 0.5) * CAP_H) * min(1.0, vJunk.z * 2.5);
    if (isFol) {
      float load = vJunk.z;
      if (load > 1.5) { // the far fir (peak/fir.js lod 2 stores 2 + the way up its skirt): a green fringe at the hem, snow above it, then the dark under the skirt above
        float s = load - 2.0, under = smoothstep(FIR_FAR2, FIR_FAR3, s);
        load = mix(0.30, 1.0, smoothstep(FIR_FAR0, FIR_FAR1, s)) * (1.0 - under);
        alb *= mix(1.0, FIR_FAR_DARK, under); ao *= mix(1.0, 0.45, under);
      }
      cap = smoothstep(FIR_CUT0, FIR_CUT1, load + (d.a - 0.5) * FIR_NOISE); n = normalize(n + vec3(0.0, 0.3 * cap, 0.0));
    }
    // shadows: the near map, and the terrain's baked one
    float ndl = dot(n, uSunDir);
    float sh = mix(1.0, jjShadow(w, n, uSunDir), smoothstep(-0.05, 0.12, ndl));
    float lit = sh * mix(0.6, 1.0, ao);
    #ifdef PROP_TSHADOW
    lit *= propTerrainShadow(w);
    #endif
    float snowK = max(cap, isSnow ? 1.0 : 0.0);
    vec3 S = mix(alb, uSnowAlb * mix(vec3(1.0), uShadeTint, 1.0 - lit), cap);
    if (isSnow) S *= mix(vec3(1.0), uShadeTint, 1.0 - lit);
    if (isFol) S *= mix(vec3(1.0), mix(FIR_DEEP, FIR_SHADE, cap), 1.0 - lit * clamp(ndl * 2.0 + 0.3, 0.0, 1.0)); // out of the sun: a bough's snow takes the ground shade's lavender (not grey), its needles go blue-black
    vec3 col = jjPeakLight(S, n, V, lit, ao, mix(sss, 1.0, snowK), mix(gloss, G_SNOW, cap));
    if (isFol) {
      // against the sun the boughs' edges light up: snow glows white, needles let a little green through
      float back = clamp(-dot(V, uSunDir) * 1.25 + 0.05, 0.0, 1.0), rim = 1.0 - abs(dot(n, V));
      col += uSunCol * mix(alb * 2.2, vec3(0.5, 0.48, 0.5), cap) * rim * rim * back * back * FIR_RIM * mix(0.35, 1.0, sh);
    }
    gl_FragColor = vec4(col, 1.0);
    #ifdef PROP_DEBUG
    // ?propdbg=1 (tools/peakpark/prop-census.mjs --look): R the class x 32, G the sun on it (shadows x facing), B 255; no haze, no grade
    gl_FragColor = vec4(cls * 32.0 / 255.0, lit * smoothstep(0.0, 0.15, ndl), 1.0, 1.0);
    return;
    #endif
    #ifdef JJ_HAZE
    gl_FragColor.rgb = jjHaze(gl_FragColor.rgb, vWorld);
    // the far firs' own air (PROPS.firAir): a dark tree shows the air in front of it long before the bright snow round it does, so past FIR_AIR0 m the
    // foliage is drawn toward the haze colour; far stands sit back in the scene as pale blue-lavender shapes instead of hard dark marks on white
    if (isFol) gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeCol, FIR_AIR * smoothstep(FIR_AIR0, FIR_AIR1, dC));
    #else
    #include <fog_fragment>
    #endif
    #include <colorspace_fragment>
  }`;

let tierName = null;
function propTier() {
  if (!tierName) {
    try {
      let storage = null; try { storage = window.localStorage; } catch { /* blocked */ }
      tierName = pickTier({ params: new URLSearchParams(location.search), storage, nav: navigator, screen: { width: screen.width, height: screen.height }, coarse: matchMedia('(pointer: coarse)').matches }).tier;
    } catch { tierName = 'medium'; }
  }
  return tierName;
}
/** The JJ_AAA material's uniforms and defines (P: LOOK.aaa.props). */
function aaaParts(P, capThreshold) {
  const S = LOOK?.aaa?.snow || {}, R = LOOK?.aaa?.rig || {}, tier = propTier();
  const defs = peakPropDefines(P, tier), taps = defs.PROP_TAPS;
  // the shared rock texture: the snow material's own entry (same name, same object: no second copy)
  const rock = taps ? loadPeakTexture(S.rockTex || 'rock', { colour: true, repeat: true, md: true, anisotropy: S.anisotropy?.[tier] ?? 1, tier, fallback: [62, 67, 92, 128] }) : null;
  const detail = taps ? loadPeakTexture('prop_detail', { repeat: true, tier, fallback: [128, 128, 0, 128] }) : null;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const tsh = !!LOOK?.haze && q.get('tshadow') !== '0', G = P.gloss || {};
  const uniforms = {
    uCapThreshold: { value: capThreshold ?? P.capThreshold ?? 0.62 },
    uPropDetail: { value: detail }, uPropRock: { value: rock },
    uSnowAlb: { value: new THREE.Vector3(...(S.snowAlbedo || R.snowAlbedo || [0.92, 0.92, 0.92])) },
    uShadeTint: { value: new THREE.Vector3(...(S.shadeTint || [1, 1, 1])) },
    uRockGain: { value: new THREE.Vector3(...(P.rockGain || S.rockGain || [1.5, 1.5, 1.5])) },
    uCoolGrey: { value: new THREE.Vector3(...(P.coolGrey || [1, 1, 1])) },
  };
  const defines = {
    ...defs, DETAIL_TILE: f1(P.detailTile || 2.4), ROCK_TILE: f1(P.rockTile || 6), CAP_H: f1(P.capHeight ?? 0.4),
    CORD: f1(P.trail?.cord ?? 0.03), CORD_SPACING: f1(P.trail?.cordSpacing ?? 0.55),
    FIR_CUT0: f1(P.firSnow?.cut?.[0] ?? 0.42), FIR_CUT1: f1(P.firSnow?.cut?.[1] ?? 0.58), FIR_NOISE: f1(P.firSnow?.noise ?? 0.4), FIR_RIM: f1(P.firSnow?.rim ?? 0.5), ...Object.fromEntries((P.firSnow?.far ?? [0.08, 0.18, 0.46, 0.55]).map((v, i) => [`FIR_FAR${i}`, f1(v)])), FIR_FAR_DARK: f1(P.firSnow?.farDark ?? 0.4), FIR_AIR0: f1(P.firAir?.from ?? 1e6), FIR_AIR1: f1(P.firAir?.to ?? 2e6), FIR_AIR: f1(P.firAir?.amount ?? 0), FIR_SHADE: `vec3(${(P.firSnow?.shade ?? [0.9, 0.96, 1.07]).map(f1).join(', ')})`, FIR_DEEP: `vec3(${(P.firSnow?.deep ?? [0.8, 0.95, 1.25]).map(f1).join(', ')})`,
    ...Object.fromEntries(['generic', 'rock', 'wood', 'roof', 'metal', 'painted', 'foliage', 'snow', 'groomed'].map((k) => [`G_${k.toUpperCase()}`, f1(G[k] ?? 0.15)])),
    ...(tsh ? { PROP_TSHADOW: 1, TS_LO: f1(TSHADOW_SIGNED.LO), TS_SPAN: f1(TSHADOW_SIGNED.HI - TSHADOW_SIGNED.LO) } : {}),
    ...(tsh && tshadowEncoding() === 'signed' ? { PROP_TSHADOW_SIGNED: 1 } : {}),
    ...(q.get('propdbg') === '1' ? { PROP_DEBUG: 1, JJ_NO_GRADE: 1 } : {}),
  };
  return { uniforms, defines };
}

/** The junk toon material. opts: { map } for a decal, { capThreshold } for how flat a surface must be to hold snow (default 0.72; PEAK PARK AAA:
 *  PROPS.capThreshold), { aaa } to force the PEAK PARK AAA program on or off (default: on under LOOK.aaa.props shading 'peak', except decals and the
 *  rider), { decorMap } (AAA only) a base-colour texture multiplied into the vertex colour, sampled at the geometry's `uv` (peak/decor.js). */
export function createJunkMaterial({ map = null, capThreshold, side = THREE.FrontSide, name = 'Junk', aaa, decorMap = null } = {}) {
  const P = LOOK?.aaa?.props;
  const useAaa = aaa ?? (!!P && P.shading === 'peak' && !map && name !== 'Rider');
  if (useAaa && P) {
    const { uniforms, defines } = aaaParts(P, capThreshold);
    if (decorMap) { uniforms.uDecorMap = { value: decorMap }; defines.JJ_DECOR_MAP = 1; }
    const m = new THREE.ShaderMaterial({ name, fog: true, vertexColors: true, side, uniforms: withShared(uniforms), vertexShader: VERT, fragmentShader: FRAG_AAA });
    m.defines = { ...(LOOK?.haze ? { JJ_HAZE: 1 } : {}), ...defines };
    m.defaultAttributeValues = { ...m.defaultAttributeValues, move: [0, 0], junk: [0, 0, 0] }; // (compact buffers drop an all-zero `move`)
    return m;
  }
  if (capThreshold === undefined) capThreshold = 0.72;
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
