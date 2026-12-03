// Park v2, zone 2: The Big Face (docs-plan/PLAN-v2.md section 3, pz 156 to 480), centre corridor only in step 4:
// The Three Sisters, the main line's chain of big snow kickers. The Flume and the Backcountry corridors are step 6.
// Sizes are the corrected ones (docs-plan/V2-CORRECTIONS.md C16 to C18): taller, steeper ramps and shorter gaps.
//
// `land` is the landing zone [pz from, pz to] the main-line test checks; `v` is the run-in governor's design speed.

import { kick, rail, funbox, spine, bonk, wall, collect } from './field.js';

const LINE_KICKERS = [
  // C16: L20 W7 H4.0 lip 24, v 19.5 (lip about 70 km/h). Air 2.3 s, 42 m over the excavator; lands near 254 on 24 degrees
  { id: 'BFS1', name: 'Sister One', c: [0, 212], L: 20, W: 7, H: 4.0, lip: 24, v: 19.5, land: [222, 290] },
  // C17: L13 W10 H3.8 lip 30 with a 10 m deck, v 20.5 (lip about 74 km/h). Air 2.8 s, 48 m over the cabins and the
  // cable; lands near 346 on 29 degrees. Named gap CABIN FEVER
  { id: 'BFS2', name: 'Sister Two', c: [0, 298], L: 13, W: 10, H: 3.8, lip: 30, deck: 10, v: 20.5, land: [314, 378] },
  // C18: L24 W8 H5.5 lip 22, v 23.5 (lip about 85 km/h). Air 2.6 s, 57 m over the haul road and the dump trucks;
  // lands near 453 on 22 degrees, in the Crossroads powder. Named gap HAUL ROAD
  { id: 'BFS3', name: 'Sister Three', c: [0, 396], L: 24, W: 8, H: 5.5, lip: 22, v: 25, land: [416, 480] },
  // dense park (FABLE-REVIEW 3.2): the Crossroads on the main line (BFS3 to BTR1 measured 7.1 s)
  { id: 'CRK0', name: 'Crossroads kicker', c: [0, 488], L: 7, W: 8, H: 1.8, lip: 22, v: 14, land: [492, 520] },
].map((k) => ({ ...k, zone: 'bigface' }));

export const GAPS = [
  { id: 'CABIN_FEVER', label: 'CABIN FEVER', from: 'BFS2', past: 330, points: 1500 },
  { id: 'HAUL_ROAD', label: 'HAUL ROAD', from: 'BFS3', past: 416, points: 1500 },
].map((g) => ({ ...g, zone: 'bigface' }));

// What the Sisters jump over: scenery, never ridden (grey boxes in step 4, dressed in step 7). `H` is the height
// above the snow at the box's centre (`on`: stacked, its bottom this far above that snow).
export const SCENERY_BOXES = [
  { id: 'BF-EXCAVATOR', name: 'Snowed-in excavator', c: [0, 228], sx: 3.2, sz: 6, H: 3.2, colour: '#D9A22B' },
  { id: 'BF-CABIN1', name: 'Site cabin', c: [0, 320], sx: 3, sz: 12, H: 2.7, colour: '#E7E2D6' },
  { id: 'BF-CABIN2', name: 'Site cabin, stacked', c: [0, 320], sx: 3, sz: 12, H: 2.7, on: 2.7, colour: '#2F6DB5' },
  { id: 'BF-POLE-L', name: 'Power pole', c: [-15.5, 336], sx: 0.4, sz: 0.4, H: 8, colour: '#6b5a48' },
  { id: 'BF-POLE-R', name: 'Power pole', c: [15.5, 336], sx: 0.4, sz: 0.4, H: 8, colour: '#6b5a48' },
  { id: 'BF-TRUCK1', name: 'Dump truck', c: [-11, 409], sx: 3.4, sz: 8, H: 3.6, colour: '#D9A22B' },
  { id: 'BF-TRUCK2', name: 'Dump truck', c: [0, 409], sx: 3.4, sz: 8, H: 3.6, colour: '#B5432F' },
  { id: 'BF-TRUCK3', name: 'Dump truck', c: [11, 409], sx: 3.4, sz: 8, H: 3.6, colour: '#D9A22B' },
  // the village beside the Sisters (the video's chalets below the kickers), off the lane
  ...[[-50, 250, 7, 9], [50, 238, 7, 9], [-50, 352, 8, 10], [50, 368, 7, 9], [-48, 444, 6, 8]]
    .map(([x, z, sx, sz], i) => ({ id: `BF-CHALET${i + 1}`, name: 'Chalet', kind: 'chalet', c: [x, z], sx, sz, H: i % 3 ? 4 : 5.4, colour: ['#5a3b26', '#6b4a32', '#4a3222'][i % 3] })),
];
// the cable between the poles at pz 336 (scenery)
export const SCENERY_CABLES = [{ id: 'BF-CABLE', from: [-15.5, 336, 7.6], to: [15.5, 336, 7.6] }];

// ---- Dense park: the fields (layout/field.js) ----
// Each Sister stands in a row of six take-offs across the face, in three columns each side of the line (at about
// 10, 22 and 36 m): small to extra large, a table, a hip that throws toward the spur and the side line beyond it, a
// step-down or a rail on the bench. The face below every lip is the landing for the whole row. Between the rows,
// kickers at the spurs' feet and a quarter on each spur's flank (a spine or a rail on a 24 degree face throws the
// rider too far: rails stand only on benches). Past the spurs the Flume (left) and the Backcountry (right) carry their own rows.
// Then the Crossroads: a field across the whole bench where the three lines meet before Blocktown.
const FACE = collect(
  // Sister One (lip 212)
  { KICKERS: [
    kick('BFA2', 'BFS1', 'Face kicker', 10, 210, 'S'),
    kick('BFA3', 'BFS1', 'Face kicker', -22, 212, 'L'),
    kick('BFA4', 'BFS1', 'Face kicker', 22, 210, 'M'),
    kick('BFA5', 'BFS1', 'Big face kicker', -36, 214, 'XL'),
    kick('BFA6', 'BFS1', 'Spur hip', 36, 212, 'M', { rot: 22 }),
  ] },
  { KICKERS: [kick('BFA1', 'BFS1', 'Face step-down', -10, 206, 'WEDGE', { W: 8 })] },
  { BONKS: [bonk('BFA7', 'BFS1', 'panel', 10.8, 211.5, 'BFA2'), bonk('FLA5', 'YDK1', 'lamp', -95.4, 197.5, 'FLA1'), bonk('BCA4', 'CTK1', 'panel', 96.8, 205.5, 'BCA1')] },
  // between One and Two: a spine each side and a quarter on the right spur's flank
  { KICKERS: [kick('BFF1', 'FACE1', 'Spur kicker', -46, 262, 'S'), kick('BFF2', 'FACE1', 'Spur kicker', -46, 286, 'L')] },
  { QUARTERS: [wall('BFF3', 'FACE1', 'Spur quarter', 40, 1, 248, 268, { H: 3.2, R: 3.6 })] },
  // Sister Two (lip 298, on the bench)
  { KICKERS: [
    kick('BFB1', 'BFS2', 'Bench table', -22, 298, 'TABLE'),
    kick('BFB2', 'BFS2', 'Bench kicker', 10, 297, 'S'),
    kick('BFB3', 'BFS2', 'Bench kicker', 22, 298, 'L'),
    kick('BFB5', 'BFS2', 'Big bench kicker', 36, 297, 'XL'),
    kick('BFB6', 'BFS2', 'Spur hip', -36, 297, 'M', { rot: -22 }),
  ] },
  { RAILS: [rail('BFB4', 'BFS2', 'Bench ledge', 'ledge', null, [[-10, 289.5, 0.5], [-10, 297.5, 0.5]])] },
  // between Two and Three
  { KICKERS: [kick('BFF4', 'FACE2', 'Spur kicker', 46, 352, 'S')] },
  { QUARTERS: [wall('BFF5', 'FACE2', 'Spur quarter', -40, -1, 342, 362, { H: 3.2, R: 3.6 })] },
  { KICKERS: [kick('BFF6', 'FACE2', 'Face kicker', -24, 336, 'S')] },
  // Sister Three (lip 396, before the Haul Road)
  { KICKERS: [
    kick('BFC1', 'BFS3', 'Road kicker', -36, 396, 'XL'),
    kick('BFC2', 'BFS3', 'Road kicker', -24, 396, 'M'),
    kick('BFC5', 'BFS3', 'Road kicker', 26, 396, 'L'),
    kick('BFC6', 'BFS3', 'Spur hip', 38, 396, 'M', { rot: 20 }),
  ] },
  { RAILS: [
    rail('BFC3', 'BFS3', 'Road rail', 'round', 'lime', [[-17, 381, 0.8], [-17, 394, 0.8]]),
    rail('BFC4', 'BFS3', 'Road bar', 'flat', 'orange', [[17, 381, 0.7], [17, 394, 0.7]]),
  ] },
  // The Flume (left of the spur): rows beside The Scoop and Yard Gate
  { KICKERS: [
    kick('FLA1', 'YDK1', 'Flume kicker', -96, 196, 'M'),
    kick('FLA2', 'YDK1', 'Flume kicker', -136, 194, 'S'),
    kick('FLA3', 'YDK1', 'Flume table', -150, 198, 'TABLE'),
    kick('FLA4', 'YDK1', 'Flume hip', -86, 192, 'S', { rot: 15 }),
    kick('FLB1', 'YDK2', 'Flume kicker', -96, 396, 'M'),
    kick('FLB2', 'YDK2', 'Flume kicker', -136, 396, 'L'),
    kick('FLB4', 'YDK2', 'Flume step-down', -84, 398, 'WEDGE'),
  ] },
  { RAILS: [
    rail('FLB5', 'YDK2', 'Flume bar', 'flat', 'craneYellow', [[-76, 384, 0.7], [-76, 394, 0.7]]),
    rail('FLB3', 'YDK2', 'Flume ledge', 'ledge', null, [[-150, 382, 0.5], [-150, 394, 0.5]]),
  ] },
  // The Backcountry (right of the spur): rows beside the Wedge, the Slab and the Cannon
  { KICKERS: [
    kick('BCA1', 'CTK1', 'Pass kicker', 96, 204, 'M'),
    kick('BCA2', 'CTK1', 'Pass kicker', 134, 206, 'L'),
    kick('BCA3', 'CTK1', 'Pass hip', 150, 202, 'S', { rot: -15 }),
    kick('BCB1', 'CTK2', 'Pass table', 134, 298, 'TABLE'),
    kick('BCB2', 'CTK2', 'Pass kicker', 96, 296, 'S'),
    kick('BCB3', 'CTK2', 'Pass hip', 150, 298, 'M', { rot: -20 }),
    kick('BCC1', 'CTK3', 'Pass kicker', 96, 396, 'L'),
    kick('BCC2', 'CTK3', 'Pass kicker', 134, 396, 'M'),
  ] },
  { RAILS: [
    rail('BCB4', 'CTK2', 'Pass bar', 'flat', 'cyan', [[86, 289.5, 0.7], [86, 297.5, 0.7]]),
    rail('BCC3', 'CTK3', 'Pass rail', 'round', 'white', [[150, 381, 0.8], [150, 394, 0.8]]),
  ] },
  // The Crossroads (pz 480 to 530): the bench where the lines meet, a field across its whole width
  { KICKERS: [
    kick('CRA1', 'CROSS', 'Crossroads kicker', -12, 514, 'S'),
    kick('CRA4', 'CROSS', 'Crossroads kicker', 46, 514, 'M'),
    kick('CRA7', 'CROSS', 'Crossroads hip', -80, 512, 'M', { rot: -20 }),
    kick('CRA8', 'CROSS', 'Crossroads kicker', 80, 512, 'L'),
    kick('CRA10', 'CROSS', 'Crossroads kicker', 142, 520, 'S'),
    kick('CRA11', 'CROSS', 'Crossroads kicker', -102, 516, 'M'),
    kick('CRA13', 'CROSS', 'Crossroads table', -27, 524, 'TABLE'),
  ] },
  { RAILS: [
    rail('CRA2', 'CROSS', 'Crossroads rail', 'round', 'pink', [[12, 496, 0.8], [12, 510, 0.8]]),
    rail('CRA6', 'CROSS', 'Crossroads ledge', 'ledge', null, [[62, 500, 0.5], [62, 514, 0.5]]),
    rail('CRA12', 'CROSS', 'Crossroads kink', 'round', 'cyan', [[103, 498, 0.8], [103, 506, 0.8], [103, 513, 0.5]]),
    rail('CRA9', 'CROSS', 'Crossroads bar', 'flat', 'craneYellow', [[-142, 502, 0.7], [-142, 516, 0.7]]),
  ] },
  { BONKS: [bonk('CRA14', 'CROSS', 'hoop', 46.6, 515.5, 'CRA4')] },
  funbox('CRA3', 'CROSS', -44, 512, { colour: 'pink' }),
  { SPINES: [spine('CRA5', 'CROSS', -62, 516)] },
);
for (const k of Object.keys(FACE)) for (const f of FACE[k]) f.zone = 'bigface';
export const KICKERS = [...LINE_KICKERS, ...FACE.KICKERS];
export const { RAILS, BOXES, RAMPS, SPINES, BONKS, QUARTERS } = FACE;
