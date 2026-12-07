// 540 INDY (map 3): the adaptation layer. As on Glacier, the ONLY adaptation is the design speed, mapped through gravity (AD1); terrain, lengths, heights
// and angles stay 1:1. Switches: JJ_INDY_APPROX (derived records on/off), JJ_INDY_SPEED_MAP.
import { flag, GRAVITY, designSpeedOf as designSpeed, insideBand as insideBandOf } from '../real/adapt.js';

export { GRAVITY };
export const ADAPT = { SPEED_MAP: flag('JJ_INDY_SPEED_MAP', true), SPEED_FACTOR: Math.sqrt(GRAVITY.OURS / GRAVITY.REAL) };
// the crop (inset 12 m) in map coordinates: the left edge C4 to C3, the right edge C1 to C2, the near end C4-C1, the far end C3-C2
export const LIMIT_KEYS = { pz: [-677.7, -194.4, 972.9, 1456.2], left: [-20.6, -20.6, -779.8, -779.8], right: [1030.2, 1030.2, 271.1, 271.1] };
export const insideBand = (px, pz) => insideBandOf(LIMIT_KEYS, px, pz);
export const INDY = { SHOW_APPROX: flag('JJ_INDY_APPROX', true), DEFAULT_REAL_V: 12 };
export const designSpeedOf = (rec) => designSpeed(rec, ADAPT, INDY.DEFAULT_REAL_V);
