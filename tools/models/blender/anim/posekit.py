"""APEX DROP clip authoring kit: poses in GAME terms, forward kinematics and analytic IK.

Runs inside Blender's Python (needs mathutils only, no bpy), so the clip scripts can be unit-checked headless.

Space: the rider's body space (RiderRig.bodyGroup): y up, travel toward -Z, +X = the rider's right when facing
forward. Joint rotations are LOCAL Euler XYZ angles exactly as src/render/rider.js uses them (three.js 'XYZ',
i.e. R = Rx * Ry * Rz). The rig is skeleton v2 (src/render/toy/rig.js) plus one vehicle rig
(src/render/anim/vehicleRigs.js), both read from rigs.json (node tools/anim/export-rigs.mjs).

A clip is a list of KEYS. Each key is a SPEC: a flat dict of named parameters (see Spec below). The sampler
interpolates specs per frame (24 fps) with per-key easing, then a vehicle's `build(spec)` turns every frame's
spec into a full Pose, solving IK so feet stay on the bindings / pedals and hands reach grips and grab points.
So the baked FK keys that go to Blender (and the game) are IK-correct on every frame, like BFCM's baked clips.
"""
import json, math, os
from mathutils import Vector, Quaternion, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
RIGS = json.load(open(os.path.join(HERE, 'rigs.json')))
RIDER = RIGS['rider']
BONES = RIDER['bones']
FK = RIDER['fk']
PARENT = RIDER['parent']
REST = {b: Vector(RIDER['rest'][b]) for b in BONES}
BIND = {b: RIDER['bind'].get(b, [0, 0, 0]) for b in BONES}
VEH = RIGS['vehicles']
ANKLE_H = RIGS['ankleHeight']
FPS = 24

THIGH = REST['kneeL'].length          # 0.35
SHIN = REST['footL'].length           # 0.30
UPPER = REST['elbowL'].length         # 0.235
FORE = REST['handL'].length           # 0.20

PI = math.pi
D = PI / 180.0


def E(x=0.0, y=0.0, z=0.0):
    """three.js Euler XYZ (R = Rx Ry Rz) -> Quaternion. (Blender order 'ZYX' applies Z first: same matrix.)"""
    return Euler((x, y, z), 'ZYX').to_quaternion()


def V(*a):
    return Vector(a if len(a) == 3 else a[0])


def TR(p, q):
    return Matrix.Translation(Vector(p)) @ q.to_matrix().to_4x4()


# ---------------------------------------------------------------------------------------------
# Pose: local rotations for every rider and vehicle bone + root / vehicle-root translations
# ---------------------------------------------------------------------------------------------
class Pose:
    def __init__(self, vehicle):
        self.vehicle = vehicle
        self.rot = {b: Quaternion() for b in BONES}
        self.pos = {'root': Vector((0, 0, 0))}
        self.reach = {}   # IK targets out of reach: bone -> metres short (clip checks)
        self.vbones = [b['name'] for b in VEH[vehicle]['bones']]
        self.vparent = {b['name']: b['parent'] for b in VEH[vehicle]['bones']}
        self.vrest = {b['name']: Vector(b['rest']) for b in VEH[vehicle]['bones']}
        # bones that ride a rider joint when posed (ski poles in the gloves)
        self.vattach = {b['name']: (b['attach']['bone'], Vector(b['attach']['offset'])) for b in VEH[vehicle]['bones'] if b.get('attach')}
        for b in self.vbones:
            self.rot[b] = Quaternion()
        for r in VEH[vehicle]['roots']:
            self.pos[r] = Vector(self.vrest[r])

    # ---- forward kinematics (body space) ----
    def world(self):
        W = {}
        for b in FK:
            p = PARENT[b]
            t = self.pos['root'] if b == 'root' else REST[b]
            L = TR(t, self.rot[b])
            W[b] = (W[p] @ L) if p else L
        for b in self.vbones:
            if b in self.vattach:
                jb, off = self.vattach[b]
                W[b] = W[jb] @ TR(off, self.rot[b])
                continue
            p = self.vparent[b]
            t = self.pos[b] if b in self.pos else self.vrest[b]
            L = TR(t, self.rot[b])
            W[b] = (W[p] @ L) if p else L
        return W

    def vworld(self, bone):
        """world matrix of one vehicle bone (cheap: walks its chain only)"""
        chain = []
        b = bone
        while b:
            chain.append(b)
            b = self.vparent[b]
        M = Matrix.Identity(4)
        for b in reversed(chain):
            t = self.pos[b] if b in self.pos else self.vrest[b]
            M = M @ TR(t, self.rot[b])
        return M

    def mount(self, name, offset=(0, 0, 0)):
        """world position + rotation of a vehicle mount point (offset in the mount bone's frame)"""
        m = VEH[self.vehicle]['mounts'][name]
        M = self.vworld(m['bone'])
        q = M.to_quaternion()
        p = M @ (Vector(m['p']) + Vector(offset))
        return p, q, m.get('yaw', 0.0)

    def rider_world_upto(self, bone):
        chain = []
        b = bone
        while b:
            chain.append(b)
            b = PARENT[b]
        M = Matrix.Identity(4)
        for b in reversed(chain):
            t = self.pos['root'] if b == 'root' else REST[b]
            M = M @ TR(t, self.rot[b])
        return M

    def joint_world(self, bone):
        return self.rider_world_upto(bone).to_translation()

    # ---- IK ----
    def ik_leg(self, side, ankle, foot_q, pole):
        """Place the ankle (footX joint) at `ankle` with the foot's world rotation `foot_q`; the knee points
        toward `pole` (a world direction). Analytic two-bone solve; out-of-reach targets get a straight leg."""
        hip, knee, foot = 'hip' + side, 'knee' + side, 'foot' + side
        Wp = self.rider_world_upto('hips')
        H = Wp @ REST[hip]
        d = Vector(ankle) - H
        self.reach[foot] = max(0.0, d.length - (THIGH + SHIN))
        dist = max(1e-4, min(THIGH + SHIN - 1e-4, d.length))
        dn = d.normalized()
        pole = Vector(pole)
        pp = pole - dn * pole.dot(dn)
        if pp.length < 1e-5:
            pp = Vector((0, 0, -1)) - dn * (-dn.z)
        pp.normalize()
        a1 = math.acos(max(-1, min(1, (THIGH ** 2 + dist ** 2 - SHIN ** 2) / (2 * THIGH * dist))))
        ak = math.acos(max(-1, min(1, (THIGH ** 2 + SHIN ** 2 - dist ** 2) / (2 * THIGH * SHIN))))
        thigh = (dn * math.cos(a1) + pp * math.sin(a1)).normalized()
        # hip world frame: -Y along the thigh, -Z toward the knee's pointing side (the pole)
        y = -thigh
        z = -(pp - thigh * pp.dot(thigh)).normalized()
        x = y.cross(z).normalized()
        z = x.cross(y).normalized()
        Mw = Matrix((x, y, z)).transposed()
        qw = Mw.to_quaternion()
        qp = Wp.to_quaternion()
        self.rot[hip] = qp.inverted() @ qw
        self.rot[knee] = E(-(PI - ak), 0, 0)
        qk = qw @ self.rot[knee]
        self.rot[foot] = qk.inverted() @ Quaternion(foot_q)

    def ik_arm(self, side, wrist, pole, hand_q=None):
        """Place the wrist (handX joint) at `wrist`; the elbow points toward `pole`. hand_q: optional world
        rotation for the glove (else it continues the forearm, with any spec twist already in rot[hand])."""
        arm, elbow, hand = 'arm' + side, 'elbow' + side, 'hand' + side
        Wp = self.rider_world_upto('chest')
        S = Wp @ REST[arm]
        d = Vector(wrist) - S
        self.reach[hand] = max(0.0, d.length - (UPPER + FORE))
        dist = max(1e-4, min(UPPER + FORE - 1e-4, d.length))
        dn = d.normalized()
        pole = Vector(pole)
        pp = pole - dn * pole.dot(dn)
        if pp.length < 1e-5:
            pp = Vector((0, 0, 1)) - dn * dn.z
        pp.normalize()
        a1 = math.acos(max(-1, min(1, (UPPER ** 2 + dist ** 2 - FORE ** 2) / (2 * UPPER * dist))))
        ae = math.acos(max(-1, min(1, (UPPER ** 2 + FORE ** 2 - dist ** 2) / (2 * UPPER * FORE))))
        upper = (dn * math.cos(a1) + pp * math.sin(a1)).normalized()
        y = -upper
        z = (pp - upper * pp.dot(upper)).normalized()   # elbow points toward +Z of the arm frame
        x = y.cross(z).normalized()
        z = x.cross(y).normalized()
        qw = Matrix((x, y, z)).transposed().to_quaternion()
        qp = Wp.to_quaternion()
        self.rot[arm] = qp.inverted() @ qw
        self.rot[elbow] = E(PI - ae, 0, 0)
        if hand_q is not None:
            qe = qw @ self.rot[elbow]
            self.rot[hand] = qe.inverted() @ Quaternion(hand_q)

    # ---- mirror (regular <-> goofy); the runtime does the same (src/render/anim/pose.js) ----
    def mirrored(self):
        out = Pose(self.vehicle)
        sw = lambda b: b[:-1] + ('R' if b[-1] == 'L' else 'L') if b[-1] in 'LR' and b not in ('root',) else b
        for b, q in self.rot.items():
            out.rot[sw(b)] = Quaternion((q.w, q.x, -q.y, -q.z))
        for b, p in self.pos.items():
            out.pos[sw(b)] = Vector((-p.x, p.y, p.z))
        return out


# ---------------------------------------------------------------------------------------------
# Specs: flat dicts of named parameters, interpolated per frame
# ---------------------------------------------------------------------------------------------
def ease(kind, t):
    if kind == 'linear':
        return t
    if kind == 'step':
        return 0.0
    if kind == 'in':
        return t * t * t
    if kind == 'out':
        return 1 - (1 - t) ** 3
    if kind == 'snap':          # fast out, long settle (player actions: follow-through, no wind-up)
        return 1 - (1 - t) ** 4
    if kind == 'back':          # slight overshoot then settle
        s = 1.4
        u = t - 1
        return 1 + (s + 1) * u ** 3 + s * u ** 2
    return t * t * (3 - 2 * t)  # 'smooth' (default)


def lerp_val(a, b, t):
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return a + (b - a) * t
    if isinstance(a, (tuple, list)) and isinstance(b, (tuple, list)) and len(a) == len(b) and all(isinstance(x, (int, float)) for x in a):
        return tuple(x + (y - x) * t for x, y in zip(a, b))
    return a if t < 1 else b


def _neutral(v):
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return 0.0
    if isinstance(v, (tuple, list)) and all(isinstance(x, (int, float)) for x in v):
        return tuple(0.0 for _ in v)
    return None


def merge(*specs, **kw):
    out = {}
    for s in specs:
        out.update(s)
    out.update(kw)
    return out


class Clip:
    """keys: [(time_s, spec, ease_into_this_key)]. loop: wraps to the first key (last key should match)."""
    def __init__(self, name, vehicle, keys, loop=False, mask='full', events=None, hold=None, ik=None, mirror_of=None, tags=None):
        self.name, self.vehicle, self.keys, self.loop, self.mask = name, vehicle, keys, loop, mask
        self.events = events or {}
        self.hold = hold            # (t0, t1) loop window inside a one-shot (grab holds)
        self.ik = ik or {}
        self.tags = tags or []
        self.duration = keys[-1][0]
        self._normalise_ik()

    _IK_RELATED = {'Hand': ('hand%sOff', 'hand%sPos', 'elbow%sPole'), 'Foot': ('foot%sOff', 'foot%sPos', 'foot%sRot', 'knee%sPole')}

    def _normalise_ik(self):
        """IK on / off inside a clip blends by weight instead of popping: a key without a target (or with None) borrows
        the nearest key's target with weight 0, so the limb eases between its FK angles and the IK solution."""
        keys = [list(k) for k in self.keys]
        for k in keys:
            k[1] = dict(k[1])
        for kind, rel in self._IK_RELATED.items():
            for side in 'LR':
                name = 'ik%s%s' % (kind, side)
                wname = name + 'W'
                has = [i for i, k in enumerate(keys) if k[1].get(name)]
                if not has:
                    continue
                for i, k in enumerate(keys):
                    sp = k[1]
                    if sp.get(name):
                        sp.setdefault(wname, 1.0)
                        continue
                    j = min(has, key=lambda h: (abs(h - i), h > i))
                    src = keys[j][1]
                    sp[name] = src[name]
                    for r in rel:
                        rr = r % side
                        if rr in src and rr not in sp:
                            sp[rr] = src[rr]
                    sp[wname] = 0.0
        self.keys = [tuple(k) for k in keys]

    def spec_at(self, t):
        keys = self.keys
        if t <= keys[0][0]:
            return dict(keys[0][1])
        for i in range(1, len(keys)):
            t0, s0 = keys[i - 1][0], keys[i - 1][1]
            t1, s1, e = keys[i][0], keys[i][1], (keys[i][2] if len(keys[i]) > 2 else 'smooth')
            if t <= t1:
                k = ease(e, (t - t0) / max(1e-6, t1 - t0))
                out = dict(s0)
                for name in set(s0) | set(s1):
                    if name in s0 and name in s1:
                        out[name] = lerp_val(s0[name], s1[name], k)
                    else:
                        # a parameter only one side names eases from / to its neutral value (0, or a zero tuple)
                        a = s0[name] if name in s0 else _neutral(s1[name])
                        b = s1[name] if name in s1 else _neutral(s0[name])
                        out[name] = lerp_val(a, b, k) if a is not None and b is not None else (s1.get(name) if k >= 1 or name in s1 else s0[name])
                        if out[name] is None:
                            out.pop(name)
                return out
        return dict(keys[-1][1])

    def frames(self):
        n = max(1, int(round(self.duration * FPS)))
        return [i / FPS for i in range(n + 1)]
