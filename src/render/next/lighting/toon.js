// APEX DROP next — global cel lighting + halftone shade (owned by WS2).
//
// Street-graffiti cel style. Two shader hooks, chained from the registry onCreate:
//
// 'toon' (every lit material adopted through core/materials.js: standard / physical / lambert /
// phong, the rider's 'Wearables', course and scenery; skipped when material.userData.noToon):
//   - replaces the sun's N.L with a HARD 2-tone ramp (optional 3rd band via toonMid < 1) of
//     N.L x the cascade shadow factor, so cast shadows and the terminator share one crisp edge
//     (the PCF penumbra collapses to a thin anti-aliased step); a faint painted gradient on the
//     lit side (toonForm) keeps big forms from reading flat,
//   - recolours the shade band: the ambient keeps its brightness but takes a deep saturated
//     per-biome hue (indigo on snow, plum on rock, violet at sunset). The hue is max-normalised
//     (a saturated blue does not blow up the way a luma-normalised one does) and applied to the
//     albedo's value, weaker on saturated albedos so a yellow kicker stays ochre in shade while
//     white snow and grey rock take the full hue,
//   - matte: sun specular scaled and clamped, env specular clamped.
//
// 'halftone' (every lit material, including the terrain / vista / water family that light
// themselves with WS3's TOON_LIGHT; skipped when material.userData.noHalftone):
//   - a screen-space dot screen (45 degree grid, cell size in pixels scaled with the drawing
//     buffer height so dots keep their on-screen size when the AutoScaler drops resolution) in
//     the shade band, dots in a deep shade colour (multiplier), plus a sparse dot fringe on the
//     lit side of the terminator (comic gradient on curved forms),
//   - a per-biome shade multiplier (shadeMul) that deepens the whole shade band.
//   For the WS3 family the shade mask is rebuilt from the same quantity TOON_LIGHT uses (sun
//   term of the standard lighting relative to a fully lit surface) with WS3's own band edge
//   (tBandE, tVis in scope), so the dots start exactly at their terminator. The hook is chained
//   on a microtask after creation so it runs after the creator's own hooks (terrain/vista/water).
//   WS3 can instead paste HALFTONE_PARS / halftoneApply() themselves and set noHalftone.
//
// One set of shared uniform objects, updated once per frame by lighting/index.js.
//
// The shadow factor is recovered inside RE_Direct as max3(light colour) / max3(unshadowed sun):
// every directional light in the next backend is a CSM cascade of the one sun, with the same
// colour and intensity, and CSM's fade mode calls RE_Direct with the full (shadowed) light and
// blends the results, so the ramp is applied per cascade before the blend.

import * as THREE from 'three';

export const TOON = {
  uApexToonKey: { value: 1 }, // max3 of the unshadowed sun colour x intensity (linear)
  uApexToonBand: { value: new THREE.Vector4(0.06, 0.5, 1.0, 0.018) }, // edge1, edge2, mid, soft
  uApexToonAmt: { value: 1.0 }, // 0 = plain Lambert N.L, 1 = full ramp
  uApexToonForm: { value: 0.1 }, // lit-side painted gradient depth (0 = flat lit band)
  uApexToonShade: { value: new THREE.Vector4(1, 1, 1, 0) }, // shade hue (max-normalised rgb), amount
  uApexToonSpec: { value: 0.5 }, // direct specular scale
  uApexToonGrad: { value: 0.0 }, // painted lit-band gradient toward grazing (saturated paint)
};

export const HALFTONE = {
  uApexDot: { value: new THREE.Vector4(6, 0.35, 0.12, 1) }, // cell px, shade coverage, fringe coverage, amount
  uApexDotCol: { value: new THREE.Vector3(0.5, 0.45, 0.9) }, // dot colour (linear multiplier)
  uApexShadeMul: { value: new THREE.Vector4(1, 1, 1, 0) }, // shade band multiplier rgb, amount
  uApexDotEdge: { value: new THREE.Vector2(0.06, 0.018) }, // terminator edge, soft (non-toon materials)
  uApexDotFar: { value: new THREE.Vector3(60, 400, 0.4) }, // fade from, to (view metres), dot amount kept far
};

const PARS = /* glsl */ `
uniform float uApexToonKey;
uniform vec4 uApexToonBand;
uniform float uApexToonAmt;
uniform float uApexToonForm;
float apexToonRamp( float x ) {
  float w = uApexToonBand.w;
  float a = smoothstep( uApexToonBand.x - w, uApexToonBand.x + w, x );
  float b = smoothstep( uApexToonBand.y - w, uApexToonBand.y + w, x );
  // faint painted gradient across the lit band (not a band: a slow ramp)
  float f = 1.0 - uApexToonForm * ( 1.0 - smoothstep( uApexToonBand.x, 0.75, x ) );
  return ( a * uApexToonBand.z + b * ( 1.0 - uApexToonBand.z ) ) * f;
}
float apexToonLit = 0.0; // how lit this fragment is (0 shade .. 1 lit), for the shade hue / halftone
float apexToonK = 0.0;   // N.L x shadow (the ramp input), for the halftone fringe
float apexToonN = -1.0;  // raw N.L of the key (the form gradient's core shadow)
vec3 apexToonIrradiance( float ndl, vec3 col ) {
  apexToonN = max( apexToonN, ndl );
  float n = saturate( ndl );
  float s = clamp( max( col.r, max( col.g, col.b ) ) / max( uApexToonKey, 1e-4 ), 0.0, 1.0 );
  vec3 full = col / max( s, 1e-3 );
  float r = apexToonRamp( n * s );
  apexToonLit = max( apexToonLit, smoothstep( uApexToonBand.x - uApexToonBand.w, uApexToonBand.x + uApexToonBand.w, n * s ) );
  apexToonK = max( apexToonK, n * s );
  return mix( n * col, r * full, uApexToonAmt );
}
`;

// In shade (1 - lit) the ambient (sky light + IBL: all a shadowed surface receives) keeps its
// brightness but takes the shade hue on the albedo's value: a hue blend, not a multiply, so
// orange rock can reach plum and white snow indigo.
const END = /* glsl */ `
{
  vec3 tInd = reflectedLight.indirectDiffuse;
  vec3 tAlb = max( diffuseColor.rgb, vec3( 1e-3 ) );
  float tAMx = max( tAlb.r, max( tAlb.g, tAlb.b ) );
  float tAMn = min( tAlb.r, min( tAlb.g, tAlb.b ) );
  float tSat = ( tAMx - tAMn ) / tAMx;
  // ambient level the surface receives (albedo divided out, luma-weighted)
  float tIrr = dot( tInd, vec3( 0.2126, 0.7152, 0.0722 ) ) / max( dot( tAlb, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-3 );
  vec3 tHue = uApexToonShade.rgb * tAMx * tIrr;
  // self-lit surfaces (ring tubes, signs: emissive >= ~0.4) keep their own hue in shade
  float tE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  float tW = uApexToonShade.a * ( 1.0 - apexToonLit ) * ( 1.0 - smoothstep( 0.1, 0.4, tE ) ) * mix( 1.0, 0.3, tSat );
  reflectedLight.indirectDiffuse = mix( tInd, tHue, tW );
  // painted gradient on big lit faces: saturated paint runs "value down, chroma up" toward
  // grazing view angles (yellow -> orange across a kicker face, pink -> magenta); whites and
  // greys are untouched (albedo / its max is ~1 there)
  float tG = uApexToonGrad * apexToonLit * smoothstep( 0.15, 0.95, 1.0 - saturate( dot( normalize( geometryNormal ), geometryViewDir ) ) );
  reflectedLight.directDiffuse *= mix( vec3( 1.0 ), tAlb / tAMx, tG * smoothstep( 0.15, 0.5, tSat ) );
  // matte paint: weaker sun highlights, and no grazing-angle fireflies
  reflectedLight.directSpecular = min( reflectedLight.directSpecular * uApexToonSpec, vec3( 1.0 ) );
  reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, vec3( 1.5 ) );
}
`;

// Hero (rider) key: the cel ramp on the rider reads a view-space key swung side-on (lighting/
// index.js sets it from the world key's screen side), so a rider seen from behind splits into a
// lit side and a shade side instead of reading as one flat lit colour.
export const HERO = {
  uApexHeroKey: { value: new THREE.Vector3(0.8, 0.5, 0.3).normalize() },
};

const CHUNKS = [
  'lights_physical_pars_fragment',
  'lights_lambert_pars_fragment',
  'lights_phong_pars_fragment',
];
const IRR = /vec3 irradiance = dotNL \* directLight\.color;/g;
const IRR_TOON = 'vec3 irradiance = apexToonIrradiance( dot( geometryNormal, directLight.direction ), directLight.color );';

const _patched = {};
function patched(name) {
  if (_patched[name] === undefined) {
    const src = THREE.ShaderChunk[name] || '';
    _patched[name] = IRR.test(src) ? PARS + src.replace(IRR, IRR_TOON) : null;
    IRR.lastIndex = 0;
  }
  return _patched[name];
}

/** onBeforeCompile hook (chain it with core/materials.js chainHook(mat, 'toon', injectToon)). */
export function injectToon(shader) {
  let fs = shader.fragmentShader;
  let hit = false;
  for (const name of CHUNKS) {
    const inc = `#include <${name}>`;
    if (!fs.includes(inc)) continue;
    const body = patched(name);
    if (!body) continue;
    fs = fs.replace(inc, body);
    hit = true;
  }
  if (!hit || !fs.includes('#include <lights_fragment_end>')) return;
  Object.assign(shader.uniforms, TOON);
  fs = fs
    .replace('#include <common>', '#include <common>\nuniform vec4 uApexToonShade;\nuniform float uApexToonSpec;\nuniform float uApexToonGrad;')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + END);
  shader.fragmentShader = fs;
}

/** onBeforeCompile hook for riders, chained AFTER 'toon': the ramp reads the hero key. */
export function injectHeroKey(shader) {
  const from = 'apexToonIrradiance( dot( geometryNormal, directLight.direction )';
  if (!shader.fragmentShader.includes(from)) return;
  Object.assign(shader.uniforms, HERO);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uApexHeroKey;')
    .split(from)
    .join('apexToonIrradiance( dot( geometryNormal, uApexHeroKey )');
}

// ------------------------------------------------------------------------------- form
//
// Painted gradient on big forms (round 4). A hard cel band alone leaves every big face one flat
// value; the key art paints each face: the lit band runs from the paint value on faces lit like
// flat ground, through a cool hue-shifted tint toward the terminator, to a warm highlight on
// faces turned to the key; the shade band deepens into a core on faces turned away from the key
// (lighter where it faces the sky). Graded relative to how lit FLAT ground is, so a flat lane
// keeps its pure paint value (pure white lit snow). Multiplies the lit colour; no extra draws.
// Applied to every lit non-hero material, including WS3's TOON_LIGHT family (terrain, vista,
// water: the sun term is rebuilt before TOON_LIGHT rewrites the light, like the old halftone
// did) and WS4's course (after their shade hook). Opt out: userData.noForm.
export const FORM = {
  uApexForm: { value: new THREE.Vector4(0.5, 0.45, 0.6, 1) }, // lit gradient, core, warm highlight, amount
  uApexFormLo: { value: new THREE.Vector3(0.8, 0.78, 1) }, // tint toward the terminator (multiplier)
  uApexFormHi: { value: new THREE.Vector3(1.05, 0.95, 0.8) }, // warm highlight (multiplier)
  uApexFormCore: { value: new THREE.Vector3(0.6, 0.55, 0.9) }, // core shade (multiplier)
  uApexFormEl: { value: new THREE.Vector3(-0.5, -0.14, 0.5) }, // ground ramp: full at, ends at (sine of elevation), strength
};

export const FORM_PARS = /* glsl */ `
uniform vec4 uApexForm;
uniform vec3 uApexFormLo;
uniform vec3 uApexFormHi;
uniform vec3 uApexFormCore;
float apexFormK = 1.0; // N.L x shadow of the key (relative to a fully lit face)
uniform vec3 uApexFormEl; // ground ramp: elevation where it is full, where it ends, strength
// lit: 0 shade .. 1 lit; k: N.L x shadow; ndl: raw N.L; up: normal . world up; kf: N.L of flat
// ground; el: sine of the fragment's elevation seen from the camera (world, pitch independent);
// keep: 0 = none
vec3 apexForm( vec3 col, float lit, float k, float ndl, float up, float kf, float el, vec3 alb, float keep ) {
  // saturated paint grades in its own hue (value down, chroma up: yellow -> orange, orange ->
  // red), never toward the biome tint (lavender on yellow = grey, indigo on orange = brown)
  vec3 fA = max( alb, vec3( 1e-3 ) );
  float fMx = max( fA.r, max( fA.g, fA.b ) );
  vec3 fHue = fA / fMx;
  float fPaint = smoothstep( 0.25, 0.65, ( fMx - min( fA.r, min( fA.g, fA.b ) ) ) / fMx );
  vec3 fLoT = mix( uApexFormLo, mix( vec3( 0.72 ), vec3( 1.0 ), fHue * fHue ), fPaint );
  vec3 fCoT = mix( uApexFormCore, mix( vec3( 0.45 ), vec3( 0.95 ), fHue * fHue ), fPaint );
  float r = k / max( kf, 0.2 );
  float lo = ( 1.0 - smoothstep( 0.12, 0.95, r ) ) * uApexForm.x;
  float hi = smoothstep( 1.05, 1.7, r ) * uApexForm.z;
  // painted value ramp over the whole view: the ground at the player's feet runs cool and a
  // little deeper (an illustrator's foreground), lit faces above eye level warm up (gold peaks)
  float gnd = ( 1.0 - smoothstep( uApexFormEl.x, uApexFormEl.y, el ) ) * uApexFormEl.z;
  hi = max( hi, smoothstep( 0.03, 0.3, el ) * uApexForm.z * 0.6 );
  vec3 litM = mix( vec3( 1.0 ), fLoT, max( lo, gnd ) ) * mix( vec3( 1.0 ), uApexFormHi, hi );
  float core = smoothstep( -0.02, -0.55, ndl ) * ( 1.0 - 0.6 * clamp( up, 0.0, 1.0 ) ) * uApexForm.y;
  vec3 shM = mix( vec3( 1.0 ), fCoT, max( core, gnd * 0.6 ) );
  return col * mix( vec3( 1.0 ), mix( shM, litM, lit ), keep * uApexForm.w );
}
`;

const FORM_K = /* glsl */ `
{
  #if NUM_DIR_LIGHTS > 0
    vec3 fSun = directionalLights[ 0 ].color * RECIPROCAL_PI;
  #else
    vec3 fSun = vec3( 0.0 );
  #endif
  const vec3 fLm = vec3( 0.2126, 0.7152, 0.0722 );
  float fRef = dot( diffuseColor.rgb * fSun, fLm );
  apexFormK = fRef > 1e-6 ? dot( reflectedLight.directDiffuse, fLm ) / fRef : 0.0;
}
`;

function formApply(litExpr, kExpr, ndlExpr) {
  return /* glsl */ `
{
  #if NUM_DIR_LIGHTS > 0
    vec3 fL = directionalLights[ 0 ].direction;
  #else
    vec3 fL = vec3( 0.0, 1.0, 0.0 );
  #endif
  vec3 fUpV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  float fE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  float fEl = dot( -vViewPosition, fUpV ) / max( length( vViewPosition ), 1e-3 );
  outgoingLight = apexForm( outgoingLight, ${litExpr}, ${kExpr}, ${ndlExpr}, dot( normal, fUpV ), dot( fUpV, fL ), fEl, diffuseColor.rgb, 1.0 - smoothstep( 0.1, 0.4, fE ) );
}
`;
}

/** onBeforeCompile hook: chain it after the creator's own hooks (late), before 'rim'. */
export function injectForm(shader) {
  let fs = shader.fragmentShader;
  if (!fs.includes('#include <lights_fragment_end>') || !fs.includes('#include <opaque_fragment>')) return;
  if (!fs.includes('totalEmissiveRadiance') || !fs.includes('#include <normal_fragment_begin>')) return;
  if (!fs.includes('vViewPosition')) return;
  let apply;
  if (fs.includes('apexToonLit')) {
    // cel-lit by the 'toon' hook
    apply = formApply('apexToonLit', 'apexToonK', 'apexToonN');
  } else if (fs.includes('vec2 tBandE')) {
    // WS3 TOON_LIGHT family: their band edge and baked sun visibility are in scope
    fs = fs.replace('#include <lights_fragment_end>', FORM_K + '\n#include <lights_fragment_end>');
    apply = formApply('smoothstep( tBandE.x - 0.02, tBandE.x + 0.02, apexFormK * tVis )', 'apexFormK * tVis', 'dot( normal, fL )');
  } else {
    return;
  }
  Object.assign(shader.uniforms, FORM);
  fs = fs
    .replace('#include <common>', '#include <common>\n' + FORM_PARS)
    .replace('#include <opaque_fragment>', apply + '\n#include <opaque_fragment>');
  shader.fragmentShader = fs;
}

// ------------------------------------------------------------------------------- halftone

/** Shared GLSL: uniforms + the dot screen. Paste after #include <common>. */
export const HALFTONE_PARS = /* glsl */ `
uniform vec4 uApexDot;
uniform vec3 uApexDotCol;
uniform vec4 uApexShadeMul;
uniform vec2 uApexDotEdge;
uniform vec3 uApexDotFar;
float apexHtK = 1.0;
// coverage 0..~0.75 of a 45-degree dot grid in screen pixels, anti-aliased over ~1 px
float apexDotMask( float cov ) {
  vec2 p = gl_FragCoord.xy / uApexDot.x;
  p = vec2( p.x + p.y, p.y - p.x ) * 0.70710678;
  vec2 f = fract( p ) - 0.5;
  float r = sqrt( clamp( cov, 0.0, 0.75 ) * 0.31831 );
  float aa = 0.8 / uApexDot.x;
  return ( 1.0 - smoothstep( r - aa, r + aa, length( f ) ) ) * step( 0.004, cov );
}
// shade multiplier + dots on a colour. lit: 0 shade .. 1 lit; k: N.L x shadow; edge: terminator
vec3 apexHalftone( vec3 col, float lit, float k, float edge, float keep, float dist ) {
  float sh = 1.0 - lit;
  col *= mix( vec3( 1.0 ), uApexShadeMul.rgb, sh * uApexShadeMul.a * keep );
  // dots ONLY inside the shade band (lit faces stay clean paint); uApexDot.z is a narrow dot
  // fringe on the shade side of the terminator, fading in from the edge (follows the form)
  float cov = uApexDot.y * sh * ( 1.0 - uApexDot.z * ( 1.0 - smoothstep( 0.0, edge, k ) ) );
  // far surfaces keep fewer dots (distant ranges read as tone, not speckle)
  float far = mix( 1.0, uApexDotFar.z, smoothstep( uApexDotFar.x, uApexDotFar.y, dist ) );
  float d = apexDotMask( cov ) * uApexDot.w * keep * far;
  return col * mix( vec3( 1.0 ), uApexDotCol, d );
}
`;

/** GLSL for materials that use the standard lights (not the toon ramp): sun term relative to a
 *  fully lit surface, the quantity TOON_LIGHT bands. Paste BEFORE #include <lights_fragment_end>. */
export const HALFTONE_K = /* glsl */ `
{
  #if NUM_DIR_LIGHTS > 0
    vec3 hSun = directionalLights[ 0 ].color * RECIPROCAL_PI;
  #else
    vec3 hSun = vec3( 0.0 );
  #endif
  const vec3 hL = vec3( 0.2126, 0.7152, 0.0722 );
  float hRef = dot( diffuseColor.rgb * hSun, hL );
  apexHtK = hRef > 1e-6 ? dot( reflectedLight.directDiffuse, hL ) / hRef : 0.0;
}
`;

/** GLSL applying the halftone to outgoingLight; paste BEFORE #include <opaque_fragment>. */
export function halftoneApply(litExpr, kExpr, edgeExpr) {
  return /* glsl */ `
{
  float hE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  float hKeep = 1.0 - smoothstep( 0.1, 0.4, hE );
  outgoingLight = apexHalftone( outgoingLight, ${litExpr}, ${kExpr}, ${edgeExpr}, hKeep, length( vViewPosition ) );
}
`;
}

/** onBeforeCompile hook: chain it LAST (after the creator's own hooks) with
 *  chainHook(mat, 'halftone', injectHalftone). */
export function injectHalftone(shader) {
  let fs = shader.fragmentShader;
  if (!fs.includes('#include <lights_fragment_end>') || !fs.includes('#include <opaque_fragment>')) return;
  // surfaces that already print their own shade dots (WS3 terrain TOON_LIGHT: tDots, WS4 course
  // shade hook: uCourseHT): a second, differently sized screen would beat into a cross-hatch moire
  if (fs.includes('tDots(') || fs.includes('uCourseHT')) return;
  if (!fs.includes('totalEmissiveRadiance') || !fs.includes('vViewPosition')) return;
  let apply;
  if (fs.includes('apexToonLit')) {
    // cel-lit by the 'toon' hook
    apply = halftoneApply('apexToonLit', 'apexToonK', 'uApexToonBand.x');
  } else {
    fs = fs.replace('#include <lights_fragment_end>', HALFTONE_K + '\n#include <lights_fragment_end>');
    if (fs.includes('vec2 tBandE')) {
      // WS3 TOON_LIGHT family: their band edge and baked sun visibility are in scope
      apply = halftoneApply('smoothstep( tBandE.x, tBandE.y, apexHtK * tVis )', 'apexHtK * tVis', 'tBandE.y');
    } else {
      apply = halftoneApply(
        'smoothstep( uApexDotEdge.x - uApexDotEdge.y, uApexDotEdge.x + uApexDotEdge.y, apexHtK )',
        'apexHtK',
        'uApexDotEdge.x'
      );
    }
  }
  Object.assign(shader.uniforms, HALFTONE);
  fs = fs
    .replace('#include <common>', '#include <common>\n' + HALFTONE_PARS)
    .replace('#include <opaque_fragment>', apply + '\n#include <opaque_fragment>');
  shader.fragmentShader = fs;
}
