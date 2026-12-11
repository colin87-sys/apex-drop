// Fits each of Shredders' grabs (poses.js GRAB_BODY_RAW, from shredGrabData.js) to our figure so the grab hand reaches
// the board where their hand holds it (GRABS[g].grip) and the feet stand on the bindings: the least change of the
// board's centre and the torso (bend, lean, side, and the chest's twist off a spin) such that shoulder to grip is at
// most REACH x ARM, the hips at least LEG_MIN from the ankles (J8), the feet on their bindings and the thighs twisted
// under TWIST_MAX (J9); where our legs cannot, the board keeps as much of their turn as they can (w). Our figure has
// about 10 cm more between board and hips that does not fold, and a stiffer torso, so their pose as it is leaves the
// hand 20 to 40 cm short (PLAN-grab-reach.md). Also fits the spin variants (their turn of the hips, chest and board
// left to the spin). Writes src/render/poseAnim/shredGrabFit.js.
//   node tools/shredders/fit_grabs.mjs [--only indy,tail] [--phases hold,tweak] [--out file]
// (grabsrc) The fit also keeps the body out of the board (PEN below): as held, on the way in from the hold (a tweak) and
// on the way out to the landing (the wind-out, index.js GRAB_OUT, with the hand still reaching), and fits the Crail's and
// Seatbelt's two tweak ends (ENDS below). It was run for crail, seatbelt and japan only (--only); the other grabs keep
// the fits they had, made before this term.
// (sbfix) Two more checks in that term: the free arm's twist under the held air's drift of the hand (the Seatbelt's tw2
// end: J9's arm row) and the board's tips a frame, with a spin ending into the calm grab's wind-out (its tuck: J16). Only
// the Seatbelt's tw2 and holdSpin were re-fitted with them (--only seatbelt --phases tw2, then holdSpin); every other
// phase keeps the fit it had, and its report line, made before them.
// (animation port B0, PLAN_REV.md 6.7) also a module: measure, fit, arcs, the limits and fitPhase (one phase's fit, the
// per-phase loop below) are exported for tools/shredders/fit_ext.mjs; the CLI runs only when this file is the script.
// NEVER run it without --out: today it does not reproduce the committed shredGrabFit.js.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Pose } from '../../src/vendor/apex/pose.js';
import { riderWorld, mountWorld, qrot, qinv, qnlerp } from '../../src/vendor/apex/ik.js';
import { createRiderAnim } from '../../src/render/riderAnim.js';
import { POSES, GRABS, GRAB_BODY_RAW, GRAB_BODY } from '../../src/render/poseAnim/poses.js';
import { GRAB_FIT } from '../../src/render/poseAnim/shredGrabFit.js';
import { solvePose, gripOf } from '../../src/render/poseAnim/solve.js';
import { toArc, ARM } from '../../src/render/poseAnim/arms.js';
import { TOY_REST } from '../../src/vendor/apex/rig.js';
import { framePen } from '../../tests/animPortPen.mjs';
import { DATA as SHRED, sampleArms } from '../../src/render/poseAnim/shredAir.js';
import { ARM_RATE, GRAB_OUT } from '../../src/render/poseAnim/index.js';
import { createChannels, NAMES as CH_NAMES } from '../../src/render/poseAnim/channels.js';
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
  if (PEN.on) v += penCost(c, G, from);
  // in a spin the chest also opens to spot the travel (the look, up to half a radian either way): the thighs are not
  // twisted over then either
  let lag = { tw: 0 }; if (spinFit) for (const d of [0.5, -0.5]) { const l = measure(arcs({ ...c, twist: c.twist + d }), G); if (l.tw > lag.tw) lag = l; }
  return { v, m };
}
/**
 * (grabsrc) The board and the body (/mnt/project-files/animation-port/CLIPPING-CAUSE.md section 3, option b): the
 * deepest body part in the deck (tests/animPortPen.mjs framePen: the deck as a slab, the body as capsules as thick as the
 * clothes, the grab hand and forearm within 12 cm of the grip left out) kept PEN.CLEAR off it, as held (`c`), on the way
 * in from the hold (`from`, a tweak: over the tweak's 0.3 s) and on the way out to the landing: the animator unwinds a
 * grab over GRAB_OUT by blending its hold (and its tweak over that) back toward POSES.GRAB by the same weight gOut, the
 * hand still reaching for its grip (index.js), and the arm bones turn no faster than ARM_RATE (index.js limitArms). Both
 * ways are played frame by frame (1/60 s) as the animator plays them, the arm limit included: where a fitted pose is far
 * from the air pose (Japan's tweak: the torso arched 65 deg back, the board moved 19 cm), the grip moves faster than the
 * arm can follow on the way out, and the wrist crossed the deck 7 to 25 cm off the grip.
 * On (`PEN.on`) for the grabs of PEN_GRABS, the three whose board went through the body: the CLI's fits of them, and
 * fit_ext.mjs's grip records over them (the batches' sub-branches laid on their holds); every other grab's fit, and
 * fit_ext.mjs's records over it, as they were.
 */
export const PEN_GRABS = new Set(['japan', 'crail', 'seatbelt']);
export const REACH_PEN = 1.02;
// from: the pose the checks come in from, where it is not the fit's own (fit_ext.mjs: a record over the hold)
export const PEN = { on: false, W: 3000, CLEAR: 0.02, JUMP: 0.08, ARM_TW: 70, TIP: 0.075, DT: 1 / 60, IN_T: 0.3, grab: null, arm: null, calm: null, calmIn: null, from: undefined };
// the board up in the air: the solver keeps the legs whole by moving the board only where bY > 0.05 (solve.js legGuard;
// under it the hips move, as on the snow), and the held grab's rock moves bY 0.025 either way: a hold at the line steps the
// whole figure 15 cm in a frame as the rock crosses it (the Seatbelt's tweak at bY 0.03, J4)
const AIR_BY = 0.1;
// (sbfix) s: the spin's end before the wind-out starts, for the check of a spin's grab ending into it (PEN.calm)
const SPIN_OUT_AT = [0.05, 0.1, 0.2];
const REACH_T = 0.33;
const AIR_STARTS = SHRED.idle.keys; // (the air's arm loop, index.js)
const AIR0 = arcs({ ...POSES.AIR, reach: 0 }); // (the air before the grab)
const GRAB0 = () => arcs({ ...POSES.GRAB, reach: 1 });
const mixC = (a, b, w) => { const o = { ...b }; for (const k in a) if (typeof a[k] === 'number' && typeof b[k] === 'number') o[k] = a[k] + (b[k] - a[k]) * w; return arcs(o); };
const s01 = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
// (arm: the upper arms' twist about their length, deg: J9's arm row, tests/jank.mjs, at most 75)
const armTw = (pose) => { let m = 0; for (const [b, ch] of [['armL', 'elbowL'], ['armR', 'elbowR']]) { const o = L.index[b] * 4, a = TOY_REST[ch], l = Math.hypot(...a), q = pose.q; let t = 2 * Math.atan2((q[o] * a[0] + q[o + 1] * a[1] + q[o + 2] * a[2]) / l, q[o + 3]) * D; while (t > 180) t -= 360; while (t < -180) t += 360; m = Math.max(m, Math.abs(t)); } return m; };
const deepest = (pose, g) => { const f = framePen(pose, g); let d = -9, at = null; for (const k in f.parts) if (f.parts[k] > d) { d = f.parts[k]; at = k; } return { d, at, arm: armTw(pose) }; };
/** the deepest part (m; negative: clear by that much) of pose c, the grab hand reaching */
// (solved as the animator solves it: with the board's pull to the hand, solve.js GRAB_PULL, where the grip is past GRAB_REACH)
export function penOf(c, G, g = PEN.grab) { solvePose({ ...c, reach: 1, noPull: false }, p, G); return deepest(p, g); }
const pa = new Pose(L), pb = new Pose(L), ch = createChannels(POSES.RIDE), _q0 = [0, 0, 0, 1], _q1 = [0, 0, 0, 1];
const ARM_BONES = ['armL', 'elbowL', 'armR', 'elbowR'];
// (index.js limitArms)
function limitArms(pose, prev, dt) {
  const max = ARM_RATE * Math.PI / 180 * dt;
  for (const b of ARM_BONES) {
    prev.getQ(b, _q0); pose.getQ(b, _q1);
    const ang = 2 * Math.acos(Math.min(1, Math.abs(_q0[0] * _q1[0] + _q0[1] * _q1[1] + _q0[2] * _q1[2] + _q0[3] * _q1[3])));
    if (ang > max) { qnlerp(_q0, _q1, max / ang); pose.setQ(b, _q0[0], _q0[1], _q0[2], _q0[3]); }
  }
}
/** a way played frame by frame from pose x0 toward the targets at(t) for T s, as the animator plays it: each channel on
 * its own spring (channels.js), the arm bones no faster than ARM_RATE; the deepest part on it */
export function sweep(x0, at, T, G, g) {
  ch.reset(x0); solvePose({ reach: 1, ...ch.x, noPull: false }, pa, G);
  let w = { d: -9, at: null, t: 0 }, need = 0, jump = 0, arm = 0, tip = 0;
  marks(pa, _m0); tips(pa, _t0);
  for (let t = PEN.DT; t <= T + 1e-9; t += PEN.DT) {
    const y = at(t); for (const n of CH_NAMES) if (typeof y[n] === 'number') ch.target[n] = y[n];
    ch.step(PEN.DT);
    solvePose({ ...ch.x, noPull: false }, pb, G); limitArms(pb, pa, PEN.DT);
    const r = deepest(pb, g); arm = Math.max(arm, r.arm); if (r.d > w.d) w = { ...r, t };
    // (the legs' answer flipping: the board and feet stepping in one frame, the solver's guards taking another branch)
    marks(pb, _m1); for (let i = 0; i < _m0.length; i++) jump = Math.max(jump, Math.hypot(_m1[i][0] - _m0[i][0], _m1[i][1] - _m0[i][1], _m1[i][2] - _m0[i][2]));
    for (let i = 0; i < _m0.length; i++) _m0[i].splice(0, 3, ..._m1[i]);
    // (sbfix) the board's tips in the rider's space a frame (J16, 8 cm: the board pull to the hand, solve.js GRAB_PULL,
    // taking hold and letting go frame by frame where the grip is at the edge of the reach)
    tips(pb, _t1); for (let i = 0; i < 2; i++) { tip = Math.max(tip, Math.hypot(_t1[i][0] - _t0[i][0], _t1[i][1] - _t0[i][1], _t1[i][2] - _t0[i][2])); _t0[i].splice(0, 3, ..._t1[i]); }
    // (the hand at its grip: within the arm's reach, under the held grab's rock, which plays on the way in too)
    if (ch.x.reach > 0.97) for (const r of [null, ...ROCK8]) need = Math.max(need, measure(r ? arcs(add(ch.x, r)) : ch.x, G).need);
    pa.copy(pb);
  }
  return { ...w, need, jump, arm, tip };
}
// (the landmarks whose step per frame a sweep watches: the legs and the board under them, the hips)
const MARKS = ['hips', 'kneeL', 'kneeR', 'footL', 'footR'], _m0 = MARKS.map(() => [0, 0, 0]), _m1 = MARKS.map(() => [0, 0, 0]), _mq = [0, 0, 0, 1];
function marks(pose, out) { MARKS.forEach((b, i) => riderWorld(pose, b, out[i], _mq)); }
const _t0 = [[0, 0, 0], [0, 0, 0]], _t1 = [[0, 0, 0], [0, 0, 0]];
function tips(pose, out) { mountWorld(pose, 'noseTip', out[0], _mq); mountWorld(pose, 'tailTip', out[1], _mq); }
/**
 * The free hand where the animator puts it in grab g's phase ph (index.js: the grab's own held loop, SHRED.grabs[g].idle,
 * each of its keys; at a tweak its tweak sequence's end over that by 0.85; a sub-branch's tweak end's own free-hand
 * target over that by its weight): { side, keys: [[x, y, z]] } (from the hips, as hLx..hRz)
 */
export function freeArm(g, ph, end = null) {
  const A = SHRED.grabs[g], side = GRABS[g].hand === 'L' ? 'R' : 'L', o = side === 'L' ? 0 : 3, h = [0, 0, 0, 0, 0, 0];
  const mix3 = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);
  let keys = A.idle.keys.map((k) => sampleArms({ keys: [k] }, 0, false, h).slice(o, o + 3));
  if (ph.startsWith('tweak') || end) { const t = sampleArms(A.tweak, 1, false, h).slice(o, o + 3); keys = keys.map((k) => mix3(k, t, 0.85)); }
  if (end && end.free) keys = keys.map((k) => mix3(k, end.free, end.w ?? 1));
  return { side, keys };
}
// the held grab's rock (index.js responses: the board under the hand, the knees' breath, the chest), at its corners
// (each on its own sine: every sign of each; ROCK8, on the way in, the board's two and the knees' and chest's together)
const SGN = [1, -1];
const ROCK = SGN.flatMap((a) => SGN.flatMap((b) => SGN.flatMap((y) => SGN.flatMap((l) => SGN.map((t) => ({ bPitch: 0.07 * a, bRoll: 0.06 * b, bY: 0.025 * y, lean: 0.06 * l, twist: 0.05 * t }))))));
const ROCK8 = SGN.flatMap((a) => SGN.flatMap((b) => SGN.map((l) => ({ bPitch: 0.07 * a, bRoll: 0.06 * b, bY: 0.025 * l, lean: 0.06 * l, twist: 0.05 * l }))));
/** the grab hand's own target on its way to the board (index.js: G.pre, else the generic one by its mount) */
const handPre = (G) => {
  if (G.pre) return G.pre;
  const gx = /^heel/.test(G.mount) ? -0.22 : /^toe/.test(G.mount) ? 0.3 : 0.15, gz = /Front$|^nose/.test(G.mount) ? -0.3 : /Back$|^tail/.test(G.mount) ? 0.25 : 0;
  return G.hand === 'L' ? [gx, -0.15, Math.min(gz, -0.1)] : [gx, -0.15, Math.max(gz, 0.1)];
};
/** the reach (`need`) under the held grab's rock: a hold near a place where the legs' answer flips leaves the hand off
 * its grip at one corner of it (the Crail's tweak: 10 cm for 0.4 s) */
export function rockNeed(c, G) { let n = 0; for (const r of ROCK) n = Math.max(n, measure(arcs(add(c, r)), G).need); return n; }
const add = (c, d) => { const o = { ...c }; for (const k in d) o[k] = (o[k] || 0) + d[k]; return o; };
// (index.js: the arcs' drift in the air, 0.06 and 0.05 rad on the free hand's azimuth and elevation, 3.4 times over under a
// held grab) eight points round it
const DRIFT8 = Array.from({ length: 8 }, (_, i) => [0.06 * 3.4 * Math.sin(i * Math.PI / 4), 0.05 * 3.4 * Math.cos(i * Math.PI / 4)]);
const withArm = (c, arm, k) => (arm ? arcs({ ...c, [`h${arm.side}x`]: k[0], [`h${arm.side}y`]: k[1], [`h${arm.side}z`]: k[2] }) : c);
/** the checks: [label, { d, at }] as held (each of the free hand's keys, the board's rock at its corners), on the way in
 * (from the hold) and on the way out; arm: freeArm()'s (PEN.arm) or null (the pose's own hands) */
export function penChecks(c, G, from, g = PEN.grab, arm = PEN.arm) {
  const air = GRAB0(), [, OUT] = GRAB_OUT;
  let held = { d: -9 };
  const ks = arm ? arm.keys : [null];
  let hArm = 0;
  for (const k of ks) for (const r of [null, ...(k === ks[0] ? ROCK : ROCK8)]) { const x = penOf(withArm(r ? add(c, r) : c, arm, k), G, g); hArm = Math.max(hArm, x.arm); if (x.d > held.d) held = x; }
  // (sbfix) the free arm's twist under the held air's own circle of the hand on its arc (index.js: the balance drift on
  // the arcs, 3.4 times over while a grab is held): an end whose free hand sits where the upper arm is about to turn over
  // turns it over on that circle (the Seatbelt's tw2: 17 deg at its target, 77 in play, J9's arm row 75)
  if (arm) for (const k of ks) for (const [da, de] of DRIFT8) { const x = withArm(c, arm, k); x[`h${arm.side}a`] += da; x[`h${arm.side}e`] += de; hArm = Math.max(hArm, penOf(x, G, g).arm); }
  held = { ...held, arm: hArm };
  const out = [['held', held]];
  if (arm) { c = withArm(c, arm, arm.keys[0]); if (from) from = withArm(from, arm, arm.keys[0]); }
  // the reach (a hold): from the air (POSES.AIR), the grab hand where the air's arm loop had it (SHRED.idle's keys), the hold,
  // the hand's own target (handPre) and the reach all asked at once (index.js), the channels following on their springs
  if (!from) {
    const s = G.hand, pre = handPre(G), T = arcs({ ...c, [`h${s}x`]: pre[0], [`h${s}y`]: pre[1], [`h${s}z`]: pre[2] }), h = [0, 0, 0, 0, 0, 0], o = s === 'L' ? 0 : 3;
    let r = { d: -9 };
    for (const k of AIR_STARTS) {
      const st = sampleArms({ keys: [k] }, 0, false, h).slice(o, o + 3), S = arcs({ ...AIR0, [`h${s}x`]: st[0], [`h${s}y`]: st[1], [`h${s}z`]: st[2] });
      for (const da of k === AIR_STARTS[0] ? [0, -0.2] : [0]) {
        const x0 = { ...(arm ? withArm(AIR0, arm, arm.keys[0]) : AIR0), [`h${s}a`]: S[`h${s}a`] + da, [`h${s}e`]: S[`h${s}e`], [`h${s}r`]: S[`h${s}r`], reach: 0 };
        const y = { ...c, [`h${s}a`]: T[`h${s}a`], [`h${s}e`]: T[`h${s}e`], [`h${s}r`]: T[`h${s}r`], reach: 1 };
        const w = sweep(x0, () => y, 0.9, G, g); r = { ...(w.d > r.d ? w : r), need: Math.max(w.need, r.need || 0), jump: Math.max(w.jump, r.jump || 0), arm: Math.max(w.arm, r.arm || 0) };
      }
    }
    out.push(['reach', r]);
  }
  // a spin's grab: the spin ends with the grab held, and the calm hold or tweak comes in (PEN.calm)
  if (PEN.calm) out.push(['calm', sweep(c, () => PEN.calm, 0.5, G, g)]);
  // (sbfix) and a spin that ends just before the landing: the calm grab coming in while it already winds out (the tuck, a
  // sub-branch with no tweak: the Seatbelt's spin hold into its calm hold's wind-out swung the nose 8.1 cm in a frame, J16)
  if (PEN.calm) {
    const [, OUT] = GRAB_OUT, air = GRAB0(), C = arm ? withArm(c, arm, arm.keys[0]) : c;
    let r = { d: -9 };
    for (const dl of SPIN_OUT_AT) { const w = sweep(C, (t) => mixC(air, PEN.calm, 1 - s01((t - dl) / OUT)), dl + OUT + GRAB_OUT[0], G, g); r = { ...(w.d > r.d ? w : r), jump: Math.max(w.jump, r.jump || 0), arm: Math.max(w.arm, r.arm || 0), tip: Math.max(w.tip, r.tip || 0), need: 0 }; }
    out.push(['spin out', r]);
  }
  // a calm grab: a spin ends into it from the spin's own grab (PEN.calmIn: the spin poses it is reached from)
  for (const s of PEN.calmIn || []) out.push(['calm in', sweep(arm ? withArm(s, arm, arm.keys[0]) : s, () => c, 0.5, G, g)]);
  if (from) out.push(['in', sweep(from, (t) => mixC(from, c, s01(t / PEN.IN_T)), PEN.IN_T, G, g)]);
  // the wind-out (gOut 1 to 0 over GRAB_OUT[1]), then GRAB_OUT[0] more with the hand still reaching (the arm catching up)
  const gOf = (t) => 1 - s01(t / OUT);
  out.push(['out', sweep(c, (t) => (from ? mixC(mixC(air, from, gOf(t)), c, gOf(t)) : mixC(air, c, gOf(t))), OUT + GRAB_OUT[0], G, g)]);
  return out;
}
function penCost(c, G, from) {
  if (PEN.from !== undefined) from = PEN.from;
  let v = 300 * (Math.max(0, rockNeed(c, G) - REACH - 0.06) * ARM) ** 2 + PEN.W * Math.max(0, AIR_BY - c.bY) ** 2;
  // and on the way to the grab (from the air, the hold, a spin's grab: not the wind-out, the hand letting go), the grip
  // within the arm's reach once the hand is at it: past it the hand comes off and the legs' answer flips to bring it
  // back (the Crail's reach: 6 cm off for 0.3 s)
  // and on every way, no step of the legs and board in a frame past PEN.JUMP (the Japan's hold at their whole board turn:
  // the board and feet 35 to 58 cm in a frame on the reach in, the legs' guard taking the other branch), and the upper
  // arms not turned over past PEN.ARM_TW (J9's arm row, 75: the Seatbelt's tw2 end, its free hand across the chest)
  for (const [l, r] of penChecks(c, G, from)) {
    v += PEN.W * Math.max(0, r.d + PEN.CLEAR) ** 2 + PEN.W * Math.max(0, (r.jump || 0) - PEN.JUMP) ** 2 + 0.2 * Math.max(0, (r.arm || 0) - PEN.ARM_TW) ** 2;
    // (sbfix) and the board's tips no further than PEN.TIP in a frame (J16's 8 cm, less what the sweep's frames run over the game's)
    v += PEN.W * Math.max(0, (r.tip || 0) - PEN.TIP) ** 2;
    if (l !== 'out' && r.need) v += 300 * (Math.max(0, r.need - 1) * ARM) ** 2;
  }
  return v;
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
  const tries = [];
  for (w = turnMax; w >= 0; w = +(w - 0.05).toFixed(2)) {
    const base = arcs({ ...POSES.GRAB, ...raw, reach: 1 });
    for (const k of ANG) base[k] = spin && SPIN_KEEP.has(k) ? (POSES.GRAB[k] || 0) : (turnFrom[k] || 0) + (raw[k] - (turnFrom[k] || 0)) * w;
    res = fit(base, G, V, from, init); res.base = base;
    const m = res.m;
    if (process.env.FIT_LOG) console.log(`  ${label} w ${w}: off ${(m.off * 100).toFixed(1)} leg ${m.leg.toFixed(3)} tw ${m.tw.toFixed(0)} atw ${m.atw.toFixed(0)} need ${m.need.toFixed(2)}`);
    if (m.off < 0.01 && m.leg >= LEG_MIN - 0.01 && m.tw <= TWIST_MAX + 1 && m.atw <= ANKLE_MAX + 10 && m.need <= REACH + 0.03) break;
    if (PEN.on) tries.push({ res, w });
  }
  // (grabsrc) with the board kept out of the body the elbow may have to open further: where no share of the turn passes
  // the limits above, the share that comes nearest them (the least excess over the reach and the ankles' turn; the hand
  // within about a centimetre of its grip, REACH_PEN of the arm, the feet on, the legs whole and the thighs inside
  // theirs). The Seatbelt in a spin: without the term its shin is 3.3 cm in the deck
  if (w < 0 && PEN.on) {
    const ok = tries.filter(({ res: { m } }) => m.off < 0.01 && m.leg >= LEG_MIN - 0.01 && m.tw <= TWIST_MAX + 1 && m.need <= REACH_PEN);
    const over = ({ res: { m } }) => Math.max(0, m.need - REACH - 0.03) * 10 + Math.max(0, m.atw - ANKLE_MAX - 10) / 10;
    const t = ok.reduce((a, b) => (!a || over(b) < over(a) - 1e-4 ? b : a), null);
    if (t) ({ res, w } = t);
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
// (grabsrc) the Crail's, Seatbelt's and Japan's tweak ends (variants.js grab.crail / grab.seatbelt / grab.japan, slice 3):
// Shredders' own change of the board from their hold to each end (variants.js BOARD3 `full`) laid on the fitted hold and
// fitted as a tweak is (from the hold, the turn kept counted from the hold: as fit_ext.mjs fits a record), stored as
// GRAB_FIT[g][end]; the sub-branch lays the fitted end over the hold (poses.js GRAB_END). The other grabs' ends are still
// BOARD3's deltas as they were. (The Japan's: its re-fitted hold, under Shredders' board change as it stood, put the
// upper arm 7 cm into the deck at japan.out.)
const { BOARD3, VARIANTS } = await import('../../src/render/poseAnim/variants.js');
const ENDS = { crail: ['tw1', 'tw2'], seatbelt: ['tw1', 'tw2'], japan: ['in', 'out'] };
const penTxt = (c, G, from) => `; body into the board (cm, - clear) ${penChecks(c, G, from).map(([l, r]) => `${l} ${(r.d * 100).toFixed(1)} ${r.at}${l !== 'out' && r.need ? ` (reach ${r.need.toFixed(2)})` : ''}${r.jump > PEN.JUMP ? ` (step ${(r.jump * 100).toFixed(0)} cm)` : ''}${r.arm > PEN.ARM_TW ? ` (arm twist ${r.arm.toFixed(0)} deg)` : ''}${r.tip > PEN.TIP ? ` (tip ${(r.tip * 100).toFixed(1)} cm a frame)` : ''}`).join(', ')}`;
const PEN_ON = process.env.FIT_PEN !== '0'; // (FIT_PEN=0: the fit without the term, a trial)
for (const g of Object.keys(GRAB_BODY_RAW)) {
  if (only && !only.includes(g)) { out[g] = GRAB_FIT[g]; report.push(...kept.filter((l) => l.startsWith(g + ' '))); continue; }
  out[g] = {};
  const G = GRABS[g]; const fitted = {}; PEN.grab = g; PEN.on = PEN_ON && PEN_GRABS.has(g);
  // (grabsrc) the spin's hold before the calm tweak: the tweak is checked coming in from it (PEN.calmIn, standing for the
  // spin's tweak, fitted after it), so the spin's tweak can reach its grip and still end into the calm one clear
  for (const ph of ['hold', 'holdSpin', 'tweak', 'tweakSpin']) {
    if (phOnly && !phOnly.includes(ph)) { out[g][ph] = GRAB_FIT[g][ph]; fitted[ph] = arcs({ ...POSES.GRAB, ...GRAB_BODY_RAW[g][ph.endsWith('Spin') ? ph.slice(0, -4) : ph], reach: 1, ...GRAB_FIT[g][ph] }); report.push(...kept.filter((l) => l.startsWith(`${g} ${ph}:`))); continue; }
    const spin = ph.endsWith('Spin'), raw = GRAB_BODY_RAW[g][spin ? ph.slice(0, -4) : ph];
    const from = ph === 'tweak' ? fitted.hold : ph === 'tweakSpin' ? fitted.holdSpin : null;
    PEN.arm = freeArm(g, ph); PEN.calm = ph === 'holdSpin' ? fitted.hold : ph === 'tweakSpin' ? fitted.tweak : null; PEN.calmIn = ph === 'tweak' && PEN.on ? [fitted.holdSpin] : null;
    const { c, m, base, w } = fitPhase(raw, G, { from, init: GRAB_FIT[g]?.[ph], turnMax: TURN_MAX[g]?.[ph] ?? 1, spin, label: `${g} ${ph}` });
    const keys = ['bX', 'bY', 'bZ', 'bPitch', 'bRoll', 'bend', 'lean', 'side', ...(spin ? [] : ['bYaw', 'yaw', 'twist'])];
    out[g][ph] = Object.fromEntries(keys.map((k) => [k, +c[k].toFixed(3)])); fitted[ph] = { ...c };
    report.push(`${g} ${ph}: wrist to grip ${(m.d * 100).toFixed(1)} cm, reach ${m.need.toFixed(2)} of the arm, feet off ${(m.off * 100).toFixed(1)} cm, leg ${m.leg.toFixed(3)} m, thigh twist ${m.tw.toFixed(0)} deg, ankle twist ${m.atw.toFixed(0)} deg, turn kept ${Math.round(w * 100)}%, board moved ${(len(sub([c.bX, c.bY, c.bZ], [raw.bX, raw.bY, raw.bZ])) * 100).toFixed(1)} cm, torso ${['bend', 'lean', 'side'].map((k) => ((c[k] - base[k]) * D).toFixed(0)).join('/')} deg${PEN.on ? penTxt(c, G, from) : ''}`);
  }
  { const o = out[g]; out[g] = {}; for (const ph of ['hold', 'tweak', 'holdSpin', 'tweakSpin']) out[g][ph] = o[ph]; // (the file's order)
    const n = report.length - 4, mine = report.splice(n, 4); for (const ph of ['hold', 'tweak', 'holdSpin', 'tweakSpin']) report.push(mine.find((l) => l.startsWith(`${g} ${ph}:`))); }
  for (const ph of ENDS[g] || []) {
    if (phOnly && !phOnly.includes(ph)) { out[g][ph] = GRAB_FIT[g][ph]; report.push(...kept.filter((l) => l.startsWith(`${g} ${ph}:`))); continue; }
    const hold = fitted.hold, dB = BOARD3[`${g}.${ph}`].full, raw = { ...hold };
    for (const k in dB) raw[k] = hold[k] + dB[k];
    const E = VARIANTS[`grab.${g}`].subs.find((v) => v.id === `${g}.${ph}`).arms.free;
    PEN.arm = freeArm(g, 'tweak', { free: E.tweak, w: E.w }); PEN.calm = null; PEN.calmIn = null;
    const { c, m, w } = fitPhase(raw, G, { from: hold, init: GRAB_FIT[g]?.[ph], turnFrom: hold, label: `${g} ${ph}` });
    const keys = ['bX', 'bY', 'bZ', 'bPitch', 'bRoll', 'bend', 'lean', 'side', 'bYaw', 'yaw', 'twist'];
    out[g][ph] = Object.fromEntries(keys.map((k) => [k, +c[k].toFixed(3)]));
    report.push(`${g} ${ph}: (the end ${g}.${ph} on the fitted hold) wrist to grip ${(m.d * 100).toFixed(1)} cm, reach ${m.need.toFixed(2)} of the arm, feet off ${(m.off * 100).toFixed(1)} cm, leg ${m.leg.toFixed(3)} m, thigh twist ${m.tw.toFixed(0)} deg, ankle twist ${m.atw.toFixed(0)} deg, turn kept ${Math.round(w * 100)}% of the end's, board moved ${(len(sub([c.bX, c.bY, c.bZ], [hold.bX, hold.bY, hold.bZ])) * 100).toFixed(1)} cm, torso ${['bend', 'lean', 'side'].map((k) => ((c[k] - hold[k]) * D).toFixed(0)).join('/')} deg off the hold${penTxt(c, G, hold)}`);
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
