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
  light: { SUN_ELEVATION: 25 * DEG, SUN_AZIMUTH: 48 * DEG, SUN_COLOUR: '#FFE7C2', FOG_DENSITY: 0.0011 },
  rock: { colour: '#7A7468', shade: '#4A4C5C', slope: [0.27, 0.42] }, // 1 - n.y: from 43 degrees (a trace) to 54 degrees (all rock): the real heightmap slope
  zoneGrade: { snowShadow: '#A9C4F5', snowAway: '#C3D5F7', fog: 0.0006 }, // the glacier's zone grade (glacier/identity.js) as it was
};
/** The Glacier's look after PR 1 of the glacier look plan: values from the real clip (sky/light extract): a paler sky and haze, a high-ish sun
 *  that sits ahead of the rider, slate-blue shade, dark rock and dark firs. Every key can be put back with `?look=v1`. */
const GLACIER_LOOK = {
  v1: false,
  palette: {
    // visual pass 3: the clip's lit snow measures #E8E5ED to #F8F6FB and its shade a clean light blue, so the lit snow goes near white and the shade lighter
    snowSun: '#F3F1F8', snowAway: '#B3BEE4', snowShadow: '#8597CC', // lit snow just under white, away faces and shade carry the form
    skyTop: '#4F7FD0', skyMid: '#7E9DD7', skyHorizon: '#C4CCEA', haze: '#C9D0EC', sun: '#FFF6F2', cloudShade: '#B4BEDE',
    mountainRock: '#42465A', firGreen: '#24352F',
  },
  // the sun: about 10 degrees to the RIGHT of downhill (negative = right), as in the clip, where it is ahead of a rider going downhill (glacier-look/00-baseline/README.md)
  light: { SUN_ELEVATION: 25 * DEG, SUN_AZIMUTH: -10 * DEG, SUN_COLOUR: '#FFF0F1', FOG_DENSITY: 0.0009 },
  rock: { colour: '#5A5D6E', shade: '#3A3F55', slope: [0.30, 0.38] }, // a crisper edge: dark rock where the slope is over about 46 degrees
  // the zone grade takes the profile's shade colours, so zoneLook.js stops paling the shadows (it copies the grade into the uniforms every frame)
  zoneGrade: { snowShadow: '#8597CC', snowAway: '#B3BEE4', fog: 0.0006 },
  // depth haze (PLAN.md PR 3, shaderLib.js GLSL_HAZE): replaces three's FogExp2 for the glacier. len: m for 63% haze on a thick (valley) path; scale: m of
  // height over which the air thins; base: the valley floor's height (world y); max: the most haze any pixel gets. The colour is the sky's horizon colour.
  sky: { cirrus: 0.14, mass: 0.55, bankScale: 2.0, midEnd: 0.22, massEdge: [0.18, 0.5] }, // visual pass 3: the clip's sky is clear blue a few degrees up, with white cloud masses that have edges // review pass 2: soft cloud masses rather than streaky brush strokes
  // the far ranges' own face colours (backdrop/build.js): deeper shade and rock than the near snow, so the ridges keep their edge against the sky
  backdrop: { snowShadow: '#6A7EBC', snowAway: '#A2B0DC', rock: '#2A2D38' }, // visual pass 3: lighter snow faces (the clip's ranges read white), rock kept dark
  // visual pass 3: the clip's firs near the runs are loaded with snow (white tiers, dark green underneath), not dark cones; far cards a frosted grey-green
  trees: { firCap: 0.2, firCard: '#4F6068' },
  camera: { FAR: 16000 }, // the backdrop's far range stands 14 km out (the other maps keep 5,000)
  haze: { len: 5200, scale: 1500, base: -800, max: 0.92, col: '#BAC4E6', sunCol: '#E8E9F6' },
  // the snow surface (PLAN.md PR 7, snow.js): corduroy only on built park snow at half contrast with a wobbling spacing; wind/track mottling on open snow
  // (two scales, m, as a tilt of the shading normal, gone by `fade` m; off on tier low); built features mixed `packMix` toward ice blue; sparkle fades out by `sparkleFade` m (medium, high)
  snow: { cordContrast: 0.5, cordWobble: 0.35, mottle: { big: 7, small: 0.9, tiltBig: 0.4, tiltSmall: 0.22, fade: 120 }, pack: '#B7D7EC', packMix: 0.12, sparkleFade: 60, against: 0.15 }, // against: how much the snow toward the sun dims to lavender (map 1: 0.45); the clip keeps it bright
};
// per-map profiles: 540 INDY and Frozen Wood keep the old glacier look (a frozen copy) until the glacier is signed off; map 1 has none.
// `?look=v1` puts the glacier back to the old look whole (for comparison stills).
// Three Lines (Maple Acres, Peak Park, Petrov): matched to the official Shredders screenshots (Steam store, 23 shots) and the BWLZ Maple Acres run.
// The real snow in sun is near white (#EEEDF2 to #F8F7FA sampled), the shade a soft grey-lavender (#A4A8BC to #BFC2D0), not the Glacier's deep blue;
// the sky a deep blue at the top going to a pale haze at the horizon; the firs a dark green; the sun higher and warm; corduroy barely there.
const THREELINES_LOOK = {
  palette: {
    snowSun: '#EEF1FA', snowAway: '#AEC0E4', snowShadow: '#7F98CF', track: '#DDE3F2',
    skyTop: '#3F7AD6', skyMid: '#7AA7E4', skyHorizon: '#DFE8F6', haze: '#C8D8F0', sun: '#FFF3DC',
    mountainRock: '#6B7088', firGreen: '#3D5C4E', cloudShade: '#C9D2EA',
  },
  light: { SUN_ELEVATION: 34 * DEG, SUN_AZIMUTH: 40 * DEG, SUN_COLOUR: '#FFF1DC', FOG_DENSITY: 0.0011, GROOM_CONTRAST: 0.025 },
  mountains: { peak: 1.5, base: 1.4, haze: 0.15, cols: 0.6 }, // Peak visual pass round 1: taller, more jagged ranges behind Peak Park
  rock: { colour: '#7E879A', shade: '#5E677A', slope: [0.42, 0.5] }, // Peak visual pass round 1: the Steam shots' rock is a blue grey, showing only on near-vertical faces
};
const wantV1 = typeof location !== 'undefined' && new URLSearchParams(location.search).get('look') === 'v1';
const PROFILES = { glacier: wantV1 ? REAL_LOOK_V1 : GLACIER_LOOK, indy540: { ...REAL_LOOK_V1 }, frozenwood: { ...REAL_LOOK_V1 }, threelines: THREELINES_LOOK };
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
