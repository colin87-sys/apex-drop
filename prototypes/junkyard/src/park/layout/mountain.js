// Park v2: the mountain (docs-plan/PLAN-v2.md, section 2). The long profile in three lanes, the cross-section
// (valley, edge banks, flanks), the hard edges, the terraform shapes, the surfaces and the zone names.
// Pure data: no three.js. The height function that reads it is src/park/terrain.js.
//
// Park coordinates as before: px across (positive to the rider's right facing downhill), pz down the hill,
// metres. world.x = px, world.z = -pz. The origin is the downhill edge of the summit pad, y 0 the pad.

/** Where today's park sits on the mountain: every pz + DZ, every base height + DY (the Scrap Garden). */
export const GARDEN = { DZ: 1634, DY: -419.58, px0: -66, px1: 66, pz0: 1620, pz1: 1829 };

export const PARK = {
  PZ_MIN: -30, // the rider can never pass pz -30 or pz 2362, nor the edges of limitsAt(pz)
  PZ_MAX: 2362,
  SPAWN: { px: 0, pz: -22, heading: 0 }, // the summit pad, facing downhill
  GARDEN_SPAWN: { px: 0, pz: -8 + GARDEN.DZ, heading: 0 }, // today's start, now the Garden deck
  LENGTH: 2369,
  DROP: 623.8,
};

// ---- Profile lanes: knots as [pz, y], joined like today's slopeY (straight between 3 m shoulders) ----
const k = (s) => s.trim().split(/\s+/).map((p) => p.split(':').map(Number));
export const MAIN_KNOTS = k(`
  -60:-10  0:-10  40:-24  110:-37  156:-55.02  215:-81.33  290:-114.72  302:-115.99  378:-158.11
  398:-160.22  480:-193.35  530:-197.72  560:-199.29  572:-203.15  620:-209.19  640:-209.88
  680:-213.38  692:-217.28  730:-225.62  760:-226.67  775:-230.41  790:-231.72  835:-242.94
  870:-247.24  900:-250.39  930:-255.14  942:-259.99  980:-263.98  1030:-272.80  1070:-281.30
  1082:-282.35  1156:-317.08  1196:-317.08  1250:-344.59  1262:-346.71  1308:-346.71  1362:-374.22
  1374:-376.34  1420:-376.34  1474:-403.85  1486:-405.97  1520:-410.01  1542:-403.00  1550:-403.00  1595:-417.83
  1620:-419.58  1634:-419.58  1646:-423.98  1704:-429.08  1716:-432.48  1769:-437.08  1781:-440.48
  1829:-442.98  1845:-444.66  1895:-481.00  1945:-513.50  1995:-542.07  2017:-543.60  2101:-543.60  2181:-595.55
  2229:-615.36
  2289:-623.80  2339:-623.80  2369:-619.58`);
export const RIDGE_KNOTS = k('-60:0  -30:0  0:0  40:-14.56  110:-26.90  126:-28.02  156:-55.02');
export const TROUGH_KNOTS = k(`900:-250.39  920:-251.20  962:-270.00  1152:-307.80  1210:-312.54  1250:-322.52
  1300:-342.72  1440:-388.21  1500:-398.79  1530:-394.57  1620:-419.58`);

// Each lane is completed with the main lane's knots outside its own range, so the lanes coincide there and the
// blend weights below only matter where a lane has its own shape.
export const LANES = {
  main: MAIN_KNOTS,
  ridge: [...RIDGE_KNOTS, ...MAIN_KNOTS.filter(([z]) => z > 156)],
  trough: [...MAIN_KNOTS.filter(([z]) => z < 900), ...TROUGH_KNOTS, ...MAIN_KNOTS.filter(([z]) => z > 1620)],
};
// ridge: weight 1 for |px| <= 12, smoothstep to 0 at |px| 46. trough: weight 1 for px <= -45, 0 at px -25.
export const LANE_WEIGHTS = {
  ridge: { inner: 12, outer: 46 },
  trough: { full: -45, none: -25 },
};
export const SHOULDER = 3; // straight between shoulders this far inside each knot, rounded across the knot

/** Behind the summit (pz < -60) the ground falls at 30 degrees for 150 m; below the finish it stays level. */
export const REAR = { FROM: -60, SLOPE: 30, LENGTH: 150, ROUND: 10 };

// ---- Hard edges: linear between these keys (rounded over the same 3 m shoulders as the lanes) ----
export const LIMIT_KEYS = {
  pz: [-30, 0, 40, 150, 760, 900, 1530, 1620, 1829, 1860, 2099, 2120, 2229, 2289, 2362],
  // dense park: the Last Send 46 to 58 m each side (was 22 to 30) for the rows beside the Edge and the giant ramp
  left: [-14, -30, -120, -170, -170, -140, -140, -66, -66, -46, -58, -58, -50, -50, -50],
  // dense park: the Proving Line's right edge 95 (was 75) for the far-right row beside the Kings (catalogue E-039)
  right: [14, 30, 120, 170, 170, 95, 95, 66, 66, 46, 58, 58, 50, 50, 50],
};

// ---- Cross-section ----
export const GROUND = {
  // valley k px^2: k by pz, blended smoothly (C1) between the ranges
  VALLEY: [[1600, 0.0004], [1634, 0.0016], [1829, 0.0016], [1860, 0.003], [2229, 0.003], [2289, 0.0008]],
  EDGE_INSIDE: 6, EDGE_K: 0.08, // + EDGE_K d^2 from EDGE_INSIDE m inside each edge
  BANK_TAU: 10, // past the edge the valley and bank terms keep their slope and ease off over this
  // flanks outside the edges: F(pz) (1 - exp(-d / FLANK_TAU)), eased in over FLANK_EASE m so the slope stays continuous
  FLANK: [[0, 25], [400, 70], [1100, 55], [1700, 40], [2000, 90], [2339, 30]],
  FLANK_TAU: 90, FLANK_EASE: 8,
  NOISE: [
    { amp: 0.2, wavelength: 14 },
    { amp: 0.06, wavelength: 4 },
  ],
  NOISE_CLEAR: 3, // the two small layers fade to zero within 3 m of any feature
  // the rolling layer: +-0.8 m at 55 m, weighted by a smoothstep of the feature distance from 10 to 30 m
  ROLL: { amp: 0.8, wavelength: 55, from: 10, to: 30 },
  SHAPE_SIDE_FALL: 1.5, // kicker sides fall away over 1.5 m
};

// ---- Terraform shapes (section 2) ----
// ridge: polyline of [px, pz, h] with half-width hw; height h(s) cos^2 of the distance (negative h cuts a gully)
// pad: rectangle levelled to the base at its uphill edge (h raises or lowers it), 2 m rims, sharp downhill edge
// bowl: circle with a depth. roller: elliptical cosine bump, half-sizes a (across) and b (along), height H.
const mirror = (pts) => pts.map(([x, z, h]) => [-x, z, h]);
const SPUR_L1 = [[-52, 170, 0], [-58, 200, 5], [-58, 430, 5], [-58, 470, 0]];
const SPUR_L2 = [[-58, 540, 0], [-58, 570, 4], [-55, 740, 4], [-50, 780, 0]];
export const TERRAFORM = [
  { id: 'SPUR-L1', kind: 'ridge', pts: SPUR_L1, hw: 14, field: false },
  { id: 'SPUR-L2', kind: 'ridge', pts: SPUR_L2, hw: 14, field: false },
  { id: 'SPUR-R1', kind: 'ridge', pts: mirror(SPUR_L1), hw: 14, field: false },
  { id: 'SPUR-R2', kind: 'ridge', pts: mirror(SPUR_L2), hw: 14, field: false },
  { id: 'DIVIDER', kind: 'ridge', pts: [[-35, 930, 0], [-35, 960, 3], [-35, 1500, 3], [-35, 1540, 0]], hw: 10, field: false },
  { id: 'FLUME', kind: 'ridge', pts: [[-115, 306, 0], [-115, 320, -4], [-112, 350, -4], [-115, 372, -3], [-115, 380, 0]], hw: 9 },
  { id: 'LUGE', kind: 'ridge', pts: [[-85, 1296, 0], [-85, 1310, -3.5], [-92, 1330, -3.5], [-81, 1364, -3.5], [-91, 1399, -3.5], [-84, 1430, -3], [-85, 1446, 0]], hw: 14, foot: 6, treeClear: 8 },
  { id: 'HAUL-ROAD', kind: 'pad', px0: -50, px1: 50, pz0: 402, pz1: 416, h: -1.0 },
  { id: 'COURT-1', kind: 'pad', px0: 100, px1: 130, pz0: 590, pz1: 616, h: 0 },
  { id: 'COURT-2', kind: 'pad', px0: 95, px1: 135, pz0: 630, pz1: 676, h: 0 },
  // round 2 N4 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.2 C): the Couloir is the Gut, from the Cornice's landing:
  // 3 m deep, 18 m wide, four bends of 14 m, the banked slalom
  { id: 'COULOIR', kind: 'ridge', pts: [[136, 228, 0], [136, 240, -3], [144, 264, -3], [130, 292, -3], [144, 320, -3], [130, 348, -3], [136, 372, -1.5], [136, 384, 0]], hw: 9 },
  { id: 'SUMP', kind: 'bowl', c: [-128, 754], r: 5, depth: 1.8 },
  // yard gaps plan 3.1: the Sidings' Frame and Canteen stand on level ground across the strip's cross slope
  { id: 'YG-LEVEL-FRAME', kind: 'level', px0: -162, px1: -139, pz0: 574, pz1: 618 },
  { id: 'YG-LEVEL-CANTEEN', kind: 'level', px0: -157, px1: -143, pz0: 640, pz1: 680 },
  // pipe plan P5 (section 3): The Trough levelled across, so both lips stand 6 m over its floor (the floor fell
  // 0.067 to the right: the left lip stood 7.1 m over the centre line, the right 5.1 m). It ends at pz 1130 (blended
  // to 1132): past it the pipe's exit keeps its old fall, which takes the yard line to the S-Bend TRR1
  { id: 'TROUGH-LEVEL', kind: 'level', px0: -101, px1: -69, pz0: 950, pz1: 1130 },
  ...[
    ['RO1', 0, 20, 8, 6, 0.9], ['RO2', -52, 132, 10, 8, 1.2], ['RO3', 62, 118, 10, 8, 1.2],
    ['RO5', -25, 500, 9, 7, 1.0], ['RO6', 30, 508, 9, 7, 1.0], ['RO8', -52, 868, 6, 6, 2.0],
    ['RO10', -30, 866, 7, 18, 3.5], ['RO11', -14, 1030, 6, 7, 1.5], ['RO12', -78, 1158, 7, 5, 1.0],
    // FABLE-REVIEW 2a, D-069: the pipe's three exit rollers
    ['RO13', -76, 1170, 7, 5, 1.0], ['RO12b', -78, 1182, 7, 5, 1.0], ['RO14', 20, 1490, 8, 6, 0.9],
    // dense park, the Top Park (FABLE-REVIEW 3.3): three rollers beside the table (D-057), two into the roll-in (D-063)
    ['RO22', -100, 846, 6, 5, 1.0], ['RO23', -99, 858, 6, 5, 1.0], ['RO24', -98, 870, 6, 5, 1.0],
    ['BCD1', 160, 232, 7, 8, 2.5], ['BCD2', 163, 262, 6, 7, 3.0], ['BCD4', 77, 330, 6, 7, 2.2], ['BCD5', 80, 222, 6, 7, 2.0],
    ['RO19', -86, 938, 7, 5, 1.0], ['RO20', -85, 950, 7, 5, 1.0],
  ].map(([id, x, z, a, b, H]) => ({ id, kind: 'roller', c: [x, z], a, b, H })),
];
export const PAD_RIM = 2; // m: pads blend into the slope over this on their sides and uphill edge

// ---- Surfaces: rectangles [px0, px1, pz0, pz1]; everything else is groomed ----
// The first powder rectangle is the ridge "outside the crest": it applies where the ridge lane's weight is low.
export const SURFACES = [
  { kind: 'powder', rect: [-120, 120, 0, 156], outsideCrest: true },
  // N02 (powder over Sister One's landing, -14 to 14, 245 to 285) is left out: V2-CHANGES
  // dense park (FABLE-REVIEW 3.2): trimmed from [-170, 170, 436, 530], it drained every lane at the Crossroads
  { kind: 'powder', rect: [-58, 58, 436, 480] },
  // round 2 N4 (plan 5.2): the Glade's top (56 km/h at the first pillow, 73 without; from px 80, the plan's 72, so
  // WRM4's landing stays on fast snow) and the Gut's bends (50 km/h)
  { kind: 'powder', rect: [80, 106, 166, 236] },
  { kind: 'powder', rect: [124, 150, 236, 372] },
  { kind: 'powder', rect: [-45, 75, 1550, 1575] }, // dense park: was to 1620 (FABLE-REVIEW 3.2)
  { kind: 'powder', rect: [-140, -45, 1530, 1552] }, // dense park: was to 1620 (FABLE-REVIEW 3.2)
  { kind: 'fast', rect: [-26, 26, 1845, 2037] },
  { kind: 'powder', rect: [-50, 50, 2250, 2289] }, // not in the plan: the out-run's last 39 m, so the finish arch is 60 km/h (V2-CHANGES)
];

// ---- Zone names (section 5): shown on screen when entered ----
const ALL = [-1e9, 1e9];
export const ZONES = [
  { name: 'WINDLIP RIDGE', px: ALL, pz: [-30, 156] },
  // zone themes Z3b (owner decision 3, default): the spur and its tree run, the Spine, are the Backcountry's
  { name: 'THREE SISTERS', px: [-58, 44], pz: [156, 480] },
  { name: 'THE FLUME', px: [-1e9, -58], pz: [156, 480] },
  { name: 'BACKCOUNTRY', px: [44, 1e9], pz: [156, 480] },
  { name: 'THE CROSSROADS', px: ALL, pz: [480, 530] },
  { name: 'BLOCKTOWN', px: [-58, 58], pz: [530, 790] },
  { name: 'CRANE YARD', px: [-1e9, -58], pz: [530, 790] },
  { name: 'THE COURTS', px: [58, 1e9], pz: [530, 790] },
  { name: 'THE FORK', px: ALL, pz: [790, 900] },
  { name: 'THE TROUGH', px: [-1e9, -35], pz: [900, 1296] },
  { name: 'THE LUGE', px: [-1e9, -35], pz: [1296, 1620] },
  { name: 'PROVING LINE', px: [-35, 1e9], pz: [900, 1620] },
  { name: 'SCRAP GARDEN', px: ALL, pz: [1620, 1829] },
  { name: 'THE LAST SEND', px: ALL, pz: [1829, 2339] },
];
