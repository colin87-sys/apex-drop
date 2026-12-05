// Glacier map: the features. Kickers take H, W and lip from the measured archetypes (S, M, L, XL, WEDGE; plan section 2.1)
// and L from KICKER_SIZE; every kicker has a design speed `v` (the measured sweet speed x 1.2365, because the prototype's
// air gravity is 15, not 9.81) and a landing zone `land` [pz0, pz1]. Rails, the funbox, the wall and the pipe use map 1's
// rules (the datapack's rails are not usable: 14 of 67). Every id starts with G. Plan sections 3 and 4.
//
// `size` is always a KICKER_SIZE key that LAUNCH.POP_GAIN knows (S, M, L, XL, WEDGE), whatever the shape.
import { kick, rail, funbox, wall, cluster } from '../field.js';

const Z = 'glacier';
const line = (o) => ({ ...o, alt: false, zone: Z });
const K = (id, name, x, z, size, o) => line(kick(id, id, name, x, z, size, o));
const built = { skin: 'park' }, snow = { skin: 'natural' };

// ---- the main line (px 0): AIR ----
const MAIN = [
  K('GK0', 'Wind Lip', 0, 128, 'S', { H: 1.2, W: 8, L: 6, lip: 8, v: 17.3, land: [145, 168], ...snow }),
  K('GK1', 'Serac Kicker', 0, 180, 'L', { H: 2.4, W: 7, L: 10, lip: 24.5, v: 18.5, land: [213, 232], ...built }),
  K('GK2', 'Bench Two', 0, 262, 'M', { H: 1.6, W: 7, L: 7, lip: 19, v: 14.8, land: [279, 298], ...built }),
  K('GK3', 'Blue Bench Edge', 0, 367, 'WEDGE', { H: 0.6, W: 110, L: 4, lip: 8, v: 14.8, land: [378, 397], ...snow }),
  K('GK4', 'Blue Kicker', 0, 448, 'M', { H: 1.6, W: 7, L: 7, lip: 19, v: 17.3, land: [475, 494], ...built }),
  K('GK5', 'Crevasse Kicker', 0, 556, 'L', { H: 2.4, W: 7, L: 10, lip: 24.5, v: 18.5, land: [583, 602], ...built }),
  K('GK6', 'Icefall Edge', 0, 653, 'WEDGE', { H: 0.3, W: 140, L: 5, lip: 2, v: 14.8, land: [677, 696], ...snow }),
  K('GK7', 'Serac Step', 0, 726, 'WEDGE', { H: 0.6, W: 110, L: 4, lip: 8, v: 14.8, land: [728, 747], ...snow }),
  K('GK8', 'Mid Kicker', 0, 772, 'M', { H: 1.6, W: 7, L: 7, lip: 19, v: 14.8, land: [785, 804], ...built }),
  K('GK10', 'Moraine Kicker', 0, 1098, 'L', { H: 2.4, W: 7, L: 10, lip: 24.5, v: 17.3, land: [1122, 1141], ...built }),
  K('GK11', 'Moraine Step', 0, 1172, 'S', { H: 1.0, W: 5, L: 5, lip: 11, v: 14.8, land: [1177, 1196], ...built }),
  // Moraine Row: three wedges side by side; the middle one (GK13b, px -2 to 3) is on the main line
  ...cluster('GK13', 'GK13', 'Moraine Row', 0, 1372, [
    { id: 'GK13a', size: 'WEDGE', H: 0.5, W: 5, L: 4, lip: 7 },
    { id: 'GK13b', size: 'WEDGE', H: 0.5, W: 5, L: 4, lip: 7 },
    { id: 'GK13c', size: 'WEDGE', H: 0.5, W: 5, L: 4, lip: 7 },
  ], { alt: false, zone: Z, v: 14.8, land: [1379, 1398], ...snow }),
  K('GK14', 'Melt Kicker', 0, 1446, 'S', { H: 1.0, W: 5, L: 5, lip: 11, v: 14.8, land: [1451, 1470], ...built }),
  K('GK15', 'The Sendoff', 0, 1528, 'XL', { H: 3.3, W: 7.5, L: 14, lip: 26, v: 17.3, land: [1552, 1571], ...built }),
  K('GK16', 'Snout Wedge', 0, 1696, 'WEDGE', { H: 0.5, W: 5, L: 4, lip: 7, v: 14.8, land: [1698, 1714], ...snow }),
];

// ---- the yard (px -40): FLOW. Hips turn the rider toward the wall and the pipe. ----
const YARD = [
  K('GY1', 'Yard Hip', -40, 180, 'M', { H: 1.6, W: 7, L: 7, lip: 19, rot: -12, v: 14.8, land: [200, 219], ...built }),
  K('GY2', 'Yard Wedge', -40, 262, 'WEDGE', { H: 0.5, W: 5, L: 4, lip: 7, v: 14.8, land: [275, 294], ...snow }),
  K('GY4', 'Blue Hip', -40, 448, 'M', { H: 1.6, W: 7, L: 7, lip: 19, rot: -12, v: 14.8, land: [466, 485], ...built }),
  K('GY7', 'Mid Hip', -40, 772, 'M', { H: 1.6, W: 7, L: 7, lip: 19, rot: 12, v: 14.8, land: [785, 804], ...built }),
  K('GY9', 'Pipe Exit Hip', -40, 1098, 'M', { H: 1.6, W: 7, L: 7, lip: 19, rot: 12, v: 14.8, land: [1113, 1132], ...built }),
  K('GY12', 'Yard Sendoff', -40, 1528, 'L', { H: 2.4, W: 7, L: 10, lip: 24.5, v: 16.1, land: [1548, 1567], ...built }),
];

// ---- the courts (px +40): STREET ----
const COURTS = [
  K('GC1', 'Court Kicker', 40, 180, 'S', { H: 1.0, W: 5, L: 5, lip: 11, v: 14.8, land: [199, 218], govBefore: 35, ...built }),
  K('GC2', 'Court Kicker Two', 40, 262, 'S', { H: 1.0, W: 5, L: 5, lip: 11, v: 14.8, land: [276, 295], ...built }),
  K('GC5', 'Court Gap Kicker', 40, 556, 'M', { H: 1.6, W: 7, L: 7, lip: 19, v: 14.8, land: [571, 590], ...built }),
  K('GC14', 'Melt Wedge', 40, 1446, 'WEDGE', { H: 0.5, W: 5, L: 4, lip: 7, v: 14.8, land: [1448, 1467], ...snow }),
];

export const KICKERS = [...MAIN, ...YARD, ...COURTS];

const R = (id, name, kind, colour, pts) => ({ ...rail(id, id, name, kind, colour, pts, { alt: false }), zone: Z });
export const RAILS = [
  R('GR1', 'Bench Rail', 'flat', 'pink', [[0, 328, 0.7], [0, 342, 0.7]]),
  R('GR3', 'Moraine Rail', 'flat', 'pink', [[0, 1318, 0.7], [0, 1332, 0.7]]),
  R('GCR4', 'Blue Rail', 'flat', 'cyan', [[40, 424, 0.7], [40, 440, 0.7]]),
  R('GCR8', 'Mid Rainbow', 'round', 'orange', [[40, 816, 0.6], [40, 825, 1.0], [40, 834, 0.6]]),
  R('GCR10', 'Cross Rail One', 'flat', 'cyan', [[40, 912, 0.7], [40, 926, 0.7]]),
  R('GCR12', 'Cross Rail Two', 'ledge', null, [[40, 990, 0.6], [40, 1004, 0.6]]),
  R('GCR15', 'Moraine Rail', 'flat', 'cyan', [[40, 1316, 0.7], [40, 1334, 0.7]]),
  R('GCR17', 'Melt Rail', 'round', 'lime', [[40, 1396, 0.9], [40, 1416, 0.6]]),
];

const FB = funbox('GC3', 'GC3', 40, 346, { len: 6 });
const withZone = (l) => l.map((x) => ({ ...x, zone: Z }));
export const BOXES = withZone(FB.BOXES);
export const RAMPS = withZone(FB.RAMPS);
RAILS.push(...withZone(FB.RAILS).map((r) => ({ ...r, alt: false })));
for (const b of BOXES) b.alt = false;
for (const r of RAMPS) r.alt = false;

// ---- the Blue Pipe (yard, px -82 to -58) and the bench wall ----
const W = (q) => ({ ...q, alt: false, zone: Z });
export const QUARTERS = [
  W(wall('GQL', 'GQ', 'Blue Pipe, left wall', -82, -1, 905, 1055, { H: 6, R: 6.5, endFall: 8, deck: 4, pipe: true, contour: true })),
  W(wall('GQR', 'GQ', 'Blue Pipe, right wall', -58, 1, 905, 1055, { H: 6, R: 6.5, endFall: 8, deck: 4, pipe: true, contour: true })),
  W(wall('GQB0', 'GQ', 'Roll-in wall', -82, -1, 887, 905, { H: 3, R: 3.4, bank: true, run: 6, contour: true })),
  // the Bench Wall stands on the yard line (the yard line runs at px -45.5 there, over the wall's foot at px -43.6)
  W(wall('GY8', 'GY8', 'Bench Wall', -47, -1, 812, 846, { H: 3, R: 3.4, contour: true })),
];
export const PIPE = { id: 'GQ', px0: -82, px1: -58, pz0: 905, pz1: 1055 };

// The named gaps (rider.js: a landing on snow past `past`, off `from`)
export const GAPS = [
  { id: 'GG1', label: 'CREVASSE GAP', from: 'GK5', past: 582, points: 1000 },
  { id: 'GG2', label: 'ICEFALL', from: 'GK6', past: 678, points: 750 },
  { id: 'GG3', label: 'THE SENDOFF', from: 'GK15', past: 1552, points: 1500 },
].map((g) => ({ ...g, zone: Z }));

// A summit hut and the lift-top hut (scenery, never ridden)
export const SCENERY_BOXES = [
  { id: 'GH1', name: 'Summit hut', kind: 'hut', c: [-24, -20], sx: 4, sz: 5, H: 3, colour: '#2F6DB5' },
  { id: 'GH2', name: 'Lift-top hut', kind: 'hut', c: [24, -20], sx: 4, sz: 5, H: 3, colour: '#C9542F' },
];
