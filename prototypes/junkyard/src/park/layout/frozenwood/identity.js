// FROZEN WOOD: zone cards (the 14 QSection zones of the scene and the outside), snow look of the real map.
import { DEFAULT_GRADE } from '../identity.js';

const grade = { ...DEFAULT_GRADE, snowShadow: '#A9C4F5', snowAway: '#C3D5F7', fog: 0.0004 };
const card = (key, theme, icon) => ({
  key, theme, sub: '', icon, mix: { natural: [0, 1], builtSnow: [0, 1], steel: [0, 1] }, skin: 'park', grade,
  kit: { trees: ['fir'], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: [] }, audio: { bed: 'summitWind', gain: 0.5 }, islands: [],
});
export const ZONE_NAMES = ['BIGPARK', 'CHALETS', 'COSY', 'HOTELS', 'KINGS_LOW', 'KINGS_UP', 'MIDLINE', 'MIDPEAK', 'MIDPEAK_ROCKS', 'PARKING', 'SOFTPEAK_PARK', 'SOFTPEAK_TOP', 'TOPPARK', 'VILLAGE_PARK', 'OUT'];
const TITLE = (z) => z.toLowerCase().replace(/_/g, ' ');
export const ZONE_IDENTITY = Object.fromEntries(ZONE_NAMES.map((z) => [z, card(z.toLowerCase(), TITLE(z), z === 'OUT' ? 'arch' : 'flag')]));
