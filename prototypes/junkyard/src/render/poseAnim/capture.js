// The old animator's pose read back as channel values (P3). Rails, presses and butters, the pipe's lip, the tow, a
// wall ride and a hit's stagger have shapes the old animator already plays (its clips are the video's measures and
// the pack's), but showing its pose meant a cross-fade between two solvers (the P1 fallback, the jank on every rail
// and press). Here its pose becomes a target like any authored one: the hips, spine, head, board and the wrists' arcs
// are measured off it, and the pose animator's springs, squash, look and IK carry the figure there. Inverse of
// riderAnimKeys.js writeKey: hips = Ry(-PI/2 + yaw) Rx(-bend) Rz(roll); torso + chest = Ry(twist) Rx(-lean) Rz(side),
// split 45 / 55; head = Ry(headY) Rx(-headP); board = Ry(yaw) Rx(pitch) Rz(roll).
import { riderWorld, qrot } from '../../vendor/apex/ik.js';
import { TOY_REST } from '../../vendor/apex/rig.js';
import { NOMINAL } from './arms.js';

const HIP_REST = TOY_REST.hips[1];
const _q = [0, 0, 0, 1], _e = [0, 0, 0], _p = [0, 0, 0], _h = [0, 0, 0], _s = [0, 0, 0], _cq = [0, 0, 0, 1], _o = [0, 0, 0];

/** YXZ Euler angles (R = Ry(y) Rx(x) Rz(z)) of quaternion q, into e = [x, y, z]. */
export function eulYXZ(q, e) {
  const [x, y, z, w] = q;
  const m02 = 2 * (x * z + w * y), m22 = 1 - 2 * (x * x + y * y);
  const m12 = 2 * (y * z - w * x), m10 = 2 * (x * y + w * z), m11 = 1 - 2 * (x * x + z * z);
  e[0] = Math.asin(Math.max(-1, Math.min(1, -m12)));
  e[1] = Math.atan2(m02, m22);
  e[2] = Math.atan2(m10, m11);
  return e;
}

const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** Channel-format values (the hands as hLx..hRz, poses.js) of `pose` into `out`. */
export function capture(pose, out) {
  const L = pose.L;
  const rt = L.tindex.root * 3, bt = L.tindex.board * 3;
  out.hipX = pose.t[rt]; out.hipY = pose.t[rt + 1] + HIP_REST; out.hipZ = pose.t[rt + 2];
  pose.getQ('hips', _q); eulYXZ(_q, _e);
  out.bend = -_e[0]; out.yaw = wrap(_e[1] + Math.PI / 2); out.roll = _e[2];
  let lean = 0, twist = 0, side = 0;
  for (const b of ['torso', 'chest']) { pose.getQ(b, _q); eulYXZ(_q, _e); lean -= _e[0]; twist += _e[1]; side += _e[2]; }
  out.lean = lean; out.twist = twist; out.side = side;
  pose.getQ('head', _q); eulYXZ(_q, _e);
  out.headP = -_e[0]; out.headY = _e[1];
  pose.getQ('board', _q); eulYXZ(_q, _e);
  out.bPitch = _e[0]; out.bYaw = _e[1]; out.bRoll = _e[2];
  out.bX = pose.t[bt]; out.bY = pose.t[bt + 1]; out.bZ = pose.t[bt + 2];
  // the wrists: from the shoulder where this pose has it, written back as an offset from the nominal shoulder (so
  // the arc the springs run on is this pose's own)
  riderWorld(pose, 'chest', _p, _cq);
  for (const s of ['L', 'R']) {
    qrot(_cq, TOY_REST[`arm${s}`], _o);
    _s[0] = _p[0] + _o[0]; _s[1] = _p[1] + _o[1]; _s[2] = _p[2] + _o[2];
    riderWorld(pose, `hand${s}`, _h, _q);
    const n = NOMINAL[s];
    out[`h${s}x`] = _h[0] - _s[0] + n[0]; out[`h${s}y`] = _h[1] - _s[1] + n[1]; out[`h${s}z`] = _h[2] - _s[2] + n[2];
  }
  return out;
}
