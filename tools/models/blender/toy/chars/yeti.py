"""Yeti toy rider: helmet, top, bottom, boots from the yeti_*.png concept sheets.

Snow-white cloud-clump fur everywhere (built from many soft round domes over a smooth body, so the
creases between clumps are real geometry and nothing gets decimated into shards), ice-blue chevron
bands, big pale-blue horns (the hero shape), brown ear cups / leather strap / belt + pouch, dark-blue
mitts and sole pads, pale-blue claws.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/yeti.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
import bmesh

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'yeti'

import lib

# softer baked AO for this character only (the sheet's fur is bright snow-white with soft creases),
# averaged per vertex so decimated parts do not show per-face AO facets
_ORIG_BAKE_AO = lib.bake_ao
AO_STRENGTH = 0.12


def _bake_ao_soft(obj, **kw):
    _ORIG_BAKE_AO(obj, strength=AO_STRENGTH)
    me = obj.data
    ca = me.color_attributes['Col']
    acc = {}
    for li, loop in enumerate(me.loops):
        a = acc.setdefault(loop.vertex_index, [0.0, 0])
        a[0] += ca.data[li].color[0]
        a[1] += 1
    for li, loop in enumerate(me.loops):
        s_, n_ = acc[loop.vertex_index]
        k = s_ / n_
        ca.data[li].color = (k, k, k, 1.0)


lib.bake_ao = _bake_ao_soft

FUR = '#fffdfa'       # warm-neutral white: the preview's sky light is blue, so a pure white reads grey-blue
CHEV = '#5b9de0'
HCHEV = '#6aa6e4'
ICE = '#a2def5'       # horns, claws, mountain icon
BROWN = '#6b4636'
BROWN_D = '#553426'
MITT = '#23467c'
SOLE = '#5a7fb2'
PAL = {'primary': FUR, 'secondary': CHEV, 'tertiary': ICE, 'trim': BROWN, 'detail1': BROWN_D, 'dark': '#2a2c31',
       'detail2': MITT, 'sole': SOLE, 'white': '#fffefc', 'detail3': HCHEV}

UP = Vector((0, 1, 0))


# ---------------------------------------------------------------------------------------------
# fur clumps: soft round domes (open ellipsoid caps; the buried part is not built)
# ---------------------------------------------------------------------------------------------
_CNT = [0]


def dome(c, n, rt, rn, rt2=None, seg=10, rings=4, cut=-0.3, up=UP, part='primary', rig='torso', shade=0, name='clump', clamp=None):
    """A round fur clump centred at c, bulging along n by rn, radius rt across (rt2 along the 'up'
    tangent). clamp(p) -> p post-processes every vertex (e.g. keep a leg on its own side)."""
    c = Vector(c)
    n = Vector(n).normalized()
    t1 = Vector(up).cross(n)
    if t1.length < 1e-3:
        t1 = Vector((1, 0, 0)).cross(n)
    t1.normalize()
    t2 = n.cross(t1).normalized()
    rt2 = rt if rt2 is None else rt2
    phimax = math.acos(cut)
    verts = [c + n * rn]
    for j in range(1, rings + 1):
        phi = phimax * j / rings
        for i in range(seg):
            a = 2 * math.pi * i / seg
            verts.append(c + n * (rn * math.cos(phi)) + (t1 * (math.cos(a) * rt) + t2 * (math.sin(a) * rt2)) * math.sin(phi))
    if clamp:
        verts = [clamp(v) for v in verts]
    faces = []
    for i in range(seg):
        faces.append((0, 1 + (i + 1) % seg, 1 + i))
    for j in range(rings - 1):
        r0, r1 = 1 + j * seg, 1 + (j + 1) * seg
        for i in range(seg):
            i2 = (i + 1) % seg
            faces.append((r0 + i, r0 + i2, r1 + i2, r1 + i))
    _CNT[0] += 1
    obj = mesh_from(f'{name}{_CNT[0]}', [tuple(v) for v in verts], faces, part=part, rig=rig, shade=shade)
    me = obj.data
    me.update()
    p0 = me.polygons[0]
    if G(p0.normal).dot(n) < 0:
        me.flip_normals()
    return obj


def bvh(obj):
    return kit._bvh_of(obj)


def hit(tree, P, d):
    """Ray from P along d onto the surface (game coords): (point, outward normal)."""
    P, d = Vector(P), Vector(d).normalized()
    loc, nrm, _, _ = tree.ray_cast(B(P), B(d))
    if loc is None:
        loc, nrm, _, _ = tree.ray_cast(B(P + d * 1.0), B(-d))
    if loc is None:
        return P + d * 0.1, d
    n = G(nrm).normalized()
    if n.dot(d) < 0:
        n = -n
    return G(loc), n


def drop(name, base, tip, r0, seg=8, rings=6, part='tertiary', rig='torso', bend=None, pw=1.1, ts=None):
    """Smooth teardrop claw: a round end at `base` tapering to a soft point at `tip` (optional bend)."""
    base, tip = Vector(base), Vector(tip)
    ax = tip - base
    L = ax.length
    ax.normalize()
    t1 = ax.cross(Vector((0, 1, 0)))
    if t1.length < 1e-3:
        t1 = ax.cross(Vector((1, 0, 0)))
    t1.normalize()
    t2 = ax.cross(t1).normalized()
    bend = bend or Vector()

    def prof(t):    # t in [-0.25, 1]: round back cap, widest at 0.1, tapering to the tip
        if t < 0.1:
            return r0 * math.sqrt(max(0.0, 1 - ((0.1 - t) / 0.35) ** 2))
        return r0 * (1 - (t - 0.1) / 0.9) ** pw + 0.004 * (1 - (t - 0.1) / 0.9)
    ts = ts or [-0.2, -0.12, -0.02, 0.1, 0.3, 0.55, 0.8] if rings == 7 else [-0.25 + 1.25 * (j / (rings + 1)) ** 0.9 for j in range(1, rings + 1)]
    verts = [tuple(base - ax * 0.25 * L)]
    for t in ts:
        c = base + ax * (t * L) + bend * (4 * max(0.0, t) * (1 - max(0.0, t)))
        r = prof(t)
        for i in range(seg):
            a = 2 * math.pi * i / seg
            verts.append(tuple(c + (t1 * math.cos(a) + t2 * math.sin(a)) * r))
    verts.append(tuple(tip + bend * 0.0))
    faces = []
    for i in range(seg):
        faces.append((0, 1 + (i + 1) % seg, 1 + i))
    for j in range(rings - 1):
        r0_, r1_ = 1 + j * seg, 1 + (j + 1) * seg
        for i in range(seg):
            i2 = (i + 1) % seg
            faces.append((r0_ + i, r0_ + i2, r1_ + i2, r1_ + i))
    last = 1 + (rings - 1) * seg
    tipi = len(verts) - 1
    for i in range(seg):
        faces.append((last + i, last + (i + 1) % seg, tipi))
    obj = mesh_from(name, verts, faces, part=part, rig=rig)
    fix_normals(obj)
    return obj


def cone(name, base, tip, r0, r_tip, seg=8, part='tertiary', rig='torso', bend=None, fine=False):
    """Rounded claw / fang: a tapered tube with a rounded tip (optionally curved by `bend`)."""
    base, tip = Vector(base), Vector(tip)
    mid = base.lerp(tip, 0.55) + (Vector(bend) if bend else Vector())
    if fine:
        pts = [base, base.lerp(mid, 0.45), mid, mid.lerp(tip, 0.45), mid.lerp(tip, 0.8), tip]
        rr = [r0 * 0.9, r0, r0 * 0.82, r0 * 0.58, r0 * 0.3 + r_tip * 0.5, r_tip]
    else:
        pts = [base, base.lerp(mid, 0.6), mid, mid.lerp(tip, 0.6), tip]
        rr = [r0, r0 * 0.88, r0 * 0.66, r0 * 0.45 + r_tip * 0.5, r_tip]
    return tube(name, [tuple(p) for p in pts], rr, seg=seg, cap0=True, cap1=True, part=part, rig=rig)


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
HG = 0.047                                         # fur shell sits this far out from the base helmet
FHR = (HR[0] + HG, HR[1] + HG, HR[2] + HG)
YV = dict(az_half=0.87, el_lo=-0.95, el_hi=0.45, sq=2.6)   # big soft rounded-rectangle visor, framed by fur


def _visor_uv(p):
    """(u, w) of a point in visor units (superellipse norm 1 = the visor outline)."""
    v = dict(VISOR, **YV)
    q = p - HC
    q = Vector((q.x / HR[0], q.y / HR[1], q.z / HR[2]))
    el = math.asin(max(-1, min(1, q.y / max(1e-6, q.length))))
    az = math.atan2(q.x, -q.z)
    mid = (v['el_lo'] + v['el_hi']) / 2
    half = (v['el_hi'] - v['el_lo']) / 2
    return az / v['az_half'], (el - mid) / half, q.z


def _in_visor(p, scale=1.0):
    v = dict(VISOR, **YV)
    u, w, qz = _visor_uv(p)
    if qz > 0.2:
        return 9.0
    return (abs(u) ** v['sq'] + abs(w) ** v['sq']) ** (1 / v['sq']) / scale


def _fib(n):
    pts = []
    ga = math.pi * (3 - math.sqrt(5))
    for i in range(n):
        y = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(max(0.0, 1 - y * y))
        pts.append(Vector((math.cos(ga * i) * r, y, math.sin(ga * i) * r)))
    return pts


HEAD_BUMPS = _fib(46)
LUMP = 0.0     # shell lumps off: decimated lumps read as shards; the clumps are separate soft domes


def fur_shell():
    v = dict(VISOR, **YV)
    sh = ellipsoid('furshell', HC, FHR, seg=30, rings=16, part='primary', rig='head')
    bm = bmesh.new()
    bm.from_mesh(sh.data)
    kill = [f for f in bm.faces if _in_visor(G(f.calc_center_median()), 1.0) < 1.0]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    # snap the hole's edge onto the smooth superellipse outline (no stair-stepped corners)
    mid = (v['el_lo'] + v['el_hi']) / 2
    half = (v['el_hi'] - v['el_lo']) / 2
    for vert in bm.verts:
        if vert.is_boundary:
            u, w, _ = _visor_uv(G(vert.co))
            k = (abs(u) ** v['sq'] + abs(w) ** v['sq']) ** (1 / v['sq'])
            if k > 1e-3:
                vert.co = B(helmet_point(u / k * v['az_half'], mid + w / k * half, HG))
    bm.to_mesh(sh.data)
    bm.free()

    def lump(p):
        q = p - HC
        d = Vector((q.x / FHR[0], q.y / FHR[1], q.z / FHR[2]))
        if d.length < 1e-6:
            return p
        dn = d.normalized()
        best = 0.0
        for c in (HEAD_BUMPS if LUMP else ()):
            ang = math.acos(max(-1.0, min(1.0, dn.dot(c))))
            t = ang / 0.43
            if t < 1:
                best = max(best, (1 - t * t) ** 1.5)
        amp = 0.04 - 0.022 * smooth(0.1, 0.8, dn.y)            # flatter on the crown
        amp *= smooth(1.08, 1.45, _in_visor(p))                 # keep the visor frame clean
        p2 = p + dn * (LUMP * amp * best - 0.012 * LUMP)
        # the hood hangs a little lower at the back / cheeks
        p2.y -= 0.04 * smooth(HC.y - 0.12, HC.y - 0.33, p2.y)
        return p2
    deform(sh, lump)
    return sh


def visor_outline(a, scale_u=1.0, scale_v=1.0):
    v = dict(VISOR, **YV)
    mid = (v['el_lo'] + v['el_hi']) / 2
    half = (v['el_hi'] - v['el_lo']) / 2
    u, w = math.cos(a), math.sin(a)
    k = (abs(u) ** v['sq'] + abs(w) ** v['sq']) ** (1 / v['sq'])
    u, w = u / k, w / k
    return u * v['az_half'] * scale_u, mid + w * half * scale_v, w


def _vout(a, d):
    """(az, el) of the point `d` metres outside the visor outline at angle a (along the outline normal)."""
    v = dict(VISOR, **YV)
    az, el, _ = visor_outline(a)
    u, w = math.cos(a), math.sin(a)
    k = (abs(u) ** v['sq'] + abs(w) ** v['sq']) ** (1 / v['sq'])
    u, w = u / k, w / k
    nu_ = math.copysign(abs(u) ** (v['sq'] - 1), u) / v['az_half']
    nw_ = math.copysign(abs(w) ** (v['sq'] - 1), w) / ((v['el_hi'] - v['el_lo']) / 2)
    nl = math.hypot(nu_ * (FHR[0] * math.cos(el)), nw_ * FHR[1])
    t = d / max(1e-6, nl)
    return az + nu_ * t, el + nw_ * t


def visor_frame():
    """A clean smooth fur lip hugging the visor outline + a torus of big soft lobes around it."""
    objs = []
    pts = []
    n = 24
    for i in range(n):
        az, el = _vout(2 * math.pi * i / n, 0.026)
        pts.append(helmet_point(az, el, HG - 0.012))
    pts.append(pts[0])
    objs.append(tube('vlip', [tuple(p) for p in pts], [0.046] * len(pts), seg=6, cap0=False, cap1=False, part='primary', rig='head'))
    n = 12
    for i in range(n):
        a = 2 * math.pi * i / n
        w = math.sin(a)
        hi, low = smooth(0.3, 0.95, w), smooth(-0.3, -0.95, w)
        rt = 0.096 - 0.026 * hi - 0.006 * low
        rn = 0.07 - 0.02 * hi - 0.006 * low
        az, el = _vout(a, rt + 0.022 - 0.012 * hi)
        p = helmet_point(az, el, HG - rn * 0.3)
        nn = helmet_normal(az, el)
        if low > 0:
            nn = (nn + Vector((0, -0.25 * low, 0))).normalized()
        objs.append(dome(p, nn, rt, rn, rt2=rt * (0.9 if hi > 0.5 else 1.0), seg=10, rings=4, rig='head', name='rim'))
    return objs


def head_clumps():
    objs = visor_frame()
    # back / sides of the hood: big soft vertical lobes (pumpkin ribs) under the lowest back chevron
    for k in range(7):
        az = math.pi + (k - 3) * 0.44
        el = -0.66 + 0.06 * abs(k - 3) / 3
        p = helmet_point(az, el, HG - 0.03)
        nn = (helmet_normal(az, el) + Vector((0, -0.15, 0))).normalized()
        objs.append(dome(p, nn, 0.118, 0.085, rt2=0.15, seg=10, rings=4, rig='head', name='rib'))
    # under the ear cups, joining the ribs to the chin lobes
    for sx in (-1, 1):
        az, el = sx * 1.4, -0.92
        p = helmet_point(az, el, HG - 0.03)
        nn = (helmet_normal(az, el) + Vector((0, -0.2, 0))).normalized()
        objs.append(dome(p, nn, 0.11, 0.06, rt2=0.1, seg=10, rings=4, rig='head', name='rib'))
    return objs


HORN = [(0.235, 0.13, -0.06), (0.31, 0.16, -0.06), (0.37, 0.205, -0.045), (0.4, 0.26, -0.015), (0.395, 0.315, 0.03),
        (0.37, 0.37, 0.08), (0.34, 0.42, 0.135), (0.3, 0.46, 0.19)]
HORN_R = [0.094, 0.092, 0.085, 0.076, 0.065, 0.052, 0.036, 0.012]


def horn(s):
    """Big curved pale-blue horn: out of the upper side of the head, up, out and back; the tip curls in."""
    sx = 1 if s == 'R' else -1
    pts = [HC + Vector((sx * c[0], c[1], c[2])) for c in HORN]
    # a smooth Catmull-Rom resample so the crescent reads round
    fine = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for t in (0.0, 0.5):
            t2, t3 = t * t, t * t * t
            fine.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    fine.append(pts[-1])
    rr = []
    for i in range(len(fine)):
        f = i / 2
        j = min(len(HORN_R) - 2, int(f))
        rr.append(HORN_R[j] + (HORN_R[j + 1] - HORN_R[j]) * (f - j))
    return tube('horn' + s, [tuple(p) for p in fine], rr, seg=8, cap0=True, cap1=True, part='tertiary', rig='head', up=(0, 0, -1))


FANG_AZ = 0.37


def fangs():
    """Two distinct white fangs hanging from inside the visor's bottom edge down over the fur lip."""
    objs = []
    v = dict(VISOR, **YV)
    lo = v['el_lo']
    for sx in (-1, 1):
        az = sx * FANG_AZ
        pts = [helmet_point(az, lo + 0.2, HG - 0.02), helmet_point(az, lo + 0.175, HG - 0.01),
               helmet_point(az, lo + 0.07, HG + 0.016), helmet_point(az, lo - 0.03, HG + 0.036),
               helmet_point(az, lo - 0.1, HG + 0.046), helmet_point(az, lo - 0.13, HG + 0.048)]
        rr = [0.02, 0.031, 0.027, 0.017, 0.008, 0.002]
        objs.append(tube(f'fang{sx}', [tuple(p) for p in pts], rr, seg=8, cap0=True, cap1=True, part='white', rig='head'))
    return objs


# chevron band centre-lines (height above the helmet centre) by |azimuth|: a zigzag crown over the visor,
# passing over the ear cups; at the back three stacked chevrons whose middle V points down at the neck
HBANDS = [
    [(0, 0.322), (0.42, 0.31), (0.85, 0.322), (1.25, 0.31), (1.57, 0.3), (1.95, 0.285), (2.39, 0.295), (math.pi, 0.278)],
    [(0, 0.268), (0.42, 0.24), (0.85, 0.268), (1.25, 0.24), (1.57, 0.215), (1.95, 0.2), (2.39, 0.235), (math.pi, 0.13)],
    [(1.2, 0.13), (1.57, 0.085), (1.95, 0.0), (2.39, 0.05), (math.pi, -0.055)],
]


def _knots(kn, th):
    t = abs((th + math.pi) % (2 * math.pi) - math.pi)
    if t <= kn[0][0]:
        return kn[0][1]
    for (t0, y0), (t1, y1) in zip(kn, kn[1:]):
        if t <= t1:
            return y0 + (y1 - y0) * (t - t0) / (t1 - t0)
    return kn[-1][1]


def head_bands(shell):
    a, b = HC, HC + Vector((0, 1, 0))
    objs = []
    _hw0 = lambda t: 0.024 + 0.01 * smooth(1.0, 2.0, abs((t + math.pi) % (2 * math.pi) - math.pi))
    for k, kn in enumerate(HBANDS):
        rng = dict(th0=-math.pi, th1=math.pi, nu=64) if k < 2 else dict(th0=1.25, th1=2 * math.pi - 1.25, nu=40)
        _hw = (lambda t: _hw0(t) * (0.6 + 0.4 * smooth(0.8, 1.8, abs((t + math.pi) % (2 * math.pi) - math.pi)))) if k == 0 else _hw0
        objs.append(conform_band(f'hband{k}', shell, tuple(a), tuple(b), lambda t, kn=kn, _hw=_hw: _knots(kn, t) - _hw(t),
                                 lambda t, kn=kn, _hw=_hw: _knots(kn, t) + _hw(t), nv=1, offset=0.013, thick=0,
                                 part='detail3', rig='head', **rng))
    return objs


def _puck(name, x, y, z, s, prof, part, seg=16):
    """Round puck along the x axis: prof = [(depth offset outward, radius), ...]."""
    secs = [{'c': (0, d, 0), 'rx': r, 'rz': r, 'n': 2.0} for d, r in prof]
    o = loft(name, secs, seg=seg, cap0=True, cap1=True, part=part, rig='head')
    deform(o, lambda p: Vector((x + s * p.y, y + p.x, z + p.z)))
    fix_normals(o)
    return o


def yeti_ear_cups():
    objs = []
    y, z = HC.y - 0.06, HC.z + 0.03
    for s in (-1, 1):
        x = s * (HR[0] + HG - 0.03)
        objs.append(_puck(f'cup{s}', x, y, z, s, [(0.0, 0.1), (0.04, 0.11), (0.075, 0.108), (0.092, 0.095), (0.098, 0.08)], 'trim'))
        objs.append(_puck(f'cupcap{s}', x, y, z, s, [(0.09, 0.074), (0.1, 0.072), (0.106, 0.064), (0.108, 0.04)], 'detail1'))
    return objs


def yeti_visor():
    return visor_patch('visor', HG - 0.03, shrink=1.08, v=YV, part='visor', rig='head', nu=12, nv=8)


def yeti_screen():
    return visor_patch('screen_src', HG - 0.021, shrink=0.86, uv=True, v=YV, nu=12, nv=8, part='visor', rig='head')


def _dbg(objs):
    if os.environ.get('YDBG'):
        import collections
        c = collections.Counter()
        for o in objs:
            c[o.name.rstrip('0123456789')] += sum(len(p.vertices) - 2 for p in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
        print('TRIS', sum(c.values()), dict(c))


def build_head():
    new_scene()
    sh = fur_shell()
    objs = [sh, yeti_visor(), horn('L'), horn('R')] + head_bands(sh) + head_clumps() + yeti_ear_cups() + fangs()
    _dbg(objs)
    pal = dict(PAL, visor='#050608', glow='#02aac6')
    return finalize(objs, os.path.join(OUT, f'toy_head_{NAME}.glb'), screen=yeti_screen(), name=f'toy_head_{NAME}', palette=pal,
                    extras={'toyScreen': {'eyes': 'pill', 'colour': pal['glow']}})


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
HEM = 0.7
TORSO_SECS = [   # (y, rx, rz, n, dz)
    (HEM, 0.255, 0.2, 2.4, 0.0),
    (0.8, 0.265, 0.205, 2.4, 0.0),
    (0.92, 0.27, 0.205, 2.4, 0.0),
    (1.04, 0.285, 0.215, 2.4, -0.005),
    (1.13, 0.29, 0.215, 2.4, -0.005),
    (1.2, 0.265, 0.2, 2.3, 0.0),
    (1.27, 0.2, 0.16, 2.2, 0.005),
    (1.33, 0.14, 0.12, 2.1, 0.01),
    (1.38, 0.11, 0.1, 2.0, 0.015),
]


def jacket_body():
    secs = [{'c': (0, y, z), 'rx': rx * (0.9 if y < 1.25 else 0.95), 'rz': rz, 'n': n} for (y, rx, rz, n, z) in TORSO_SECS]
    return loft('torso', secs, seg=20, cap0=True, cap1=False, part='primary', rig='torso')


def jacket_sleeves():
    objs = []
    for s in ('L', 'R'):
        path = sleeve_path(s, ext=0.0)
        sh = J['shoulder' + s]
        path[0] = sh + Vector((0.1 if s == 'L' else -0.1, -0.01, 0))
        # resample to 9 rings and swell them into soft puffer rolls of fur
        fine = []
        for i in range(len(path) - 1):
            for t in (0.0, 0.5):
                fine.append(path[i].lerp(path[i + 1], t))
        fine.append(path[-1])
        rr = [0.13, 0.146, 0.132, 0.143, 0.128, 0.14, 0.13, 0.136, 0.12]
        sl = tube('sleeve' + s, [tuple(p) for p in fine], rr, seg=14, cap0=True, cap1=True, part='primary', rig='arm')
        objs.append(sl)
    return objs


def collar_clumps():
    objs = []
    # outer ruff: 8 big cloud lobes resting on the shoulders, widest over the shoulder tops, rising behind
    # the neck and dipping into a soft V at the front
    for th in (0.4, 1.2, 1.95, 2.72):
        for sx in (-1, 1):
            t = sx * th
            front = max(0.0, math.cos(t))
            back = max(0.0, -math.cos(t))
            side = abs(math.sin(t))
            c = Vector((0.255 * math.sin(t), 1.315 - 0.06 * front ** 2 + 0.035 * back - 0.025 * side, -(0.175 + 0.03 * back) * math.cos(t)))
            rad = Vector((math.sin(t), 0, -math.cos(t)))
            nn = (rad * (0.85 + 0.2 * side) + UP * (0.6 + 0.15 * back)).normalized()
            rt = 0.13 + 0.01 * side
            objs.append(dome(c, nn, rt, 0.09, rt2=0.11 + 0.02 * back, seg=12, rings=3, name='collar'))
    # inner ring hugging the neck (puffy, rises up toward the helmet)
    for th in (0.95, 2.25):
        for sx in (-1, 1):
            t = sx * th
            back = max(0.0, -math.cos(t))
            c = Vector((0.14 * math.sin(t), 1.42 + 0.02 * back, 0.01 - 0.12 * math.cos(t)))
            rad = Vector((math.sin(t), 0, -math.cos(t)))
            nn = (rad * 0.6 + UP * 0.8).normalized()
            objs.append(dome(c, nn, 0.1, 0.065, seg=8, rings=4, name='collar'))
    return objs


def hem_clumps(body):
    objs = []
    tree = bvh(body)
    # hem: a row of round scallop bulbs; a staggered row of belly clumps above it, under the belt
    for k, (y, n, rt, rn, ph) in enumerate([(HEM + 0.035, 8, 0.118, 0.07, 0.0), (0.81, 6, 0.09, 0.055, 0.5)]):
        for i in range(n):
            th = 2 * math.pi * (i + ph) / n
            d = Vector((math.sin(th), 0, -math.cos(th)))
            p, nn = hit(tree, (0, y, 0), d)
            nn = (nn - UP * (0.35 if k == 0 else 0.1)).normalized()
            objs.append(dome(p + nn * 0.005, nn, rt, rn, rt2=rt * 0.85, seg=10, rings=3, name='hem'))
    return objs


def back_clumps(body):
    """Soft cloud lumps over the upper back (the sheet's jacket back is lumpy, not a smooth shell)."""
    objs = []
    tree = bvh(body)
    for y, ths, rt in ((1.13, (-0.5, 0.0, 0.5), 0.1), (0.97, (-0.75, -0.25, 0.25, 0.75), 0.095)):
        for t in ths:
            th = math.pi + t
            d = Vector((math.sin(th), 0, -math.cos(th)))
            p, nn = hit(tree, (0, y, 0), d)
            objs.append(dome(p - nn * 0.022, nn, rt, 0.045, rt2=rt * 1.1, seg=10, rings=3, name='bclump'))
    return objs


def sleeve_clumps():
    objs = []
    for s in ('L', 'R'):
        el, wr = J['elbow' + s], J['wrist' + s]
        d = (wr - el).normalized()
        side = d.cross(Vector((0, 0, -1))).normalized()
        fz = side.cross(d).normalized()
        # puffy wrist cuff: a ring of clumps
        for i in range(4):
            a = 2 * math.pi * (i + 0.5) / 4
            rad = side * math.cos(a) + fz * math.sin(a)
            c = wr - d * 0.04 + rad * 0.112
            objs.append(dome(c, (rad * 0.9 + d * 0.3).normalized(), 0.1, 0.06, seg=8, rings=4, up=tuple(d), rig='arm', name='cuff'))
    return objs


def chest_chevron(body):
    # a flat W band across the upper chest: valleys under each collarbone, a peak at the sternum
    a, b = (0, 0.6, 0), (0, 1.5, 0)

    def mid(th):
        return 0.46 + 0.065 * min(1.0, abs(abs(th) - 0.6) / 0.6)
    w = 0.036
    return conform_band('chestband', body, a, b, lambda th: mid(th) - w, lambda th: mid(th) + w, nu=28, nv=1, th0=-1.75, th1=1.75,
                        offset=0.007, thick=0, part='secondary')


def sleeve_bands(sleeves_):
    """One bold chevron per upper sleeve, just below the shoulder, its point aimed down the arm (outer side)."""
    objs = []
    for s, sl in zip(('L', 'R'), sleeves_):
        sh, el = J['shoulder' + s], J['elbow' + s]
        a = sh + (sh - el).normalized() * 0.05
        L = (el - a).length
        out = -math.pi / 2 if s == 'L' else math.pi / 2

        def v(th, out=out):
            d = abs((th - out + math.pi) % (2 * math.pi) - math.pi)
            return 0.15 * max(0.0, 1 - d / 1.5)
        objs.append(conform_band(f'sband{s}', sl, tuple(a), tuple(el), lambda th, v=v: L * 0.3 - 0.032 + v(th),
                                 lambda th, v=v: L * 0.3 + 0.032 + v(th), nu=40, nv=1, offset=0.008, thick=0,
                                 part='secondary', rig='arm'))
    return objs


def straps(body, over=()):
    objs = []
    a, b = (0, 0.6, 0), (0, 1.5, 0)
    objs.append(conform_band('belt', body, a, b, lambda th: 0.245, lambda th: 0.31, nu=24, nv=1, offset=0.01, thick=0.02, part='trim'))
    # diagonal strap: one continuous flat leather strap from the belt at the right front, up over the
    # left shoulder and down the back to the belt at the right back, hugging the jacket
    tree = bvh(body)
    over_trees = [bvh(o) for o in over]
    nrm = Vector((0.62, 0.6, 0.0)).normalized()
    c = Vector((0.0, 1.02, 0.0))
    fwd = Vector((0, 0, -1))
    u2 = nrm.cross(fwd).normalized()
    if u2.y < 0:
        u2 = -u2
    pts = []
    n = 32
    for i in range(n + 1):
        phi = -1.7 + (math.pi + 3.4) * i / n
        d = fwd * math.cos(phi) + u2 * math.sin(phi)
        p, nn = hit(tree, c, d)
        if p.y < 0.875:
            continue
        for t2 in over_trees:     # ride over the back clumps instead of diving under them
            loc, n2, _, _ = t2.ray_cast(B(c), B(d))
            if loc is not None and (G(loc) - c).length > (p - c).length:
                p, nn = G(loc), G(n2).normalized()
        pts.append(p + nn * 0.013)
    objs.append(tube('strap', [tuple(p) for p in pts], [(0.013, 0.028)] * len(pts), seg=4, cap0=True, cap1=True,
                     up=tuple(nrm), part='trim', rig='torso'))
    return objs


def pouch():
    """Big brown belt pouch (front, a little to the rider's right) with a large pale-blue mountain icon."""
    objs = []
    zf = -0.262
    cx, cy = 0.03, 0.865
    p = rbox('pouch', (cx, cy, zf), (0.21, 0.17, 0.08), bevel=0.03, segs=2, part='trim', rig='torso')
    objs.append(p)
    flap = rbox('flap', (cx, cy + 0.058, zf - 0.042), (0.212, 0.054, 0.014), bevel=0.006, segs=1, part='detail1', rig='torso')
    objs.append(flap)
    zc = zf - 0.043
    outline = [(-0.08, -0.055), (-0.048, 0.0), (-0.03, -0.018), (0.0, 0.04), (0.03, -0.018), (0.048, 0.0), (0.08, -0.055)]
    verts = [(cx + x, cy - 0.01 + y, zc) for x, y in outline] + [(cx + x, cy - 0.01 + y, zc - 0.012) for x, y in outline]
    n = len(outline)
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    ic = mesh_from('icon', verts, faces, part='tertiary', rig='torso', smooth_shade=False)
    fix_normals(ic)
    objs.append(ic)
    return objs


def mitt(s, part='detail2', claw='tertiary', k=1.0):
    """Big dark-blue yeti mitten: one rounded block (fingers merged) + a thumb; fat rounded pale-blue claws."""
    objs = []
    d = (J['wrist' + s] - J['elbow' + s]).normalized()
    fwd = Vector((0, 0, -1))
    w = J['wrist' + s]
    side = d.cross(fwd).normalized()
    fz = side.cross(d).normalized()
    pts = [w - d * 0.02, w + d * 0.04, w + d * 0.1, w + d * 0.16, w + d * 0.2, w + d * 0.215]
    rr = [(0.072, 0.075), (0.082, 0.092), (0.085, 0.098), (0.08, 0.094), (0.06, 0.07), (0.02, 0.025)]
    palm = tube(f'mitt{s}', [tuple(p) for p in pts], rr, seg=10, cap0=True, cap1=True, part=part, rig='hand', up=tuple(side))
    objs.append(palm)
    # finger grooves as shallow bumps: three knuckle domes on the fingertip
    for i, off in enumerate((-0.055, 0.0, 0.055)):
        tip = w + d * 0.19 + fz * off * 1.0
        c0 = w + d * 0.2 + fz * off
        objs.append(cone(f'claw{s}{i}', c0, c0 + d * 0.06 + fz * off * 0.2, 0.032, 0.011, seg=6, part=claw, rig='hand',
                         bend=tuple(-side * 0.0)))
    # thumb toward the front
    tb = w + d * 0.08 + fz * 0.075
    tt = tb + d * 0.07 + fz * 0.035
    objs.append(tube(f'thumb{s}', [tuple(tb), tuple(tb.lerp(tt, 0.5)), tuple(tt)], [0.04, 0.036, 0.028], seg=10, part=part, rig='hand'))
    objs.append(cone(f'tclaw{s}', tt, tt + d * 0.045 + fz * 0.01, 0.027, 0.009, seg=6, part=claw, rig='hand'))
    return objs


def build_top():
    new_scene()
    body = jacket_body()
    sl = jacket_sleeves()
    bc = back_clumps(body)
    objs = [body] + sl + collar_clumps() + hem_clumps(body) + sleeve_clumps() + bc
    objs += [chest_chevron(body)] + sleeve_bands(sl) + straps(body, bc) + pouch()
    for s_ in ('L', 'R'):
        w = J['wrist' + s_]
        for o in mitt(s_):
            deform(o, lambda p, w=w: w + (p - w) * 1.15)
            objs.append(o)
    _dbg(objs)
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}', palette=PAL)


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
BAND_Y = 0.59     # thigh chevron height (centre)
LEG_BOTTOM = 0.19


def _clamp_side(sx, m=0.012):
    return lambda p: Vector((sx * max(sx * p.x, m), p.y, p.z))


def _leg_x(s, y):
    hip, knee, ank = J['hip' + s], J['knee' + s], J['ankle' + s]
    if y >= knee.y:
        t = (y - knee.y) / (hip.y - knee.y)
        return knee.x + (hip.x - knee.x) * t
    t = (y - ank.y) / (knee.y - ank.y)
    return ank.x + (knee.x - ank.x) * t


def fur_leg(s):
    sx = -1 if s == 'L' else 1
    ys = [0.9, 0.82, 0.72, 0.63, 0.55, 0.45, 0.37, 0.3, 0.24, LEG_BOTTOM]
    rs = [0.13, 0.145, 0.15, 0.15, 0.15, 0.148, 0.15, 0.148, 0.125, 0.1]
    pts = [Vector((_leg_x(s, y) + sx * 0.008 * smooth(0.6, 0.3, y), y, 0.0)) for y in ys]
    leg = tube('leg' + s, [tuple(p) for p in pts], rs, seg=16, cap0=True, cap1=True, part='primary', rig='leg', up=(1, 0, 0))
    deform(leg, _clamp_side(sx))
    return leg


def leg_clumps(s, leg):
    """Two staggered tiers of big soft hanging lobes (vertical teardrops) below the thigh chevron; the lower
    tier hangs over the boot top and flares the ankle a little."""
    sx = -1 if s == 'L' else 1
    tree = bvh(leg)
    objs = []
    cl = _clamp_side(sx, 0.014)
    for k, (y, rt, rt2, rn, ph, sink) in enumerate([(0.43, 0.088, 0.112, 0.06, 0.0, 0.03), (0.29, 0.092, 0.118, 0.066, 0.5, 0.026)]):
        n = 6
        cx = _leg_x(s, y)
        for i in range(n):
            th = 2 * math.pi * (i + ph) / n + 0.25 * sx
            d = Vector((math.sin(th), 0, -math.cos(th)))
            inner = max(0.0, -sx * d.x)     # toward the other leg: smaller
            p, nn = hit(tree, (cx, y, 0), d)
            nn = (nn - UP * (0.06 + 0.1 * k)).normalized()
            objs.append(dome(p - nn * sink, nn, rt * (1 - 0.25 * inner), rn * (1 - 0.4 * inner), rt2=rt2 * (1 - 0.2 * inner),
                             seg=10, rings=4, rig='leg', name='lclump', clamp=cl))
    return objs


def waist_bumps(pel):
    """A ring of small round fur bumps along the waistband (they peek out under the jacket / hoodie hem)."""
    objs = []
    tree = bvh(pel)
    for i in range(10):
        th = 2 * math.pi * (i + 0.5) / 10
        d = Vector((math.sin(th), 0, -math.cos(th)))
        p, nn = hit(tree, (0, 0.735, 0), d)
        objs.append(dome(p - nn * 0.012, nn, 0.06, 0.036, rt2=0.052, seg=8, rings=3, rig='pelvis', name='wbump'))
    return objs


def build_bottom():
    new_scene()
    pel = loft('pelvis', [
        {'c': (0, 0.64, 0.0), 'rx': 0.12, 'rz': 0.1, 'n': 2.0},
        {'c': (0, 0.71, 0.0), 'rx': 0.19, 'rz': 0.14, 'n': 2.0},
        {'c': (0, 0.82, 0.0), 'rx': 0.2, 'rz': 0.145, 'n': 2.0},
        {'c': (0, 0.93, 0.0), 'rx': 0.17, 'rz': 0.13, 'n': 2.0},
    ], seg=20, cap0=True, cap1=True, part='primary', rig='pelvis')
    legs = [fur_leg('L'), fur_leg('R')]
    objs = [pel] + legs + waist_bumps(pel)
    for s, lg in zip(('L', 'R'), legs):
        objs += leg_clumps(s, lg)
        a, b = leg_axis(s)
        zz = zigzag(3, 0.05, phase=0.5)
        lo = BAND_Y - a[1]
        objs.append(conform_band('lband' + s, lg, a, b, lambda th, lo=lo: lo - 0.04 - zz(th), lambda th, lo=lo: lo + 0.04 - zz(th),
                                 nu=36, nv=1, offset=0.007, thick=0, part='secondary', rig='leg'))
    _dbg(objs)
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}', palette=PAL)


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
LOBE_P = 0.75


def ring_stack(name, x0, z0, rings, seg=28, lobes=5, cap0=True, cap1=True, phase=0.0, n=2.25, **kw):
    """A smooth surface through horizontal superellipse rings. Each ring: (y, rx, rz, dz, ydrop, rgrow):
    ydrop / rgrow scale a round-lobe pattern (`lobes` round scallops around, hanging down by ydrop)."""
    verts, faces = [], []
    for (y, rx, rz, dz, ydrop, rgrow) in rings:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            c, s_ = math.cos(a), math.sin(a)
            L = abs(math.cos(lobes * (a - math.pi / 2) / 2 + phase)) ** LOBE_P    # round lobes, soft cusps
            ex = math.copysign(abs(c) ** (2 / n), c)
            ez = math.copysign(abs(s_) ** (2 / n), s_)
            verts.append((x0 + (rx + rgrow * L) * ex, y - ydrop * L, z0 + dz - (rz + rgrow * L) * ez))
    R = len(rings)
    for r in range(R - 1):
        for i in range(seg):
            a, b = r * seg + i, r * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    if cap0:
        faces.append(tuple(reversed(range(0, seg))))
    if cap1:
        faces.append(tuple(range((R - 1) * seg, R * seg)))
    obj = mesh_from(name, verts, faces, **kw)
    fix_normals(obj)
    return obj


def paw_boot(s, width=0.35, length=0.44, sole_h=0.078, top=0.415, cz=-0.045):
    """Big rounded white fur paw: a wide domed foot that bulges forward at the toe, a soft smooth fur cuff
    (about 0.9x the foot width, set toward the heel) whose lower edge is a ring of round half-sphere
    scallops, a recessed brown lining in the opening, a thick slate-blue sole with a rounded lip and four
    short fat pale-blue claws resting on the sole lip, pointing forward and down."""
    x = boot_x(s)
    rg = 'knee' + s
    objs = []
    w2, l2 = width / 2, length / 2
    cdz = 0.06                           # cuff centre sits toward the heel
    cw, cl = 0.158, 0.162                # cuff outer radii
    # domed paw body: widest just above the sole, the toe bulges forward, the heel is near vertical
    foot = ring_stack('paw' + s, x, cz, [
        (sole_h - 0.006, w2 - 0.018, l2 - 0.018, 0.0, 0, 0),
        (sole_h + 0.022, w2, l2, 0.0, 0, 0),
        (sole_h + 0.058, w2 - 0.002, l2 - 0.006, 0.002, 0, 0),
        (sole_h + 0.09, w2 - 0.01, l2 - 0.03, 0.014, 0, 0),
        (sole_h + 0.12, w2 - 0.02, l2 - 0.065, 0.03, 0, 0),
        (sole_h + 0.15, cw - 0.006, l2 - 0.1, 0.046, 0, 0),
        (top - 0.1, cw - 0.02, cl - 0.02, cdz, 0, 0),
    ], seg=16, lobes=0, cap0=True, cap1=True, part='primary', rig=rg)
    objs.append(foot)
    # cuff: a smooth soft roll with a rounded top edge and a recessed brown lining
    cb = top - 0.125
    op = 0.62 * cw                        # brown opening radius
    rec = 0.014                           # lining recess below the rim
    cuff = ring_stack('cuff' + s, x, cz, [
        (cb + 0.03, cw - 0.006, cl - 0.006, cdz, 0, 0),
        (cb + 0.06, cw + 0.002, cl + 0.002, cdz, 0, 0),
        (top - 0.05, cw + 0.002, cl + 0.002, cdz, 0, 0),
        (top - 0.024, cw - 0.012, cl - 0.012, cdz, 0, 0),
        (top - 0.006, cw - 0.036, cl - 0.036, cdz, 0, 0),
        (top - 0.002, op + 0.018, op * cl / cw + 0.018, cdz, 0, 0),
        (top - 0.006, op + 0.002, op * cl / cw + 0.002, cdz, 0, 0),
        (top - rec, op - 0.004, op * cl / cw - 0.004, cdz, 0, 0),
    ], seg=16, lobes=0, cap0=False, cap1=True, n=2.0, part='primary', rig=rg,
        paint=lambda c, n: ('trim', 0) if c.y > top - rec - 0.004 and math.hypot(c.x - x, (c.z - cz - cdz) * cw / cl) < op + 0.004 else None)
    objs.append(cuff)
    # round half-sphere scallops hanging off the cuff's lower edge
    for i in range(6):
        a = 2 * math.pi * i / 6
        d = Vector((math.sin(a), 0, -math.cos(a)))
        p = Vector((x + d.x * (cw - 0.026), cb + 0.018, cz + cdz + d.z * (cl - 0.026)))
        nn = (d - UP * 0.25).normalized()
        objs.append(dome(p, nn, 0.086, 0.042, rt2=0.066, seg=12, rings=3, rig=rg, name='scal'))
    # sole pad: a thick pillowy slab with a rounded lip a touch proud of the paw outline
    sole = loft('sole' + s, [
        {'c': (x, 0.0, cz), 'rx': w2 - 0.02, 'rz': l2 - 0.02, 'n': 2.3},
        {'c': (x, 0.01, cz), 'rx': w2 + 0.004, 'rz': l2 + 0.004, 'n': 2.3},
        {'c': (x, 0.032, cz), 'rx': w2 + 0.018, 'rz': l2 + 0.018, 'n': 2.3},
        {'c': (x, 0.056, cz), 'rx': w2 + 0.018, 'rz': l2 + 0.018, 'n': 2.3},
        {'c': (x, 0.072, cz), 'rx': w2 + 0.004, 'rz': l2 + 0.004, 'n': 2.3},
        {'c': (x, sole_h + 0.004, cz), 'rx': w2 - 0.02, 'rz': l2 - 0.02, 'n': 2.3},
    ], seg=12, cap0=True, cap1=True, part='sole', rig=rg)
    objs.append(sole)
    # four short fat claws: round end on the toe front, tip forward + down resting over the sole lip
    tree = bvh(foot)
    for i, off in enumerate((-0.12, -0.04, 0.04, 0.12)):
        P = Vector((x + off, sole_h + 0.05, cz))
        p, nn = hit(tree, P, Vector((off * 1.6, 0, -1)))
        base = p + nn * 0.006
        d = Vector((off * 0.15, -0.82, -0.57)).normalized()       # ~35 deg forward of straight down
        tip = base + d * 0.092
        objs.append(drop(f'claw{s}{i}', base, tip, 0.035, seg=8, rings=5, part='tertiary', rig=rg, bend=Vector((0, 0.0, -0.01)),
                         pw=0.62, ts=[-0.18, -0.06, 0.12, 0.45, 0.76]))
    return objs


def build_feet():
    new_scene()
    objs = paw_boot('L') + paw_boot('R')
    _dbg(objs)
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}', palette=PAL)


if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
