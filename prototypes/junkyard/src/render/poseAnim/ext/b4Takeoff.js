// Animation port, batch B4 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B4): the wind-up by side, the
// turning take-offs and the board pops, 12 Shredders clips. Read the conventions and the hook API in ./registry.js first.
//
//   x.wind     the wind-up into a kicker's lip (prepareleft / prepareright), picked when today's wind-up starts (index.js
//              `lean > 0 && !windWas`) and only if slice 4's `windup` showed main; scrubbed by today's lean, in place of
//              today's counter-twist (X.windScale = 0).
//   x.popTurn  a spin thrown at the lip (takeoffleft / right, takeoffLeftFull / takeoffrightfull), picked at the first
//              spin frame when that is under SPIN_AT s after the take-off and slice 4's `takeoff.pop` showed main; played
//              over popT up to POP_T s, on top of today's throw: only the clip's hip drop and a share of its twist.
//   x.popBoard the board's own pop (boardTakeoffLeft / Right, jumpBoardFB, boardTakeoffFB) at a pop with no spin within
//              SPIN_AT s, only if `takeoff.pop` showed main.
//
// Dropped: jumpBoardLR and boardTakeoffLR (the plan's `.twist` / `.twist2`, a board twisted at a shifty started within
// 0.35 s of the take-off). No input starts a shifty that early: the sim makes one only from a flick against a committed
// yaw sign once nothing turns (tricks.js startFill / committed), so a spin must start and be checked first; the earliest
// measured over BFS1, CRK0 and BFS2 with every flick timing was 0.45 s after the take-off. They could never be shown.
//
// Sides (registry.js, Toe/heel). The wind: X.windSign is sign(set.lean), the same sign as the carve's edge, so > 0 = toe.
// Measured (tools/shredders/spec_b4.json, against preparestraight @0): the two prepare clips lean toe-ward alike (hipX
// within 6 cm, prepareright the more toe-ward by 3 to 6 cm; bend and lean within 0.12 rad), so the hips do not tell them
// apart. What does is the counter-wind: prepareleft turns the hips and chest one way (yaw -0.53 to -0.89, twist -0.14 to
// -0.26), prepareright the other (yaw +0.15 to +0.37), and today's wind-up winds `twist -= windSign * WIND_TWIST`: so the
// toe side (windSign > 0) plays prepareleft (the wind before Shredders' takeoffleft, our trickSign > 0 = SpinLeft) and the
// heel side prepareright [measured; visual gate]. The board pop's side clips: boardTakeoffRight's hips sit toe-ward of
// boardTakeoffLeft's (hipX +3.6, +3.4, +1.3 cm over the clip), so `.board` plays boardTakeoffRight on a toe take-off edge
// (X.takeoffEdge >= EDGE) and boardTakeoffLeft on a heel one [measured; only their board channels are played].
//
// No allocation per frame: the per-animator state is made once (a WeakMap on X), the frame scratch is module level.
import { DATA as D } from '../shredClipData_b4.js';

/** x.wind: the hips' turn and the sideways bend's share (prepareleft's yaw -0.89 and side -0.62 at full lean: on PR 244's
 * rigged riders the feet left the bindings 2.1 to 2.3 cm more than today's at that; tools/variants/rigged-check.mjs) [ours] */
export const WIND_K = { yaw: 0.75, side: 0.75 };
/** the take-off edge that picks a side (registry.js: |X.takeoffEdge| >= 0.15) */
export const EDGE = 0.15;
/** a spin started under this long after the take-off is thrown at the lip: x.popTurn's (B3's x.spinEnter has the rest) */
export const SPIN_AT = 0.25;
/** x.popTurn: its clip runs over popT 0..POP_T s (Shredders' take-off clips are 0.33 s; takeoffLeftFull's 0.17 s over the same) */
export const POP_T = 0.33;
/** x.popTurn: in over TURN_IN s from the spin's first frame, held to POP_T, out over TURN_OUT s after it; its twist (the
 * throw) out over TWIST_OUT s ending at POP_T, so the chest at POP_T is today's (PLAN_REV B4: within 0.2 rad) [ours] */
export const TURN_IN = 0.15, TURN_OUT = 0.15, TWIST_OUT = 0.15;
/** x.popTurn: the channels' shares. Shredders' take-off starts from its crouch, ours is the ollie's top by then: hipY x 0.3.
 * Its twist x 0.3 on top of today's throw (THROW). Its yaw, side bend and hands are left out: any share of them lifted the
 * natural J5 of spin540 at 60 fps (3.41 to 3.6 and more) or its J6 at 30 fps by more than 2%, the hands fighting the
 * grab's reach at 0.30 s; in place of the throw (THROW false) the same [measured; ours] */
export const TURN_K = { hipY: 0.3, yaw: 0, twist: 0.3, side: 0, hLx: 0, hLy: 0, hLz: 0, hRx: 0, hRy: 0, hRz: 0 };
const THROW = true;
/** x.popBoard: from popT BOARD_AT s (after the pop's own leg extension, which turns the knees fastest), the clip's own
 * length played this many times slower, in over BOARD_IN s, out over BOARD_OUT s after its end; a spin starting in it
 * (within SPIN_AT s) cuts it over BOARD_CUT s [ours] */
export const BOARD_AT = 0.1, BOARD_SLOW = 1.5, BOARD_IN = 0.12, BOARD_OUT = 0.15, BOARD_CUT = 0.08;
/** x.popBoard: the board channels' share (the clips' board swings 1.2 rad in 0.2 s; J16, the nose <= 8 cm a frame) [ours] */
export const BOARD_K = { bPitch: 0.5, bYaw: 0.5, bRoll: 0.5, bX: 0.5, bY: 0.5, bZ: 0.5 };
const DEGR = 180 / Math.PI;

// (check: tools/variants/rigged-check.mjs's scenarios for the sub, where it shows at vseed 1; shot: extShots.mjs's)
const sub = (id, weight, when, clips, extra) => ({ id, weight, when, clips, ...extra });
const MOVES = {
  'x.wind': {
    main: 'x.wind.main', mainWeight: 1, over: ['windup'],
    subs: [
      sub('x.wind.toe', 2, { side: 1 }, ['prepareleft'], { rec: 'prepareleft', check: ['xWindToe'], shot: { scenario: 'xWindToe', phases: ['pop'] }, src: 'prepareleft n:3 against preparestraight @0 (our wind-up pose); scrubbed by the lean; yaw and side x 0.75 [data; scale ours]' }),
      sub('x.wind.heel', 2, { side: -1 }, ['prepareright'], { rec: 'prepareright', check: ['xWindHeel'], shot: { scenario: 'xWindHeel', phases: ['pop'] }, src: 'prepareright n:3 against preparestraight @0; scrubbed by the lean; yaw and side x 0.75 [data; scale ours]' }),
    ],
  },
  'x.popTurn': {
    main: 'x.popTurn.main', mainWeight: 1, over: ['takeoff.pop', 'x.spinEnter'],
    subs: [
      sub('x.popTurn.turn', 2, { turn: [0, 540], dir: false }, ['takeoffleft', 'takeoffright'],
        { rec: { L: 'takeoffleft', R: 'takeoffright' }, check: ['xPopSpinLip', 'xPopSpinLipR'], shot: { scenario: 'xPopSpinLip', phases: ['pop', 'spin'] }, src: 'takeoffleft / takeoffright n:4 against olly @0.333 (our pop), hipY x 0.3, twist x 0.3 over the throw [data; scale ours]' }),
      sub('x.popTurn.full', 2, { any: [{ turn: [540, 1e9] }, { dir: true }] }, ['takeoffLeftFull', 'takeoffrightfull'],
        { rec: { L: 'takeoffLeftFull', R: 'takeoffrightfull' }, check: ['spin540', 'xPopSpin540R'], shot: { scenario: 'spin540', phases: ['pop', 'spin'] }, src: 'takeoffLeftFull n:3 / takeoffrightfull n:4 against olly @0.333, over 0.33 s, hipY x 0.3, twist x 0.3 over the throw [data; time and scale ours]' }),
    ],
  },
  'x.popBoard': {
    main: 'x.popBoard.main', mainWeight: 1, over: ['takeoff.pop', 'x.popTurn'],
    subs: [
      sub('x.popBoard.board', 1, { edge: [EDGE, 9] }, ['boardTakeoffLeft', 'boardTakeoffRight'],
        { rec: { toe: 'boardTakeoffRight', heel: 'boardTakeoffLeft' }, check: ['perfectPop'], shot: { scenario: 'perfectPop', phases: ['pop'] }, src: 'boardTakeoffLeft / Right n:4 against olly @0.333, board channels x 0.5 [data; scale ours]' }),
      sub('x.popBoard.snap', 1, { edge: [0, EDGE] }, ['jumpBoardFB'], { rec: 'jumpBoardFB', check: ['perfectPop'], shot: { scenario: 'perfectPop', phases: ['pop'] }, src: 'jumpBoardFB n:3, board channels x 0.5 [data; scale ours]' }),
      sub('x.popBoard.snap2', 1, { edge: [0, EDGE] }, ['boardTakeoffFB'], { rec: 'boardTakeoffFB', check: ['perfectPop'], shot: { scenario: 'perfectPop', phases: ['pop'] }, src: 'boardTakeoffFB n:3 (within 1.5 cm of jumpBoardFB), board channels x 0.5 [data; scale ours]' }),
    ],
  },
};

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth01 = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const ST = new WeakMap();
const state = (X) => {
  let st = ST.get(X);
  if (!st) {
    st = { wind: null, windRec: null, popOk: false, popKind: false, setDir: false, railAt: -9,
      turn: null, turnRec: null, turnAt: 9, turnOff: 9, turnPicked: false, board: null, boardRec: null, cutAt: 9 };
    ST.set(X, st);
  }
  return st;
};
const _k = {};
/** the frame `f` with the channels K names times their share, into the scratch (the rest as they are) */
const scaled = (f, K) => { for (const n in _k) if (!(n in f)) delete _k[n]; for (const n in f) _k[n] = n in K ? f[n] * K[n] : f[n]; return _k; };

function event(e, X) {
  const st = state(X);
  if (e.type === 'respawn') { st.wind = st.turn = st.board = null; st.turnPicked = false; st.popOk = false; st.railAt = -9; return; }
  if (e.type !== 'takeoff') return;
  st.turn = st.board = null; st.turnPicked = false; st.cutAt = 9;
  st.setDir = !!(e.set && e.set.dir);
  // (index.js take4: `takeoff.pop` is picked unless a push or off a rail, so its last pick is this air's)
  const offRail = X.time - st.railAt < 0.1;
  st.popOk = e.kind !== 'push' && !offRail && X.ownMain('takeoff.pop');
  st.popKind = e.kind === 'pop' || e.kind === 'perfect-pop';
  if (st.popOk && st.popKind) {
    const v = X.pick('x.popBoard', { edge: Math.abs(X.takeoffEdge) });
    if (v) { st.board = v; st.boardRec = typeof v.rec === 'string' ? D[v.rec] : D[X.takeoffEdge >= 0 ? v.rec.toe : v.rec.heel]; }
  }
}

function rail(dt, s, X) { state(X).railAt = X.time; }

function wind(dt, s, X) {
  const st = state(X);
  if (X.windStart) {
    st.wind = X.ownMain('windup') ? X.pick('x.wind', { side: X.windSign > 0 ? 1 : -1 }) : null;
    st.windRec = st.wind ? D[st.wind.rec] : null;
    X.windScale = st.wind ? 0 : 1;
  }
  const lean = X.windLean;
  if (!st.wind || !(lean > 0)) return;
  X.windScale = 0;
  X.addP(scaled(X.sample(st.windRec, lean), WIND_K), lean);
  X.shown(st.wind.id, lean);
}

function pop(dt, s, tr, X) {
  const st = state(X), p = X.popT;
  const spin = tr.active === 'spin';
  // x.popTurn: decided once, at this air's first spin frame
  if (spin && X.spinFirst && !st.turnPicked) {
    st.turnPicked = true;
    if (st.popOk && X.spinAfterTakeoff < SPIN_AT && p < SPIN_AT) {
      const v = X.pick('x.popTurn', { turn: (tr.target || 0) * DEGR, dir: st.setDir });
      if (v) { st.turn = v; st.turnAt = p; st.turnOff = 9; st.turnRec = D[(tr.sign || X.trickSign) > 0 ? v.rec.L : v.rec.R]; }
    }
  }
  // a spin started within SPIN_AT s cuts the board pop: the turn owns the take-off (x.popTurn)
  if (spin && st.board && p < SPIN_AT && st.cutAt > 8) st.cutAt = p;
  if (st.turn) {
    // (a grab shown hands the arms to its reach: out from there, over TURN_OUT s)
    if (X.held && st.turnOff > 8) st.turnOff = p;
    const w = smooth01((p - st.turnAt) / TURN_IN) * (1 - smooth01((p - Math.min(POP_T, st.turnOff)) / TURN_OUT));
    // (THROW: today's throw kept)
    if (p < POP_T && !THROW) X.throwScale = 0;
    if (w > 0) {
      const f = scaled(X.sample(st.turnRec, p / POP_T), TURN_K);
      if ('twist' in f) f.twist *= 1 - smooth01((p - (POP_T - TWIST_OUT)) / TWIST_OUT);
      X.addP(f, w); X.shown(st.turn.id, w);
    } else if (p >= POP_T) st.turn = null;
  }
  if (st.board) {
    const len = (st.boardRec.at === 'n:4' ? 0.3333 : 0.2) * BOARD_SLOW;
    const u = p - BOARD_AT;
    let w = smooth01(u / BOARD_IN) * (1 - smooth01((u - len) / BOARD_OUT));
    if (st.cutAt < 9) w *= 1 - smooth01((p - st.cutAt) / BOARD_CUT);
    if (w > 0) { X.addP(scaled(X.sample(st.boardRec, u / len), BOARD_K), w); X.shown(st.board.id, w); }
    else if (u > len || st.cutAt < 9) st.board = null;
  }
}

export default { moves: MOVES, hooks: { event, rail, wind, pop } };
