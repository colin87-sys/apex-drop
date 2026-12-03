// Park v2, zone 4: The Fork (docs-plan/PLAN-v2.md section 3, pz 790 to 900). The hip transfer and the main
// branch: a 14 degree pitch into a table that throws the rider onto the whale-back hip RO10 (a terraform roller in
// mountain.js). Step 4 builds the table the main line takes; the dome field, WAR1, WAR2 and WAK2 are step 6.

export const KICKERS = [
  // Air 1.4 s, 24 m, onto the hip; with no input the rider lands on its crest and takes the Proving Line
  { id: 'WAK1', name: 'Fork Table', c: [-30, 836], L: 10, W: 9, H: 2.6, lip: 22, v: 18, land: [846, 890] },
].map((k) => ({ ...k, zone: 'fork' }));
