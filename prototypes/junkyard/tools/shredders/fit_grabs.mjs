// Fits each of Shredders' grabs (poses.js GRAB_BODY_RAW, from shredGrabData.js) to our figure so the grab hand reaches
// the board where their hand holds it (GRABS[g].grip) and the feet stand on the bindings: the least change of the
// board's centre and the torso (bend, lean, side, and the chest's twist off a spin) such that shoulder to grip is at
// most REACH x ARM, the hips at least LEG_MIN from the ankles (J8), the feet on their bindings and the thighs twisted
// under TWIST_MAX (J9); where our legs cannot, the board keeps as much of their turn as they can (w). Our figure has
// about 10 cm more between board and hips that does not fold, and a stiffer torso, so their pose as it is leaves the
// hand 20 to 40 cm short (PLAN-grab-reach.md). Also fits the spin variants (their turn of the hips, chest and board
// left to the spin). Writes src/render/poseAnim/shredGrabFit.js.
//   node tools/shredders/fit_grabs.mjs [--only indy,tail] [--phases hold,tweak] [--out file]
// (animation port B0, PLAN_REV.md 6.7) also a module: measure, fit, arcs, the limits and fitPhase (one phase's fit, the
// per-phase loop below) are exported for tools/shredders/fit_ext.mjs; the CLI runs only when this file is the script.
// NEVER run it without --out: today it does not reproduce the committed shredGrabFit.js.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Pose } from '../../src/vendor/apex/pose.js';
import { riderWorld, mountWorld, qrot, qinv } from '../../src/vendor/apex/ik.js';
import { createRiderAnim } from '../../src/render/riderAnim.js';
import { POSES, GRABS, GRAB_BODY_RAW, GRAB_BODY } from '../../src/render/poseAnim/poses.js';
import { GRAB_FIT } from '../../src/render/poseAnim/shredGrabFit.js';
import { solvePose, gripOf } from '../../src/render/poseAnim/solve.js';
import { toArc, ARM } from '../../src/render/poseAnim/arms.js';
import { TOY_REST } from '../../src/vendor/apex/rig.js';
export const REACH = 0.9, LEG_MIN = 0.37, TWIST_MAX = 46, TWIST_LAG = 50, D = 180 / Math.PI;
// (feet fix) the solver now keeps each thigh under 45 deg on its own (riderAnimKeys.js limitThigh) and the knees turn
// with the board, so the thighs no longer cost the board its turn; what a turned board asks of the legs is the boots'
// turn on the shins (the ankles), eased by the hips turning with the board (`yaw`, a fitted variable now)
export const ANKLE_MAX = 40;
// (feet fix) with their whole turn kept a grip can come right up to the shoulder (the nose grab's tweak: 0.24 of the
// arm, the elbow folded shut): the shoulder is kept at least this far from it
export const REACH_LO = 0.62;
const ANG_MAX = 0.6, POS_MAX = 0.4, FOLD_MAX = 1.45; // rad: the chest never past level // the most the torso (rad) and the board's centre (m) move off theirs
const L = createRiderAnim().pose.L; const p = new Pose(L);
const W = (b) => { const P = [0, 0, 0], Q = [0, 0, 0, 1]; riderWorld(p, b, P, Q); return P; };
const M = (m) => { const P = [0, 0, 0], Q = [0, 0, 0, 1]; mountWorld(p, m, P, Q); return [P, Q]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(...a);
export const arcs = (c) => { const a = {}; toArc('L', c.hLx, c.hLy, c.hLz, a); c.hLa = a.a; c.hLe = a.e; c.hLr = a.r; toArc('R', c.hRx, c.hRy, c.hRz, a); c.hRa = a.a; c.hRe = a.e; c.hRr = a.r; return c; };
// each foot's rest place on its binding, in the binding's frame (the ride)
solvePose(arcs({ ...POSES.RIDE }), p);
const rest = {};
for (const [f, m] of [['footL', 'bindFront'], ['footR', 'bindBack']]) { const [mp, mq] = M(m); rest[f] = qrot(qinv(mq, [0, 0, 0, 1]), sub(W(f), mp), [0, 0, 0]); }
export function measure(c, G) {
  c.noPull = true; solvePose(c, p, G);
  let off = 0, leg = 9;
  for (const [f, m, h] of [['footL', 'bindFront', 'hipL'], ['footR', 'bindBack', 'hipR']]) {
    const [mp, mq] = M(m); const t = qrot(mq, rest[f], [0, 0, 0]);
    off = Math.max(off, len(sub(W(f), [mp[0] + t[0], mp[1] + t[1], mp[2] + t[2]]))); leg = Math.min(leg, len(sub(W(f), W(h))));
  }
  let tw = 0; // the thighs' twist about their length (J9)
  for (const [b, ch] of [['hipL', 'kneeL'], ['hipR', 'kneeR']]) {
    const o = L.index[b] * 4, a = TOY_REST[ch], l = Math.hypot(...a), q = p.q;
    let t = 2 * Math.atan2((q[o] * a[0] + q[o + 1] * a[1] + q[o + 2] * a[2]) / l, q[o + 3]) * D;
    while (t > 180) t -= 360; while (t < -180) t += 360; tw = Math.max(tw, Math.abs(t));
  }
  let atw = 0; // the boots' turn on the shins (the foot joints' twist about the shin)
  for (const b of ['footL', 'footR']) { const o = L.index[b] * 4, q = p.q; let t = 2 * Math.atan2(q[o + 1], q[o + 3]) * D; while (t > 180) t -= 360; while (t < -180) t += 360; atw = Math.max(atw, Math.abs(t)); }
  const cp = [0, 0, 0], cq = [0, 0, 0, 1]; riderWorld(p, 'chest', cp, cq); const so = qrot(cq, TOY_REST[`arm${G.hand}`], [0, 0, 0]);
  const gp = gripOf(p, G, [0, 0, 0]);
  return { off, leg, tw, atw, need: len(sub([cp[0] + so[0], cp[1] + so[1], cp[2] + so[2]], gp)) / ARM, d: len(sub(W(`hand${G.hand}`), gp)) };
}
const POSV = new Set(['bX', 'bY', 'bZ']);
const WT = { bX: 1, bY: 1, bZ: 1, bend: 0.3, lean: 0.3, side: 0.3, twist: 0.2, yaw: 0.2 };
function cost(c, base, G, vars, from) {
  const spinFit = !vars.includes('twist');
  const m = measure({ ...c }, G); let dev = 0; for (const k of vars) dev += ((c[k] - base[k]) * WT[k]) ** 2;
  let v = 300 * (Math.max(0, m.need - REACH) * ARM) ** 2 + 300 * (Math.max(0, REACH_LO - m.need) * ARM) ** 2 + 300 * Math.max(0, LEG_MIN - m.leg) ** 2 + 300 * m.off ** 2 + 0.2 * Math.max(0, m.tw - TWIST_MAX) ** 2 + 0.002 * Math.max(0, m.atw - ANKLE_MAX) ** 2 + dev;
  // a tweak is blended in from its hold: the hand must reach on the way too (the pose halfway between them)
  if (from) {
    const mid = {}; for (const k in c) mid[k] = typeof c[k] === 'number' && typeof from[k] === 'number' ? (c[k] + from[k]) / 2 : c[k];
    const mm = measure(arcs(mid), G); v += 300 * (Math.max(0, mm.need - REACH - 0.04) * ARM) ** 2;
  }
  // in a spin the chest also opens to spot the travel (the look, up to half a radian either way): the thighs are not
  // twisted over then either
  let lag = { tw: 0 }; if (spinFit) for (const d of [0.5, -0.5]) { const l = measure(arcs({ ...c, twist: c.twist + d }), G); if (l.tw > lag.tw) lag = l; }
  return { v, m };
}
// init: a second start (the fit as it stood before, where it is inside the limits): the descent is local, and the
// better of the two is kept, so a re-fit never does worse than the last one by where it happened to start
export function fit(base, G, vars, from, init = null) {
  const a = fit1(base, { ...base }, G, vars, from);
  if (!init) return a;
  const c0 = { ...base };
  for (const k of vars) if (typeof init[k] === 'number' && Math.abs(init[k] - base[k]) <= (POSV.has(k) ? POS_MAX : ANG_MAX)) c0[k] = init[k];
  if (c0.bend + c0.lean > Math.max(base.bend + base.lean, FOLD_MAX)) return a;
  const b = fit1(base, arcs(c0), G, vars, from);
  return b.v < a.v - 1e-9 ? b : a;
}
function fit1(base, c, G, vars, from) {
  let best = cost(c, base, G, vars, from); let step = 0.02;
  for (let it = 0; it < 3000 && step > 2e-4; it++) {
    let moved = false;
    for (const k of vars) for (const s of [1, -1]) {
      const v = c[k] + s * step * (POSV.has(k) ? 1 : 2), lim = POSV.has(k) ? POS_MAX : ANG_MAX;
      if (Math.abs(v - base[k]) > lim) continue;
      const t = { ...c, [k]: v };
      // the torso never folds past level, or past theirs (past it the head looks back under the body: J35)
      if ((k === 'bend' || k === 'lean') && s > 0 && t.bend + t.lean > Math.max(base.bend + base.lean, FOLD_MAX)) continue;
      const r = cost(t, base, G, vars, from);
      if (r.v < best.v - 1e-10) { Object.assign(c, t); best = r; moved = true; }
    }
    if (!moved) step *= 0.5;
  }
  return { c, m: best.m, v: best.v };
}
export const ANG = ['bPitch', 'bYaw', 'bRoll', 'yaw', 'twist'];
export const SPIN_KEEP = new Set(['yaw', 'twist', 'bYaw']); // a spin's own
/**
 * One phase's fit (the per-phase loop of the CLI below): their pose `raw` (channels) for grab `g` (a GRABS entry), the
 * turn kept w stepped down from turnMax by 0.05 until the feet, legs, thighs, ankles and reach are inside the limits.
 * from: the fitted pose a tweak blends in from (or null); init: a second start (the last fit) or null; vars: the
 * channels fitted (default: the board's centre and the torso, plus twist and yaw off a spin); spin: a spin variant (the
 * spin's own turn kept); turnFrom: the pose the turn (ANG) is kept from (default POSES.GRAB: w is the share of their whole
 * turn; fit_ext.mjs passes the grab's fitted hold, so w is the share of a record's own added turn).
 * Returns { c, m, v, base, w } (w below 0 when no turn fits: the last try's numbers).
 */
export function fitPhase(raw, g, { from = null, init = null, vars = null, turnMax = 1, spin = false, label = '', turnFrom = POSES.GRAB } = {}) {
  const G = g, V = vars || (spin ? ['bX', 'bY', 'bZ', 'bend', 'lean', 'side'] : ['bX', 'bY', 'bZ', 'bend', 'lean', 'side', 'twist', 'yaw']);
  let res, w;
  for (w = turnMax; w >= 0; w = +(w - 0.05).toFixed(2)) {
    const base = arcs({ ...POSES.GRAB, ...raw, reach: 1 });
    for (const k of ANG) base[k] = spin && SPIN_KEEP.has(k) ? (POSES.GRAB[k] || 0) : (turnFrom[k] || 0) + (raw[k] - (turnFrom[k] || 0)) * w;
    res = fit(base, G, V, from, init); res.base = base;
    const m = res.m;
    if (process.env.FIT_LOG) console.log(`  ${label} w ${w}: off ${(m.off * 100).toFixed(1)} leg ${m.leg.toFixed(3)} tw ${m.tw.toFixed(0)} atw ${m.atw.toFixed(0)} need ${m.need.toFixed(2)}`);
    if (m.off < 0.01 && m.leg >= LEG_MIN - 0.01 && m.tw <= TWIST_MAX + 1 && m.atw <= ANKLE_MAX + 10 && m.need <= REACH + 0.03) break;
  }
  return { ...res, w };
}

const isMain = !!process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
// --two: the two-hand grabs (shredGrabTwoData.js: Shredders' DoubleHander, Rocket and Bloodydracula2 holds, converted
// from their pose files). Both hands on their grips: the first hand keeps the one-hand grab's grip, the second takes
// the grip their other hand holds. Their turn (the board's yaw, the hips' and chest's) is kept as far as our legs stand
// on it (w, as above); their pitch and roll whole, inside the rig's limits. Writes shredGrabTwoFit.js.
if (process.argv.includes('--two')) {
  const { GRAB_TWO_DATA } = await import('../../src/render/poseAnim/shredGrabTwoData.js');
  const BASES = { indy: 'double', mute: 'double', nose: 'rocket', tail: 'bloody' };
  // (the bloody is not fitted by default: our figure does not reach the tail behind its back, poses.js GRAB_TWO.tail;
  // --two --only tail --out <file> shows the attempt)
  const NOT_FITTED = new Set(['tail']);
  const PITCH_MAX = 1.0, ROLL_MAX = 0.6, SIDE_MAX = 0.9, FOLD2 = 1.52, HEAD_MIN = 0.16;
  const REACH2 = +(process.env.FIT_REACH2 || 0.92); // of the arm, either hand (the one-hand fits: 0.9)
  // (the nearer shoulder may come closer than a one-hand grab's 0.62: with both wrists on one tip of the board the
  // shoulders, 0.44 m apart, cannot both be an arm away, and holding the near one off pulls the tip up into the leg)
  const REACH_LO2 = +(process.env.FIT_REACH_LO2 || 0.45), LEG_W = +(process.env.FIT_LEG_W || 3000);
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  const shoulder = (hand) => { const cp = [0, 0, 0], cq = [0, 0, 0, 1]; riderWorld(p, 'chest', cp, cq); const so = qrot(cq, TOY_REST[`arm${hand}`], [0, 0, 0]); return [cp[0] + so[0], cp[1] + so[1], cp[2] + so[2]]; };
  const measure2 = (c, G, G2) => {
    const m = measure({ ...c, reach: 1, reach2: 1 }, G); // (the legs and the first hand, both hands solved: the call below)
    solvePose({ ...c, reach: 1, reach2: 1, noPull: true }, p, G, G2);
    const g1 = gripOf(p, G, [0, 0, 0]), g2 = gripOf(p, G2, [0, 0, 0]);
    m.d = len(sub(W(`hand${G.hand}`), g1)); m.d2 = len(sub(W(`hand${G2.hand}`), g2));
    m.need = len(sub(shoulder(G.hand), g1)) / ARM; m.need2 = len(sub(shoulder(G2.hand), g2)) / ARM;
    const hd = W('head'); m.head = Math.min(len(sub(hd, g1)), len(sub(hd, g2)));
    const lL = len(sub(W('footL'), W('hipL'))), lR = len(sub(W('footR'), W('hipR')));
    m.legMax = Math.max(lL, lR);
    // (steady: the legs' answer must not jump under the small moves the animator makes around a hold (the rock under
    // the hand, the first of the wind-out): a pose with one leg on the floor and the other whole sits where the two
    // leg guards trade places, and the legs flip between two answers frame to frame)
    m.jump = 0;
    for (const dq of [{ bPitch: 0.07, bY: -0.015, bYaw: 0.04 }, { bPitch: -0.05, bY: 0.025, bX: 0.01 }, { bPitch: 0.14, bY: -0.03, bYaw: 0.08, yaw: -0.05 }]) {
      const cc = { ...c, reach: 1, reach2: 1 }; for (const k in dq) cc[k] += dq[k] * (c.bPitch < 0 ? 1 : -1) * (k === 'bPitch' ? 1 : 1);
      solvePose(cc, p, G, G2);
      m.jump = Math.max(m.jump, Math.abs(len(sub(W('footL'), W('hipL'))) - lL), Math.abs(len(sub(W('footR'), W('hipR'))) - lR));
    }
    return m;
  };
  // (the board's roll and pitch too: where our shorter reach cannot close on their board as it lies, the edge or the
  // tip comes up to the hands, as their own tweak of it does: doubletweak1 rolls the toe edge 48 deg further up)
  // (and the hips over the board: theirs sit 24 cm back over the heels under a torso that folds further than ours)
  const VARS = ['bX', 'bY', 'bZ', 'bend', 'lean', 'side', 'twist', 'yaw', 'bRoll', 'bPitch', 'hipX', 'hipZ'];
  const WT2 = { ...WT, bRoll: 0.3, bPitch: 0.3, hipX: 1, hipZ: 1 }, POS2 = new Set(['bX', 'bY', 'bZ', 'hipX', 'hipZ']);
  // (a leg within 1.5 cm of whole is where the solver starts bringing the board back in to the foot, LEG_MAX_3D: a hold
  // that leans on it flips between two answers frame to frame; and the legs whole halfway in from the one-hand hold)
  const LEG_TOP = +(process.env.FIT_LEG_TOP || 0.62);
  const cost2 = (c, base, G, G2, from) => {
    const m = measure2(c, G, G2); let dev = 0; for (const k of VARS) dev += ((c[k] - base[k]) * WT2[k]) ** 2;
    const over = (n) => 300 * (Math.max(0, n - REACH2) * ARM) ** 2 + 300 * (Math.max(0, REACH_LO2 - n) * ARM) ** 2;
    // (the shorter leg clear of the solver's floor: a hold that leans on the leg guard comes apart on the way in and out)
    const v = over(m.need) + over(m.need2) + LEG_W * Math.max(0, LEG_MIN - m.leg) ** 2 + 300 * m.off ** 2 + 0.2 * Math.max(0, m.tw - TWIST_MAX) ** 2 + 0.002 * Math.max(0, m.atw - ANKLE_MAX) ** 2 + 100 * Math.max(0, HEAD_MIN - m.head) ** 2 + 3000 * Math.max(0, m.legMax - LEG_TOP) ** 2 + 300 * Math.max(0, m.jump - 0.09) ** 2 + dev;
    let vv = v;
    if (from) {
      const mid = {}; for (const k in c) mid[k] = typeof c[k] === 'number' && typeof from[k] === 'number' ? (c[k] + from[k]) / 2 : c[k];
      const mm = measure2(arcs(mid), G, G2);
      vv += 1000 * Math.max(0, mm.legMax - LEG_TOP - 0.008) ** 2 + 300 * Math.max(0, LEG_MIN - mm.leg) ** 2 + 300 * mm.off ** 2 + 300 * (Math.max(0, mm.need - REACH2 - 0.04) * ARM) ** 2;
      m.midLeg = [mm.leg, mm.legMax]; m.midNeed = mm.need;
    }
    return { v: vv, m };
  };
  const fit2 = (base, c, G, G2, from) => {
    let best = cost2(c, base, G, G2, from), step = 0.02;
    for (let it = 0; it < 3000 && step > 2e-4; it++) {
      let moved = false;
      for (const k of VARS) for (const s of [1, -1]) {
        // (the chest's tip to one side is free inside the rig's limit: our shoulders stay 13 cm or more over the hips
        // at the deepest fold, so both hands only come down to a board between the feet with one shoulder dropped)
        const v = c[k] + s * step * (POS2.has(k) ? 1 : 2), lim = POS2.has(k) ? POS_MAX : k === 'side' ? 9 : +(process.env.FIT_ANG_MAX || ANG_MAX);
        if (Math.abs(v - base[k]) > lim) continue;
        const t = { ...c, [k]: v };
        if (k === 'side' && SIDE_SIGN && v * SIDE_SIGN < 0) continue; // (FIT_SIDE_SIGN: the chest tipped this way only, a trial)
        if ((k === 'side' && Math.abs(v) > SIDE_MAX) || (k === 'bRoll' && Math.abs(v) > ROLL_MAX) || (k === 'bPitch' && Math.abs(v) > PITCH_MAX)) continue;
        if ((k === 'bend' || k === 'lean') && s > 0 && t.bend + t.lean > FOLD2) continue;
        const r = cost2(t, base, G, G2, from);
        if (r.v < best.v - 1e-10) { Object.assign(c, t); best = r; moved = true; }
      }
      if (!moved) step *= 0.5;
    }
    return { c, m: best.m, v: best.v };
  };
  const TURN = ['bYaw', 'yaw', 'twist'];
  const SPIN_AS_HOLD = new Set(['mute']);
  const TURN2 = {}, SIDE_SIGN = +(process.env.FIT_SIDE_SIGN || 0);
  // FIT_GRIP2=tail:0.09,0.15,0.57 : a second grip other than theirs (a trial)
  const GRIP2 = {}; for (const kv of (process.env.FIT_GRIP2 || '').split(';').filter(Boolean)) { const [g, v] = kv.split(':'); GRIP2[g] = v.split(',').map(Number); }
  const out2 = {}, rep = [];
  const only2 = process.argv.indexOf('--only') > 0 ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
  for (const [g, name] of Object.entries(BASES)) {
    if (only2 ? !only2.includes(g) : NOT_FITTED.has(g)) continue;
    const Dt = GRAB_TWO_DATA[name], G = GRABS[g], hand2 = G.hand === 'L' ? 'R' : 'L', G2 = { hand: hand2, grip: GRIP2[g] || Dt['grip' + hand2] };
    const raw = { ...Dt.body }; raw.bPitch = clamp(raw.bPitch, PITCH_MAX); raw.bRoll = clamp(raw.bRoll, ROLL_MAX); raw.side = clamp(raw.side, SIDE_MAX);
    if (raw.bend + raw.lean > FOLD2) { const k = FOLD2 / (raw.bend + raw.lean); raw.bend *= k; raw.lean *= k; }
    out2[g] = { name, hand: hand2, grip: G2.grip };
    // hold: their turn; holdSpin: at most half of it (the spin's own look turns the chest and the hips on top)
    // (FIT_HOLD_TURN / FIT_SPIN_TURN: the most of their turn a phase is given; see TURN2 below for what the animator's
    // own runs showed each grab stands on)
    const hMax = +(process.env.FIT_HOLD_TURN || TURN2[g]?.hold || 1), sMax = +(process.env.FIT_SPIN_TURN || TURN2[g]?.holdSpin || Math.min(0.5, hMax));
    // (the mute's double in a spin: fitted as a hold with none of their turn, from the one-hand hold. With the spin's
    // turn held the back wrist stays 1.2 cm short, and with their turn the hips cross the board's line as the second
    // hand goes on and a thigh turns 20 deg in a frame, J3)
    const phases = SPIN_AS_HOLD.has(g) && !process.env.FIT_SPIN_TURN ? [['hold', hMax, 'hold'], ['holdSpin', 0.01, 'hold']] : [['hold', hMax, 'hold'], ['holdSpin', sMax, 'holdSpin']];
    for (const [ph, wMax, fromPh] of phases) {
      let res, w;
      for (w = wMax; w >= 0; w = +(w - (wMax > 0.5 ? 0.2 : wMax > 0.25 ? 0.25 : 0.1)).toFixed(2)) {
        const base = arcs({ ...POSES.GRAB, ...raw, reach: 1, reach2: 1 });
        for (const k of TURN) base[k] = (POSES.GRAB[k] || 0) + (raw[k] - (POSES.GRAB[k] || 0)) * w;
        const from = arcs({ ...POSES.GRAB, ...GRAB_BODY[g][fromPh], reach: 1, reach2: 1 });
        res = fit2(base, { ...base }, G, G2, from);
        // (the descent is local: also from the chest tipped each way and the hips' fold deepened, the best kept)
        for (const seed of [{ side: -0.6, bend: Math.min(base.bend + 0.3, FOLD2 - 0.4), lean: Math.min(base.lean, 0.4) }, { side: 0.6, bend: Math.min(base.bend + 0.3, FOLD2 - 0.4), lean: Math.min(base.lean, 0.4) }]) {
          if (SIDE_SIGN && seed.side * SIDE_SIGN < 0) continue;
          const r = fit2(base, arcs({ ...base, ...seed }), G, G2, from); if (r.v < res.v - 1e-9 || (SIDE_SIGN && res.c.side * SIDE_SIGN < 0)) res = r;
        }
        res.base = base;
        const m = res.m;
        if (process.env.FIT_LOG) console.log(`  ${g} ${ph} w ${w}: off ${(m.off * 100).toFixed(1)} leg ${m.leg.toFixed(3)} tw ${m.tw.toFixed(0)} atw ${m.atw.toFixed(0)} need ${m.need.toFixed(2)} ${m.need2.toFixed(2)} d ${(m.d * 100).toFixed(1)} ${(m.d2 * 100).toFixed(1)}`);
                if (m.off < 0.01 && m.leg >= LEG_MIN - 0.008 && m.tw <= TWIST_MAX + 1 && m.atw <= ANKLE_MAX + 10 && m.need <= REACH2 + 0.02 && m.need2 <= REACH2 + 0.02 && m.legMax <= LEG_TOP + 0.006 && m.midLeg[1] <= 0.633 && m.jump <= 0.1) break;
      }
      const { c, m, base } = res;
      const keys = ['hipX', 'hipY', 'hipZ', 'yaw', 'twist', 'bend', 'lean', 'side', 'bPitch', 'bYaw', 'bRoll', 'bX', 'bY', 'bZ'];
      out2[g][ph] = Object.fromEntries(keys.map((k) => [k, +c[k].toFixed(3)]));
      rep.push(`${g} (${name}) ${ph}: wrists to grips ${(m.d * 100).toFixed(1)} / ${(m.d2 * 100).toFixed(1)} cm, reach ${m.need.toFixed(2)} / ${m.need2.toFixed(2)} of the arm, feet off ${(m.off * 100).toFixed(1)} cm, leg ${m.leg.toFixed(3)} m, thigh twist ${m.tw.toFixed(0)} deg, ankle twist ${m.atw.toFixed(0)} deg, longest leg ${m.legMax.toFixed(3)} m (halfway in from the one-hand hold ${m.midLeg[0].toFixed(3)} to ${m.midLeg[1].toFixed(3)}), legs steady to ${(m.jump * 100).toFixed(1)} cm, head to a grip ${m.head.toFixed(2)} m, turn kept ${Math.round(Math.max(0, w) * 100)}%, board moved ${(len(sub([c.bX, c.bY, c.bZ], [raw.bX, raw.bY, raw.bZ])) * 100).toFixed(1)} cm, torso ${['bend', 'lean', 'side'].map((k) => ((c[k] - base[k]) * D).toFixed(0)).join('/')} deg`);
    }
  }
  const outAt2 = process.argv.indexOf('--out');
  fs.writeFileSync(outAt2 > 0 ? process.argv[outAt2 + 1] : new URL('../../src/render/poseAnim/shredGrabTwoFit.js', import.meta.url),
    `// Shredders' two-hand grabs (shredGrabTwoData.js) fitted to our figure: both hands on their grips, the feet on the
// bindings, the legs whole and untwisted; the board's centre and the torso moved the least, their turn kept as far as
// our legs stand on it (holdSpin: half of it at most, a spin turns the hips and chest itself).
// Generated by tools/shredders/fit_grabs.mjs --two; do not hand-edit.
${rep.map((r) => `//   ${r}`).join('\n')}
export const GRAB_TWO_FIT = ${JSON.stringify(out2).replace(/\},"(\w+)":\{"name"/g, '},\n  "$1":{"name"')};
`);
  console.log(rep.join('\n'));
  process.exit(0);
}
const out = {}; const report = [];
// --phases hold,tweak: of those grabs, only these phases (the rest kept)
const phAt = process.argv.indexOf('--phases'), phOnly = phAt > 0 ? process.argv[phAt + 1].split(',') : null;
// The most of their turn a phase is given, where the whole of it stands still but not in motion: the indy's tweak at
// 0.96 rad shifts the board's centre 24 cm, and blended in, out and into other grabs at the animator's speeds it turns a
// thigh over 15 deg a frame (J3: a cork's indy, the two-hand change) and swings the nose 8 cm a frame under a sub-branch
// that keeps the body but brings its own board turn (J16: indy.poke). FIT_TURN_MAX=indy.tweak=1 to try the whole of it.
const TURN_MAX = { indy: { tweak: 0.6 } };
for (const kv of (process.env.FIT_TURN_MAX || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='), [g, ph] = k.split('.'); (TURN_MAX[g] ||= {})[ph] = +v; }
// --only indy,tail: fit these grabs again and keep the rest as the file has them (their lines of the report too)
const onlyAt = process.argv.indexOf('--only'), only = onlyAt > 0 ? process.argv[onlyAt + 1].split(',') : null;
const fitFile = new URL('../../src/render/poseAnim/shredGrabFit.js', import.meta.url);
const kept = only ? fs.readFileSync(fitFile, 'utf8').split('\n').filter((l) => /^\/\/   \w+ \w+: /.test(l)).map((l) => l.slice(5)) : [];
for (const g of Object.keys(GRAB_BODY_RAW)) {
  if (only && !only.includes(g)) { out[g] = GRAB_FIT[g]; report.push(...kept.filter((l) => l.startsWith(g + ' '))); continue; }
  out[g] = {};
  const G = GRABS[g]; const fitted = {};
  for (const ph of ['hold', 'tweak', 'holdSpin', 'tweakSpin']) {
    if (phOnly && !phOnly.includes(ph)) { out[g][ph] = GRAB_FIT[g][ph]; fitted[ph] = arcs({ ...POSES.GRAB, ...GRAB_BODY_RAW[g][ph.endsWith('Spin') ? ph.slice(0, -4) : ph], reach: 1, ...GRAB_FIT[g][ph] }); report.push(...kept.filter((l) => l.startsWith(`${g} ${ph}:`))); continue; }
    const spin = ph.endsWith('Spin'), raw = GRAB_BODY_RAW[g][spin ? ph.slice(0, -4) : ph];
    const from = ph === 'tweak' ? fitted.hold : ph === 'tweakSpin' ? fitted.holdSpin : null;
    const { c, m, base, w } = fitPhase(raw, G, { from, init: GRAB_FIT[g]?.[ph], turnMax: TURN_MAX[g]?.[ph] ?? 1, spin, label: `${g} ${ph}` });
    const keys = ['bX', 'bY', 'bZ', 'bPitch', 'bRoll', 'bend', 'lean', 'side', ...(spin ? [] : ['bYaw', 'yaw', 'twist'])];
    out[g][ph] = Object.fromEntries(keys.map((k) => [k, +c[k].toFixed(3)])); fitted[ph] = { ...c };
    report.push(`${g} ${ph}: wrist to grip ${(m.d * 100).toFixed(1)} cm, reach ${m.need.toFixed(2)} of the arm, feet off ${(m.off * 100).toFixed(1)} cm, leg ${m.leg.toFixed(3)} m, thigh twist ${m.tw.toFixed(0)} deg, ankle twist ${m.atw.toFixed(0)} deg, turn kept ${Math.round(w * 100)}%, board moved ${(len(sub([c.bX, c.bY, c.bZ], [raw.bX, raw.bY, raw.bZ])) * 100).toFixed(1)} cm, torso ${['bend', 'lean', 'side'].map((k) => ((c[k] - base[k]) * D).toFixed(0)).join('/')} deg`);
  }
}
// --out <file>: write there instead (a trial fit)
const outAt = process.argv.indexOf('--out');
fs.writeFileSync(outAt > 0 ? process.argv[outAt + 1] : fitFile,
  `// Each of Shredders' grabs fitted to our figure: the board's centre and the torso moved the least so the grab hand
// reaches their grip and the feet stand on the bindings (as much of their turn as our legs can stand on); and the spin
// variants (the spin's own turn kept). Generated by tools/shredders/fit_grabs.mjs; do not hand-edit.
${report.map((r) => `//   ${r}`).join('\n')}
export const GRAB_FIT = ${JSON.stringify(out).replace(/\},"/g, '},\n  "')};
`);
console.log(report.join('\n'));
}
