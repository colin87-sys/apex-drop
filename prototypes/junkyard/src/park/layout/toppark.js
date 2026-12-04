// Dense park: the Top Park on the yard lane, pz 790 to 960 (junkyard-proto/v2-dense/FABLE-REVIEW.md 3.3; the video's
// top park, catalogue D scenes G and H, D-050 to D-064). It fills the 207 m the yard line rode with nothing between
// the Sump and the half pipe's roll-in (measured 15.6 s). The line takes a platform rail, the big table, the hip, the
// kink rail and the ball; beside it a slab ledge, a jump line of two kickers on the left, three rollers and a bank on
// the right, two rollers into the roll-in (terrain, mountain.js).
import { kick, rail, wall, collect } from './field.js';

const LINE_KICKERS = [
  // D-054: the big table. Lands on its deck's far side or past it
  { id: 'TPK1', name: 'Top table', c: [-112, 836], L: 9, W: 8, H: 2.6, lip: 22, deck: 6, v: 15, land: [846, 872] },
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
  { RAILS: [rail('TPW1', 'TOPPARK', 'Slab ledge', 'ledge', null, [[-128, 794, 1.0], [-128, 808, 1.0]])] },
  // D-059: the left jump line, an L then an M (the yard's third big air)
  { KICKERS: [
    kick('TPK2', 'TOPPARK', 'Left line kicker', -128, 840, 'L', { v: 15 }),
    kick('TPK3', 'TOPPARK', 'Left line hip', -121, 884, 'M', { L: 6, W: 7, H: 1.2, lip: 16, rot: 40 }),
  ] },
  // D-062: the bank on the right of the ball, carved or aired back to the pipe's roll-in
  { QUARTERS: [wall('TPQ1', 'TOPPARK', 'Top bank', -74, 1, 922, 940, { H: 3.0, bank: true, run: 6, contour: true })] },
  // D-056: a wedge beside the hip
  { KICKERS: [kick('TPK4', 'TOPPARK', 'Top wedge', -84, 878, 'WEDGE', { L: 4, W: 8, H: 0.9, lip: 16 })] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'toppark';

export const KICKERS = [...LINE_KICKERS, ...FIELD.KICKERS];
export const RAILS = [...LINE_RAILS, ...FIELD.RAILS];
export const QUARTERS = FIELD.QUARTERS;
