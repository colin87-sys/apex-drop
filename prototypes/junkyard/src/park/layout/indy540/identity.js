// 540 INDY: zone cards (Z1 to Z6 and the base area of the course), snow look of the real map.
import { DEFAULT_GRADE } from '../identity.js';
import { LOOK } from '../../../render/look.js';

// the shade colours come from the look profile (render/look.js zoneGrade), as on the glacier: zoneLook.js copies this grade into the snow uniforms every frame
const grade = { ...DEFAULT_GRADE, ...(LOOK?.zoneGrade || { snowShadow: '#A9C4F5', snowAway: '#C3D5F7', fog: 0.0006 }) };
const card = (key, theme, icon) => ({
  key, theme, sub: '', icon, mix: { natural: [0, 1], builtSnow: [0, 1], steel: [0, 1] }, skin: 'park', grade,
  kit: { trees: ['fir'], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: [] }, audio: { bed: 'summitWind', gain: 0.5 }, islands: [],
});
export const ZONE_IDENTITY = {
  Z1: card('z1', 'zone 1', 'peak'), Z2: card('z2', 'zone 2', 'flag'), Z3: card('z3', 'zone 3', 'flag'),
  Z4: card('z4', 'zone 4', 'flag'), Z5: card('z5', 'zone 5', 'flag'), Z6: card('z6', 'zone 6', 'arch'), BASE: card('base', 'base', 'arch'),
};
