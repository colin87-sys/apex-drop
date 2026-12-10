// Animation port, batch B3 (/mnt/project-files/animation-port/PLAN_REV.md section 7, B3): Shredders' spin bodies, spin
// entry and spin check, as deltas over today's spin tuck (POSES.SPIN = spinLeftSlow @0.133). Read the conventions and the
// hook API in ./registry.js first.
//
// Moves (main = today's look; repeat 'sub'):
//   x.spinBody   picked at the spin's first frame, beside the slice-1 `spin` pick, only when that showed its main branch.
//                .wrap   spinleft / spinright (by the spin's sign), loop    rate 300-550 deg/s, turn 360-900
//                .smooth spinleftSmooth / spinrightSmooth, loop           rate < 300, air >= 1.2 s          [inferred]
//                .one    spinLeft1 / spinRight1, over the whole turn      turn 360-541                       [inferred]
//                .slowR  spinRightSlow (one frame)                        right spins, rate < 450
//                In from 0.25 s into the spin over 0.15 s [ours]: a grab taken before that owns the spin's shape (the body
//                stays today's for that spin: spin540's Indy at 0.27 s, the typical player's grab latched with the spin);
//                a grab taken later winds it out over 0.3 s, as spinVariant's (1 - reach); out in the main wind-out, and
//                over 0.25 s after the spin ends. Rates are the spin's mean over the air left (the shown rate is still
//                ramping up at the spin's first frame) [ours].
//   x.spinEnter  rotationleft / rotationright over the spin's first 0.33 s, when the spin started 0.25 s or more after the
//                take-off (B4's x.popTurn owns the earlier ones), air >= 0.8 s and `spin` is not spin.counter. It hands
//                over to x.spinBody (which comes in from 0.2 s when the entry plays).                 [inferred]
//   x.spinCheck  on `trick-check` with kind 'spin': spinleftReverse / spinrightReverse by the stopped spin's sign, over
//                0.33 s, out over 0.15 s. Weight 2, main 1.
// Side: trickSign > 0 = SpinLeft (registry.js); the right clips' deltas are against the mirrored spinLeftSlow, so each
// side's record is added as is (no runtime mirror), as our right spin shows the mirrored tuck.
// Board frame (gen_shredPoses.frame): body and hands only; the spin owns the board. Shown [ours]: the chest's twist, the
// side bend and the hands of each record, scaled by BODY_K; the tuck and the hips (KEEP below) stay today's.
import { DATA } from '../shredClipData_b3.js';

/** s: out OUT0 before touchdown, over OUT1 [ours]: earlier than the main wind-out (index.js GRAB_OUT 0.12 + 0.3), so the
 * chest's twist has settled by touchdown (riderTrick J40, the twist's settle after a 540, on spinStomp: 20.4 deg at main,
 * 19.1 out at 0.12 s, 20.5 out at 0.45 s) */
const OUT0 = 0.45, OUT1 = 0.3;
/** s: in, hand-over and out times */
const BODY_AT = 0.25, BODY_IN = 0.15, BODY_AFTER = 0.25, ENTER_LEN = 0.33, ENTER_IN = 0.06, HAND_AT = 0.2, HAND_LEN = 0.13;
const CHECK_LEN = 0.33, CHECK_IN = 0.06, CHECK_OUT = 0.15, GRAB_FADE = 0.3;
/** [ours] each record's share of its clip's delta (1 = Shredders' own shape) */
const BODY_K = { wrap: 1, smooth: 1, one: 1, slowR: 1, enter: 1, check: 1 };
/** [ours] the channels the bodies leave at today's spin. Our spin's tuck and hips are gated (POSES.SPIN: their upright
 * spinleft read as standing in the air; riderTrick J42 tuck depth, J43 open, J45 the hips where the flow layer asks, all
 * measured on spinClean with variants on, where these bodies are picked): the clips' leg stretch (hipY: 0.10 to 0.29 m)
 * and fold (bend, lean: 20 to 40 deg) open the tuck (J42 7.4 to -13.8 cm), and their hips' yaw and place (yaw, hipX,
 * hipZ) move the hips 0.8 to 2.5 cm against the flow layer's ask (J45 hold 21.6 to 23.6 cm). So the bodies bring the
 * chest's twist, the side bend and the arms over today's tuck. */
const KEEP = new Set(['hipY', 'bend', 'lean', 'yaw', 'hipX', 'hipZ']);
const TAU = 2 * Math.PI, DEG = 180 / Math.PI;
/** s: the mean-rate estimate's floor, and the spin's end before the landing (TRICK.SPIN_END_EARLY's order) */
const RATE_AIR_MIN = 0.25, RATE_END = 0.05;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth01 = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const rec = (k) => { const r = DATA[k]; if (!r) throw new Error(`b3: no record ${k} in shredClipData_b3.js`); return r; };
/** the records by sub and side (L = SpinLeft, trickSign > 0) */
const R = {
  wrap: { L: rec('x.spinBody.wrap.L'), R: rec('x.spinBody.wrap.R') },
  smooth: { L: rec('x.spinBody.smooth.L'), R: rec('x.spinBody.smooth.R') },
  one: { L: rec('x.spinBody.one.L'), R: rec('x.spinBody.one.R') },
  slowR: { L: null, R: rec('x.spinBody.slowR') },
  enter: { L: rec('x.spinEnter.L'), R: rec('x.spinEnter.R') },
  check: { L: rec('x.spinCheck.L'), R: rec('x.spinCheck.R') },
};
const clipsOf = (k) => [R[k].L, R[k].R].filter(Boolean).map((r) => r.src.split('@')[0]);
/** how a sub's record plays: 'turn' a loop, one per 360 deg of the spin; 'spin' once over the whole turn; 'hold' one frame */
const PLAY = { wrap: 'turn', smooth: 'turn', one: 'spin', slowR: 'hold' };

// check: the scenarios tools/variants/rigged-check.mjs runs each id on; shot: extShots.mjs's scenario and phases (s after
// the take-off, or 'spin': mid-turn) (tests/animPortB3.scenarios.mjs)
const sub = (key, weight, when, check) => ({ id: `x.spinBody.${key}`, weight, when, clips: clipsOf(key), rec: key, check, shot: { scenario: check[0], phases: ['spin', 0.7, 1.1, 'land'] } });
const moves = {
  'x.spinBody': {
    main: 'x.spinBody.main', mainWeight: 1, over: ['spin'],
    subs: [
      sub('wrap', 1, { rate: [300, 550], turn: [360, 900] }, ['xSpinLate', 'spinClean', 'xSpinRight', 'xSpinEnter']),
      sub('smooth', 1, { rate: [0, 300], air: [1.2, 99] }, ['spinClean', 'xSpinRight', 'xSpinEnter']),
      sub('one', 1, { turn: [360, 541] }, ['spinClean', 'xSpinRight', 'xSpinEnter']),
      sub('slowR', 1, { right: true, rate: [0, 450] }, ['spinClean', 'xSpinSlow']),
    ],
  },
  'x.spinEnter': {
    main: 'x.spinEnter.main', mainWeight: 1, over: ['spin', 'x.popTurn'],
    subs: [{ id: 'x.spinEnter.rot', weight: 1, clips: clipsOf('enter'), rec: 'enter', check: ['xSpinSlow', 'xSpinEnter'], shot: { scenario: 'xSpinSlow', phases: [0.5, 0.6, 0.7, 'land'] } }],
  },
  'x.spinCheck': {
    main: 'x.spinCheck.main', mainWeight: 1, over: [],
    subs: [{ id: 'x.spinCheck.rev', weight: 2, clips: clipsOf('check'), rec: 'check', check: ['xSpinCheck'], shot: { scenario: 'xSpinCheck', phases: [0.55, 0.7, 0.85, 'land'] } }],
  },
};

// per animator state (one object per X, made at its first hook call; nothing allocated per frame)
const ST = new WeakMap();
const state = (X) => {
  let S = ST.get(X);
  if (!S) {
    S = { body: null, bodyR: null, bodyId: null, spinT: 0, afterT: 9, phase: 0, enterR: null, enterT: 9, checkR: null, checkT: 9, grabK: 1, sign: 1, entered: false };
    ST.set(X, S);
  }
  return S;
};
const reset = (S) => { S.body = null; S.bodyR = null; S.bodyId = null; S.spinT = 0; S.afterT = 9; S.phase = 0; S.enterR = null; S.enterT = 9; S.checkR = null; S.checkT = 9; S.grabK = 1; S.entered = false; };
const ctx = { rate: 0, turn: 0, air: 0, right: false };
// rate: the spin's mean rate over the air it has left (deg/s) [ours]; the shown rate (s.tp.omega) is still ramping up at the
// spin's first frame (about 30 deg/s on BFS1), so the plan's rate bands are read off the sim's target and the air left
const fillCtx = (s, tr, X, sign) => {
  ctx.turn = (tr.target || 0) * DEG; ctx.air = X.airTotal; ctx.right = sign < 0;
  ctx.rate = ctx.turn / Math.max(RATE_AIR_MIN, (s.airLeft > 0 ? s.airLeft : X.airTotal) - RATE_END);
  return ctx;
};
// a delta frame as shown: the record's channels less KEEP, scaled
// (no allocation per frame: each record samples into its own scratch object, made here with the record's channels in
// order, so its shape never changes; clipSample's shared default `out` changes shape with every record that uses it,
// which made each sample allocate about 1.4 KB in the game)
const OUT = new Map(), _f = {};
for (const side of Object.values(R)) for (const r of [side.L, side.R]) if (r) {
  const o = {};
  for (const n in r.frames[0]) { o[n] = 0; if (!KEEP.has(n)) _f[n] = 0; }
  OUT.set(r, o);
}
function addDelta(X, r, phase, w, key) {
  if (!r || w <= 1e-4) return;
  const f = X.sample(r, phase, OUT.get(r)), k = BODY_K[key];
  for (const n in _f) _f[n] = n in f ? f[n] * k : 0;
  X.addP(_f, w, 1);
}
const isCounter = (X) => X.ownMain('spin', ['spin.counter']) && !X.ownMain('spin');

/** spin: the picks at the spin's first frame */
function spin(dt, s, tr, X) {
  if (!X.spinFirst) return;
  const S = state(X), sign = (tr.sign || X.trickSign) > 0 ? 1 : -1, side = sign > 0 ? 'L' : 'R';
  S.sign = sign; S.spinT = 0; S.afterT = 0; S.phase = 0; S.body = null; S.bodyR = null; S.bodyId = null; S.enterR = null; S.enterT = 9; S.entered = false;
  fillCtx(s, tr, X, sign);
  if (X.ownMain('spin')) {
    const v = X.pick('x.spinBody', ctx);
    if (v && R[v.rec][side]) { S.body = v; S.bodyR = R[v.rec][side]; S.bodyId = v.id; }
  }
  if (X.popT >= 0.25 && X.airTotal >= 0.8 && !isCounter(X)) {
    const v = X.pick('x.spinEnter', ctx);
    if (v) { S.enterR = R.enter[side]; S.enterT = 0; S.entered = true; }
  }
}

/** air: the layers, every air frame (after the spin block, so a layer winds out after its spin too) */
function air(dt, s, tr, active, X) {
  const S = ST.get(X);
  if (!S || (!S.body && !S.enterR && !S.checkR)) return;
  const gOut = s.airLeft > 0 ? smooth01((s.airLeft - OUT0) / OUT1) : 1;
  // under a held grab: out over GRAB_FADE (a linear clock, eased), back in when the hand has let go
  S.grabK = clamp01(S.grabK + (X.held ? -dt : dt) / GRAB_FADE);
  const k = gOut * smooth01(S.grabK), spinning = active === 'spin';
  // the check
  let cw = 0;
  if (S.checkR) {
    S.checkT += dt;
    cw = smooth01(S.checkT / CHECK_IN) * (1 - smooth01((S.checkT - CHECK_LEN) / CHECK_OUT));
    if (S.checkT > CHECK_LEN + CHECK_OUT) S.checkR = null;
    else { addDelta(X, S.checkR, S.checkT / CHECK_LEN, cw * k, 'check'); X.shown('x.spinCheck.rev', cw * k); }
  }
  // the entry, handing over to the body
  if (S.enterR) {
    S.enterT += dt;
    const ew = smooth01(S.enterT / ENTER_IN) * (1 - smooth01((S.enterT - HAND_AT) / HAND_LEN));
    if (S.enterT > ENTER_LEN || !spinning) S.enterR = null;
    else { addDelta(X, S.enterR, S.enterT / ENTER_LEN, ew * k * (1 - cw), 'enter'); X.shown('x.spinEnter.rot', ew * k * (1 - cw)); }
  }
  // the body
  if (S.body) {
    if (spinning) {
      S.spinT += dt; S.afterT = 0;
      const p = PLAY[S.body.rec], prog = tr.progress || 0;
      S.phase = p === 'turn' ? prog / TAU : p === 'spin' ? (tr.target > 0 ? prog / tr.target : 0) : 0;
    } else S.afterT += dt;
    // a grab taken before the body has come in owns this spin's shape (the body stays today's for the rest of it)
    const from = S.entered ? HAND_AT : BODY_AT;
    if (X.held && S.spinT < from) { S.body = null; S.bodyR = null; S.bodyId = null; return; }
    const inW = S.entered ? smooth01((S.spinT - HAND_AT) / HAND_LEN) : smooth01((S.spinT - BODY_AT) / BODY_IN);
    const w = inW * (1 - smooth01(S.afterT / BODY_AFTER)) * k * (1 - cw);
    if (!spinning && S.afterT > BODY_AFTER) { S.body = null; S.bodyR = null; S.bodyId = null; }
    else { addDelta(X, S.bodyR, S.phase, w, S.body.rec); X.shown(S.bodyId, w); }
  }
}

/** event: the check's pick; a take-off or a respawn clears every layer */
function event(e, X) {
  if (e.type === 'takeoff' || e.type === 'respawn' || e.type === 'land') { const S = ST.get(X); if (S) reset(S); return; }
  if (e.type !== 'trick-check' || e.kind !== 'spin') return;
  const S = state(X), sign = X.trickSign > 0 ? 1 : -1;
  ctx.rate = 0; ctx.turn = 0; ctx.air = X.airTotal; ctx.right = sign < 0;
  const v = X.pick('x.spinCheck', ctx);
  if (v) { S.checkR = R.check[sign > 0 ? 'L' : 'R']; S.checkT = 0; }
}

export default { moves, hooks: { spin, air, event } };
/** (tests) the records by sub and side, and the scales */
export const B3 = { R, BODY_K, KEEP, PLAY };
