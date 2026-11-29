"""Pirate captain toy rider: helmet, top, bottom, boots from the pirate_captain_*.png concept sheets.

Helmet: leather-brown shell and ear cups, a wide black bicorne/tricorn hat (hero shape, much wider
than the helmet) with a thick gold rim along its turned-up walls, a white skull-and-crossbones on the
front wall, a chunky green parrot with red wings perched on the rider's left corner, a black eye patch
with straps over the rider's right half of the visor, one gold pill eye left visible.
Top: long leather-brown frock coat to mid-thigh (open at the front, A-line flare), rolled collar and
lapels, big folded-back mustard cuffs, a row of gold buttons each side, red/cream wide-striped shirt,
wide black belt with a square gold buckle, chunky brown gloves.
Bottom: baggy black pants, red sash knotted at the rider's right hip with two hanging ends.
Boots: tall chunky black boots, big folded-down brown cuffs, square gold buckle, thick dark sole.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/pirate_captain.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
from mathutils import Vector
from lib import B, G, superellipse

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'pirate_captain'

# colours sampled from the sheets
LEATHER = '#76462b'    # helmet shell / coat
LEATHER_D = '#643d27'  # ear cups
HAT = '#1d1d1f'
GOLD = '#e3a83c'
BONE = '#ece1c8'
GREEN = '#3f9a57'
RED = '#cf3f36'
BEAK = '#e8b23f'
PATCH = '#232325'
VISOR = '#07090d'
EYE = '#ff9800'
COAT = '#7e4a2b'
CUFF = '#e8ab3f'
SHIRT_R = '#c0332c'
SHIRT_C = '#efe0c7'
BELT = '#262523'
GLOVE = '#4d2e1c'
PANTS = '#1f1f21'
SASH = '#c0352a'
BOOT = '#232325'
BOOT_CUFF = '#7f4e2f'
SOLE = '#3c3b3c'

HC, HR = kit.HC, kit.HR


# ---------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------
def oriented_ellipsoid(name, c, r, ax, ay, az, seg=16, rings=10, **kw):
    o = ellipsoid(name, (0, 0, 0), r, seg=seg, rings=rings, **kw)
    c, ax, ay, az = Vector(c), Vector(ax), Vector(ay), Vector(az)
    deform(o, lambda p: c + ax * p.x + ay * p.y + az * p.z)
    fix_normals(o)
    return o


def ray_front(bvh, x, y, z0=-2.0, dirz=1.0):
    """Cast along +Z (dirz=1, from the front) or -Z (from the back); returns (point, outward normal)."""
    loc, nrm, _, _ = bvh.ray_cast(B((x, y, z0)), B((0, 0, dirz)) - B((0, 0, 0)))
    if loc is None:
        return None, None
    p, n = G(loc), G(nrm).normalized()
    if n.z * dirz > 0:
        n = -n
    return p, n


def project_front(obj, bvh, x0, y0, dirz=1.0, z0=-2.0):
    """Objects modelled flat at local (u, v, -w) (w = distance off the surface toward the viewer)
    are wrapped onto the surface seen from the front at (x0 + u, y0 + v)."""
    def fn(p):
        q, n = ray_front(bvh, x0 + p.x, y0 + p.y, z0=z0, dirz=dirz)
        if q is None:
            return Vector((x0 + p.x, y0 + p.y, -0.3 * dirz))
        return q + n * (-p.z * dirz)
    deform(obj, fn)
    fix_normals(obj)
    return obj


def arc_loft(name, sections, gap_x, seg=40, **kw):
    """Loft of superellipse rings left open at the front: each ring runs from the rider's right front
    edge (x = +gap) around the back to the left front edge (x = -gap). gap_x(y) gives the half gap."""
    verts, faces = [], []
    for s in sections:
        c, rx, rz, n = s['c'], s['rx'], s['rz'], s.get('n', 2.0)
        g = min(0.98, gap_x(c[1]) / rx)
        d = math.asin(max(0.0, min(1.0, g ** (n / 2))))
        a0, a1 = math.pi / 2 + d, math.pi / 2 + 2 * math.pi - d
        for i in range(seg + 1):
            a = a0 + (a1 - a0) * i / seg
            cc, ss = math.cos(a), math.sin(a)
            x = rx * math.copysign(abs(cc) ** (2 / n), cc)
            z = -rz * math.copysign(abs(ss) ** (2 / n), ss)
            back = max(0.0, z / rz)
            verts.append((c[0] + x, c[1], c[2] + z + s.get('dzb', 0.0) * back))
    W = seg + 1
    for r in range(len(sections) - 1):
        for i in range(seg):
            a, b = r * W + i, r * W + i + 1
            faces.append((a, b, b + W, a + W))
    return mesh_from(name, verts, faces, **kw)


def rrect_path(w, h, r, n=6, close=True):
    """Rounded-rectangle outline (u, v) centred at 0."""
    pts = []
    cs = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 1), (-w / 2 + r, -h / 2 + r, 2), (w / 2 - r, -h / 2 + r, 3)]
    for cx, cy, q in cs:
        for i in range(n + 1):
            a = q * math.pi / 2 + math.pi / 2 * i / n
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    if close:
        pts.append(pts[0])
    return pts


def buckle_frame(name, w, h, bar, depth, part='metal', rig='torso', corner=0.012):
    """Square buckle: a flat rounded-rectangle frame (outer w x h, frame bar width) in local (u, v, -w)."""
    outer = rrect_path(w, h, corner + bar * 0.5, close=False)
    inner = rrect_path(w - 2 * bar, h - 2 * bar, max(0.004, corner - bar * 0.3), close=False)
    N = len(outer)
    verts = []
    for z in (0.0, -depth):
        for (u, v) in outer:
            verts.append((u, v, z))
        for (u, v) in inner:
            verts.append((u, v, z))
    faces = []
    # front face (z=-depth): ring between outer and inner
    F = 2 * N
    for i in range(N):
        j = (i + 1) % N
        faces.append((F + i, F + j, F + N + j, F + N + i))          # front
        faces.append((i, N + i, N + j, j))                          # back
        faces.append((i, j, F + j, F + i))                          # outer wall
        faces.append((N + i, F + N + i, F + N + j, N + j))          # inner wall
    o = mesh_from(name, verts, faces, part=part, rig=rig)
    fix_normals(o)
    b = o.modifiers.new('bevel', 'BEVEL'); b.width = min(0.006, depth * 0.4); b.segments = 2; b.limit_method = 'ANGLE'
    o['_smooth_after'] = 1
    return o


def tri_report(objs):
    """debug: evaluated triangle count per object (PIRATE_TRIS=1)."""
    if not os.environ.get('PIRATE_TRIS'):
        return
    dg = bpy.context.evaluated_depsgraph_get()
    tot = 0
    for o in objs:
        me = o.evaluated_get(dg).to_mesh()
        n = sum(len(p.vertices) - 2 for p in me.polygons)
        tot += n
        print(f'  {o.name:14s} {n}')
    print('  TOTAL', tot)


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
HAT_BASE_Y = 1.752
HAT_DZ = -0.025     # whole hat sits a touch forward
CORNER = 2.0       # corners sit a little behind the sides (tricorn): angle from the front


def _psi(th):
    th = (th + math.pi) % (2 * math.pi) - math.pi
    a = abs(th)
    if a <= CORNER:
        p = a * (math.pi / 2) / CORNER
    else:
        p = math.pi / 2 + (a - CORNER) * (math.pi / 2) / (math.pi - CORNER)
    return math.copysign(p, th)


def brim_point(th, t):
    """Turned-up hat wall: th around the head (0 = front, + = rider's right), t 0 (on the head) .. 1 (rim)."""
    s, c = math.sin(th), math.cos(th)
    ps = _psi(th)
    sp, cp = math.sin(ps), math.cos(ps)
    # base ring hugging the crown base (lower over the ears)
    pb = Vector((0.318 * s, HAT_BASE_Y - 0.035 * s * s, -0.305 * c + HAT_DZ))
    # rim: corners (wide, low), tall arched walls front and back
    rt = (0.312 if cp > 0 else 0.33) + 0.15 * abs(sp) ** 6
    if cp > 0:
        # front wall: broad flat-topped dome (tricorn front), dropping faster on the parrot side
        g = (1 - abs(sp) ** 3.0) ** 0.75 if sp > 0 else (1 - abs(sp) ** 2.2) ** 0.85
        ht = 1.825 + 0.245 * g
    else:
        g = (1 - abs(sp) ** 3.0) ** 0.7
        ht = 1.825 + 0.1 * g
    pt = Vector((rt * s, ht, -rt * c + HAT_DZ))
    p = pb.lerp(pt, t)
    # walls bow outward a little, corners curl up a touch at the tip
    bow = 0.02 * math.sin(math.pi * t) * abs(cp)
    p += Vector((s, 0, -c)) * bow
    p.y += 0.025 * (t ** 2) * abs(sp) ** 10
    return p


def build_hat():
    objs = []
    # crown: dome over the helmet top
    crown = loft('crown', [
        {'c': (0, HAT_BASE_Y - 0.03, HAT_DZ), 'rx': 0.305, 'rz': 0.298},
        {'c': (0, HAT_BASE_Y + 0.05, HAT_DZ), 'rx': 0.318, 'rz': 0.306},
        {'c': (0, 1.9, HAT_DZ + 0.005), 'rx': 0.3, 'rz': 0.29},
        {'c': (0, 1.995, HAT_DZ + 0.01), 'rx': 0.25, 'rz': 0.24},
        {'c': (0, 2.045, HAT_DZ + 0.01), 'rx': 0.16, 'rz': 0.15},
        {'c': (0, 2.062, HAT_DZ + 0.01), 'rx': 0.04, 'rz': 0.04},
    ], seg=24, part='secondary', rig='head')
    objs.append(crown)
    # turned-up wall all around
    NT, NV = 56, 3
    verts, faces = [], []
    for j in range(NV + 1):
        for i in range(NT):
            verts.append(tuple(brim_point(2 * math.pi * i / NT, j / NV)))
    for j in range(NV):
        for i in range(NT):
            a, b = j * NT + i, j * NT + (i + 1) % NT
            faces.append((a, b, b + NT, a + NT))
    wall = mesh_from('brim', verts, faces, part='secondary', rig='head')
    solidify(wall, -0.032)
    objs.append(wall)
    # thick gold rim along the top edge
    # (in 4 chunks under 300 tris each so the decimator leaves the round trim alone)
    N = 56
    for k in range(4):
        rim = [brim_point(2 * math.pi * (i + 0.5) / N, 1.0) for i in range(k * N // 4 - 1, (k + 1) * N // 4 + 1)]
        objs.append(tube(f'hatrim{k}', [tuple(p) for p in rim], [0.03] * len(rim), seg=6, cap0=False, cap1=False, part='trim', rig='head'))
    return objs, wall


def skull_and_bones(wall, x0=0.05, y0=1.9):
    bvh = kit._bvh_of(wall)
    objs = []
    # crossbones (behind the skull): two bones crossing below it
    for k, sgn in enumerate((1, -1)):
        a = (-0.105 * sgn, -0.115)
        b = (0.105 * sgn, -0.02)
        A, Bv = Vector((a[0], a[1], 0)), Vector((b[0], b[1], 0))
        d = (Bv - A).normalized()
        A2, B2 = A - d * 0.012, Bv + d * 0.012
        path = [A2, A.lerp(Bv, 0.06), A.lerp(Bv, 0.2), A.lerp(Bv, 0.5), A.lerp(Bv, 0.8), A.lerp(Bv, 0.94), B2]
        rad = [(0.012, 0.01), (0.026, 0.011), (0.013, 0.01), (0.012, 0.01), (0.013, 0.01), (0.026, 0.011), (0.012, 0.01)]
        bone = tube(f'bone{k}', [(p.x, p.y, -0.013) for p in path], rad, seg=8, part='white', rig='head', up=(0, 0, 1))
        objs.append(bone)
    # skull: cranium + jaw, dark eye sockets and nose
    objs.append(ellipsoid('cranium', (0, 0.0, -0.022), (0.06, 0.053, 0.022), seg=12, rings=8, part='white', rig='head'))
    objs.append(ellipsoid('jaw', (0, -0.045, -0.02), (0.038, 0.026, 0.018), seg=10, rings=6, part='white', rig='head'))
    for q in (-1, 1):
        objs.append(ellipsoid(f'socket{q}', (q * 0.023, -0.002, -0.04), (0.016, 0.018, 0.007), seg=8, rings=4, part='secondary', rig='head'))
    objs.append(ellipsoid('nose', (0, -0.028, -0.036), (0.008, 0.009, 0.005), seg=6, rings=4, part='secondary', rig='head'))
    for q in ():
        objs.append(rbox(f'tooth{q}', (q * 0.012, -0.056, -0.037), (0.004, 0.018, 0.004), bevel=0.0, part='secondary', rig='head'))
    for o in objs:
        project_front(o, bvh, x0, y0)
    return objs


def parrot(p, yaw=0.9, scale=1.0):
    """Chunky parrot perched with its feet at p, facing -Z turned by yaw toward +X."""
    p = Vector(p)
    fwd = Vector((math.sin(yaw), 0, -math.cos(yaw)))
    right = Vector((math.cos(yaw), 0, math.sin(yaw)))
    up = Vector((0, 1, 0))

    def W(x, y, z):  # local: x right, y up, z forward
        return p + right * x + up * y + fwd * z

    objs = []
    tilt = 0.25
    bu = (up * math.cos(tilt) + fwd * math.sin(tilt)).normalized()
    bf = fwd.cross(right) if False else (fwd * math.cos(tilt) - up * math.sin(tilt)).normalized()
    objs.append(oriented_ellipsoid('pbody', W(0, 0.075, -0.005), (0.05, 0.072, 0.052), right, bu, -bf, seg=10, rings=7, part='tertiary', rig='head'))
    objs.append(ellipsoid('phead', tuple(W(0, 0.158, 0.012)), (0.044, 0.044, 0.046), seg=10, rings=7, part='tertiary', rig='head'))
    # beak: chunky hooked cone
    beak = tube('pbeak', [tuple(W(0, 0.162, 0.042)), tuple(W(0, 0.158, 0.068)), tuple(W(0, 0.138, 0.082))],
                [0.024, 0.017, 0.006], seg=10, part='detail2', rig='head')
    objs.append(beak)
    # eyes: white ring + black pupil on each side
    for q in (-1, 1):
        e = W(q * 0.036, 0.168, 0.024)
        objs.append(oriented_ellipsoid(f'peye{q}', e, (0.016, 0.016, 0.008), fwd, up, right * q, seg=8, rings=5, part='white', rig='head'))
        objs.append(oriented_ellipsoid(f'ppup{q}', e + right * q * 0.007, (0.008, 0.009, 0.004), fwd, up, right * q, seg=6, rings=4, part='secondary', rig='head'))
        # red wings on both sides
        objs.append(oriented_ellipsoid(f'pwing{q}', W(q * 0.045, 0.07, -0.015), (0.022, 0.058, 0.042), right, bu, -bf, seg=8, rings=6, part='detail1', rig='head'))
        # feet
        objs.append(ellipsoid(f'pfoot{q}', tuple(W(q * 0.02, 0.004, 0.012)), (0.014, 0.01, 0.022), seg=6, rings=4, part='detail2', shade=-1, rig='head'))
    # tail down the back
    objs.append(tube('ptail', [tuple(W(0, 0.03, -0.04)), tuple(W(0, -0.02, -0.07)), tuple(W(0, -0.07, -0.085))],
                     [0.03, 0.022, 0.012], seg=10, part='tertiary', shade=-1, rig='head'))
    for o in objs:
        deform(o, lambda q: p + (q - p) * scale)
    return objs


def pcups(r=0.118, depth=0.08, cap_r=0.085):
    """kit.ear_cups (no headband: the hat sits there) at 16 segments."""
    objs = []
    y, z = HC.y - 0.06, HC.z + 0.03
    for s in (-1, 1):
        x = s * (HR[0] - 0.01 + depth / 2)
        cup = cylinder(f'cup{s}', (x, y, z), r, depth, seg=16, axis='x', part='robot', rig='head')
        b = cup.modifiers.new('bevel', 'BEVEL'); b.width = 0.024; b.segments = 1; b.limit_method = 'ANGLE'
        cup['_smooth_after'] = 1
        objs.append(cup)
        cap = cylinder(f'cupcap{s}', (x + s * (depth / 2 + 0.006), y, z), cap_r, 0.018, seg=16, axis='x', part='robot', shade=-1, rig='head')
        b = cap.modifiers.new('bevel', 'BEVEL'); b.width = 0.008; b.segments = 1; b.limit_method = 'ANGLE'
        cap['_smooth_after'] = 1
        objs.append(cap)
    return objs


def pvisor(bulge=0.016, thick=0.014):
    """kit.visor at a lower resolution (head budget)."""
    vis = visor_patch('visor', bulge, part='visor', rig='head', nu=14, nv=9)
    solidify(vis, thick)
    return vis


PATCH_C = dict(az=0.43, el=-0.04, haz=0.39, hel=0.37)


def eye_patch():
    objs = []
    pc = PATCH_C

    def fn(uu, vv):
        # slight tilt: the patch leans with its outer side lower
        az = pc['az'] + uu * pc['haz']
        el = pc['el'] + vv * pc['hel'] - 0.06 * uu
        bulge = 0.012 * (1 - min(1.0, uu * uu + vv * vv))
        return helmet_point(az, el, 0.05 + bulge)
    patch = superellipse_patch('patch', fn, nu=10, nv=8, sq=2.3, part='detail3', rig='head')
    me = patch.data
    c = G(me.polygons[len(me.polygons) // 2].center)
    n = G(me.polygons[len(me.polygons) // 2].normal)
    if n.dot(c - HC) < 0:
        me.flip_normals()
    solidify(patch, 0.022)
    objs.append(patch)
    # strap: from the patch's inner top corner up across the visor to the rider's left under the hat
    pts = []
    for i in range(7):
        t = i / 6
        az = 0.2 - t * 0.95
        el = 0.2 + t * 0.24
        pts.append(helmet_point(az, el, 0.048))
    objs.append(tube('strap1', [tuple(p) for p in pts], [(0.022, 0.009)] * len(pts), seg=6, part='detail3', rig='head', up=(0, 0, -1)))
    # strap round the rider's right side, past the ear cup
    pts = []
    for i in range(8):
        t = i / 7
        az = 0.78 + t * 1.5
        el = -0.02 + 0.03 * t
        pts.append(helmet_point(az, el, 0.022 if az < 1.2 else 0.016))
    objs.append(tube('strap2', [tuple(p) for p in pts], [(0.024, 0.01)] * len(pts), seg=6, part='detail3', rig='head', up=(0, 1, 0)))
    return objs


def build_head():
    new_scene()
    shell = ellipsoid('shell', HC, HR, seg=20, rings=11, part='primary', rig='head')
    objs = [shell, pvisor()]
    objs += pcups()
    objs.append(neck('dark'))
    hat, wall = build_hat()
    objs += hat
    objs += skull_and_bones(wall, 0.05, 1.985)
    # parrot on the rider's left corner of the brim (sheet: viewer's right in the front view)
    perch = brim_point(-0.95, 1.0) + Vector((0, -0.012, 0.02))
    objs += parrot(perch, yaw=1.0, scale=0.95)
    objs += eye_patch()
    tri_report(objs)
    return finish_head(objs, f'toy_head_{NAME}', eyes='pill', eye_colour=EYE,
                       palette={'primary': LEATHER, 'robot': LEATHER_D, 'visor': VISOR, 'dark': '#2a2c31', 'secondary': HAT,
                                'trim': GOLD, 'white': BONE, 'tertiary': GREEN, 'detail1': RED, 'detail2': BEAK,
                                'detail3': PATCH, 'glow': EYE})


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
COAT_HEM = 0.54


def coat_gap(y):
    # half-width of the front opening: narrow at the chest, widening below the belt
    if y > 1.12:
        return 0.095 + (y - 1.12) * 0.25
    if y > 0.86:
        return 0.095
    return 0.095 + (0.86 - y) * 0.42


def shirt_paint(c, n):
    k = int(math.floor((c.y - 0.885) / 0.062))
    return ('secondary', 0) if k % 2 == 0 else ('white', 0)


def build_top():
    new_scene()
    objs = []
    # striped shirt underneath (only the front opening shows)
    shirt = torso_body('shirt', part='white', hem=0.8)
    objs.append(shirt)
    # wide red stripes as thin raised bands over the front (the coat hides the back)
    for k, y0 in enumerate((0.935, 1.065, 1.195, 1.325)):
        objs.append(conform_band(f'stripe{k}', shirt, (0, 0.9, 0), (0, 1.45, 0), lambda th, y0=y0: y0 - 0.9,
                                 lambda th, y0=y0: min(y0 + 0.066, 1.36) - 0.9, th0=-1.5, th1=1.5, nu=20, nv=1,
                                 offset=0.004, thick=0.004, part='secondary', rig='torso'))
    # wide black belt with a square gold buckle
    belt = loft('belt', [
        {'c': (0, 0.795, 0.0), 'rx': 0.236, 'rz': 0.172, 'n': 2.6},
        {'c': (0, 0.803, 0.0), 'rx': 0.248, 'rz': 0.184, 'n': 2.6},
        {'c': (0, 0.92, 0.0), 'rx': 0.248, 'rz': 0.184, 'n': 2.6},
        {'c': (0, 0.928, 0.0), 'rx': 0.236, 'rz': 0.172, 'n': 2.6},
    ], seg=28, cap0=False, cap1=False, part='dark', rig='torso')
    objs.append(belt)
    # coat body: open front, A-line flare to mid-thigh
    secs = [
        {'c': (0, COAT_HEM, -0.04), 'rx': 0.345, 'rz': 0.27, 'n': 2.2},
        {'c': (0, 0.66, -0.03), 'rx': 0.315, 'rz': 0.242, 'n': 2.2},
        {'c': (0, 0.78, -0.015), 'rx': 0.283, 'rz': 0.215, 'n': 2.3},
        {'c': (0, 0.9, 0.0), 'rx': 0.262, 'rz': 0.198, 'n': 2.4},
        {'c': (0, 1.02, -0.005), 'rx': 0.255, 'rz': 0.19, 'n': 2.5},
        {'c': (0, 1.13, -0.01), 'rx': 0.262, 'rz': 0.195, 'n': 2.5},
        {'c': (0, 1.21, -0.005), 'rx': 0.245, 'rz': 0.185, 'n': 2.4},
        {'c': (0, 1.28, 0.005), 'rx': 0.195, 'rz': 0.16, 'n': 2.2},
        {'c': (0, 1.34, 0.015), 'rx': 0.135, 'rz': 0.12, 'n': 2.0},
    ]
    coat = arc_loft('coat', secs, coat_gap, seg=40, part='primary', rig='torso')
    solidify(coat, 0.028)
    subsurf(coat, 1)
    objs.append(coat)
    # rolled collar around the back of the neck, ending at the lapels
    pts = []
    for i in range(23):
        a = math.radians(-60 + 300 * i / 22)  # 0 = +X, 90 = back (+Z)
        a0 = math.radians(-60)
        x, z = 0.17 * math.cos(a), 0.14 * math.sin(a) + 0.005
        y = 1.32 + 0.02 * max(0.0, math.sin(a))
        pts.append((x, y, z))
    # route: right front -> back -> left front (angles -60..240)
    objs.append(tube('collar', pts, [(0.055, 0.04)] * len(pts), seg=10, cap0=True, cap1=True, part='primary', shade=-1, rig='torso', up=(0, 1, 0)))
    # lapels: big triangles folded back on the chest, following the opening edge
    bvh = kit._bvh_of(coat)
    for q in (-1, 1):
        outer = [(0.175, 1.3), (0.232, 1.215), (0.11, 1.075)]
        NU, NVv = 8, 3
        verts, faces = [], []
        for i in range(NU + 1):
            u = i / NU
            y = 1.3 + (1.075 - 1.3) * u
            xi = coat_gap(y) + 0.004
            # outer edge: two straight segments through the lapel point
            if u < 0.4:
                t = u / 0.4
                xo, yo = outer[0][0] + (outer[1][0] - outer[0][0]) * t, outer[0][1] + (outer[1][1] - outer[0][1]) * t
            else:
                t = (u - 0.4) / 0.6
                xo, yo = outer[1][0] + (outer[2][0] - outer[1][0]) * t, outer[1][1] + (outer[2][1] - outer[1][1]) * t
            xo = max(xo, xi + 0.004)
            for j in range(NVv + 1):
                v = j / NVv
                verts.append((q * (xi + (xo - xi) * v), y + (yo - y) * v, -0.012))
        W = NVv + 1
        for i in range(NU):
            for j in range(NVv):
                a = i * W + j
                faces.append((a, a + 1, a + W + 1, a + W) if q > 0 else (a, a + W, a + W + 1, a + 1))
        lap = mesh_from(f'lapel{q}', verts, faces, part='primary', shade=0, rig='torso')
        project_front(lap, bvh, 0.0, 0.0)
        solidify(lap, 0.02)
        objs.append(lap)
    # gold buttons, three each side on the front panels
    for q in (-1, 1):
        for k, y in enumerate((1.06, 0.96, 0.8)):
            x = q * (coat_gap(y) + 0.055)
            b = cylinder(f'btn{q}{k}', (0, 0, -0.008), 0.026, 0.016, seg=14, axis='z', part='trim', rig='torso')
            bb = b.modifiers.new('bevel', 'BEVEL'); bb.width = 0.006; bb.segments = 2; bb.limit_method = 'ANGLE'
            b['_smooth_after'] = 1
            project_front(b, bvh, x, y)
            objs.append(b)
    # belt buckle
    bbvh = kit._bvh_of(belt)
    bk = buckle_frame('buckle', 0.11, 0.085, 0.022, 0.016, part='trim', rig='torso')
    project_front(bk, bbvh, 0.0, 0.862)
    objs.append(bk)
    # sleeves + big folded-back cuffs
    objs += sleeves('primary', radii=(0.102, 0.098, 0.096, 0.096, 0.097), cuff=False)
    for s in ('L', 'R'):
        wr, el = J['wrist' + s], J['elbow' + s]
        d = (wr - el).normalized()
        cpts = [wr - d * 0.13, wr - d * 0.125, wr - d * 0.06, wr + d * 0.005, wr + d * 0.012]
        cf = tube('gcuff' + s, [tuple(p) for p in cpts], [0.112, 0.128, 0.132, 0.13, 0.112], seg=18, cap0=True, cap1=True, part='tertiary', rig='arm')
        subsurf(cf, 1)
        objs.append(cf)
    objs += gloves(part='detail1')
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}',
                    palette={'primary': COAT, 'white': SHIRT_C, 'secondary': SHIRT_R, 'dark': BELT, 'trim': GOLD, 'tertiary': CUFF, 'detail1': GLOVE})


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
def pirate_leg(s, r_top=0.15, r_knee=0.155, r_shin=0.16, r_ank=0.128, bunch_amp=0.03, bottom=0.14):
    """kit.baggy_leg variant: baggy with bunching rolls over the shin, but tucked in narrow below
    y ~0.43 so tall boot cuffs stay clean (still covers the base boots' collar)."""
    path = leg_path(s, bottom)
    seglen = [(path[i + 1] - path[i]).length for i in range(len(path) - 1)]
    L = sum(seglen)
    pts, radii = [], []
    n = 24
    for i in range(n + 1):
        t = i / n * L
        j = 0
        while j < len(seglen) - 1 and t > seglen[j]:
            t -= seglen[j]
            j += 1
        p = path[j].lerp(path[j + 1], min(1.0, t / seglen[j]))
        f = i / n
        r = r_top + (r_knee - r_top) * smooth(0, 0.5, f) + (r_shin - r_knee) * smooth(0.5, 0.75, f)
        tuck = smooth(0.47, 0.41, p.y)          # 1 below the cuff top
        if f > 0.42:
            w = (f - 0.42) / 0.58
            r += bunch_amp * (0.5 + 0.5 * math.cos(w * 2.4 * 2 * math.pi)) * smooth(0.0, 0.2, w) * (1 - tuck)
        r = r * (1 - tuck) + r_ank * tuck
        pts.append(p)
        radii.append((r, r * 1.02))
    leg = tube('leg' + s, [tuple(p) for p in pts], radii, seg=18, cap0=True, cap1=True, part='primary', rig='leg', up=(1, 0, 0))
    subsurf(leg, 1)
    return leg


def build_bottom():
    new_scene()
    objs = [pelvis_body('primary')]
    objs += [pirate_leg('L'), pirate_leg('R')]
    # red sash round the waist
    sash = loft('sash', [
        {'c': (0, 0.655, 0.0), 'rx': 0.258, 'rz': 0.17, 'n': 2.3},
        {'c': (0, 0.667, 0.0), 'rx': 0.274, 'rz': 0.186, 'n': 2.3},
        {'c': (0, 0.775, 0.0), 'rx': 0.278, 'rz': 0.19, 'n': 2.3},
        {'c': (0, 0.787, 0.0), 'rx': 0.264, 'rz': 0.177, 'n': 2.3},
    ], seg=28, cap0=False, cap1=False, part='secondary', rig='pelvis')
    subsurf(sash, 1)
    objs.append(sash)
    # knot at the rider's right hip
    kc = Vector((0.165, 0.71, -0.175))
    objs.append(ellipsoid('knot', tuple(kc), (0.062, 0.055, 0.04), seg=12, rings=8, part='secondary', shade=-1, rig='pelvis'))
    # two hanging ends, flat ribbons widening to the bottom
    for k, (dx, ylo, dz) in enumerate(((-0.04, 0.37, 0.0), (0.045, 0.42, 0.015))):
        top = kc + Vector((dx * 0.3, -0.03, 0.012))
        pts = [top, top + Vector((dx * 0.5, -0.1, -0.01)), top + Vector((dx, -0.2, -0.012 + dz * 0.5)), Vector((kc.x + dx * 1.25, ylo, kc.z - 0.006 + dz))]
        rib = tube(f'sashend{k}', [tuple(p) for p in pts], [(0.034, 0.013), (0.04, 0.013), (0.048, 0.013), (0.054, 0.013)],
                   seg=10, part='secondary', rig='hipR', up=(0, 0, -1))
        subsurf(rib, 1)
        objs.append(rib)
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}',
                    palette={'primary': PANTS, 'secondary': SASH})


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
def pirate_boot(s):
    x = boot_x(s)
    objs = []
    sole_h, length, width, cz = 0.072, 0.47, 0.305, -0.08
    sole = rbox('sole' + s, (x, sole_h / 2, cz), (width, sole_h, length), bevel=0.03, segs=3, part='sole', rig='knee' + s)
    objs.append(sole)
    w2, l2 = width / 2, length / 2
    upper = loft('upper' + s, [
        {'c': (x, sole_h - 0.01, cz), 'rx': w2 - 0.01, 'rz': l2 - 0.012, 'n': 2.5},
        {'c': (x, sole_h + 0.05, cz), 'rx': w2 - 0.012, 'rz': l2 - 0.018, 'n': 2.4},
        {'c': (x, sole_h + 0.1, cz + 0.03), 'rx': w2 - 0.014, 'rz': l2 - 0.06, 'n': 2.3},
        {'c': (x, 0.24, 0.0), 'rx': 0.142, 'rz': 0.15, 'n': 2.3},
        {'c': (x, 0.33, -0.005), 'rx': 0.14, 'rz': 0.145, 'n': 2.3},
    ], seg=20, cap0=False, cap1=True, part='primary', rig='knee' + s)
    deform(upper, lambda p: Vector((p.x, p.y - max(0.0, -(p.z - cz + 0.05)) * 0.5 * max(0.0, p.y - sole_h), p.z)))
    subsurf(upper, 2)
    objs.append(upper)
    # big folded-down cuff: thick rolled band, open top with a dark inside
    def cuff_paint(c, n):
        r = math.hypot((c.x - x) / 0.17, (c.z + 0.005) / 0.175)
        return ('dark', 0) if (r < 0.8 and c.y < 0.43) else None
    cuff = loft('bcuff' + s, [
        {'c': (x, 0.29, -0.005), 'rx': 0.155, 'rz': 0.158, 'n': 2.4},
        {'c': (x, 0.304, -0.005), 'rx': 0.183, 'rz': 0.185, 'n': 2.4},
        {'c': (x, 0.418, -0.005), 'rx': 0.187, 'rz': 0.19, 'n': 2.4},
        {'c': (x, 0.442, -0.005), 'rx': 0.172, 'rz': 0.176, 'n': 2.4},
        {'c': (x, 0.436, -0.005), 'rx': 0.138, 'rz': 0.14, 'n': 2.4},
        {'c': (x, 0.39, -0.005), 'rx': 0.13, 'rz': 0.132, 'n': 2.4},
    ], seg=22, cap0=False, cap1=True, part='secondary', rig='knee' + s, paint=cuff_paint)
    subsurf(cuff, 1)
    objs.append(cuff)
    # square gold buckle on the front of the instep
    bvh = kit._bvh_of(upper)
    bk = buckle_frame('bbuckle' + s, 0.15, 0.1, 0.026, 0.018, part='trim', rig='knee' + s)
    project_front(bk, bvh, x, 0.19)
    objs.append(bk)
    return objs


def build_feet():
    new_scene()
    objs = pirate_boot('L') + pirate_boot('R')
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}',
                    palette={'primary': BOOT, 'secondary': BOOT_CUFF, 'dark': '#2a1a10', 'sole': SOLE, 'trim': GOLD})


if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
