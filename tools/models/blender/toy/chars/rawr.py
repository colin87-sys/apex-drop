"""Rawr toy rider (dino onesie): helmet, top, bottom, boots from the rawr_*.png concept sheets.

Helmet: lime-green dino hood over the shell, a rounded visor framed by a thick green rim, a short smooth
snout overhanging the visor top (two nostril dots), two big bulging white cartoon eyes with dark pupils
on top, big orange rounded plates from the crown down the back, lime ear cups, yellow pill eyes.
Top: lime-green onesie top with a tall yellow belly shield (3 broad soft bands, collar to hem), three
orange plates down the spine, round green mitts with flat yellow finger pads.
Bottom: baggy lime-green onesie pants and a fat round tail from the seat down to the ground behind the
heels (last third lying on the floor, tip upturned) with five big orange almond plates along its top.
Boots: big round green dino-foot slippers (bell/dome upper), three fat yellow toes at the front,
dark-green sole.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/rawr.py [head|top|bottom|feet ...]
"""
import sys, os, math, bisect
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
from mathutils import Vector
from lib import B, G, _apply_all, finalize
import bpy

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'rawr'

# palette (the viewer's lighting darkens / greys colours a little, so these sit a touch hotter than the
# sheet's lit values: hood #7bb832 / plates #f78b1c / belly #fdd641 / sole #264e2b)
GREEN = '#8ad638'       # lime onesie green
GREEN_L = '#96dc4a'     # ear cups, one step lighter
ORANGE = '#ff8f12'      # bright clay orange plates
YELLOW = '#ffca00'      # lemon belly / pads
TOE = '#ffc80c'         # toe bulbs
SOLE = '#2f6632'        # dark-green sole
WHITE = '#ffffff'
PUPIL = '#12281d'
EYE = '#ffe600'
EYE_SCREEN = '#9a9400'   # the screen shader multiplies by 2.2 + tone maps: this lands on a saturated lemon

# Softer baked AO than the lib default (0.85): the sheet's vinyl toy is evenly lit, and the strong AO
# turned the plates / eyes / yellows muddy. Runtime-only wrapper, lib.py itself is untouched.
import lib as _lib
_bake_ao_orig = _lib.bake_ao
AO_STRENGTH = 0.5


def _bake_ao_soft(obj, samples=48, distance=0.1, strength=0.85):
    return _bake_ao_orig(obj, samples=samples, distance=distance, strength=AO_STRENGTH)


_lib.bake_ao = _bake_ao_soft

HC, HR = kit.HC, kit.HR


# ---------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------
def join(objs, name):
    """Join same-part/same-rig pieces into one object."""
    for o in objs:
        _apply_all(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    return o


def oriented_ellipsoid(name, c, r, ax, ay, az, seg=16, rings=10, **kw):
    """Ellipsoid with radii r along the (orthonormal) axes ax, ay, az, centred at c (game)."""
    o = ellipsoid(name, (0, 0, 0), r, seg=seg, rings=rings, **kw)
    c, ax, ay, az = Vector(c), Vector(ax), Vector(ay), Vector(az)
    deform(o, lambda p: c + ax * p.x + ay * p.y + az * p.z)
    fix_normals(o)
    return o


def frame_from(normal, along):
    """Orthonormal frame: n = normal, t = `along` projected perpendicular to n, b = n x t."""
    n = Vector(normal).normalized()
    t = Vector(along)
    t = (t - n * t.dot(n)).normalized()
    b = n.cross(t).normalized()
    return n, t, b


def disc_on(name, target_bvh, origin, direction, r, depth, embed=0.45, along=(0, 1, 0), seg=12, **kw):
    """A flat round pad (flattened sphere) sitting flush on a surface: ray from `origin` along
    `direction` onto the target, oriented by the hit normal, sunk `embed` of its depth."""
    d = Vector(direction).normalized()
    loc, nrm, _, _ = target_bvh.ray_cast(B(Vector(origin)), B(d) - B((0, 0, 0)))
    if loc is None:
        return None
    hit, n = G(loc), G(nrm).normalized()
    if n.dot(d) > 0:
        n = -n
    nn, t, b = frame_from(n, along)
    return oriented_ellipsoid(name, hit + nn * depth * (1 - 2 * embed), (r, r, depth), t, b, nn, seg=seg, rings=4, **kw)


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
V = dict(az_half=0.88, el_lo=-0.66, el_hi=0.36, sq=3.4)   # rounder, slightly lower visor (sheet)
HR2 = (HR[0] * 1.06, HR[1] * 1.06, HR[2] * 1.06)         # the hood is a little bigger than the bare shell
DOME = 0.03                                               # visor glass bulges past the hood rim (side view)


def hp(az, el, grow):
    return helmet_point(az, el, grow, hc=HC, hr=HR2)


def visor_dome(uu, vv):
    return DOME * max(0.0, 1 - 0.75 * (uu * uu + vv * vv)) ** 0.7


def domed_patch(name, grow, shrink=1.0, uv=False, nu=14, nv=9, **kw):
    mid = (V['el_lo'] + V['el_hi']) / 2
    half = (V['el_hi'] - V['el_lo']) / 2
    obj = superellipse_patch(name, lambda uu, vv: hp(uu * V['az_half'], mid + vv * half, grow + visor_dome(uu, vv)),
                             nu=nu, nv=nv, sq=V['sq'], shrink=shrink, uv=uv, **kw)
    me = obj.data
    c = G(me.polygons[len(me.polygons) // 2].center)
    n = G(me.polygons[len(me.polygons) // 2].normal)
    if n.dot(c - HC) < 0:
        me.flip_normals()
    return obj


def shell():
    return ellipsoid('shell', HC, HR2, seg=28, rings=16, part='primary', rig='head')


def my_visor():
    vis = domed_patch('visor', 0.004, part='visor', rig='head', nu=10, nv=6)
    solidify(vis, 0.014)
    return vis


def my_screen(u_stretch=1.16):
    """eye screen; u is stretched around the centre so the pills come out ~15% narrower and sit wider apart"""
    obj = domed_patch('screen_src', 0.004 + 0.014 + 0.006, shrink=0.86, uv=True, nu=12, nv=8, part='visor', rig='head')
    lay = obj.data.uv_layers['UVMap']
    for d in lay.data:
        d.uv = (0.5 + (d.uv[0] - 0.5) * u_stretch, d.uv[1])
    return obj


def my_rim(r=0.04, grow=0.012, scale=1.07, n=29):
    mid = (V['el_lo'] + V['el_hi']) / 2
    half = (V['el_hi'] - V['el_lo']) / 2
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        u, w = math.cos(a), math.sin(a)
        k = (abs(u) ** V['sq'] + abs(w) ** V['sq']) ** (1 / V['sq'])
        u, w = u / k * scale, w / k * scale
        pts.append(hp(u * V['az_half'], mid + w * half, grow))
    pts.append(pts[0])
    return tube('visor_rim', pts, [r] * len(pts), seg=5, cap0=False, cap1=False, part='primary', rig='head')


def back_point(a, out):
    """Point on the hood's sagittal outline, `a` radians from the crown going back, `out` beyond the shell."""
    return Vector((HC.x, HC.y + math.cos(a) * (HR2[1] + out), HC.z + math.sin(a) * (HR2[2] + out)))


def head_plates():
    """Big orange rounded lobes from the crown (between/behind the eyes) down the back of the hood."""
    objs = []
    # (angle from crown toward the back, radii: x thick, along surface, along normal)
    spec = [(-0.2, (0.115, 0.125, 0.135)), (0.45, (0.08, 0.115, 0.115)),
            (1.02, (0.08, 0.122, 0.112)), (1.58, (0.078, 0.122, 0.108))]
    for i, (a, r) in enumerate(spec):
        nrm = Vector((0, math.cos(a), math.sin(a)))
        c = back_point(a, r[2] * (0.42 if a < 0 else 0.3))
        tang = Vector((0, -math.sin(a), math.cos(a)))
        objs.append(oriented_ellipsoid(f'hplate{i}', c, r, (1, 0, 0), tang, nrm, seg=14, rings=9, part='tertiary', rig='head'))
    return objs


SN_C = Vector((0, HC.y + 0.172, HC.z - 0.27))
SN_R = (0.205, 0.094, 0.18)          # broad flat brim: ~0.75 of the visor width, 1 : 0.34 width : height
SN_ZF = HC.z - 0.25                 # taper / upturn start (forward of this the snout narrows and lifts)


def snout_deform(p):
    """narrow the front a little (rounded jaw outline from above) and upturn the tip slightly"""
    f = max(0.0, SN_ZF - p.z) / SN_R[2]          # 0 at the centre .. 1 at the tip
    k = 1.0 - 0.18 * f * f
    return Vector((p.x * k, p.y + 0.02 * f * f, p.z))


def _blunt(p, n=3.0):
    """superquadric-ise the ellipsoid in its y/z plane (blunt rounded tip and flat top, not a beak)"""
    u = Vector(((p.x - SN_C.x) / SN_R[0], (p.y - SN_C.y) / SN_R[1], (p.z - SN_C.z) / SN_R[2]))
    def sq(t):
        return math.copysign(abs(t) ** (2.0 / n), t)
    q = Vector((sq(u.x), sq(u.y), sq(u.z)))
    L = (abs(q.x) ** n + abs(q.y) ** n + abs(q.z) ** n) ** (1.0 / n)
    if L > 1e-6:
        q /= L
    return Vector((SN_C.x + q.x * SN_R[0], SN_C.y + q.y * SN_R[1], SN_C.z + q.z * SN_R[2]))


def snout():
    """Broad, flat rounded snout brim projecting forward over the top of the visor (the dino's upper
    jaw), two dark nostril dimples on its top near the tip."""
    sn = ellipsoid('snout', tuple(SN_C), SN_R, seg=20, rings=11, part='primary', rig='head')
    deform(sn, lambda p: snout_deform(_blunt(p, 2.6)))
    objs = [sn]
    for s in (-1, 1):
        u = Vector((s * 0.3, 0.62, -0.72)).normalized()
        p = SN_C + Vector((u.x * SN_R[0], u.y * SN_R[1], u.z * SN_R[2]))
        n = Vector((u.x / SN_R[0], u.y / SN_R[1], u.z / SN_R[2])).normalized()
        p = snout_deform(_blunt(p, 2.6))
        nn, t, b = frame_from(n, (1, 0, 0))
        objs.append(oriented_ellipsoid(f'nostril{s}', p - nn * 0.001, (0.022, 0.016, 0.007), t, b, nn, seg=10, rings=5,
                                       part='dark', rig='head'))
    return objs


def big_eyes():
    """Big bulging white cartoon eyes on top of the hood, large dark pupils looking forward."""
    objs = []
    for s in (-1, 1):
        c = Vector((s * 0.19, HC.y + 0.29, HC.z - 0.085))
        R = 0.112
        objs.append(ellipsoid(f'eyeball{s}', tuple(c), (R, R * 0.98, R * 0.95), seg=16, rings=9, part='white', rig='head'))
        d = Vector((s * -0.04, 0.12, -1)).normalized()
        n, t, b = frame_from(d, (1, 0, 0))
        objs.append(oriented_ellipsoid(f'pupil{s}', c + d * (R * 0.9), (0.056, 0.058, 0.02), t, b, n, seg=14, rings=6,
                                       part='dark', rig='head'))
    return objs


def cups(r=0.118, depth=0.075, cap_r=0.084):
    """Lime ear cups (low-poly rounded drums along x, a lighter cap disc on the outside)."""
    objs = []
    y, z = HC.y - 0.06, HC.z + 0.03
    for s in (-1, 1):
        x0 = s * (HR2[0] - 0.04)
        x1 = x0 + s * depth
        pts = [(x0, y, z), (x0 + s * depth * 0.2, y, z), (x1 - s * 0.018, y, z), (x1, y, z)]
        objs.append(tube(f'cup{s}', pts, [r - 0.004, r, r, r - 0.022], seg=18, part='secondary', rig='head', up=(0, 1, 0)))
        c0 = x1 - s * 0.004
        objs.append(tube(f'cupcap{s}', [(c0, y, z), (c0 + s * 0.012, y, z), (c0 + s * 0.016, y, z)], [cap_r, cap_r, cap_r - 0.008],
                         seg=18, part='secondary', shade=0, rig='head', up=(0, 1, 0)))
    return objs


def build_head():
    new_scene()
    objs = [shell(), my_visor(), my_rim()]
    objs += snout()
    objs += big_eyes()
    objs += head_plates()
    objs += cups()
    objs.append(neck('detail1'))
    return finalize(objs, os.path.join(OUT, f'toy_head_{NAME}.glb'), screen=my_screen(), name=f'toy_head_{NAME}',
                    palette={'primary': GREEN, 'secondary': GREEN_L, 'tertiary': ORANGE, 'white': WHITE,
                             'dark': PUPIL, 'detail1': '#1e2024', 'visor': '#07090d', 'glow': EYE},
                    extras={'toyScreen': {'eyes': 'pill', 'colour': EYE_SCREEN}})


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
BELLY_LO, BELLY_HI, BELLY_BANDS, BELLY_HALF = 0.845, 1.285, 3, 1.04


def belly_half(T):
    """Half angle of the belly shield at height fraction T (0 bottom .. 1 top): wide top with rounded
    corners, tapering to a rounded bottom."""
    w = BELLY_HALF * (0.8 + 0.2 * T)
    if T < 0.26:
        w *= 0.42 + 0.58 * math.sqrt(max(0.0, 1 - ((0.26 - T) / 0.26) ** 2))
    if T > 0.86:
        w *= math.sqrt(max(0.0, 1 - 0.55 * ((T - 0.86) / 0.14) ** 2))
    return w


def belly_panel(target, puff=0.034, groove=0.6, nu=16, nv=24, t0=0.0, t1=1.0, name='belly'):
    """One pillowy shield hugging the torso, with broad soft horizontal bands (shallow grooves)."""
    a, b = Vector((0, 0.7, 0)), Vector((0, 1.4, 0))
    ax = (b - a).normalized()
    fwd = Vector((0, 0, -1))
    right = Vector((1, 0, 0))
    bvh = kit._bvh_of(target)
    cols = nu + 1
    verts = []
    for j in range(nv + 1):
        T = t0 + (t1 - t0) * j / nv
        y = BELLY_LO + (BELLY_HI - BELLY_LO) * T
        half = belly_half(T)
        fb = T * BELLY_BANDS
        f = fb - math.floor(fb + 1e-9) if T < 1 - 1e-9 else 1.0
        if j == nv and t1 < 1:
            f = 1.0
        g = groove * min(1.0, T / 0.07, (1 - T) / 0.07)
        band = g + (1 - g) * math.sin(math.pi * f) ** 0.55
        for i in range(cols):
            u = i / nu * 2 - 1
            th = u * half
            P = Vector((0, y, 0))
            d = fwd * math.cos(th) + right * math.sin(th)
            loc, nrm, _, _ = bvh.ray_cast(B(P + d * 1.0), B(-d) - B((0, 0, 0)))
            if loc is None:
                hit, ng = P + d * 0.2, d
            else:
                hit, ng = G(loc), G(nrm).normalized()
                if ng.dot(d) < 0:
                    ng = -ng
            edge = max(0.0, 1 - abs(u) ** 3) ** 0.5
            verts.append(tuple(hit + ng * (0.004 + puff * edge * band)))
    faces = []
    for j in range(nv):
        for i in range(nu):
            a0, a1 = j * cols + i, j * cols + i + 1
            faces.append((a0, a1, a1 + cols, a0 + cols))
    obj = mesh_from(name, verts, faces, part='secondary', rig='torso')
    me = obj.data
    c = G(me.polygons[len(me.polygons) // 2].center)
    n = G(me.polygons[len(me.polygons) // 2].normal)
    if n.dot(Vector((c.x, 0, c.z))) < 0:
        me.flip_normals()
    return obj


def mitt(s, k=1.3):
    """Big smooth round dino mitt (a paddle with a thumb nub), three big flat round yellow pads on the
    fingertip front / outer face (sheet: a row of three round pads facing out and forward)."""
    objs = []
    el, w = J['elbow' + s], J['wrist' + s]
    d = (w - el).normalized()
    sx = 1 if s == 'R' else -1
    out = Vector((sx, 0, 0))
    fwd = Vector((0, 0, -1))
    n = (out * 0.8 + fwd * 0.6)
    n = (n - d * n.dot(d)).normalized()          # outer face (back of the hand)
    r = n.cross(d).normalized()                   # across the hand
    pc = w + d * 0.12
    R = (0.104 * k * 0.92, 0.122 * k * 0.9, 0.078 * k)
    palm = oriented_ellipsoid(f'palm{s}', pc, R, r, d, n, seg=18, rings=8, part='primary', rig='hand')
    objs.append(palm)
    rin = r if r.dot(fwd) > 0 else -r
    t0 = pc + rin * 0.075 - d * 0.02 - n * 0.02
    t1 = pc + rin * 0.14 + d * 0.015 - n * 0.025
    objs.append(tube(f'thumb{s}', [tuple(t0), tuple(t0.lerp(t1, 0.5)), tuple(t1)], [0.05, 0.048, 0.038], seg=10,
                     part='primary', rig='hand'))
    bvh = kit._bvh_of(palm)
    for i, u in enumerate((-1, 0, 1)):
        tgt = pc + d * (0.045 - 0.02 * abs(u)) + r * (u * 0.07)
        pad = disc_on(f'pad{s}{i}', bvh, tgt + n * 0.3, -n, 0.04, 0.012, embed=0.45, along=r, seg=12,
                      part='secondary', rig='hand')
        if pad:
            objs.append(pad)
    return objs


def my_sleeves(r0=0.114, cuff_k=1.17):
    """Chunky puffy sleeves (no subsurf: dense smooth tube), a fat rolled cuff at the wrist."""
    objs = []
    for s in ('L', 'R'):
        path = sleeve_path(s, ext=0.0)
        radii = [(r0 * 0.92, r0 * 0.92), (r0 * 1.0, r0 * 1.0), (r0 * 0.95, r0 * 0.95), (r0 * 1.0, r0 * 1.0), (r0 * 0.96, r0 * 0.96)]
        P, Rr = catmull([tuple(p) for p in path], radii, 2)
        objs.append(tube('sleeve' + s, P, Rr, seg=16, cap0=True, cap1=True, part='primary', rig='arm'))
        wr, el = J['wrist' + s], J['elbow' + s]
        d = (wr - el).normalized()
        rc = r0 * cuff_k
        pts = [wr - d * 0.06, wr - d * 0.045, wr - d * 0.015, wr + d * 0.012, wr + d * 0.025]
        objs.append(tube('cuff' + s, [tuple(p) for p in pts], [rc * 0.86, rc * 0.98, rc, rc * 0.93, rc * 0.72], seg=18,
                         cap0=False, cap1=True, part='primary', shade=-1, rig='arm'))
    return objs


def spine_plates(torso, n=5, y0=1.15, y1=0.845):
    """Bright orange rounded plates evenly down the spine of the onesie (flattened ellipsoids)."""
    bvh = kit._bvh_of(torso)
    objs = []
    for i in range(n):
        f = i / (n - 1)
        y = y0 + (y1 - y0) * f
        sc = 1.0 - 0.12 * f
        loc, nrm, _, _ = bvh.ray_cast(B(Vector((0, y, 0.6))), B(Vector((0, 0, -1))) - B((0, 0, 0)))
        if loc is None:
            continue
        hit, nn = G(loc), G(nrm).normalized()
        if nn.z < 0:
            nn = -nn
        nn, t, b = frame_from(nn, (0, 1, 0))
        r = (0.084 * sc, 0.054 * sc, 0.04 * sc)        # across, along the spine, out of the back
        objs.append(oriented_ellipsoid(f'spine{i}', hit + nn * r[2] * 0.3, (r[1], r[0], r[2]), t, b, nn, seg=12, rings=6,
                                       part='tertiary', rig='torso'))
    return objs


def my_hood():
    """kit hood_back without subsurf: sections doubled (smooth interpolation), more segments."""
    S = [
        {'c': (0, 1.16, 0.1), 'rx': 0.12, 'rz': 0.05},
        {'c': (0, 1.24, 0.13), 'rx': 0.2, 'rz': 0.08},
        {'c': (0, 1.33, 0.14), 'rx': 0.22, 'rz': 0.09},
        {'c': (0, 1.4, 0.115), 'rx': 0.2, 'rz': 0.08},
        {'c': (0, 1.43, 0.07), 'rx': 0.14, 'rz': 0.05},
    ]
    out = []
    for a, b in zip(S, S[1:]):
        out.append(a)
        out.append({'c': tuple((Vector(a['c']) + Vector(b['c'])) / 2), 'rx': (a['rx'] + b['rx']) / 2 + 0.008,
                    'rz': (a['rz'] + b['rz']) / 2 + 0.004})
    out.append(S[-1])
    return loft('hood', out, seg=18, part='primary', shade=-1, rig='torso')


def my_collar(y=kit.COLLAR_Y - 0.02, rx=0.13, rz=0.115, r=0.03, n=17):
    pts = [(rx * math.cos(a), y - 0.025 * max(0.0, -math.sin(a)), 0.015 + rz * math.sin(a)) for a in [2 * math.pi * i / n for i in range(n + 1)]]
    return tube('collar', pts, [r] * (n + 1), seg=8, cap0=False, cap1=False, part='primary', shade=-1, rig='torso')


def my_torso():
    """kit torso_body without subsurf: the sections doubled up (linear) and more segments instead."""
    S = torso_sections()
    out = []
    for a, b in zip(S, S[1:]):
        out.append(a)
        out.append({'c': tuple((Vector(a['c']) + Vector(b['c'])) / 2), 'rx': (a['rx'] + b['rx']) / 2,
                    'rz': (a['rz'] + b['rz']) / 2, 'n': (a.get('n', 2) + b.get('n', 2)) / 2})
    out.append(S[-1])
    return loft('torso', out, seg=28, cap0=True, cap1=False, part='primary', rig='torso')


def my_hem(hem=kit.HEM_Y, rx=0.25, rz=0.183, h=0.07):
    return loft('hemband', [
        {'c': (0, hem - 0.01, 0.0), 'rx': rx - 0.012, 'rz': rz - 0.012, 'n': 2.6},
        {'c': (0, hem, 0.0), 'rx': rx + 0.004, 'rz': rz + 0.004, 'n': 2.6},
        {'c': (0, hem + h * 0.5, 0.0), 'rx': rx + 0.012, 'rz': rz + 0.012, 'n': 2.6},
        {'c': (0, hem + h, 0.0), 'rx': rx - 0.002, 'rz': rz - 0.002, 'n': 2.6},
        {'c': (0, hem + h + 0.01, 0.0), 'rx': rx - 0.02, 'rz': rz - 0.02, 'n': 2.6},
    ], seg=32, cap0=False, cap1=False, part='primary', shade=-1, rig='torso')


def build_top():
    new_scene()
    torso = my_torso()
    objs = [torso, my_hem(), my_hood(), my_collar()]
    objs += my_sleeves()
    for k in range(BELLY_BANDS):
        objs.append(belly_panel(torso, nu=14, nv=7, t0=k / BELLY_BANDS, t1=(k + 1) / BELLY_BANDS, name=f'belly{k}'))
    objs += spine_plates(torso)
    objs += mitt('L') + mitt('R')
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}',
                    palette={'primary': GREEN, 'secondary': YELLOW, 'tertiary': ORANGE})


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
TAIL = [  # (y, z, radius in the side view, radius across x): from inside the seat to the upturned tip
    (0.8, 0.02, 0.1, 0.1),
    (0.72, 0.16, 0.135, 0.118),
    (0.6, 0.235, 0.142, 0.13),
    (0.46, 0.28, 0.135, 0.135),
    (0.32, 0.31, 0.12, 0.13),
    (0.2, 0.33, 0.1, 0.115),
    (0.11, 0.36, 0.08, 0.092),
    (0.062, 0.4, 0.058, 0.066),
    (0.046, 0.45, 0.04, 0.044),
    (0.052, 0.492, 0.024, 0.026),
    (0.07, 0.518, 0.008, 0.009),
]


def tail_x(y, z):
    """lower tail sweeps a little toward the rider's left (reads behind the legs in the 3/4 view)"""
    f = max(0.0, (z - 0.28) / 0.24)
    return -TAIL_SWEEP * f ** 1.5


TAIL_SWEEP = 0.0


def _tail_sampler():
    P = [Vector((tail_x(y, z), y, z)) for y, z, a, b in TAIL]
    R = [a for y, z, a, b in TAIL]
    L = [0.0]
    for i in range(1, len(P)):
        L.append(L[-1] + (P[i] - P[i - 1]).length)

    def at(s):
        s *= L[-1]
        i = max(1, min(len(P) - 1, bisect.bisect_left(L, s)))
        f = (s - L[i - 1]) / max(1e-6, L[i] - L[i - 1])
        return P[i - 1].lerp(P[i], f), R[i - 1] + (R[i] - R[i - 1]) * f, (P[i] - P[i - 1]).normalized()
    return at


def tail():
    pts = [(tail_x(y, z), y, z) for y, z, a, b in TAIL]
    radii = [(a, b * 1.15) for y, z, a, b in TAIL]
    P, R = catmull(pts, radii, 2)
    return tube('tail', P, R, seg=18, cap0=True, cap1=True, part='primary', rig='tail', up=(1, 0, 0))


def catmull(pts, radii, k):
    """Catmull-Rom resample of a polyline (and its (a, b) radii) with k samples per span."""
    P = [Vector(p) for p in pts]
    n = len(P)
    outp, outr = [], []
    for i in range(n - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)]
        for j in range(k):
            t = j / k
            t2, t3 = t * t, t * t * t
            q = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            outp.append(tuple(q))
            ra, rb = radii[i], radii[i + 1]
            s = t * t * (3 - 2 * t)
            outr.append((ra[0] + (rb[0] - ra[0]) * s, ra[1] + (rb[1] - ra[1]) * s))
    outp.append(tuple(P[-1]))
    outr.append(radii[-1])
    return outp, outr


def tail_plates():
    """Five orange leaf plates along the top centreline of the tail: long along the tail, narrow across,
    pointed tip leaning back (spikes in side view, leaves pointing up the tail in back view). Biggest
    at the root, shrinking to 0.55 toward the tip."""
    objs = []
    at = _tail_sampler()
    L0 = 0.19
    spec = [(0.12, 1.2), (0.285, 1.0), (0.44, 0.86), (0.585, 0.7), (0.72, 0.55)]   # (s along the tail, scale)
    for k, (s, sc) in enumerate(spec):
        c, r, d = at(s)
        L = L0 * sc
        up = Vector((0, -d.z, d.y)).normalized()   # sagittal perpendicular
        if up.dot(Vector((0, 0.6, 1))) < 0:
            up = -up
        lean = (up * math.cos(0.22) - d * math.sin(0.22)).normalized()   # tips point up the tail (leaf)
        base = c + up * (r * 0.78)
        tip = base + lean * (L * 0.62 + r * 0.22)
        pts = [base, base.lerp(tip, 0.3), base.lerp(tip, 0.62), base.lerp(tip, 0.86), tip]
        # radii: (along the tail, across x)  -> 1.0 long : 0.6 wide footprint
        hl, hw = L * 0.52, L * 0.34
        rr = [(hl, hw), (hl * 0.94, hw * 0.92), (hl * 0.7, hw * 0.7), (hl * 0.38, hw * 0.42), (0.008, 0.008)]
        objs.append(tube(f'tplate{k}', [tuple(p) for p in pts], rr, seg=14, cap0=True, cap1=True, part='tertiary',
                         rig='tail', up=(1, 0, 0)))
    return objs


def my_pelvis():
    """Soft onesie seat: tucks under the hoodie hem (narrower than the hem, no ledge), rounds down into
    the crotch between the legs."""
    S = [(0.97, 0.19, 0.135, 2.2), (0.9, 0.222, 0.155, 2.3), (0.82, 0.232, 0.162, 2.3), (0.74, 0.236, 0.165, 2.3),
         (0.67, 0.226, 0.16, 2.3), (0.61, 0.19, 0.14, 2.2), (0.565, 0.12, 0.1, 2.1), (0.545, 0.05, 0.05, 2.0)]
    return loft('pelvis', [{'c': (0, y, 0.0), 'rx': rx, 'rz': rz, 'n': n} for y, rx, rz, n in S], seg=24,
                cap0=True, cap1=True, part='primary', rig='pelvis')


def puffy_leg(s, bottom=0.21, out=0.038, rz=0.152, rx=0.13, bulges=3, amp=0.016, n=24):
    """Baggy, fairly straight puffy onesie leg: widest at the knee, three soft rolls, gathering slightly
    into the slipper (not a bell-bottom)."""
    sx = -1 if s == 'L' else 1
    hip, knee = J['hip' + s], J['knee' + s]
    top = hip + Vector((sx * -0.012, 0.1, 0))
    kn = knee + Vector((sx * out, 0, 0))
    low = Vector((J['ankle' + s].x + sx * out * 0.8, bottom, 0.0))
    ctrl = [top, top.lerp(kn, 0.5), kn, kn.lerp(low, 0.5), low]
    prof = [0.72, 0.98, 1.08, 1.02, 0.98]
    P, R = catmull([tuple(p) for p in ctrl], [(k, k) for k in prof], n // 4)
    pts, radii = [], []
    m = len(P)
    for i, (p, (k, _)) in enumerate(zip(P, R)):
        f = i / (m - 1)
        bump = 0.0
        if f > 0.28:
            w = (f - 0.28) / 0.72
            bump = amp * math.sin(math.pi * bulges * w) ** 2
        tf = 1.0
        if f > 0.965:                               # rounded hem end
            tf = math.sqrt(max(0.0, 1 - ((f - 0.965) / 0.035) ** 2)) * 0.25 + 0.75
        pts.append(p)
        radii.append(((rz * k + bump) * tf, (rx * k + bump) * tf))
    return tube('leg' + s, pts, radii, seg=16, cap0=True, cap1=True, part='primary', rig='leg', up=(1, 0, 0))


LEG_BOTTOM = 0.2


def build_bottom():
    new_scene()
    objs = [my_pelvis(), puffy_leg('L'), puffy_leg('R'), tail()]
    objs += tail_plates()
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}',
                    palette={'primary': GREEN, 'tertiary': ORANGE})


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
F_W, F_L, F_CZ, F_SOLE, F_TOP = 0.33, 0.45, -0.045, 0.05, 0.255
F_DX = 0.022  # boots sit a little wider than the ankles (the sheet shows a gap between them)

# (height, scale of the footprint ellipse, shift toward the heel): one smooth surface from the sole up
# over a low wide dome (widest ~30% up the upper) to a soft rolled rim and the dark opening.
F_PROF = [
    (0.0, 0.96, 0.0), (0.009, 1.03, 0.0), (F_SOLE - 0.01, 1.05, 0.0), (F_SOLE, 1.035, 0.0),
    (F_SOLE + 0.05, 1.055, 0.006), (F_SOLE + 0.1, 1.02, 0.012), (F_SOLE + 0.13, 0.95, 0.018),
    (F_SOLE + 0.155, 0.84, 0.026), (F_SOLE + 0.172, 0.72, 0.032), (F_TOP - 0.02, 0.625, 0.036),
    (F_TOP - 0.004, 0.605, 0.037), (F_TOP + 0.007, 0.585, 0.037), (F_TOP + 0.01, 0.55, 0.037),
    (F_TOP + 0.002, 0.52, 0.037), (F_TOP - 0.04, 0.51, 0.037),
]


def dino_foot(s):
    """Low, wide, round dino slipper: one smooth dome from the dark-green sole up to a soft rolled rim
    around a dark opening, three big bright yellow toe bulbs bulging out of the front (the middle one
    bigger). Everything is weighted to this side's knee bone only (the boot is wider than the ankle
    offset, so the default side-by-x weighting would tear the inner half to the other leg)."""
    x = boot_x(s) + (F_DX if s == 'R' else -F_DX)
    rig = 'knee' + s
    cz = F_CZ
    w2, l2 = F_W / 2, F_L / 2
    objs = []
    rim_k = F_PROF[-3][1]

    def paint(c, n):
        if c.y < F_SOLE - 0.002:
            return ('sole', 0)
        q = ((c.x - x) / (w2 * (rim_k - 0.02))) ** 2 + ((c.z - cz - 0.038) / (l2 * (rim_k - 0.02))) ** 2
        if q < 1 and c.y < F_TOP + 0.009 and c.y > F_TOP - 0.06:
            return ('primary', -2)
        return None
    objs.append(loft('slipper' + s, [{'c': (x, y, cz + dz), 'rx': w2 * k, 'rz': l2 * k, 'n': 2.0} for y, k, dz in F_PROF],
                     seg=24, cap0=True, cap1=True, part='primary', rig=rig, paint=paint))
    kw = 1.05
    for i, (deg, R) in enumerate(((-38, (0.06, 0.064, 0.056)), (0, (0.069, 0.073, 0.064)), (38, (0.06, 0.064, 0.056)))):
        a = math.radians(deg)
        px = x + math.sin(a) * w2 * kw
        pz = cz - math.cos(a) * l2 * kw
        dirv = Vector((math.sin(a) * l2, 0, -math.cos(a) * w2)).normalized()   # outward normal of the footprint
        c = Vector((px, F_SOLE + R[1] * 0.8, pz)) - dirv * (R[2] * 0.2)
        tilt = Vector((0, 0.95, 0)) + dirv * 0.25
        n, t, b = frame_from(dirv, tilt)
        objs.append(oriented_ellipsoid(f'toe{s}{i}', c, (R[2], R[1], R[0]), n, t, b, seg=16, rings=7, part='secondary', rig=rig))
    return objs


def build_feet():
    new_scene()
    objs = dino_foot('L') + dino_foot('R')
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}',
                    palette={'primary': GREEN, 'secondary': TOE, 'sole': SOLE})


if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
