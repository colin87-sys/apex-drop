// Glacier park's target layer (fun-research/TARGET_LAYER_PLAN.md v2, section 3.1). Pure data: no imports.
//
// Glacier's run lines come from recorded tracks and cross most kickers at an angle; the owner chose to leave them
// (an arc rewards lining up square). So every arc here is fitted to the SQUARE flight off its kicker (`fit: 'square'`:
// a straight approach on the kicker's own heading) and proved four ways (tools/fit-targets.mjs, tests/targets.test.mjs):
// the square flight collects 5 of 5 from the centre, 1 m to each side and run-ins of 20 and 50 m; a PERFECT POP arc
// is missed by the no-pop and plain-pop flights; a steered ride that leaves its run line 130 m above the jump and
// lines up square collects 5 of 5; what the autopilot's own line ride collects is reported (3 of the 10: MK1 and MJ18
// with a PERFECT POP, LK18 with none).
//
// Refitted on the feel pass (world clock, speed kept on clean landings, branch claude/project-thread-7p3xxf): the
// square flights and the line rides read the same as the plan's measures to the token, so no point moved.
// Refitted again on the merge of the integration branch (claude/project-thread-ovek33), whose run-in governor no
// longer brakes a fast rider (S6, PLAY.gov { brake: false, cap: 1.35 }): GL-A2 (LK18: the 50 m run-in now leaves the
// lip at 16.5 m/s, not 13.5) and GL-A6 (MJ8: the steered ride from line B) moved by up to 1 m to sit between the
// flights, so all of them collect 5 of 5 again; the others did not move.
//
// px across (+ right), pz down the map; an arc's points are [px, pz, h], h the height of the rider's centre (feet +
// 0.9 m) over the snow. `lines`: the run lines whose ride passes the kicker (the density rule, plan 3.0).
const arc = (id, name, via, pts, o = {}) => ({ id, verb: 'scrap', name, via, pts, at: pts[0], phase: 'flight', fit: 'square', ...o });

export const ARCS = [
  // line E: MK1 (PERFECT POP: the longest air on any ridden line, 3.2 s, 61 m), LK18, LK61 (its last jump)
  arc('GL-A1', 'First Light', 'MK1', [[275.9, 569.7, 10.8], [275, 572.8, 11.6], [274.1, 575.8, 11.8], [273.2, 578.9, 12], [272.3, 582, 12.5]], { tier: 'gold', lines: ['E'] }),
  arc('GL-A2', 'Second Wind', 'LK18', [[167, 1245.6, 4], [167, 1248, 5.4], [167, 1250.4, 6.4], [167, 1252.8, 6.5], [167, 1255.2, 5.9]], { lines: ['E'] }),
  arc('GL-A3', 'Home Stretch', 'LK61', [[5.5, 1509.1, 4.2], [6.9, 1511.5, 5.1], [8.2, 1513.9, 5.4], [9.6, 1516.4, 5.1], [11, 1518.8, 4.1]], { lines: ['E'] }),
  // line A (ride arcs only: line A already has three gaps that need a PERFECT POP)
  arc('GL-A4', 'Side Table', 'MJ16', [[90, 654.4, 7.5], [88.4, 656.2, 7.8], [86.9, 658, 7.7], [85.3, 659.8, 7.1], [83.7, 661.6, 6]], { lines: ['A'] }),
  arc('GL-A5', 'Stepping Stone', 'LK10', [[-29, 1079.6, 4.2], [-28.2, 1082.2, 5.3], [-27.3, 1084.9, 5.6], [-26.5, 1087.6, 5.3], [-25.6, 1090.3, 4.2]], { lines: ['A'] }),
  // lines B and sbx: MJ8 (the first boardercross jump), MJ18 (PERFECT POP: a step-down where the ride hugs the slope)
  arc('GL-A6', 'Gate Crasher', 'MJ8', [[84.7, 516.8, 6], [85.2, 519.6, 6.1], [85.6, 522.3, 5.6], [86.1, 525.1, 4.7], [86.6, 527.9, 3.5]], { lines: ['B', 'sbx'] }),
  arc('GL-A7', 'Cross Wind', 'MJ18', [[-184, 667.5, 9], [-186, 670, 11.1], [-188, 672.6, 12.7], [-189.9, 675.1, 13.8], [-191.9, 677.6, 14.3]], { tier: 'gold', lines: ['B', 'sbx'] }),
  // lines C and fall: MJ19 (flies left across the hill, 81 degrees off the fall line), LJ4 (PERFECT POP: the lower
  // park's largest jump), LJ11 (the easy one of the two side by side; LJ12 beside it carried HARD WAY until the merge: see GL-G7)
  arc('GL-A8', 'Hard Left', 'MJ19', [[-1, 690.1, 4.9], [-3.8, 690.5, 5], [-6.6, 691, 4.9], [-9.3, 691.4, 5], [-12.1, 691.8, 4.8]], { lines: ['C', 'fall'] }),
  arc('GL-A9', 'Big Dipper', 'LJ4', [[-187.7, 1115.8, 9.5], [-187, 1118.9, 9.9], [-186.4, 1122.1, 10], [-185.7, 1125.2, 10.7], [-185, 1128.3, 12.1]], { tier: 'gold', lines: ['C'] }),
  arc('GL-A10', 'Easy Street', 'LJ11', [[-123.3, 1440.3, 6.2], [-121.2, 1442.7, 6.4], [-119.1, 1445.2, 5.8], [-117, 1447.6, 4.6], [-114.9, 1450, 3.8]], { lines: ['fall'] }),
];

// Named gaps of the `reach` form (plan 2.4): the take-off from `from`, landed on snow `reach` m or more past the lip
// along the kicker's heading and within `side` m (TARGETS.GAP_GUIDE.SIDE) of its axis. `mark` is the landing of the
// flight the gap asks for (the guide's end and the chevron ring). `needs`: the pop that clears it from a square
// approach (the no-pop and plain-pop flights land short: tests/targets.test.mjs). Shredders' Glacier gap 2 (off MK18,
// 61 m) is parked: it needs about 23 m/s at the lip, the line gives 11.
export const TARGET_GAPS = [
  // (on MK2 since the merge of the integration branch: its run-in governor no longer brakes a fast rider (S6), so off UK1 a
  // plain pop from a 50 m run-in flew 54.7 m, past the PERFECT POP from 20 m (54.6): no reach told them apart. MK2 is
  // the next jump down line D, same design speed: plain 33.9 to 34.6 m, PERFECT POP 46.2 to 48.0 m)
  { id: 'GL-G1', label: 'TRAPDOOR', from: 'MK2', reach: 40, mark: [-267.6, 536.2], points: 1500, zone: 'UPPER', needs: 'gold' },
  { id: 'GL-G2', label: 'PEAK FREIGHT', from: 'MK7', reach: 49, mark: [207.7, 833.0], points: 1000, zone: 'MID', needs: 'plain' },
  { id: 'GL-G3', label: 'LONG SHADOW', from: 'LK22', reach: 45, mark: [-17.2, 1277.2], points: 1500, zone: 'LOWER', needs: 'gold' },
  { id: 'GL-G4', label: 'CLEAR NINE', from: 'MJ9', reach: 40, mark: [140.5, 606.7], points: 1200, zone: 'UPPER', needs: 'gold' },
  { id: 'GL-G5', label: 'KNUCKLE DUSTER', from: 'MK20', reach: 30, mark: [97.0, 874.7], points: 800, zone: 'MID', needs: 'gold' },
  { id: 'GL-G6', label: 'DOGLEG', from: 'LJ5', reach: 30, mark: [-97.6, 1192.5], points: 800, zone: 'LOWER', needs: 'gold' },
  // (on LK53 since the merge of the integration branch: off LJ12 every square flight now locks onto LR54 at the lip, a
  // 0.02 s hop, so nothing reached 23 m. LK53 is 67 m across the lower park on lines main, A, C and D: no pop and plain
  // 13.5 to 14.5 m, PERFECT POP 40.0 to 43.2 m)
  { id: 'GL-G7', label: 'HARD WAY', from: 'LK53', reach: 27, mark: [-60.3, 1454.5], points: 800, zone: 'LOWER', needs: 'gold' },
];

// The hidden target (plan 3.1): Shredders' own snowman spot, a knoll above a 27 m drop between lines A and C.
export const HIDDEN = [
  { id: 'GL-H1', name: 'The Lookout', kind: 'snowman', at: [-76.3, 1176.0] },
];

// The thread-through line (plan 3.1, step B5): the boardercross course's 14 gates in GATE_ORDER, each a step crossed
// between its two poles. The poles are the map's own (layout/glacier/build.js); the gates' segments are read from
// them where the line is resolved (src/sim/targets.js), so they are not copied here. `gates: 'sbx'` names the course.
export const THREAD_LINES = [
  { id: 'GL-L1', label: 'CROSS CLEAN', gates: 'sbx' },
];

export const DIAMOND_RUNS = [];
