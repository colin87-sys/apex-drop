// Park v2, zone 2: The Big Face (docs-plan/PLAN-v2.md section 3, pz 156 to 480), centre corridor only in step 4:
// The Three Sisters, the main line's chain of big snow kickers. The Flume and the Backcountry corridors are step 6.
// Sizes are the corrected ones (docs-plan/V2-CORRECTIONS.md C16 to C18): taller, steeper ramps and shorter gaps.
//
// `land` is the landing zone [pz from, pz to] the main-line test checks; `v` is the run-in governor's design speed.

import { kick, rail, funbox, spine, bonk, wall, collect } from './field.js';

// Sister One and the Crossroads kicker are cluster members now (layout/clusters.js CL2, CL3)
const LINE_KICKERS = [
  // C16: L20 W7 H4.0 lip 24, v 19.5 (lip about 70 km/h). Air 2.3 s, 42 m over the excavator; lands near 254 on 24 degrees
  // C17: L13 W10 H3.8 lip 30 with a 10 m deck, v 20.5 (lip about 74 km/h). Air 2.8 s, 48 m over the cabins and the
  // cable; lands near 346 on 29 degrees. Named gap CABIN FEVER
  { id: 'BFS2', name: 'Sister Two', c: [0, 298], L: 13, W: 10, H: 3.8, lip: 30, deck: 10, v: 20.5, land: [314, 378] },
  // C18: L24 W8 H5.5 lip 22, v 23.5 (lip about 85 km/h). Air 2.6 s, 57 m over the haul road and the dump trucks;
  // lands near 453 on 22 degrees, in the Crossroads powder. Named gap HAUL ROAD
  { id: 'BFS3', name: 'Sister Three', c: [0, 396], L: 24, W: 8, H: 5.5, lip: 22, v: 25, land: [416, 480] },
  // dense park (FABLE-REVIEW 3.2): the Crossroads on the main line (BFS3 to BTR1 measured 7.1 s)
  // FABLE-FEATURE-PLAN 3.2 (CL3's centre, a little taller): H 2.4 lip 26, so the Block Hop and the depot step after it differ
].map((k) => ({ ...k, zone: 'bigface' }));

export const GAPS = [
  { id: 'CABIN_FEVER', label: 'CABIN FEVER', from: 'BFS2', past: 330, points: 1500 },
  { id: 'HAUL_ROAD', label: 'HAUL ROAD', from: 'BFS3', past: 416, points: 1500 },
  { id: 'ROCK_GAP', label: 'ROCK GAP', from: 'BCB1', past: 312, points: 800 }, // zone themes Z3b: over the rock band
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
export const SCENERY_CABLES = [{ id: 'BF-CABLE', from: [-15.5, 336, 5.0], to: [15.5, 336, 5.0] }];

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
    kick('BFA3', 'BFS1', 'Face kicker', -22, 212, 'L'),
    kick('BFA4', 'BFS1', 'Face kicker', 22, 210, 'M', { L: 9, W: 6, H: 2.6, lip: 16 }),
    kick('BFA5', 'BFS1', 'Big face kicker', -36, 214, 'XL', { L: 14, W: 12, H: 3.0, lip: 22 }),
    kick('BFA6', 'BFS1', 'Spur hip', 36, 212, 'M', { L: 6, W: 7, H: 1.2, lip: 16, rot: 15 }),
  ] },
  { BONKS: [bonk('BFA7', 'BFS1', 'panel', 8.3, 211.5, 'BFA2'), bonk('FLA5', 'YDK1', 'lamp', -95.4, 197.5, 'FLA1'), bonk('BCA4', 'CTK1', 'panel', 96.8, 205.5, 'BCA1')] },
  // between One and Two: a spine each side and a quarter on the right spur's flank
  // (physics audit: BFF2 286 to 304; with the launch law the main line's approach no longer reaches it at 286)
  { KICKERS: [kick('BFF1', 'BFS2', 'Spur kicker', -46, 246, 'S', { L: 4, H: 1.0, lip: 24 }), kick('BFF2', 'BFS2', 'Spur kicker', -46, 304, 'L')] },
  // Sister Two (lip 298, on the bench)
  { KICKERS: [
    kick('BFB1', 'BFS2', 'Bench table', -22, 298, 'TABLE', { L: 8, W: 10, H: 1.6, lip: 16 }),
    kick('BFB2', 'BFS2', 'Bench kicker', 10, 297, 'S', { L: 5, W: 5, H: 1.4, lip: 22 }),
    kick('BFB3', 'BFS2', 'Bench kicker', 22, 298, 'L', { L: 9, W: 8, H: 2.8, lip: 32 }),
    kick('BFB5', 'BFS2', 'Big bench kicker', 36, 297, 'XL', { L: 14, W: 10, H: 3.0, lip: 22 }),
    kick('BFB6', 'BFS2', 'Spur hip', -36, 297, 'M', { L: 6, W: 7, H: 1.2, lip: 16, rot: -22 }),
  ] },
  { RAILS: [rail('BFB4', 'BFS2', 'Bench ledge', 'ledge', null, [[-10, 289.5, 0.5], [-10, 297.5, 0.5]])] },
  // between Two and Three
  // FABLE-FEATURE-PLAN 4.1 M4 (catalogue B-018): a three-ramp side line down the right spur below the chalet
  // BF-CHALET2, small, medium, large (24 m, then 84 m between); BFF4 grows from an S to the large one
  { KICKERS: [
    kick('BFF5', 'BFS2', 'Spur drift', 46, 252, 'S', { L: 4, W: 5, H: 0.8, lip: 10, skin: 'natural' }), // zone themes Z3b: on the spur, now the Backcountry's
    kick('BFF6', 'BFS2', 'Spur drift', 54, 280, 'S', { L: 6, W: 5, H: 1.4, lip: 16, skin: 'natural' }),
    kick('BFF4', 'BFS3', 'Spur kicker', 38, 372, 'S', { L: 10, W: 8, H: 2.4, lip: 22 }),
  ] },
  // FABLE-FEATURE-PLAN 4.1 M7 (catalogue F-057, F-059, F-062): the village descent's natural hits in place of the
  // road and spur wedges (BFM1, BFM3): a hump at the chalet's corner, a snow lip beside the power poles, and two
  // mounds 5 m apart as a gate on the Haul Road's powder
  { KICKERS: [
    kick('BFM1', 'BFS2', 'Chalet hump', -40, 370, 'WEDGE', { L: 5, W: 6, H: 1.0, lip: 8 }),
    kick('BFM4', 'BFS2', 'Pole lip', 22, 340, 'WEDGE', { L: 5, W: 6, H: 0.8, lip: 14 }),
    kick('BFM3', 'BFS3', 'Gate mound', -34, 468, 'WEDGE', { L: 6, W: 7, H: 1.2, lip: 10 }),
    kick('BFM5', 'BFS3', 'Gate mound', -30, 456, 'WEDGE', { L: 4, H: 0.5, lip: 8, W: 7 }),
    // the right side's road hit stays (the plan moved it into the gate; the spur's line and BFC6 then ran 5 s to
    // the Crossroads)
    kick('BFM2', 'BFS3', 'Road step', 46, 474, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16, skin: 'natural' }),
  ] },
  // Sister Three (lip 396, before the Haul Road)
  { KICKERS: [
    kick('BFC2', 'BFS3', 'Road kicker', -24, 396, 'M', { L: 7, W: 8, H: 1.2, lip: 8 }),
    kick('BFC5', 'BFS3', 'Road kicker', 26, 396, 'L', { L: 12, W: 8, H: 3.0, lip: 18 }),
    kick('BFC6', 'BFS3', 'Spur hip', 38, 396, 'M', { rot: 10 }),
  ] },
  { RAILS: [
    rail('BFC3', 'BFS3', 'Road rail', 'round', 'lime', [[-17, 381, 0.8], [-17, 394, 0.8]]),
    rail('BFC4', 'BFS3', 'Road bar', 'flat', 'orange', [[17, 381, 0.7], [17, 394, 0.7]]),
  ] },
  // The Flume (left of the spur): rows beside The Scoop and Yard Gate
  { KICKERS: [
    kick('FLA1', 'YDK1', 'Flume kicker', -96, 196, 'M', { L: 9, W: 6, H: 2.6, lip: 24 }),
    kick('FLA2', 'YDK1', 'Flume kicker', -136, 194, 'S', { L: 6, W: 6, H: 1.4, lip: 16 }),
    kick('FLA3', 'YDK1', 'Flume table', -150, 198, 'TABLE'),
    kick('FLA4', 'YDK1', 'Flume hip', -86, 192, 'S', { L: 5, W: 6, H: 0.7, lip: 12, rot: 15 }),
    kick('FLB1', 'YDK2', 'Flume kicker', -96, 396, 'M', { L: 6, W: 6, H: 1.8, lip: 28 }),
    kick('FLB2', 'YDK2', 'Flume kicker', -136, 396, 'L'),
    kick('FLB4', 'YDK2', 'Flume step-down', -84, 398, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16 }),
  ] },
  // FABLE-FEATURE-PLAN 4.1 M6 (catalogue C-008): a rail along the Scoop's left shoulder to its lip, slid off into the
  // Scoop's landing
  { RAILS: [rail('FLA6', 'YDK1', 'Scoop lip rail', 'round', 'pink', [[-121.5, 184, 0.6], [-121.5, 196, 0.6]], { group: 'YDK1' })] }, // on the Scoop: its group
  { RAILS: [
    rail('FLB5', 'YDK2', 'Flume bar', 'flat', 'craneYellow', [[-76, 384, 0.7], [-76, 394, 0.7]]),
    rail('FLB3', 'YDK2', 'Flume ledge', 'ledge', null, [[-150, 382, 0.5], [-150, 394, 0.5]]),
  ] },
  // stage 3 (FABLE-REVIEW 3.3): the side faces' sub-lanes (about -95 and -135, 95 and 135) get a take-off half way
  // between the rows and one on the middle row, so the Flume and the Backcountry have a hit every 50 m of face
  { KICKERS: [
    kick('FLM1', 'YDK1', 'Flume face wedge', -90, 244, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16 }),
    kick('FLM2', 'YDK1', 'Flume face wedge', -144, 250, 'WEDGE', { L: 4, W: 10, H: 0.4, lip: 6 }),
    // FABLE-FEATURE-PLAN 5 (catalogue C-012): the mirror pair of bench kickers become small snow tables, unequal
    kick('FLM3', 'YDK1', 'Flume snow table', -96, 300, 'TABLE', { L: 6, W: 6, H: 1.0, lip: 16, deck: 4 }),
    kick('FLM4', 'YDK1', 'Flume snow table', -138, 300, 'TABLE', { L: 6, W: 7, H: 1.4, lip: 20, deck: 4 }),
    kick('FLM5', 'YDK2', 'Flume face wedge', -92, 362, 'WEDGE', { L: 5, W: 6, H: 1.4, lip: 20 }),
    kick('FLM6', 'YDK2', 'Flume face wedge', -132, 330, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16 }),
    kick('BCM2', 'CTK1', 'Rock drop', 136, 246, 'WEDGE', { L: 4, W: 8, H: 1.0, lip: 2, skin: 'natural' }), // zone themes Z3b: a rock drawn under its back face (ROCKS)
  ] },
  // FABLE-FEATURE-PLAN 4.1 M5 (catalogue D-007): the left ridge's group of three below the Wedge in place of the
  // face-wedge column (BCM1, BCM3): two small wedges and a hump stepping down toward the line, landing back on the
  // Wedge's landing as D-007 does on K1's. Zone themes Z3b: "The Pillows", natural skin
  { KICKERS: [
    kick('BCM1', 'CTK1', 'Pillow', 86, 244, 'WEDGE', { W: 4, H: 0.5, lip: 10, skin: 'natural' }),
    kick('BCM5', 'CTK1', 'Pillow', 91, 253, 'WEDGE', { W: 4, H: 0.8, lip: 14, skin: 'natural' }),
    kick('BCM6', 'CTK1', 'Pillow', 96, 262, 'WEDGE', { L: 5, W: 6, H: 1.0, lip: 8, skin: 'natural' }),
  ] },
  // The Backcountry (right of the spur): rows beside the Wedge, the Shelf and the Cannon. Zone themes Z3b
  // (FABLE-ZONE-THEMES-PLAN 3.2): three routes of natural features. The Glade (left): the stump kicker and its
  // branch, the pillows, the fallen log or the pillow drop, into the left slab. The Rock Band (right): the cornice or
  // the wind-lip hip, the rock drop, the rock gap or the hip, both into the Couloir (mountain.js); its left wall BCQ1
  // (on the Couloir's rim, where the hip's landing carries) is the hip's next hit,
  // then the Couloir lip or the snow fence.
  { KICKERS: [
    kick('BCA1', 'CTK1', 'Stump kicker', 96, 204, 'M', { L: 9, W: 6, H: 2.6, lip: 24, skin: 'natural' }),
    kick('BCA2', 'CTK1', 'Cornice', 136, 206, 'WEDGE', { L: 10, W: 14, H: 2.6, lip: 6, skin: 'natural' }),
    kick('BCA3', 'CTK1', 'Wind-lip hip', 150, 202, 'S', { L: 5, W: 6, H: 0.7, lip: 12, rot: -15, skin: 'natural' }),
    kick('BCB1', 'CTK2', 'Rock gap', 134, 304, 'M', { L: 8, W: 8, H: 2.0, lip: 14, skin: 'natural' }), // over the rock band (ROCK_BANDS)
    kick('BCB2', 'CTK2', 'Pillow drop', 92, 334, 'WEDGE', { L: 5, W: 7, H: 1.4, lip: 4, skin: 'natural' }),
    kick('BCB3', 'CTK2', 'Wind-lip hip', 150, 298, 'M', { L: 9, W: 6, H: 2.6, lip: 24, rot: -20, skin: 'natural' }),
    kick('BCC2', 'CTK3', 'Couloir lip', 139, 396, 'M', { skin: 'natural' }),
  ] },
  { QUARTERS: [wall('BCQ1', 'CTK2', 'Couloir wall', 126, -1, 342, 364, { bank: true, run: 4, H: 1.6, contour: true })] },
  // BCH1 (FABLE-ZONE-THEMES-PLAN 3.2, catalogue B-018, B-029): the Trapper's cabin, snowed in to its uphill eave. A
  // 3 m snow ramp runs onto its level roof (0.6 m over the snow at the uphill wall), and the downhill eave stands about
  // 4 m over the 24 degree face: a roof drop, reached from the wind-lip hip's landing (BCA3, about px 145). 6 m wide (the
  // plan's 7) at px 145 so the approaches to the rock drop BCM2 (left) and the hip BCB3 (right) pass either side of it
  { BOXES: [{ id: 'BCH1', name: "Trapper's cabin", kind: 'cabin', c: [145, 252], sx: 6, sz: 8, H: 0.6, roofRide: true, alt: true, beat: 'CTK1' }] },
  { RAMPS: [{ id: 'BCH1r', name: 'Snow ramp', px: 145, pz0: 245, pz1: 248, W: 6, h0: 0, h1: 'box:BCH1', group: 'BCH1' }] },
  // The Spine (line spurRight, index.js): a ridge tree run on the spur between the Sisters and the Backcountry
  { KICKERS: [
    kick('SPG0', 'WRC', 'Spur knuckle', 50, 188, 'WEDGE', { L: 5, W: 8, H: 0.9, lip: 8, rot: 25, skin: 'natural' }),
    kick('SPG1', 'CTK1', 'Spur wind lip', 58, 250, 'WEDGE', { L: 6, W: 8, H: 1.2, lip: 8, skin: 'natural' }),
    kick('SPG3', 'CTK3', 'Spur cornice', 58, 430, 'WEDGE', { L: 6, W: 10, H: 1.6, lip: 4, skin: 'natural' }),
  ] },
  { RAILS: [
    // X6 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3, stage N3): the Spine's bench lip at pz 301 throws the rider onto it
    rail('SPG2', 'CTK2', 'Spur log', 'log', null, [[58, 322, 0.45], [58, 334, 0.45]], { transfer: { name: 'BENCH TO LOG' } }),
    rail('BCB4', 'CTK2', 'Fallen log', 'log', null, [[90, 284, 0.45], [86, 297, 0.45]]),
    rail('BCC3', 'CTK3', 'Snow fence', 'fence', null, [[150, 380, 0.8], [150, 394, 0.8]]),
  ] },
  // The Crossroads (pz 480 to 530): stage 3 (FABLE-REVIEW 3.3) makes it three benches, one for each lane, in two
  // staggered rows (pz about 494 and 514) within 26 m of the lane's line kicker (YDK4, CRK0, CTK0); the features
  // between the lanes (CRA5, CRA6) belonged to nobody and are gone
  { KICKERS: [
    kick('CRA1', 'CROSS', 'Crossroads kicker', -12, 514, 'S', { L: 5, W: 5, H: 1.4, lip: 22 }),
    kick('CRA4', 'CROSS', 'Crossroads kicker', 24, 516, 'M', { L: 9, W: 6, H: 2.6, lip: 24 }),
    kick('CRA7', 'CROSS', 'Crossroads kicker', -100, 494, 'S', { L: 5, W: 6, H: 0.7, lip: 12 }),
    kick('CRA8', 'CROSS', 'Crossroads kicker', 128, 516, 'M', { L: 6, W: 7, H: 1.2, lip: 16 }),
    kick('CRA10', 'CROSS', 'Crossroads kicker', 138, 496, 'S', { L: 6, W: 6, H: 1.4, lip: 16 }),
    kick('CRA11', 'CROSS', 'Crossroads kicker', -102, 516, 'M', { L: 6, W: 6, H: 1.8, lip: 28 }),
    kick('CRA13', 'CROSS', 'Crossroads table', -27, 524, 'TABLE'),
    kick('CRA15', 'CROSS', 'Crossroads table', -132, 514, 'TABLE', { L: 7, W: 8, H: 1.4, lip: 16, deck: 5 }), // C-031
  ] },
  { RAILS: [
    rail('CRA2', 'CROSS', 'Crossroads rail', 'round', 'pink', [[12, 496, 0.8], [12, 510, 0.8]]),
    rail('CRA12', 'CROSS', 'Crossroads kink', 'round', 'cyan', [[103, 498, 0.8], [103, 506, 0.8], [103, 513, 0.5]]),
    rail('CRA9', 'CROSS', 'Crossroads bar', 'flat', 'craneYellow', [[-128, 488, 0.7], [-128, 500, 0.7]]),
  ] },
  { BONKS: [bonk('CRA14', 'CROSS', 'hoop', 24.6, 517.5, 'CRA4')] },
  funbox('CRA3', 'CROSS', -24, 496, { colour: 'pink' }),
);
for (const k of Object.keys(FACE)) for (const f of FACE[k]) f.zone = 'bigface';
export const KICKERS = [...LINE_KICKERS, ...FACE.KICKERS];
export const { RAILS, BOXES, RAMPS, SPINES, BONKS, QUARTERS } = FACE;

// Zone themes Z3b (FABLE-ZONE-THEMES-PLAN 3.2): the rocks that make a feature read as what it is, added to the
// scatter's ROCKS and ROCK_BANDS in index.js (render/rocks.js draws them; colliders.js gives `solid` ones a box).
// The Shelf's horns: two rocks 2.2 m tall (rockTop = scale * (squash - 0.15)) at the foot of the cliff, either side of
// its flight, solid (colliders.js). At the lip (pz 299, just outside the 14 m width) they stood across the way riders
// from the Glade and the Rock Band merge onto the lip; ride-all's paths (3 speeds, +-1.5 m) leave a clear pocket here,
// below the merge and beside the riders who roll off the cliff's sides. The rock drop's rock is under its
// back face and the rock gap's band under BCB1's flight (render only: the flight clears it by 3 m or more).
export const FEATURE_ROCKS = [
  { id: 'BC-HORN-L', px: 106, pz: 307.5, scale: 1.2, squash: 1.98, rot: 0.4, solid: true, zone: 'BACKCOUNTRY' },
  { id: 'BC-HORN-R', px: 124, pz: 304, scale: 1.2, squash: 1.98, rot: 2.1, solid: true, zone: 'BACKCOUNTRY' },
  { id: 'BC-DROP', px: 136, pz: 247.5, scale: 2.2, squash: 0.55, rot: 1.0, stretch: 1.6, solid: false, zone: 'BACKCOUNTRY' },
];
export const FEATURE_BANDS = [
  { id: 'BC-ROCKGAP', px: 134, pz: 308, len: 10, w: 4, h: 1.6, zone: 'BACKCOUNTRY' },
];
