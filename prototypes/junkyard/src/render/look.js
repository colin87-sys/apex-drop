// Per-map look profiles (glacier-faithful PLAN V2 to V12): the Glacier is a colder, harder-lit place than map 1: a lower, warmer sun, snow that is
// not paper white (so form and the rider read), a deeper blue sky, long fog, rock where the real slope is too steep to hold snow, frost-grey firs.
// Map 1 has no profile (null): nothing below runs for it, and its uniforms keep the defaults that make the rock term a no-op.
// The profile edits config's PALETTE and LIGHT once, before shaderLib builds its uniforms (shaderLib.js imports this first).
import * as THREE from 'three';
import { PALETTE, LIGHT, CAMERA } from '../config.js';
import { MAP_ID } from '../park/map.js';

const DEG = Math.PI / 180;
/** The look the Glacier, 540 Indy and Frozen Wood had before the glacier look plan (PLAN.md PR 1), frozen: `?look=v1` and the two other maps use it. */
const REAL_LOOK_V1 = {
  v1: true,
  palette: {
    snowSun: '#E2E9F6', snowAway: '#8EA4D6', snowShadow: '#7088C2', // exposure: the lit snow sits under white, shade and away faces carry the form
    skyTop: '#2C62B5', skyMid: '#4A84CC', skyHorizon: '#B9D3EE', haze: '#C8D8EC', sun: '#FFE7C2',
    mountainRock: '#464E63', firGreen: '#5A7A80', // frost: pale blue-green firs
  },
  light: { SUN_ELEVATION: 25 * DEG, SUN_AZIMUTH: 48 * DEG, SUN_COLOUR: '#FFE7C2', FOG_DENSITY: 0.0009 },
  rock: { colour: '#7A7468', shade: '#4A4C5C', slope: [0.27, 0.42] }, // 1 - n.y: from 43 degrees (a trace) to 54 degrees (all rock): the real heightmap slope
  zoneGrade: { snowShadow: '#A9C4F5', snowAway: '#C3D5F7', fog: 0.0006 }, // the glacier's zone grade (glacier/identity.js) as it was
};
/** The Glacier's look after PR 1 of the glacier look plan: values from the real clip (sky/light extract): a paler sky and haze, a high-ish sun
 *  that sits ahead of the rider, slate-blue shade, dark rock and dark firs. Every key can be put back with `?look=v1`. */
const GLACIER_LOOK = {
  v1: false,
  palette: {
    snowSun: '#DCD9E6', snowAway: '#98A9D8', snowShadow: '#6E86BE', // lit snow just under white, away faces and shade carry the form
    skyTop: '#6D88C2', skyMid: '#8799CB', skyHorizon: '#A5B0D5', haze: '#B5BEE2', sun: '#FFF0F1', cloudShade: '#9AA7CC',
    mountainRock: '#42465A', firGreen: '#24352F',
  },
  // the sun: about 10 degrees to the RIGHT of downhill (negative = right), as in the clip, where it is ahead of a rider going downhill (glacier-look/00-baseline/README.md)
  light: { SUN_ELEVATION: 25 * DEG, SUN_AZIMUTH: -10 * DEG, SUN_COLOUR: '#FFF0F1', FOG_DENSITY: 0.0009 },
  rock: { colour: '#5A5D6E', shade: '#3A3F55', slope: [0.30, 0.38] }, // a crisper edge: dark rock where the slope is over about 46 degrees
  // the zone grade takes the profile's shade colours, so zoneLook.js stops paling the shadows (it copies the grade into the uniforms every frame)
  zoneGrade: { snowShadow: '#6E86BE', snowAway: '#98A9D8', fog: 0.0006 },
  // depth haze (PLAN.md PR 3, shaderLib.js GLSL_HAZE): replaces three's FogExp2 for the glacier. len: m for 63% haze on a thick (valley) path; scale: m of
  // height over which the air thins; base: the valley floor's height (world y); max: the most haze any pixel gets. The colour is the sky's horizon colour.
  sky: { cirrus: 0.14, mass: 0.55, bankScale: 2.0 }, // review pass 2: soft cloud masses rather than streaky brush strokes
  // the far ranges' own face colours (backdrop/build.js): deeper shade and rock than the near snow, so the ridges keep their edge against the sky
  backdrop: { snowShadow: '#4A5E9E', snowAway: '#7F92C6', rock: '#2A2D38' },
  camera: { FAR: 16000 }, // the backdrop's far range stands 14 km out (the other maps keep 5,000)
  haze: { len: 5200, scale: 1500, base: -800, max: 0.92, col: '#A5B0D5', sunCol: '#D6D8EC' },
  // the snow surface (PLAN.md PR 7, snow.js): corduroy only on built park snow at half contrast with a wobbling spacing; wind/track mottling on open snow
  // (two scales, m, as a tilt of the shading normal, gone by `fade` m; off on tier low); built features mixed `packMix` toward ice blue; sparkle fades out by `sparkleFade` m (medium, high)
  snow: { cordContrast: 0.5, cordWobble: 0.35, mottle: { big: 7, small: 0.9, tiltBig: 0.4, tiltSmall: 0.22, fade: 120 }, pack: '#B7D7EC', packMix: 0.12, sparkleFade: 60 },
};
/** The Yard (map 1) look pass: the glacier look's machinery (sky glow and cirrus, depth haze, authored backdrop, terrain shadows, snow surface) with
 *  values judged against frames of the reference gameplay tour (a bright, high-sun day: pale lavender haze, a deeper sky overhead, slate-blue shade,
 *  dark rock bands and trees on the far faces). Original scenery: the backdrop is the seeded generator with the Yard's own composition table below.
 *  Map 1's old look (no profile) is `?look=v1`. */
const YARD_LOOK = {
  v1: false,
  palette: {
    snowSun: '#D8D5E3', snowAway: '#A0AFDA', snowShadow: '#7189C2',
    skyTop: '#4268BC', skyMid: '#6585CC', skyHorizon: '#A9B6DE', haze: '#BEC6E6', sun: '#FFF6EE', cloudShade: '#A2AED2',
    mountainRock: '#3E4254', firGreen: '#2A3A36',
  },
  light: { SUN_ELEVATION: 26 * DEG, SUN_AZIMUTH: 25 * DEG, SUN_COLOUR: '#FFF6EE', FOG_DENSITY: 0.0009 },
  rock: { colour: '#5C5F6E', shade: '#363B50', slope: [0.34, 0.42], notBuilt: true, patch: true },
  // the zones' grades keep their own tints as offsets from DEFAULT_GRADE around these (zoneLook.js lookAt), so the shade stays this deep everywhere
  zoneBase: { snowShadow: '#7189C2', snowAway: '#A3B2DC' },
  sky: { cirrus: 0.0, mass: 0.35, bankScale: 2.9, bankElev: 1.7, glow: 0.4 },
  backdrop: {
    snowShadow: '#4C60A0', snowAway: '#8394C8', rock: '#2B2E3A',
    seed: 20261208,
    // the course runs pz -30 to 2,339 and drops 620 m; the valley carries on past the finish and bends right
    valley: { startZ: 2500, floorDrop: 300, dropOver: 2600, bendZ: 2900, bend: -0.0001 },
    shoulder: { from: 300, to: 1100, rise: 480, riseNoise: 180 },
    peaks: [
      { name: 'North Tooth', x: -2700, z: -1300, h: 1050, r: 1900, sharp: 1.6 },
      { name: 'Grey Wall', x: 2700, z: -700, h: 980, r: 2000, sharp: 1.4 },
      { name: 'Crane Peak', x: -3000, z: 1500, h: 900, r: 1900, sharp: 1.7 },
      { name: 'Scrap Horn', x: 2900, z: 2100, h: 950, r: 1800, sharp: 1.8 },
      { name: 'Long Ridge', x: -3500, z: 4200, h: 820, r: 2000, sharp: 1.3 },
      { name: 'East Dome', x: 3600, z: 4600, h: 860, r: 1800, sharp: 1.5 },
      { name: 'Back Dome', x: -600, z: -3500, h: 780, r: 2100, sharp: 1.2 },
      { name: 'Far Spire', x: -900, z: 8600, h: 1200, r: 2400, sharp: 2.0 },
    ],
    forest: { above: 950, slopeMax: 0.3, slopeMaxFar: 0.4, minOut: 450 },
    town: { z: 5400, r: 420, dx: 0, lake: { dx: -320, dz: 140, r: 180 } },
    lifts: [{ a: [-760, 2600], b: [-1250, 1600], n: 9 }, { a: [820, 1200], b: [1350, 300], n: 8 }],
    far: { from: 7000, to: 14000, y: 380, yNoise: 220 },
  },
  camera: { FAR: 16000 },
  haze: { len: 5200, scale: 1500, base: -900, max: 0.92, col: '#B4BEE0', sunCol: '#E2E2F0' },
  edgeTrees: true, // render/yardScenery.js: render-only stands outside the hard edges
  tshadowRange: [-320, -60, 320, 2400], // the terrain shadow's bake rect (map 1 has no FIELD_RANGE)
  snow: { cordContrast: 0.5, cordWobble: 0.35, mottle: { big: 7, small: 0.9, tiltBig: 0.4, tiltSmall: 0.22, fade: 120 }, pack: '#BCD8EC', packMix: 0.1, sparkleFade: 60 },
};
// per-map profiles: 540 INDY and Frozen Wood keep the old glacier look (a frozen copy) until the glacier is signed off.
// `?look=v1` puts the glacier and map 1 back to their old looks whole (for comparison stills).
const wantV1 = typeof location !== 'undefined' && new URLSearchParams(location.search).get('look') === 'v1';
const PROFILES = { glacier: wantV1 ? REAL_LOOK_V1 : GLACIER_LOOK, junkyard: wantV1 ? null : YARD_LOOK, indy540: { ...REAL_LOOK_V1 }, frozenwood: { ...REAL_LOOK_V1 } };
export const LOOK = PROFILES[MAP_ID] || null;
if (LOOK) { Object.assign(PALETTE, LOOK.palette); Object.assign(LIGHT, LOOK.light); if (LOOK.camera) Object.assign(CAMERA, LOOK.camera); }

/** Uniform values of the slope-keyed rock term (snow.js): off (the smoothstep never leaves 0) for a map without a profile. */
export function rockUniforms() {
  const r = LOOK?.rock;
  return {
    uRock: { value: new THREE.Color(r ? r.colour : '#000000') },
    uRockShade: { value: new THREE.Color(r ? r.shade : '#000000') },
    uRockSlope: { value: new THREE.Vector2(...(r ? r.slope : [2, 3])) },
  };
}
