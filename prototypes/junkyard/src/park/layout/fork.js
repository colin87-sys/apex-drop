// Park v2, zone 4: The Fork (docs-plan/PLAN-v2.md section 3, pz 790 to 900). The hip transfer and the main
// branch: a 14 degree pitch into a table that throws the rider onto the whale-back hip RO10 (a terraform roller in
// mountain.js). Step 4 built the table the main line takes; step 6 adds the exits: WAR1 on the right-hand exit,
// WAR2 and WAK2 for riders arriving from The Backstop (the dome field RO8 and RO9 is terrain).

import { kick, rail, funbox, spine, bonk, wall, mound, collect } from './field.js';

const LINE_KICKERS = [
  // Air 1.4 s, 24 m, onto the hip; with no input the rider lands on its crest and takes the Proving Line
  // FABLE-FEATURE-PLAN 5, 3.3 (CL13): a real table with a 6 m deck, so the roof kicker before it and the Fin and Fence
  // Hopper after it are a different verb
  { id: 'WAK1', name: 'Fork Table', c: [-30, 836], L: 10, W: 9, H: 2.6, lip: 22, deck: 6, v: 18, land: [846, 890] },
  { id: 'WAK2', name: 'Scrap hip', c: [45, 905], L: 6, W: 6, H: 1.4, lip: 20 },
].map((k) => ({ ...k, zone: 'fork' }));

const LINE_RAILS = [
  // dense park (FABLE-REVIEW 3.2): a down rail after the Big Lean wall ride, and WAR1 moved onto the main line after
  // the table (it stood 10 m beside it, never taken)
  { id: 'FKR0', name: 'Fork down rail', shape: 'round', d: 0.06, colour: 'white', ref: 'ground', street: true, pts: [[-35, 797, 0.8], [-33, 811, 0.5]] },
  { id: 'WAR1', name: 'Kink rail', shape: 'round', d: 0.06, colour: 'cyan', street: true, pts: [[-20, 880, 0.7], [-12, 896, 0.5]] },
  { id: 'WAR2', name: 'Flat rail', shape: 'flat', colour: 'pink', street: true, pts: [[55, 858, 0.7], [57, 872, 0.5]] },
].map((r) => ({ ...r, zone: 'fork' }));

// The split sign at the hip: which flank goes where
export const SCENERY_BOXES = [
  // lane themes L4 (F1): moved from (-30, 896), 70 m after the fork, to 3 s before it: FLOW to the pipe, AIR to the Kings
  { id: 'WA-SIGN', name: 'Fork sign', kind: 'lanesign', c: [-24, 786], sx: 5.2, sz: 0.3, H: 3.2, colour: '#F5C518', panels: [['FLOW', -1], ['AIR', 0]] },
];

// ---- Dense park: the fields (layout/field.js) ----
// The video's lower park A and its box, kicker and table lanes (catalogue B, zones Z8 and Z9: B-063 to B-076):
// the bowl's rim wedges, a tube, a ball, a pink table, platforms, a long chrome rail, a curved ledge, white boxes,
// three lanes side by side (a tiered box, a kicker, a table).
const FIELD = collect(
  // the Fork Table (lip 836): three lanes beside it, a tiered box on the left, kickers and a long rail on the right
  { KICKERS: [
    kick('FKA1', 'WAK1', 'Lane kicker', -17, 834, 'S', { L: 5, W: 6, H: 0.7, lip: 12 }),
    kick('FKA2', 'WAK1', 'Lane table', -8, 842, 'TABLE'),
    kick('FKA4', 'WAK1', 'Lane kicker', 12, 836, 'M', { L: 9, W: 6, H: 2.0, lip: 18 }),
    kick('FKA5', 'WAK1', 'Lane kicker', 26, 840, 'L', { L: 10, W: 9, H: 2.0, lip: 20 }),
  ] },
  // stage 3: a wedge on the table's lane before the Proving Line's first rails (FKA2 ran 4.6 s to the next)
  { KICKERS: [kick('FKA8', 'WAK1', 'Lane wedge', -4, 892, 'WEDGE', { L: 4, W: 10, H: 0.4, lip: 6 })] },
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
  // dense park (FABLE-REVIEW 3.2): the spine and a rail on the forkLeft line toward the Top Park and the pipe
  { SPINES: [spine('FKB6', 'RO10', -56, 886)] },
  { RAILS: [rail('FKR1', 'RO10', 'Trough rail', 'round', 'craneYellow', [[-68, 904, 0.8], [-78, 918, 0.6]], { alt: false })] },
  // dense park (FABLE-REVIEW 3.2): the courts' diagonal from the Backstop to the Fork (12.9 s measured): FKC3, a
  // rail and FKC1 on the courts line. Stage 3 (3.3): the rim's bar, small kicker and quarter (FKC2, FKC6, FKC4) stood
  // right of the diagonal with nothing after them for 9 to 11 s: removed
  // courts street lane (FABLE-LANE-THEMES-PLAN 4.4 C3): the Rim kicker FKC1 (66, 830) is a rail now, FKC7, so the
  // diagonal reads hip, rail, rail, rail into the plaza (the plan moved FKA6 here; FKA6 stays the main side's option)
  { KICKERS: [kick('FKC3', 'WAR2', 'Rim hip', 104, 790, 'M', { L: 9, W: 7, H: 2.6, lip: 26, rot: -40, alt: false })] },
  { RAILS: [
    rail('FKC5', 'WAR2', 'Diagonal rail', 'round', 'pink', [[88, 802, 0.8], [76, 814, 0.6]], { alt: false }),
    rail('FKC7', 'WAR2', 'Rim rail', 'round', 'chrome', [[69, 824, 0.8], [63, 836, 0.6]], { alt: false }),
  ] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'fork';
export const KICKERS = [...LINE_KICKERS, ...(FIELD.KICKERS || [])];
export const RAILS = [...LINE_RAILS, ...(FIELD.RAILS || [])];
export const BOXES = FIELD.BOXES || [];
export const RAMPS = FIELD.RAMPS || [];
export const SPINES = FIELD.SPINES || [];
export const BONKS = FIELD.BONKS || [];
export const QUARTERS = FIELD.QUARTERS || [];
