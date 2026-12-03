// Park v2, zone 4: The Fork (docs-plan/PLAN-v2.md section 3, pz 790 to 900). The hip transfer and the main
// branch: a 14 degree pitch into a table that throws the rider onto the whale-back hip RO10 (a terraform roller in
// mountain.js). Step 4 built the table the main line takes; step 6 adds the exits: WAR1 on the right-hand exit,
// WAR2 and WAK2 for riders arriving from The Backstop (the dome field RO8 and RO9 is terrain).

export const KICKERS = [
  // Air 1.4 s, 24 m, onto the hip; with no input the rider lands on its crest and takes the Proving Line
  { id: 'WAK1', name: 'Fork Table', c: [-30, 836], L: 10, W: 9, H: 2.6, lip: 22, v: 18, land: [846, 890] },
  { id: 'WAK2', name: 'Scrap hip', c: [45, 905], L: 6, W: 6, H: 1.4, lip: 20 },
].map((k) => ({ ...k, zone: 'fork' }));

export const RAILS = [
  { id: 'WAR1', name: 'Kink rail', shape: 'round', d: 0.06, colour: 'cyan', street: true, pts: [[-8, 872, 0.7], [-6, 886, 0.5]] },
  { id: 'WAR2', name: 'Flat rail', shape: 'flat', colour: 'pink', street: true, pts: [[55, 858, 0.7], [57, 872, 0.5]] },
].map((r) => ({ ...r, zone: 'fork' }));

// The split sign at the hip: which flank goes where
export const SCENERY_BOXES = [
  { id: 'WA-SIGN', name: 'Fork sign', kind: 'sign', c: [-30, 896], sx: 6, sz: 0.3, H: 3.2, colour: '#F5C518', arrows: ['TROUGH', 'PROVING'] },
];
