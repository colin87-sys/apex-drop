// Channels to the 22-bone pose on the shared toy rig (PLAN.md section 3): the board, the hips, the spine split over
// the torso and chest, the legs' IK onto the bindings, the arms' IK to their targets and the head. The rig-level
// work is riderAnimKeys.js poseFromKey (the board-frame key solver: feet on the bindings, wrists on targets); this
// file maps the channels onto a key and adds the grab: the grab hand travels from its free target to the board
// mount by `reach`.
import { poseFromKey, armTo, gripPoint } from '../riderAnimKeys.js';
import { riderWorld, vehicleWorld, qrot, qmul, qaxis, ankleWorld, mountWorld } from '../../vendor/apex/ik.js';
import { ANKLE_HEIGHT } from '../../vendor/apex/vehicleRigs.js';
import { TOY_REST } from '../../vendor/apex/rig.js';
import { fromArc, ARM } from './arms.js';

/** m: hips joint over the board at the leg's floor (ankle 0.205 over the board, the leg 0.34, and room for the hips' pitch and shift) */
export const LEG_FLOOR = 0.6;
export const LEG_FLOOR_AIR = 0.45;
/** m: (P12) hip joint to ankle, at least (the J8 gate's 0.34 and a little room) */
export const LEG_MIN_3D = 0.352;
/** m: (feet fix) hip joint to ankle, at most: 1.5 cm short of the whole leg (0.65), so a binding the board's turn swings
 * out of the leg's reach brings the board back in to the foot instead of leaving the ankle short of it (J14). Not
 * nearer the whole leg than this: a knee within a few mm of straight turns 16 to 22 deg a frame (J3; at 0.635: 12) */
export const LEG_MAX_3D = 0.635;
/** rad: (feet fix) the most a thigh twists about its own length (J9's limit is 60 deg); see riderAnimKeys.js limitThigh */
export const THIGH_MAX = 45 * Math.PI / 180;
/** (feet fix) the share of the board's yaw the knees' direction takes. 0: `knee` stays in the rider's frame. At 1 the
 * boots sit squarer on the shins under a yawed board (mute's tweak 80 deg to 30), but the knees then swing with every
 * fast board turn: J3 15.7 in a cork's indy and 19 under indy.poke (limit 15). Left as the lever for a later pass */
export const KNEE_FOLLOW = 0;
/** (grab reach) the board comes to the grab hand where the shoulder is further from the grip than GRAB_REACH x ARM, by at most GRAB_PULL m */
export const GRAB_REACH = 0.96, GRAB_PULL = 0.06, GRAB_TWIST = 56 * Math.PI / 180;
const _lh = [0, 0, 0], _lq = [0, 0, 0, 1], _lo = [0, 0, 0], _la = [0, 0, 0];
const key = { hip: [0, 0.7, 0], head: [0, 0], hL: [0, 0, 0], hR: [0, 0, 0], aL: null, aR: null, eL: null, eR: null, board: [0, 0, 0], boardP: [0, 0, 0] };
const _w = [0, 0, 0], _q = [0, 0, 0, 1], _g = [0, 0, 0], _t = [0, 0, 0];

/** Write channel values `c` into `pose`. grab: { hand: 'L' | 'R', mount } or null. */
export function solvePose(c, pose, grab = null, grab2 = null, deck = false) {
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
  // (feet fix) the knees' direction, with KNEE_FOLLOW of the board's yaw (0 today)
  key.knee = c.knee + (c.bYaw || 0) * KNEE_FOLLOW;
  // (feet fix) the board is placed with the knees as the seed aims them (the guards below read the seed's own thigh
  // twist, as they always have); the thighs' limit goes on last, once the board is where it stays
  key.thighMax = null;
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
  // (feet fix) each knee turned by the least that keeps its thigh's twist under THIGH_MAX (riderAnimKeys.js limitThigh):
  // the ankles and the board stay where they are
  key.thighMax = THIGH_MAX; poseFromKey(key, pose);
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
  // (grabfit) while one of DECK_GRABS is held (deck), neither arm through the deck: see deckGuard
  // (not in a fit's measure, noPull: the fits see the pose as they always have)
  if (deck && grab && !c.noPull) deckGuard(pose, grab, grab2, r, r2); else { DECK_MOVED.L = 0; DECK_MOVED.R = 0; }
  return pose;
}

// (grabfit [ours]) The arms kept off the deck while a grab is held. The free arm's sequences and the grab hand's way to
// its grip are authored without the board: as a crail's nose comes up the free forearm went through it (6.8 cm), and a
// japan's hand passed through the toe edge on its reach (4.4 cm; /mnt/project-files/animation-port/CLIPPING.md). Each
// arm's points (upper arm, forearm, hand: the capsules of tests/animPortPen.mjs) are measured against the deck slab of
// riderBoard.js; where one is more than DECK_TOL inside, the wrist target moves by that much off either face of the deck
// or past either edge, whichever leaves the arm least deep (the elbow follows), up to DECK_PASSES times. A hand closing
// on its grip (reach 0.7 to 0.95) has the points within GRIP_NEAR of the grip left out by degrees: it holds the board
// there. Under DECK_TOL nothing moves, so a pose that already clears the board is unchanged. A shoulder in the deck is
// not this guard's: the grab's fit keeps the upper arms clear (tools/shredders/fit_grabs.mjs --pen, --grab3).
// Only the grabs re-fitted for it (DECK_GRABS, by the held grab's name, its sub-branches included): every other move's
// pose is left as it was.
export const DECK_GRABS = new Set(['seatbelt', 'crail', 'japan']);
// and the two-hand grabs held on those bodies, while the second hand is in: the rocket's is the crail's (poses.js GRAB3_TWO)
export const DECK_TWO = new Set(['nose']);
export const DECK_TOL = 0.004, DECK_PASSES = 4, GRIP_NEAR = 0.12;
const DECK_L = 0.78;
const _sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const deckHw = (z) => { const s = Math.abs(z) / DECK_L; return 0.126 - 0.012 * Math.cos(s * Math.PI * 0.5) + 0.016 * _sm(0.6, 0.9, s); };
const deckYc = (z) => 0.011 + Math.pow(_sm(0.76, 1.0, Math.abs(z) / DECK_L), 1.4) * 0.085;
const deckTh = (z) => 0.02 - 0.006 * _sm(0.7, 1, Math.abs(z) / DECK_L);
/** signed distance (m) of a board-local point to the deck (negative inside); riderBoard.js's deck */
export function deckDist(x, y, z) {
  const zc = Math.max(-DECK_L, Math.min(DECK_L, z));
  const dx = Math.abs(x) - deckHw(zc), dy = Math.abs(y - deckYc(zc)) - deckTh(zc) / 2, dz = Math.abs(z) - DECK_L;
  const ox = Math.max(dx, 0), oy = Math.max(dy, 0), oz = Math.max(dz, 0);
  return Math.hypot(ox, oy, oz) + Math.min(Math.max(dx, dy, dz), 0);
}
const ARM_CAPS = [['arm', 'elbow', 0.08], ['elbow', 'hand', 0.065], ['hand', null, 0.045]];
const _dbp = [0, 0, 0], _dbq = [0, 0, 0, 1], _dbi = [0, 0, 0, 1], _da = [0, 0, 0], _db = [0, 0, 0], _dv = [0, 0, 0], _dl2 = [0, 0, 0], _dq = [0, 0, 0, 1], _dg = [0, 0, 0], _dn = [0, 0, 0];
/** the deepest any of the arm's points is inside the deck, less its radius (m; <= 0: clear) */
function armDepth(pose, side, grip, near) {
  let d = -1;
  for (const [a, b, rad] of ARM_CAPS) {
    riderWorld(pose, `${a}${side}`, _da, _dq);
    if (b) riderWorld(pose, `${b}${side}`, _db, _dq);
    else { qrot(_dq, [0, -0.06, 0], _db); _db[0] += _da[0]; _db[1] += _da[1]; _db[2] += _da[2]; }
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      _dv[0] = _da[0] + (_db[0] - _da[0]) * t; _dv[1] = _da[1] + (_db[1] - _da[1]) * t; _dv[2] = _da[2] + (_db[2] - _da[2]) * t;
      if (grip && a !== 'arm' && Math.hypot(_dv[0] - grip[0], _dv[1] - grip[1], _dv[2] - grip[2]) < near) continue;
      _dv[0] -= _dbp[0]; _dv[1] -= _dbp[1]; _dv[2] -= _dbp[2]; qrot(_dbi, _dv, _dl2);
      const x = rad - deckDist(_dl2[0], _dl2[1], _dl2[2]);
      if (x > d) d = x;
    }
  }
  return d;
}
/** Both arms of `pose` off the deck (see above); r, r2: the grab hand's and the second hand's reach (0..1). Also run by
 * the pose animator after its arm rate limit (index.js limitArms), which would otherwise hold an arm in the board. */
export function deckGuard(pose, grab, grab2 = null, r = 1, r2 = 0) {
  DECK_MOVED.L = 0; DECK_MOVED.R = 0;
  if (!grab) return pose;
  for (const side of ['L', 'R']) deckGuardArm(pose, side, grab, grab2, r, r2);
  return pose;
}
function deckGuardArm(pose, side, grab, grab2, r, r2) {
  vehicleWorld(pose, 'board', _dbp, _dbq);
  _dbi[0] = -_dbq[0]; _dbi[1] = -_dbq[1]; _dbi[2] = -_dbq[2]; _dbi[3] = _dbq[3];
  const holds = grab.hand === side && r > 0.01 ? grab : grab2 && grab2.hand === side && r2 > 0.01 ? grab2 : null;
  const grip = holds ? gripOf(pose, holds, _dg) : null;
  // (the hand on its way to or off its grip is guarded too: only as it closes on it is the board its to hold)
  const rr = holds === grab ? r : r2, near = GRIP_NEAR * _sm(0.7, 0.95, rr);
  let d = armDepth(pose, side, grip, near);
  if (d <= DECK_TOL) return;
  DECK_MOVED[side] = 1;
  riderWorld(pose, `hand${side}`, _t, _q);
  _t0[0] = _t[0]; _t0[1] = _t[1]; _t0[2] = _t[2];
  // each pass: the wrist moved by the depth off the deck's face (either one) or past either edge, whichever leaves the
  // arm least deep; no move that does not help
  for (let pass = 0; pass < DECK_PASSES && d > DECK_TOL; pass++) {
    const m = d - DECK_TOL + 0.003;
    let bestD = d, bi = -1;
    for (let i = 0; i < DECK_DIRS.length; i++) {
      qrot(_dbq, DECK_DIRS[i], _dn);
      _tt[0] = _t[0] + _dn[0] * m; _tt[1] = _t[1] + _dn[1] * m; _tt[2] = _t[2] + _dn[2] * m;
      shoulderOf(pose, side, _sh); armTo(pose, side, _tt, elbowPole(side, _sh, _tt, _pole));
      const di = armDepth(pose, side, grip, near);
      if (di < bestD - 1e-5) { bestD = di; bi = i; }
    }
    if (bi < 0) break;
    qrot(_dbq, DECK_DIRS[bi], _dn);
    _t[0] += _dn[0] * m; _t[1] += _dn[1] * m; _t[2] += _dn[2] * m; d = bestD;
  }
  shoulderOf(pose, side, _sh); armTo(pose, side, _t, elbowPole(side, _sh, _t, _pole));
}
const DECK_DIRS = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], _t0 = [0, 0, 0];
/** which arms the last deck guard moved (1) or left (0): the pose animator's arm rate limit lets those turn faster
 * (index.js DECK_RATE), or it would hold them in the board the guard took them out of */
export const DECK_MOVED = { L: 0, R: 0 };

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

const _TOES = qaxis(0, 1, 0, -Math.PI / 2, [0, 0, 0, 1]), _mp = [0, 0, 0], _mq = [0, 0, 0, 1], _mo = [0, 0, 0];
const BIND = { L: 'bindFront', R: 'bindBack' };
/**
 * The legs' 3D guard: hip joint to ankle at least LEG_MIN_3D (P12, see solvePose) and, (feet fix) to the ankle's place
 * on its binding, at most LEG_MAX_3D. The leg's solve stops at the leg's whole length: a binding further off than that
 * (a board yawed or pitched about its centre swings a foot 0.2 m) left the ankle short of it, the foot off the board.
 */
function legGuard(c, pose) {
  const air = c.bY > 0.05 && !c.ground;
  _pin.L = 0; _pin.R = 0;
  for (let pass = 0; pass < 5; pass++) {
    riderWorld(pose, 'hips', _lh, _lq);
    // each leg's hip-to-binding line, and how much longer (+) or shorter (-) it has to be
    let worst = 0;
    for (const s of ['L', 'R']) {
      qrot(_lq, TOY_REST[`hip${s}`], _lo);
      // where the ankle belongs: over its binding (the solved ankle is this, or short of it)
      mountWorld(pose, BIND[s], _mp, _mq); qmul(_mq, _TOES, _mq); _la[0] = 0; _la[1] = ANKLE_HEIGHT; _la[2] = 0.035; qrot(_mq, _la, _mo);
      const u = _u[s];
      u[0] = _mp[0] + _mo[0] - _lh[0] - _lo[0]; u[1] = _mp[1] + _mo[1] - _lh[1] - _lo[1]; u[2] = _mp[2] + _mo[2] - _lh[2] - _lo[2];
      const n = Math.hypot(u[0], u[1], u[2]) || 1; u[0] /= n; u[1] /= n; u[2] /= n;
      // (a leg already brought to one of its ends is held there while the other is brought to its own: the board moved
      // for one leg alone can take the other past its end, back and forth)
      if (n < LEG_MIN_3D) _pin[s] = LEG_MIN_3D; else if (n > LEG_MAX_3D) _pin[s] = LEG_MAX_3D;
      _dl[s] = _pin[s] ? _pin[s] - n : 0;
      if (Math.abs(_dl[s]) > Math.abs(worst)) { worst = _dl[s]; _ws = s; }
    }
    if (Math.abs(worst) <= 1e-5) break;
    if (air) {
      // in the air the board moves: along one leg, or (both at an end) by the least shift that sets both lengths
      const uL = _u.L, uR = _u.R, g = uL[0] * uR[0] + uL[1] * uR[1] + uL[2] * uR[2], den = 1 - g * g;
      let a = _dl.L, b = _dl.R, last = false;
      if (_pin.L && _pin.R && den > 0.02) {
        a = (_dl.L - g * _dl.R) / den; b = (_dl.R - g * _dl.L) / den;
        // (an end is a limit, not a length to hold: a leg the other's shift already clears is let go, so the board
        // moves as for the other alone and the pose does not step as a leg comes to its end)
        if ((_pin.L === LEG_MIN_3D) === (a < 0)) { a = 0; b = _dl.R; _pin.L = 0; }
        else if ((_pin.R === LEG_MIN_3D) === (b < 0)) { b = 0; a = _dl.L; _pin.R = 0; }
      } else if (_pin.L && _pin.R && _pin.L !== _pin.R) {
        // (the legs side by side, one too long and one too short: no shift of the board sets both; the foot stays on
        // its binding, the other leg folds past its floor)
        if (_pin.L === LEG_MAX_3D) b = 0; else a = 0;
        last = true;
      } else if (_ws === 'L') b = 0; else a = 0;
      key.boardP[0] += uL[0] * a + uR[0] * b; key.boardP[1] += uL[1] * a + uR[1] * b; key.boardP[2] += uL[2] * a + uR[2] * b;
      if (last) { poseFromKey(key, pose); break; }
    } else {
      // on the snow (the board stays on it) the hips rise, or sink
      const u = _u[_ws];
      key.hip[1] += worst / Math.max(0.3, -u[1]);
    }
    poseFromKey(key, pose);
  }
}
const _u = { L: [0, 0, 0], R: [0, 0, 0] }, _dl = { L: 0, R: 0 }, _pin = { L: 0, R: 0 };
let _ws = 'L';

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
