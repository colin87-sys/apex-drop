"""Retro TV toy rider: helmet, top, bottom, boots from the retro_tv_*.png concept sheets.

Helmet: the egg shell is replaced by a chunky rounded cream TV box (wider than tall, deep) whose front is
a bulging dark CRT screen (pixel-plus eyes), two purple dial knobs right of the screen, purple ring ear
cups with cream centres, a purple dome on top with two cream antennae in a V ending in balls (hero
shape), purple neck.
Top: purple varsity jacket worn open over a white tee, cream sleeves, white ribbed collar / cuffs / hem
with purple stripes, green lightning-bolt patch on the chest, chunky white gloves.
Bottom: wide straight navy denim, big rolled cream cuffs, belt loops, back pocket, chunky silver wallet
chain looping from a front belt loop round the hip to the back pocket.
Boots: chunky retro high-tops: cream upper, purple toe cap, heel cap, side stripe and padded collar,
cream tongue, thick cream sole.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/retro_tv.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
import bpy, bmesh
from mathutils import Vector
from lib import B, G, superellipse, mesh_from, smooth

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'retro_tv'

CREAM = '#fde0c0'
BOX = '#ffdab4'
ANT = '#ffe6c8'
PURPLE = '#87539a'
PURPLE_LT = '#6f3f80'
WHITE = '#f7f7f7'
GLOVE = '#ffffff'
SLEEVE = '#ffdc98'
JACKET = '#74488a'
STRIPE = '#5b2e86'
GREEN = '#5be33a'
EYE_GREEN = '#139a0c'   # the runtime screen multiplies by 2.2 (bloom): this lands on the sheet's saturated green
SCREEN = '#0b0f14'
DENIM = '#3c4f74'
CUFF = '#fff4e8'
CHAIN = '#eef0f4'
BOOT_W = '#fff6ea'
BOOT_P = '#7a478c'
SOLE = '#ffe6c2'


def dbg_tris(objs):
    from lib import _apply_all, _tris
    tot = 0
    for o in objs:
        _apply_all(o)
        tot += _tris(o)
        print('  TRIS', o.name, _tris(o))
    print('  TRIS total', tot)


def sgnpow(w, e):
    return math.copysign(abs(w) ** e, w)


# ---------------------------------------------------------------------------------------------
# HEAD: the TV box
# ---------------------------------------------------------------------------------------------
TC = Vector((0.0, 1.61, 0.045))    # TV box centre
TR = (0.378, 0.262, 0.338)        # half sizes x, y, z (front face; the back tapers like a CRT set)
E1, E2 = 0.64, 0.5                # superquadric exponents: E1 rounds the front / side outline (y vs xz),
TE = E2                           # E2 the top view (x vs z); small = boxier
TP = 2.0 / TE
TAPER = (0.96, 1.0)                # back face scale in x, y


def _taper_k(z):
    t = smooth(TC.z - 0.12, TC.z + TR[2], z)
    return 1 - (1 - TAPER[0]) * t, 1 - (1 - TAPER[1]) * t


def superellipsoid(name, c, r, e1=E1, e2=E2, seg=48, rings=30, taper=True, **kw):
    """Rounded box (superquadric): (|x/rx|^(2/e2) + |z/rz|^(2/e2))^(e2/e1) + |y/ry|^(2/e1) = 1, tapered
    toward the back."""
    verts, faces = [], []

    def put(x, y, z):
        kx, ky = _taper_k(z) if taper else (1.0, 1.0)
        verts.append((c[0] + (x - c[0]) * kx, c[1] + (y - c[1]) * ky, z))
    put(c[0], c[1] - r[1], c[2])
    for j in range(1, rings):
        ph = -math.pi / 2 + math.pi * j / rings
        cp, sp = sgnpow(math.cos(ph), e1), sgnpow(math.sin(ph), e1)
        for i in range(seg):
            th = 2 * math.pi * i / seg
            put(c[0] + r[0] * cp * sgnpow(math.cos(th), e2), c[1] + r[1] * sp, c[2] + r[2] * cp * sgnpow(math.sin(th), e2))
    put(c[0], c[1] + r[1], c[2])
    top = len(verts) - 1
    for i in range(seg):
        faces.append((0, 1 + (i + 1) % seg, 1 + i))
    for j in range(rings - 2):
        for i in range(seg):
            a = 1 + j * seg + i
            b = 1 + j * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    base = 1 + (rings - 2) * seg
    for i in range(seg):
        faces.append((base + i, base + (i + 1) % seg, top))
    obj = mesh_from(name, verts, faces, **kw)
    fix_normals(obj)
    return obj


def box_front_z(x, y):
    """z of the TV box front surface (game, front = -Z) at (x, y)."""
    A = 1 - abs((y - TC.y) / TR[1]) ** (2 / E1)
    if A <= 0:
        return TC.z
    R = A ** (E1 / E2) - abs((x - TC.x) / TR[0]) ** (2 / E2)
    return TC.z - TR[2] * max(0.0, R) ** (E2 / 2)


# screen window on the front (sheet: offset to the rider's right, knobs on the rider's left)
SCX, SCY, SHW, SHH, SSQ = 0.07, 1.604, 0.236, 0.19, 4.0
BULGE = 0.032


def screen_point(uu, vv, grow=0.0, bulge=BULGE):
    x = SCX + uu * SHW
    y = SCY + vv * SHH
    k = max(0.0, 1 - (abs(uu) ** SSQ + abs(vv) ** SSQ))
    z = box_front_z(x, y) - 0.004 - bulge * k ** 0.5 - grow
    return Vector((x, y, z))


def _outward(obj, d=Vector((0, 0, -1))):
    me = obj.data
    p = me.polygons[len(me.polygons) // 2]
    if G(p.normal).dot(d) < 0:
        me.flip_normals()
    return obj


def tv_glass():
    g = superellipse_patch('glass', lambda u, v: screen_point(u, v), nu=14, nv=10, sq=SSQ, part='visor', rig='head')
    _outward(g)
    solidify(g, 0.012)
    return g


def bezel_lip():
    """Cream lip round the screen, so the glass reads as set into the box."""
    pts = []
    n = 48
    for i in range(n):
        a = 2 * math.pi * i / n
        u, w = math.cos(a), math.sin(a)
        k = (abs(u) ** SSQ + abs(w) ** SSQ) ** (1 / SSQ)
        u, w = u / k * 1.04, w / k * 1.05
        x, y = SCX + u * SHW, SCY + w * SHH
        pts.append((x, y, box_front_z(x, y) - 0.002))
    pts.append(pts[0])
    return tube('bezel', pts, [0.021] * len(pts), seg=6, cap0=False, cap1=False, part='primary', rig='head')


# eye UV warp (texture: pixel plus centred at u 0.3 / 0.7, v 0.5, half size 0.063, arm half 0.021)
EYE_PC = (0.275, 0.725)     # eye centres across the screen (sheet)
EYE_HW, EYE_AW = 0.122, 0.043  # eye half width / vertical-arm half width (screen u)
EYE_HH, EYE_AH = 0.225, 0.122    # eye half height / horizontal-arm half height (screen v)
TQ, TA = 0.063, 0.021


def _pw(x, knots):
    for (p0, t0), (p1, t1) in zip(knots, knots[1:]):
        if x <= p1 + 1e-9:
            return t0 + (t1 - t0) * (x - p0) / max(1e-9, p1 - p0)
    return knots[-1][1]


def _u_knots():
    k = [(0.0, 0.0)]
    for pc, tc in zip(EYE_PC, (0.3, 0.7)):
        k += [(pc - EYE_HW, tc - TQ), (pc - EYE_AW, tc - TA), (pc + EYE_AW, tc + TA), (pc + EYE_HW, tc + TQ)]
    k.append((1.0, 1.0))
    return k


def _v_knots():
    return [(0.0, 0.0), (0.5 - EYE_HH, 0.5 - TQ), (0.5 - EYE_AH, 0.5 - TA), (0.5 + EYE_AH, 0.5 + TA), (0.5 + EYE_HH, 0.5 + TQ), (1.0, 1.0)]


def _grid_params(knots, extra):
    xs = sorted({round(p, 5) for p, _ in knots} | {round(e, 5) for e in extra})
    return xs


def tv_screen(shrink=0.93):
    """Eye screen: a grid whose lines sit exactly on the eye-warp knots (uv is piecewise linear), rounded
    at the rim only."""
    uk, vk = _u_knots(), _v_knots()
    us = _grid_params(uk, [i / 16 for i in range(17)])
    vs = _grid_params(vk, [i / 10 for i in range(11)])
    verts, uvs, faces = [], [], []
    for v in vs:
        for u in us:
            a, b = u * 2 - 1, v * 2 - 1
            r = max(abs(a), abs(b))
            if r > 0:
                k = (abs(a) ** SSQ + abs(b) ** SSQ) ** (1 / SSQ)
                s = (r / k) ** smooth(0.55, 1.0, r)
                a, b = a * s, b * s
            verts.append(tuple(screen_point(a * shrink, b * shrink, grow=0.0145)))
            uvs.append((_pw(u, uk), _pw(v, vk)))
    W = len(us)
    for j in range(len(vs) - 1):
        for i in range(W - 1):
            q = j * W + i
            faces.append((q, q + W, q + W + 1, q + 1))
    s = mesh_from('screen_src', verts, faces, part='visor', rig='head')
    me = s.data
    lay = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li in poly.loop_indices:
            lay.data[li].uv = uvs[me.loops[li].vertex_index]
    return _outward(s)


def knob(i, x, y, r=0.07):
    z = box_front_z(x, y)
    k = cylinder(f'knob{i}', (x, y, z - 0.016), r, 0.056, seg=28, axis='z', part='secondary', rig='head')
    b = k.modifiers.new('bevel', 'BEVEL'); b.width = 0.022; b.segments = 3; b.limit_method = 'ANGLE'
    k['_smooth_after'] = 1
    objs = [k]
    # one bold raised 45-degree grip bar (front view: top-left to bottom-right), like the sheet
    d = Vector((math.cos(math.radians(45)), math.sin(math.radians(45)), 0))
    c = Vector((x, y, z - 0.044))
    pts = [c - d * r * 0.74, c - d * r * 0.55, c, c + d * r * 0.55, c + d * r * 0.74]
    objs.append(tube(f'grip{i}', [tuple(p) for p in pts], [0.006, 0.0125, 0.0135, 0.0125, 0.006], seg=10, part='secondary', shade=-1, rig='head'))
    return objs


def tv_cups(r=0.142, depth=0.085):
    """Purple speaker cups (well rounded) with a domed cream centre cap on the outer face."""
    objs = []
    y, z = TC.y - 0.03, 0.07
    for s in (-1, 1):
        x = s * (TR[0] * _taper_k(z)[0] - 0.004 + depth / 2)
        cup = cylinder(f'cup{s}', (x, y, z), r, depth, seg=36, axis='x', part='secondary', rig='head')
        b = cup.modifiers.new('bevel', 'BEVEL'); b.width = 0.032; b.segments = 4; b.limit_method = 'ANGLE'
        cup['_smooth_after'] = 1
        objs.append(cup)
        objs.append(ellipsoid(f'cupcap{s}', (x + s * (depth / 2 - 0.004), y, z), (0.042, 0.082, 0.082), seg=24, rings=12, part='primary', rig='head'))
    return objs


def antennae():
    objs = []
    top = TC.y + TR[1] * _taper_k(TC.z)[1]
    dome = ellipsoid('dome', (0, top - 0.018, TC.z), (0.108, 0.092, 0.102), seg=24, rings=12, part='secondary', rig='head')
    objs.append(dome)
    base = Vector((0, top + 0.06, TC.z))
    for s in (-1, 1):
        tip = Vector((s * 0.128, top + 0.215, TC.z - s * 0.075))
        objs.append(tube(f'ant{s}', [tuple(base), tuple(base.lerp(tip, 0.5)), tuple(tip)], [0.015, 0.0135, 0.0125], seg=8, part='white', rig='head'))
        objs.append(ellipsoid(f'ball{s}', tuple(tip + (tip - base).normalized() * 0.012), 0.034, seg=14, rings=9, part='white', rig='head'))
    return objs


def tv_neck():
    n = loft('neck', [
        {'c': (0, 1.27, 0.01), 'rx': 0.1, 'rz': 0.09},
        {'c': (0, 1.305, 0.01), 'rx': 0.165, 'rz': 0.15},
        {'c': (0, 1.33, 0.01), 'rx': 0.18, 'rz': 0.165},
        {'c': (0, 1.365, 0.01), 'rx': 0.17, 'rz': 0.155},
        {'c': (0, 1.41, 0.01), 'rx': 0.12, 'rz': 0.11},
    ], seg=24, part='secondary', rig='head')
    return n


def build_head():
    new_scene()
    box = superellipsoid('tvbox', TC, TR, part='primary', rig='head')
    objs = [box, tv_glass(), bezel_lip()]
    kx = -0.282
    for i, y in enumerate((TC.y + 0.083, TC.y - 0.083)):
        objs += knob(i, kx, y)
    objs += tv_cups()
    objs += antennae()
    objs.append(tv_neck())
    pal = {'primary': BOX, 'secondary': PURPLE, 'white': ANT, 'visor': SCREEN, 'dark': '#1d1a20', 'glow': GREEN}
    scr = tv_screen()
    scr_tris = sum(len(p.vertices) - 2 for p in scr.data.polygons)
    if os.environ.get('TRIS'):
        print('  TRIS screen', scr_tris)
        dbg_tris(objs)
    return finalize(objs, os.path.join(OUT, f'toy_head_{NAME}.glb'), screen=scr, name=f'toy_head_{NAME}', palette=pal, budget=4200 - scr_tris,
                    extras={'toyScreen': {'eyes': 'pixel', 'colour': EYE_GREEN}})

# ---------------------------------------------------------------------------------------------
# TOP: varsity jacket (built under the 4600 budget so nothing is decimated: clean surfaces)
# ---------------------------------------------------------------------------------------------
OPEN_TH = 0.42   # half-angle of the open front (tee shows between)
TORSO_KW = dict(rx=0.25, rz=0.19, flare=0.02)


def catmull(pts, k=2):
    """Densify a list of Vectors / floats / tuples with Catmull-Rom, k sub-steps per span."""
    out = []
    n = len(pts)
    for i in range(n - 1):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n - 1, i + 2)]
        for s in range(k):
            t = s / k
            t2, t3 = t * t, t * t * t
            out.append(p1 * 1.0 + (p2 - p0) * (0.5 * t) + (p0 * 2 - p1 * 5 + p2 * 4 - p3) * (0.5 * t2) + (p1 * 3 - p0 - p2 * 3 + p3) * (0.5 * t3))
    out.append(pts[-1])
    return out


def smooth_torso(seg=28):
    secs = kit.torso_sections(**TORSO_KW)
    cs = catmull([Vector(s['c']) for s in secs])
    rx = catmull([s['rx'] for s in secs])
    rz = catmull([s['rz'] for s in secs])
    nn = catmull([s.get('n', 2.0) for s in secs])
    sections = [{'c': tuple(c), 'rx': a, 'rz': b, 'n': n} for c, a, b, n in zip(cs, rx, rz, nn)]
    return loft('torso', sections, seg=seg, cap0=True, cap1=False, part='primary', rig='torso')


def arc_loft(name, rx, rz, cz, profile, th0, th1, n=30, ne=2.6, part='white', rig='torso'):
    """A band round the body over angles th0..th1 (0 = front, through the back): `profile` is a closed
    list of (y, dr) points (cross-section); the open ends are capped."""
    verts, faces = [], []
    P = len(profile)
    for i in range(n + 1):
        th = th0 + (th1 - th0) * i / n
        s, c = math.sin(th), math.cos(th)
        for y, dr in profile:
            px = (rx + dr) * sgnpow(s, 2 / ne)
            pz = cz - (rz + dr) * sgnpow(c, 2 / ne)
            verts.append((px, y, pz))
    for i in range(n):
        for j in range(P):
            a, b = i * P + j, i * P + (j + 1) % P
            faces.append((a, b, b + P, a + P))
    faces.append(tuple(range(P)))
    faces.append(tuple(reversed(range(n * P, (n + 1) * P))))
    ob = mesh_from(name, verts, faces, part=part, rig=rig)
    fix_normals(ob)
    return ob


def ribbon(name, path, normals, half_w, half_t, n_sec=8, ex=2.6, part='white', rig='torso', shade=0, end_round=True):
    """Flat rounded ribbon swept along `path` (list of Vectors); normals[i] = outward thickness direction."""
    verts, faces = [], []
    N = len(path)
    sec = []
    for k in range(n_sec):
        a = 2 * math.pi * k / n_sec + math.pi / n_sec
        sec.append((sgnpow(math.cos(a), 2 / ex), sgnpow(math.sin(a), 2 / ex)))
    for i, p in enumerate(path):
        t = (path[min(N - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        nrm = normals[i] - t * normals[i].dot(t)
        nrm.normalize()
        w = nrm.cross(t).normalized()
        e = min(i, N - 1 - i)
        k = (0.45, 0.85)[e] if (end_round and e < 2) else 1.0
        for a, b in sec:
            verts.append(tuple(p + w * (a * half_w * (0.7 + 0.3 * k)) + nrm * (b * half_t * k)))
    for i in range(N - 1):
        for j in range(n_sec):
            a, b = i * n_sec + j, i * n_sec + (j + 1) % n_sec
            faces.append((a, b, b + n_sec, a + n_sec))
    faces.append(tuple(range(n_sec)))
    faces.append(tuple(reversed(range((N - 1) * n_sec, N * n_sec))))
    ob = mesh_from(name, verts, faces, part=part, rig=rig, shade=shade)
    fix_normals(ob)
    return ob


def surface_hit(target, x, y, z0=-1.0):
    """Ray from the front (-Z) onto target at (x, y): returns (point, outward normal) in game space."""
    bvh = kit._bvh_of(target)
    loc, nrm, _, _ = bvh.ray_cast(B((x, y, z0)), B((0, 0, 1)) - B((0, 0, 0)))
    if loc is None:
        return Vector((x, y, -0.2)), Vector((0, 0, -1))
    n = G(nrm).normalized()
    if n.z > 0:
        n = -n
    return G(loc), n


def radial_hit(bvh, y, th, cz=0.0):
    d = Vector((math.sin(th), 0, -math.cos(th)))
    o = Vector((0, y, cz)) + d * 0.8
    loc, nrm, _, _ = bvh.ray_cast(B(o), B(-d) - B((0, 0, 0)))
    if loc is None:
        return Vector((0, y, cz)) + d * 0.2, d
    n = G(nrm).normalized()
    if n.dot(d) < 0:
        n = -n
    return G(loc), n


def varsity_collar(torso):
    """Ribbed varsity collar: a stand-up band round the back and sides of the neck that turns down at the
    front into two lapel strips along the jacket's open edges; white with two raised purple stripes."""
    bvh = kit._bvh_of(torso)
    lap = []
    for y, th in ((1.2, 0.36), (1.25, 0.52), (1.295, 0.7)):
        p, n = radial_hit(bvh, y, th)
        lap.append((p + n * 0.012, n))
    ring = []
    for i in range(9):
        th = 0.95 + (2 * math.pi - 1.9) * i / 8
        d = Vector((math.sin(th), 0, -math.cos(th)))
        p = Vector((0.18 * math.sin(th), 1.315, 0.015 - 0.16 * math.cos(th)))
        ring.append((p, (d * 0.75 + Vector((0, 0.6, 0))).normalized()))
    lap2 = [(Vector((-p.x, p.y, p.z)), Vector((-n.x, n.y, n.z))) for p, n in reversed(lap)]
    seq = lap + ring + lap2
    path = catmull([p for p, _ in seq], 2)
    nrms = [n.normalized() for n in catmull([n for _, n in seq], 2)]
    objs = [ribbon('collar', path, nrms, 0.04, 0.014, n_sec=8, part='white')]
    for k, off in enumerate((-0.015, 0.015)):
        sp, sn = [], []
        for i, p in enumerate(path):
            t = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
            nrm = (nrms[i] - t * nrms[i].dot(t)).normalized()
            w = nrm.cross(t).normalized()
            sp.append(p + w * off + nrm * 0.014)
            sn.append(nrm)
        objs.append(ribbon(f'colstripe{k}', sp, sn, 0.008, 0.005, n_sec=4, ex=2.0, part='secondary'))
    return objs


BOLT = ["..XXXXX",     # chunky stepped pixel bolt (viewer's left = column 0), as the sheet
        "..XXXX.",
        ".XXXX..",
        ".XXX...",
        "XXXXXXX",
        "XXXXXX.",
        "..XXX..",
        "..XX...",
        ".XX....",
        ".X....."]


def pixel_bolt(target, x0, y0, cell=0.0156, depth=0.013):
    """Green pixel lightning bolt (stepped edges): front quads per cell + walls on the outline, laid on
    the target surface (rider's left chest)."""
    cells = {(c, r) for r, row in enumerate(BOLT) for c, ch in enumerate(row) if ch == 'X'}
    W, H = len(BOLT[0]), len(BOLT)
    cache = {}

    def P(i, j, out):
        key = (i, j, out)
        if key not in cache:
            # viewer's left = rider's right = +X, so columns run toward -X
            x = x0 - (i - W / 2) * cell
            y = y0 + (H / 2 - j) * cell
            p, n = surface_hit(target, x, y)
            cache[key] = len(verts)
            verts.append(tuple(p + n * (depth if out else -0.004)))
        return cache[key]
    verts, faces = [], []
    for c, r in cells:
        faces.append((P(c, r, 1), P(c, r + 1, 1), P(c + 1, r + 1, 1), P(c + 1, r, 1)))
        for (dc, dr), (a, b) in (((0, -1), ((c, r), (c + 1, r))), ((0, 1), ((c + 1, r + 1), (c, r + 1))),
                                 ((-1, 0), ((c, r + 1), (c, r))), ((1, 0), ((c + 1, r), (c + 1, r + 1)))):
            if (c + dc, r + dr) not in cells:
                faces.append((P(*a, 1), P(*a, 0), P(*b, 0), P(*b, 1)))
    ob = mesh_from('bolt', verts, faces, part='detail1', rig='torso', smooth_shade=False)
    fix_normals(ob)
    return ob


def puffy_sleeves(radii=(0.112, 0.126, 0.116, 0.104, 0.094), seg=16):
    objs = []
    for s in ('L', 'R'):
        path = catmull([Vector(p) for p in kit.sleeve_path(s)])
        rr = catmull(list(radii))
        sl = tube('sleeve' + s, [tuple(p) for p in path], rr, seg=seg, cap0=True, cap1=False, part='tertiary', rig='arm')
        objs.append(sl)
    return objs


def rib_cuff(s, r=0.104, seg=16):
    wr, el = J['wrist' + s], J['elbow' + s]
    d = (wr - el).normalized()
    objs = []
    pts = [wr - d * 0.1, wr - d * 0.092, wr - d * 0.07, wr - d * 0.02, wr + d * 0.004, wr + d * 0.014]
    rad = [r - 0.012, r - 0.001, r + 0.002, r + 0.002, r - 0.001, r - 0.014]
    objs.append(tube('cuff' + s, [tuple(p) for p in pts], rad, seg=seg, cap0=False, cap1=True, part='white', rig='arm'))
    for k, c in enumerate((0.068, 0.036)):
        sp = [wr - d * (c + 0.008), wr - d * (c + 0.0065), wr - d * (c - 0.0065), wr - d * (c - 0.008)]
        objs.append(tube(f'cuffstripe{s}{k}', [tuple(p) for p in sp], [r - 0.002, r + 0.008, r + 0.008, r - 0.002], seg=seg,
                         cap0=False, cap1=False, part='secondary', rig='arm'))
    return objs


def big_glove(s, part='white', k=1.85):
    """Chunky cartoon glove (kit.glove scaled ~1.3x, lighter mesh): mitten palm, 3 fat fingers, thick thumb."""
    objs = []
    d = (J['wrist' + s] - J['elbow' + s]).normalized()
    fwd = Vector((0, 0, -1))
    w = J['wrist' + s]
    palm_c = w + d * 0.055 * k
    objs.append(ellipsoid(f'palm{s}', tuple(palm_c), (0.07 * k, 0.068 * k, 0.06 * k), seg=12, rings=8, part=part, rig='hand'))
    for i, off in enumerate((-0.033, 0.0, 0.033)):
        base = palm_c + d * 0.04 * k + fwd * off * k
        tip = base + d * 0.042 * k
        objs.append(tube(f'finger{s}{i}', [tuple(base), tuple(base.lerp(tip, 0.5)), tuple(tip)], [0.03 * k, 0.03 * k, 0.025 * k], seg=8,
                         part=part, rig='hand'))
    objs.append(tube(f'thumb{s}', [tuple(palm_c + fwd * 0.04 * k - d * 0.005), tuple(palm_c + fwd * 0.08 * k + d * 0.028 * k)],
                     [0.031 * k, 0.025 * k], seg=9, part=part, rig='hand'))
    return objs


EDGE_A, LIP_A, REC = 0.185, 0.176, 0.016   # jacket opening edge / lip column angles (from the front), tee recess


def torso_secs():
    secs = kit.torso_sections(**TORSO_KW)
    cs = catmull([Vector(s['c']) for s in secs])
    rx = catmull([s['rx'] for s in secs])
    rz = catmull([s['rz'] for s in secs])
    nn = catmull([s.get('n', 2.0) for s in secs])
    return list(zip(cs, rx, rz, nn))


def ring_pt(c, rx, rz, n, a, rec=0.0):
    """loft ring point at angle a (0 = +X, pi/2 = front), pushed back by `rec` (recess)."""
    x = rx * sgnpow(math.cos(a), 2 / n)
    z = -rz * sgnpow(math.sin(a), 2 / n)
    return Vector((c.x + x, c.y, c.z + z + rec * max(0.0, -z / rz)))


def strip_mesh(name, rows, part, rig='torso'):
    """Quad strip from rows of points (open both ways); normals facing away from the body axis."""
    W = len(rows[0])
    verts = [tuple(p) for r in rows for p in r]
    faces = []
    for j in range(len(rows) - 1):
        for i in range(W - 1):
            a = j * W + i
            faces.append((a, a + 1, a + W + 1, a + W))
    ob = mesh_from(name, verts, faces, part=part, rig=rig)
    me = ob.data
    pol = me.polygons[(len(rows) // 2) * (W - 1) + (W - 1) // 2]
    c, nrm = G(pol.center), G(pol.normal)
    if nrm.dot(Vector((c.x, 0, c.z))) < 0:
        me.flip_normals()
    return ob


def jacket_torso():
    """Open varsity jacket body: the loft ring is cut at the front; each front edge turns in (a small lip)
    so the jacket fronts stand proud of the recessed white tee."""
    secs = torso_secs()
    mid = math.pi / 2
    body = [mid + 0.3 + (2 * math.pi - 0.6) * i / 25 for i in range(26)]
    angles = [(mid + LIP_A, REC)] + [(mid + EDGE_A, 0.0)] + [(a, 0.0) for a in body] + [(mid + 2 * math.pi - EDGE_A, 0.0), (mid + 2 * math.pi - LIP_A, REC)]
    rows = [[ring_pt(c, rx, rz, n, a, r) for a, r in angles] for c, rx, rz, n in secs]
    return strip_mesh('torso', rows, 'primary')


def tee_strip():
    """White tee between the jacket fronts: same curvature as the chest, recessed, down to the hem band's
    bottom and up under the collar."""
    secs = [t for t in torso_secs() if t[0].y < COLLAR_Y - 0.02]
    mid = math.pi / 2
    ds = [-LIP_A - 0.004, -0.11, -0.04, 0.04, 0.11, LIP_A + 0.004]
    rows = []
    for c, rx, rz, n in secs:
        rows.append([ring_pt(c, rx, rz, n, mid + d, REC - 0.001) for d in ds])
    # extend to the bottom of the hem band
    c, rx, rz, n = secs[0]
    rows.insert(0, [ring_pt(Vector((c.x, HEM_Y - 0.012, c.z)), rx - 0.006, rz - 0.006, n, mid + d, REC - 0.001) for d in ds])
    return strip_mesh('tee', rows, 'white')


def standup_collar():
    """Ribbed varsity collar: a stand-up band round the back and sides of the neck whose ends run down the
    jacket's front edges to chest level; white with two raised purple stripes."""
    secs = torso_secs()
    top = secs[-1]
    lap = []
    # points on the jacket's front edges (just outside the lip)
    for y, a in ((1.262, EDGE_A + 0.1), (1.3, EDGE_A + 0.4)):
        k = min(range(len(secs)), key=lambda i: abs(secs[i][0].y - y))
        c, rx, rz, n = secs[k]
        c = Vector((c.x, y, c.z))
        p = ring_pt(c, rx, rz, n, math.pi / 2 + a)
        q = ring_pt(c, rx + 0.01, rz + 0.01, n, math.pi / 2 + a)
        nrm = (q - p).normalized()
        lap.append((p + nrm * 0.014, (nrm + Vector((0, 0.5, 0))).normalized()))
    ring = []
    for i in range(9):
        th = 1.0 + (2 * math.pi - 2.0) * i / 8
        d = Vector((math.sin(th), 0, -math.cos(th)))
        p = Vector((0.186 * math.sin(th), 1.34, 0.015 - 0.17 * math.cos(th)))
        ring.append((p, (d + Vector((0, 0.32, 0))).normalized()))
    lap = [(Vector((-p.x, p.y, p.z)), Vector((-n.x, n.y, n.z))) for p, n in lap]   # rider's left first
    lap2 = [(Vector((-p.x, p.y, p.z)), Vector((-n.x, n.y, n.z))) for p, n in reversed(lap)]
    seq = lap + ring + lap2
    path = catmull([p for p, _ in seq], 2)
    nrms = [n.normalized() for n in catmull([n for _, n in seq], 2)]
    hw, ht = 0.05, 0.017
    objs = [ribbon('collar', path, nrms, hw, ht, n_sec=7, ex=2.2, part='white')]
    for k, off in enumerate((-0.0195, 0.0195)):
        sp, sn = [], []
        for i, p in enumerate(path):
            t = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
            nrm = (nrms[i] - t * nrms[i].dot(t)).normalized()
            w = nrm.cross(t).normalized()
            sp.append(p + w * off + nrm * (ht * 0.95))
            sn.append(nrm)
        objs.append(ribbon(f'colstripe{k}', sp, sn, 0.0092, 0.004, n_sec=4, ex=2.0, part='secondary'))
    return objs


# lightning bolt outline (viewer's x to the right, y up, box 0..1)
BOLT_PTS = [(0.34, 1.0), (0.95, 1.0), (0.63, 0.6), (0.9, 0.6), (0.14, 0.0), (0.38, 0.45), (0.08, 0.45)]


def bolt(target, cx, cy, w=0.088, h=0.15, depth=0.016):
    """Green slanted lightning bolt patch laid on the chest: a front face and side walls."""
    front, back = [], []
    pc, n0 = surface_hit(target, cx, cy)
    for u, v in BOLT_PTS:
        x = cx - (u - 0.5) * w        # viewer's right = rider's left = -X
        y = cy + (v - 0.5) * h
        p, n = surface_hit(target, x, y)
        front.append(tuple(p + n0 * (depth - (p - pc).dot(n0))))   # flat front face (clean flat colour)
        back.append(tuple(p - n * 0.004))
    from mathutils.geometry import tessellate_polygon
    k = len(BOLT_PTS)
    verts = front + back
    tris = tessellate_polygon([[Vector((u, v, 0)) for u, v in BOLT_PTS]])
    faces = [tuple(t) for t in tris] + [tuple(k + i for i in reversed(t)) for t in tris]
    for i in range(k):
        j = (i + 1) % k
        faces.append((i, j, k + j, k + i))
    ob = mesh_from('bolt', verts, faces, part='detail1', rig='torso', smooth_shade=False)
    fix_normals(ob)
    return ob


def slim_sleeves(radii=(0.1, 0.108, 0.103, 0.097, 0.092), seg=16):
    objs = []
    for s in ('L', 'R'):
        sp = [Vector(p) for p in kit.sleeve_path(s)]
        sp[0] = sp[0] + Vector((0, -0.045, 0))     # lower, sloping shoulder (sheet)
        sp[1] = sp[1] + Vector((0, -0.015, 0))
        path = catmull(sp)
        rr = catmull(list(radii))
        objs.append(tube('sleeve' + s, [tuple(p) for p in path], rr, seg=seg, cap0=True, cap1=False, part='tertiary', rig='arm'))
    return objs


def rib_cuff2(s, r=0.112, h=0.082, seg=16):
    """Thick white rib cuff flaring past the sleeve, with two bold raised purple stripes."""
    wr, el = J['wrist' + s], J['elbow' + s]
    d = (wr - el).normalized()
    b0 = wr - d * (h - 0.012)
    objs = []
    pts = [b0 - d * 0.012, b0 - d * 0.004, b0 + d * 0.01, b0 + d * (h - 0.012), b0 + d * (h - 0.004), b0 + d * h]
    rad = [r - 0.016, r - 0.003, r, r, r - 0.003, r - 0.02]
    objs.append(tube('cuff' + s, [tuple(p) for p in pts], rad, seg=seg, cap0=False, cap1=True, part='white', rig='arm'))
    sw = 0.0125
    for k, f in enumerate((0.3, 0.7)):
        c = b0 + d * (h * f)
        sp = [c - d * sw, c - d * (sw * 0.6), c + d * (sw * 0.6), c + d * sw]
        objs.append(tube(f'cuffstripe{s}{k}', [tuple(p) for p in sp], [r - 0.002, r + 0.006, r + 0.006, r - 0.002], seg=seg,
                         cap0=False, cap1=False, part='secondary', rig='arm'))
    return objs


def frame_deform(obj, c, ax, ay, az):
    """Map an object built round the origin in game axes onto the frame (c; ax, ay, az)."""
    deform(obj, lambda p: c + ax * p.x + ay * p.y + az * p.z)
    return obj


def mitt(s, part='trim', k=1.95):
    """Big puffy cartoon mitt: a fat rounded palm, three fat capsule fingers held together and only a
    little curled, a thick thumb lobe pointing forward and a puffy cuff ring at the wrist."""
    objs = []
    d = (J['wrist' + s] - J['elbow' + s]).normalized()
    fwd = Vector((0, 0, -1))
    side = d.cross(fwd).normalized()
    inward = side if s == 'L' else -side
    w = J['wrist' + s]
    pc = w + d * 0.05 * k
    palm = ellipsoid(f'palm{s}', (0, 0, 0), (0.052 * k, 0.056 * k, 0.068 * k), seg=12, rings=8, part=part, rig='hand')
    objs.append(frame_deform(palm, pc, inward, -d, fwd))   # x: thickness (toward body), y: along the arm (down), z: width (front-back)
    for i, off in enumerate((-0.034, 0.0, 0.034)):
        base = pc + d * 0.028 * k + fwd * off * k
        mid = base + d * 0.03 * k + inward * 0.003 * k
        tip = base + d * 0.052 * k + inward * 0.009 * k
        objs.append(tube(f'finger{s}{i}', [tuple(base), tuple(mid), tuple(tip), tuple(tip + (tip - mid).normalized() * 0.016 * k)],
                         [0.03 * k, 0.031 * k, 0.028 * k, 0.014 * k], seg=8, cap0=True, cap1=True, part=part, rig='hand'))
    tb = pc + fwd * 0.044 * k - d * 0.012 * k
    tm = pc + fwd * 0.074 * k + d * 0.014 * k + inward * 0.004 * k
    tt = pc + fwd * 0.086 * k + d * 0.04 * k + inward * 0.01 * k
    objs.append(tube(f'thumb{s}', [tuple(tb), tuple(tm), tuple(tt), tuple(tt + (tt - tm).normalized() * 0.012 * k)],
                     [0.027 * k, 0.026 * k, 0.022 * k, 0.01 * k], seg=8, part=part, rig='hand'))
    # puffy cuff ring peeking out under the jacket's rib cuff
    ring = [w + d * 0.0, w + d * 0.012, w + d * 0.034, w + d * 0.05]
    objs.append(tube(f'gcuff{s}', [tuple(p) for p in ring], [0.085, 0.096, 0.096, 0.08], seg=12, cap0=True, cap1=False, part=part, rig='hand'))
    return objs


def build_top():
    new_scene()
    torso = jacket_torso()
    objs = [torso, tee_strip()]
    # ribbed hem: thick white band with two bold raised purple stripes, broken at the open front
    hr, hz = 0.262, 0.2
    g0 = EDGE_A
    H = 0.085
    prof = [(HEM_Y - 0.012, -0.012), (HEM_Y - 0.004, 0.008), (HEM_Y + 0.02, 0.017), (HEM_Y + H - 0.02, 0.017), (HEM_Y + H - 0.006, 0.006),
            (HEM_Y + H, -0.014)]
    objs.append(arc_loft('hemband', hr, hz, 0.0, prof, g0, 2 * math.pi - g0, n=24))
    sw = 0.022
    for k, f in enumerate((0.34, 0.7)):
        yc = HEM_Y - 0.008 + (H + 0.004) * f
        sp = [(yc - sw / 2, 0.012), (yc - sw / 2 + 0.003, 0.025), (yc + sw / 2 - 0.003, 0.025), (yc + sw / 2, 0.012)]
        objs.append(arc_loft(f'hemstripe{k}', hr, hz, 0.0, sp, g0 + 0.008, 2 * math.pi - g0 - 0.008, n=20, part='secondary'))
    objs += standup_collar()
    objs += slim_sleeves()
    for s in ('L', 'R'):
        objs += rib_cuff2(s)
    objs.append(pixel_bolt(torso, -0.135, 1.115))
    objs += mitt('L') + mitt('R')
    if os.environ.get('TRIS'):
        dbg_tris(objs)
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}',
                    palette={'primary': JACKET, 'secondary': STRIPE, 'tertiary': SLEEVE, 'white': WHITE, 'trim': GLOVE, 'detail1': GREEN})

# ---------------------------------------------------------------------------------------------
# BOTTOM: wide straight jeans, rolled cuffs, wallet chain
# ---------------------------------------------------------------------------------------------
LEG_BOTTOM = 0.21
CUFF_LO, CUFF_HI = 0.2, 0.3
LEG_BACK = 0.03       # the lower legs hang a touch back over the boot shafts (keeps the collars inside)
LEG_SPLAY = 1.2       # the hems sit a little outside the ankles (sheet: a clear gap between the legs)


def leg_bottom_x(s):
    return J['ankle' + s].x * LEG_SPLAY


def straight_leg(s, r_top=0.15, r_knee=0.165, r_low=0.166, bottom=LEG_BOTTOM, seg=16, n=11):
    """Wide straight-leg jeans; clean, no subsurf. The leg starts below the jacket / hoodie hem so its top
    never pokes out at the sides."""
    path = leg_path(s, bottom)
    path[0] = Vector((path[0].x * 0.95, 0.72, path[0].z))
    path[-1] = Vector((leg_bottom_x(s), path[-1].y, path[-1].z + LEG_BACK))
    path[2] = path[2] + Vector((0, 0, LEG_BACK * 0.8))
    path[3] = path[2].lerp(path[-1], 0.5)
    path[1] = path[0].lerp(path[2], 0.5)
    seglen = [(path[i + 1] - path[i]).length for i in range(len(path) - 1)]
    L = sum(seglen)
    pts, radii = [], []
    for i in range(n + 1):
        t = i / n * L
        j = 0
        while j < len(seglen) - 1 and t > seglen[j]:
            t -= seglen[j]
            j += 1
        p = path[j].lerp(path[j + 1], min(1.0, t / seglen[j]))
        f = i / n
        r = r_top + (r_knee - r_top) * smooth(0.0, 0.5, f) + (r_low - r_knee) * smooth(0.45, 1.0, f)
        pts.append(p)
        radii.append((r * 1.12, r))   # (z depth, x width)
    return tube('leg' + s, [tuple(p) for p in pts], radii, seg=seg, cap0=True, cap1=True, part='primary', rig='leg', up=(1, 0, 0))


def rolled_cuff(s, r=0.181, seg=18):
    """Smooth rolled cream cuff: a clean band with flat sides and rounded (~0.02) edges."""
    x, z = leg_bottom_x(s), J['ankle' + s].z + LEG_BACK
    k = 1.1
    lo, hi = CUFF_LO, CUFF_HI
    rows = [(lo, -0.024), (lo + 0.006, -0.007), (lo + 0.02, 0.0), (hi - 0.02, 0.0), (hi - 0.006, -0.007), (hi, -0.024)]
    secs = [{'c': (x, y, z), 'rx': r + dr, 'rz': (r + dr) * k, 'n': 2.1} for y, dr in rows]
    return loft('rcuff' + s, secs, seg=seg, cap0=True, cap1=True, part='secondary', rig='leg')


def jeans_pelvis():
    """Pelvis: a clean flat denim waist (no front bulge) that the jacket / hoodie hem sits on."""
    return loft('pelvis', [
        {'c': (0, 0.65, 0.0), 'rx': 0.225, 'rz': 0.145, 'n': 2.3},
        {'c': (0, 0.7, 0.0), 'rx': 0.248, 'rz': 0.166, 'n': 2.4},
        {'c': (0, 0.75, 0.0), 'rx': 0.248, 'rz': 0.17, 'n': 2.4},
        {'c': (0, 0.83, 0.0), 'rx': 0.228, 'rz': 0.162, 'n': 2.3},
        {'c': (0, 0.93, 0.0), 'rx': 0.2, 'rz': 0.15, 'n': 2.3},
    ], seg=28, cap0=True, cap1=True, part='primary', rig='pelvis')


def surf_hit(bvhs, origin, d):
    """Outermost hit of a ray from `origin` along `d` over several BVHs (game coords)."""
    best = None
    for bvh in bvhs:
        loc, nrm, _, _ = bvh.ray_cast(B(origin), B(d) - B((0, 0, 0)))
        if loc is None:
            continue
        p = G(loc)
        dist = (p - origin).length
        if best is None or dist < best[0]:
            n = G(nrm).normalized()
            if n.dot(d) > 0:
                n = -n
            best = (dist, p, n)
    return best


def chain_path(bvhs, side, phis, ys, n=40, off=0.03):
    """Wallet chain path round one thigh: phi = angle round the leg (0 front, +pi/2 the outer side, pi the
    back), y heights at the phi knots (Catmull-Rom between them); laid on the outermost surface + off."""
    hip = J['hip' + side]
    sx = -1 if side == 'L' else 1
    ph = catmull(list(phis), 8)
    yy = catmull(list(ys), 8)
    pts = []
    for phi, y in zip(ph, yy):
        ax = Vector((hip.x * 0.95 + sx * (0.72 - y) * 0.09, y, 0.0)) if y < 0.72 else Vector((hip.x * 0.6, y, 0.0))
        d = Vector((sx * math.sin(phi), 0, -math.cos(phi)))
        h = surf_hit(bvhs, ax + d * 0.7, -d)
        pts.append(h[1] + h[2] * off if h else ax + d * 0.2)
    return pts


def chain_links(name, bvhs, side, phis, ys, pitch=0.064, L=0.04, W=0.026, wire=0.0135, clips=(True, True)):
    pts = chain_path(bvhs, side, phis, ys)
    hipx = J['hip' + side].x
    acc = [0.0]
    for i in range(1, len(pts)):
        acc.append(acc[-1] + (pts[i] - pts[i - 1]).length)
    total = acc[-1]
    objs = []
    k = 0
    s = pitch * 0.5
    while s < total - pitch * 0.3:
        j = 0
        while j < len(acc) - 2 and acc[j + 1] < s:
            j += 1
        f = (s - acc[j]) / max(1e-6, acc[j + 1] - acc[j])
        c = pts[j].lerp(pts[j + 1], f)
        d = (pts[j + 1] - pts[j]).normalized()
        out = Vector((c.x - hipx, 0, c.z)).normalized()
        a1 = d.cross(out).normalized()
        n1 = out if k % 2 == 0 else a1  # alternate link plane
        sd = n1.cross(d).normalized()
        ring = [tuple(c + d * math.cos(2 * math.pi * i / 8) * L + sd * math.sin(2 * math.pi * i / 8) * W) for i in range(9)]
        objs.append(tube(f'{name}link{k}', ring, [wire] * 9, seg=5, cap0=False, cap1=False, part='detail2', rig='pelvis'))
        k += 1
        s += pitch
    for i, (p, q) in enumerate(((pts[0], pts[1]), (pts[-1], pts[-2]))):
        if not clips[i]:
            continue
        d = (q - p).normalized()
        out = Vector((p.x - hipx, 0, p.z)).normalized()
        ring = [tuple(p + Vector((0, 1, 0)) * math.cos(2 * math.pi * a / 8) * 0.03 + d.cross(out).normalized() * math.sin(2 * math.pi * a / 8) * 0.03) for a in range(9)]
        objs.append(tube(f'{name}clip{i}', ring, [0.012] * 9, seg=5, cap0=False, cap1=False, part='detail2', rig='pelvis'))
    return objs, pts


def patch(name, bvhs, cx, cy, hw, hh, dirn, nu=6, nv=6, off=0.004, thick=0.01, part='primary', shade=-1, rig='pelvis'):
    """Flat patch (pocket) laid on the surfaces by rays along `dirn` (unit Vector, toward the body)."""
    right = Vector((0, 1, 0)).cross(dirn).normalized()
    verts = []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu * 2 - 1, j / nv * 2 - 1
            q = Vector((cx, cy, 0)) + right * (u * hw) + Vector((0, v * hh, 0))
            q = q - dirn * 0.8
            q.z = -dirn.z * 0.8 if abs(dirn.z) > 0.5 else q.z
            h = surf_hit(bvhs, Vector((q.x, q.y, q.z)), dirn)
            p = h[1] + h[2] * off if h else Vector((q.x, q.y, 0.2))
            verts.append(tuple(p))
    faces = []
    W = nu + 1
    for j in range(nv):
        for i in range(nu):
            a = j * W + i
            faces.append((a, a + 1, a + W + 1, a + W))
    ob = mesh_from(name, verts, faces, part=part, shade=shade, rig=rig)
    me = ob.data
    if G(me.polygons[len(me.polygons) // 2].normal).dot(dirn) > 0:
        me.flip_normals()
    solidify(ob, thick)
    return ob


def build_bottom():
    new_scene()
    pel = jeans_pelvis()
    legL, legR = straight_leg('L'), straight_leg('R')
    objs = [pel, legL, legR]
    objs += [rolled_cuff('L'), rolled_cuff('R')]
    bvh_p = kit._bvh_of(pel)
    bvhs = [bvh_p, kit._bvh_of(legL)]
    # belt loops peeking out just under the jacket / hoodie hem (front ones either side of the fly, back
    # centre, hips): flat little tabs flush on the waist
    for th in (-0.42, 0.42, math.pi, -1.3, 1.95):
        d = Vector((math.sin(th), 0, -math.cos(th)))
        loc, nrm, _, _ = bvh_p.ray_cast(B(Vector((0, 0.715, 0)) + d * 0.6), B(-d) - B((0, 0, 0)))
        p = G(loc) if loc is not None else Vector((0, 0.715, 0)) + d * 0.2
        p = p + d * 0.004
        lp = rbox(f'loop{th:.2f}', (p.x, 0.716, p.z), (0.026, 0.052, 0.01), bevel=0.004, segs=1, part='primary', shade=-1, rig='pelvis')
        ca, sa = math.cos(-th), math.sin(-th)
        deform(lp, lambda q, x=p.x, z=p.z, ca=ca, sa=sa: Vector((x + (q.x - x) * ca - (q.z - z) * sa, q.y, z + (q.x - x) * sa + (q.z - z) * ca)))
        objs.append(lp)
    # chunky wallet chains (sheet): front view: a deep U from the belt loop just left of the fly across the
    # left thigh to the left hip; side / back views: a long U down the right thigh to the right back pocket
    bvhR = [bvh_p, kit._bvh_of(legR)]
    links, _ = chain_links('a', bvhs, 'L', (-0.42, 0.08, 0.55, 0.95, 1.3), (0.712, 0.6, 0.555, 0.585, 0.69))
    linksR, cpts = chain_links('b', bvhR, 'R', (1.95, 2.15, 2.45, 2.72, 2.98), (0.71, 0.585, 0.53, 0.58, 0.645))
    links += linksR
    end = cpts[-1]
    objs.append(patch('pocket', bvhR, end.x, end.y - 0.062, 0.066, 0.066, Vector((0, 0, -1)), nu=3, nv=3, part='primary', shade=-1))
    objs += links
    if os.environ.get('TRIS'):
        dbg_tris(objs)
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}',
                    palette={'primary': DENIM, 'secondary': CUFF, 'detail2': CHAIN})


# ---------------------------------------------------------------------------------------------
# FEET: chunky retro high-tops (boot sheet: thick pillowy cream sole, off-white upper, a domed purple
# toe cap, a purple heel arch, a flat purple side strap, a fat padded purple collar, cream tongue)
# ---------------------------------------------------------------------------------------------
SOLE_H = 0.108
RIG = 'foot'
SOLE_W, SOLE_L = 0.33, 0.55
BCZ = -0.1                   # boot centre z (toe forward; the collar stays inside the jeans leg)
UB = SOLE_L / 2 - 0.026      # upper back wall (z offset from BCZ, vertical)
H0, H1 = SOLE_H - 0.03, 0.4   # upper rows from inside the sole to the shaft top (under the collar)
COL_Y, COL_HH, COL_T = 0.388, 0.062, 0.036   # collar centre height, half height, radial half thickness
TOE_AY, TOE_AZ = 0.13, 0.24   # toe cap: side-view half-ellipse (height above the sole, length)
HEEL_AX, HEEL_AY, HEEL_AZ = 0.2, 0.15, 0.2


def u_len(h):
    """Upper length (back wall to front) at height h: full toe box low down, a sloping vamp, the shaft."""
    return 0.25 + 0.235 * (1 - smooth(0.14, 0.31, h))


def u_rx(h):
    return 0.146 - 0.04 * smooth(0.18, 0.34, h)


def u_n(h):
    return 2.7 - 0.4 * smooth(0.14, 0.34, h)


def upper_pt(x, cz, th, h, off=0.0):
    """Point on the boot upper: th = angle round the foot (0 = toe, +pi/2 = rider's right), h = height.
    `off` pushes it out along the surface normal."""
    def raw(th, h):
        L, rx, n = u_len(h), u_rx(h), u_n(h)
        n = n + (2.1 - n) * smooth(0.0, 0.5, -math.cos(th))   # rounder heel end (top view: a U)
        rz = L / 2
        zc = cz + UB - rz
        return Vector((x + rx * sgnpow(math.sin(th), 2 / n), h, zc - rz * sgnpow(math.cos(th), 2 / n)))
    p = raw(th, h)
    if off:
        e = 1e-3
        du = raw(th + e, h) - raw(th - e, h)
        dv = raw(th, h + e) - raw(th, h - e)
        nrm = du.cross(dv)
        if nrm.length < 1e-9:
            nrm = Vector((math.sin(th), 0, -math.cos(th)))
        nrm.normalize()
        c = Vector((x, p.y, cz + UB - u_len(h) / 2))
        if nrm.dot(p - c) < 0:
            nrm = -nrm
        p = p + nrm * off
    return p


def grid_mesh(name, fn, nu, nv, closed_u=False, cap_top=False, **kw):
    """Quad grid from fn(i/nu, j/nv) -> game point."""
    cols = nu if closed_u else nu + 1
    verts = [tuple(fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(cols)]
    faces = []
    for j in range(nv):
        for i in range(nu):
            i2 = (i + 1) % cols if closed_u else i + 1
            faces.append((j * cols + i, j * cols + i2, (j + 1) * cols + i2, (j + 1) * cols + i))
    if cap_top:
        faces.append(tuple(nv * cols + i for i in range(cols)))
    ob = mesh_from(name, verts, faces, **kw)
    fix_normals(ob)
    return ob


UPPER_ROWS = [H0, SOLE_H + 0.01, 0.155, 0.2, 0.245, 0.29, 0.33, 0.37, H1]


def boot_upper(s, x, cz):
    rows = UPPER_ROWS
    nv = len(rows) - 1

    def fn(u, v):
        j = round(v * nv)
        return upper_pt(x, cz, -math.pi + 2 * math.pi * u, rows[j])
    # dark opening: the top cap
    return grid_mesh('upper' + s, fn, 20, nv, closed_u=True, cap_top=True, part='primary', rig=RIG,
                     paint=lambda c, n: ('dark', 0) if (n.y > 0.9 and c.y > H1 - 0.01) else None)


def ell_top(x, cz, th, cy, zc, ay, az, ax=9.0, ep=2.5):
    """Height where the upper at angle th leaves the half-ellipsoid centred (x, cy, zc), radii (ax, ay, az)."""
    h = cy + ay
    for _ in range(12):
        p = upper_pt(x, cz, th, h)
        f = 1 - abs((p.z - zc) / az) ** ep - abs((p.x - x) / ax) ** ep
        h = 0.5 * h + 0.5 * (cy + ay * max(0.0, f) ** (1 / ep))
    return h


def ell_range(x, cz, centre_th, cy, zc, ay, az, lo, ax=9.0, ep=2.5):
    """Half-angle around centre_th over which ell_top stays above `lo`."""
    a = 0.0
    for k in range(1, 400):
        t = k * 0.01
        if ell_top(x, cz, centre_th + t, cy, zc, ay, az, ax, ep) <= max(lo, cy) + 0.006:
            break
        a = t
    return a


def outline_params(x, cz, th0, th1, h, n):
    """n+1 angles from th0 to th1 spaced evenly by length along the upper's outline at height h (so the
    flat sides of the foot get as many samples as the round toe)."""
    m = 400
    ths = [th0 + (th1 - th0) * i / m for i in range(m + 1)]
    pts = [upper_pt(x, cz, t, h) for t in ths]
    acc = [0.0]
    for i in range(1, m + 1):
        acc.append(acc[-1] + (pts[i] - pts[i - 1]).length)
    out, j = [], 0
    for k in range(n + 1):
        target = acc[-1] * k / n
        while j < m - 1 and acc[j + 1] < target:
            j += 1
        f = (target - acc[j]) / max(1e-9, acc[j + 1] - acc[j])
        out.append(ths[j] + (ths[j + 1] - ths[j]) * min(1.0, f))
    return out


def dome_panel(name, x, cz, centre_th, half, top, bottom, nu=16, nv=6, off=0.016, rim=0.4, part='secondary'):
    """Raised, domed colour panel on the upper: angles centre_th +- half, heights bottom..top(th). The
    offset rises smoothly from the rim (`rim` of the full offset) to the middle: a soft rubber cap."""
    ths = outline_params(x, cz, centre_th - half, centre_th + half, SOLE_H + 0.03, nu)
    tops = [top(t) for t in ths]
    hmax = max(tops)

    def fn(u, v):
        i = round(u * nu)
        th = ths[i]
        tp = tops[i]
        h = bottom + (tp - bottom) * (1 - (1 - v) ** 1.6)
        # distance to the free (top) edge in metres, measured in height relative to the cap
        ed = (tp - h) / max(1e-6, hmax - bottom)
        k = rim + (1 - rim) * math.sin(min(1.0, ed / 0.3) * math.pi / 2)
        k *= 0.3 + 0.7 * smooth(H0, SOLE_H + 0.025, h)
        return upper_pt(x, cz, th, h, off=off * k)
    return grid_mesh(name, fn, nu, nv, part=part, rig=RIG)


def strap(name, x, cz, sd, th_a, h_a, th_b, h_b, half=0.13, n=6, off=0.006, part='secondary'):
    """Flat purple strap lying on the upper from (th_a, h_a) (under the collar) to (th_b, h_b) (toe cap)."""
    def fn(u, v):
        th = sd * (th_a + (th_b - th_a) * v + (u * 2 - 1) * half)
        h = h_a + (h_b - h_a) * v
        ed = 1 - abs(u * 2 - 1)
        return upper_pt(x, cz, th, h, off=off * (0.45 + 0.55 * math.sin(min(1.0, ed / 0.5) * math.pi / 2)))
    return grid_mesh(name, fn, 4, n, part=part, rig=RIG)


def boot_sole(name, x, cz):
    """Pillowy cream sole: straight sides, big rounded top and bottom edges; the top lip is lighter."""
    rx, rz = SOLE_W / 2, SOLE_L / 2
    rows = [(0.0, 0.91), (0.016, 0.985), (SOLE_H - 0.03, 1.0), (SOLE_H - 0.008, 0.985), (SOLE_H, 0.955)]
    secs = [{'c': (x, y, cz), 'rx': rx * k, 'rz': rz * k, 'n': 2.7} for y, k in rows]
    return loft(name, secs, seg=20, cap0=True, cap1=True, part='sole', rig=RIG)


def collar_pad(name, x, cz, th_end=0.82, n_path=16, n_sec=9):
    """Big padded collar: a fat rounded-rectangle section swept round the back of the shaft from one front
    side to the other, ends rounded off into pillows (front view: two pads beside the tongue)."""
    verts, faces = [], []
    sec = []
    for k in range(n_sec):
        a = 2 * math.pi * k / n_sec + math.pi / n_sec
        sec.append((sgnpow(math.cos(a), 2 / 2.6), sgnpow(math.sin(a), 2 / 2.6)))   # (radial, vertical)
    rows = []
    for i in range(n_path):
        t = i / (n_path - 1)
        th = th_end + (2 * math.pi - 2 * th_end) * t
        end = min(t, 1 - t) * (n_path - 1)          # 0 at the ends
        k = [0.35, 0.82, 0.97][int(end)] if end < 3 else 1.0
        c = upper_pt(x, cz, th, COL_Y)
        out = (upper_pt(x, cz, th, COL_Y, off=0.01) - c).normalized()
        rows.append((c, out, k))
    for c, out, k in rows:
        for r, v in sec:
            p = c + out * (COL_T * 0.25 + r * COL_T * k) + Vector((0, 1, 0)) * (v * COL_HH * (0.75 + 0.25 * k))
            verts.append(tuple(p))
    for i in range(n_path - 1):
        for j in range(n_sec):
            a, b = i * n_sec + j, i * n_sec + (j + 1) % n_sec
            faces.append((a, b, b + n_sec, a + n_sec))
    faces.append(tuple(range(n_sec)))
    faces.append(tuple(reversed(range((n_path - 1) * n_sec, n_path * n_sec))))
    ob = mesh_from(name, verts, faces, part='secondary', rig=RIG)
    fix_normals(ob)
    return ob


def tongue(name, x, z, w=0.088, y0=0.25, y1=0.495, t=0.036, n_arc=6, lean=0.15, w_low=0.078):
    """Cream padded tongue: a pillowy slab with a round top (rounded in the side view too), leaning back a
    little; stands clear above the collar pads. Layers inset toward the middle give soft rounded edges and
    a flat front / back face."""
    r = w
    yc = y1 - r * 0.8
    out = [(w_low, y0)] + [(r * math.cos(a), yc + r * 0.8 * math.sin(a)) for a in [math.pi * k / n_arc for k in range(n_arc + 1)]] + [(-w_low, y0)]
    k = len(out)
    ym = (y0 + y1) / 2
    layers = ((-t, 0.62), (-t * 0.86, 0.87), (-t * 0.5, 0.975), (0.0, 1.0), (t * 0.5, 0.975), (t * 0.86, 0.87), (t, 0.62))
    verts = []
    for dz, sc in layers:
        for px, py in out:
            yy = ym + (py - ym) * (1 - (1 - sc) * 0.35) if py > ym else py
            verts.append((x + px * sc, yy, z + dz + (yy - y0) * lean))
    L = len(layers)
    faces = [tuple(reversed(range(k))), tuple(range((L - 1) * k, L * k))]
    for l in range(L - 1):
        for i in range(k):
            j = (i + 1) % k
            a, b = l * k + i, l * k + j
            faces.append((a, b, b + k, a + k))
    ob = mesh_from(name, verts, faces, part='primary', rig=RIG)
    fix_normals(ob)
    return ob


def finalize_split(objects, out_path, palette, name, side_of):
    """lib.finalize variant for the feet: the AO bake treats each foot on its own (the soles nearly touch
    at rest, so a joint bake paints dark smudges on the inner sides). The left foot is parked far away
    during the bake and moved back after."""
    from lib import make_armature, _apply_all, paint_uvs, _assign_weights, bake_ao, _tris
    import json
    rig = make_armature()
    mat = bpy.data.materials.get('Wearables') or bpy.data.materials.new('Wearables')
    mat.use_nodes = True
    for o in objects:
        _apply_all(o)
    total = sum(_tris(o) for o in objects)
    if total > lib_budget('feet'):
        print('WARNING feet over budget', total)
    PARK = 6.0
    for o in objects:
        paint_uvs(o)
        _assign_weights(o)
        o.data.materials.clear()
        o.data.materials.append(mat)
        if side_of(o) == 'L':
            for v in o.data.vertices:
                v.co.x -= PARK
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    body.name = name
    body.data.name = name
    bake_ao(body, strength=0.55)
    for v in body.data.vertices:
        if v.co.x < -PARK / 2:
            v.co.x += PARK
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    body.parent = rig
    am = body.modifiers.new('rig', 'ARMATURE')
    am.object = rig
    body['toyPalette'] = json.dumps(palette)
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    body.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=out_path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
        export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE', export_extras=True,
        export_skins=True, export_animations=False, export_morph=False, export_materials='EXPORT',
    )
    print(f'EXPORT {out_path} tris {tris} {os.path.getsize(out_path) // 1024} KB')
    return tris


def lib_budget(slot):
    from lib import BUDGET
    return BUDGET[slot]


def build_feet():
    global RIG
    new_scene()
    objs = []
    for s in ('L', 'R'):
        RIG = 'knee' + s   # explicit bone: wide parts cross x = 0 and the side test would split them
        x = boot_x(s)
        cz = BCZ
        objs.append(boot_upper(s, x, cz))
        objs.append(boot_sole('sole' + s, x, cz))
        cy = SOLE_H - 0.012
        # domed purple toe cap: a half-egg over the front of the foot (side view: a quarter ellipse)
        zt = cz + UB - u_len(0.0)
        tt = ell_range(x, cz, 0.0, cy, zt, TOE_AY, TOE_AZ, H0)
        objs.append(dome_panel('toe' + s, x, cz, 0.0, tt, lambda th: ell_top(x, cz, th, cy, zt, TOE_AY, TOE_AZ), H0, nu=16, nv=5, off=0.017))
        # heel counter: a half-disc arch centred on the back
        zh = cz + UB
        ht = ell_range(x, cz, math.pi, cy, zh, HEEL_AY, HEEL_AZ, H0, HEEL_AX, 2.0)
        objs.append(dome_panel('heel' + s, x, cz, math.pi, ht, lambda th: ell_top(x, cz, th, cy, zh, HEEL_AY, HEEL_AZ, HEEL_AX, 2.0), H0, nu=12, nv=4, off=0.014))
        # flat purple straps: from under the collar's front ends down the instep to the toe cap
        for sd in (-1, 1):
            tb = 0.98
            hb = ell_top(x, cz, sd * tb, cy, zt, TOE_AY, TOE_AZ) - 0.01
            objs.append(strap(f'strap{s}{sd}', x, cz, sd, 0.72, COL_Y - COL_HH + 0.01, tb, hb, half=0.2, n=6))
        objs.append(collar_pad('collar' + s, x, cz))
        fz = cz + UB - u_len(H1)
        objs.append(tongue('tongue' + s, x, fz + 0.002))
        for o in objs[-8:]:
            o['_side'] = s
    if os.environ.get('TRIS'):
        dbg_tris(objs)
    return finalize_split(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'),
                          {'primary': BOOT_W, 'secondary': BOOT_P, 'sole': SOLE, 'dark': '#4a3f38'},
                          f'toy_feet_{NAME}', lambda o: o.get('_side'))

if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
