// Park v2, zone 5b: The Proving Line, the slopestyle course (docs-plan/PLAN-v2.md section 3, px -25 to 75,
// pz 900 to 1620). Step 4 builds the centre the main line rides: the stair rail, the flat-down rail, the Anvil and
// the Smokestack, the Big Fin, the three Kings and the Step-Up. The left and middle options and the Understudies
// are step 6. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C36 PLR2 moved 11 m down, C37 the Fin's `v`, C38
// the Kings (taller, steeper, shorter deck; lips 1182, 1294, 1406 with the C10 knots), C09 the Step-Up's `v`,
// C40/N03 the four-bar cluster in place of PLR3 and PLP1, N04 the long thin rail. C26: stairs 5 m wide.

export const STAIR_PROPS = [
  { id: 'PLS1', name: 'Stairs', px0: -7, px1: -2, pz0: 930, pz1: 942, steps: 16, panels: 'orange' },
].map((s) => ({ ...s, zone: 'proving' }));

export const RAILS = [
  { id: 'PLR1', name: 'Chrome One', shape: 'round', d: 0.06, colour: 'chrome', ref: 'ground', street: true, pts: [[-4.5, 927, 0.9], [-4.5, 944, 0.9]] },
  // C36: 22 m of snow after PLR1 (was 11)
  { id: 'PLR2', name: 'Chrome Two', shape: 'round', d: 0.06, colour: 'chrome', street: true, pts: [[8, 966, 0.8], [8, 977, 0.8], [8, 989, 0.5]] },
  // The Smokestack: a fat steel tube with a flared end, 0.45 m across
  { id: 'PLP0', name: 'The Smokestack', shape: 'pipe', d: 0.45, material: 'steel', street: true, pts: [[14, 1009, 0.9], [14, 1028, 0.5]] },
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

export const RAMPS = [
  // The Anvil: a butter pad with a ramp up to it
  { id: 'PLW1', name: 'Snow ramp', px: 14, pz0: 998, pz1: 1001, W: 3, h0: 0, h1: 'box:PLD1', group: 'PLD1' },
].map((r) => ({ ...r, zone: 'proving' }));

export const BOXES = [
  { id: 'PLD1', name: 'The Anvil', kind: 'box', c: [14, 1004], sx: 3, sz: 6, H: 0.6 },
].map((b) => ({ ...b, zone: 'proving' }));

export const BONKS = [
  { id: 'PLB1', name: 'Bonk panel', kind: 'panel', at: [-6, 950], height: 1.0, r: 0.6 },
].map((b) => ({ ...b, zone: 'proving' }));

// The Kings (C38): L26 W14 H9 lip 35 with an 8 m deck, v 21 (gain 3 and one-sided, from their height). Air
// 2.7 s, 43 m; the landing zones are the three 54 m landing planes of the C10 knots.
const KING = { L: 26, W: 14, H: 9.0, lip: 35, deck: 8, v: 21 };
export const KICKERS = [
  // C37: v 15.5 (56 km/h): air 1.8 s, 26 m over the roll-over onto the 24 degree run-in
  { id: 'PLF1', name: 'The Big Fin', c: [0, 1082], L: 14, W: 12, H: 3.2, lip: 20, v: 15.5, land: [1088, 1150] },
  { id: 'PLX1', name: 'King One', c: [0, 1182], ...KING, land: [1196, 1250] },
  { id: 'PLX2', name: 'King Two', c: [0, 1294], ...KING, land: [1308, 1362] },
  { id: 'PLX3', name: 'King Three', c: [0, 1406], ...KING, land: [1420, 1474] },
  // C09: the profile climbs 7 m to the crest; v 16.5 (59 km/h) with a one-sided governor. Air 1.8 s, 23 m
  { id: 'PLU1', name: 'The Step-Up', c: [0, 1542], L: 6, W: 12, H: 0.8, lip: 20, v: 16.5, oneSided: true, land: [1546, 1600] },
  // step 6, the flow section's left and middle options (the right is the Anvil and the Smokestack)
  { id: 'PLK1', name: 'Hip to roller', c: [-14, 1005], L: 6, W: 6, H: 1.4, lip: 20 },
  { id: 'PLK5', name: 'The Sawblade', c: [0, 1012], L: 9, W: 4, H: 2.6, lip: 28 },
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
