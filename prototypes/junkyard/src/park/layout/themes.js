// Lane themes (junkyard-proto/v2-lanes/FABLE-LANE-THEMES-PLAN.md, stage L0, sections 3 and 5.1). Pure data: read
// by tests/laneIdentity.test.mjs and tools/lane-report.mjs. Nothing in the game reads it yet (stage L1 reads
// STAKE_DECISIONS, stage L4 the colours and words).
//
// The three owner decisions of the plan's section 7 are the first three exports. Each holds the plan's default;
// changing one is a one-line edit here, and the identity test then reports against the new choice.

// ---- Owner decision 1: which lane gets which role. Default A (the plan's 3.1): the yard has the pipe and the luge,
// the main line the big kickers and named gaps, the courts the most rails. Alternative B swaps yard and courts'
// words ({ yard: 'STREET', main: 'AIR', courts: 'FLOW' }) and needs new terrain on the right before it can pass.
export const LANE_ROLES = { yard: 'FLOW', main: 'AIR', courts: 'STREET' };

// ---- Owner decision 2: take away the yard's x1.5 on every trick. Default: yes. Read by stage L1 (src/config.js
// LANE_STAKES), not by anything in L0; kept here so the three decisions live in one place.
export const STAKE_DECISIONS = { removeYardTrickX15: true };

// ---- Owner decision 3: one side convention at every split. Default: the same left / centre / right at the top
// split, in Blocktown and in the Proving flow section. Set SIDE_CONVENTION to null for "colour only": each sub-split
// is then checked against its `colourOnly` theme below (the plan's alternative: in Blocktown, left = today's rails,
// right = the parapet BTQ2 and the gate wall ride BTWR1), or its own `theme` where it has none.
export const SIDE_CONVENTION = { left: 'FLOW', centre: 'AIR', right: 'STREET' };

// ---- The themes. sig: the signature family. Colours are palette names (src/render/palette.js, mainline.js
// RAIL_COLOUR); hex for reference. foil: the family a short sub-split of this theme must not lean on. word / verb /
// icon are for the stage L4 sign and HUD.
export const THEMES = {
  FLOW: { sig: 'TRANS', foil: 'JIB', colour: 'craneYellow', hex: '#F5C518', word: 'FLOW', verb: 'walls', icon: 'arc' },
  AIR: { sig: 'AIR', foil: 'JIB', colour: 'pink', hex: '#FF4FA3', word: 'AIR', verb: 'air', icon: 'wedge' },
  STREET: { sig: 'JIB', foil: 'TRANS', colour: 'cyan', hex: '#1FC7D4', word: 'STREET', verb: 'rails', icon: 'bar' },
};

// ---- The lane window: the stretch where the three lanes are apart (the finale belongs to every lane).
export const LANE_WINDOW = [156, 1620];

// ---- Final targets per theme (the plan's 3.2, met after stages L3b and L5). band: [min, max] share of the lane's
// hits in the window. sigPer100: signature hits per 100 m of pz, at least. per100: all hits per 100 m. big: airs
// off a lip of 3 m or more, [min, max]. railKinds: different rail kinds, at least.
export const THEME_TARGETS = {
  FLOW: { band: { TRANS: [0.35, 1], JIB: [0, 0.30], AIR: [0, 0.42] }, sigPer100: 0.85, per100: [2.2, 2.7], big: [2, 5] },
  AIR: { band: { AIR: [0.62, 1], JIB: [0, 0.28], TRANS: [0, 0.12] }, sigPer100: 1.15, per100: [1.6, 2.0], big: [7, 12] },
  STREET: { band: { JIB: [0.50, 1], AIR: [0, 0.42], TRANS: [0, 0.10] }, sigPer100: 1.25, per100: [2.2, 2.7], big: [2, 5], railKinds: 5 },
};
export const MAX_COSINE = 0.80; // final: between any two of the three lanes, on the window

// ---- The ratchet (the plan's 5.1 table). The test asserts the row of RATCHET_STAGE; each later row is at least as
// strict, so a band can only tighten. Floors are keyed by theme, so a change of LANE_ROLES keeps them meaningful
// (the measured values will then fail until the layout follows; that is the point).
// L0's row is the plan's floor, today's measured values (re-measured at a99dd6a, cluster B1: yard TRANS 26%, main
// AIR 56% and JIB 36%, courts JIB 38% and AIR 59%, the same as the plan's 0bd89f1). One hit lost from a lane's
// signature fails it: re-run tools/lane-report.mjs and fix the drift where the report says it happened.
// The Courts street lane thread raised STREET's floor in L0 and L2 to the rebuilt courts line (44 / 53 / 3 %, five
// rail kinds): JIB at least 50 %, AIR at most 48 %.
export const RATCHET = {
  L0: { band: { FLOW: { TRANS: [0.25, 1] }, AIR: { AIR: [0.55, 1], JIB: [0, 0.37] }, STREET: { JIB: [0.50, 1], AIR: [0, 0.48] } }, maxCosine: 1.00, splits: ['forkLeft'] },
  // L2a (measured after the re-routes that ride clean today): the main line over the Sawblade (X1), Scaffold Alley
  // (X2), The Scoop as TRANS (Y2). Yard TRANS 29%, main AIR 61.5% and JIB 31%, courts JIB 53% and AIR 44% on the rebuilt
  // street lane (floor 50 / 48); cosine at most 0.92 (main ~ courts).
  // Not yet: X4 (the Shell's wall ride YDWR1: its end hop lands into the exit ramp's face and pins the
  // rider on YDD3e, the physics audit's L4), X5 (straight through the gate leaves a 5.1 s gap from BTR1 to BTK0 until
  // the First Flight stair gap, L3a's M1) and X3 (the Courts' stair rail, left to the
  // rebuilt Courts), so the yard and the main line stay below the L2 row.
  // Stage N3 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3, owner's call): the yard's two transfer rails X3 (YDR9) and X4
  // (YDR8) are two JIB hits on the FLOW lane: TRANS 27 % (9 of 33). L2 still asks 33 %.
  L2a: { band: { FLOW: { TRANS: [0.27, 1] }, AIR: { AIR: [0.61, 1], JIB: [0, 0.33] }, STREET: { JIB: [0.50, 1], AIR: [0, 0.48] } }, maxCosine: 1.00, splits: ['forkLeft', 'blockRight', 'mainProving'] },
  L2: { band: { FLOW: { TRANS: [0.33, 1] }, AIR: { AIR: [0.62, 1], JIB: [0, 0.33] }, STREET: { JIB: [0.50, 1], AIR: [0, 0.48] } }, maxCosine: 0.93, splits: ['forkLeft', 'blockRight', 'mainProving', 'provingRight'] },
  L3a: { band: { FLOW: { TRANS: [0.33, 1] }, AIR: { AIR: [0.62, 1], JIB: [0, 0.28] }, STREET: { JIB: [0.50, 1], AIR: [0, 0.42] } }, maxCosine: 0.90, splits: ['forkLeft', 'blockRight', 'mainProving', 'provingRight', 'mainBlock'] },
  L3b: { band: { FLOW: { TRANS: [0.35, 1] }, AIR: { AIR: [0.62, 1], JIB: [0, 0.28] }, STREET: { JIB: [0.50, 1], AIR: [0, 0.42] } }, maxCosine: 0.80, splits: ['forkLeft', 'blockRight', 'mainProving', 'provingRight', 'mainBlock', 'blockLeft', 'provingLeft'] },
};
export const RATCHET_STAGES = ['L0', 'L2a', 'L2', 'L3a', 'L3b'];
export const RATCHET_STAGE = 'L2a';

// ---- Sub-splits (the plan's 3.2, second table): counts, not shares, in each split's own window. `sig`: at least
// this many hits of the theme's signature family; `foil`: at most this many of its foil family (null: no limit).
// `line` is the LINES key ridden (defaults to the split's name). Stage L2 (the plan's X1): the main line takes the
// Sawblade (mainProving), and the pad to the cannon rail, the main line's route before, is the line provingRight.
export const SPLIT_THEMES = {
  blockLeft: { split: 'blocktown', side: 'left', theme: 'FLOW', colourOnly: 'STREET', name: 'The Walls', win: [530, 790], sig: 3, foil: 2 },
  mainBlock: { split: 'blocktown', line: 'main', side: 'centre', theme: 'AIR', name: 'Rooftops', win: [530, 790], sig: 4, foil: 1 },
  blockRight: { split: 'blocktown', side: 'right', theme: 'STREET', colourOnly: 'FLOW', name: 'Scaffold Alley', win: [530, 790], sig: 4, foil: 1 },
  forkLeft: { split: 'fork', side: 'left', theme: 'FLOW', name: 'Last exit to the pipe', win: [826, 970], sig: 2, foil: null },
  provingLeft: { split: 'proving', side: 'left', theme: 'FLOW', name: 'Hip to roller', win: [944, 1082], sig: 1, foil: 1 },
  mainProving: { split: 'proving', line: 'main', side: 'centre', theme: 'AIR', name: 'The Sawblade', win: [990, 1082], sig: 2, foil: 0 },
  provingRight: { split: 'proving', side: 'right', theme: 'STREET', name: 'Pad to cannon rail', win: [944, 1082], sig: 3, foil: null },
};

/** The theme a sub-split must meet: its side's under SIDE_CONVENTION, else its colour-only theme, else its own. */
export const splitTheme = (s) => (SIDE_CONVENTION ? SIDE_CONVENTION[s.side] || s.theme : s.colourOnly || s.theme);

/** The theme of a lane (yard, main, courts). */
export const laneTheme = (lane) => LANE_ROLES[lane];

// ---- Stage L1: the words of each lane's stake (src/config.js LANE_STAKES), for the HUD's lane banner.
export const STAKE_WORDS = { FLOW: 'WALLS x2 · SPEED PAYS', AIR: 'GAPS x2 · BIG AIRS x1.25', STREET: 'RAILS x2 · PRESSES x1.5' };

// ---- Stage L4 (the plan's 3.5, the 3 second rule): every split is sign-posted at least 3 s before its last common
// point, at the speed the main line's autopilot rides there. One convention at every split: left = FLOW (yellow),
// centre = AIR (pink), right = STREET (cyan). `sign`: the SCENERY_BOXES id of the lane sign (kind 'lanesign', drawn
// by src/render/props/mainline.js); `at` the split's last common point; `line` the line ridden to time it; `ways`:
// [theme, side (-1 left, 0 on, 1 right), the HUD's name for that way]. tests/props.test.mjs checks the rule.
export const SPLIT_SIGNS = [
  { split: 'top', name: 'THE SPLIT', sign: 'WR-SPLIT', at: [0, 60], line: 'main',
    ways: [['FLOW', -1, 'THE YARD'], ['AIR', 0, 'MAIN LINE'], ['STREET', 1, 'THE COURTS']] },
  { split: 'blocktown', name: 'BLOCKTOWN', sign: 'LD-BLOCK-L', at: [0, 488], line: 'main',
    ways: [['FLOW', -1, 'THE WALLS'], ['AIR', 0, 'ROOFTOPS'], ['STREET', 1, 'SCAFFOLD ALLEY']] },
  { split: 'fork', name: 'THE FORK', sign: 'WA-SIGN', at: [-30, 826], line: 'main',
    ways: [['FLOW', -1, 'TO THE PIPE'], ['AIR', 0, 'THE KINGS']] },
  { split: 'proving', name: 'THE FLOW SECTION', sign: 'LD-PROVING', at: [-4.5, 944], line: 'main',
    ways: [['FLOW', -1, 'HIP TO ROLLER'], ['AIR', 0, 'THE SAWBLADE'], ['STREET', 1, 'PAD TO CANNON RAIL']] },
];
export const SIGN_LEAD = 3; // s: the 3 second rule
