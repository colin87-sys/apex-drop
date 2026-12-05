// Glacier map: the lines (autopilot guides and the line guide, not walls), respawns, checkpoints, finish and lift gates.
// Plan section 5. Three lines with map 1's grammar: yard (FLOW, left), main (AIR), courts (STREET, right).

/** Insert points so no two neighbours are more than `step` m apart in pz. */
function densify(pts, step = 40) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], n = Math.ceil((z1 - z0) / step);
    for (let j = 1; j < n; j++) out.push([+(x0 + ((x1 - x0) * j) / n).toFixed(2), +(z0 + ((z1 - z0) * j) / n).toFixed(2)]);
    out.push([x1, z1]);
  }
  return out;
}

export const LINES = {
  main: densify([[0, -22], [0, 0], [0, 40], [0, 120], [0, 200], [0, 1760], [0, 1800], [30, 1830]]),
  yard: densify([[0, -22], [0, 40], [-20, 100], [-40, 140], [-40, 790], [-44, 810], [-45.5, 818], [-45.5, 842], [-42, 860], [-40, 872], [-58, 884], [-70, 895],
    [-70, 1055], [-58, 1068], [-40, 1085], [-40, 1600], [-20, 1680], [-6, 1760], [0, 1800], [-30, 1830]]),
  courts: densify([[0, -22], [0, 40], [20, 100], [40, 140], [40, 1600], [20, 1680], [6, 1760], [0, 1800], [30, 1830]]),
};

export const START_PAD = { id: 'S0', name: 'Summit pad', px0: -12, px1: 12, pz0: -30, pz1: 0 };

export const RESPAWNS = [
  [0, -22], [0, 150], [-40, 150], [40, 150], [0, 240], [-40, 240], [40, 240], [0, 352], [-40, 340], [40, 325],
  [0, 420], [0, 530], [-40, 530], [40, 530], [0, 620], [0, 715], [-40, 715], [40, 715], [0, 820], [-34, 820], [40, 800],
  [-70, 895], [0, 880], [40, 880], [0, 1065], [-40, 1070], [40, 1065], [0, 1150], [0, 1215], [-40, 1215], [40, 1215],
  [0, 1345], [0, 1420], [-40, 1420], [40, 1425], [0, 1500], [0, 1590], [0, 1680], [0, 1720], [0, 1790], [0, 1835],
];

export const CHECKPOINTS = [
  { id: 'top', name: 'Serac Top', at: [0, -22] },
  { id: 'bench', name: 'Blue Bench', at: [0, 352] },
  { id: 'mid', name: 'Mid Glacier', at: [0, 820] },
  { id: 'cross', name: 'The Cross', at: [0, 880] },
  { id: 'melt', name: 'Meltwater', at: [0, 1345] },
];

export const FINISH = { id: 'FIN', name: 'Finish arch', pz: 1800, px0: -12, px1: 12, height: 8 };
export const LIFT_GATES = [
  { id: 'LG1', name: 'Lift gate, left', at: [-30, 1830], r: 5 },
  { id: 'LG2', name: 'Lift gate, right', at: [30, 1830], r: 5 },
];
