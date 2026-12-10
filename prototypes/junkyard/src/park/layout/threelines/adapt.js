// THREE LINES: the adaptation layer. As on every real map the ONLY adaptation is the design speed, mapped through gravity (AD1); terrain, lengths, heights
// and angles stay 1:1 (real speeds x 1.225, times x 0.816).
import { flag, GRAVITY } from '../real/adapt.js';
import { BOUNDS } from './data/features.real.js';

export { GRAVITY };
export const ADAPT = { SPEED_MAP: flag('JJ_TL_SPEED_MAP', true), SPEED_FACTOR: Math.sqrt(GRAVITY.OURS / GRAVITY.REAL) };
/** A real speed (m/s) in our units. */
export const ourSpeed = (vReal) => (ADAPT.SPEED_MAP ? vReal * ADAPT.SPEED_FACTOR : vReal);
// PLAN 3.5: the map's limit keys close 12 m inside the outer edge of the composite
const IN = 12;
export const LIMIT_KEYS = { pz: [BOUNDS[1] + IN, (BOUNDS[1] + BOUNDS[3]) / 2, BOUNDS[3] - IN], left: [BOUNDS[0] + IN, BOUNDS[0] + IN, BOUNDS[0] + IN], right: [BOUNDS[2] - IN, BOUNDS[2] - IN, BOUNDS[2] - IN] };
export const TL = { DEFAULT_REAL_V: 12 };
