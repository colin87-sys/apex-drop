// Park v2, step 6, zone 5a: The Trough and The Luge (docs-plan/PLAN-v2.md section 3, px -140 to -35, pz 900 to
// 1620). The half pipe on the trough lane, an exit with rollers and a rail field, Fence Hopper into the banked
// gully (terrain, mountain.js) and the billboard roller. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C13 and
// C33 the lane and roll-in, C30 to C32 the pipe (190 m, H 6, radius 6.5, lips 21 m apart, a higher launch), C34
// the exit and rail field, C35 Fence Hopper.

export const QUARTERS = [
  // C31, C32: `minUp` is this pipe's minimum upward speed off a wall (the Garden's quarters keep AIR.QP_MIN_UP),
  // `landTurn` how far a landing back on a wall turns the rider (degrees), `endFall` the walls' taper at each end (m)
  { id: 'TRQL', name: 'The Trough, left wall', lipPx: -95.5, side: -1, pz0: 962, pz1: 1152, H: 6.0, R: 6.5, minUp: 11, landTurn: 55, endFall: 8, pipe: true },
  { id: 'TRQR', name: 'The Trough, right wall', lipPx: -74.5, side: 1, pz0: 962, pz1: 1152, H: 6.0, R: 6.5, minUp: 11, landTurn: 55, endFall: 8, pipe: true },
  // dense park (FABLE-REVIEW 2a, catalogue D-065): the roll-in's left wall, so the first hit into the pipe is a wall
  { id: 'TRB0', name: 'Roll-in wall', lipPx: -99, side: -1, pz0: 944, pz1: 962, H: 3.0, R: 3.4, bank: true, run: 6, contour: true },
].map((q) => ({ ...q, zone: 'trough' }));

/** The pipe's floor, for the autopilot's idle weave: between the walls' feet, pz 962 to 1152. */
export const PIPE = { id: 'TRQ', px0: -95.5, px1: -74.5, pz0: 962, pz1: 1152 };

export const KICKERS = [
  // C35: v 20, lip 24: air 2.6 s, 47 m, over a net fence and a floodlight tower into the gully. FENCE HOPPER
  { id: 'TRK1', name: 'Fence Hopper', c: [-85, 1250], L: 14, W: 10, H: 3.4, lip: 24, v: 21.7, land: [1270, 1330] },
  { id: 'TRK2', name: 'Side kicker', c: [-66, 1250], L: 8, W: 6, H: 2.0, lip: 18 },
  // FABLE-FEATURE-PLAN 4.1 M1 (catalogue D-068): the pipe's exit points at a small kicker between the exit rollers
  // RO12 and RO13 (D-069), so the rider out of the pipe meets a take-off before the rail field
  { id: 'TRK4', name: 'Pipe-exit kicker', c: [-90, 1168], L: 5, W: 6, H: 1.0, lip: 10 }, // lower than the plan's H 1.2 lip 14: the ball TPB1 before it is H 1.6 lip 18
  // C57: the counter-slope crest under a tagged billboard
  { id: 'TRK3', name: 'Billboard roller', c: [-58, 1530], L: 6, W: 12, H: 0.6, lip: 6 },
].map((k) => ({ ...k, zone: 'trough' }));

export const RAILS = [
  // C34: the rail field after the exit rollers
  { id: 'TRR1', name: 'The S-Bend', shape: 'round', d: 0.06, colour: 'chrome', street: true, pts: [[-86, 1188, 0.6], [-84, 1194, 0.6], [-86.5, 1199, 0.55], [-85, 1205, 0.5]] },
  { id: 'TRP1', name: 'The Tanker', shape: 'pipe', d: 1.0, material: 'teal', street: true, pts: [[-98, 1188, 1.0], [-98, 1200, 1.0]] },
  { id: 'TRR2', name: 'Thin bar', shape: 'round', d: 0.04, colour: 'pink', street: true, pts: [[-72, 1190, 0.5], [-72, 1202, 0.4]] },
].map((r) => ({ ...r, zone: 'trough' }));

export const GAPS = [
  { id: 'FENCE_HOPPER', label: 'FENCE HOPPER', from: 'TRK1', past: 1290, points: 1200 },
].map((g) => ({ ...g, zone: 'trough' }));

// Scenery: flags every 24 m on the pipe's decks, the net fence and floodlight tower under Fence Hopper, the
// billboard over the roller.
export const SCENERY_BOXES = [
  { id: 'TR-FENCE', name: 'Net fence', kind: 'fence', c: [-85, 1268], sx: 16, sz: 0.2, H: 2.4, colour: '#E8742A' },
  { id: 'TR-TOWER', name: 'Floodlight tower', kind: 'tower', c: [-97, 1272], sx: 1.2, sz: 1.2, H: 14, colour: '#9aa0a8' },
  { id: 'TR-BILLBOARD', name: 'Billboard', kind: 'billboard', c: [-58, 1540], sx: 14, sz: 0.4, H: 7, colour: '#2b2f38' },
];
