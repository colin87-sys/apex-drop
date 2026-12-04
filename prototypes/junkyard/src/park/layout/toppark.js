// Dense park: the Top Park on the yard lane, pz 790 to 960 (junkyard-proto/v2-dense/FABLE-REVIEW.md 3.3; the video's
// top park, catalogue D scenes G and H, D-050 to D-064). It fills the 207 m the yard line rode with nothing between
// the Sump and the half pipe's roll-in (measured 15.6 s). The line takes a platform rail, the big table, the hip, the
// kink rail and the ball; beside it a slab ledge, a jump line of two kickers on the left, three rollers and a bank on
// the right, two rollers into the roll-in (terrain, mountain.js).
import { kick, rail, wall, collect } from './field.js';

// the big table TPK1 and the left line's first kicker TPK2 are the Top Park triple now (layout/clusters.js CL5)
const LINE_KICKERS = [
  // D-054: the big table. Lands on its deck's far side or past it
  // D-058: the hip, turned toward the right (the kink rail and the pipe)
  // FABLE-FEATURE-PLAN 5: a true hip, taller than the M it was
  { id: 'TPH1', name: 'Top hip', c: [-106, 874], L: 8, W: 6, H: 2.2, lip: 22, rot: 15, land: [880, 900] },
  // D-061: the ball, a round hump ridden as a kicker (an id, so its air scores)
  { id: 'TPB1', name: 'The ball', c: [-92, 922], L: 7, W: 9, H: 1.6, lip: 18, land: [926, 945] },
].map((k) => ({ ...k, zone: 'toppark' }));

const LINE_RAILS = [
  // D-051: the pink flat rail on its platform
  { id: 'TPR1', name: 'Platform rail', shape: 'flat', colour: 'pink', ref: 'ground', street: true, pts: [[-118, 796, 0.5], [-118, 810, 0.5]] },
  // D-060: the yellow kink rail
  { id: 'TPR2', name: 'Yellow kink', shape: 'round', d: 0.06, colour: 'craneYellow', ref: 'ground', street: true, pts: [[-97, 893, 0.8], [-96, 901, 0.8], [-94.5, 909, 0.4]] },
].map((r) => ({ ...r, zone: 'toppark' }));

const FIELD = collect(
  // D-050: the slab wall ledge beside the platform rail
  { RAILS: [rail('TPW1', 'TOPPARK', 'Slab ledge', 'ledge', null, [[-125, 794, 1.0], [-125, 808, 1.0]])] },
  // D-059: the left jump line, an L then an M (the yard's third big air)
  { KICKERS: [
    kick('TPK3', 'TOPPARK', 'Left line hip', -121, 884, 'M', { L: 6, W: 7, H: 1.2, lip: 16, rot: 40 }),
  ] },
  // D-062: the bank on the right of the ball, carved or aired back to the pipe's roll-in
  { QUARTERS: [wall('TPQ1', 'TOPPARK', 'Top bank', -74, 1, 922, 940, { H: 3.0, bank: true, run: 6, contour: true })] },
  // D-055: the wall-ride slab, 12 m long and 3.3 m high (PR 59 took it out at (-78.5, 889): TPK3's ride-away ran into
  // it). Courts street lane thread: on the bench below the wedge TPK4, its wall on the right face, into the Top bank TPQ1
  // (6 m right of the yard line, 15 m left of forkLeft's Trough rail FKR1)
  { BOXES: [{ id: 'TPD1', name: 'Wall-ride slab', kind: 'slab', c: [-110, 906], sx: 1, sz: 12, H: 3.3 }] },
  { RAILS: [rail('TPWR1', 'TOPPARK', 'Slab wall ride', 'flat', null, [[-108, 901, 1.0], [-108.9, 906, 3.0], [-108, 911, 1.0]], { shape: 'wall', d: 0.3, ref: undefined, group: 'TPD1', len: 11, friction: 0.6 })] },
  // D-056: a wedge beside the hip
  { KICKERS: [kick('TPK4', 'TOPPARK', 'Top wedge', -84, 878, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16 })] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'toppark';

export const KICKERS = [...LINE_KICKERS, ...FIELD.KICKERS];
export const RAILS = [...LINE_RAILS, ...FIELD.RAILS];
export const QUARTERS = FIELD.QUARTERS;
export const BOXES = FIELD.BOXES || [];
