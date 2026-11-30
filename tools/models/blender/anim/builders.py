"""Spec -> Pose for each vehicle (see posekit.py for the spec model).

Common spec keys (all optional):
  root  (x, y, z)        rider root position in body space (crouch = negative y; the hips sit 0.84 above it)
  rootE (rx, ry, rz)     extra root rotation, applied after the vehicle's stance yaw
  hips, torso, chest, head, armL/R, elbowL/R, handL/R, hipL/R, kneeL/R, footL/R, acc0, acc1
                         joint Euler angles (local, rider.js convention); IK overrides legs and arms when set
  ikFootL / ikFootR      mount name (feet locked to the vehicle) or None
  footLOff / footROff    offset of the ankle target in the mount's frame (lift a foot: (0, 0.1, 0))
  footLRot / footRRot    extra foot rotation (Euler, in the mount frame)
  kneeLPole / kneeRPole  knee direction in the rider-root frame
  ikHandL / ikHandR      mount name, 'body' (handLPos is a point in the rider-root frame) or None
  handLOff / handROff    offset from the mount (mount frame)
  handLPos / handRPos    hand target for 'body' mode (rider-root frame, relative to the root)
  elbowLPole / elbowRPole elbow direction (rider-root frame)
Vehicle keys:
  board: boardP, boardE, nose (rx), tail (rx)
  ski:   skiLP, skiLE, skiRP, skiRE, poleL, poleR (Euler in the glove frame)
  bike:  bikeP, bikeE, steer (rad about the head tube), crank (rad)
  follow (0..1)          the board / skis rotate with the rider's extra root rotation (rootE) about the root, so the
                         feet stay in the bindings through tumbles, bails and hockey stops (bike: the bike follows)
Foot keys also accept ikFootL / ikFootR = 'body' with footLPos / footRPos (ankle, rider-root frame) and
footLRot / footRRot (Euler in the rider-root frame): a foot off the vehicle (skate push, foot dab, superman).
"""
import math
from mathutils import Vector, Quaternion
from posekit import Pose, E, VEH, ANKLE_H, PI

STANCE_YAW = {'board': -PI / 2, 'ski': 0.0, 'bike': 0.0, 'wing': 0.0}
# the rider root's neutral position per vehicle: with `follow`, the vehicle keeps its offset from the root as it
# was in the neutral pose, so moving and turning the root carries the vehicle along
ROOT_REF = {'board': (0.0, -0.11, 0.0), 'ski': (0.0, -0.1, 0.0), 'bike': (0.0, 0.16, 0.1), 'wing': (0.0, 0.0, 0.0)}
JOINTS = ['hips', 'torso', 'chest', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR',
          'hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR', 'acc0', 'acc1']


def _v(s, k, d=(0, 0, 0)):
    return Vector(s.get(k, d))


def _keep(p, bones):
    return {b: p.rot[b].copy() for b in bones}


def _mix(p, fk, w):
    """IK weight: w = 1 keeps the IK solution, 0 the spec's own joint angles (smooth IK on / off within a clip)."""
    if w >= 1:
        return
    for b, q in fk.items():
        p.rot[b] = q.slerp(p.rot[b], max(0.0, min(1.0, w)))


def build(vehicle, s):
    p = Pose(vehicle)
    rootq = E(0, STANCE_YAW[vehicle], 0) @ E(*s.get('rootE', (0, 0, 0)))
    p.rot['root'] = rootq
    p.pos['root'] = _v(s, 'root')
    for j in JOINTS:
        if j in s:
            p.rot[j] = E(*s[j])
    rq = lambda v: rootq @ Vector(v)   # rider-root frame -> body space
    # extra root rotation in body space (stance yaw removed): vehicles that `follow` turn with it about the root
    q0 = E(0, STANCE_YAW[vehicle], 0)
    qx = q0 @ E(*s.get('rootE', (0, 0, 0))) @ q0.inverted()
    fw = max(0.0, min(1.0, s.get('follow', 0.0)))
    qf = Quaternion().slerp(qx, fw) if fw > 0 else Quaternion()
    rootP = p.pos['root']

    ref = Vector(ROOT_REF[vehicle])

    def follow(pos, rot):
        if fw <= 0:
            return pos, rot
        return ref + (rootP - ref) * fw + qf @ (pos - ref), qf @ rot

    # ---- vehicle bones ----
    if vehicle == 'board':
        p.pos['board'], p.rot['board'] = follow(_v(s, 'boardP'), E(*s.get('boardE', (0, 0, 0))))
        p.rot['nose'] = E(s.get('nose', 0.0), 0, 0)
        p.rot['tail'] = E(s.get('tail', 0.0), 0, 0)
    elif vehicle == 'ski':
        for side in 'LR':
            rest = Vector(VEH['ski']['bones'][0 if side == 'L' else 1]['rest'])
            p.pos['ski' + side], p.rot['ski' + side] = follow(rest + _v(s, 'ski%sP' % side), E(*s.get('ski%sE' % side, (0, 0, 0))))
            p.rot['pole' + side] = E(*s.get('pole' + side, (-1.25, 0, 0)))
    elif vehicle == 'bike':
        p.pos['bike'], p.rot['bike'] = follow(_v(s, 'bikeP'), E(*s.get('bikeE', (0, 0, 0))))
        ax = Vector(VEH['bike']['steerAxis'])
        p.rot['fork'] = Quaternion(ax, s.get('steer', 0.0))
        c = s.get('crank', 0.0)
        p.rot['crank'] = E(c, 0, 0)
        p.rot['pedalL'] = E(-c, 0, 0)
        p.rot['pedalR'] = E(-c, 0, 0)

    # ---- legs: feet locked to their mounts ----
    for side in 'LR':
        mount = s.get('ikFoot' + side)
        if not mount:
            continue
        sx = -1 if side == 'L' else 1
        fk = _keep(p, ('hip' + side, 'knee' + side, 'foot' + side))
        w = s.get('ikFoot%sW' % side, 1.0)
        if mount == 'ground':
            # planted in BODY space (stays put while the root moves): celebrations, run-outs, idles off the vehicle
            fq = E(*s.get('foot%sRot' % side, (0, 0, 0)))
            ankle = Vector(s['foot%sPos' % side])
            pole = Vector(s.get('knee%sPole' % side, (sx * 0.15, 0.0, -1.0)))
            p.ik_leg(side, ankle, fq, pole)
            _mix(p, fk, w)
            continue
        if mount == 'body':
            fq = rootq @ E(*s.get('foot%sRot' % side, (0, 0, 0)))
            ankle = p.pos['root'] + rq(s['foot%sPos' % side])
            pole = rq(s.get('knee%sPole' % side, (sx * 0.25, 0.0, -1.0)))
            p.ik_leg(side, ankle, fq, pole)
            _mix(p, fk, w)
            continue
        mp, mq, yaw = p.mount(mount)
        extra = E(*s.get('foot%sRot' % side, (0, 0, 0)))
        # the boot's toes point across the board (+X) on a snowboard, along the travel line otherwise
        toes = E(0, -PI / 2, 0) if vehicle == 'board' else Quaternion()
        fq = mq @ E(0, yaw, 0) @ toes @ extra
        off = Vector(s.get('foot%sOff' % side, (0, 0, 0)))
        ankle = mp + mq @ off + fq @ Vector((0, ANKLE_H, 0.035))
        sx = -1 if side == 'L' else 1
        pole = rq(s.get('knee%sPole' % side, (sx * 0.25, 0.0, -1.0)))
        p.ik_leg(side, ankle, fq, pole)
        _mix(p, fk, w)

    # ---- arms: hands to grips, grab points or body-space targets ----
    for side in 'LR':
        tgt = s.get('ikHand' + side)
        if not tgt:
            continue
        sx = -1 if side == 'L' else 1
        fk = _keep(p, ('arm' + side, 'elbow' + side))
        w = s.get('ikHand%sW' % side, 1.0)
        if tgt == 'body':
            wrist = p.pos['root'] + rq(s['hand%sPos' % side])
            hq = None
        else:
            mp, mq, _ = p.mount(tgt, s.get('hand%sOff' % side, (0, 0, 0)))
            wrist = mp + mq @ Vector((0, 0.07, 0))   # the glove wraps the grip/edge, the wrist sits above it
            hq = None
        pole = rq(s.get('elbow%sPole' % side, (sx * 0.7, -0.4, 0.6)))
        p.ik_arm(side, wrist, pole, hq)
        _mix(p, fk, w)
        if 'hand' + side in s:
            p.rot['hand' + side] = E(*s['hand' + side])
    return p
