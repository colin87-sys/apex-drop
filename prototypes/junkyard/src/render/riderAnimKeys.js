// Key poses for the rider, written as a few body measurements instead of 22 bone rotations, and baked into clips
// in the board pack's format (so riderAnim.js blends them like any other clip). The measurements are the ones the
// video's pose tracking gives (tools/mocap-retarget.mjs): where the hips are and which way they face, how far the
// spine bends and twists, where the head looks and where each wrist is, all in the board's frame. Retargeting is
// then only a change of scale: our figure's legs and arms are shorter than the video rider's, so heights and
// reaches are scaled by the limb lengths, and angles carry over as they are.
//
// The board's frame (the pose's body space): X toward the toe edge, Y up, Z toward the tail (the nose is -Z).
// Regular stance: the left foot on the front binding. A key:
//   hip: [x, y, z]       the hips joint (the figure stands with it at 0.84)
//   yaw                  hips open toward the nose (rad; 0 faces the toe edge, PI/2 faces the nose)
//   bend, roll           hips pitch forward over the toes, and roll toward the nose (rad)
//   twist, lean, side    the spine, chest against hips: twist toward the nose, bend forward, bend toward the nose
//   head: [yaw, pitch]   against the chest (yaw toward the nose, pitch down)
//   hL, hR: [x, y, z]    wrist targets (board frame)
//   eL, eR: [x, y, z]    where each elbow points (a direction; default out and back)
//   knee                 knee direction: 0 over the toes, + toward the nose (rad)
//   board: [pitch, yaw, roll], boardP: [x, y, z]   the board itself (presses, the boardslide, the pop)
//   kp: [x, y, z]        the knees' pole in the board's frame (default: from the seed below); the grabs set it, so
//                        a deeply folded leg's knee goes over the toes and up instead of wherever the seed lands
//   gH, gM               a grab: which hand ('L', 'R' or 'B' for both) holds which board mount (vehicleRigs.js);
//                        that wrist goes 0.07 above the mount (as the animator's hand IK puts it), replacing aL / aR
//   thighMax             (feet fix) rad or null: the most a thigh may twist about its own length. Each knee then
//                        turns off the shared seed, on its own, by the least that keeps its thigh under it (limitThigh)
// Pure: no three.js, no DOM.
import { Pose } from '../vendor/apex/pose.js';
import { TOY_REST } from '../vendor/apex/rig.js';
import { ANKLE_HEIGHT as ANKLE_H } from '../vendor/apex/vehicleRigs.js';
import { riderWorld, mountWorld, ikFootToMount, qmul, qinv, qaxis, qrot, IK_LENGTHS } from '../vendor/apex/ik.js';

const HIP_REST = TOY_REST.hips[1];
const UP = IK_LENGTHS.UPPER, FO = IK_LENGTHS.FORE;
const _cp = [0, 0, 0], _cq = [0, 0, 0, 1], _s = [0, 0, 0];
export const BASE_KEY = {
  hip: [0, 0.7, 0], yaw: 0.3, bend: 0.12, roll: 0,
  twist: 0.12, lean: 0.12, side: 0,
  head: [0.75, 0.12],
  hL: [0.14, 0.76, -0.42], hR: [0.06, 0.74, 0.36],
  eL: null, eR: null, knee: 0.15, kneeFlex: null, aL: null, aR: null, elb: null,
  board: [0, 0, 0], boardP: [0, 0, 0], gH: null, gM: null, kp: null, thighMax: null,
};

const _q = [0, 0, 0, 1], _a = [0, 0, 0, 1], _b = [0, 0, 0, 1], _c = [0, 0, 0, 1];
const eul = (out, x, y, z) => { // R = Ry(y) * Rx(x) * Rz(z)
  qaxis(0, 1, 0, y, out); qmul(out, qaxis(1, 0, 0, x, _b), out); return qmul(out, qaxis(0, 0, 1, z, _b), out);
};
const set = (pose, bone, q) => pose.setQ(bone, q[0], q[1], q[2], q[3]);

/**
 * Write key `k` (missing fields from BASE_KEY) into `pose`. Feet on the bindings, wrists on their targets.
 * Two fields take the video's own measures instead of positions (tools/mocap-retarget.mjs --measures):
 *   kneeFlex             knee bend (rad, 0 straight): the hips are raised or lowered until the knees bend by it
 *   aL, aR: [out, up, fwd]   a wrist from its shoulder in arm lengths, in the chest's frame (out away from the body,
 *                        up along the spine, fwd where the chest faces); replaces hL / hR
 *   elb                  elbow bend (rad): with it, aL / aR give only the wrists' direction
 */
export function poseFromKey(k, pose) {
  const K = { ...BASE_KEY, ...k };
  if (K.kneeFlex != null) {
    // bisect the hip height: higher hips straighten the knees
    let lo = 0.4, hi = 0.9;
    for (let i = 0; i < 18; i++) {
      const y = (lo + hi) / 2;
      writeKey({ ...K, hip: [K.hip[0], y, K.hip[2]] }, pose);
      if (kneeFlexOf(pose) > K.kneeFlex) lo = y; else hi = y;
    }
    K.hip = [K.hip[0], (lo + hi) / 2, K.hip[2]];
  }
  return writeKey(K, pose);
}

const _k1 = [0, 0, 0], _k2 = [0, 0, 0], _k3 = [0, 0, 0], _kq = [0, 0, 0, 1];
export function kneeFlexOf(pose) {
  let f = 0;
  for (const s of ['L', 'R']) {
    riderWorld(pose, `hip${s}`, _k1, _kq); riderWorld(pose, `knee${s}`, _k2, _kq); riderWorld(pose, `foot${s}`, _k3, _kq);
    const a = norm([_k1[0] - _k2[0], _k1[1] - _k2[1], _k1[2] - _k2[2]]), b = norm([_k3[0] - _k2[0], _k3[1] - _k2[1], _k3[2] - _k2[2]]);
    f += Math.PI - Math.acos(clamp(dot(a, b), -1, 1));
  }
  return f / 2;
}

function writeKey(K, pose) {
  pose.identity();
  const L = pose.L;
  // board
  eul(_q, K.board[0], K.board[1], K.board[2]); set(pose, 'board', _q);
  pose.t[L.tindex.board * 3] = K.boardP[0]; pose.t[L.tindex.board * 3 + 1] = K.boardP[1]; pose.t[L.tindex.board * 3 + 2] = K.boardP[2];
  // hips: face the toe edge (-PI/2 about Y turns the figure's -Z front to +X), then open, bend, roll
  pose.t[L.tindex.root * 3] = K.hip[0]; pose.t[L.tindex.root * 3 + 1] = K.hip[1] - HIP_REST; pose.t[L.tindex.root * 3 + 2] = K.hip[2];
  eul(_q, -K.bend, -Math.PI / 2 + K.yaw, K.roll); set(pose, 'hips', _q);
  // spine split 45 / 55 between the torso and chest joints
  eul(_q, -K.lean * 0.45, K.twist * 0.45, K.side * 0.45); set(pose, 'torso', _q);
  eul(_q, -K.lean * 0.55, K.twist * 0.55, K.side * 0.55); set(pose, 'chest', _q);
  eul(_q, -K.head[1], K.head[0], 0); set(pose, 'head', _q);
  // legs: seed the knees over the toes (turned by K.knee), then the foot IK puts the ankles on the bindings
  for (const s of ['L', 'R']) {
    // the seed in the hips' frame: thigh forward and down, shin back
    eul(_q, 0.95, K.knee - K.yaw, 0); set(pose, `hip${s}`, _q);
    qaxis(1, 0, 0, -1.7, _q); set(pose, `knee${s}`, _q);
  }
  if (K.kp) { legTo(pose, 'L', 'bindFront', K.kp); legTo(pose, 'R', 'bindBack', K.kp); }
  else {
    ikFootToMount(pose, 'L', 'bindFront', 1, 'board'); ikFootToMount(pose, 'R', 'bindBack', 1, 'board');
    if (K.thighMax != null) { limitThigh(pose, 'L', 'bindFront', K.thighMax); limitThigh(pose, 'R', 'bindBack', K.thighMax); }
  }
  const grip = K.gM ? gripPoint(pose, K.gM) : null;
  const held = (side) => grip && (K.gH === side || K.gH === 'B');
  armTo(pose, 'L', held('L') ? grip : K.aL ? fromShoulder(pose, 'L', K.aL, K.elb) : K.hL, held('L') ? gripPole(pose, 'L', 1) : K.eL);
  armTo(pose, 'R', held('R') ? grip : K.aR ? fromShoulder(pose, 'R', K.aR, K.elb) : K.hR, held('R') ? gripPole(pose, 'R', 1) : K.eR);
  return pose;
}

// a wrist target from the shoulder, in arm lengths in the chest's frame (the figure faces -Z, its left is -X)
// with an elbow bend (elb, rad) the [out, up, fwd] is only a direction, and the bend sets the wrist's distance
function fromShoulder(pose, side, [out, up, fwd], elb) {
  riderWorld(pose, 'chest', _cp, _cq);
  qrot(_cq, TOY_REST[`arm${side}`], _s);
  let A = UP + FO;
  if (elb != null) A = Math.sqrt(UP * UP + FO * FO + 2 * UP * FO * Math.cos(elb)) / (Math.hypot(out, up, fwd) || 1);
  const v = qrot(_cq, [(side === 'L' ? -out : out) * A, up * A, -fwd * A], [0, 0, 0]);
  return [_cp[0] + _s[0] + v[0], _cp[1] + _s[1] + v[1], _cp[2] + _s[2] + v[2]];
}

// two-bone leg IK onto a binding, as the vendored ikFootToMount (ankle above the mount, boot in the mount's frame),
// but with the knee toward `pole` (body space) when given, instead of where the pose has the knee now
const TH = IK_LENGTHS.THIGH, SH = IK_LENGTHS.SHIN;
const TOES = qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]);
const _lh = [0, 0, 0], _lq = [0, 0, 0, 1], _lk = [0, 0, 0], _la = [0, 0, 0], _lt = [0, 0, 0], _lb = [0, 0, 0, 1], _lx = [0, 0, 0, 1];
export function legTo(pose, side, mount, pole = null, w = 1) {
  const hip = `hip${side}`, knee = `knee${side}`, foot = `foot${side}`;
  riderWorld(pose, 'hips', _lh, _lq);
  const o = qrot(_lq, TOY_REST[hip], [0, 0, 0]);
  const H = [_lh[0] + o[0], _lh[1] + o[1], _lh[2] + o[2]];
  const hipsQ = [_lq[0], _lq[1], _lq[2], _lq[3]];
  mountWorld(pose, mount, _lt, _lb);
  qmul(_lb, TOES, _lb);
  const off = qrot(_lb, [0, ANKLE_H, 0.035], [0, 0, 0]);
  const T = [_lt[0] + off[0], _lt[1] + off[1], _lt[2] + off[2]];
  let p = pole ? norm([...pole]) : null;
  if (!p || w < 1) {
    // the knee's side now (the vendored solve's pole), blended toward the given pole by w
    riderWorld(pose, knee, _lk, _lx); riderWorld(pose, foot, _la, _lx);
    const dd = norm([_la[0] - H[0], _la[1] - H[1], _la[2] - H[2]]), k = [_lk[0] - H[0], _lk[1] - H[1], _lk[2] - H[2]];
    const kd = dot(k, dd); let q = [k[0] - dd[0] * kd, k[1] - dd[1] * kd, k[2] - dd[2] * kd];
    q = Math.hypot(...q) < 1e-5 ? [0, 0, -1] : norm(q);
    p = p ? norm([q[0] + (p[0] - q[0]) * w, q[1] + (p[1] - q[1]) * w, q[2] + (p[2] - q[2]) * w]) : q;
  }
  let d = [T[0] - H[0], T[1] - H[1], T[2] - H[2]];
  const dist = Math.max(1e-4, Math.min(TH + SH - 1e-4, Math.hypot(...d)));
  d = norm(d);
  const pd = dot(p, d);
  let pp = [p[0] - d[0] * pd, p[1] - d[1] * pd, p[2] - d[2] * pd];
  pp = Math.hypot(...pp) < 1e-5 ? [0, 0, 1] : norm(pp);
  const a1 = Math.acos(clamp((TH * TH + dist * dist - SH * SH) / (2 * TH * dist), -1, 1));
  const aj = Math.acos(clamp((TH * TH + SH * SH - dist * dist) / (2 * TH * SH), -1, 1));
  const c = Math.cos(a1), sn = Math.sin(a1);
  const ay = norm([-(d[0] * c + pp[0] * sn), -(d[1] * c + pp[1] * sn), -(d[2] * c + pp[2] * sn)]);
  const pd2 = dot(pp, ay);
  let az = norm([-(pp[0] - ay[0] * pd2), -(pp[1] - ay[1] * pd2), -(pp[2] - ay[2] * pd2)]);
  const ax = norm(cross(ay, az));
  az = norm(cross(ax, ay));
  const qw = basis(ax, ay, az);
  const kneeAng = Math.PI - aj;
  const qh = qmul(qinv(hipsQ, [0, 0, 0, 1]), qw, [0, 0, 0, 1]);
  const qk = qaxis(1, 0, 0, -kneeAng, [0, 0, 0, 1]);
  const qwk = qmul(qw, qk, [0, 0, 0, 1]);
  const qf = qmul(qinv(qwk, qwk), _lb, [0, 0, 0, 1]);
  set(pose, hip, qh); set(pose, knee, qk); set(pose, foot, qf);
}

/** rad: a thigh's twist about its own length, signed (the hip joint's turn about the thigh: the jank report's J9). */
export function thighTwistOf(pose, side) {
  const o = pose.L.index[`hip${side}`] * 4, q = pose.q;
  return wrapPi(2 * Math.atan2(-q[o + 1], q[o + 3]));
}
const wrapPi = (a) => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);
const _pole = [0, 0, 0];
/**
 * (feet fix) Keep a thigh's twist under `max` (rad) by turning that leg's knee about its hip-to-ankle line, by the
 * least that does it; the ankle stays on its binding and the boot in the binding's frame. A leg already under the
 * limit is left exactly as the seed solved it.
 *
 * Why: both knees are aimed by one number (key.knee), in the hips' frame. In a deep tuck the knee stands far off the
 * hip-to-ankle line, so 1 deg of knee direction is 2 to 3 deg of thigh twist, and the two legs need different
 * directions as soon as the board is turned or shifted under the hips (one foot comes forward, one goes back). One
 * shared direction then twists one thigh over (the plain air's front thigh 64 deg; a board yawed 1 rad 90 deg).
 */
export function limitThigh(pose, side, mount, max) {
  const t0 = thighTwistOf(pose, side);
  if (!(Math.abs(t0) > max)) return;
  const knee = `knee${side}`, foot = `foot${side}`;
  riderWorld(pose, 'hips', _lh, _lq);
  const o = qrot(_lq, TOY_REST[`hip${side}`], [0, 0, 0]);
  const H = [_lh[0] + o[0], _lh[1] + o[1], _lh[2] + o[2]];
  riderWorld(pose, knee, _lk, _lx); riderWorld(pose, foot, _la, _lx);
  const d = norm([_la[0] - H[0], _la[1] - H[1], _la[2] - H[2]]), k = [_lk[0] - H[0], _lk[1] - H[1], _lk[2] - H[2]];
  const kd = dot(k, d), p0 = [k[0] - d[0] * kd, k[1] - d[1] * kd, k[2] - d[2] * kd];
  if (Math.hypot(p0[0], p0[1], p0[2]) < 1e-5) return; // a straight leg has no knee side to turn
  const p = norm(p0), e = cross(d, p), want = t0 > 0 ? max : -max;
  // the twist's error with the knee turned th about the hip-to-ankle line (the pose is left solved at th)
  const f = (th) => {
    const c = Math.cos(th), s = Math.sin(th);
    _pole[0] = p[0] * c + e[0] * s; _pole[1] = p[1] * c + e[1] * s; _pole[2] = p[2] * c + e[2] * s;
    legTo(pose, side, mount, _pole);
    return wrapPi(thighTwistOf(pose, side) - want);
  };
  // secant from the seed (th 0): which way the knee turns is found by trying
  let a = 0, fa = wrapPi(t0 - want), b = 0.05, fb = f(b);
  if (Math.abs(fb) > Math.abs(fa)) { b = -0.05; fb = f(b); }
  for (let i = 0; i < 12 && Math.abs(fb) > 2e-3; i++) {
    let c = b - fb * (b - a) / (fb - fa);
    if (!Number.isFinite(c)) break;
    c = b + clamp(c - b, -0.5, 0.5);
    a = b; fa = fb; b = c; fb = f(b);
  }
  if (Math.abs(fb) <= 0.02) return;
  // (no root found from the seed: the nearest knee direction that is under the limit, by a sweep either way)
  for (let th = 0.1; th <= Math.PI; th += 0.1) for (const sg of [1, -1]) { if (Math.abs(wrapPi(f(sg * th) + want)) <= max) return; }
  f(0);
}

const _gp = [0, 0, 0], _gq = [0, 0, 0, 1], _go = [0, 0, 0];
/**
 * The elbow's pole for a hand on the board (body space), blended by u from the default (out, back, a little down)
 * to out a little, down and back a little in the chest's frame: the upper arm then twists under 35 deg in every grab.
 */
export function gripPole(pose, side, u = 1, out = [0, 0, 0]) {
  riderWorld(pose, 'chest', _gp, _gq);
  const sx = side === 'L' ? -1 : 1;
  const a = [0.45, -0.15, 0.88], b = [0.3, -1, 0.2];
  const v = [sx * (a[0] + (b[0] - a[0]) * u), a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  return qrot(_gq, norm(v), out);
}
/** Where a hand holds a board mount: 0.07 above it in the mount's frame (body space). */
export function gripPoint(pose, mount, out = [0, 0, 0]) {
  mountWorld(pose, mount, _gp, _gq);
  qrot(_gq, [0, 0.07, 0], _go);
  out[0] = _gp[0] + _go[0]; out[1] = _gp[1] + _go[1]; out[2] = _gp[2] + _go[2];
  return out;
}

/**
 * Two-bone arm IK to a point, the elbow toward `pole` (a body-space direction; default out, back and a little
 * down in the chest's frame, the seed every key uses, so the solve never depends on a blended elbow).
 */
export function armTo(pose, side, target, pole) {
  riderWorld(pose, 'chest', _cp, _cq);
  qrot(_cq, TOY_REST[`arm${side}`], _s);
  const S = [_cp[0] + _s[0], _cp[1] + _s[1], _cp[2] + _s[2]];
  let d = [target[0] - S[0], target[1] - S[1], target[2] - S[2]];
  const dist = Math.max(0.05, Math.min(UP + FO - 1e-3, Math.hypot(...d)));
  d = norm(d);
  // default elbow: back and out, nearly level (the chest's frame: the figure faces -Z). No wrist direction the
  // keys use comes near it (they hang, reach forward, out, or back and down), so the arm's roll never flips
  let p = pole || norm(qrot(_cq, [side === 'L' ? -0.45 : 0.45, -0.15, 0.88], [0, 0, 0]));
  const pd = dot(p, d);
  let pp = norm([p[0] - d[0] * pd, p[1] - d[1] * pd, p[2] - d[2] * pd]);
  if (!isFinite(pp[0])) pp = [0, -1, 0];
  const a1 = Math.acos(clamp((UP * UP + dist * dist - FO * FO) / (2 * UP * dist), -1, 1));
  const aj = Math.acos(clamp((UP * UP + FO * FO - dist * dist) / (2 * UP * FO), -1, 1));
  const c = Math.cos(a1), s = Math.sin(a1);
  const ay = norm([-(d[0] * c + pp[0] * s), -(d[1] * c + pp[1] * s), -(d[2] * c + pp[2] * s)]);
  // the elbow points along the bone's local +Z (the pole side); the elbow's +X turn folds the forearm back to -Z
  const pd2 = dot(pp, ay);
  let az = norm([pp[0] - ay[0] * pd2, pp[1] - ay[1] * pd2, pp[2] - ay[2] * pd2]);
  const ax = norm(cross(ay, az));
  az = norm(cross(ax, ay));
  const qw = basis(ax, ay, az);
  qmul(qinv(_cq, _a), qw, _a); set(pose, `arm${side}`, _a);
  qaxis(1, 0, 0, Math.PI - aj, _c); set(pose, `elbow${side}`, _c);
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function basis(x, y, z) {
  const m00 = x[0], m01 = y[0], m02 = z[0], m10 = x[1], m11 = y[1], m12 = z[1], m20 = x[2], m21 = y[2], m22 = z[2];
  const tr = m00 + m11 + m22;
  let q;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]; }
  const l = Math.hypot(...q); return q.map((v) => v / l);
}

// ---- keyframed clips ----
// A clip: { dur, loop, keys: [[t, key], ...], hold?, events? }. Keys are eased with a Catmull-Rom spline per
// number (loops wrap), so the motion has no corners. Missing fields carry from the clip's first key.
const lerpKey = (keys, t, loop, dur) => {
  const n = keys.length;
  if (n === 1) return keys[0][1];
  let i = 0;
  while (i < n - 1 && keys[i + 1][0] <= t) i++;
  if (!loop && i >= n - 1) return keys[n - 1][1];
  const j = (i + 1) % n;
  const t0 = keys[i][0], t1 = j === 0 ? dur : keys[j][0];
  const u = clamp((t - t0) / Math.max(1e-6, t1 - t0), 0, 1);
  const prev = keys[i === 0 ? (loop ? n - 1 : 0) : i - 1][1], next = keys[(j + 1) % n === 0 && !loop ? j : (j + 1) % n][1];
  return mixKey(prev, keys[i][1], keys[j][1], next, u);
};
function cr(p0, p1, p2, p3, u) {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}
function mixKey(a, b, c, d, u) {
  const out = {};
  for (const f of Object.keys(b)) {
    const vb = b[f], vc = c[f] ?? vb, va = a[f] ?? vb, vd = d[f] ?? vc;
    if (vb === null || vc === null || typeof vb === 'string') { out[f] = u < 0.5 ? vb : vc; continue; }
    if (Array.isArray(vb)) out[f] = vb.map((x, i) => cr(va[i], x, vc[i], vd[i], u));
    else out[f] = cr(va, vb, vc, vd, u);
  }
  return out;
}

/** Bake keyframed clips into the board pack's clip format: { name, frames, duration, loop, fps, layout, q, t, hold, events }. */
export function bakeClips(defs, layout, fps = 30) {
  const out = new Map();
  const pose = new Pose(layout);
  for (const [name, def] of Object.entries(defs)) {
    const clean = (k) => Object.fromEntries(Object.entries(k).filter(([, v]) => v !== undefined));
    const first = clean(def.keys[0][1]);
    const keys = def.keys.map(([t, k]) => [t, { ...BASE_KEY, ...first, ...clean(k) }]);
    const F = Math.max(1, Math.round(def.dur * fps) + (def.loop ? 0 : 1));
    const q = new Float32Array(F * layout.nb * 4), t = new Float32Array(F * layout.nt * 3);
    for (let f = 0; f < F; f++) {
      const tt = def.loop ? (f / F) * def.dur : (f / Math.max(1, F - 1)) * def.dur;
      poseFromKey(lerpKey(keys, tt, def.loop, def.dur), pose);
      q.set(pose.q, f * layout.nb * 4); t.set(pose.t, f * layout.nt * 3);
    }
    // a loop's last frame must equal its first for sampleClip's wrap: append the first frame
    let frames = F, qq = q, ttr = t;
    if (def.loop) {
      frames = F + 1;
      qq = new Float32Array(frames * layout.nb * 4); qq.set(q); qq.set(q.subarray(0, layout.nb * 4), F * layout.nb * 4);
      ttr = new Float32Array(frames * layout.nt * 3); ttr.set(t); ttr.set(t.subarray(0, layout.nt * 3), F * layout.nt * 3);
    }
    if (!qq.every(Number.isFinite) || !ttr.every(Number.isFinite)) throw new Error(`clip ${name}: a key gives a non-finite pose`);
    out.set(name, { name, frames, duration: def.dur, loop: !!def.loop, fps, layout, q: qq, t: ttr, hold: def.hold || null, events: def.events || {}, mask: 'full', tags: ['video'] });
  }
  return out;
}
