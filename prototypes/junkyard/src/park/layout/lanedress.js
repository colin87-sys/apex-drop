// Lane dressing (junkyard-proto/v2-lanes/FABLE-LANE-THEMES-PLAN.md, stage L4, items R1 and F1): the lane signs at the
// sub-splits and the painted lane lines that lead from each sign to each way's first feature. The top split's sign
// (WR-SPLIT, mast.js) and the Fork's (WA-SIGN, fork.js) stay in their zone files, re-made as lane signs. Pure data.
//
// One convention at every split (src/park/layout/themes.js SIDE_CONVENTION): left = FLOW in crane yellow, centre =
// AIR in pink, right = STREET in cyan. A lane sign ('lanesign') is an overhead board on two posts: one panel per way
// (2.6 m each, from 3.0 to 4.8 m above the snow), each with the theme's icon and word and an arrow
// (src/render/props/mainline.js laneSign(), src/park/colliders.js).
const THREE_WAYS = [['FLOW', -1], ['AIR', 0], ['STREET', 1]];
const sign = (id, name, c, panels) => ({ id, name, kind: 'lanesign', c, sx: panels.length * 2.6, sz: 0.3, H: 3.2, panels });

export const SCENERY_BOXES = [
  // Blocktown (the plan's 3.5): two boards beside Sister Three's lip, 3 s before the Crossroads kicker CRK0
  sign('LD-BLOCK-L', 'Blocktown lane sign, left', [-14, 428], THREE_WAYS),
  sign('LD-BLOCK-R', 'Blocktown lane sign, right', [14, 428], THREE_WAYS),
  // the Proving flow section: on the plaza's left edge beside the line, 3 s before the split at (-4.5, 944)
  sign('LD-PROVING', 'Flow section lane sign', [-22, 900], THREE_WAYS),
];

// The painted lane lines: along a line's points from z[0] to z[1], `off` m to the rider's right (so lines that share
// their first metres run side by side), in the theme's colour. src/park/layout/index.js turns them into PAINT_PATHS.
export const LANE_PAINT = [
  // the top split: from the crest bar's end to the Tee, then from the Tee to each lane's first feature
  { id: 'LP-TOP-Y1', line: 'yard', theme: 'FLOW', z: [37, 46] },
  { id: 'LP-TOP-M1', line: 'main', theme: 'AIR', z: [37, 46] },
  { id: 'LP-TOP-C1', line: 'courts', theme: 'STREET', z: [37, 46] },
  { id: 'LP-TOP-Y2', line: 'yard', theme: 'FLOW', z: [58, 93] },
  { id: 'LP-TOP-M2', line: 'main', theme: 'AIR', z: [58, 66] },
  { id: 'LP-TOP-C2', line: 'courts', theme: 'STREET', z: [58, 92] },
  // Blocktown: from the Crossroads kicker's landing to the parapet, the First Flight and the sub-lane bar
  { id: 'LP-BT-L', line: 'blockLeft', theme: 'FLOW', z: [492, 507], off: -0.8 },
  { id: 'LP-BT-M', line: 'main', theme: 'AIR', z: [492, 532] },
  { id: 'LP-BT-R', line: 'blockRight', theme: 'STREET', z: [492, 553], off: 0.8 },
  // the Fork: side by side to the split at (-30, 826), then the pipe's way to the spine FKB6
  { id: 'LP-FK-L', line: 'forkLeft', theme: 'FLOW', z: [790, 824], off: -0.9 },
  { id: 'LP-FK-L2', line: 'forkLeft', theme: 'FLOW', z: [838, 880] },
  { id: 'LP-FK-M', line: 'main', theme: 'AIR', z: [790, 824], off: 0.9 },
  // the Proving flow section: to the hip PLK1, the Sawblade PLK5 and the cannon rail PLR2
  { id: 'LP-PR-L', line: 'provingLeft', theme: 'FLOW', z: [948, 990], off: -0.9 },
  { id: 'LP-PR-M', line: 'main', theme: 'AIR', z: [948, 1001] },
  { id: 'LP-PR-R', line: 'provingRight', theme: 'STREET', z: [948, 964], off: 0.9 },
];
export const LANE_PAINT_WIDTH = 0.4; // m
