// Vendored copy for the Junkyard Jam prototype.
// Source: src/render/anim/ik.js at commit 17a7216 (apex-drop). Copied, not imported; edits here never flow back.
// APEX DROP — runtime forward kinematics and analytic two-bone IK on a Pose (rider animation plan, layer 3).
// Plain arrays, no three.js, zero allocation per call (module scratch), so it runs for every rider every frame
// and in Node tests. Same solve as the authoring kit (tools/models/blender/anim/posekit.py ik_leg / ik_arm), so a
// clip's feet land exactly where they were authored and stay there while clips blend, the crank turns or the
// bars steer.
import { TOY_PARENT, TOY_REST } from './rig.js';
import { VEHICLE_RIGS, ANKLE_HEIGHT } from './vehicleRigs.js';

// ---- tiny quaternion / vector maths on [x, y, z, w] and [x, y, z] ----
export function qmul(a, b, o) {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3];
  o[0] = aw * bx + ax * bw + ay * bz - az * by;
  o[1] = aw * by - ax * bz + ay * bw + az * bx;
  o[2] = aw * bz + ax * by - ay * bx + az * bw;
  o[3] = aw * bw - ax * bx - ay * by - az * bz;
  return o;
}
export function qinv(a, o) { o[0] = -a[0]; o[1] = -a[1]; o[2] = -a[2]; o[3] = a[3]; return o; }
export function qrot(q, v, o) {
  const x = v[0], y = v[1], z = v[2], qx = q[0], qy = q[1], qz = q[2], qw = q[3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[0] = x + qw * tx + qy * tz - qz * ty;
  o[1] = y + qw * ty + qz * tx - qx * tz;
  o[2] = z + qw * tz + qx * ty - qy * tx;
  return o;
}
export function qaxis(ax, ay, az, angle, o) {
  const s = Math.sin(angle / 2);
  o[0] = ax * s; o[1] = ay * s; o[2] = az * s; o[3] = Math.cos(angle / 2);
  return o;
}
/** Rotation matrix columns (x, y, z axes) -> quaternion. */
function qFromBasis(x, y, z, o) {
  const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2];
  const tr = m00 + m11 + m22;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    o[3] = 0.25 / s; o[0] = (m21 - m12) * s; o[1] = (m02 - m20) * s; o[2] = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    o[3] = (m21 - m12) / s; o[0] = 0.25 * s; o[1] = (m01 + m10) / s; o[2] = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    o[3] = (m02 - m20) / s; o[0] = (m01 + m10) / s; o[1] = 0.25 * s; o[2] = (m12 + m21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    o[3] = (m10 - m01) / s; o[0] = (m02 + m20) / s; o[1] = (m12 + m21) / s; o[2] = 0.25 * s;
  }
  return o;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function cross(a, b, o) {
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0];
  o[0] = x; o[1] = y; o[2] = z; return o;
}
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a; }
/** nlerp a -> b by w into a (hemisphere corrected). */
export function qnlerp(a, b, w) {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -w : w, k = 1 - w;
  a[0] = a[0] * k + b[0] * s; a[1] = a[1] * k + b[1] * s; a[2] = a[2] * k + b[2] * s; a[3] = a[3] * k + b[3] * s;
  const l = 1 / (Math.hypot(a[0], a[1], a[2], a[3]) || 1);
  a[0] *= l; a[1] *= l; a[2] *= l; a[3] *= l;
  return a;
}

const THIGH = Math.hypot(...TOY_REST.kneeL), SHIN = Math.hypot(...TOY_REST.footL);
const UPPER = Math.hypot(...TOY_REST.elbowL), FORE = Math.hypot(...TOY_REST.handL);

/** World (body-space) transform of a rider bone: pos + quat, walking its parent chain. */
const _chain = [];
export function riderWorld(pose, bone, outP, outQ) {
  _chain.length = 0;
  for (let b = bone; b; b = TOY_PARENT[b]) _chain.push(b);
  outP[0] = 0; outP[1] = 0; outP[2] = 0; outQ[0] = 0; outQ[1] = 0; outQ[2] = 0; outQ[3] = 1;
  const q = _tq, t = _tv;
  for (let i = _chain.length - 1; i >= 0; i--) {
    const b = _chain[i];
    if (b === 'root') { const o = pose.L.tindex.root * 3; t[0] = pose.t[o]; t[1] = pose.t[o + 1]; t[2] = pose.t[o + 2]; }
    else { t[0] = TOY_REST[b][0]; t[1] = TOY_REST[b][1]; t[2] = TOY_REST[b][2]; }
    qrot(outQ, t, t);
    outP[0] += t[0]; outP[1] += t[1]; outP[2] += t[2];
    pose.getQ(b, q);
    qmul(outQ, q, outQ);
  }
}
const _tq = [0, 0, 0, 1], _tv = [0, 0, 0];

/** World transform of a vehicle bone (attached bones are not supported here: they ride the hands). */
const _vchain = [];
export function vehicleWorld(pose, bone, outP, outQ) {
  const rig = VEHICLE_RIGS[pose.L.vehicle];
  _vchain.length = 0;
  for (let b = rig.byName[bone]; b; b = b.parent ? rig.byName[b.parent] : null) _vchain.push(b);
  outP[0] = 0; outP[1] = 0; outP[2] = 0; outQ[0] = 0; outQ[1] = 0; outQ[2] = 0; outQ[3] = 1;
  const t = _tv, q = _tq;
  for (let i = _vchain.length - 1; i >= 0; i--) {
    const b = _vchain[i];
    const ti = pose.L.tindex[b.name];
    if (ti !== undefined) { t[0] = pose.t[ti * 3]; t[1] = pose.t[ti * 3 + 1]; t[2] = pose.t[ti * 3 + 2]; }
    else { t[0] = b.rest[0]; t[1] = b.rest[1]; t[2] = b.rest[2]; }
    qrot(outQ, t, t);
    outP[0] += t[0]; outP[1] += t[1]; outP[2] += t[2];
    pose.getQ(b.name, q);
    qmul(outQ, q, outQ);
  }
}
for (const rig of Object.values(VEHICLE_RIGS)) rig.byName = Object.fromEntries(rig.bones.map((b) => [b.name, b]));

/** A mount's world position + rotation (rotation includes the mount yaw). */
const _my = [0, 0, 0, 1];
export function mountWorld(pose, name, outP, outQ) {
  const m = VEHICLE_RIGS[pose.L.vehicle].mounts[name];
  vehicleWorld(pose, m.bone, outP, outQ);
  qrot(outQ, m.p, _tv);
  outP[0] += _tv[0]; outP[1] += _tv[1]; outP[2] += _tv[2];
  if (m.yaw) qmul(outQ, qaxis(0, 1, 0, m.yaw, _my), outQ);
}

// scratch
const H = [0, 0, 0], Hq = [0, 0, 0, 1], K = [0, 0, 0], Kq = [0, 0, 0, 1], A = [0, 0, 0], Aq = [0, 0, 0, 1];
const d = [0, 0, 0], pp = [0, 0, 0], ax = [0, 0, 0], ay = [0, 0, 0], az = [0, 0, 0], qw = [0, 0, 0, 1];
const qa = [0, 0, 0, 1], qb = [0, 0, 0, 1], qc = [0, 0, 0, 1], mp = [0, 0, 0], mq = [0, 0, 0, 1], ft = [0, 0, 0];
const TOES_BOARD = qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]);
const ANKLE_OFF = [0, ANKLE_HEIGHT, 0.035];

function solveChain(len1, len2, S, target, pole, sign, out) {
  // returns upper-bone world quat in `out`, the joint angle (0 = straight) as return value
  d[0] = target[0] - S[0]; d[1] = target[1] - S[1]; d[2] = target[2] - S[2];
  const dist = Math.max(1e-4, Math.min(len1 + len2 - 1e-4, Math.hypot(d[0], d[1], d[2])));
  norm(d);
  const pd = dot(pole, d);
  pp[0] = pole[0] - d[0] * pd; pp[1] = pole[1] - d[1] * pd; pp[2] = pole[2] - d[2] * pd;
  if (Math.hypot(pp[0], pp[1], pp[2]) < 1e-5) { pp[0] = 0; pp[1] = 0; pp[2] = -sign; }
  norm(pp);
  const a1 = Math.acos(Math.max(-1, Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist))));
  const aj = Math.acos(Math.max(-1, Math.min(1, (len1 * len1 + len2 * len2 - dist * dist) / (2 * len1 * len2))));
  const c = Math.cos(a1), s = Math.sin(a1);
  // bone direction; the bone's local -Y runs along it
  ay[0] = -(d[0] * c + pp[0] * s); ay[1] = -(d[1] * c + pp[1] * s); ay[2] = -(d[2] * c + pp[2] * s);
  norm(ay);
  // joint bends toward the pole: legs bend toward local -Z (knee forward), arms toward +Z
  const pd2 = dot(pp, ay);
  az[0] = sign * (pp[0] - ay[0] * pd2); az[1] = sign * (pp[1] - ay[1] * pd2); az[2] = sign * (pp[2] - ay[2] * pd2);
  norm(az);
  cross(ay, az, ax); norm(ax);
  cross(ax, ay, az); norm(az);
  qFromBasis(ax, ay, az, out);
  return Math.PI - aj;
}

/**
 * Leg IK: lock side's ankle onto a vehicle mount (feet flat in the binding / on the pedal / on the ski), keeping
 * the knee pointing where the blended pose points it. weight 0..1 blends from the pose's FK.
 */
export function ikFootToMount(pose, side, mount, weight, vehicle) {
  if (weight <= 0.001) return;
  const hip = side === 'L' ? 'hipL' : 'hipR', knee = side === 'L' ? 'kneeL' : 'kneeR', foot = side === 'L' ? 'footL' : 'footR';
  // current chain (for the knee direction)
  riderWorld(pose, 'hips', mp, mq);
  qrot(mq, TOY_REST[hip], H); H[0] += mp[0]; H[1] += mp[1]; H[2] += mp[2];
  riderWorld(pose, knee, K, Kq);
  riderWorld(pose, foot, A, Aq);
  // target: ankle above the mount, boot in the mount's frame
  mountWorld(pose, mount, ft, qc);
  if (vehicle === 'board') qmul(qc, TOES_BOARD, qc);
  qrot(qc, ANKLE_OFF, d);
  const tx = ft[0] + d[0], ty = ft[1] + d[1], tz = ft[2] + d[2];
  // pole = the knee's offset from the hip->ankle line now
  d[0] = A[0] - H[0]; d[1] = A[1] - H[1]; d[2] = A[2] - H[2]; norm(d);
  const kx = K[0] - H[0], ky = K[1] - H[1], kz = K[2] - H[2];
  const kd = kx * d[0] + ky * d[1] + kz * d[2];
  const pole = [kx - d[0] * kd, ky - d[1] * kd, kz - d[2] * kd];
  if (Math.hypot(pole[0], pole[1], pole[2]) < 1e-4) { pole[0] = 0; pole[1] = 0; pole[2] = -1; }
  ft[0] = tx; ft[1] = ty; ft[2] = tz;
  const kneeAng = solveChain(THIGH, SHIN, H, ft, pole, -1, qw);
  // locals: hip = hips^-1 * qw ; knee = Rx(-angle) ; foot = (qw * knee)^-1 * boot
  qmul(qinv(mq, qa), qw, qa);
  qaxis(1, 0, 0, -kneeAng, qb);
  const qk = qmul(qw, qb, [0, 0, 0, 0]);
  const qf = qmul(qinv(qk, qk), qc, [0, 0, 0, 0]);
  _apply(pose, hip, qa, weight);
  _apply(pose, knee, qb, weight);
  _apply(pose, foot, qf, weight);
}

/** Arm IK: put side's wrist 0.07 above a mount (the glove wraps the grip), elbow where the pose points it. */
export function ikHandToMount(pose, side, mount, weight) {
  if (weight <= 0.001) return;
  const arm = side === 'L' ? 'armL' : 'armR', elbow = side === 'L' ? 'elbowL' : 'elbowR', hand = side === 'L' ? 'handL' : 'handR';
  riderWorld(pose, 'chest', mp, mq);
  qrot(mq, TOY_REST[arm], H); H[0] += mp[0]; H[1] += mp[1]; H[2] += mp[2];
  riderWorld(pose, elbow, K, Kq);
  riderWorld(pose, hand, A, Aq);
  mountWorld(pose, mount, ft, qc);
  qrot(qc, [0, 0.07, 0], d);
  const tx = ft[0] + d[0], ty = ft[1] + d[1], tz = ft[2] + d[2];
  d[0] = A[0] - H[0]; d[1] = A[1] - H[1]; d[2] = A[2] - H[2]; norm(d);
  const kx = K[0] - H[0], ky = K[1] - H[1], kz = K[2] - H[2];
  const kd = kx * d[0] + ky * d[1] + kz * d[2];
  const pole = [kx - d[0] * kd, ky - d[1] * kd, kz - d[2] * kd];
  if (Math.hypot(pole[0], pole[1], pole[2]) < 1e-4) { pole[0] = 0; pole[1] = -0.4; pole[2] = 0.6; }
  ft[0] = tx; ft[1] = ty; ft[2] = tz;
  const elbAng = solveChain(UPPER, FORE, H, ft, pole, 1, qw);
  qmul(qinv(mq, qa), qw, qa);
  qaxis(1, 0, 0, elbAng, qb);
  _apply(pose, arm, qa, weight);
  _apply(pose, elbow, qb, weight);
}

const _cur = [0, 0, 0, 1];
function _apply(pose, bone, q, w) {
  pose.getQ(bone, _cur);
  if (w < 1) qnlerp(_cur, q, w);
  else { _cur[0] = q[0]; _cur[1] = q[1]; _cur[2] = q[2]; _cur[3] = q[3]; }
  pose.setQ(bone, _cur[0], _cur[1], _cur[2], _cur[3]);
}

/** Ankle world position (tests). */
export function ankleWorld(pose, side, out = [0, 0, 0]) {
  const q = [0, 0, 0, 1];
  riderWorld(pose, side === 'L' ? 'footL' : 'footR', out, q);
  return out;
}
export const IK_LENGTHS = { THIGH, SHIN, UPPER, FORE };
