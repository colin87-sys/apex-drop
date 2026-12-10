// THREE LINES: zone cards (the hub and the three lines), the real maps' snow look.
import { DEFAULT_GRADE } from '../identity.js';
import { LOOK } from '../../../render/look.js';

// the shade colours come from the look profile (render/look.js zoneGrade), as on the Glacier: zoneLook.js copies the grade into the snow uniforms every frame
const grade = { ...DEFAULT_GRADE, ...(LOOK?.zoneGrade || { snowShadow: '#A9C4F5', snowAway: '#C3D5F7', fog: 0.0004 }) };
const card = (key, theme, icon) => ({
  key, theme, sub: '', icon, mix: { natural: [0, 1], builtSnow: [0, 1], steel: [0, 1] }, skin: 'park', grade,
  kit: { trees: [], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: [] }, audio: { bed: 'summitWind', gain: 0.5 }, islands: [],
});
export const ZONE_NAMES = ['HUB', 'PEAK', 'MAPLE', 'PETROV', 'OUT'];
const TITLE = { HUB: 'the hub', PEAK: 'peak park: air', MAPLE: 'maple acres: park', PETROV: 'petrov: street', OUT: 'out' };
export const ZONE_IDENTITY = Object.fromEntries(ZONE_NAMES.map((z) => [z, card(z.toLowerCase(), TITLE[z], z === 'HUB' ? 'arch' : 'flag')]));
