// APEX DROP next — sunset stadium kit palette (WS8). Linear THREE.Colors from sRGB hex.
// Built things: warm violet concrete and plum steel; paint: hot pink, lime, signal yellow, cyan
// and burnt orange (the course lane colours, so the stadium speaks the same graffiti language);
// timber seats in pink / yellow / cyan rows; dark teal spruce that the sunset rim light warms.

import * as THREE from 'three';
import { PAL } from '../../course/palette.js';

const HEX = {
  ink: 0x0a0710,
  white: 0xffffff,
  cream: 0xf3e6d2,
  concrete: 0x9d8bb4,
  concreteLight: 0xc2b1d6,
  concreteDeep: 0x6c5a8a,
  plum: 0x4a2266,
  plumDeep: 0x2c1440,
  purple: 0x7a2fd6,
  purpleLight: 0xa05cf0,
  steel: 0x3b3252,
  steelLight: 0x5d5180,
  pole: 0x1a1424,
  pink: 0xff2e88,
  pinkDeep: 0xc4106a,
  lime: 0xc6ff2e,
  yellow: 0xffd21f,
  yellowDeep: 0xf5a30a,
  cyan: 0x22e6ff,
  orange: 0xe2561c,
  orangeLight: 0xff8a3a,
  seatPink: 0xff3d8f,
  seatYellow: 0xffc21f,
  seatCyan: 0x1fd2ef,
  timber: 0xb8642e,
  timberDeep: 0x7e3a1c,
  bark: 0x5a2a1c,
  pine: 0x1f5a4c,
  pineDeep: 0x173f3e,
  pineLight: 0x2f7a56,
  rimHot: 0xff9a3c,
  screenBg: 0xd0157a,
};
export const SP = {};
for (const [k, v] of Object.entries(HEX)) SP[k] = new THREE.Color(v);

/** Emissive (unlit glow layer) colours: linear values above 1 bloom. */
export const GLOW = {
  lamp: new THREE.Color(0xfff2c8).multiplyScalar(6.0),
  lampWarm: new THREE.Color(0xffd28a).multiplyScalar(3.6),
  strip: new THREE.Color(0xffc870).multiplyScalar(1.7),
  screenBg: new THREE.Color(0xd0157a).multiplyScalar(0.95),
  screenDeep: new THREE.Color(0x6a0a6e).multiplyScalar(0.9),
  screenLime: new THREE.Color(0xc6ff2e).multiplyScalar(1.6),
  screenCyan: new THREE.Color(0x22e6ff).multiplyScalar(1.5),
  screenYellow: new THREE.Color(0xffd21f).multiplyScalar(1.5),
  neonPink: new THREE.Color(0xff2e88).multiplyScalar(1.4),
  neonCyan: new THREE.Color(0x22e6ff).multiplyScalar(1.4),
};

/** Flag / pennant colours (per instance). */
export const FLAG_COLS = [SP.pink, SP.lime, SP.yellow, SP.cyan, SP.purpleLight, SP.orangeLight];
/** Crowd accent colours (per instance: rim, eyes and the flags they wave). */
export const CROWD_COLS = [SP.yellow, SP.pink, SP.cyan, SP.lime, SP.orangeLight, SP.white, SP.yellow, SP.pink];

export { PAL };
