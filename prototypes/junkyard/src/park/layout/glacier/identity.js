// Glacier map: zone cards. The map is one mountain; its three zones are the thirds of the fall line by grade (29, 20 and 14
// degrees, PLAN 2), named after nothing the pack does not hold. Colours are the plan's inferences (section 6, V3, V9).
import { DEFAULT_GRADE } from '../identity.js';
import { LOOK } from '../../../render/look.js';

// the shade colours come from the look profile (render/look.js zoneGrade), not repeated here: zoneLook.js copies this grade into the snow uniforms every frame
const grade = { ...DEFAULT_GRADE, ...(LOOK?.zoneGrade || { snowShadow: '#A9C4F5', snowAway: '#C3D5F7', fog: 0.0006 }) };
const card = (key, theme, icon) => ({
  key, theme, sub: '', icon, mix: { natural: [0, 1], builtSnow: [0, 1], steel: [0, 1] }, skin: 'park', grade,
  kit: { trees: ['fir'], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: [] }, audio: { bed: 'summitWind', gain: 0.5 }, islands: [],
});
export const ZONE_IDENTITY = {
  UPPER: card('upper', 'upper third', 'peak'),
  MID: card('mid', 'middle third', 'flag'),
  LOWER: card('lower', 'lower third', 'arch'),
};
