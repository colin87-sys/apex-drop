// The Sidings (yard gaps): a left-hand strip of the Crane Yard, px -162 to -128, pz 536 to 716, that leaves the yard
// line after the Site tower and rejoins it at pz 763.5. Five kickers, seven boxes, three rails, one landing mound and
// six named gaps: a jump over a rail line another line grinds (the Siding), a roofless frame entered and left over
// sills (the Frame), a kick-up onto a long low roof (the Canteen) and a flat rail run-out (the Spoil rail).
// Original layout, sized from this game's own physics; positions and numbers were measured in the sim
// (see the yard gaps plan). Terrain pads for it are in mountain.js (YG-LEVEL-*); its lines are in junkyard.js.
const Z = (l) => l.map((f) => ({ ...f, zone: 'craneyard' }));
export const KICKERS = Z([
  { id: 'YGK1', name: 'Signal kicker', c: [-147, 552], L: 6, W: 6, H: 1.25, lip: 20, v: 14, land: [560, 574], group: 'YGS' },
  { id: 'YGK2', name: 'Sill hop', c: [-155.5, 587.5], L: 5, W: 5, H: 1.0, lip: 18, v: 12.5, land: [591, 604], group: 'YGF' },
  { id: 'YGK3', name: 'Way out', c: [-155.5, 608.5], L: 4.5, W: 5, H: 1.0, lip: 18, land: [611, 625], group: 'YGF' },
  { id: 'YGK4', name: 'Frame gap', c: [-145.5, 587.5], L: 9, W: 5, H: 2.6, lip: 26, v: 14, land: [598, 614], group: 'YGF' },
  { id: 'YGK5', name: 'Canteen kicker', c: [-150, 648], L: 8, W: 5, H: 2.6, lip: 24, v: 13, land: [652, 676], group: 'YGB1' },
]);
export const BOXES = Z([
  { id: 'YGF1', name: 'Frame sill, uphill', kind: 'slab', c: [-150.5, 589], sx: 18, sz: 0.6, H: 0.9 },
  { id: 'YGF2', name: 'Frame sill, long bay', kind: 'slab', c: [-155.25, 610.3], sx: 8.5, sz: 0.6, H: 0.8 },
  { id: 'YGF3', name: 'Frame sill, short bay', kind: 'slab', c: [-146, 596.3], sx: 9, sz: 0.6, H: 0.9 },
  { id: 'YGF4', name: 'Frame wall, left', kind: 'slab', c: [-160, 599.5], sx: 1, sz: 23, H: 5 },
  { id: 'YGF5', name: 'Frame wall, right', kind: 'slab', c: [-141, 594], sx: 1, sz: 6, H: 5 },
  { id: 'YGF6', name: 'Frame wall, middle', kind: 'slab', c: [-150.5, 603.8], sx: 1, sz: 14.4, H: 5 },
  { id: 'YGB1', name: 'The Canteen', kind: 'building', c: [-150, 664], sx: 9, sz: 26, H: 2.4, roofRide: true },
].map((b) => ({ group: b.id === 'YGB1' ? 'YGB1' : 'YGF', ...b })));
// YGR1 `keep: false`: the clean-leave speed give-back (GRIND.KEEP) would carry an unpopped roll-off past YGR2's start;
// the chain is sized for the rail's own exit speed, so the idle rider still drops onto YGR2
export const RAILS = Z([
  { id: 'YGR1', name: 'Siding rail, upper', shape: 'round', d: 0.06, colour: 'craneYellow', ref: 'ground', friction: 0.5, keep: false, pts: [[-128.5, 543.15, 0.5], [-137.5, 549.45, 0.5]], gapTo: 'YGR2', group: 'YGS' },
  { id: 'YGR2', name: 'Siding rail, lower', shape: 'round', d: 0.06, colour: 'craneYellow', ref: 'ground', friction: 0.5, pts: [[-142.2, 552.75, 0.5], [-150.5, 558.55, 0.5], [-154.8, 564, 0.5], [-155.5, 570, 0.5]], group: 'YGS' },
  { id: 'YGR4', name: 'Spoil rail', shape: 'flat', colour: 'orange', ref: 'ground', street: true, pts: [[-148, 700, 0.7], [-144, 716, 0.7]] },
]);
export const MOUNDS = Z([{ id: 'YGM1', name: 'Frame gap landing', px: -145.5, pz0: 596.7, pz1: 612, W: 8, peak: 1.6, peakPz: 597.6, group: 'YGF' }]);
export const RAMPS = [];
export const GAPS = Z([
  { id: 'SIDING_GAP', label: 'OVER THE SIDING', from: 'YGK1', past: 558.5, points: 600 },
  { id: 'FRAME_IN', label: 'IN THE WINDOW', from: 'YGK2', past: 589.4, points: 400 },
  { id: 'FRAME_OUT', label: 'OUT THE WINDOW', from: 'YGK3', past: 610.7, points: 400 },
  { id: 'FRAME_GAP', label: 'END TO END', from: 'YGK4', past: 596.7, points: 1200 },
  { id: 'SIDING_TRANSFER', label: 'SIDING TO SIDING', from: 'YGR1', to: 'YGR2', points: 400 },
  { id: 'CANTEEN_ROOF', label: 'CANTEEN ROOF', from: 'YGK5', onto: 'YGB1', points: 800 },
]);
export const SCENERY_BOXES = [];
