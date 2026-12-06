// Dense park: The Luge and its mouth (junkyard-proto/v2-dense/FABLE-REVIEW.md 3.2; catalogue D scenes K and L,
// D-078 to D-085). The banked gully below Fence Hopper (terrain, mountain.js LUGE) gets banks on the outside of its
// bends to carve or air, a kicker at its mouth and a rail, then a kicker, a bar and the Garden's margin rail where
// the yard lane meets the Funnel (the 13.6 s and 10.8 s the yard line measured with nothing to use).
import { kick, rail, wall, collect } from './field.js';

const LINE = collect(
  { QUARTERS: [
    // D-082, D-085: banks on the outside of the bends, 20 m long
    // low enough (1 m) that the rider's speed across the gully airs their lips today; with the contour walls of
    // FABLE-REVIEW 2a they are carved or aired by choice
    { id: 'LUB1', name: 'Luge berm', c: [-97, 1330], rot: 14, lipPx: -104, side: -1, pz0: 1312, pz1: 1346, H: 3.0, R: 3.4, bank: true, berm: true, run: 7, endFall: 8, contour: true },
    { id: 'LUB2', name: 'Luge berm', c: [-76, 1364], rot: -14, lipPx: -69, side: 1, pz0: 1346, pz1: 1382, H: 3.0, R: 3.4, bank: true, berm: true, run: 7, endFall: 8, contour: true },
    { id: 'LUB3', name: 'Luge berm', c: [-96, 1399], rot: 14, lipPx: -103, side: -1, pz0: 1382, pz1: 1416, H: 3.0, R: 3.4, bank: true, berm: true, run: 7, endFall: 8, contour: true },
    { id: 'LUB4', name: 'Luge berm', c: [-80, 1430], rot: -8, lipPx: -73, side: 1, pz0: 1414, pz1: 1442, H: 2.4, R: 3.4, bank: true, berm: true, run: 7, endFall: 8, contour: true },
  ] },
  { KICKERS: [
    // D-084: the kicker at the gully's mouth
    // FABLE-FEATURE-PLAN 5: wider and taller than the park's M it was
    { id: 'LUK1', name: 'Luge kicker', c: [-82, 1470], L: 8, W: 8, H: 2.2, lip: 20, v: 14, land: [1476, 1492] },
    // the yard lane's last kicker before the Funnel
    { id: 'LUT1', name: 'Funnel kicker', c: [-50, 1562], L: 7, W: 6, H: 1.8, lip: 22, v: 13, land: [1568, 1580] },
  ] },
  { RAILS: [
    { id: 'LUR1', name: 'Mouth rail', shape: 'round', d: 0.06, colour: 'chrome', ref: 'ground', street: true, pts: [[-70, 1496, 0.8], [-64, 1511, 0.6]] },
    { id: 'LUR2', name: 'Funnel bar', shape: 'flat', colour: 'craneYellow', ref: 'ground', street: true, pts: [[-42, 1582, 0.7], [-38, 1596, 0.7]] },
  ] },
);
for (const k of Object.keys(LINE)) for (const f of LINE[k]) f.zone = 'luge';
export const { QUARTERS, KICKERS, RAILS } = LINE;
