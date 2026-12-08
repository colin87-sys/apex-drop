// Park v2, zone 5b: The Proving Line, the slopestyle course (docs-plan/PLAN-v2.md section 3, px -25 to 75,
// pz 900 to 1620). Step 4 builds the centre the main line rides: the stair rail, the flat-down rail, the Anvil and
// the Smokestack, the Big Fin, the three Kings and the Step-Up. The left and middle options and the Understudies
// are step 6. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C36 PLR2 moved 11 m down, C37 the Fin's `v`, C38
// the Kings (taller, steeper, shorter deck; lips 1182, 1294, 1406 with the C10 knots), C09 the Step-Up's `v`,
// C40/N03 the four-bar cluster in place of PLR3 and PLP1, N04 the long thin rail. C26: stairs 5 m wide.

import { kick, rail, funbox, spine, bonk, wall, mound, collect } from './field.js';

const LINE_STAIR_PROPS = [
  { id: 'PLS1', name: 'Stairs', px0: -7, px1: -2, pz0: 930, pz1: 942, steps: 16, panels: 'orange' },
].map((s) => ({ ...s, zone: 'proving' }));

const LINE_RAILS = [
  { id: 'PLR1', name: 'Chrome One', shape: 'round', d: 0.06, colour: 'chrome', ref: 'ground', street: true, pts: [[-4.5, 927, 0.9], [-4.5, 944, 0.9]] },
  // C36: 22 m of snow after PLR1 (was 11)
  { id: 'PLR2', name: 'Chrome Two', shape: 'round', d: 0.06, colour: 'chrome', street: true, pts: [[8, 966, 0.8], [8, 977, 0.8], [8, 989, 0.5]] },
  // The Smokestack: a fat steel tube with a flared end, 0.45 m across
  { id: 'PLP0', name: 'The Smokestack', shape: 'pipe', d: 0.45, material: 'steel', street: true, pts: [[14, 1016, 0.9], [14, 1035, 0.5]] },
  // N03: four chrome bars, 10 m each with 10 m of snow between them (right lane, ridden in step 6)
  ...[1004, 1024, 1044, 1064].map((z, i) => ({ id: `PLR${'ABCD'[i]}`, name: 'Bar', shape: 'round', d: 0.06, colour: 'chrome', street: true, pts: [[34, z, 0.9], [34, z + 10, 0.9]] })),
  // N04: 34 m of 5 cm tube from a 1.2 m snow hump; its friction matches its 10 degree slope, so it holds speed
  { id: 'PLR4', name: 'Long thin rail', shape: 'round', d: 0.05, colour: 'chrome', ref: 'ground', friction: 1.04, group: 'PLM4', pts: [[-21, 984, 0.8], [-21, 1018, 0.5]] },
].map((r) => ({ ...r, zone: 'proving' }));

export const MOUNDS = [
  { id: 'PLM4', name: 'Rail hump', px: -21, pz0: 978, pz1: 992, W: 4, peak: 1.2, peakPz: 984 },
  // step 6, the middle option: the landing behind The Sawblade
  { id: 'PLM1', name: 'Sawblade landing', px: 0, pz0: 1015, pz1: 1034, W: 8, peak: 1.6, peakPz: 1017 },
].map((m) => ({ ...m, zone: 'proving' }));

const LINE_RAMPS = [
  // The Anvil: a butter pad with a ramp up to it
  { id: 'PLW1', name: 'Snow ramp', px: 14, pz0: 998, pz1: 1001, W: 3, h0: 0, h1: 'box:PLD1', group: 'PLD1' },
].map((r) => ({ ...r, zone: 'proving' }));

const LINE_BOXES = [
  { id: 'PLD1', name: 'The Anvil', kind: 'box', c: [14, 1004], sx: 3, sz: 6, H: 0.6 },
].map((b) => ({ ...b, zone: 'proving' }));

const LINE_BONKS = [
  { id: 'PLB1', name: 'Bonk panel', kind: 'panel', at: [-4.5, 950], height: 1.0, r: 0.6 },
].map((b) => ({ ...b, zone: 'proving' }));

// The Kings (C38): L26 W14 H9 lip 35 with an 8 m deck, v 21 (gain 3 and one-sided, from their height). Air
// 2.7 s, 43 m; the landing zones are the three 54 m landing planes of the C10 knots.
const KING = { L: 26, W: 14, H: 9.0, lip: 35, deck: 8, v: 21 };
const LINE_KICKERS = [
  // C37: v 15.5 (56 km/h): air 1.8 s, 26 m over the roll-over onto the 24 degree run-in
  { id: 'PLF1', name: 'The Big Fin', c: [0, 1082], L: 14, W: 12, H: 3.2, lip: 20, v: 15.5, land: [1088, 1150] },
  { id: 'PLX1', name: 'King One', c: [0, 1182], ...KING, land: [1196, 1250] },
  { id: 'PLX2', name: 'King Two', c: [0, 1294], ...KING, land: [1308, 1362] },
  { id: 'PLX3', name: 'King Three', c: [0, 1406], ...KING, land: [1420, 1474] },
  // C09: the profile climbs 7 m to the crest; v 16.5 (59 km/h) with a one-sided governor. Air 1.8 s, 23 m
  // dense park (FABLE-REVIEW 3.2): the Crown hop between King Three and the Step-Up, the Funnel table after it
  // FABLE-FEATURE-PLAN 5: a wide roll-over, not a pop before the Step-Up's pop
  { id: 'PLK6', name: 'Crown roller', c: [0, 1492], L: 4, W: 10, H: 0.5, lip: 8, design: 17.5, land: [1496, 1520] },
  { id: 'PLU1', name: 'The Step-Up', c: [0, 1542], L: 6, W: 12, H: 0.8, lip: 20, v: 16.5, oneSided: true, land: [1546, 1600] },
  // step 6, the flow section's left and middle options (the right is the Anvil and the Smokestack)
  { id: 'PLK1', name: 'Hip to roller', c: [-14, 998], L: 6, W: 6, H: 1.4, lip: 20 },
  { id: 'PLK5', name: 'The Sawblade', c: [0, 1012], L: 9, W: 4, H: 2.6, lip: 28 },
  // dense park: the left and middle options' hop before the Big Fin (PLK1 and PLK5 to PLF1 measured 4.9 and 4.4 s)
  { id: 'PLK7', name: 'Channel step', c: [-8, 1044], L: 4, W: 8, H: 0.6, lip: 10, land: [1048, 1064] },
  // C39: the Understudies, a medium table beside each King on the same landing (the Courts line)
  ...[1182, 1294, 1406].map((z, i) => ({ id: `PLK${i + 2}`, name: 'Understudy', c: [24, z], L: 18, W: 8, H: 4.0, lip: 28, deck: 6, v: 20.5, land: [z + 14, z + 68] })),
].map((k) => ({ ...k, zone: 'proving' }));

export const GAPS = [
  // all three Kings landed, each inside its landing plane, in one line (no respawn between)
  { id: 'TRIPLE_CROWN', label: 'TRIPLE CROWN', chain: ['PLX1', 'PLX2', 'PLX3'], points: 3000 },
].map((g) => ({ ...g, zone: 'proving' }));

export const SCENERY_BOXES = [
  // N03's orange wall panel along the bars (a bonk target in step 6)
  { id: 'PL-PANEL', name: 'Wall panel', c: [37, 1039], sx: 0.2, sz: 74, H: 1.2, colour: '#E8742A' },
  { id: 'PL-SIGN', name: 'Warning sign', c: [14, 1500], sx: 3, sz: 0.2, H: 2.4, colour: '#F5C518' },
];

// ---- Dense park: the fields (layout/field.js) ----
// The video's slopestyle course (catalogue E, zones Z1 to Z5) and the plaza above it (catalogue B, Z11): every
// stair set has two rails 4 to 5 m apart and a stepped pair beside it (E-002 to E-013), the flow complex has goal
// boxes, a slab and a flag kicker (E-014 to E-022), the fin channel a left wall, a lower step and a slanted tube
// (E-025 to E-029), a far row high on the right of the King corridor (E-039), and a powder bank, kickers and rails
// at the step-up (E-042 to E-045).
// Stage 3 (FABLE-REVIEW 3.3): the far row moves in to px 35 and 46 (at 42 to 72 it landed on the flat beside the
// Kings' landing planes; the far table PLCid went with it), the corridor rail is 26 m and ends 18 m before the
// corridor kicker's foot, and the deck rail stands half way to the next row (it ran 4 to 6 s to the next hit)
// FABLE-FEATURE-PLAN 5: the three rows were identical (S, M, L each time). The corridor kicker grows S, M, L down
// the hill; each row keeps one bare size and the other two take their own shapes
const ROW_SHAPES = [
  [{}, { L: 6, H: 1.8, lip: 28 }, { L: 10, W: 9, H: 2.0, lip: 20 }],
  [{ L: 6, W: 6, H: 1.6, lip: 20 }, {}, { L: 9, H: 2.0, lip: 20 }],
  [{ L: 8, W: 7, H: 2.4, lip: 24 }, { L: 6, W: 7, H: 1.2, lip: 16 }, {}],
];
const KICK_ROW = (z, i) => [
  kick(`PLC${i}a`, `PLX${i}`, 'Corridor kicker', -14, z, 'S', ROW_SHAPES[i - 1][0]),
  kick(`PLC${i}b`, `PLX${i}`, 'Far kicker', 35, z, 'M', ROW_SHAPES[i - 1][1]),
  kick(`PLC${i}c`, `PLX${i}`, 'Far hip', 46, z + 2, 'L', { rot: -10, ...ROW_SHAPES[i - 1][2] }),
];
const DECK_RAIL = (z, i) => rail(`PLC${i}f`, `PLX${i}`, 'Corridor rail', 'round', 'chrome', [[-14, z - 49, 0.8], [-14, z - 23, 0.8]]);
const FIELD = collect(
  // the plaza (B-082 the wedges, B-084 a ledge, B-083 the back wall's rail)
  { KICKERS: [kick('PLA1', 'PLAZA', 'Plaza wedge', 8, 906, 'WEDGE'), kick('PLA2', 'PLAZA', 'Plaza kicker', 24, 904, 'S')] },
  { RAILS: [
    rail('PLA3', 'PLAZA', 'Plaza ledge', 'ledge', null, [[10, 886, 0.5], [10, 896, 0.5]]),
    rail('PLA4', 'PLAZA', 'Back wall rail', 'flat', 'pink', [[26, 926, 0.8], [26, 940, 0.8]]),
  ] },
  // FABLE-FEATURE-PLAN 4.1 M8 (catalogue C-083, C-085): the back wall rail's mirror on the left, and two bench ledges
  // below the first stair set
  { RAILS: [
    rail('PLA28', 'PLR1', 'Back wall rail, left', 'flat', 'cyan', [[-26, 926, 0.8], [-26, 940, 0.8]]),
    rail('PLA29', 'PLR1', 'Bench ledge', 'ledge', null, [[14, 948, 0.5], [14, 956, 0.5]]),
    rail('PLA30', 'PLR1', 'Bench ledge', 'ledge', null, [[-16, 948, 0.5], [-16, 956, 0.5]]),
  ] },
  // the first stair set (E-004 and E-003 the rails beside it, E-007 the flat pad)
  { STAIR_PROPS: [
    { id: 'PLS2', name: 'Stairs', px0: -14.5, px1: -9.5, pz0: 930, pz1: 942, steps: 16, panels: 'orange' },
    { id: 'PLS3', name: 'Stairs', px0: 0.5, px1: 5.5, pz0: 930, pz1: 942, steps: 16, panels: 'orange' },
  ] },
  { RAILS: [
    rail('PLA5', 'PLR1', 'Stair rail, left', 'round', 'pink', [[-12, 929, 0.9], [-12, 942, 0.9]]),
    rail('PLA6', 'PLR1', 'Stair rail, right', 'round', 'cyan', [[3, 929, 0.9], [3, 942, 0.9]]),
  ] },
  // dense park (FABLE-REVIEW 3.2): PLA7, PLA8 and PLA16 on the courts line through the plaza and the fin channel
  funbox('PLA7', 'PLR1', 38, 940, { len: 12, colour: 'pink' }),
  // the second set (E-011 a rail at its left, E-013 the stepped pair on the right)
  { RAILS: [rail('PLA10', 'PLR2', 'Left rail', 'round', 'chrome', [[1.5, 968, 0.8], [1.5, 982, 0.8]])] },
  funbox('PLA11', 'PLR2', 22, 976, { len: 8, W: 4, H: 1.2, colour: 'orange' }),
  // FABLE-FEATURE-PLAN 5: a step, so the Scrap hip, this and the lower step are not three pops in a row
  // courts street lane (FABLE-LANE-THEMES-PLAN 4.4 C4): the step is a funbox with a press-pad top (E-020), a bar to
  // slide now and a pad for the trick plan's presses
  funbox('PLA8', 'PLR2', 36, 970, { len: 8, W: 4, H: 0.9, colour: 'cyan' }),
  // the flow complex (E-014 the goal boxes, E-020 the dark slab, E-022 the flag kicker)
  { BONKS: [bonk('PLA12', 'PLK5', 'panel', 22.7, 1047.5, 'PLA14')] },
  { RAILS: [rail('PLA13', 'PLK5', 'Dark slab', 'ledge', null, [[24, 1006, 0.8], [24, 1022, 0.8]])] },
  { KICKERS: [kick('PLA14', 'PLK5', 'Flag kicker', 22, 1046, 'M')] },
  // the fin channel (E-025 the left wall, E-028 the lower step, E-029 the slanted tube)
  { QUARTERS: [wall('PLA15', 'PLF1', 'Channel wall', -20, -1, 1068, 1090, { H: 4.0, R: 4.5 })] },
  // courts street lane: lower (was H 1.4, lip 20), so it is not the Scrap hip WAK2's twin now that PLA8 is a box
  { KICKERS: [kick('PLA16', 'PLF1', 'Lower step', 32, 1096, 'S', { H: 0.9, lip: 14, L: 5 })] },
  // the courts line between the Understudies: deck-edge wedges (FABLE-REVIEW 3.2)
  { KICKERS: [kick('PLC1g', 'PLX1', 'Deck-edge wedge', 24, 1258, 'WEDGE', { lip: 10, design: 19.5 }), kick('PLC2g', 'PLX2', 'Deck-edge roller', 24, 1370, 'WEDGE', { H: 0.4, lip: 6, v: 19.5, gov: 0 })] },
  { RAILS: [rail('PLA17', 'PLF1', 'Slanted tube', 'tank', null, [[24, 1070, 0.8], [24, 1078, 1.6]])] },
  // the Kings: a small kicker inside the corridor and a far row on the right (E-039), each landing on the King's face
  { KICKERS: [...KICK_ROW(1182, 1), ...KICK_ROW(1294, 2), ...KICK_ROW(1406, 3)] },
  { RAILS: [DECK_RAIL(1182, 1), DECK_RAIL(1294, 2), DECK_RAIL(1406, 3)] },
  { RAILS: [1182, 1294, 1406].map((z, i) => rail(`PLC${i + 1}e`, `PLX${i + 1}`, 'Deck rail', 'flat', ['pink', 'cyan', 'lime'][i], [[40, z + 56, 0.7], [40, z + 74, 0.7]])) },
  { BONKS: [bonk('PLA27', 'PLU1', 'hoop', -15.4, 1541.5, 'PLA21')] },
  // the step-up (E-045 the powder bank, kickers on the climb, rails on the bench before it)
  { QUARTERS: [wall('PLA20', 'PLU1', 'Powder bank', 34, 1, 1552, 1576, { bank: true, run: 6, H: 3.0, contour: true }) /* the Funnel's pink bank, F-084 */] },
  { KICKERS: [kick('PLA21', 'PLU1', 'Climb kicker', -16, 1540, 'S', { L: 5, W: 6, H: 1.4, lip: 20 }), kick('PLA22', 'PLU1', 'Climb kicker', 14, 1540, 'S', { L: 5, W: 6, H: 0.7, lip: 12 }), kick('PLA26', 'PLU1', 'Bench kicker', -20, 1512, 'S')] },
  { RAILS: [
    rail('PLA23', 'PLU1', 'Bench rail', 'flat', 'pink', [[-14, 1462, 0.7], [-14, 1476, 0.7]]),
    rail('PLA24', 'PLU1', 'Bench rail', 'round', 'cyan', [[22, 1484, 0.8], [22, 1506, 0.8]]),
    rail('PLA25', 'PLU1', 'Climb ledge', 'ledge', null, [[44, 1514, 0.5], [44, 1526, 0.5]]),
    // FABLE-FEATURE-PLAN 4.1 M10 (catalogue F-078): the fourth bar of the bench row
    rail('PLA31', 'PLU1', 'Bench bar', 'flat', 'chrome', [[-27, 1478, 0.7], [-24, 1492, 0.7]]),
  ] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'proving';
export const KICKERS = [...LINE_KICKERS, ...(FIELD.KICKERS || [])];
export const RAILS = [...LINE_RAILS, ...(FIELD.RAILS || [])];
export const BOXES = [...LINE_BOXES, ...(FIELD.BOXES || [])];
export const RAMPS = [...LINE_RAMPS, ...(FIELD.RAMPS || [])];
export const BONKS = [...LINE_BONKS, ...(FIELD.BONKS || [])];
export const QUARTERS = FIELD.QUARTERS || [];
export const STAIR_PROPS = [...LINE_STAIR_PROPS, ...(FIELD.STAIR_PROPS || [])];
