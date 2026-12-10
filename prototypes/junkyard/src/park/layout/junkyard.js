// Park v2 layout: the mountain (mountain.js) and its zones, joined into the lists the rest of the code reads.
// Every list is the zones' lists concatenated; ids are unique across the mountain. Pure data: no three.js.
import * as M from './mountain.js';
import * as G from './garden.js';
import * as MAST from './mast.js';
import * as BF from './bigface.js';
import * as BT from './blocktown.js';
import * as FK from './fork.js';
import * as PL from './proving.js';
import * as LS from './lastsend.js';
import * as YD from './craneyard.js';
import * as CT from './courts.js';
import * as TR from './trough.js';
import * as TP from './toppark.js';
import * as LU from './luge.js';
import * as CL from './clusters.js';
import * as LD from './lanedress.js';
import * as YG from './yardgaps.js';
import * as YL from './yardlines.js'; // feel pass Y: the Yard kicker lines
import { THEMES, LANE_WINDOW as TH_LANE_WINDOW, SPLIT_SIGNS as TH_SPLIT_SIGNS } from './themes.js';
import { ISLANDS, ZONE_IDENTITY as ID_ZONE_IDENTITY } from './identity.js';
import { scatter } from '../scatter.js';
import { OBJECTS as OBJ } from './objects.js';

// Map-dependent data the engine reads through the layout (the glacier map supplies its own; src/park/map.js).
export const MAP_ID = 'junkyard';
export const SPOT_IDS = ['bus', 'threaded', 'pipes', 'roof', 'handrail', 'bonks', 'perfects', 'big']; // sim/score.js SPOTS
export const OBJECTS = OBJ;
export const ZONE_IDENTITY = ID_ZONE_IDENTITY;
export const LANE_WINDOW = TH_LANE_WINDOW;
export const SPLIT_SIGNS = TH_SPLIT_SIGNS;

export { GARDEN, PARK, LANES, MAIN_KNOTS, RIDGE_KNOTS, TROUGH_KNOTS, LANE_WEIGHTS, SHOULDER, REAR, LIMIT_KEYS, GROUND, TERRAFORM, PAD_RIM, SURFACES, ZONES } from './mountain.js';
export { SLOPE_KNOTS, GARDEN_DECK, GARDEN_LAP_GATE, TOW_RELEASE_AIM, kickerSpan, mulberry32 } from './garden.js';

// The zones that carry features, top to bottom. Each exports any of the lists below; step 6 adds the side lines.
// JJ_BARE_LANE=1 in a test's environment leaves out every zone but the Scrap Garden: the bare main lane that
// step 2's speed table was measured on (tests/speed.test.mjs).
const BARE = typeof process !== 'undefined' && process.env?.JJ_BARE_LANE === '1';
const ZONE_MODULES = BARE ? [G] : [MAST, BF, BT, YD, CT, FK, TP, TR, LU, PL, G, LS, CL,
  YG,
  LD, // lane themes L4: the lane signs (lanedress.js)
  YL, // feel pass Y: the Yard kicker lines (yardlines.js)
];
const all = (key) => ZONE_MODULES.flatMap((m) => m[key] || []);

// Tests only: a test may set globalThis.JJ_FIXTURE_KICKERS before it first imports the layout, to ride kickers that are
// not in the park (tests/fixtures/cluster-fixture.js: the cluster primitive's fixture on the bare lane). Never set in
// the game.
const FIXTURE_KICKERS = (typeof globalThis !== 'undefined' && globalThis.JJ_FIXTURE_KICKERS) || [];
export const KICKERS = [...all('KICKERS'), ...FIXTURE_KICKERS];
export const RAMPS = all('RAMPS');
export const MOUNDS = all('MOUNDS');
export const SPINES = all('SPINES');
export const QUARTERS = all('QUARTERS');
export const BOXES = all('BOXES');
export const STAIRS = all('STAIRS');
export const RAILS = all('RAILS');
export const BONKS = all('BONKS');
export const TOWS = all('TOWS');
export const GAPS = all('GAPS');
export const TAG_SPOTS = all('TAG_SPOTS');
export const GRAFFITI = all('GRAFFITI');
// Fun pass 1f: the lines' spray tags, five a lane, where the lane's autopilot is mid-air over a lip, on a rail or on a
// wall: [lane, feature, trigger px, pz, height of the trigger above the snow, panel side (+1 right, -1 left)]. A tag
// sprays when the rider passes its trigger doing a trick (a trick or grab in the air, or on a rail).
export const LINE_TAGS = BARE ? [] : [
  ['yard', 'YDK1', -115, 217, 13, 1], ['yard', 'YDK2', -115, 417, 9, 1], ['yard', 'YDR3', -110.5, 686, 1.5, -1],
  ['yard', 'TRQL', -92.9, 1032, 8, -1], ['yard', 'TRR1', -85.5, 1197, 1.5, 1],
  ['main', 'BFS1', 0, 232, 10, -1], ['main', 'BFS3', 0, 423, 12, 1], ['main', 'BTWR1', 10.1, 602, 5, 1],
  ['main', 'PLR2', 8, 978, 1.5, -1], ['main', 'PLX2', 0, 1315, 12, -1],
  ['courts', 'CTK2', 115, 316, 4, -1], ['courts', 'CTK3', 115, 416, 13, 1], ['courts', 'CTR3', 115, 603, 1.5, 1],
  ['courts', 'PLRB', 34, 1029, 1.5, -1], ['courts', 'PLK3', 24, 1310, 5, 1],
].map(([lane, on, x, z, h, side]) => ({ lane, on, at: [x, z], h, side }));
export const HOOP = G.HOOP;
export const PIPE = TR.PIPE;
// Park v2: stair props (the snow under them is ridden), scenery boxes and cables (grey boxes in step 4, never
// ridden), painted lines on the snow, the finish arch and the lift gates.
export const STAIR_PROPS = all('STAIR_PROPS');
export const SCENERY_BOXES = all('SCENERY_BOXES');
export const SCENERY_CABLES = all('SCENERY_CABLES');
export const PAINT_LINES = all('PAINT_LINES');
export const FINISH = LS.FINISH;
export const LIFT_GATES = LS.LIFT_GATES;

// S0: the summit pad, flat, where every run starts.
export const START_PAD = { id: 'S0', name: 'Summit pad', px0: -12, px1: 12, pz0: -30, pz1: 0 };

// Respawn points (section 3): all face downhill; the stuck guard picks the nearest one behind the rider.
export const RESPAWNS = [
  [0, -22], [0, 100], [-80, 130], [80, 130], [0, 170], [-115, 170], [115, 170], [0, 340], [-115, 340], [115, 340],
  [0, 500], [-115, 500], [115, 500], [0, 545], [-115, 575], [115, 575], [0, 650], [-115, 660], [115, 640], [0, 770],
  [-118, 790], [110, 770], [-30, 810], [-10, 905], [-85, 945], [40, 950], [0, 1050], [-85, 1172], [0, 1150],
  [-85, 1290], [0, 1275], [0, 1387], [0, 1497], [-60, 1505], [0, 1600],
  ...G.RESPAWNS,
  [0, 1835], [0, 2010], [0, 2240],
];
export const GARDEN_RESPAWNS = G.RESPAWNS;

// Checkpoints: where the lift and the pause menu can put the rider.
export const CHECKPOINTS = [
  { id: 'mast', name: 'The Mast', at: [0, -22] },
  { id: 'crossroads', name: 'The Crossroads', at: [0, 500] },
  { id: 'fork', name: 'The Fork', at: [-30, 810] },
  { id: 'garden', name: 'Scrap Garden', at: [0, 1626] },
  { id: 'edge', name: 'The Edge', at: [0, 1835] },
];

// Suggested lines (section 5): guides for the autopilot and the line guide, not walls. `tail` runs from The
// Edge to the lift gates; the Garden lines are today's lines moved down the mountain.
const TAIL = [[0, 1845], [0, 1918], [0, 2077], [0, 2194], [0, 2250], [0, 2294], [30, 2325]];
export const LINES = {
  main: [
    [0, -22], [0, 4], [0, 21], [0, 35], [0, 76], [0, 126], [0, 212], [0, 298], [0, 396], [0, 488], [0, 526], [0, 540], [0, 559], [0, 573], [7.5, 591.5], [7, 611.5], [5, 640], [4, 650],
    [6, 676], [6, 696], [0, 722], [0, 730], [0, 755], [0, 777], [-28.5, 780], [-35, 797], [-33, 811], [-30, 826], [-30, 866], [-20, 880], [-12, 896],
    [-4.5, 927], [-4.5, 944], [8, 966], [8, 989], [0, 1012], [0, 1034], [-8, 1044], [0, 1082], [0, 1112], [-3, 1122], [3, 1134], [-4, 1146], [0, 1158], [0, 1182], [0, 1294],
    [0, 1406], [0, 1492], [0, 1542], [0, 1578], [0, 1604], [0, 1616], ...G.LINES.gardenCentre, ...TAIL,
  ],
  // Park v2, step 6: the side lines (section 5 with C29, C34, C39, N03). Off the ridge to the left: the Yard
  // (the construction side: The Scoop, The Flume, the Crane Yard, The Trough, The Luge); to the right: the Courts
  // (the mountain pass and the upper village: the Backcountry Trio, The Courts, The Backstop, the Understudies).
  // Both join the main line at the Scrap Garden.
  yard: [
    [0, -22], [0, 4], [-7, 59], [-26, 82], [-40, 100], [-55, 112], [-65, 121], [-90, 140], [-110, 165], [-115, 180], [-115, 196], [-115, 290], [-113, 350], [-115, 398],
    [-115, 492], [-115, 506], [-115, 520], [-115, 548], [-115, 560], [-115, 570], [-115, 578], [-115, 596], [-118.5, 618], [-118.5, 624], [-118.5, 634], [-115, 642], [-115, 652], [-110.5, 670], [-110.5, 678], [-110.5, 694],
    [-112, 722], [-122, 742], [-128, 754], [-128, 763.5], [-118, 790], [-118, 796], [-118, 810], [-112, 836], [-106, 874],
    [-97, 893], [-96, 901], [-94.5, 909], [-92, 922], [-94, 940], [-97, 952], [-85, 968], [-85, 1152],
    // (feel pass S1: [-71, 1364], was -72: the rider now leaves TRK1 at the speed it took off with and carves wider, so
    // the line aims 1 m further across to keep it through the slalom gate G-LU2)
    [-86, 1190], [-85, 1205], [-85, 1250], [-85, 1310], [-101, 1330], [-71, 1364], [-100, 1399], [-78, 1430],
    [-82, 1470], [-70, 1496], [-64, 1511], [-58, 1530], [-50, 1562], [-42, 1582], [-38, 1596], [-32, 1622], [-30, 1636], ...G.LINES.gardenLeft.slice(1, -4),
    // dense park: through the Garden on its left line to R3b, then straight over K5 (not across it onto the funbox),
    // up W5 onto D5's roof rails, and into The Edge row's left kicker LSA3
    [-28, 1765], [-30, 1783], [-30, 1800.5], [-30, 1806.5], [-33, 1846], ...TAIL.slice(1),
  ],
  courts: [
    [0, -22], [0, 4], [7, 59], [26, 80], [40, 93], [40, 106], [62, 118], [92, 146], [110, 165], [115, 180], [115, 205], [115, 298], [115, 396], [115, 492], [115, 504], [115, 518], [115, 548], [119, 566], [119, 574], [119, 588],
    [118, 595], [119.5, 605], [121.5, 615], [121.5, 623], [115, 640], [115, 652], [115, 676], [115.2, 688.5], [119, 703], [159, 712], [142, 723], [138, 731], [135, 740],
    [132, 750], [121, 766], [100, 790], [88, 802], [76, 814], [69, 824], [63, 836], [55, 858], [57, 872],
    [45, 905], [38, 925], [38, 940], [36, 968], [36, 990], [34, 1004], [34, 1024], [34, 1044], [34, 1064], [32, 1096], [26, 1140], [24, 1182],
    [24, 1258], [24, 1294], [24, 1370], [24, 1406], [22, 1484], [22, 1506], [14, 1540], [8, 1578], [10, 1604], [11, 1616], ...G.LINES.gardenRight,
    [33, 1846], ...TAIL.slice(1), // dense park: into The Edge row's right kicker LSA4
  ],
  ...G.LINES,
};
// The lane switches (section 5): a line that leaves `main` after one point and joins it again at another.
const branch = (from, pts, to) => {
  const m = LINES.main, i = m.findIndex(([x, z]) => x === from[0] && z === from[1]);
  const j = to ? m.findIndex(([x, z]) => x === to[0] && z === to[1]) : -1;
  return [...m.slice(0, i + 1), ...pts, ...(to ? m.slice(j) : [])];
};
const yardFrom = (z) => LINES.yard.slice(LINES.yard.findIndex(([, pz]) => pz === z));
const yardTo = (z) => LINES.yard.slice(0, LINES.yard.findIndex(([, pz]) => pz === z) + 1);
const SID_TOP = [...yardTo(398), [-115, 436], [-124, 452], [-136, 468], [-145, 482], [-145, 506], [-146, 520]];
const SID_END = [[-150, 632], [-150, 648], [-150, 677], [-150, 690], [-148, 700], [-144, 716], [-138, 734], [-128, 754], ...yardFrom(763.5)];
LINES.forkLeft = [...branch([-30, 826], [[-36, 866], [-50, 878], [-56, 886], [-62, 894], [-68, 904], [-78, 918], [-90, 934], [-97, 946], [-99, 954], [-85, 970]]), ...yardFrom(1152)];
LINES.blockLeft = branch([0, 488], [[-6, 512], [-13, 532], [-16, 566], [-28, 600], [-28, 612], [-37.5, 642], [-37.5, 656], [-31, 670], [-27, 684], [-20, 706], [-17.4, 729], [-14, 752], [0, 777]], [-28.5, 780]);
// lane themes L2 (X2): blockRight is Scaffold Alley, the STREET way: the Crossroads bar CRA2, the sub-lane bar BTA24,
// the portal bar BTA5, BTR7, the Block Hop BTK4, BTA18, the Big Lean. The parapet BTQ2 (the physics audit's 12 m
// launch) is no longer on a line.
LINES.blockRight = branch([0, 488], [[14, 500], [24, 516], [26, 556], [27, 568], [25, 590], [24, 602], [26, 616], [28, 640], [28, 655], [30, 705], [30, 725], [25, 739], [20, 746], [11, 760], [0, 777]], [-28.5, 780]);
LINES.provingLeft = branch([-4.5, 944], [[-12, 962], [-14, 985], [-14, 998], [-14, 1030], [-8, 1044]], [0, 1082]);
// zone themes Z3b (FABLE-ZONE-THEMES-PLAN 3.2): The Spine, a ridge tree run on the spur between the Sisters and the
// Backcountry (knuckle SPG0, wind lip SPG1, log SPG2, cornice SPG3), then the road step BFM2 and the Crossroads kicker
// CRA4 back into Blocktown
LINES.spurRight = branch([0, 126], [[20, 150], [44, 176], [50, 188], [56, 200], [58, 225], [58, 250], [58, 300], [58, 322], [58, 334], [58, 380], [58, 430], [50, 452], [46, 464], [34, 494], [24, 506]], [0, 540]);
// round 2 N4 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.2): the Backcountry's two new routes leave the courts line at
// the split (92, 146) and rejoin it at the Crossroads roller (115, 492). The Glade: a tree run down the left column
// (three fir gates, the Pillows, the Fallen log, the Pillow drop, the left slab). The Gut: the Cornice into a banked
// gully, four slalom gates, the Trapper's cabin roof onto its log. Their own hunk: N3 edits courts' points.
const courtsCut = (from, pts, to) => {
  const c = LINES.courts, i = c.findIndex(([x, z]) => x === from[0] && z === from[1]), j = c.findIndex(([x, z]) => x === to[0] && z === to[1]);
  return [...c.slice(0, i + 1), ...pts, ...c.slice(j)];
};
LINES.glade = courtsCut([92, 146], [[94, 170], [90, 192], [99, 214], [89, 234], [86, 244], [91, 253], [96, 262], [90, 276], [90, 284], [86, 297], [84, 316], [92, 334], [100.5, 365], [100.5, 392], [115, 440]], [115, 492]);
LINES.gut = courtsCut([92, 146], [[125, 175], [136, 190], [136, 206], [136, 240], [144, 264], [130, 292], [144, 320], [130, 348], [136, 372], [136, 391], [136, 402], [134.6, 414], [133.2, 428], [125, 460]], [115, 492]);
// lane themes L2 (FABLE-LANE-THEMES-PLAN 4.1, X1): the main line (AIR) takes the Sawblade PLK5 in the flow section;
// the pad to the cannon rail (today's main route) is the STREET way, provingRight. provingMiddle is gone.
LINES.provingRight = branch([8, 989], [[14, 998], [14, 1035], [4, 1056]], [0, 1082]);
// Feel pass Y (fun-research/FEEL_PASS_PLAN.md 4.3): the Yard kicker lines' own lines (layout/yardlines.js), each off a
// lane and back onto it, with a next hit within 4 s of the line's last landing (rideall's dead-after rule), taken from
// the features already there (no new rail or box). blockWest: off the main line above the Crossroads, down the Blocktown
// seam (YLB1 to 3), then Blocktown's own bars BTA14, BTA16b and BTA22 and back onto the main line at rail FKR0.
// forkWest: off the yard line below the bar YDR3, over the Terrace rail YDA15c, down the Fork seam (YLF1 to 3) into rail
// FKR1 and on as forkLeft. courtsWest: off the courts line at the Crossroads, down its west seam (YLC1 to 4), over the
// Kinked rail CTA9 and back onto it at FKC5. troughLeft: off the yard line at the Fork, down the left of the pipe (YLT1 to
// 3) and the left deck line (TRK5, TRR3, TRK6) back onto it. lugeEast: off the yard line above the Luge, down its east
// rim (YLL1 to 4) and back onto it at TRK3. Each line has a point on each of its kickers' lips, as the other lines do;
// the points by the bars stay 4 m or more off them, so those features keep their own rides (tests/rideall.mjs).
const fromYard = (z) => LINES.yard.slice(0, LINES.yard.findIndex(([, pz]) => pz === z) + 1);
const forkFrom = (z) => LINES.forkLeft.slice(LINES.forkLeft.findIndex(([, pz]) => pz === z));
LINES.blockWest = branch([0, 396], [[-15, 420], [-50, 470], [-54, 500], [-54, 548], [-54, 560], [-54, 599], [-54, 638], [-54, 652], [-44, 670], [-36, 680], [-36, 700], [-36, 720], [-34, 745], [-30, 756], [-30, 775]], [-35, 797]);
LINES.forkWest = [...fromYard(694), [-96, 716], [-86, 730], [-86, 754], [-76, 772], [-67, 786], [-67, 800], [-67, 843], [-67, 882], [-67, 896], ...forkFrom(904)];
LINES.courtsWest = courtsCut([115, 492], [[90, 506], [72, 528], [72, 556], [72, 564], [72, 606], [72, 644], [72, 682], [72, 700], [90, 722], [102, 738], [102.5, 760]], [100, 790]);
LINES.troughLeft = [...fromYard(874), [-118, 890], [-125, 904], [-125, 920], [-125, 972], [-125, 1020], [-125, 1030], [-120, 1042], [-121, 1060], [-121, 1090], [-121, 1104], [-121, 1140], [-104, 1170], ...yardFrom(1190)];
LINES.lugeEast = [...fromYard(1205), [-62, 1260], [-46, 1290], [-43, 1318], [-43, 1328], [-43, 1384], [-43, 1436], [-43, 1484], [-43, 1500], ...yardFrom(1530)];
// The Sidings (yard gaps, layout/yardgaps.js): kept the last three lines (tests/yardGaps.test.mjs Y1)
LINES.sidings = [...SID_TOP, [-147, 536], [-147, 552], [-147, 566], [-155.5, 579], [-155.5, 587.5], [-155.5, 608.5], [-155.5, 616], ...SID_END];
LINES.frameGap = [...SID_TOP, [-147, 536], [-147, 552], [-147, 566], [-145.5, 578], [-145.5, 587.5], [-145.5, 612], ...SID_END];
LINES.yardCross = [...yardTo(520), [-116, 527], [-122, 536], [-128.5, 543.15], [-137.5, 549.45], [-142.2, 552.75], [-150.5, 558.55], [-154.8, 564], [-155.5, 570], [-155.5, 587.5], [-155.5, 608.5], [-155.5, 616], ...SID_END];

// Lane themes L4: the painted lane lines (layout/lanedress.js LANE_PAINT), sampled every 2 m along their line and
// moved `off` m to the rider's right: { id, theme, colour, width, pts: [[px, pz], ...] }.
const lineAt = (pts, z) => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    if (z >= z0 && z <= z1 && z1 > z0) return x0 + ((x1 - x0) * (z - z0)) / (z1 - z0);
  }
  return null;
};
export const PAINT_PATHS = BARE ? [] : LD.LANE_PAINT.map((p) => {
  const pts = [], n = Math.max(1, Math.ceil((p.z[1] - p.z[0]) / 2));
  for (let i = 0; i <= n; i++) {
    const z = p.z[0] + ((p.z[1] - p.z[0]) * i) / n, x = lineAt(LINES[p.line], z);
    if (x != null) pts.push([x, z]);
  }
  // the offset is across the path (to the rider's right is +px)
  const off = p.off || 0;
  const out = pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
    return [x + (off * tz) / l, z - (off * tx) / l];
  });
  return { id: p.id, line: p.line, theme: p.theme, colour: THEMES[p.theme].hex, width: LD.LANE_PAINT_WIDTH, pts: out };
});

export const SCENERY = {
  ...G.SCENERY,
  billboard: { at: [20, -40], piece: 'title' }, // moved from the Garden to the summit
};

// Trees: today's scatter moved with the Garden, less any that would now stand on the run.
const LIM = M.LIMIT_KEYS;
function limitsLinear(pz) {
  const p = LIM.pz;
  if (pz <= p[0]) return [LIM.left[0], LIM.right[0]];
  for (let i = 1; i < p.length; i++) {
    if (pz <= p[i]) { const t = (pz - p[i - 1]) / (p[i] - p[i - 1]); return [LIM.left[i - 1] + (LIM.left[i] - LIM.left[i - 1]) * t, LIM.right[i - 1] + (LIM.right[i] - LIM.right[i - 1]) * t]; }
  }
  return [LIM.left[p.length - 1], LIM.right[p.length - 1]];
}
const offRun = (t, m = 3) => { const [l, r] = limitsLinear(t.pz); return t.px < l - m || t.px > r + m; };
export const TREES = G.TREES.filter((t) => offRun(t));
export const TALL_TREES = G.TALL_TREES.filter((t) => offRun(t));

// Zone themes Z1 (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, section 5.3): the forests and rocks of the zone
// islands (layout/identity.js), planted by the seeded scatter clear of every feature and line above. A list of its
// own beside TREES (the Garden's), so the Garden's tree tests keep their meaning; render/trees.js and colliders.js
// read both. `solid`: inside the edges (a collider); flank trees and the rock bands are render only.
const ZONE_SCATTER = BARE ? { trees: [], rocks: [], bands: [] } : scatter({ KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, BOXES, STAIRS, RAILS, BONKS, SCENERY_BOXES, TERRAFORM: M.TERRAFORM, LINES, OBJECTS: OBJ, kickerSpan: G.kickerSpan }, ISLANDS, limitsLinear);
export const FOREST = ZONE_SCATTER.trees;
export const ROCKS = ZONE_SCATTER.rocks;
export const ROCK_BANDS = ZONE_SCATTER.bands;
// zone themes Z3b: the rocks that belong to a feature (bigface.js: the Shelf's horns, the rock drop, the rock gap's
// band), placed by hand beside the scatter's (render/rocks.js draws both; colliders.js boxes the solid ones)
export const FEATURE_ROCKS = BARE ? [] : BF.FEATURE_ROCKS;
export const FEATURE_BANDS = BARE ? [] : BF.FEATURE_BANDS;
// round 2 N5 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 6.4): the Shelf's rock face and buttresses (render/rocks.js
// buildCrags; colliders.js boxes the solid ones), and the feature name cards (render/zoneLook.js)
export const CRAGS = BARE ? [] : BF.CRAGS;
export const FEATURE_CARDS = BARE ? [] : BF.FEATURE_CARDS;
