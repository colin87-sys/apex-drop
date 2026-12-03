// Park v2, zone 4: The Fork (docs-plan/PLAN-v2.md section 3, pz 790 to 900). The hip transfer and the main
// branch: a 14 degree pitch into a table that throws the rider onto the whale-back hip RO10 (a terraform roller in
// mountain.js). Step 4 built the table the main line takes; step 6 adds the exits: WAR1 on the right-hand exit,
// WAR2 and WAK2 for riders arriving from The Backstop (the dome field RO8 and RO9 is terrain).

import { kick, rail, funbox, spine, bonk, wall, mound, collect } from './field.js';

const LINE_KICKERS = [
  // Air 1.4 s, 24 m, onto the hip; with no input the rider lands on its crest and takes the Proving Line
  { id: 'WAK1', name: 'Fork Table', c: [-30, 836], L: 10, W: 9, H: 2.6, lip: 22, v: 18, land: [846, 890] },
  { id: 'WAK2', name: 'Scrap hip', c: [45, 905], L: 6, W: 6, H: 1.4, lip: 20 },
].map((k) => ({ ...k, zone: 'fork' }));

const LINE_RAILS = [
  { id: 'WAR1', name: 'Kink rail', shape: 'round', d: 0.06, colour: 'cyan', street: true, pts: [[-8, 872, 0.7], [-6, 886, 0.5]] },
  { id: 'WAR2', name: 'Flat rail', shape: 'flat', colour: 'pink', street: true, pts: [[55, 858, 0.7], [57, 872, 0.5]] },
].map((r) => ({ ...r, zone: 'fork' }));

// The split sign at the hip: which flank goes where
export const SCENERY_BOXES = [
  { id: 'WA-SIGN', name: 'Fork sign', kind: 'sign', c: [-30, 896], sx: 6, sz: 0.3, H: 3.2, colour: '#F5C518', arrows: ['TROUGH', 'PROVING'] },
];

// ---- Dense park: the fields (layout/field.js) ----
// The video's lower park A and its box, kicker and table lanes (catalogue B, zones Z8 and Z9: B-063 to B-076):
// the bowl's rim wedges, a tube, a ball, a pink table, platforms, a long chrome rail, a curved ledge, white boxes,
// three lanes side by side (a tiered box, a kicker, a table).
const FIELD = collect(
  // the Fork Table (lip 836): three lanes beside it, a tiered box on the left, kickers and a long rail on the right
  { KICKERS: [
    kick('FKA1', 'WAK1', 'Lane kicker', -17, 834, 'S'),
    kick('FKA2', 'WAK1', 'Lane table', -4, 838, 'TABLE'),
    kick('FKA4', 'WAK1', 'Lane kicker', 12, 836, 'M'),
    kick('FKA5', 'WAK1', 'Lane kicker', 26, 840, 'L'),
  ] },
  funbox('FKA3', 'WAK1', -48, 828, { len: 8, W: 5, H: 1.2, colour: 'pink' }),
  { RAILS: [rail('FKA6', 'WAK1', 'Long chrome rail', 'round', 'chrome', [[40, 820, 0.8], [40, 838, 0.8]])] },
  { BONKS: [bonk('FKA7', 'WAK1', 'hoop', 12.7, 837.5, 'FKA4')] },
  // the hip (RO10) and the kink rail WAR1: a curved ledge, the tube, a hip back toward the middle, a rail and a
  // spine on the left toward the Trough
  { RAILS: [
    rail('FKB2', 'RO10', 'Curved ledge', 'ledge', null, [[12, 862, 0.5], [13.5, 869, 0.5], [12.5, 876, 0.5]]),
    rail('FKB3', 'RO10', 'The tube', 'tank', null, [[24, 866, 0.9], [24, 878, 0.9]]),
    rail('FKB5', 'RO10', 'Hip rail', 'flat', 'craneYellow', [[-54, 846, 0.7], [-54, 858, 0.7]]),
  ] },
  { KICKERS: [kick('FKB4', 'RO10', 'Rim hip', 36, 872, 'M', { rot: -20 })] },
  { SPINES: [spine('FKB6', 'RO10', -75, 845)] },
  // the Courts' way in (WAR2, WAK2): a big kicker, a bar, a small kicker, a quarter on the right
  { KICKERS: [kick('FKC1', 'WAR2', 'Rim kicker', 80, 850, 'L'), kick('FKC3', 'WAR2', 'Rim kicker', 68, 838, 'S')] },
  { RAILS: [rail('FKC2', 'WAR2', 'Rim bar', 'flat', 'cyan', [[70, 882, 0.7], [70, 893, 0.7]])] },
  { QUARTERS: [wall('FKC4', 'WAR2', 'Rim quarter', 92, 1, 818, 838, { H: 3.2, R: 3.6 })] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'fork';
export const KICKERS = [...LINE_KICKERS, ...(FIELD.KICKERS || [])];
export const RAILS = [...LINE_RAILS, ...(FIELD.RAILS || [])];
export const BOXES = FIELD.BOXES || [];
export const RAMPS = FIELD.RAMPS || [];
export const SPINES = FIELD.SPINES || [];
export const BONKS = FIELD.BONKS || [];
export const QUARTERS = FIELD.QUARTERS || [];
