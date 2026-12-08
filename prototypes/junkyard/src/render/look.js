// Per-map look profiles (glacier-faithful PLAN V2 to V12): the Glacier is a colder, harder-lit place than map 1: a lower, warmer sun, snow that is
// not paper white (so form and the rider read), a deeper blue sky, long fog, rock where the real slope is too steep to hold snow, frost-grey firs.
// Map 1 has no profile (null): nothing below runs for it, and its uniforms keep the defaults that make the rock term a no-op.
// The profile edits config's PALETTE and LIGHT once, before shaderLib builds its uniforms (shaderLib.js imports this first).
import * as THREE from 'three';
import { PALETTE, LIGHT } from '../config.js';
import { MAP_ID } from '../park/map.js';

const DEG = Math.PI / 180;
const GLACIER_LOOK = {
  palette: {
    snowSun: '#E2E9F6', snowAway: '#8EA4D6', snowShadow: '#7088C2', // exposure: the lit snow sits under white, shade and away faces carry the form
    skyTop: '#2C62B5', skyMid: '#4A84CC', skyHorizon: '#B9D3EE', haze: '#C8D8EC', sun: '#FFE7C2',
    mountainRock: '#464E63', firGreen: '#5A7A80', // frost: pale blue-green firs
  },
  light: { SUN_ELEVATION: 25 * DEG, SUN_AZIMUTH: 48 * DEG, SUN_COLOUR: '#FFE7C2', FOG_DENSITY: 0.0011 },
  rock: { colour: '#7A7468', shade: '#4A4C5C', slope: [0.27, 0.42] }, // 1 - n.y: from 43 degrees (a trace) to 54 degrees (all rock): the real heightmap slope
};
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
// per-map profiles: 540 INDY starts as a copy of the Glacier's (a snow course on a real mountain); map 1 has none
const PROFILES = { glacier: GLACIER_LOOK, indy540: { ...GLACIER_LOOK }, frozenwood: { ...GLACIER_LOOK }, threelines: THREELINES_LOOK };
export const LOOK = PROFILES[MAP_ID] || null;
if (LOOK) { Object.assign(PALETTE, LOOK.palette); Object.assign(LIGHT, LOOK.light); }

/** Uniform values of the slope-keyed rock term (snow.js): off (the smoothstep never leaves 0) for a map without a profile. */
export function rockUniforms() {
  const r = LOOK?.rock;
  return {
    uRock: { value: new THREE.Color(r ? r.colour : '#000000') },
    uRockShade: { value: new THREE.Color(r ? r.shade : '#000000') },
    uRockSlope: { value: new THREE.Vector2(...(r ? r.slope : [2, 3])) },
  };
}
