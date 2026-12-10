// Animation port, batch B2 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B2): Shredders' front and back
// shifty bodies over today's shifty. Read the conventions and the hook API in ./registry.js first.
//
// Move x.shifty, picked on the shifty's first frame, only when slice 4's `shifty` showed its main branch (shifty.std).
// Subs, exclusive by the way the board turns (weights 2, main 1):
//   x.shifty.fs  fsshiftyprepare, fsshifty, fsshiftyleft, fsshiftyright, as recorded
//   x.shifty.bs  bsshiftyprepare, bsshifty, bsshiftyleft, bsshiftyright, mirrored (clipSample.mirror; they are FS data:
//                in the grab frame the bs* records equal the fs* ones, PLAN_REV.md 4.3 twins)
// Side, measured (tests/animPortB2.test.mjs): fsshifty's own board turn is bYaw -1.35 rad from airbase, and a negative
// bYaw swings the nose (-Z) toward +X, the toes. So FS (the nose toe-side) plays when the sim's twist is negative
// (sign(trick.shifty) < 0: the plan's inferred "> 0" flipped, as its note allows), BS when it is positive.
// Inside the sub (no extra picks): the prepare over the sim twist's rise (phase |sh| / peak), then the loop from the
// peak, with the shown weight |sh| / SHIFTY4.AMP times the shifty's own wind-out (X.shiftyK). From the peak the
// take-off side's end comes in over its clip (0.167 s): toe when X.takeoffEdge >= 0.15, heel when <= -0.15, otherwise
// seeded by the animator's clock at the shifty's start. Measured: in the FS frame `fsshiftyright` (side -0.23) leans the
// chest toward +X (toe) and `fsshiftyleft` (side +0.26) toward the heel; a mirror swaps them.
// The board's turn stays today's (sh x SHIFTY4.BOARD, |bYaw| <= 1.03 rad, the plan's clamp at today's peak) and the
// clip gives the rest of the body and board: X.shiftyScale = 1 - the sub's weight while it owns the shifty.
//
// Scales and choices [ours]:
// - The records carry no bYaw (spec_b2.json `channels`). Any board yaw over ~0.9 rad folds our legs to the solver's
//   floor (hips to feet 0.352 m), today's shifty.std at its peak included, so a legs fit with the clip's bYaw cut every
//   record for today's own board turn; without it fit_ext keeps every record at scale 1 (shredClipFit_b2.js). The board's
//   turn is today's, which the plan's 1.03 rad clamp made it anyway (the clip's turn is 1.35 rad).
// - BODY 0.6: every record channel times this (the plan's start: fsshifty's chest is 1.06 rad off airbase, 61 deg).
//   Kept at 0.6: at 0.7 (with YAW_REL and ROLL_REL below) J3 (a bone turned in a frame) reads 15.2 deg on xShiftySlow
//   vseed 6 (BS) against its 15 (0.6: main's 13.3); 0.8: 15.4.
// - YAW_REL 0.5 (the hips' turn) and ROLL_REL 0.5 (the board's roll): see their notes.
// - The *tweak records (fsshiftytweak, fsshiftytweakleft, fsshiftytweakright and the three bs* ones) are not ported:
//   their trigger (the sim's twist still above half its peak 0.35 s after the start) never holds on the main branch,
//   whose twist is all over in 0.367 s and under half its peak from 0.32 s (only slice 4's shifty.slow holds it).
// - B4's pop-time shifty (x.popBoard's LR subs) owns a shifty that starts under 0.35 s after the take-off for its first
//   0.2 s: when x.popBoard did not show main, this sub comes in from 0.2 s to 0.3 s after the start.
import { DATA } from '../shredClipData_b2.js';
import { FIT } from '../shredClipFit_b2.js';
import { SHIFTY4 } from '../variants4.js';

/** [ours] the record channels' scale (PLAN_REV.md B2: 0.6 to start) */
export const BODY = 0.6;
/** [ours] the hips' turn (yaw) at this share of BODY: the board's turn against the hips stays within 0.15 rad of today's
 * at the twist's peak (PLAN_REV.md B2's test; fsshiftyright's yaw is -0.48 rad off airbase, 0.29 at BODY: 0.20 off) */
export const YAW_REL = 0.5;
/** [ours] the board's roll (bRoll) at this share of BODY: fsshifty rolls the board 0.68 rad off airbase (0.41 at BODY),
 * which flips the folded knee 15.5 to 15.9 deg in a frame (J3, limit 15) on xShiftyToe / xShiftySlow / xShiftySwitch;
 * at half that J3 is main's 13.3 */
export const ROLL_REL = 0.5;
/** [ours] the board's turn kept at today's peak (SHIFTY4.BOARD x SHIFTY4.AMP = 1.035 rad), PLAN_REV.md B2 */
export const BYAW_MAX = 1.03;
/** s: the side end's ramp (fsshiftyleft / right's length) */
export const END_IN = 0.167;
/** |takeoffEdge| from which the side is the edge's (PLAN_REV.md 3.4) */
export const EDGE_SIDE = 0.15;
/** B4 hand-over: a shifty starting this soon after the take-off is B4's for its first POP_OWN s (then in over POP_IN s) */
export const POP_SHIFTY = 0.35, POP_OWN = 0.2, POP_IN = 0.1;
/** the loop's length, s (fsshifty) */
const LOOP_LEN = 0.367;

const CLIPS = {
  fs: ['fsshiftyprepare', 'fsshifty', 'fsshiftyleft', 'fsshiftyright'],
  bs: ['bsshiftyprepare', 'bsshifty', 'bsshiftyleft', 'bsshiftyright'],
};
/** per sub: its records, whether they play mirrored, and its toe / heel ends (measured, header) */
const SUBS = {
  'x.shifty.fs': { mir: false, prep: DATA['x.shifty.fs.prepare'], loop: DATA['x.shifty.fs.loop'], toe: DATA['x.shifty.fs.right'], heel: DATA['x.shifty.fs.left'] },
  'x.shifty.bs': { mir: true, prep: DATA['x.shifty.bs.prepare'], loop: DATA['x.shifty.bs.loop'], toe: DATA['x.shifty.bs.left'], heel: DATA['x.shifty.bs.right'] },
};
/** a record's scale: BODY, never over its legs fit (shredClipFit_b2.js) */
const scaleOf = (key) => Math.min(BODY, FIT[key] ? FIT[key].scale : 1);
const SCALE = Object.fromEntries(Object.keys(DATA).map((k) => [k, scaleOf(k)]));
for (const S of Object.values(SUBS)) for (const r of ['prep', 'loop', 'toe', 'heel']) S[`${r}K`] = SCALE[Object.keys(DATA).find((k) => DATA[k] === S[r])];

export const moves = {
  'x.shifty': {
    main: 'x.shifty.main', mainWeight: 1, over: ['shifty'],
    subs: [
      { id: 'x.shifty.fs', weight: 2, when: { fs: true }, clips: CLIPS.fs,
        // (tools/variants rigged-check / extShots, vseed 1: the first shifty of a run is FS)
        check: ['xShifty', 'xShiftyToe', 'xShiftySwitch'], shot: { scenario: 'xShifty', phases: [1.2, 1.3, 1.42] },
        src: 'fsshiftyprepare n:4, fsshifty loop:6, fsshiftyleft / right end; delta from airbase@0 [data]' },
      { id: 'x.shifty.bs', weight: 2, when: { fs: false }, clips: CLIPS.bs,
        // (BS needs a second shifty after a slice-4 sub on the first: vseed 6 or 9 on xShiftySlow, not the tools' vseed 1)
        check: ['xShiftySlow'], shot: { scenario: 'xShiftySlow', phases: [1.5, 1.6, 1.72] },
        src: 'bsshiftyprepare n:4, bsshifty loop:6, bsshiftyleft / right end, mirrored; delta from airbase@0 [data]' },
    ],
  },
};

/** the last sub started (tests and tools only): its id, the side end chosen, the take-off edge it read, a counter */
export const debug = { n: 0, id: null, toe: true, edge: 0 };

const smooth01 = (x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);
// scratch (no allocation per frame): fixed-shape objects over the records' channels (every record carries the same
// ones), so sampling, mirroring and X.addP never add or delete a key
const CH = Object.keys(DATA['x.shifty.fs.loop'].frames[0]);
for (const r of Object.values(DATA)) for (const f of r.frames) if (Object.keys(f).join() !== CH.join()) throw new Error('b2Shifty: records differ in channels');
// (made with a fraction, not 0: the fields hold doubles from the start, so V8 stores into them in place)
const blank = () => { const o = {}; for (const n of CH) o[n] = 0.5; return o; };
const _p = blank(), _d = blank(), _m = blank(), _by = { bYaw: 0.5 };

/** per-animator state, made once on X */
function stateOf(X) {
  return X.b2 || (X.b2 = { sub: null, id: null, t: 0, peak: 0, tPeak: -1, prev: 0, toe: true, popGate: false });
}

/** the shifty hook: every frame of a shifty (index.js, before today's board / chest turn) */
function shifty(dt, s, tr, sh, X) {
  const st = stateOf(X);
  if (X.shiftyStart) {
    st.sub = null; st.id = null; st.t = 0; st.peak = 0; st.tPeak = -1; st.prev = 0;
    X.shiftyScale = 1;
    if (X.ownMain('shifty')) {
      const fs = sh < 0;
      const v = X.pick('x.shifty', { fs, air: X.airTotal });
      // (a forced id may name the other side's sub: it never plays against the board's turn; main shows)
      if (v && SUBS[v.id] && SUBS[v.id].mir === !fs) {
        st.sub = SUBS[v.id]; st.id = v.id;
        const e = X.takeoffEdge;
        st.toe = e >= EDGE_SIDE ? true : e <= -EDGE_SIDE ? false : fract(Math.sin(X.time * 12.9898 + 78.233) * 43758.5453) < 0.5;
        st.popGate = X.popT < POP_SHIFTY;
        debug.n++; debug.id = v.id; debug.toe = st.toe; debug.edge = e;
      }
    }
  } else st.t += dt;
  const S = st.sub;
  if (!S) return;
  const a = Math.abs(sh), amp = SHIFTY4.AMP;
  // the rise until the twist stops growing (its peak), then the loop from there
  if (st.tPeak < 0 && (a >= amp * 0.999 || a < st.prev - 1e-6)) st.tPeak = st.t;
  st.prev = a; if (a > st.peak) st.peak = a;
  let w = (a / amp > 1 ? 1 : a / amp) * X.shiftyK;
  // B4's pop-time shifty first (PLAN_REV.md section 5)
  if (st.popGate && !X.ownMain('x.popBoard')) w *= smooth01((st.t - POP_OWN) / POP_IN);
  let k = S.prepK, e = 0, end = null, kE = 0;
  if (st.tPeak < 0) X.sample(S.prep, a / amp, _p);
  else {
    X.sample(S.loop, (st.t - st.tPeak) / LOOP_LEN, _p); k = S.loopK;
    e = smooth01((st.t - st.tPeak) / END_IN);
    if (e > 0) { end = (st.toe ? S.toe : S.heel).frames[0]; kE = st.toe ? S.toeK : S.heelK; }
  }
  for (let i = 0; i < CH.length; i++) { const n = CH[i]; _d[n] = _p[n] * k * (1 - e) + (end ? end[n] * kE * e : 0); }
  _d.yaw *= YAW_REL; _d.bRoll *= ROLL_REL;
  const d = S.mir ? X.mirror(_d, _m) : _d;
  X.shiftyScale = 1 - w;
  X.addP(d, w);
  let by = sh * SHIFTY4.BOARD * X.shiftyK;
  by = by > BYAW_MAX ? BYAW_MAX : by < -BYAW_MAX ? -BYAW_MAX : by;
  _by.bYaw = by; X.addP(_by, w);
  X.shown(st.id, w);
}

export default { moves, hooks: { shifty } };
