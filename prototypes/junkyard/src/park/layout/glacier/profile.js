// Glacier map: the mountain. The long profile (MAIN_KNOTS: Douglas-Peucker of the measured Shredders Glacier fall line,
// 4 m tolerance, faces capped at 40 degrees and the icefall at 45, 4 to 12 m kicker benches cut in front of every lip),
// the cross-section, the edges and the terraform shapes, as data of the same shapes as map 1's mountain.js.
// Pure data: no three.js. Plan: /mnt/project-files/glacier-map/PLAN.md section 2 and 4.
//
// px across (positive to the rider's right facing downhill), pz down the hill, metres; y 0 is the summit pad.

/** No Scrap Garden here: a stub whose region lies far outside the park, so the Garden terms are zero everywhere.
 *  DY is the sky's centre height (the lane y near pz 1100, the middle of the drop). */
export const GARDEN = { DZ: 0, DY: -465, px0: 1e6, px1: 1e6, pz0: 1e6, pz1: 1e6 };

export const PARK = {
  PZ_MIN: -30,
  PZ_MAX: 1860,
  SPAWN: { px: 0, pz: -22, heading: 0 }, // the summit pad, facing downhill
  GARDEN_SPAWN: { px: 0, pz: -22, heading: 0 },
  LENGTH: 1890,
  DROP: 657.0,
};

const k = (s) => s.trim().split(/\s+/).map((p) => p.split(':').map(Number));
export const MAIN_KNOTS = k(`
  -60:0  0:0  40:-33.60  120:-95.60  140:-107.10  180:-115.60  184:-116.30  235:-153.90  262:-160.60
  266:-161.40  290:-177.00  320:-183.90  370:-183.60  420:-221.70  432:-224.20  448:-227.60  452:-228.40
  490:-255.90  520:-281.10  532:-283.20  556:-287.40  560:-288.10  600:-309.40  655:-329.30  700:-374.30
  730:-377.50  752:-382.20  772:-386.50  776:-387.30  810:-405.00  850:-404.60  900:-425.70  1060:-457.10
  1072:-459.60  1098:-465.10  1102:-465.90  1140:-489.60  1172:-496.40  1176:-497.20  1210:-506.40
  1240:-500.50  1310:-536.20  1350:-535.90  1372:-543.90  1376:-544.60  1410:-560.60  1490:-578.10
  1520:-577.00  1528:-578.70  1532:-579.50  1570:-607.00  1620:-605.30  1670:-639.80  1700:-646.30
  1740:-642.70  1760:-654.60  1790:-656.20  1840:-657.00`);
// One lane shape across the whole width: the ridge and trough lanes equal the main lane, so every blend weight gives
// the same height and terrain.js's lane ranges have no effect. LANE_WEIGHTS is map 1's (only the shape is read).
export const RIDGE_KNOTS = [];
export const TROUGH_KNOTS = [];
export const LANES = { main: MAIN_KNOTS, ridge: MAIN_KNOTS, trough: MAIN_KNOTS };
export const LANE_WEIGHTS = { ridge: { inner: 12, outer: 46 }, trough: { full: -45, none: -25 } };
export const SHOULDER = 3; // the knots assume it
/** Behind the summit (pz < -60) the ground falls at 30 degrees for 150 m (as map 1). */
export const REAR = { FROM: -60, SLOPE: 30, LENGTH: 150, ROUND: 10 };

export const LIMIT_KEYS = {
  pz: [-30, 0, 40, 150, 880, 1080, 1600, 1700, 1770, 1860],
  left: [-14, -30, -80, -95, -105, -105, -90, -60, -40, -40],
  right: [14, 30, 80, 90, 90, 90, 90, 60, 40, 40],
};

export const GROUND = {
  VALLEY: [[0, 0.0002], [1860, 0.0002]], // 0.32 m higher at px +-40: the three lines see the same profile
  EDGE_INSIDE: 6, EDGE_K: 0.08, BANK_TAU: 10,
  FLANK: [[0, 25], [150, 60], [1600, 60], [1760, 35], [1860, 30]],
  FLANK_TAU: 90, FLANK_EASE: 8,
  NOISE: [
    { amp: 0.2, wavelength: 14 },
    { amp: 0.06, wavelength: 4 },
  ],
  NOISE_CLEAR: 3,
  ROLL: { amp: 0.8, wavelength: 55, from: 10, to: 30 },
  SHAPE_SIDE_FALL: 1.5,
};

// The crevasse is a trench across the main line under the Crevasse Kicker's flight; the Cross rollers are a rhythm
// section on the long traverse; the pipe's floor is levelled across (as map 1's TROUGH-LEVEL).
export const TERRAFORM = [
  { id: 'G-CREVASSE', kind: 'ridge', pts: [[-12, 572, -2], [12, 572, -2]], hw: 6 },
  ...[920, 950, 980, 1010].map((z, i) => ({ id: `G-X${i + 1}`, kind: 'roller', c: [0, z], a: 10, b: 8, H: 1.2 })),
  { id: 'G-PIPE-LEVEL', kind: 'level', px0: -86, px1: -54, pz0: 893, pz1: 1063 },
];
export const PAD_RIM = 2;
// No powder rectangles and no crest: the glacier is one groomed surface.
export const SURFACES = [];

const ALL = [-1e9, 1e9];
export const ZONES = [
  { name: 'SERAC TOP', px: ALL, pz: [-30, 320] },
  { name: 'BLUE BENCH', px: ALL, pz: [320, 520] },
  { name: 'CREVASSE FIELD', px: ALL, pz: [520, 653] },
  { name: 'THE ICEFALL', px: ALL, pz: [653, 730] },
  { name: 'MID GLACIER', px: ALL, pz: [730, 887] },
  { name: 'BLUE PIPE', px: [-1e9, -35], pz: [887, 1063] },
  { name: 'THE CROSS', px: [-35, 1e9], pz: [887, 1063] },
  { name: 'MORAINE', px: ALL, pz: [1063, 1350] },
  { name: 'MELTWATER PARK', px: ALL, pz: [1350, 1620] },
  { name: 'THE SNOUT', px: ALL, pz: [1620, 1860] },
];
