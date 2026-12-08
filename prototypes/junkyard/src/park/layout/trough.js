// Park v2, step 6, zone 5a: The Trough and The Luge (docs-plan/PLAN-v2.md section 3, px -140 to -35, pz 900 to
// 1620). The half pipe on the trough lane, an exit with rollers and a rail field, Fence Hopper into the banked
// gully (terrain, mountain.js) and the billboard roller. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C13 and
// C33 the lane and roll-in, C30 to C32 the pipe (190 m, H 6, radius 6.5, lips 21 m apart, a higher launch), C34
// the exit and rail field, C35 Fence Hopper.

export const QUARTERS = [
  // FABLE-REVIEW 2a: contour walls (rider.js stepWall): ridden up to the lip with the rider's own energy, lips 24 m
  // apart (an 11 m floor), a 4 m deck outside each lip, `endFall` the walls' taper at each end (m)
  { id: 'TRQL', name: 'The Trough, left wall', lipPx: -97, side: -1, pz0: 962, pz1: 1152, H: 6.0, R: 6.5, endFall: 8, deck: 4, pipe: true, contour: true },
  { id: 'TRQR', name: 'The Trough, right wall', lipPx: -73, side: 1, pz0: 962, pz1: 1152, H: 6.0, R: 6.5, endFall: 8, deck: 4, pipe: true, contour: true },
  // dense park (FABLE-REVIEW 2a, catalogue D-065): the roll-in's left wall, so the first hit into the pipe is a wall
  { id: 'TRB0', name: 'Roll-in wall', lipPx: -97, side: -1, pz0: 944, pz1: 962, H: 3.0, R: 3.4, bank: true, run: 6, contour: true },
].map((q) => ({ ...q, zone: 'trough' }));

/** The pipe between its lips, pz 962 to 1152 (the rider's floor assist runs between the walls' feet). */
export const PIPE = { id: 'TRQ', px0: -97, px1: -73, pz0: 962, pz1: 1152 };

export const KICKERS = [
  // C35: v 20, lip 24: air 2.6 s, 47 m, over a net fence and a floodlight tower into the gully. FENCE HOPPER
  // FABLE-REVIEW 2a, D-068: the pipe-exit kicker off the left wall's end (review: lip at 1158; the wall's taper runs to 1160)
  { id: 'TRK4', name: 'Pipe exit kicker', c: [-97, 1169], L: 7, W: 6, H: 1.8, lip: 22, rot: -10 },
  // pipe plan P5 (2.5): the left deck line, for a rider who exits over the left wall (catalogue A-045 to A-047,
  // "tables beside the pipe"): a table, then a flat rail, then a hip turned back toward the pipe-exit kicker TRK4
  { id: 'TRK5', name: 'Deck-side table', c: [-120, 1042], L: 7, W: 10, H: 1.2, lip: 16 },
  { id: 'TRK6', name: 'Deck-side hip', c: [-121, 1140], L: 6, W: 8, H: 1.4, lip: 18, rot: 20 },
  // C57: the counter-slope crest under a tagged billboard
  { id: 'TRK3', name: 'Billboard roller', c: [-58, 1530], L: 6, W: 12, H: 0.6, lip: 6 },
].map((k) => ({ ...k, zone: 'trough' }));

export const RAILS = [
  // C34: the rail field after the exit rollers
  { id: 'TRR1', name: 'The S-Bend', shape: 'round', d: 0.06, colour: 'chrome', street: true, pts: [[-86, 1188, 0.6], [-84, 1194, 0.6], [-86.5, 1199, 0.55], [-85, 1205, 0.5]] },
  { id: 'TRP1', name: 'The Tanker', shape: 'pipe', d: 1.0, material: 'teal', street: true, pts: [[-98, 1188, 1.0], [-98, 1200, 1.0]] },
  // pipe plan P5: the left deck line's flat rail
  { id: 'TRR3', name: 'Deck-side rail', shape: 'round', d: 0.06, colour: 'chrome', street: true, pts: [[-121, 1090, 0.5], [-121, 1104, 0.5]] },
  { id: 'TRR2', name: 'Thin bar', shape: 'round', d: 0.04, colour: 'pink', street: true, pts: [[-72, 1190, 0.5], [-72, 1202, 0.4]] },
].map((r) => ({ ...r, zone: 'trough' }));

export const GAPS = [
  { id: 'FENCE_HOPPER', label: 'FENCE HOPPER', from: 'TRK1', past: 1290, points: 1200 },
].map((g) => ({ ...g, zone: 'trough' }));

// Scenery: flags every 24 m on the pipe's decks, the net fence and floodlight tower under Fence Hopper, the
// billboard over the roller.
export const SCENERY_BOXES = [
  { id: 'TR-FENCE', name: 'Net fence', kind: 'fence', c: [-83, 1268], sx: 22, sz: 0.2, H: 2.4, colour: '#E8742A' },
  { id: 'TR-TOWER', name: 'Floodlight tower', kind: 'tower', c: [-97, 1272], sx: 1.2, sz: 1.2, H: 14, colour: '#9aa0a8' },
  // (physics audit C3: H 7 to 9, the panel 5 to 9 m up: a PERFECT POP off TRK3 below it flew into a 3 m panel)
  { id: 'TR-BILLBOARD', name: 'Billboard', kind: 'billboard', c: [-58, 1540], sx: 14, sz: 0.4, H: 9.6, colour: '#2b2f38' }, // (phone test 2: 9.6, an upright air off TRK3 clears it by 0.6 m or more)
];
