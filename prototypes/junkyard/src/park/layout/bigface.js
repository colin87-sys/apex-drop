// Park v2, zone 2: The Big Face (docs-plan/PLAN-v2.md section 3, pz 156 to 480), centre corridor only in step 4:
// The Three Sisters, the main line's chain of big snow kickers. The Flume and the Backcountry corridors are step 6.
// Sizes are the corrected ones (docs-plan/V2-CORRECTIONS.md C16 to C18): taller, steeper ramps and shorter gaps.
//
// `land` is the landing zone [pz from, pz to] the main-line test checks; `v` is the run-in governor's design speed.

export const KICKERS = [
  // C16: L20 W7 H4.0 lip 24, v 19.5 (lip about 70 km/h). Air 2.3 s, 42 m over the excavator; lands near 254 on 24 degrees
  { id: 'BFS1', name: 'Sister One', c: [0, 212], L: 20, W: 7, H: 4.0, lip: 24, v: 19.5, land: [222, 290] },
  // C17: L13 W10 H3.8 lip 30 with a 10 m deck, v 20.5 (lip about 74 km/h). Air 2.8 s, 48 m over the cabins and the
  // cable; lands near 346 on 29 degrees. Named gap CABIN FEVER
  { id: 'BFS2', name: 'Sister Two', c: [0, 298], L: 13, W: 10, H: 3.8, lip: 30, deck: 10, v: 20.5, land: [314, 378] },
  // C18: L24 W8 H5.5 lip 22, v 23.5 (lip about 85 km/h). Air 2.6 s, 57 m over the haul road and the dump trucks;
  // lands near 453 on 22 degrees, in the Crossroads powder. Named gap HAUL ROAD
  { id: 'BFS3', name: 'Sister Three', c: [0, 396], L: 24, W: 8, H: 5.5, lip: 22, v: 25, land: [416, 480] },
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
  { id: 'BF-POLE-L', name: 'Power pole', c: [-9, 336], sx: 0.4, sz: 0.4, H: 8, colour: '#6b5a48' },
  { id: 'BF-POLE-R', name: 'Power pole', c: [9, 336], sx: 0.4, sz: 0.4, H: 8, colour: '#6b5a48' },
  { id: 'BF-TRUCK1', name: 'Dump truck', c: [-11, 409], sx: 3.4, sz: 8, H: 3.6, colour: '#D9A22B' },
  { id: 'BF-TRUCK2', name: 'Dump truck', c: [0, 409], sx: 3.4, sz: 8, H: 3.6, colour: '#B5432F' },
  { id: 'BF-TRUCK3', name: 'Dump truck', c: [11, 409], sx: 3.4, sz: 8, H: 3.6, colour: '#D9A22B' },
  // the village beside the Sisters (the video's chalets below the kickers), off the lane
  ...[[-34, 248, 7, 9], [36, 236, 7, 9], [-38, 352, 8, 10], [40, 368, 7, 9], [-36, 440, 6, 8]]
    .map(([x, z, sx, sz], i) => ({ id: `BF-CHALET${i + 1}`, name: 'Chalet', kind: 'chalet', c: [x, z], sx, sz, H: i % 3 ? 4 : 5.4, colour: ['#5a3b26', '#6b4a32', '#4a3222'][i % 3] })),
];
// the cable between the poles at pz 336 (scenery)
export const SCENERY_CABLES = [{ id: 'BF-CABLE', from: [-9, 336, 7.6], to: [9, 336, 7.6] }];
