// Channels to the 22-bone pose on the shared toy rig (PLAN.md section 3): the board, the hips, the spine split over
// the torso and chest, the legs' IK onto the bindings, the arms' IK to their targets and the head. The rig-level
// work is riderAnimKeys.js poseFromKey (the board-frame key solver: feet on the bindings, wrists on targets); this
// file maps the channels onto a key and adds the grab: the grab hand travels from its free target to the board
// mount by `reach`.
import { poseFromKey, armTo, gripPoint } from '../riderAnimKeys.js';
import { riderWorld, qrot, ankleWorld, mountWorld } from '../../vendor/apex/ik.js';
import { TOY_REST } from '../../vendor/apex/rig.js';
import { fromArc, ARM } from './arms.js';

/** m: hips joint over the board at the leg's floor (ankle 0.205 over the board, the leg 0.34, and room for the hips' pitch and shift) */
export const LEG_FLOOR = 0.6;
export const LEG_FLOOR_AIR = 0.45;
/** m: (P12) hip joint to ankle, at least (the J8 gate's 0.34 and a little room) */
export const LEG_MIN_3D = 0.352;
/** (grab reach) the board comes to the grab hand where the shoulder is further from the grip than GRAB_REACH x ARM, by at most GRAB_PULL m */
export const GRAB_REACH = 0.96, GRAB_PULL = 0.06, GRAB_TWIST = 56 * Math.PI / 180;
const _lh = [0, 0, 0], _lq = [0, 0, 0, 1], _lo = [0, 0, 0], _la = [0, 0, 0];
const key = { hip: [0, 0.7, 0], head: [0, 0], hL: [0, 0, 0], hR: [0, 0, 0], aL: null, aR: null, eL: null, eR: null, board: [0, 0, 0], boardP: [0, 0, 0] };
const _w = [0, 0, 0], _q = [0, 0, 0, 1], _g = [0, 0, 0], _t = [0, 0, 0];

/** Write channel values `c` into `pose`. grab: { hand: 'L' | 'R', mount } or null. */
export function solvePose(c, pose, grab = null, grab2 = null) {
  key.hip[0] = c.hipX; key.hip[1] = Math.max(0.36, Math.min(0.86, c.hipY)); key.hip[2] = c.hipZ;
  key.yaw = c.yaw; key.bend = c.bend; key.roll = c.roll;
  key.twist = c.twist; key.lean = c.lean; key.side = c.side;
  key.head[0] = c.headY; key.head[1] = c.headP;
  // (placeholders: poseFromKey solves the arms once, then they are re-aimed from the real shoulders below)
  key.hL[0] = key.hip[0] + 0.3; key.hL[1] = key.hip[1]; key.hL[2] = key.hip[2] - 0.3;
  key.hR[0] = key.hip[0] + 0.3; key.hR[1] = key.hip[1]; key.hR[2] = key.hip[2] + 0.3;
  key.board[0] = c.bPitch; key.board[1] = c.bYaw; key.board[2] = c.bRoll;
  // the leg's floor (hip joint to ankle 0.34 m, the old gates' J8): the hips never come nearer the board than LEG_FLOOR;
  // a deeper crouch reads through the figure's squash and the chest's fold instead
  key.boardP[0] = c.bX || 0; key.boardP[2] = c.bZ || 0;
  // (P10, P12) a board pulled up in the air (a spin's or a flip's tuck) may come nearer: their tucks fold the legs to about
  // 0.55 of their length, which the ground's rule kept the board from (the spin stood tall)
  // (P12: 0.45 now that the legs are kept whole in three dimensions below, so the spin and flip tucks fold as deep as theirs)
  // (P11) not on the snow: a press's or a slash's board is raised to keep its end or edge on the snow, not pulled up
  // (P14) the ground too: the legs are kept whole by the three-dimensional guard below, so a crouch with the hips back
  // over the heels sits as deep as Shredders' (preparestraight: hipY 0.53, the legs still 0.35 m or more)
  const floor = LEG_FLOOR_AIR;
  key.boardP[1] = Math.min(c.bY, key.hip[1] - floor);
  if (key.hip[1] - key.boardP[1] < floor) key.hip[1] = key.boardP[1] + floor;
  // (P11) a board on its edge (a slash) tips the ankles toward the hips' side: the floor as a distance from them
  const br = c.bRoll || 0;
  if (Math.abs(br) > 0.05) {
    const ax = key.boardP[0] - 0.205 * Math.sin(br), ay = key.boardP[1] + 0.205 * Math.cos(br), need = floor - 0.205, dx = key.hip[0] - ax;
    if (dx * dx + (key.hip[1] - ay) ** 2 < need * need) key.hip[1] = ay + Math.sqrt(Math.max(0, need * need - dx * dx));
  }
  key.knee = c.knee;
  poseFromKey(key, pose);
  // (P12) the legs whole in three dimensions too (J8): a board turned and shifted under the hips (a copied grab, or the
  // blend between two of them) can bring a binding nearer a hip joint than the vertical floor sees; the board then
  // moves straight away from that hip by the shortfall, and the pose is solved again
  legGuard(c, pose);
  // (grab reach) the board comes to the hand: where the grab shoulder is further from the grip than GRAB_REACH of the
  // arm (a blend between two fitted grabs, a stalefish in a spin), the board moves toward that shoulder by the
  // shortfall, at most GRAB_PULL in all and by the reach's weight; then the legs' guard again
  if (grab && c.reach > 0.01 && c.bY > 0.05 && !c.ground && !c.noPull) {
    const r0 = Math.min(1, c.reach), k0 = r0 * r0 * (3 - 2 * r0);
    let room = GRAB_PULL;
    for (let pass = 0; pass < 2 && room > 1e-4; pass++) {
      shoulderOf(pose, grab.hand, _sh); gripOf(pose, grab, _g);
      const dx = _sh[0] - _g[0], dy = _sh[1] - _g[1], dz = _sh[2] - _g[2], n = Math.hypot(dx, dy, dz) || 1, short = Math.min(room, n - GRAB_REACH * ARM);
      if (short <= 1e-4) break;
      room -= short;
      // never by twisting a thigh over (J9): the pull is halved until the thighs keep under GRAB_TWIST, or as they were
      const tw0 = Math.max(GRAB_TWIST, thighTwist(pose)), bx = key.boardP[0], by = key.boardP[1], bz = key.boardP[2];
      for (let f = 1, i = 0; i < 4; i++, f *= 0.5) {
        const m = i === 3 ? 0 : short * k0 * f;
        key.boardP[0] = bx + dx / n * m; key.boardP[1] = by + dy / n * m; key.boardP[2] = bz + dz / n * m;
        poseFromKey(key, pose); legGuard(c, pose);
        if (thighTwist(pose) <= tw0 + 1e-6) break;
      }
    }
  }
  // the arms on their arcs, from the shoulders where the spine put them
  for (const side of ['L', 'R']) {
    shoulderOf(pose, side, _sh);
    if (side === 'L') fromArc('L', c.hLa, c.hLe, c.hLr, _sh, _tt); else fromArc('R', c.hRa, c.hRe, c.hRr, _sh, _tt);
    armTo(pose, side, _tt, elbowPole(side, _sh, _tt, _pole));
  }
  const r = Math.max(0, Math.min(1, c.reach));
  if (grab && r > 0.01) {
    const side = grab.hand;
    riderWorld(pose, `hand${side}`, _w, _q);
    gripOf(pose, grab, _g);
    const k = r * r * (3 - 2 * r);
    for (let i = 0; i < 3; i++) _t[i] = _w[i] + (_g[i] - _w[i]) * k;
    // the elbow's pole from the same swing as a free arm's, so the reach never turns the upper arm over
    shoulderOf(pose, side, _sh);
    armTo(pose, side, _t, elbowPole(side, _sh, _t, _pole));
  }
  // (slice 2) a two-hand grab's second hand: grab2 { hand, grip }, from its free target to its grip by `reach2`
  const r2 = Math.max(0, Math.min(1, c.reach2 || 0));
  if (grab2 && r2 > 0.01) {
    const side = grab2.hand;
    riderWorld(pose, `hand${side}`, _w, _q);
    gripOf(pose, grab2, _g);
    const k = r2 * r2 * (3 - 2 * r2);
    for (let i = 0; i < 3; i++) _t[i] = _w[i] + (_g[i] - _w[i]) * k;
    shoulderOf(pose, side, _sh);
    armTo(pose, side, _t, elbowPole(side, _sh, _t, _pole));
  }
  return pose;
}

const _cp = [0, 0, 0], _cq = [0, 0, 0, 1], _sh = [0, 0, 0], _tt = [0, 0, 0], _so = [0, 0, 0], _pole = [0, 0, 0];
const _iq = [0, 0, 0, 1], _d = [0, 0, 0], _sw = [0, 0, 0, 1];
/**
 * The elbow's pole for a wrist at `t`: the rest arm (hanging, the elbow pointing back) swung by the shortest turn to
 * point at the target. A pure swing from the rest has no twist about the arm (J9), and it only turns over for a target
 * straight up from the shoulder, which no pose asks for (overhead hands go up and forward or back).
 * The chest's frame (riderWorld left it in _cq): the figure faces -Z, its left is -X; the rest arm hangs along -Y.
 */
function elbowPole(side, sh, t, out) {
  _iq[0] = -_cq[0]; _iq[1] = -_cq[1]; _iq[2] = -_cq[2]; _iq[3] = _cq[3];
  _d[0] = t[0] - sh[0]; _d[1] = t[1] - sh[1]; _d[2] = t[2] - sh[2];
  qrot(_iq, _d, _d);
  const l = Math.hypot(_d[0], _d[1], _d[2]) || 1; _d[0] /= l; _d[1] /= l; _d[2] /= l;
  // swing quaternion from (0, -1, 0) to d: axis (0,-1,0) x d = (-d.z, 0, d.x), w = 1 + (0,-1,0).d
  const ax = -_d[2], az = _d[0], w = Math.max(1e-3, 1 - _d[1]);
  const n = Math.hypot(ax, az, w);
  _sw[0] = ax / n; _sw[1] = 0; _sw[2] = az / n; _sw[3] = w / n;
  out[0] = 0; out[1] = 0; out[2] = 1; // the rest elbow points back
  qrot(_sw, out, out);
  return qrot(_cq, out, out);
}
function shoulderOf(pose, side, out) {
  riderWorld(pose, 'chest', _cp, _cq); // (leaves the chest's turn in _cq for elbowPole)
  qrot(_cq, TOY_REST[`arm${side}`], _so);
  out[0] = _cp[0] + _so[0]; out[1] = _cp[1] + _so[1]; out[2] = _cp[2] + _so[2];
  return out;
}

const _bp = [0, 0, 0], _bq = [0, 0, 0, 1], _bo = [0, 0, 0];
/** (grab reach) where the grab hand's wrist holds the board: grab.grip (board frame from its centre: Shredders' own
 * wrist on their board), placed from the toeMid mount (0.13 toward the toes and 0.03 up from the centre), else the
 * mount's grip point. */
export function gripOf(pose, grab, out) {
  if (!grab.grip) return gripPoint(pose, grab.mount, out);
  mountWorld(pose, 'toeMid', _bp, _bq); qrot(_bq, [grab.grip[0] - 0.13, grab.grip[1] - 0.03, grab.grip[2]], _bo);
  out[0] = _bp[0] + _bo[0]; out[1] = _bp[1] + _bo[1]; out[2] = _bp[2] + _bo[2]; return out;
}

/** (P12) the legs' 3D guard: hip joint to ankle at least LEG_MIN_3D (see solvePose) */
function legGuard(c, pose) {
  for (let pass = 0; pass < 2; pass++) {
    riderWorld(pose, 'hips', _lh, _lq);
    let need = 0; const dir = [0, 0, 0];
    for (const s of ['L', 'R']) {
      qrot(_lq, TOY_REST[`hip${s}`], _lo); ankleWorld(pose, s, _la);
      const dx = _la[0] - _lh[0] - _lo[0], dy = _la[1] - _lh[1] - _lo[1], dz = _la[2] - _lh[2] - _lo[2], n = Math.hypot(dx, dy, dz) || 1;
      if (LEG_MIN_3D - n > need) { need = LEG_MIN_3D - n; dir[0] = dx / n; dir[1] = dy / n; dir[2] = dz / n; }
    }
    if (need <= 0) break;
    // in the air the board moves away from the hip; on the snow (the board stays on it) the hips rise
    if (c.bY > 0.05 && !c.ground) { key.boardP[0] += dir[0] * need; key.boardP[1] += dir[1] * need; key.boardP[2] += dir[2] * need; }
    else key.hip[1] += need / Math.max(0.3, -dir[1]);
    poseFromKey(key, pose);
  }
}

/** rad: the larger of the two thighs' twist about their own length (the J9 measure). */
function thighTwist(pose) {
  let tw = 0; const L = pose.L, q = pose.q;
  for (const [b, ch] of [['hipL', 'kneeL'], ['hipR', 'kneeR']]) {
    const o = L.index[b] * 4, a = TOY_REST[ch], l = Math.hypot(a[0], a[1], a[2]);
    let t = 2 * Math.atan2((q[o] * a[0] + q[o + 1] * a[1] + q[o + 2] * a[2]) / l, q[o + 3]);
    while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI;
    tw = Math.max(tw, Math.abs(t));
  }
  return tw;
}
