// Park v2, zone 1: The Mast and Windlip Ridge (docs-plan/PLAN-v2.md section 3, pz -30 to 156). A powder crest
// with no built features for the first 10 seconds: the crest roller RO1 (a terraform shape in mountain.js), The
// Knoll and the cornice. Corrections (docs-plan/V2-CORRECTIONS.md): C07 gives The Windlip a run-in governor.
//
// Conventions as in garden.js: a kicker's `c` is the centre of its lip, L along the hill, W across, H above the
// base snow. `land` is the landing zone [pz from, pz to] the main-line test checks (tests/lines.test.mjs).

export const KICKERS = [
  // Air 0.8 s, 13 m. A lone bare tree at (8, 70) (step 5)
  { id: 'WRK1', name: 'The Knoll', c: [0, 76], L: 8, W: 10, H: 1.2, lip: 8, land: [78, 110] },
  // The cornice: off the lip onto the 42 degree face. C07: v 14.5 (52 km/h)
  { id: 'WRC', name: 'The Windlip', c: [0, 126], L: 5, W: 20, H: 0.3, lip: 2, v: 14.5, land: [132, 215] },
].map((k) => ({ ...k, zone: 'mast' }));

// The summit pad's scenery (grey boxes in step 4, dressed in step 7): the radio mast, the lift top station.
export const SCENERY_BOXES = [
  { id: 'MAST', name: 'Radio mast', c: [-18, -44], sx: 2, sz: 2, H: 30, colour: '#9aa0a8' },
  { id: 'LIFT-TOP', name: 'Lift top station', c: [22, -24], sx: 6, sz: 2.6, H: 6, colour: '#D9A22B' },
  // step 6: the split sign on the crest, where the three lines part: left the Yard (yellow), straight on the main
  // line (pink), right the Courts (cyan). The flag rows down each side are in craneyard.js and courts.js.
  { id: 'WR-SPLIT', name: 'Split sign', kind: 'splitsign', c: [0, 30], sx: 8, sz: 0.3, H: 3.2, colour: '#2b2f38' },
];
