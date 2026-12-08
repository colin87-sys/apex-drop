// Park v2, zone 1: The Mast and Windlip Ridge (docs-plan/PLAN-v2.md section 3, pz -30 to 156). A powder crest
// with no built features for the first 10 seconds: the crest roller RO1 (a terraform shape in mountain.js), The
// Knoll and the cornice. Corrections (docs-plan/V2-CORRECTIONS.md): C07 gives The Windlip a run-in governor.
//
import { kick, rail, funbox, spine, bonk, collect } from './field.js';

// Conventions as in garden.js: a kicker's `c` is the centre of its lip, L along the hill, W across, H above the
// base snow. `land` is the landing zone [pz from, pz to] the main-line test checks (tests/lines.test.mjs).

const LINE_KICKERS = [
  // dense park (FABLE-REVIEW 3.2): the pad's edge as a drop-in lip with an id and a gold zone, the first hit at 2 s
  { id: 'WRD0', name: 'Drop-in', c: [0, 4], L: 4, W: 20, H: 0.4, lip: 6, land: [4, 30] },
  // the Tee (catalogue B-004, B-005, C-004) is a cluster now: layout/clusters.js CL1
  // Air 0.8 s, 13 m. A lone bare tree at (8, 70) (step 5)
  { id: 'WRK1', name: 'The Knoll', c: [0, 76], L: 8, W: 10, H: 1.2, lip: 8, design: 13.5, land: [78, 110] },
  // The cornice: off the lip onto the 42 degree face. C07: v 14.5 (52 km/h)
  { id: 'WRC', name: 'The Windlip', c: [0, 126], L: 5, W: 20, H: 0.3, lip: 2, v: 14.5, land: [132, 215] },
].map((k) => ({ ...k, zone: 'mast' }));

// The summit pad's scenery (grey boxes in step 4, dressed in step 7): the radio mast, the lift top station.
export const SCENERY_BOXES = [
  { id: 'MAST', name: 'Radio mast', c: [-18, -44], sx: 2, sz: 2, H: 30, colour: '#9aa0a8' },
  { id: 'LIFT-TOP', name: 'Lift top station', c: [22, -24], sx: 6, sz: 2.6, H: 6, colour: '#D9A22B' },
  // step 6: the split sign on the crest, where the three lines part: left the Yard (yellow), straight on the main
  // line (pink), right the Courts (cyan). The flag rows down each side are in craneyard.js and courts.js.
  // lane themes L4 (FABLE-LANE-THEMES-PLAN 3.5): a lane sign over the drop-in, 3 s before the split at the Tee (was at pz 30)
  { id: 'WR-SPLIT', name: 'Split sign', kind: 'lanesign', c: [0, 16], sx: 7.8, sz: 0.3, H: 3.2, colour: '#2b2f38', panels: [['FLOW', -1], ['AIR', 0], ['STREET', 1]],
    // round 2 N5 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 6.4 item 7, owner decision 3): the right way is also the way
    // into the Backcountry, so its panel has a second line (graffiti.js TRAIL_FACES)
    subs: [null, null, 'SUB BACKCOUNTRY'] },
];

// ---- Dense park: the fields beside the Knoll and the Windlip (layout/field.js) ----
// Between the crest and the side lines the ground falls away to each side, so the options on the crest's flanks
// are hips turned down that fall (rot); past the side lines they point straight down the hill.
const MAST_FIELD = collect(
  // the Knoll (pz 76): the crest's own small kicker, then a field of six from the far left to the far right
  { KICKERS: [
    kick('WRA5', 'WRK1', 'Flank kicker', -76, 96, 'M', { L: 9, W: 6, H: 2.6, lip: 24 }),
    kick('WRA6', 'WRK1', 'Flank table', 76, 96, 'TABLE', { skin: 'natural' }),
  ] },
  { RAILS: [
  ] },
  // the spills (FABLE-REVIEW 3.2): a spine on the yard's, a funbox on the courts'
  funbox('WRA4', 'WRK1', 40, 100, { len: 12, colour: 'cyan' }),
  { SPINES: [spine('WRA9', 'WRK1', -40, 100)] },
  // the Windlip (pz 126): the cornice runs across the crest; beside it kickers of every size, a table, rails.
  // round 2 N6 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.4): the courts spill's kickers (WRA6, WRB2, WRB4, WRB8, with
  // the Tee's WRT2 and the Knuckle WRB6) wear the natural skin: wind lips with wands. No shape change but the 2 m
  // drift on their outer edges, so the flights hold
  { KICKERS: [
    kick('WRB1', 'WRC', 'Cornice kicker', -24, 126, 'L', { L: 10, W: 9, H: 2.0, lip: 20, rot: -15 }),
    kick('WRB2', 'WRC', 'Cornice step-down', 24, 128, 'WEDGE', { L: 5, W: 6, H: 1.4, lip: 20, rot: 15, skin: 'natural' }),
    kick('WRB3', 'WRC', 'Ridge table', -40, 132, 'TABLE'),
    kick('WRB4', 'WRC', 'Ridge hip', 46, 126, 'M', { L: 9, H: 2.6, lip: 22, rot: 25, v: 12.9, alt: false, skin: 'natural' }), // on the courts spill; taller than the Tee hip before it. v: feel pass S2 (the park rail WRA4b before it now gives its speed back) holds the pre-S2 speed so the air stays under 1.2 s
    kick('WRB7', 'WRC', 'Outer kicker', -70, 142, 'M', { L: 9, W: 6, H: 2.6, lip: 24 }),
    kick('WRB8', 'WRC', 'Outer kicker', 68, 146, 'L', { L: 9, W: 8, H: 2.8, lip: 32, skin: 'natural' }),
  ] },
  // stage 3 (FABLE-REVIEW 3.3, sub-lanes): one face wedge on each sub-lane half way down the Windlip's face to the
  // Sisters' row, so no option off the Windlip row runs 60 m of face to its next take-off
  { KICKERS: [
    kick('WRM1', 'WRC', 'Face wedge', -24, 174, 'WEDGE', { L: 4, W: 10, H: 0.4, lip: 6 }),
    kick('WRM2', 'WRC', 'Face wedge', 24, 174, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16 }),
    kick('WRM3', 'WRC', 'Face wedge', -42, 172, 'WEDGE', { L: 5, W: 6, H: 1.4, lip: 20 }),
    kick('WRM4', 'WRC', 'Wind lip', 72, 182, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16, skin: 'natural' }),
    kick('WRM5', 'WRC', 'Face hip', -72, 176, 'WEDGE', { L: 4, W: 10, H: 0.4, lip: 6, rot: -15 }),
  ] },
  // the spills' last hit before the Scoop's and the Wedge's run-in: line features of the yard and courts lines
  // FABLE-FEATURE-PLAN 5: low and long, so the Tee hip, the spill hip and the Scoop or the Wedge step small, big
  { KICKERS: [kick('WRB5', 'WRC', 'Spill kicker', -90, 140, 'M', { L: 6, W: 7, H: 1.2, lip: 16, rot: -45, v: 13, alt: false }), kick('WRB6', 'WRC', 'The Knuckle', 92, 146, 'M', { L: 6, W: 7, H: 1.2, lip: 16, rot: 45, v: 13, alt: false, skin: 'natural' })] },
  // world-objects plan 5.5: the first tap of the main lane, off the Knoll
  { BONKS: [bonk('WRB9', 'WRK1', 'lamp', 1.1, 80, 'WRK1')] },
  // WRB9's old place, so the WRC beat keeps a tap among its kickers
  { BONKS: [bonk('WRB10', 'WRC', 'lamp', -70.6, 143.5, 'WRB7')] },
);
for (const k of Object.keys(MAST_FIELD)) for (const f of MAST_FIELD[k]) f.zone = 'mast';
// the crest bar on the main line between the drop-in and the Knoll (FABLE-REVIEW 3.2: WRD0 to WRK1 measured 5.0 s)
const LINE_RAILS = [
  // the yard spill between the spine and the spill kicker (FABLE-REVIEW 3.2 had a roller here: 4.5 s measured)
  { id: 'WRR2', name: 'Spill bar', shape: 'flat', colour: 'craneYellow', ref: 'ground', street: true, pts: [[-55, 112, 0.6], [-65, 121, 0.6]], zone: 'mast' },
  { id: 'WRR1', name: 'Crest bar', shape: 'flat', colour: 'white', /* lane themes L4: before the choice, so not pink (pink = air) */ ref: 'ground', street: true, pts: [[0, 21, 0.6], [0, 35, 0.6]], zone: 'mast' }, // FABLE-FEATURE-PLAN 3.2: ends before the Tee's feet (the plan's 44 was in the flank hips' run-in)
];
export const KICKERS = [...LINE_KICKERS, ...MAST_FIELD.KICKERS];
export const RAILS = [...LINE_RAILS, ...MAST_FIELD.RAILS];
export const { BOXES, RAMPS, SPINES, BONKS } = MAST_FIELD;
