// APEX DROP next — global toon lighting (owned by WS2).
//
// The toy-world render style: every lit material adopted through core/materials.js (standard,
// physical, lambert, phong families, the terrain/vista/water hooks built on them and the toy
// rider's 'Wearables' MeshStandardMaterial) gets one 'toon' hook that
//   - replaces the sun's N.L with a soft 2-3 band ramp (shadowed / mid / lit) with smoothed band
//     edges. The ramp input is N.L x the cascade shadow factor, so cast shadows and the
//     terminator fall on the same bands and soft PCF penumbrae read as a soft toy edge,
//   - tints the sky/ambient light (what shadowed surfaces receive) by a per-biome colour, so
//     shadows are coloured, never grey: cream snow goes lavender, orange rock goes plum, shade
//     goes deep blue,
//   - scales the sun's direct specular and clamps both specular terms (matte clay, no glossy
//     hot spots or grazing-angle fireflies).
// Materials with userData.noToon = true are skipped (the hook never chains in). One set of
// shared uniform objects, updated once per frame by lighting/index.js.
//
// The shadow factor is recovered inside RE_Direct as max3(light colour) / max3(unshadowed sun):
// every directional light in the next backend is a CSM cascade of the one sun, with the same
// colour and intensity, and CSM's fade mode calls RE_Direct with the full (shadowed) light and
// blends the results, so the ramp is applied per cascade before the blend.

import * as THREE from 'three';

export const TOON = {
  uApexToonKey: { value: 1 }, // max3 of the unshadowed sun colour x intensity (linear)
  uApexToonBand: { value: new THREE.Vector4(0.05, 0.42, 0.62, 0.06) }, // edge1, edge2, mid, soft
  uApexToonAmt: { value: 0.9 }, // 0 = plain Lambert N.L, 1 = full ramp
  uApexToonShade: { value: new THREE.Vector4(1, 1, 1, 0) }, // shade hue (luma-normalised rgb), amount
  uApexToonSpec: { value: 0.5 }, // direct specular scale
};

const PARS = /* glsl */ `
uniform float uApexToonKey;
uniform vec4 uApexToonBand;
uniform float uApexToonAmt;
float apexToonRamp( float x ) {
  float w = uApexToonBand.w;
  float a = smoothstep( uApexToonBand.x - w, uApexToonBand.x + w, x );
  float b = smoothstep( uApexToonBand.y - w, uApexToonBand.y + w, x );
  return a * uApexToonBand.z + b * ( 1.0 - uApexToonBand.z );
}
float apexToonLit = 0.0; // how lit this fragment is (ramp value), for the shade hue below
vec3 apexToonIrradiance( float ndl, vec3 col ) {
  float n = saturate( ndl );
  float s = clamp( max( col.r, max( col.g, col.b ) ) / max( uApexToonKey, 1e-4 ), 0.0, 1.0 );
  vec3 full = col / max( s, 1e-3 );
  float r = apexToonRamp( n * s );
  apexToonLit = max( apexToonLit, r );
  return mix( n * col, r * full, uApexToonAmt );
}
`;

// In shadow (1 - ramp) the ambient (sky light + IBL: all a shadowed surface receives) keeps its
// brightness but takes the shade hue, partly: a hue blend, not a multiply, so orange rock can
// reach plum and cream snow lavender (a multiply cannot add blue to an albedo that has none).
// Lit faces keep the plain ambient, so the warm key reads cream, not pink.
const END = /* glsl */ `
{
  vec3 tInd = reflectedLight.indirectDiffuse;
  float tL = dot( tInd, vec3( 0.2126, 0.7152, 0.0722 ) );
  // self-lit surfaces (ring tubes, signs: emissive >= ~0.4) keep their own hue in shade
  float tE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  float tW = uApexToonShade.a * ( 1.0 - apexToonLit ) * ( 1.0 - smoothstep( 0.1, 0.4, tE ) );
  reflectedLight.indirectDiffuse = mix( tInd, tL * uApexToonShade.rgb, tW );
  // matte clay: weaker sun highlights, and no grazing-angle fireflies (single bright MSAA
  // samples on silhouettes read as white sparkles along the ink lines)
  reflectedLight.directSpecular = min( reflectedLight.directSpecular * uApexToonSpec, vec3( 1.0 ) );
  reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, vec3( 1.5 ) );
}
`;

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
    .replace('#include <common>', '#include <common>\nuniform vec4 uApexToonShade;\nuniform float uApexToonSpec;')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + END);
  shader.fragmentShader = fs;
}
