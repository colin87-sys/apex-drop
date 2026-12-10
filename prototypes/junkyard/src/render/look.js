// Per-map look profiles (glacier-faithful PLAN V2 to V12): the Glacier is a colder, harder-lit place than map 1: a lower, warmer sun, snow that is
// not paper white (so form and the rider read), a deeper blue sky, long fog, rock where the real slope is too steep to hold snow, frost-grey firs.
// Map 1 has no profile (null): nothing below runs for it, and its uniforms keep the defaults that make the rock term a no-op.
// The profile edits config's PALETTE and LIGHT once, before shaderLib builds its uniforms (shaderLib.js imports this first).
import * as THREE from 'three';
import { PALETTE, LIGHT, CAMERA } from '../config.js';
import { MAP_ID, familyOf } from '../park/map.js';
import { PEAK_AAA, aaaWith } from './peak/profile.js';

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
// per-map profiles: Frozen Wood keeps the old glacier look (a frozen copy); map 1 has the Yard look (YARD_LOOK), 540 INDY its own (INDY_LOOK).
// `?look=v1` puts the glacier, 540 INDY and map 1 back to the old look whole (for comparison stills).
// Three Lines (Maple Acres, Peak Park, Petrov): matched to the official Shredders screenshots (Steam store, 23 shots) and the BWLZ Maple Acres run.
// The real snow in sun is near white (#EEEDF2 to #F8F7FA sampled), the shade a soft grey-lavender (#A4A8BC to #BFC2D0), not the Glacier's deep blue;
// the sky a deep blue at the top going to a pale haze at the horizon; the firs a dark green; the sun higher and warm; corduroy barely there.
// Three Lines (Peak Park first, Maple Acres, Petrov): built on the Glacier's look (visual pass 3), the best-matched map, and re-tuned against the real
// Shredders Peak Park clip (78F5948C...mp4): the same near-white lit snow (#E8E5ED sampled) and clear blue sky (#537AB9 overhead to #7F9CD4 lower),
// a higher sun ahead of a rider going down Peak Park (Peak runs toward -pz, so the azimuth is turned half round from the Glacier's), soft light-blue
// shade, snow-loaded trees. The far ranges are the Glacier's generator mirrored (comp.flipZ) so its valley runs out past Peak Park's bottom.
const THREELINES_LOOK = {
  ...GLACIER_LOOK,
  // the clip's shade on Peak Park is a light lavender-blue (#B8BCD8 to #C9CBE0 sampled in the rider's shadow and on away faces), lighter than the Glacier's
  palette: { ...GLACIER_LOOK.palette, track: '#E4E6F2', snowAway: '#C6CAE6', snowShadow: '#A2A8D2', skyTop: '#4A76C4', skyMid: '#86A2D6' },
  zoneGrade: { snowShadow: '#A2A8D2', snowAway: '#C6CAE6', fog: 0.0006 },
  // the clip's sky overhead is clean blue; its clouds are big white masses low around the peaks, not brush streaks
  sky: { ...GLACIER_LOOK.sky, cirrus: 0.05, mass: 0.75 },
  // the clip's sun is high (about 40 degrees) and the snow toward it stays bright: Peak's walls otherwise lay long lavender shadows over the park
  snow: { ...GLACIER_LOOK.snow, against: 0.06 },
  light: { SUN_ELEVATION: 42 * DEG, SUN_AZIMUTH: 168 * DEG, SUN_COLOUR: '#FFF2EC', FOG_DENSITY: 0.0009, GROOM_CONTRAST: 0.02 },
  // Peak Park's ground is real 1 m park terrain (kicker walls, cut banks): the Glacier's rock edge (slope 0.30) greyed those; the clip shows them white
  rock: { colour: '#858CA0', shade: '#666E82', slope: [0.5, 0.6] },
  backdrop: { ...GLACIER_LOOK.backdrop, rock: '#3C4254' },
  haze: { ...GLACIER_LOOK.haze, len: 4200 },
  // the composition, in the mirrored frame (flipZ: +z here runs down Peak Park, past its bottom at about 1370): peaks pushed further out than the
  // Glacier's so the sky keeps the top of a phone frame, lower shoulders, and more of each face held in snow (rockSlope)
  comp: {
    flipZ: true, rockSlope: [0.24, 0.34],
    valley: { startZ: 1300, floorDrop: 320, dropOver: 2600, bendZ: 2200, bend: 0.0001 },
    shoulder: { from: 900, to: 2200, rise: 170, riseNoise: 90 },
    peaks: [
      { name: 'North Tower', x: -5200, z: -1200, h: 980, r: 2100, sharp: 1.5 },
      { name: 'Twin Horn', x: 4300, z: -600, h: 900, r: 1900, sharp: 1.5 },
      { name: 'West Wall', x: -5600, z: 2400, h: 940, r: 2200, sharp: 1.7 },
      { name: 'East Dent', x: 4700, z: 2600, h: 860, r: 1900, sharp: 1.5 },
      { name: 'Grey Saddle', x: -4600, z: 5200, h: 800, r: 2000, sharp: 1.3 },
      { name: 'Sun Point', x: 3800, z: 5600, h: 860, r: 1900, sharp: 1.6 },
      { name: 'Hub Dome', x: -400, z: -4200, h: 760, r: 2200, sharp: 1.2 },
      { name: 'Valley Horn', x: -900, z: 8600, h: 1150, r: 2400, sharp: 2.0 },
    ],
    town: { z: 4800, r: 430, dx: 0, lake: { dx: 330, dz: 120, r: 190 } },
    lifts: [{ a: [1500, 1500], b: [2100, 600], n: 9 }],
  },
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
  haze: { len: 7000, scale: 1500, base: -900, max: 0.9, col: '#B4BEE0', sunCol: '#E2E2F0' },
  edgeTrees: true, // render/yardScenery.js: render-only stands outside the hard edges
  tshadowRange: [-320, -60, 320, 2400], // the terrain shadow's bake rect (map 1 has no FIELD_RANGE)
  snow: { cordContrast: 0.5, cordWobble: 0.35, mottle: { big: 7, small: 0.9, tiltBig: 0.45, tiltSmall: 0.24, fade: 130 }, pack: '#BCD8EC', packMix: 0.1, sparkleFade: 60 },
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
/** PEAK PARK's AAA look (/mnt/project-files/aaa-peakpark/PLAN.md 2.1): Three Lines' look plus the `aaa` block (src/render/peak/profile.js), which the
 *  peak modules read part by part (LOOK.aaa.<part>; README in src/render/peak/). The tile worker cannot see the page query, so every key it reads (palette,
 *  light, camera, zoneGrade, comp, rock, haze) stays Three Lines' own: tests/peakProfile.test.mjs holds that. */
const PEAK_LOOK = { ...THREELINES_LOOK, aaa: PEAK_AAA };
const query = (() => { try { return typeof location !== 'undefined' ? new URLSearchParams(location.search) : null; } catch { return null; } })();
const wantV1 = query?.get('look') === 'v1';
// ?look=old: Peak Park on Three Lines' look (the A/B); ?look=aaa: PEAK_LOOK on the whole Three Lines family (tools); ?aaa=-snow,-spray,... (or none) turns parts off
const lookQ = query?.get('look'), peakLook = query?.has('aaa') ? { ...PEAK_LOOK, aaa: aaaWith(query.get('aaa')) } : PEAK_LOOK;
const PROFILES = { glacier: wantV1 ? REAL_LOOK_V1 : GLACIER_LOOK, junkyard: wantV1 ? null : YARD_LOOK, indy540: wantV1 ? { ...REAL_LOOK_V1 } : INDY_LOOK, frozenwood: { ...REAL_LOOK_V1 },
  threelines: lookQ === 'aaa' ? peakLook : THREELINES_LOOK, peakpark: lookQ === 'old' ? THREELINES_LOOK : peakLook };
/** The profiles as data, for tests (tests/peakProfile.test.mjs). */
export const LOOK_PROFILES = { THREELINES_LOOK, PEAK_LOOK };
export const LOOK = PROFILES[MAP_ID] || PROFILES[familyOf(MAP_ID)] || null; // (PEAK PARK and MAPLE & PETROV: Three Lines' look)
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
