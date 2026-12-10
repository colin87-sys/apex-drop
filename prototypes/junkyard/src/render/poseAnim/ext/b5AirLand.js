// Animation port, batch B5 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B5): air bodies, the side-flip tuck,
// the prepare-to-land by direction and the deep off-line landings. Read the conventions and the hook API in ./registry.js.
//
//   x.air       at the take-off, after slice 4's `air` pick, only when it showed main (air.idle). Shown while nothing turns
//               and no grab is held (as slice 4's airVariant), all out by the main wind-out (GRAB_OUT) before touchdown.
//                 .jump  jumpstraight, from airRun 0.3 s over its 0.667 s, then held   air >= 0.9, |takeoffEdge| < 0.15
//                 .lean  jumpstraightRight (toe) / jumpstraightLeft (heel) by the edge  air >= 0.9, |takeoffEdge| >= 0.15
//                 .base  airbase (one frame)                                          air >= 1.4
//   x.corkBall  at a cork's / rodeo's first frame, only when slice 4's `cork` showed main (cork.ball): flipcrouchside as a
//               delta on POSES.BALL's forward ball (flipcrouchforward @0.133), mirrored by the spin's sign. Out under a
//               held grab, in the lawn dart and in the wind-out (as flipVariant)
//   x.prepDir   at slice 4's `prep` pick (X.prepNew), only when it showed main (prep.reach); scrubbed 0 to 1 from the pick
//               to touchdown, in over PREP_RAMP, all out 0.2 s before touchdown, at 0.6 of the clip (PREP [ours], T10)
//                 .twist  prepareland2, after a spin of 540 or more (mirrored for a SpinLeft [ours]: its data is
//                         preparelandRight's, 1/6 s later)
//                 .spin   preparelandLeft (SpinLeft, trickSign > 0) / preparelandRight, after a spin under 540
//                 .flip   preparelandFront after a frontflip or a rodeo, preparelandBack after a backflip or a cork [inferred]
//               (all three: nothing turning at the pick [ours])
//   x.landDeep  at `land`, when |landYaw| > LAND_OFF[0] and (HARD or STOMPED, or drop >= 2 m), only when the landing's
//               land.<grp> pick showed main: X.landTab = landLeftDeep (landYaw > 0) / landRightDeep, read by today's
//               off-line landing (its weight, its 0.33 s). A late STOMP re-checks it once.
//
// Data: shredClipData_b5.js (tools/shredders/spec_b5.json). Toe / heel of jumpstraightLeft / Right measured, not named:
// jumpstraightRight takes the hips +0.09 m toward the toes (+X), jumpstraightLeft -0.01 m, so Right = toe.
// No allocation per frame: the per-animator state is one object made at the animator's first B5 event (X._b5).
import { DATA } from '../shredClipData_b5.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth01 = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const DEGR = 180 / Math.PI;
/** (index.js GRAB_OUT, LAND_OFF and variants4.js PREP_RAMP, copied: a batch module may not import index.js; the B5 test
 * checks they are the same) */
export const GRAB_OUT = [0.12, 0.3], LAND_OFF = [0.09, 1.6], PREP_RAMP = 0.2;
/** s: x.air comes in from this air time over AIR_IN; .jump's clip starts at JUMP_AT */
export const AIR_AT = 0.25, AIR_IN = 0.2, JUMP_AT = 0.3;
/** s: the time a held grab takes a B5 air layer out (and gives it back) */
export const GRAB_FADE = 0.08;
/** x.prepDir [ours]: all out OUT[0] s before touchdown, over OUT[1] (not the main GRAB_OUT 0.12 s: the twist spring of
 * prepareland2 / preparelandLeft / Right's 1.2-1.3 rad chest turn kept 0.16-0.18 rad at touchdown, T10 0.05), and its
 * records scaled by SCALE (at 1 preparelandFront's 0.7 rad side came in at J3 18 deg / J5 7 cm; at 0.6 J3 13, J5 3, and
 * every touchdown within 0.04 of main). In over slice 4's PREP_RAMP. Measured in tests/animPortB5.test.mjs */
export const PREP = { OUT: [0.2, 0.3], SCALE: 0.6, RAMP: PREP_RAMP };
/** the clip lengths (s) the records scrub over (clips_summary.txt) */
const LEN = { jump: 0.667, lean: 0.333 };

const R = DATA;
const REC = {
  'x.air.jump': R['x.air.jump'], 'x.air.base': R['x.air.base'],
  'x.prepDir.twist': R['x.prep.twist'], 'x.prepDir.front': R['x.prep.front'], 'x.prepDir.back': R['x.prep.back'],
  'x.prepDir.left': R['x.prep.left'], 'x.prepDir.right': R['x.prep.right'],
};

export const MOVES = {
  'x.air': {
    main: 'x.air.main', mainWeight: 1, over: ['air'],
    subs: [
      { id: 'x.air.jump', weight: 1, when: { air: [0.9, 99], edge: [0, 0.15] }, clips: ['jumpstraight'],
        check: ['xAirLong', 'plain'], shot: { scenario: 'plain', phases: [0.6, 1.2] } },
      { id: 'x.air.lean', weight: 1, when: { air: [0.9, 99], edge: [0.15, 99] }, clips: ['jumpstraightLeft', 'jumpstraightRight'],
        check: ['xAirLean', 'xAirLeanHeel'], shot: { scenario: 'xAirLean', phases: [0.9, 1.4] } },
      { id: 'x.air.base', weight: 1, when: { air: [1.4, 99] }, clips: ['airbase'],
        check: ['xAirLong', 'plain'], shot: { scenario: 'plain', phases: [0.6, 1.2] } },
    ],
  },
  'x.corkBall': {
    main: 'x.corkBall.main', mainWeight: 1, over: ['cork'],
    subs: [
      { id: 'x.corkBall.side', weight: 2, clips: ['flipcrouchside'], check: ['corkPlain', 'corkPopped', 'rodeoPlain'],
        shot: { scenario: 'corkPlain', phases: [0.5, 1.0] } },
    ],
  },
  'x.prepDir': {
    main: 'x.prepDir.main', mainWeight: 1, over: ['prep'],
    subs: [
      { id: 'x.prepDir.twist', weight: 1, when: { after: ['spin'], turning: false, turn: [540, 99999] }, clips: ['prepareland2'],
        check: ['xPrepSpin540', 'xPrepWrcTwist'], shot: { scenario: 'xPrepWrcTwist', phases: [1.4, 1.48] } },
      { id: 'x.prepDir.spin', weight: 1, when: { after: ['spin'], turning: false, turn: [0, 540] }, clips: ['preparelandLeft', 'preparelandRight'],
        check: ['xPrepSpin360', 'xPrepWrcSpin'], shot: { scenario: 'xPrepWrcSpin', phases: [1.4, 1.48] } },
      { id: 'x.prepDir.flip', weight: 1, when: { flipDir: ['front', 'back'], turning: false }, clips: ['preparelandFront', 'preparelandBack'],
        check: ['flip', 'xPrepWrcFront'], shot: { scenario: 'xPrepWrcFront', phases: [1.4, 1.48] } },
    ],
  },
  'x.landDeep': {
    main: 'x.landDeep.main', mainWeight: 1, over: ['land.clean', 'land.stomp', 'land.sloppy'],
    subs: [
      // cut: true, so it does not count as visible (tools/shredders/count_used.py reads the census' `cut`): it fires and
      // sets X.landTab, but index.js mixes the absorb (POSES.LAND / LAND_DEEP at weight 1) over the off-line table for the
      // landing's LAND_IN + hold, which is most of the table's 0.33 s, so on xLandOffDeep / R the pose moves under 0.06
      // (rad or m) from today's. Visible only once that table is read after the absorb (a B0 follow-up, not this batch's)
      { id: 'x.landDeep.deep', weight: 2, clips: ['landLeftDeep', 'landRightDeep'], cut: true, check: ['xLandOffDeep', 'xLandOffDeepR'],
        shot: { scenario: 'xLandOffDeep', phases: [2.95, 3.3] } },
    ],
  },
};

/** the per-animator state (made once, at the first B5 event of an animator) */
const make = () => ({
  air: null, airPhase: 0, toe: true, // x.air: the shown sub's id; .lean's side
  gf: 1, // a held grab's fade (1: no grab)
  last: null, kind: null, spinTurn: 0, spinSign: 1, flipSign: 0, // the air's tricks: the last turning kind, the spin's turn (deg) and sign
  cork: false, corkSign: 1, // x.corkBall shown in this cork / rodeo
  prep: null, prepMir: false, prepL0: 1, prepT: 0, // x.prepDir: its record, mirrored, the air left at its pick, its clock
  prepId: null, deep: false, // x.landDeep picked for this landing
});
const stOf = (X) => X._b5 || (X._b5 = make());

/** the main wind-out before touchdown (index.js outOf) */
const outOf = (s) => (s.airLeft > 0 ? smooth01((s.airLeft - GRAB_OUT[0]) / GRAB_OUT[1]) : 1);
const landGroup = (g) => (g === 'STOMPED' ? 'stomp' : g === 'SKETCHY' || g === 'HARD' ? 'sloppy' : g === 'HOP' ? 'hop' : 'clean');

const _c = { air: 0, edge: 0, kind: null, after: null, turning: false, turn: 0, flipDir: null };
const _f = {}, _m = {};

/** a new air (or a respawn): nothing of the last air's is left */
function reset(S) {
  S.air = null; S.gf = 1; S.last = null; S.kind = null; S.spinTurn = 0; S.spinSign = 1; S.flipSign = 0; S.cork = false;
  S.prep = null; S.prepId = null; S.deep = false;
}
function takeoff(S, X) {
  reset(S);
  if (!X.ownMain('air')) return;
  _c.air = X.airTotal; _c.edge = Math.abs(X.takeoffEdge);
  const v = X.pick('x.air', _c);
  if (v) { S.air = v.id; S.toe = X.takeoffEdge >= 0; }
}

function land(S, X, e) {
  S.deep = false; X.landTab = null;
  const yaw = X.landYaw, g = X.landGrade;
  if (yaw === null || !(Math.abs(yaw) > LAND_OFF[0])) return;
  if (!(g === 'HARD' || g === 'STOMPED' || (e.drop ?? 0) >= 2)) return;
  if (!X.ownMain(`land.${landGroup(g)}`)) return;
  const v = X.pick('x.landDeep', null);
  if (v) { S.deep = true; X.landTab = (yaw > 0 ? R['x.land.deepL'] : R['x.land.deepR']).frames; }
}

export const hooks = {
  event(e, X) {
    const t = e.type;
    if (t === 'takeoff') takeoff(stOf(X), X);
    else if (t === 'land' && !e.rail) land(stOf(X), X, e);
    // a late STOMP (index.js re-picks the landing's group): checked once more, if not already deep
    else if (t === 'stomp' && e.late && e.kind === 'STOMPED' && X.landT < 0.3) { const S = stOf(X); if (!S.deep) land(S, X, e); }
    else if (t === 'respawn') reset(stOf(X));
  },
  air(dt, s, tr, active, X) {
    const S = stOf(X);
    // a held grab takes the air layers out (its reach owns the body), over GRAB_FADE
    S.gf += ((tr.grab || X.held ? 0 : 1) - S.gf) * Math.min(1, dt / GRAB_FADE);
    if (active) {
      S.kind = active;
      if (active === 'spin') { S.spinTurn = Math.max(S.spinTurn, Math.abs(tr.target || 0) * DEGR); S.spinSign = tr.sign || S.spinSign; }
      else if (active === 'flip') S.flipSign = tr.sign || S.flipSign;
      else if (active === 'cork' || active === 'rodeo') S.spinSign = tr.sign || S.spinSign;
    }
    // x.corkBall: picked at the cork's / rodeo's first frame
    if ((active === 'cork' || active === 'rodeo') && S.last !== active) {
      S.cork = false;
      if (X.ownMain('cork')) { _c.kind = active; S.cork = !!X.pick('x.corkBall', _c); S.corkSign = tr.sign || X.trickSign || 1; }
    }
    S.last = active;
    if (S.cork && (active === 'cork' || active === 'rodeo') && !tr.stretch) {
      const w = outOf(s) * S.gf;
      if (w > 0.001) {
        const fr = R['x.cork.side'].frames[0];
        X.addP(S.corkSign > 0 ? fr : X.mirror(fr, _f), w);
        X.shown('x.corkBall.side', w);
      }
    }
    // x.air: while nothing turns and no grab is held
    if (S.air && !active) {
      const w = smooth01((X.airRun - AIR_AT) / AIR_IN) * outOf(s) * S.gf;
      if (w > 0.001) {
        let fr;
        if (S.air === 'x.air.lean') fr = X.sample(S.toe ? R['x.air.jumpR'] : R['x.air.jumpL'], (X.airRun - JUMP_AT) / LEN.lean, _f);
        else if (S.air === 'x.air.jump') fr = X.sample(REC['x.air.jump'], (X.airRun - JUMP_AT) / LEN.jump, _f);
        else fr = REC['x.air.base'].frames[0];
        X.addP(fr, w);
        X.shown(S.air, w);
      }
    }
  },
  prep(dt, s, tr, left, X) {
    const S = stOf(X);
    if (X.prepNew) {
      S.prep = null; S.prepId = null;
      if (X.ownMain('prep')) {
        const turning = !!(tr.active && tr.active !== 'shifty');
        _c.after = S.kind; _c.turning = turning; _c.turn = S.kind === 'spin' ? S.spinTurn : 0;
        _c.flipDir = S.kind === 'rodeo' || (S.kind === 'flip' && S.flipSign > 0) ? 'front' : S.kind === 'cork' || (S.kind === 'flip' && S.flipSign < 0) ? 'back' : null;
        const v = X.pick('x.prepDir', _c);
        if (v) {
          S.prepId = v.id; S.prepT = 0; S.prepL0 = Math.max(left, 1e-3); S.prepMir = false;
          if (v.id === 'x.prepDir.spin') S.prep = S.spinSign > 0 ? REC['x.prepDir.left'] : REC['x.prepDir.right'];
          else if (v.id === 'x.prepDir.twist') { S.prep = REC['x.prepDir.twist']; S.prepMir = S.spinSign > 0; }
          else S.prep = _c.flipDir === 'front' ? REC['x.prepDir.front'] : REC['x.prepDir.back'];
        }
      }
    }
    if (!S.prep || !(left > 0)) return;
    S.prepT += dt;
    const w = smooth01(S.prepT / PREP.RAMP) * (s.airLeft > 0 ? smooth01((s.airLeft - PREP.OUT[0]) / PREP.OUT[1]) : 1) * S.gf * PREP.SCALE;
    if (w <= 0.001) return;
    let fr = X.sample(S.prep, 1 - left / S.prepL0, _f);
    if (S.prepMir) fr = X.mirror(fr, _m);
    X.addP(fr, w);
    X.shown(S.prepId, w);
  },
  land(dt, s, X) {
    const S = X._b5;
    if (!S || !S.deep || X.landYaw === null) return;
    const w = smooth01((Math.abs(X.landYaw) - LAND_OFF[0]) / (LAND_OFF[1] - LAND_OFF[0])) * (1 - smooth01((X.landT - 0.33) / 0.3));
    if (w > 0.001) X.shown('x.landDeep.deep', w);
  },
};

export default { moves: MOVES, hooks };
