// FROZEN WOOD (map 4): the adaptation layer. As on Glacier and 540 INDY the ONLY adaptation is the design speed, mapped through gravity (AD1); terrain, lengths, heights
// and angles stay 1:1. Switches: JJ_FW_APPROX (derived records on/off), JJ_FW_SPEED_MAP.
import { flag, GRAVITY, designSpeedOf as designSpeed, insideBand as insideBandOf } from '../real/adapt.js';

export { GRAVITY };
export const ADAPT = { SPEED_MAP: flag('JJ_FW_SPEED_MAP', true), SPEED_FACTOR: Math.sqrt(GRAVITY.OURS / GRAVITY.REAL) };
// the crop (the spec's event.bounds: the terrain raster inset 12 m) is a rectangle in the map frame: px -561.67 to 1561.79, pz -155.54 to 1896.63
export const LIMIT_KEYS = { pz: [-155.54, 870, 1896.63], left: [-561.67, -561.67, -561.67], right: [1561.79, 1561.79, 1561.79] };
export const insideBand = (px, pz) => insideBandOf(LIMIT_KEYS, px, pz);
export const FW = { SHOW_APPROX: flag('JJ_FW_APPROX', true), DEFAULT_REAL_V: 12 };
export const designSpeedOf = (rec) => designSpeed(rec, ADAPT, FW.DEFAULT_REAL_V);
