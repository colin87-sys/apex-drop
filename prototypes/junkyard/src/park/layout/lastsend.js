// Park v2, zone 7: The Last Send (docs-plan/PLAN-v2.md section 3, pz 1829 to 2339), the finale every line ends
// in: The Edge, The Plunge (a `fast` surface in mountain.js), the giant jump, the out-run, the finish arch and the
// lift gates. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C41 a ramp 20 m tall with a 50 degree lip at
// pz 2077, C42 the sweet-spot lines and the Scrap Row, C43 the gap and the governor zone from the ramp foot.

import { kick, rail, funbox, spine, bonk, wall, mound, collect } from './field.js';

const LINE_KICKERS = [
  // The roll-over: a small air, and the ramp is in view the whole way down
  { id: 'LSK0', name: 'The Edge', c: [0, 1845], L: 5, W: 30, H: 0.3, lip: 2, land: [1846, 1905] },
  // C41: L40 (45 m of surface) W22 H20 lip 50, an 18 m deck with a 2.5 m knuckle, v 27 with a one-sided governor
  // of gain 3 from the ramp foot (C43: govBefore 0, never before 2017). Lip about 87 km/h; air 3.9 to 4 s, 62 m,
  // apex 11.5 m; touchdown near pz 2139 on the 33 degree landing (2101 to 2181)
  { id: 'LSK1', name: 'The Last Send', c: [0, 2077], L: 40, W: 22, H: 20, lip: 50, deck: 18, knuckle: 2.5, v: 27, gov: 3.0, oneSided: true, govBefore: 0, land: [2105, 2181] },
  // dense park (FABLE-REVIEW 3.2): a roll-over wedge on the chute (The Edge to the giant ramp measured 8.6 s) and the
  // array ramp on the out-run (the giant ramp's landing to the arch 7.2 s, catalogue F-040)
  { id: 'LSK2', name: 'Chute wedge', c: [0, 1918], L: 4, W: 12, H: 0.6, lip: 10, land: [1922, 1990] },
  { id: 'LSB0', name: 'Array ramp', c: [0, 2194], L: 4, W: 8, H: 0.5, lip: 8, land: [2196, 2232] }, // a face S (FABLE-REVIEW 2b)
].map((k) => ({ ...k, zone: 'lastsend' }));

export const GAPS = [
  // C43: landing past pz 2105
  { id: 'THE_LAST_SEND', label: 'THE LAST SEND', from: 'LSK1', past: 2105, points: 5000 },
].map((g) => ({ ...g, zone: 'lastsend' }));

// C42: a faint line at the knuckle, the thick touchdown mark, a thin line about 12 m beyond it
export const PAINT_LINES = [
  { id: 'LS-KNUCKLE', pz: 2101, px0: -11, px1: 11, width: 0.25, colour: '#ff5fa2', faint: true },
  { id: 'LS-MARK', pz: 2133, px0: -14, px1: 14, width: 0.9, colour: '#ff5fa2' },
  { id: 'LS-BEYOND', pz: 2145, px0: -14, px1: 14, width: 0.3, colour: '#ff5fa2' },
];

// The finish arch (the run ends here) and the two lift gates (ride into either to take the lift)
export const FINISH = { id: 'FIN', name: 'Finish arch', pz: 2289, px0: -12, px1: 12, height: 8 };
export const LIFT_GATES = [
  { id: 'LG1', name: 'Lift gate, left', at: [-30, 2325], r: 5 },
  { id: 'LG2', name: 'Lift gate, right', at: [30, 2325], r: 5 },
];

// The Scrap Row (C42: on the deck, pz 2079 to 2099): crushed-car stacks and a bus under the flight path. Scenery;
// H is above the snow at the box's centre, which here is the deck.
const ROW = [2081.5, 2086, 2090.5, 2095];
export const SCENERY_BOXES = [
  ...ROW.flatMap((z, i) => [
    { id: `LS-STACK${i * 2 + 1}`, name: 'Crushed cars', c: [-5, z], sx: 4, sz: 2.2, H: 3, colour: ['#B5432F', '#2F6DB5', '#1FA6A0', '#6A6E7A'][i] },
    { id: `LS-STACK${i * 2 + 2}`, name: 'Crushed cars', c: [5, z], sx: 4, sz: 2.2, H: 3, colour: ['#D98A2B', '#8E4F9E', '#E3DCC6', '#B5432F'][i] },
  ]),
  { id: 'LS-BUS', name: 'Bus', c: [0, 2088], sx: 2.5, sz: 10, H: 3, colour: '#F5C518' },
];

// ---- Dense park: the fields (layout/field.js) ----
// The video's summit, cornice and chute, the giant ramp's quad runway and the six-ramp array below its landing
// (catalogue F, zones Z3 to Z5): a row along The Edge, walls down the chute, a kicker each side of the giant ramp
// (the quad park), rails on the bench before it, the array and three ground bars on the out-run.
const FIELD = collect(
  // The Edge (lip 1845, W 30): a row each side of the roll-over
  { KICKERS: [
    kick('LSA1', 'LSK0', 'Edge kicker', -22, 1846, 'S'), kick('LSA2', 'LSK0', 'Edge kicker', 22, 1846, 'S'),
    kick('LSA3', 'LSK0', 'Edge kicker', -33, 1846, 'M'), kick('LSA4', 'LSK0', 'Edge kicker', 33, 1846, 'M'),
  ] },
  { BONKS: [bonk('LSA14', 'LSK0', 'lamp', 22.6, 1847.2, 'LSA2')] },
  // The Plunge: a wall each side of the chute
  { QUARTERS: [
    wall('LSA5', 'PLUNGE', 'Chute wall', -32, -1, 1905, 1930, { H: 3.5, R: 4 }),
    wall('LSA6', 'PLUNGE', 'Chute wall', 32, 1, 1925, 1950, { H: 3.5, R: 4 }),
  ] },
  { KICKERS: [
    kick('LSA7', 'PLUNGE', 'Chute kicker', 20, 1880, 'S'), kick('LSA16', 'PLUNGE', 'Chute kicker', -22, 1960, 'S'),
    kick('LSA17', 'PLUNGE', 'Chute kicker', 24, 1975, 'M'), kick('LSA18', 'PLUNGE', 'Chute kicker', -34, 1990, 'L'),
  ] },
  // the bench and the runway before the giant ramp: rails each side, the quad row (an XL and an L each side)
  { KICKERS: [kick('LSA8', 'LSK1', 'Bench wedge', -18, 2012, 'WEDGE', { W: 8 }), kick('LSA9', 'LSK1', 'Bench wedge', 18, 2012, 'WEDGE', { W: 8 })] },
  { KICKERS: [
    kick('LSA10', 'LSK1', 'Quad kicker', -32, 2080, 'XL'), kick('LSA11', 'LSK1', 'Quad kicker', 32, 2080, 'XL'),
    kick('LSA12', 'LSK1', 'Quad table', -47, 2086, 'TABLE'), kick('LSA13', 'LSK1', 'Quad kicker', 47, 2086, 'L'),
  ] },
  { QUARTERS: [wall('LSA15', 'LSK1', 'Runway wall', -48, -1, 2030, 2058, { H: 3.0, R: 3.4 })] },
  // beside the giant landing (F-034 the leaning towers' side): a wall each side, a kicker each side lower down
  { QUARTERS: [
    wall('LSC1', 'LANDING', 'Landing wall', -44, -1, 2130, 2155, { H: 3.0, R: 3.4 }),
    wall('LSC2', 'LANDING', 'Landing wall', 44, 1, 2140, 2165, { H: 3.0, R: 3.4 }),
  ] },
  { KICKERS: [kick('LSC3', 'LANDING', 'Landing kicker', -36, 2200, 'M'), kick('LSC4', 'LANDING', 'Landing kicker', 36, 2205, 'S'), kick('LSC5', 'LANDING', 'Landing kicker', -20, 2215, 'S')] },
  // the array on the out-run (F-038 to F-042) and its ground bars (F-048 to F-050)
  { KICKERS: [
    kick('LSB1', 'ARRAY', 'Array ramp', -28, 2234, 'L'), kick('LSB2', 'ARRAY', 'Array ramp', -16, 2236, 'M'),
    kick('LSB3', 'ARRAY', 'Array ramp', 16, 2236, 'S'), kick('LSB4', 'ARRAY', 'Array ramp', 28, 2234, 'M'),
  ] },
  { RAILS: [
    rail('LSB5', 'ARRAY', 'Pedestal bar', 'flat', 'orange', [[-24, 2256, 0.8], [-24, 2268, 0.8]]),
    rail('LSB6', 'ARRAY', 'Long bar', 'flat', 'chrome', [[24, 2256, 0.7], [24, 2268, 0.7]]),
  ] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'lastsend';
export const KICKERS = [...LINE_KICKERS, ...(FIELD.KICKERS || [])];
export const RAILS = FIELD.RAILS || [];
export const QUARTERS = FIELD.QUARTERS || [];
export const BONKS = FIELD.BONKS || [];
