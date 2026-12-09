// PEAK PARK AAA look: the terrain snow and rock material (PLAN.md 2.5, PLAN_REV2.md R2.3; owner: WP2). Same signature, attributes and uniforms as
// snow.js's createSnowMaterial (which stays untouched and is still what ?look=old, ?aaa=-snow and every other map draw).
//
// What changes against snow.js:
//  - no jjNoise3 at all (snow.js: 2 grain octaves + mottle + drift + strata): micro relief, ripple, old tracks, crust and albedo variation come from
//    our own tileable textures (tools/peakpark/gen-snow-tex.py); glitter from a 256² noise texture that slides with the view (Shredders' trick).
//  - no screen-derivative facet normals: rock is a weight on the smooth vertex normal and the rock texture's height (R2.3.1), lit by jjPeakLight
//    (peak/lighting.js) with a height bump; snow sits in the rock's up-facing cracks.
//  - one jjPeakLight call for snow and rock together (albedo, normal, gloss and subsurface mixed by the rock weight).
//  - the terrain shadow is the signed 1.5 m bake (peak/tshadow.js) when it loaded; else today's decode.
//  - every texture tap is unconditional (no tap inside a branch); the governor's uLod drops taps' cost through a large mip bias (the 1x1 mip is a
//    cache hit), not a branch: level 1 the second glitter layer, level 2 the fine grain tap and the trench bump.
//  - the paint block (ground map G/B) is snow.js's, verbatim; the ground map tap itself is hoisted out of its branch. The board groove (R) is a
//    thin darker, glossier line; the trench (A, WP3's STAMP.TRENCH: depth / 0.42 m) is shaded per tier. ?trench=dbg draws a synthetic trench stripe
//    through the ground map's middle (until WP3 lands). ?snowdbg=1 colours the surface weights (red rock, green snow in rock cracks, blue powder weight).
import * as THREE from 'three';
import { createSnowMaterial } from '../snow.js';
import { GLSL_SHADOW, GLSL_HAZE, withShared } from '../shaderLib.js';
import { GLSL_PEAK_LIGHT } from './lighting.js';
import { loadPeakTexture } from './textures.js';
import { tshadowEncoding, TSHADOW_SIGNED } from './tshadow.js';
import { surfaceRamps } from './powder.js';
import { LOOK } from '../look.js';
import { LIGHT, PAINT } from '../../config.js';

const query = (() => { try { return typeof location !== 'undefined' ? new URLSearchParams(location.search) : null; } catch { return null; } })();
const qget = (k) => (query ? query.get(k) : null);

const f = (v) => Number(v).toFixed(4);
const v3 = (a) => `vec3(${a.map(f).join(', ')})`;
const linHex = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }; // THREE.Color from hex is linear (colour management on)

/** opts: { tier: 'low'|'medium'|'high', sparkle: bool, cheapShadow: bool, doubleFace?: bool } -> THREE.ShaderMaterial named 'Snow'. */
export function createPeakSnowMaterial(opts = {}) {
  const S = LOOK?.aaa?.snow;
  if (!S || S.material !== 'peak') return createSnowMaterial(opts);
  const { tier = 'medium', sparkle = true, cheapShadow = false, doubleFace = false } = opts;
  // the surface map (2 m RG, 2 MB) is snow.js's own module texture: borrow it from a throwaway old material (no compile, no second copy)
  const probe = createSnowMaterial(opts);
  const surf = probe.uniforms.uSurfMap ? { uSurfMap: probe.uniforms.uSurfMap, uSurfRect: probe.uniforms.uSurfRect } : null;
  probe.dispose();
  const T = S.tile, aniso = S.anisotropy?.[tier] ?? 1;
  const detailTaps = S.detailTaps?.[tier] ?? 2, glit = sparkle ? (S.glitterLayers?.[tier] ?? 1) : 0, rockMode = S.rock?.[tier] || 'biplanar', trench = S.trench?.[tier] || 'tint';
  // textures: peak/textures.js (KTX2 with the PNG beside it; 1 x 1 placeholders until they arrive, so the program never changes). `md`: the 512²
  // copy on the tiers of PERF.mdTiers. The rock texture is one entry shared with the props and the skirt (same name: one GPU copy).
  const own = {
    uDetail: { value: loadPeakTexture('snow_detail', { repeat: true, anisotropy: aniso, tier, fallback: [128, 128, 128, 128] }) },
    uMacro: { value: loadPeakTexture('snow_macro', { repeat: true, md: true, anisotropy: aniso, tier, fallback: [0, 128, 128, 128] }) },
    uGlitter: { value: loadPeakTexture('snow_glitter', { repeat: true, ktx2: false, nearest: true, anisotropy: 1, tier, fallback: [128, 128, 128, 0] }) },
    uRockTex: { value: loadPeakTexture(S.rockTex || 'rock', { colour: true, repeat: true, md: true, anisotropy: aniso, tier, fallback: [62, 67, 92, 128] }) },
    ...(surf || {}),
  };
  const signed = tshadowEncoding() === 'signed', RAMP = surfaceRamps();
  const tshadowOn = !!LOOK?.haze && qget('tshadow') !== '0';
  const surfOn = !!surf && !doubleFace;
  const pack = linHex(S.packTint || '#B7D7EC'), packL = pack[0] * 0.2126 + pack[1] * 0.7152 + pack[2] * 0.0722;
  const defines = {
    ...(surfOn ? { JJ_SURFMAP: 1 } : {}),
    DETAIL_TAPS: detailTaps, GLITTER: glit, ...(rockMode !== 'planar' ? { ROCK_BI: 1 } : {}), ...(rockMode === 'biplanar2' ? { ROCK_FAR: 1 } : {}),
    TRENCH_MODE: { tint: 0, deriv: 1, grad: 2 }[trench] ?? 0, ...(qget('trench') === 'dbg' ? { TRENCH_DEBUG: 1 } : {}), ...(qget('snowdbg') === '1' ? { SNOW_DEBUG: 1 } : {}),
    GROOM_SPACING: LIGHT.GROOM_SPACING.toFixed(3), GROOM_CONTRAST: (LIGHT.GROOM_CONTRAST * (LOOK?.snow?.cordContrast ?? 1)).toFixed(3), CORD_WOBBLE: (LOOK?.snow?.cordWobble ?? 0).toFixed(3),
    PAINT_NEAR0: PAINT.NEAR[0].toFixed(1), PAINT_NEAR1: PAINT.NEAR[1].toFixed(1),
    T_GRAIN: f(T.grain), T_RIPPLE: f(T.ripple), T_MACRO: f(T.macro), T_GLIT: f(256 * T.glitterCell), T_ROCK: f(T.rock), T_ROCKFAR: f(T.rockFar),
    TS_LO: f(TSHADOW_SIGNED.LO), TS_SPAN: f(TSHADOW_SIGNED.HI - TSHADOW_SIGNED.LO),
    GRM_LO: f(RAMP.g0), GRM_HI: f(RAMP.g1), ROCK_G: f(RAMP.rock), ROCK_TUCK: v3(S.rockTuck ?? [0.74, 0.77, 0.9]), ROCK_GROOMED: f(S.rockOnGroomed === undefined ? 1 : 1 - S.rockOnGroomed),
    ...(cheapShadow ? { JJ_SHADOW_CHEAP: 1 } : {}), ...(LOOK?.haze ? { JJ_HAZE: 1 } : {}), ...(tshadowOn ? { JJ_TSHADOW: 1 } : {}), ...(tshadowOn && signed ? { JJ_TSHADOW_SIGNED: 1 } : {}),
    ...(doubleFace ? { DOUBLE_FACE: 1 } : {}),
  };
  const G = S.gloss, SS = S.sss, GL = S.glitter;
  const TL = S.trenchLook || { full: 0.45, shade: 0.35, dark: 0.10, bump: 1 };
  return new THREE.ShaderMaterial({
    ...(doubleFace ? { side: THREE.DoubleSide } : {}),
    name: 'Snow',
    fog: true,
    uniforms: withShared(own),
    defines,
    vertexShader: /* glsl */ `
      attribute float groom;
      attribute float ao;
      attribute float surface;
      varying float vSurface;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vGroom;
      varying float vAo;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vGroom = groom;
        vAo = ao;
        vSurface = surface;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSnowSun, uSnowShadow;
      uniform vec2 uRockSlope;
      uniform vec4 uRockClear;
      uniform float uSparkle, uGroundOn, uLod;
      uniform sampler2D uGround;
      uniform vec4 uGroundRect;
      uniform vec2 uGroundTexel;
      uniform vec3 uTrackTint, uInk;
      uniform vec3 uPaint[4];
      uniform vec2 uStripe;
      uniform sampler2D uDetail, uMacro, uGlitter, uRockTex;
      #ifdef JJ_SURFMAP
      uniform sampler2D uSurfMap;
      uniform vec4 uSurfRect;
      #endif
      #ifdef JJ_TSHADOW
      uniform sampler2D uTShadow;
      uniform vec4 uTShadowRect;
      #endif
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vGroom;
      varying float vAo;
      varying float vSurface;
      #include <fog_pars_fragment>
      ${GLSL_SHADOW}
      ${GLSL_HAZE}
      ${GLSL_PEAK_LIGHT}
      const vec3 SNOW_ALB = ${v3(S.snowAlbedo)};
      const vec3 PACK_T = ${v3(pack.map((c) => c / packL))};
      const vec3 ROCK_GAIN = ${v3(S.rockGain)};
      const vec3 SHADE_T = ${v3(S.shadeTint || [1, 1, 1])};
      #ifdef JJ_TSHADOW
      // the terrain's cast shadow, world-fixed (one bilinear tap; 1 lit, 0 shade)
      float peakTerrainShadow(vec3 world) {
        vec2 uv = vec2((world.x - uTShadowRect.x) * uTShadowRect.z, (-world.z - uTShadowRect.y) * uTShadowRect.w);
        float t = texture2D(uTShadow, clamp(uv, 0.0, 1.0)).r;
        #ifdef JJ_TSHADOW_SIGNED
        float m = t * TS_SPAN + TS_LO;                                   // signed margin (m): the edge is the filtered zero crossing, between texels
        float lit = 1.0 - smoothstep(-0.05, 0.20 + 0.08 * max(m, 0.0), m);
        #else
        float m = t * 16.0;                                              // today's field (terrainShadow.js), today's decode
        float lit = 1.0 - smoothstep(0.06, 0.16 + 0.06 * m, m);
        #endif
        return lit; // (to the bake's very edge: the skirt, peak/mountains.js, carries the border texel on and lets it go over 260 m)
      }
      #endif
      // the trench depth (ground map A); ?trench=dbg adds a synthetic 0.7 m wide trench along world z through the camera, 2-24 m ahead of it (WP3 stand-in)
      float trenchAt(vec3 w, float a) {
        #ifdef TRENCH_DEBUG
        vec2 d = w.xz - cameraPosition.xz;
        float across = abs(d.x - 0.25 * sin(d.y * 0.4)), along = abs(d.y);
        a = max(a, (1.0 - smoothstep(0.22, 0.40, across)) * smoothstep(2.0, 3.0, along) * (1.0 - smoothstep(20.0, 24.0, along)) * 0.55);
        #endif
        return a;
      }
      void main() {
        vec3 n = normalize(vNormal);
        #ifdef DOUBLE_FACE
        if (!gl_FrontFacing) n = -n;
        #endif
        vec3 toP = vWorld - cameraPosition;
        float dC = max(length(toP), 1e-3);
        vec3 V = -toP / dC;
        vec2 pxz = vec2(vWorld.x, -vWorld.z); // park axes: textures' u = px, v = pz
        float lb1 = step(0.5, uLod) * 14.0, lb2 = step(1.5, uLod) * 14.0; // governor: mip bias, not a branch
        float lod2 = 1.0 - step(1.5, uLod);

        // ---- every texture tap, unconditional ----
        #ifdef JJ_SURFMAP
        vec2 sm = texture2D(uSurfMap, vec2((vWorld.x - uSurfRect.x) * uSurfRect.z, (-vWorld.z - uSurfRect.y) * uSurfRect.w)).rg;
        #else
        vec2 sm = vec2(1.0, 0.0);
        #endif
        vec4 mac = texture2D(uMacro, pxz / T_MACRO);
        vec4 rip = texture2D(uDetail, pxz / T_RIPPLE + vec2(0.37, 0.61));
        #if DETAIL_TAPS >= 2
        vec4 fin = texture2D(uDetail, pxz / T_GRAIN, lb2);
        #else
        vec4 fin = vec4(rip.rg, 0.5, 0.5);
        #endif
        // rock: biplanar (top + the dominant side axis), height in A. The side tap's gradients come from both candidate projections (no mip seam
        // where the dominant axis flips)
        vec3 an = abs(n);
        float sideX = step(an.z, an.x);
        vec2 uvTop = pxz / T_ROCK;
        vec4 rT = texture2D(uRockTex, uvTop);
        #ifdef ROCK_BI
        vec2 uvA = vec2(vWorld.x, vWorld.y) / T_ROCK, uvB = vec2(vWorld.z, vWorld.y) / T_ROCK;
        vec2 uvSide = mix(uvA, uvB, sideX) + 0.5;
        vec2 sdx = mix(dFdx(uvA), dFdx(uvB), sideX), sdy = mix(dFdy(uvA), dFdy(uvB), sideX);
        vec4 rS = textureGrad(uRockTex, uvSide, sdx, sdy);
        float wMin = min(an.x, an.z);
        float wT = clamp((an.y - wMin) / max(1.0 - wMin, 1e-3), 0.0, 1.0), wS = clamp((max(an.x, an.z) - wMin) / max(1.0 - wMin, 1e-3), 0.0, 1.0);
        wT = wT * wT * wT * wT; wS = wS * wS * wS * wS;
        vec4 rk4 = (rT * wT + rS * wS) / max(wT + wS, 1e-3);
        #else
        vec4 rk4 = rT;
        #endif
        #ifdef ROCK_FAR
        vec4 rF = texture2D(uRockTex, uvTop * (T_ROCK / T_ROCKFAR) + 0.21);
        #ifdef ROCK_BI
        vec4 rFs = textureGrad(uRockTex, (uvSide - 0.5) * (T_ROCK / T_ROCKFAR) + 0.71, sdx * (T_ROCK / T_ROCKFAR), sdy * (T_ROCK / T_ROCKFAR));
        rF = (rF * wT + rFs * wS) / max(wT + wS, 1e-3);
        #endif
        float farK = smoothstep(60.0, 160.0, dC);
        rk4 = vec4(mix(rk4.rgb, rk4.rgb * 0.5 + rF.rgb * 0.5, farK), mix(rk4.a, rF.a, farK * 0.7));
        #endif
        #if GLITTER >= 1
        vec2 gu = pxz / T_GLIT + V.xz * vec2(1.0, -1.0) * ${f(GL.slide)} * T_GLIT;
        vec4 gl1 = texture2D(uGlitter, gu);
        #endif
        #if GLITTER >= 2
        vec4 gl2 = texture2D(uGlitter, gu * 1.73 + vec2(0.31, 0.77), lb1);
        #endif
        // the ground map (tracks.js): R groove, G paint field, B colour slot, A trench depth / 0.42 m (WP3)
        vec2 guv = (vec2(-vWorld.z, vWorld.x) - uGroundRect.xy) * uGroundRect.z;
        float edgeK = smoothstep(0.0, uGroundRect.w, min(min(guv.x, 1.0 - guv.x), min(guv.y, 1.0 - guv.y))) * step(0.5, uGroundOn);
        vec4 gm = texture2D(uGround, guv) * edgeK;
        #if TRENCH_MODE == 2
        float gaX = texture2D(uGround, guv + vec2(uGroundTexel.x, 0.0)).a * edgeK, gaY = texture2D(uGround, guv + vec2(0.0, uGroundTexel.y)).a * edgeK;
        #endif

        // ---- surface weights ----
        float built = clamp((vGroom - 0.7) / 0.3, 0.0, 1.0); // kickers, mounds, rail beds
        // groomed by the game's own rule (src/park surfaceMap: groomed where R >= 0.49, rock where G > 0.3, else deep; a built shape is groomed), with
        // a soft edge on the powder side: the map's groomed texels hold 0.51, so the ramp ends at the rule's 0.49 and starts 0.6 m outside it, its line
        // broken a little by the macro crust channel. peak/powder.js powderAt is the same ramp (the sink, the trench and the spray use it)
        float grm = max(smoothstep(GRM_LO, GRM_HI, sm.r + (mac.g - 0.5) * 0.06), built);
        // ---- rock: a weight on the smooth normal and the rock texture's structure height (no facet normals, no noise) ----
        vec3 dpx = dFdx(vWorld), dpy = dFdy(vWorld);
        float pf = max(length(dpx), length(dpy));                 // metres per pixel
        float h = rk4.a;                                          // blocks high, cracks low; its mips take it to 0.5 with distance
        float hw = 0.03 + min(pf * 0.5, 0.05);                    // a narrow fixed band: the height is mip-filtered to the pixel already, so its threshold is about a pixel wide (its own fwidth read as 2 x 2 static)
        float steep = 1.0 - n.y;
        // one edge value for both causes: the slope (look.js rock.slope) and the painted mask (the game's 0.3), each pushed by the height, so the
        // snow / rock contour follows the rock's blocks instead of the mask's 2 m bilinear blobs
        float slopeE = (steep + (h - 0.5) * 0.24 - (uRockSlope.x - 0.06)) / (uRockSlope.y - uRockSlope.x + 0.10);
        float maskE = (sm.g + (h - 0.5) * 0.26 - (ROCK_G - 0.11)) / 0.22;
        // where the game says groomed it rides as groomed snow however steep it is (a kicker's side wall, a hip's face: on this map the shapes are in the
        // heightfield, so the built weight never marks them), and steepness alone makes no rock there. Rock the game's own map marks stays
        slopeE *= 1.0 - grm * ROCK_GROOMED;
        float e = clamp(max(slopeE, maskE), 0.0, 1.0) * (1.0 - built);
        if (uRockClear.y > 0.0) { // a built course (look.js rock.clear): no rock inside
          float outC = max(abs(vWorld.x - uRockClear.x) - uRockClear.y, max(uRockClear.z - vWorld.z, vWorld.z - uRockClear.w));
          e *= smoothstep(0.0, 15.0, outC);
        }
        #ifdef DOUBLE_FACE
        e = 0.0;
        #endif
        float rk = smoothstep(0.5 - hw, 0.5 + hw, e); // a crisp contour (a half-rock blend reads as dirty snow)
        vec3 nRock = n; // the smooth normal: the rock's relief is in its albedo and height (a screen-derivative bump read as 2 x 2 pixel static)
        // snow lodged in the rock's low, up-facing cracks and ledges (R2.3.1): whole snow, not a tint
        float rockPre = rk;
        // fine cracks (how much they hold varies over tens of metres, the macro's crust channel; never past the height's far mean of 0.5, so with
        // distance they close instead of washing the face grey) and ledges (the macro's slow channel, the edge broken by the rock's blocks) that
        // hold at any distance: a dark face with bold snow shapes. A near-vertical wall holds neither
        float cT = mix(0.20, 0.42, mac.g);
        float lv = mac.b + (h - 0.5) * 0.22;
        float crack = max(smoothstep(cT + hw, cT - hw, h), smoothstep(0.64 - hw * 0.5, 0.64 + hw * 0.5, lv)) * smoothstep(0.10, 0.42, n.y);
        rk *= 1.0 - crack;
        // the rock under a snow edge and beside a filled crack sits in the snow's own shade (the lip); cavities darker
        float lip = mix(0.58, 1.0, smoothstep(0.56, 0.92, e)) * mix(0.72, 1.0, smoothstep(0.28, 0.62, h));

        // ---- snow normal: corduroy on built snow (analytic), fine grain, wind ripple ----
        float cord = 0.0;
        if (built > 0.001 && vSurface < 0.999) {
          float fw = fwidth(vWorld.x);
          float aa = 1.0 - smoothstep(GROOM_SPACING * 0.18, GROOM_SPACING * 0.55, fw);
          float xs = vWorld.x / GROOM_SPACING;
          xs += CORD_WOBBLE * 1.5 * (sin(vWorld.x * 0.21 + vWorld.z * 0.05) * 0.6 + sin(vWorld.x * 0.083 - vWorld.z * 0.031 + 1.7) * 0.4) * aa;
          float ph = fract(xs);
          float slope = ph < 0.8 ? cos(3.14159 * ph / 0.8) * 0.9 : -sin(3.14159 * (ph - 0.8) / 0.2) * 0.9;
          cord = slope * built * aa * (1.0 - vSurface);
        }
        vec2 gN = (fin.rg - 0.5) * 2.0, rN = (rip.ba - 0.5) * 2.0;
        float fineK = (1.0 - smoothstep(5.0, 22.0, dC)) * (0.45 + 0.55 * smoothstep(1.2, 4.0, dC)) * lod2;
        float ripK = 1.0 - smoothstep(35.0, 110.0, dC);
        float powW = (1.0 - grm);
        vec3 ns = n + vec3(cord * GROOM_CONTRAST * 4.0, 0.0, 0.0);
        ns += vec3(gN.x, 0.0, -gN.y) * fineK * mix(0.26, 0.30, grm * (1.0 - built));
        ns += vec3(rN.x, 0.0, -rN.y) * ripK * mix(0.04, 0.55, powW);

        // ---- the trench (ground map A): deeper subsurface blue, less sun; tier medium a screen-derivative bump, tier high a 2-tap gradient + rim ----
        float tA = trenchAt(vWorld, gm.a);
        float trK = smoothstep(0.02, ${f(TL.full)}, tA);
        float rim = 0.0;
        #if TRENCH_MODE == 1
        {
          // dA/dpx, dA/dpz from the screen derivatives (solve the 2x2 of the ground's own screen gradient); world-locked, no facet normal
          vec2 ax = vec2(dpx.x, -dpx.z), ay = vec2(dpy.x, -dpy.z);
          float dd = ax.x * ay.y - ax.y * ay.x;
          vec2 gA = abs(dd) > 1e-9 ? vec2(dFdx(tA) * ay.y - dFdy(tA) * ax.y, dFdy(tA) * ax.x - dFdx(tA) * ay.x) / dd : vec2(0.0);
          ns -= vec3(gA.x, 0.0, -gA.y) * ${f(0.42 * 0.7 * TL.bump)} * lod2;
        }
        #elif TRENCH_MODE == 2
        {
          float gtm = uGroundTexel.x / uGroundRect.z; // one ground texel (m)
          float tX = trenchAt(vWorld - vec3(0.0, 0.0, gtm), gaX), tY = trenchAt(vWorld + vec3(gtm, 0.0, 0.0), gaY);
          vec2 gA = vec2(tY - tA, tX - tA) / gtm; // d/dpx, d/dpz (per metre)
          ns -= vec3(gA.x, 0.0, -gA.y) * ${f(0.42 * 0.7 * TL.bump)} * lod2;
          rim = clamp(length(gA) * 0.6, 0.0, 1.0) * (1.0 - trK);
        }
        #endif
        ns = normalize(ns);

        // ---- albedo, gloss, subsurface ----
        vec3 alb = SNOW_ALB * (1.0 + (mac.b - 0.5) * 0.05);
        float trackW = (1.0 - smoothstep(30.0, 70.0, dC)) * (0.15 + 0.85 * grm) * (1.0 - built);
        alb = mix(alb, alb * vec3(0.94, 0.955, 0.99), mac.r * trackW * 0.7); // old board tracks: thin pale-blue arcs
        alb *= mix(vec3(1.0), ${v3(S.groomedTint || [0.99, 0.975, 0.995])}, grm * (1.0 - built)); // the packed layer a touch greyer-blue than powder
        float gloss = mix(${f(G.powder)}, ${f(G.groomed)}, grm) + ${f(G.crust)} * smoothstep(0.5, 0.8, mac.g) * powW;
        float sss = mix(${f(SS.powder)}, ${f(SS.groomed)}, grm) + ${f(SS.trench)} * trK;
        // the board groove (R): a thin darker, glossier line
        alb *= mix(vec3(1.0), uTrackTint * uTrackTint / (uSnowSun * uSnowSun), gm.r);
        gloss += ${f(G.groove)} * gm.r;
        alb *= 1.0 - ${f(TL.dark)} * trK;
        // rock albedo: the texture, the lip's shade, a breath of the 48 m macro so a long face does not repeat tile for tile
        vec3 rockAlb = rk4.rgb * ROCK_GAIN * lip * (0.88 + 0.24 * mac.b);

        // ---- shadows ----
        float ndlFlat = dot(n, uSunDir);
        float sh = jjShadow(vWorld, n, uSunDir);
        float sun = mix(1.0, sh, smoothstep(0.05, 0.24, ndlFlat));
        #ifdef JJ_TSHADOW
        sun *= mix(1.0, peakTerrainShadow(vWorld), smoothstep(0.02, 0.12, ndlFlat));
        #endif
        float ao = clamp(vAo, 0.0, 1.0);
        float lit = sun * mix(0.25, 1.0, ao) * (1.0 - ${f(TL.shade)} * trK);
        // snow against rock sits in the rock's shade: lodged in a crack, and a soft band beside an outcrop (the lavender rim under every rock in
        // the reference; a sunlit white speck inside dark rock reads as static, and a half-rock pixel as grey)
        alb *= mix(vec3(1.0), ROCK_TUCK, max(rockPre * crack, smoothstep(0.16, 0.46, e)));
        // packed snow in shade: Shredders' packed tint
        alb = mix(alb, alb * PACK_T, (1.0 - lit) * 0.35 * grm);
        alb *= mix(vec3(1.0), SHADE_T, 1.0 - lit);

        // ---- one light call for snow and rock ----
        nRock = normalize(nRock + vec3(gN.x, 0.0, -gN.y) * 0.5 * (1.0 - smoothstep(4.0, 14.0, dC))); // (the grain's normal: the rock's fine tooth up close)
        vec3 N = normalize(mix(ns, nRock, rk));
        vec3 col = jjPeakLight(mix(alb, rockAlb, rk), N, V, lit, mix(0.55, 1.0, ao), sss * (1.0 - rk), mix(gloss, ${f(G.rock)}, rk));
        col += uSunCol * rim * 0.06 * lit;

        // ---- glitter: one facet per 3 cm cell (a point-sampled texel), drawn as a round glint about a pixel and a half across wherever the cell
        // is bigger than that (a whole lit cell read as confetti squares up close); sliding with the view so it twinkles; powder more than groomed ----
        #if GLITTER >= 1
        {
          float toward = max(0.0, dot(normalize(-V.xz + 1e-4), normalize(uSunDir.xz + 1e-4)));
          float pres = mix(${f(GL.presence.powder)}, ${f(GL.presence.groomed)}, grm);
          float thresh = mix(0.9985, 0.986, toward);
          float cellPx = ${f(T.glitterCell)} / max(pf, 1e-4);                         // the cell's size in pixels
          float rad = clamp(0.8 / cellPx, 0.07, 0.75);                               // the glint's radius in cells
          vec2 cf = fract(gu * 256.0) - 0.5 - (gl1.rg - 0.5) * 0.45;
          vec3 fa = normalize(ns + vec3(gl1.r - 0.5, 0.0, gl1.g - 0.5) * 0.9);
          float g = smoothstep(thresh, 1.0, dot(reflect(-V, fa), uSunDir)) * step(pres, gl1.a) * (0.5 + gl1.b) * (1.0 - smoothstep(rad * 0.5, rad, length(cf)));
          #if GLITTER >= 2
          vec2 cf2 = fract((gu * 1.73 + vec2(0.31, 0.77)) * 256.0) - 0.5 - (gl2.rg - 0.5) * 0.45;
          vec3 fb = normalize(ns + vec3(gl2.r - 0.5, 0.0, gl2.g - 0.5) * 0.9);
          g += smoothstep(thresh, 1.0, dot(reflect(-V, fb), uSunDir)) * step(pres + 0.1, gl2.a) * (0.5 + gl2.b) * 0.7 * (1.0 - step(0.5, uLod)) * (1.0 - smoothstep(rad * 0.29, rad * 0.58, length(cf2)));
          #endif
          float fade = (1.0 - smoothstep(${f(GL.fade * 0.35)}, ${f(GL.fade)}, dC)) * lit * uSparkle * (1.0 - rockPre) * (1.0 - gm.g);
          col += uSunCol * g * fade * ${f(GL.gain)} * (0.6 + 0.8 * toward);
        }
        #endif

        // ---- the paint (snow.js, verbatim from here; the ground map tap above) ----
        float grain = fin.r * 0.6 + rip.b * 0.4;
        float body = 0.0;
        if (uGroundOn > 0.5) {
          if (edgeK > 0.0) {
            if (gm.g > 0.02) {
              float f = gm.g + (grain - 0.5) * 0.28;
              float aa = fwidth(f) + 0.004;
              float inkBand = max(0.13, 2.0 * fwidth(f));
              body = smoothstep(0.30 - aa, 0.30 + aa, f);
              float ink = smoothstep(0.30 - inkBand - aa, 0.30 - inkBand + aa, f) - body;
              float band = smoothstep(0.62 - aa, 0.62 + aa, f) * step(0.62, fract((vWorld.x + vWorld.z) * 2.6)) * uStripe.x;
              int slot = int(clamp(gm.b / max(edgeK, 1e-3) * 4.0, 0.0, 3.0));
              int nextSlot = uStripe.y > 0.5 ? 3 : (slot == 2 ? 0 : slot + 1);
              vec3 pa = slot == 0 ? uPaint[0] : slot == 1 ? uPaint[1] : slot == 2 ? uPaint[2] : uPaint[3];
              vec3 pb = nextSlot == 0 ? uPaint[0] : nextSlot == 1 ? uPaint[1] : nextSlot == 2 ? uPaint[2] : uPaint[3];
              vec3 pc = mix(pa, pb, band) * mix(vec3(0.55, 0.50, 0.72), vec3(1.0), sun * smoothstep(-0.05, 0.2, ndlFlat));
              // coin's feedback: right under the camera the paint thins to a tint (it would fill the bottom of the
              // screen when the camera rides low behind a descent)
              float nearK = 0.55 + 0.45 * smoothstep(PAINT_NEAR0, PAINT_NEAR1, distance(vWorld, cameraPosition));
              col = mix(col, pc, body * nearK);
              col = mix(col, uInk, clamp(ink, 0.0, 1.0) * 0.92 * nearK);
            }
          }
        }
        #ifdef SNOW_DEBUG
        col = vec3(step(0.5, rk), step(0.5, rockPre) * (1.0 - step(0.5, rk)), (1.0 - grm) * (1.0 - step(0.5, rockPre)));
        #endif
        gl_FragColor = vec4(col, 1.0);
        #ifndef SNOW_DEBUG
        #ifdef JJ_HAZE
        gl_FragColor.rgb = jjHaze(gl_FragColor.rgb, vWorld);
        #else
        #include <fog_fragment>
        #endif
        #endif
        #include <colorspace_fragment>
      }`,
  });
}
