// Park v2, zone 7: The Last Send (docs-plan/PLAN-v2.md section 3, pz 1829 to 2339), the finale every line ends
// in: The Edge, The Plunge (a `fast` surface in mountain.js), the giant jump, the out-run, the finish arch and the
// lift gates. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C41 a ramp 20 m tall with a 50 degree lip at
// pz 2077, C42 the sweet-spot lines and the Scrap Row, C43 the gap and the governor zone from the ramp foot.

export const KICKERS = [
  // The roll-over: a small air, and the ramp is in view the whole way down
  { id: 'LSK0', name: 'The Edge', c: [0, 1845], L: 5, W: 30, H: 0.3, lip: 2, land: [1846, 1905] },
  // C41: L40 (45 m of surface) W22 H20 lip 50, an 18 m deck with a 2.5 m knuckle, v 27 with a one-sided governor
  // of gain 3 from the ramp foot (C43: govBefore 0, never before 2017). Lip about 87 km/h; air 3.9 to 4 s, 62 m,
  // apex 11.5 m; touchdown near pz 2139 on the 33 degree landing (2101 to 2181)
  { id: 'LSK1', name: 'The Last Send', c: [0, 2077], L: 40, W: 22, H: 20, lip: 50, deck: 18, knuckle: 2.5, v: 27, gov: 3.0, oneSided: true, govBefore: 0, land: [2105, 2181] },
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
