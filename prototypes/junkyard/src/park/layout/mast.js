// Park v2, zone 1: The Mast and Windlip Ridge (docs-plan/PLAN-v2.md section 3, pz -30 to 156). A powder crest
// with no built features for the first 10 seconds: the crest roller RO1 (a terraform shape in mountain.js), The
// Knoll and the cornice. Corrections (docs-plan/V2-CORRECTIONS.md): C07 gives The Windlip a run-in governor.
//
import { kick, rail, funbox, spine, bonk, collect } from './field.js';

// Conventions as in garden.js: a kicker's `c` is the centre of its lip, L along the hill, W across, H above the
// base snow. `land` is the landing zone [pz from, pz to] the main-line test checks (tests/lines.test.mjs).

const LINE_KICKERS = [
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

// ---- Dense park: the fields beside the Knoll and the Windlip (layout/field.js) ----
// Between the crest and the side lines the ground falls away to each side, so the options on the crest's flanks
// are hips turned down that fall (rot); past the side lines they point straight down the hill.
const MAST_FIELD = collect(
  // the Knoll (pz 76): the crest's own small kicker, then a field of six from the far left to the far right
  { KICKERS: [
    kick('WRA1', 'WRK1', 'Crest hip', -17, 76, 'S', { rot: -20 }),
    kick('WRA2', 'WRK1', 'Crest hip', 17, 78, 'M', { rot: 20 }),
    kick('WRA5', 'WRK1', 'Flank kicker', -64, 74, 'M'),
    kick('WRA6', 'WRK1', 'Flank table', 64, 74, 'TABLE'),
  ] },
  { RAILS: [
    rail('WRA3', 'WRK1', 'Crest bar', 'flat', 'pink', [[-8.5, 62, 0.6], [-8.5, 74, 0.6]]),
    rail('WRA7', 'WRK1', 'Flank kink', 'round', 'cyan', [[-84, 62, 0.7], [-84, 70, 0.7], [-84, 78, 0.4]]),
    rail('WRA8', 'WRK1', 'Flank down rail', 'round', 'craneYellow', [[84, 62, 0.9], [84, 76, 0.5]]),
  ] },
  funbox('WRA4', 'WRK1', 12, 56, { colour: 'cyan' }),
  { SPINES: [spine('WRA9', 'WRK1', -36, 98)] },
  // the Windlip (pz 126): the cornice runs across the crest; beside it kickers of every size, a table, rails
  { KICKERS: [
    kick('WRB1', 'WRC', 'Cornice kicker', -24, 126, 'L', { rot: -15 }),
    kick('WRB2', 'WRC', 'Cornice step-down', 24, 128, 'WEDGE', { rot: 15 }),
    kick('WRB3', 'WRC', 'Ridge table', -46, 128, 'TABLE'),
    kick('WRB4', 'WRC', 'Ridge hip', 46, 126, 'M', { rot: 25 }),
    kick('WRB7', 'WRC', 'Outer kicker', -122, 112, 'M'),
    kick('WRB8', 'WRC', 'Outer kicker', 122, 112, 'L'),
  ] },
  { KICKERS: [kick('WRB5', 'WRC', 'Ridge kicker', -62, 130, 'S'), kick('WRB6', 'WRC', 'Ridge kicker', 62, 128, 'M')] },
  { BONKS: [bonk('WRB9', 'WRC', 'lamp', -122.6, 113.5, 'WRB7')] },
);
for (const k of Object.keys(MAST_FIELD)) for (const f of MAST_FIELD[k]) f.zone = 'mast';
export const KICKERS = [...LINE_KICKERS, ...MAST_FIELD.KICKERS];
export const { RAILS, BOXES, RAMPS, SPINES, BONKS } = MAST_FIELD;
