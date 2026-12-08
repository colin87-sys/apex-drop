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
/** 540 INDY's look (the 540 Indy visual pass): the real course sits in the same mountains as the Glacier, under the same sky and sun, so it takes the
 *  Glacier's look whole; only the backdrop's composition is moved to this course's tiles (its valley opens past the finish, its town further out). */
const INDY_LOOK = {
  ...GLACIER_LOOK,
  // round 3: against the real frames the sky was a grey overcast dome; the clip's is a clear blue top with white banks low on the horizon,
  // and its far peaks are crisp white. A bluer top, fewer cloud masses, and less haze on the far ranges.
  palette: { ...GLACIER_LOOK.palette, skyTop: '#4F78C4', skyMid: '#7E98D0', skyHorizon: '#BAC4E4', haze: '#BAC4E4', cloudShade: '#C6CDE6' }, // round 4: the banks' shaded side near white, as in the clip
  sky: { ...GLACIER_LOOK.sky, mass: 0.3, cirrus: 0.1 },
  // round 5: the far ranges stayed grey because the haze itself was grey-lavender; the clip's air near the horizon is a pale, almost white blue
  haze: { ...GLACIER_LOOK.haze, len: 7000, max: 0.8, col: '#BAC4E4', sunCol: '#E6E8F4' },
  // the course is built snow from the start to past the finish: its 44 to 50 degree landings are not rock (the valley walls either side still are)
  // round 2: the course's walls are bare scree and cliff above the tree line (no trees in the real course), so the rock is a step darker than the glacier's
  rock: { colour: '#4C4F60', shade: '#2C3145', slope: GLACIER_LOOK.rock.slope, clear: { x: 4, half: 70, pz0: -80, pz1: 900 } },
  backdrop: {
    // round 4: the real far peaks read as white snow cut by dark rock even with the sun ahead; ours were grey lumps (their faces toward the camera are the away
    // faces). Lighter away and shade snow, dark rock, so the contrast is in the rock, not in grey snow.
    ...GLACIER_LOOK.backdrop, rock: '#1F2230', snowAway: '#B4BEE0', snowShadow: '#8394C6',
    valley: { startZ: 1500, floorDrop: 260, dropOver: 2400, bendZ: 2000, bend: 0.00012 },
    town: { z: 4000, r: 430, dx: 0, lake: { dx: 330, dz: 120, r: 190 } },
    lifts: [{ a: [1500, 1700], b: [1700, 700], n: 9 }, { a: [-1450, 1900], b: [-1650, 900], n: 8 }],
  },
};
// per-map profiles: Frozen Wood keeps the old glacier look (a frozen copy); map 1 has none.
// `?look=v1` puts the glacier and 540 INDY back to the old look whole (for comparison stills).
const wantV1 = typeof location !== 'undefined' && new URLSearchParams(location.search).get('look') === 'v1';
const PROFILES = { glacier: wantV1 ? REAL_LOOK_V1 : GLACIER_LOOK, indy540: wantV1 ? { ...REAL_LOOK_V1 } : INDY_LOOK, frozenwood: { ...REAL_LOOK_V1 } };
export const LOOK = PROFILES[MAP_ID] || null;
if (LOOK) { Object.assign(PALETTE, LOOK.palette); Object.assign(LIGHT, LOOK.light); if (LOOK.camera) Object.assign(CAMERA, LOOK.camera); }

/** Uniform values of the slope-keyed rock term (snow.js): off (the smoothstep never leaves 0) for a map without a profile. */
export function rockUniforms() {
  const r = LOOK?.rock;
  return {
    uRock: { value: new THREE.Color(r ? r.colour : '#000000') },
    uRockShade: { value: new THREE.Color(r ? r.shade : '#000000') },
    uRockSlope: { value: new THREE.Vector2(...(r ? r.slope : [2, 3])) },
    // a built course where no rock shows however steep the snow (540 INDY's landings): world x centre, half width, world z from, to (m); half width < 0 = off
    uRockClear: { value: new THREE.Vector4(...(r?.clear ? [r.clear.x, r.clear.half, -r.clear.pz1, -r.clear.pz0] : [0, -1, 0, 0])) },
  };
}
