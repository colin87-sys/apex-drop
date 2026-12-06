// Park v2, zone 3 centre: Blocktown, the concrete street and building zone (docs-plan/PLAN-v2.md section 3,
// px -45 to 45, pz 530 to 790). Step 4 builds the centre, the main line's features; the left and right lanes
// (BTK1, BTR6, BTR7, BTK3, the Block Hop) are step 6, built here. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C24 the
// roof gap, C25 the Long Flight, C26 the stair width, C27 the Gate wall ride's height.
//
// Wall rides are rails with `shape: 'wall'` (h above the base snow): the rider hops on, slides them in GRIND
// and leaves heading where the path ends. Stairs are props (`STAIR_PROPS`) on a step of the profile; the snow
// under them is the ramp that is ridden. Street rails carry `street: true` (their friction is GRIND.STREET_FRICTION).

import { kick, rail, funbox, spine, bonk, wall, mound, collect } from './field.js';

const LINE_QUARTERS = [
  // The Parapet Deck: two curved concrete parapets facing each other across a snow terrace
  { id: 'BTQ1', name: 'Parapet, left', lipPx: -8, side: -1, pz0: 534, pz1: 556, H: 1.8, R: 2.2 },
  { id: 'BTQ2', name: 'Parapet, right', lipPx: 8, side: 1, pz0: 534, pz1: 556, H: 1.8, R: 2.2 },
  // BTB1, the Gate bank: snow piled against the right slab, foot along px 4, rising toward +px (run 6, H 3.0)
  { id: 'BTB1', name: 'Gate bank', bank: true, run: 6, lipPx: 10, side: 1, pz0: 590, pz1: 612, H: 3.0, group: 'BTD1' },
  // BTB2, the Wall bank: foot along pz 778 from px -27 to 5, rising downhill (run 6, H 3.2), a counter-slope.
  // Written as a bank across px in its own frame and turned -90 degrees about c, so its wall rises toward +pz.
  { id: 'BTB2', name: 'Wall bank', bank: true, run: 6, c: [-11, 778], lipPx: -5, side: 1, pz0: 762, pz1: 794, H: 3.2, rot: -90, group: 'BTD6' },
].map((q) => ({ ...q, zone: 'blocktown' }));

const LINE_KICKERS = [
  // C24: BTK2 L9 W5 H3.4 lip 24, v 17.5 (63 km/h): onto the Longhouse roof. Named gap ROOF GAP
  { id: 'BTK2', name: 'Roof kicker', c: [0, 730], L: 9, W: 5, H: 3.4, lip: 24, v: 19, land: [737, 767] },
  // step 6, the left lane: the drift kicker beside the stairs and a kicker below the Mural block
  { id: 'BTK1', name: 'Drift kicker', c: [-16, 566], L: 5, W: 5, H: 1.0, lip: 18 },
  // FABLE-FEATURE-PLAN 5: a step-down between the drift kicker and the Lean kicker (three S-like hits ran in a row)
  { id: 'BTK3', name: 'Mural step', c: [-20, 706], L: 5, W: 8, H: 0.6, lip: 10 },
  // step 6, the right lane: the Block Hop, a copy of the Garden's K1, D1 and L1
  { id: 'BTK4', name: 'Block Hop kicker', c: [30, 705], L: 6, W: 7, H: 1.6, lip: 24, v: 15 },
  // dense park (FABLE-REVIEW 3.2): the Depot step on the main line after the Gate wall ride (5.4 s measured), the
  // hazard lamp its bonk
  // FABLE-FEATURE-PLAN 5 (sameness): a low wide step-down, not a second M after the Crossroads kicker
  { id: 'BTK0', name: 'Depot step', c: [5, 640], L: 6, W: 8, H: 1.0, lip: 6, v: 12.5, land: [645, 668] },
].map((k) => ({ ...k, zone: 'blocktown' }));

export const MOUNDS = [
  // C24: the landing mound moves to 755 to 767 with the shorter Longhouse
  { id: 'BTM1', name: 'Landing mound', px: 0, pz0: 755, pz1: 767, W: 9, peak: 1.6, peakPz: 756, group: 'BTD5' },
  { id: 'BTM2', name: 'Block Hop landing', px: 30, pz0: 717.5, pz1: 732, W: 11, peak: 1.8, peakPz: 719.5, group: 'BTD7' },
].map((m) => ({ ...m, zone: 'blocktown' }));

const LINE_BOXES = [
  // The Gate: two leaning slabs (step 7 leans them), a lintel between them (scenery)
  { id: 'BTD1', name: 'Gate slab, right', kind: 'slab', c: [11.75, 601], sx: 2.5, sz: 22, H: 6.5 },
  { id: 'BTD2', name: 'Gate slab, left', kind: 'slab', c: [-11.75, 601], sx: 2.5, sz: 22, H: 6.5 },
  { id: 'BTD3', name: 'The Depot', kind: 'building', c: [-24, 650], sx: 14, sz: 24, H: 7 },
  { id: 'BTD4', name: 'Mural block', kind: 'block', c: [-10, 681], sx: 8, sz: 18, H: 5 },
  // C24: the Longhouse is 18 m long (737 to 755); the roof stays below the kicker's lip
  { id: 'BTD5', name: 'The Longhouse', kind: 'building', c: [0, 746], sx: 9, sz: 18, H: 3.2, roofRide: true },
  { id: 'BTD6', name: 'The Big Lean', kind: 'slab', c: [-11, 786], sx: 32, sz: 2.5, H: 6.5 },
  { id: 'BTD7', name: 'Block Hop container', kind: 'container', c: [30, 715], sx: 12.2, sz: 2.44, H: 2.59, colour: 'primerRed', roofRide: true },
].map((b) => ({ ...b, zone: 'blocktown' }));

// C26: stairs 5 m wide with the rail on the centre line (BTS2 is centred on its rail, BTR4 at px 6)
export const STAIR_PROPS = [
  { id: 'BTS1', name: 'Stairs', px0: -2.5, px1: 2.5, pz0: 560, pz1: 572, steps: 16 },
  { id: 'BTS2', name: 'Stairs', px0: 3.5, px1: 8.5, pz0: 680, pz1: 692, steps: 16 },
].map((s) => ({ ...s, zone: 'blocktown' }));

const LINE_RAILS = [
  // dense park (FABLE-REVIEW 3.2 had a roller here: CRK0 to BTR1 measured 4.5 s with it): a bar onto the Parapet Deck
  { id: 'BTR0', name: 'Deck bar', shape: 'flat', colour: 'orange', ref: 'ground', street: true, pts: [[0, 526, 0.6], [0, 540, 0.6]] },
  { id: 'BTR1', name: 'First Flight', shape: 'round', d: 0.06, colour: 'pink', ref: 'ground', street: true, pts: [[0, 559, 0.8], [0, 573, 0.8]] },
  { id: 'BTR2', name: 'Side ledge', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[-4.3, 559, 0.45], [-4.3, 573, 0.45]] },
  { id: 'BTR3', name: 'Side ledge', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[4.3, 559, 0.45], [4.3, 573, 0.45]] },
  // C27: the crest at 6.0 m (was 4.2) and the path still 24 m, so its ends move 1.5 m in (591.5 to 611.5); up the
  // bank, across the slab face, back down
  // dense park (FABLE-REVIEW 2b): wall rides keep their speed (friction 0.6, not the street rails' 1.9): exits at 36 km/h and more
  { id: 'BTWR1', name: 'Gate wall ride', shape: 'wall', d: 0.3, street: true, friction: 0.6, group: 'BTD1', pts: [[7.5, 591.5, 1.6], [9.8, 596.5, 5.1], [10.2, 601, 6.0], [9.6, 606, 4.6], [7, 611.5, 1.2]] },
  // C25: 20 m (was 16)
  { id: 'BTR4', name: 'Long Flight', shape: 'round', d: 0.06, colour: 'lime', ref: 'ground', street: true, pts: [[6, 676, 0.9], [6, 696, 0.9]] },
  // C24: 15 m along the shorter roof
  { id: 'BTR5', name: 'Roof-edge ledge', shape: 'angle', ref: 'roof:BTD5', street: true, group: 'BTD5', pts: [[4.3, 738, 0], [4.3, 753, 0]] },
  // The redirect: in heading downhill, out heading left toward The Fork
  { id: 'BTWR2', name: 'Big Lean wall ride', shape: 'wall', d: 0.3, street: true, friction: 0.6, group: 'BTD6', pts: [[0, 777, 0.4], [-1, 781, 1.8], [-6, 783.6, 4.0], [-14, 784.2, 4.6], [-22, 783.4, 3.4], [-28.5, 780, 1.0]] },
  // step 6: the left lane's barrier bar on two road barriers, the right lane's scaffold down rail
  { id: 'BTR6', name: 'Barrier bar', shape: 'flat', colour: 'orange', street: true, pts: [[-28, 600, 0.7], [-28, 612, 0.7]] },
  // FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.4 X8 (stage N3, ridden): a bar past the Block Hop on BTK4's PERFECT POP flight
  // (1.77 s, lands on it at pz 730), kinked left so its exit carries to the Roof rail BTA18 at (20, 746). No pop lands at
  // 720 and hops on. It stands on the Block Hop's landing mound BTM2, so it shares the container's group
  { id: 'BTR10', name: 'Hop bar', shape: 'flat', colour: 'pink', ref: 'ground', street: true, group: 'BTD7', pts: [[30, 725, 0.5], [29.6, 731, 0.5], [25, 739, 0.5]], transfer: { name: 'BLOCK HOP TO BAR', tier: 'gold' } },
  { id: 'BTR7', name: 'Scaffold rail', shape: 'round', d: 0.06, colour: 'craneYellow', street: true, pts: [[28, 640, 1.2], [28, 655, 0.5]] },
].map((r) => ({ ...r, zone: 'blocktown' }));

const LINE_BONKS = [
  { id: 'BTB-1', name: 'Hazard lamp', kind: 'lamp', at: [5.6, 641.5], height: 3.0, r: 0.4, via: 'BTK0', group: 'BTK0' },
].map((b) => ({ ...b, zone: 'blocktown' }));

export const GAPS = [
  { id: 'ROOF_GAP', label: 'ROOF GAP', from: 'BTK2', onto: 'BTD5', points: 800 },
  { id: 'BLOCK_HOP', label: 'BLOCK HOP', from: 'BTK4', over: 'BTD7', points: 500 },
  { id: 'LONGHOUSE', label: 'OVER THE LONGHOUSE', from: 'BTK2', over: 'BTD5', points: 1600 },
].map((g) => ({ ...g, zone: 'blocktown' }));

export const SCENERY_BOXES = [
  { id: 'BT-LINTEL', name: 'Gate lintel', c: [0, 601], sx: 26, sz: 1.2, H: 1.0, on: 8.4, colour: '#a9adb5' },
  { id: 'BT-SNOWCAT', name: 'Snowcat', c: [4.6, 727], sx: 3, sz: 5, H: 2.8, colour: '#B5432F' },
];

// ---- Dense park: the fields (layout/field.js) ----
// The village street of the video's first run (catalogue B, zones Z4 to Z7; Z8 to Z11 are The Fork and the top of
// the Proving Line): every stair, gate and roof the line takes has more beside it.
const FIELD = collect(
  // the Parapet Deck and the First Flight (B-033 the entry kinked rail, B-036 a second stair rail)
  { RAILS: [
    rail('BTA1', 'BTR1', 'Entry kink', 'round', 'cyan', [[-16, 532, 0.8], [-16, 540, 0.8], [-16, 547, 0.4]]),
    rail('BTA2', 'BTR1', 'Second handrail', 'round', 'lime', [[-8.6, 559, 0.9], [-8.6, 573, 0.9]]),
  ] },
  { KICKERS: [kick('BTA3', 'BTR1', 'Terrace kicker', -30, 548, 'S')] },
  // the Gate (B-040/041 the portal wings, B-044 the slab top, B-039 a wedge, B-043 a bar): the left slab gets its
  // own bank and wall ride, the mirror of BTWR1
  { QUARTERS: [wall('BTB3', 'BTWR1', 'Gate bank, left', -10, -1, 590, 612, { bank: true, run: 6, H: 3.0, group: 'BTD2' })] },
  { RAILS: [
    rail('BTA4', 'BTWR1', 'Gate wall ride, left', 'flat', null, [[-7.5, 591.5, 1.6], [-9.8, 596.5, 5.1], [-10.2, 601, 6.0], [-9.6, 606, 4.6], [-7, 611.5, 1.2]], { shape: 'wall', d: 0.3, ref: undefined, group: 'BTD2', len: 24, friction: 0.6 }),
    // dense park (FABLE-REVIEW 3.2): on the blockRight line after the Gate
    rail('BTA5', 'BTWR1', 'Portal bar', 'flat', 'orange', [[24, 602, 0.7], [26, 616, 0.7]], { alt: false }),
  ] },
  { KICKERS: [kick('BTA6', 'BTWR1', 'Portal wedge', -36, 588, 'WEDGE')] },
  // the Depot (B-045 the rainbow arcs on the left, a kicker and a bar on the right)
  { RAILS: [
    rail('BTA7', 'BTR7', 'Rainbow', 'round', 'pink', [[-43, 640, 0.5], [-43, 647, 1.5], [-43, 654, 0.5]]),
    rail('BTA8', 'BTR7', 'Rainbow', 'round', 'craneYellow', [[-37.5, 642, 0.5], [-37.5, 649, 1.3], [-37.5, 656, 0.5]], { alt: false }), // on blockLeft
    rail('BTA10', 'BTR7', 'Scaffold bar', 'flat', 'craneYellow', [[40, 636, 0.7], [40, 650, 0.7]]),
  ] },
  { KICKERS: [kick('BTA9', 'BTR7', 'Depot kicker', 16, 648, 'M')] },
  // the Long Flight (B-053 rails both sides of the stair, B-049 a teal rail, B-050 a curved rail, B-051 a thin bar,
  // B-052 a table below, B-054 the graffiti block with its ramp)
  { RAILS: [
    rail('BTA11', 'BTR4', 'Teal rail', 'round', 'cyan', [[16, 678, 0.9], [16, 692, 0.9]]),
    rail('BTA12', 'BTR4', 'Left handrail', 'round', 'chrome', [[-1, 676, 0.9], [-1, 690, 0.9]]),
    rail('BTA13', 'BTR4', 'C-rail', 'round', 'pink', [[40, 680, 0.8], [42, 687, 0.8], [41, 694, 0.8]]),
    rail('BTA14', 'BTR4', 'Thin bar', 'thin', 'white', [[-36, 684, 0.6], [-36, 696, 0.6]]),
  ] },
  { KICKERS: [kick('BTA15', 'BTR4', 'Low table', 17, 714, 'TABLE', { L: 8, H: 1.8, lip: 18, deck: 5 })] },
  funbox('BTA16', 'BTR4', -36, 714, { len: 10, W: 5, H: 1.4, colour: 'pink' }),
  // the Roof Gap (B-059 the hut's knoll on the left, a rail on the right)
  // dense park (FABLE-REVIEW 3.2): BTA19 on the blockLeft line, BTA18 on the blockRight line, both before the Big Lean
  { KICKERS: [kick('BTA17', 'BTK2', 'Knoll kicker', -26, 735, 'M', { L: 9, W: 6, H: 2.6, lip: 24 }), kick('BTA19', 'BTK2', 'Lean kicker', -14, 752, 'S', { alt: false })] },
  { RAILS: [rail('BTA18', 'BTK2', 'Roof rail', 'round', 'black', [[20, 746, 0.9], [11, 760, 0.7]], { alt: false })] },
  // the blockLeft line between the barrier bar and the kicker below the Mural block
  { RAILS: [rail('BTR8', 'BTK3', 'Depot bar', 'flat', 'orange', [[-31, 670, 0.6], [-27, 684, 0.6]], { alt: false })] },
  // world-objects plan 5.5: a ground tap on blockLeft's 3 s stretch
  { BONKS: [{ id: 'BTA20', name: 'Hazard lamp', kind: 'lamp', at: [-17.4, 729], height: 3.6, r: 0.4 }] },
  { RAILS: [rail('BTA21', 'BTK2', 'Lean bar', 'flat', 'pink', [[38, 742, 0.7], [38, 754, 0.7]])] },
  // stage 3 (FABLE-REVIEW 3.3): a feature inside 30 m after the Knoll kicker and the Lean bar, and one on the right
  // sub-lane between the Crossroads and the first wall ride
  { RAILS: [
    rail('BTA22', 'BTK2', 'Knoll rail', 'round', 'white', [[-30, 760, 0.8], [-30, 772, 0.8]]),
    rail('BTA24', 'BTWR1', 'Sub-lane bar', 'flat', 'cyan', [[26, 556, 0.7], [27, 568, 0.7]], { alt: false }), // lane themes L2 (X2): on blockRight
  ] },
  { KICKERS: [kick('BTA23', 'BTK2', 'Lean wedge', 38, 778, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16 })] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'blocktown';
export const KICKERS = [...LINE_KICKERS, ...(FIELD.KICKERS || [])];
export const RAILS = [...LINE_RAILS, ...(FIELD.RAILS || [])];
export const BONKS = [...LINE_BONKS, ...(FIELD.BONKS || [])];
export const QUARTERS = [...LINE_QUARTERS, ...(FIELD.QUARTERS || [])];
export const BOXES = [...LINE_BOXES, ...(FIELD.BOXES || [])];
export const RAMPS = FIELD.RAMPS || [];
