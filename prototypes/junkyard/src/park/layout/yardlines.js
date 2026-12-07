// Feel pass Y (fun-research/FEEL_PASS_PLAN.md section 4): kicker lines of three or more in five Yard zones that had
// none: Blocktown, the Courts, the Fork, the Trough and the Luge. Original design: plain snow kickers in free corridors
// found by measuring our own park (feel-pass-tools corridor and probe scans), sized from our own physics. The only
// number taken from outside is a generic pacing band: 2.5 to 3 s (real) from a landing to the next lip.
//
// Sizes as flown on the integration build (tools in feel-pass-tools/packs.mjs; real seconds, after G1): every air 1.1 s
// real or more, every gap landing to next lip 2.55 to 2.85 s real, every landing CLEAN on snow (tools/yard-lines.mjs). An air of 1.2 s sim or more
// lands on 12 degrees or more (tests/conflict.test.mjs); in the three mellow zones the sizes stay small on purpose.
// Changed from the plan's table (4.2) on re-flying: the Trough's and the Luge's pitches (lips 972, 1020; 1436, 1484),
// and smaller last kickers there and on the Courts (YLC4, YLT3, YLL3, YLL4) so their airs land on a steep enough face;
// the Fork's three lips (see YLF3); the Courts' line 4 m west (see YLC); YLL1 2 m up the hill (plan 1330).
// `c` is the lip, as for every Yard kicker; `v` the design speed the approach governor holds.
// `sideLine`: the magnet pulls only a rider heading down the kicker (sim/rider.js MAGNET_ENTRIES), so a rider turning
// in a lane beside the line (the Luge's berms) is not pulled across to it.
// `land`: the landing zone the chain counts, from 4 m past the lip to before the next kicker's foot (30 m on the small
// ones, 40 m on the Trough's and the Luge's, which a PERFECT POP flies 33 m)
const k = (id, name, zone, x, z, L, H, lip, v) => ({ id, name, zone, c: [x, z], L, W: 6, H, lip, v, land: [z + 4, z + (L > 6 ? 40 : 30)], sideLine: true });

export const KICKERS = [
  // Blocktown, px -54: the seam between Blocktown and the Crane Yard (5 to 7 degrees)
  k('YLB1', 'Seam step one', 'blocktown', -54, 560, 6, 1.2, 20, 13),
  k('YLB2', 'Seam step two', 'blocktown', -54, 599, 6, 1.3, 21, 13),
  k('YLB3', 'Seam step three', 'blocktown', -54, 638, 6, 1.4, 22, 13),
  // the Courts, px 72: the seam between Blocktown and the courts lane (7 to 8 degrees; plan px 76, moved 4 m west so the
  // line's guide keeps the courts hoop CTK7a's way back clear of the chalet CT-CHALET1, and YLC1 2 m up the hill so its
  // foot covers the slope break at pz 560)
  k('YLC1', 'Sideline hop one', 'courts', 72, 564, 6, 1.2, 20, 13),
  k('YLC2', 'Sideline hop two', 'courts', 72, 606, 6, 1.3, 21, 13),
  k('YLC3', 'Sideline hop three', 'courts', 72, 644, 6, 1.4, 22, 13),
  k('YLC4', 'Sideline hop four', 'courts', 72, 682, 6, 1.2, 20, 13),
  // the Fork, px -67: between the yard lane's rails and the main lane (9 to 10 degrees); ends into rail FKR1
  k('YLF1', 'Tine one', 'fork', -67, 800, 6, 1.2, 20, 13),
  k('YLF2', 'Tine two', 'fork', -67, 843, 6, 1.2, 20, 13),
  k('YLF3', 'Tine three', 'fork', -67, 882, 6, 1.2, 20, 13), // (plan 812, 852, 890: all moved up the hill, YLF3 8 m so its landing is
  // 1 s real before rail FKR1's hop-on, YLF1 and YLF2 12 and 9 m so both gaps stay in 2.5 to 3 s)
  // the Trough, px -125: left of the pipe walls (13 to 14 degrees), onto the left deck line (TRK5, TRR3, TRK6)
  k('YLT1', 'Deckside one', 'trough', -125, 920, 8, 1.8, 22, 15),
  k('YLT2', 'Deckside two', 'trough', -125, 972, 8, 2.0, 23, 15),
  k('YLT3', 'Deckside three', 'trough', -125, 1020, 8, 1.4, 19, 14),
  // the Luge, px -43: the seam between the Luge and the Proving Line (13 to 14 degrees); ends before TRK3
  k('YLL1', 'Gully rim one', 'luge', -43, 1328, 8, 1.8, 22, 15),
  k('YLL2', 'Gully rim two', 'luge', -43, 1384, 8, 2.0, 23, 15),
  k('YLL3', 'Gully rim three', 'luge', -43, 1436, 8, 1.4, 19, 14),
  k('YLL4', 'Gully rim four', 'luge', -43, 1484, 8, 1.4, 19, 14),
];

// one named chain per line (the `chain` rule, as TRIPLE CROWN): every kicker of the line landed, one after the other
export const GAPS = [
  { id: 'SEAM_STEPS', label: 'SEAM STEPS', chain: ['YLB1', 'YLB2', 'YLB3'], points: 1200, zone: 'blocktown' },
  { id: 'SIDELINE', label: 'SIDELINE', chain: ['YLC1', 'YLC2', 'YLC3', 'YLC4'], points: 1500, zone: 'courts' },
  { id: 'TINES', label: 'TINES', chain: ['YLF1', 'YLF2', 'YLF3'], points: 1200, zone: 'fork' },
  { id: 'DECKSIDE', label: 'DECKSIDE', chain: ['YLT1', 'YLT2', 'YLT3'], points: 1600, zone: 'trough' },
  { id: 'GULLY_RIM', label: 'GULLY RIM', chain: ['YLL1', 'YLL2', 'YLL3', 'YLL4'], points: 1600, zone: 'luge' },
];
