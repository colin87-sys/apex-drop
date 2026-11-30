// APEX DROP next — the one ice chasm kit material (WS7).
//
// MeshStandard through core/materials.js (so the shared toon ramp, shade hue, halftone, rim, form
// and aerial hooks all apply) + the course graffiti atlas (map + alphaTest: decals cut out, plain
// faces sample the SOLID cell) + vertex colour, so every kit prop shares ONE program.
//
// 'chasmKit' hook. Per-instance parameters ride in instanceColor (SBandPool's colour slot), which
// is NOT used as a tint here:
//   x  decal selector: geometry whose aKit.x is k > 0 is collapsed unless x == k (wall panels
//      carry several tag variants in one geometry, one draw)
//   y  self-glow gain (glowing edges, abyss crystal cores)
//   z  palette: 0 ice, 1 violet abyss crystal (blue -> violet / magenta remap), 2 cloud (weaker
//      hue keep: the shade band runs violet-magenta)
// Per vertex aKit.y is the self-glow amount (pale bevel strips, fracture lines, neon tags), added
// as emissive in the albedo colour, so those strips keep their hue in the shade band too.

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../../core/materials.js';
import { courseAtlas } from '../../course/atlas.js';

export const KIT_UNIFORMS = {
  uKitGlow: { value: 0.55 },
  // shade keep: share of the ice's own hue kept in the shade band (the global toon shade pulls
  // every albedo toward the biome indigo; ice keeps a deep electric blue instead of lavender)
  uKitKeep: { value: 0.8 },
  // ...and that kept hue is pushed toward violet (walls and crystals shade violet, not royal blue)
  uKitShadeHue: { value: new THREE.Vector4(0.72, 0.26, 1.0, 0.72) }, // rgb (max 1), mix
  // distance haze: far props fade toward a light lavender (from, to view metres, amount)
  uKitHaze: { value: new THREE.Vector3(120, 560, 0.4) },
  uKitHazeCol: { value: new THREE.Color(0xb7a2ff) },
};

const VERT_PARS = /* glsl */ `
attribute vec2 aKit;
varying float vKitGlow;
varying float vKitKeep;
uniform float uKitGlow;
`;

const COLOR_VERTEX = /* glsl */ `
#if defined( USE_INSTANCING_COLOR )
  float kSel = instanceColor.x;
  float kGain = instanceColor.y;
  float kPal = instanceColor.z;
#else
  float kSel = 0.0;
  float kGain = 1.0;
  float kPal = 0.0;
#endif
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR
  vColor.xyz *= color.xyz;
  // violet abyss palette: ice blue -> violet, pale -> pink-lilac
  float kAb = step( 0.5, kPal ) * step( kPal, 1.5 );
  vec3 kV = vec3( clamp( vColor.g * 0.55 + vColor.b * 0.25, 0.0, 1.0 ), vColor.g * 0.2, vColor.b );
  vColor.xyz = mix( vColor.xyz, kV, kAb );
#endif
vKitGlow = aKit.y * kGain * uKitGlow + step( 0.5, kPal ) * step( kPal, 1.5 ) * 0.3; // abyss crystals: a lit core
vKitKeep = 1.0 - 0.4 * step( 1.5, kPal ); // clouds: shade keeps some pink (pushed violet)
`;

const BEGIN_VERTEX = /* glsl */ `
#include <begin_vertex>
if ( aKit.x > 0.5 && abs( aKit.x - kSel ) > 0.5 ) transformed = vec3( 0.0 );
`;

const FRAG_PARS = /* glsl */ `
varying float vKitGlow;
varying float vKitKeep;
uniform float uKitKeep;
uniform vec4 uKitShadeHue;
uniform vec3 uKitHaze;
uniform vec3 uKitHazeCol;
`;

const EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vKitGlow;
`;

// after the global toon END (which pulls the shade band toward the biome hue): give saturated
// ice part of its own hue back at the same brightness, so shade on ice reads deep electric blue /
// violet rather than grey-lavender.
const KEEP = /* glsl */ `
{
  vec3 kA = max( diffuseColor.rgb, vec3( 1e-3 ) );
  float kMx = max( kA.r, max( kA.g, kA.b ) );
  float kSat = ( kMx - min( kA.r, min( kA.g, kA.b ) ) ) / kMx;
  vec3 kI = reflectedLight.indirectDiffuse;
  vec3 kL = vec3( 0.2126, 0.7152, 0.0722 );
  vec3 kH = mix( kA / kMx, uKitShadeHue.rgb, uKitShadeHue.a ) * kMx;
  vec3 kOwn = dot( kI, kL ) * kH / max( dot( kH, kL ), 1e-3 );
  reflectedLight.indirectDiffuse = mix( kI, kOwn, uKitKeep * vKitKeep * smoothstep( 0.2, 0.6, kSat ) );
}
#include <aomap_fragment>
`;

// distance haze toward light lavender (after the lit colour, before the shared fog / aerial)
const HAZE = /* glsl */ `
{
  float kD = smoothstep( uKitHaze.x, uKitHaze.y, length( vViewPosition ) ) * uKitHaze.z;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, uKitHazeCol * max( max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) ), 0.35 ), kD );
}
#include <fog_fragment>
`;

function injectKit(shader) {
  if (!shader.vertexShader.includes('#include <color_vertex>')) return;
  Object.assign(shader.uniforms, KIT_UNIFORMS);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\n' + VERT_PARS)
    .replace('#include <color_vertex>', COLOR_VERTEX)
    .replace('#include <begin_vertex>', BEGIN_VERTEX);
  let fs = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS);
  fs = fs.replace('#include <emissivemap_fragment>', EMISSIVE);
  // after the toon hook's shade recolour (it sits right after lights_fragment_end)
  fs = fs.replace('#include <aomap_fragment>', KEEP);
  fs = fs.replace('#include <fog_fragment>', HAZE);
  shader.fragmentShader = fs;
}

let _mat = null;

/** The shared kit material (one per page). */
export function chasmKitMaterial() {
  if (_mat) return _mat;
  const m = makeMaterial('standard', {
    vertexColors: true,
    roughness: 0.5,
    metalness: 0,
    map: courseAtlas(),
    alphaTest: 0.5,
  });
  m.name = 'chasm:ice';
  chainHook(m, 'chasmKit', injectKit);
  _mat = m;
  return m;
}
