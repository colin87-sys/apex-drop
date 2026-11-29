"""Flame Puffer toy rider: helmet, top, bottom, boots from the flame_puffer_*.png concept sheets.

Helmet: puffy orange quilted hood, a wide smooth quilted gold collar ring over the chin and lower visor,
a crown of five big soft teardrop flames (+ two back nubs) built as stacked shells (red body, orange
middle layer, yellow tip, each with a wavy lower edge), cream ear cups, black visor, orange pill eyes.
Top: very puffy gold puffer jacket (horizontal quilt rolls, fat collar roll); the bottom roll is solid
red, with rounded curling orange flame licks (yellow rims) rising out of it; cream chest harness right
under the collar with a big black side-release buckle; big orange mittens with one thumb.
Bottom: puffy orange quilted pants (4 bulging rolls per leg), a red bottom roll with red flame tongues
(yellow rims, orange inner tongues) and a yellow waistband with rounded drips.
Boots: tall cream moon boots (boot-sheet proportions: width/height ~0.55), thick rounded sole that sticks
out all round, a forward toe dome, quilted shaft, rolled cuff, two flat wide orange straps with solid
black buckles (the lower one tilts down to the back), a red band with yellow rounded flame scallops.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/flame_puffer.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from lib import B, G

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'flame_puffer'

# The preview renders with ACES tone mapping, which pushes saturated yellows toward green/mustard and
# darkens everything ~20%: these inputs are picked so the RENDER lands on the sheet hues.
ORANGE = '#ff8226'      # hood / pants            (renders ~ #dd771e, sheet #f5781e)
GOLD = '#ffaa00'        # jacket / collar         (renders ~ #d8aa22, sheet #ffb81c)
GOLD_D = '#f39200'      # collar seams
RED = '#f23c2a'         # red layers              (renders ~ #e0301e)
FLAME_OR = '#ff6c14'    # flame middle layers
YELLOW = '#ffbc00'      # flame tips / rims / drips
MITT = '#ff6a1c'
CREAM = '#ffe4bc'       # boots
CUP = '#ffd8a4'         # ear cups (side-lit: more saturated so they read cream, not grey)
STRAP_C = '#fff3dc'     # harness
BLACK = '#1d1d20'
VISOR = '#07090d'
EYE = '#d64000'         # screen colour x2.2 + ACES -> ~#ff8a2e orange pills

HC0, HR0 = kit.HC, kit.HR


# ---------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------
def bvh_of(objs):
    """BVH over the evaluated meshes of several objects (world coords)."""
    dg = bpy.context.evaluated_depsgraph_get()
    verts, polys = [], []
    for ob in objs:
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ob.matrix_world
        off = len(verts)
        verts += [mw @ v.co for v in me.vertices]
        polys += [[off + i for i in p.vertices] for p in me.polygons]
        ev.to_mesh_clear()
    return BVHTree.FromPolygons(verts, polys)


class Proj:
    """Project (theta, s) around an axis a->b onto the OUTERMOST surface of `targets` (cast inward).
    theta 0 = front (-Z), +pi/2 = rider's right (+X); s = metres along the axis from a."""

    def __init__(self, targets, a, b, reach=0.7):
        self.a, b = Vector(a), Vector(b)
        self.ax = (b - self.a).normalized()
        fwd0 = Vector((0, 0, -1))
        if abs(self.ax.dot(fwd0)) > 0.95:
            fwd0 = Vector((0, 1, 0))
        self.fwd = (fwd0 - self.ax * fwd0.dot(self.ax)).normalized()
        r = self.ax.cross(self.fwd).normalized()
        if r.x < 0 or (abs(r.x) < 1e-6 and r.y < 0):
            r = -r
        self.right = r
        self.bvh = bvh_of(targets if isinstance(targets, (list, tuple)) else [targets])
        self.reach = reach

    def dir(self, th):
        return self.fwd * math.cos(th) + self.right * math.sin(th)

    def __call__(self, th, s, off):
        P = self.a + self.ax * s
        d = self.dir(th)
        loc, nrm, _, _ = self.bvh.ray_cast(B(P + d * self.reach), B(-d) - B((0, 0, 0)))
        if loc is None:
            return P + d * 0.1
        hit, ng = G(loc), G(nrm).normalized()
        if ng.dot(d) < 0:
            ng = -ng
        return hit + ng * off

    def orient(self, obj):
        """make the faces of a decal point away from the axis"""
        me = obj.data
        p = me.polygons[len(me.polygons) // 2]
        c, n = G(p.center), G(p.normal)
        axp = self.a + self.ax * (c - self.a).dot(self.ax)
        if n.dot(c - axp) < 0:
            me.flip_normals()
        return obj


def band(name, proj, lo, hi, th0=-math.pi, th1=math.pi, nu=96, nv=1, offset=0.006, thick=0.0,
         part='secondary', shade=0, rig='torso'):
    """A thin shell between lo(th) and hi(th) (metres along the axis), projected with `proj`."""
    closed = abs((th1 - th0) - 2 * math.pi) < 1e-6
    cols = nu if closed else nu + 1
    verts = []
    for j in range(nv + 1):
        t = j / nv
        for i in range(cols):
            th = th0 + (th1 - th0) * i / nu
            verts.append(tuple(proj(th, lo(th) + (hi(th) - lo(th)) * t, offset)))
    faces = []
    for j in range(nv):
        for i in range(nu):
            i2 = (i + 1) % cols if closed else i + 1
            a0, a1 = j * cols + i, j * cols + i2
            faces.append((a0, a1, a1 + cols, a0 + cols))
    obj = proj.orient(mesh_from(name, verts, faces, part=part, shade=shade, rig=rig))
    if thick:
        solidify(obj, thick)
    return obj


def band_parts(name, proj, lo, hi, parts=2, nu=96, th_start=-math.pi, **kw):
    """band() split into open pieces (< 300 tris each: not decimated, so the edges stay clean)."""
    span = 2 * math.pi / parts
    return [band(f'{name}{k}', proj, lo, hi, th0=th_start + k * span, th1=th_start + (k + 1) * span, nu=nu // parts, **kw)
            for k in range(parts)]


def round_flames(n, amp, phase=0.0, lean=1.0, jitter=0.25, seed=1.1):
    """Rounded flame scallops: soft round crests, pinched valleys; lean != 1 skews each crest sideways."""
    def f(th):
        x = th / (2 * math.pi) * n + phase
        t = x % 1.0
        k = math.floor(x)
        u = t ** lean
        h = 1.0 - jitter * (0.5 + 0.5 * math.sin(k * 2.3 + seed))
        return amp * h * max(0.0, math.sin(math.pi * u)) ** 0.55
    return f


def bells(n, amp, phase=0.0, lean=1.0, jitter=0.2, q=3.0, seed=0.7):
    """Rounded flame tongues / drips as a band edge: bell-shaped round crests, wide round valleys."""
    def f(th):
        x = th / (2 * math.pi) * n + phase
        t = x % 1.0
        k = math.floor(x)
        u = t ** lean
        r = min(1.0, abs(2 * u - 1))
        h = 1.0 - jitter * (0.5 + 0.5 * math.sin(k * 2.7 + seed))
        return amp * h * (1 - r * r) ** q
    return f


def ribbon(name, proj, R, spine, widths, off, part, rig, shade=0, across=3):
    """A flat decal strip along a 2D spine [(u metres round the body, s metres up the axis)] with a
    width per point, projected onto the body. Used for curling flame licks and paint drips."""
    pts = [Vector((u, s)) for u, s in spine]
    verts, faces = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        t.normalize()
        perp = Vector((-t.y, t.x))
        for k in range(across):
            f = -1 + 2 * k / (across - 1)
            q = p + perp * (f * widths[i] * 0.5)
            verts.append(tuple(proj(q.x / R, q.y, off)))
    for i in range(n - 1):
        for k in range(across - 1):
            a = i * across + k
            faces.append((a, a + 1, a + across + 1, a + across))
    return proj.orient(mesh_from(name, verts, faces, part=part, shade=shade, rig=rig))


def lick(u0, s0, H, W, curl, n=9, sway=0.0):
    """Teardrop flame lick: wide round base, S-curved spine, round tip curling sideways."""
    spine, ws = [], []
    norm = 0.725
    for i in range(n + 1):
        t = 1 - (1 - i / n) ** 1.45
        u = u0 + curl * (t ** 2.6) - curl * sway * math.sin(math.pi * t)
        s = s0 + H * t
        w = W * max(0.004, (1 - t)) ** 0.5 * (t + 0.35) ** 0.35 / norm
        spine.append((u, s))
        ws.append(max(0.003, w))
    return spine, ws


def drip(u0, s0, H, W, n=7):
    """Paint drip hanging down from s0: straight sides, round bulb end."""
    spine, ws = [], []
    for i in range(n + 1):
        t = 1 - (1 - i / n) ** 1.3
        e = max(0.0, (t - 0.62) / 0.38)
        w = W * (0.8 + 0.3 * min(1.0, t / 0.62)) * math.sqrt(max(0.0, 1 - e * e))
        spine.append((u0, s0 - H * t))
        ws.append(max(0.003, w))
    return spine, ws


def lobed_torus(name, c, Rx, Rz, rh, rv, lobes=0, pinch=0.0, nu=64, nv=12, part='primary', shade=0, rig='torso',
                y_fn=None, r_fn=None, paint=None):
    """Ring around the vertical axis through c (a=0 front). Cross-section ellipse rh (out) x rv (up),
    pinched at `lobes` seams (puffer collar)."""
    cx, cy, cz = c
    verts, faces = [], []
    for i in range(nu):
        a = 2 * math.pi * i / nu
        k = 1.0
        if lobes:
            f = (a * lobes / (2 * math.pi)) % 1.0
            k = 1.0 - pinch * (1 - math.sin(math.pi * f) ** 0.7)
        if r_fn:
            k *= r_fn(a)
        y = cy + (y_fn(a) if y_fn else 0.0)
        C = Vector((cx + Rx * math.sin(a), y, cz - Rz * math.cos(a)))
        out = Vector((math.sin(a) / Rx, 0, -math.cos(a) / Rz)).normalized()
        for j in range(nv):
            bb = 2 * math.pi * j / nv
            p = C + out * (math.cos(bb) * rh * k) + Vector((0, 1, 0)) * (math.sin(bb) * rv * k)
            verts.append(tuple(p))
    for i in range(nu):
        for j in range(nv):
            i2, j2 = (i + 1) % nu, (j + 1) % nv
            faces.append((i * nv + j, i * nv + j2, i2 * nv + j2, i2 * nv + j))
    obj = mesh_from(name, verts, faces, part=part, shade=shade, rig=rig, paint=paint)
    fix_normals(obj)
    return obj


def frame_from(normal, along):
    n = Vector(normal).normalized()
    t = Vector(along)
    t = (t - n * t.dot(n)).normalized()
    bb = n.cross(t).normalized()
    return n, t, bb


def puff_profile(f, depth):
    """Quilt roll radius factor over one band (f in 0..1): pinched seams, round full middle."""
    f = max(0.0, min(1.0, f))
    return 1.0 + depth * (math.sin(math.pi * f) ** 0.55 - 0.62)


QS = (0.0, 0.2, 0.5, 0.8)       # samples per quilt band (seam, rise, middle, fall)


def rr_frame(name, c, normal, up, w, h, bar, depth, n=12, m=4, part='dark', rig='foot', sq=3.0):
    """Solid rounded-rectangle buckle frame: a rounded cross-section (bar wide, depth deep) swept round
    a superellipse loop of outer size w x h, facing `normal`."""
    nrm, t_up, side = frame_from(normal, up)
    c = Vector(c)
    a, b = w / 2 - bar / 2, h / 2 - bar / 2
    verts, faces = [], []
    for i in range(n):
        ang = 2 * math.pi * (i + 0.5) / n
        cu, su = math.cos(ang), math.sin(ang)
        k = (abs(cu) ** sq + abs(su) ** sq) ** (1 / sq)
        px, py = a * cu / k, b * su / k
        P = c + side * px + t_up * py
        o = (side * (px / a ** 2) + t_up * (py / b ** 2)).normalized()
        for j in range(m):
            bb = 2 * math.pi * (j + 0.5) / m
            cb, sb = math.cos(bb), math.sin(bb)
            kk = (abs(cb) ** 3 + abs(sb) ** 3) ** (1 / 3)
            verts.append(tuple(P + o * (cb / kk * bar / 2) + nrm * (sb / kk * depth / 2)))
    for i in range(n):
        for j in range(m):
            i2, j2 = (i + 1) % n, (j + 1) % m
            faces.append((i * m + j, i * m + j2, i2 * m + j2, i2 * m + j))
    obj = mesh_from(name, verts, faces, part=part, rig=rig)
    fix_normals(obj)
    return obj


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
HCP = Vector((0, 1.72, 0.045))
HRP = (0.372, 0.325, 0.37)       # puffy hood radii (sheet: hood ~0.71 wide, top ~2.045)
HV = dict(kit.VISOR, el_lo=-0.52, el_hi=0.62, az_half=0.86, sq=2.5)
H_SEAMS = [1.47, 1.62, 1.77, 1.92]


def hood_point(az, el, grow=0.0):
    return helmet_point(az, el, grow, hc=HCP, hr=HRP)


def hood_normal(p):
    d = p - HCP
    return Vector((d.x / HRP[0] ** 2, d.y / HRP[1] ** 2, d.z / HRP[2] ** 2)).normalized()


def hood_shell():
    """Puffy orange hood: rows placed on the quilt seams so the horizontal rolls (sides/back) read crisp."""
    ys = []
    for i in range(len(H_SEAMS) - 1):
        for f in QS:
            ys.append(H_SEAMS[i] + f * (H_SEAMS[i + 1] - H_SEAMS[i]))
    ys += [1.92, 1.962, 1.997, 2.022]
    secs = []
    for y in ys:
        e = max(-1.0, min(1.0, (y - HCP.y) / HRP[1]))
        k = math.sqrt(max(0.0, 1 - e * e))
        secs.append({'c': (0, y, HCP.z), 'rx': HRP[0] * k, 'rz': HRP[2] * k, 'n': 2.0})
    sh = loft('hood', secs, seg=20, cap0=False, cap1=True, part='detail2', rig='head')

    def fn(p):
        if p.y >= H_SEAMS[-1] or p.y <= H_SEAMS[0]:
            return p
        i = max(j for j in range(len(H_SEAMS) - 1) if H_SEAMS[j] <= p.y + 1e-6)
        f = (p.y - H_SEAMS[i]) / (H_SEAMS[i + 1] - H_SEAMS[i])
        d = p - HCP
        e = max(-1.0, min(1.0, d.y / HRP[1]))
        rz = HRP[2] * math.sqrt(max(1e-4, 1 - e * e))
        w = smooth(-0.82, -0.5, d.z / rz)          # no quilting across the visor (front)
        k = puff_profile(f, 0.075 * w)
        return Vector((HCP.x + d.x * k, p.y, HCP.z + d.z * k))
    deform(sh, fn)
    return sh


def flat_visor():
    vis = visor_patch('visor', 0.014, v=HV, part='visor', rig='head', nu=10, nv=5)
    solidify(vis, 0.014)
    return vis


def cups():
    objs = []
    for s in (-1, 1):
        objs.append(ellipsoid(f'cup{s}', (s * 0.382, HCP.y - 0.015, HCP.z + 0.02), (0.055, 0.114, 0.114), seg=12, rings=7,
                              part='white', rig='head'))
    return objs


def collar():
    """Wide smooth quilted gold ring (12 vertical puffy ribs) over the chin and the bottom of the visor."""
    lobes = 12

    def paint(c, n):
        a = math.atan2(c.x, -(c.z - 0.02))
        f = (a * lobes / (2 * math.pi)) % 1.0
        return ('detail3', 0) if f < 0.13 or f > 0.87 else None
    return lobed_torus('hcollar', (0, 1.472, 0.018), 0.248, 0.262, 0.118, 0.128, lobes=lobes, pinch=0.12, nu=48, nv=8,
                       part='detail1', rig='head', paint=paint)


def _fprof(tt):
    a = 0.68 - 0.22 * smooth(0.55, 1.0, tt)          # rounder tip
    return max(0.0, 1 - tt) ** a * (tt + 0.28) ** 0.3


PROF_N = max(_fprof(i / 400) for i in range(400))


def flame3d(name, base, d, L, R, curl, out, flat=0.78, nphi=12, layers=('secondary', 'tertiary', 'trim'),
            t_rows=(-0.12, 0.1, 0.32, 0.53, 0.72, 0.88), shells=((0.33, 0.005, 3, 0.11), (0.62, 0.009, 3, 0.09)),
            wave_n=4, ph=0.0, nphi_shell=None):
    """One soft teardrop flame (round tip, base ~0.55 of its height wide) whose spine sweeps along `curl`.
    Coloured by stacked offset shells: body (layers[0]); a shell over the top from t0 (+grow) with a
    wavy lower edge (layers[1]); a tip shell (layers[2])."""
    base, d, curl, out = Vector(base), Vector(d).normalized(), Vector(curl), Vector(out).normalized()

    def spine(t):
        return base + d * (L * t) + curl * (max(t, 0.0) ** 2)

    def tangent(t):
        return (d * L + curl * (2 * max(t, 0.0))).normalized()

    def prof(t):
        # teardrop: widest ~30% up, round (not pointed) tip
        return _fprof(max(t, 0.0)) / PROF_N

    def S(t, phi):
        c = spine(t)
        T = tangent(t)
        side = T.cross(out)
        if side.length < 1e-5:
            side = T.cross(Vector((1, 0, 0)))
        side.normalize()
        nr = side.cross(T).normalized()
        r = R * prof(t)
        return c + side * (math.cos(phi) * r) + nr * (math.sin(phi) * r * flat)

    def N(t, phi):
        if t >= 0.999:
            return tangent(1.0)
        e = 1e-3
        dt = S(min(1.0, t + e), phi) - S(t - e, phi)
        dp = S(t, phi + e) - S(t, phi - e)
        n = dp.cross(dt)
        if n.length < 1e-9:
            return tangent(t)
        n.normalize()
        if n.dot(S(t, phi) - spine(t)) < 0:
            n = -n
        return n

    def surface(nm, t_of, rows, grow, part, nph):
        verts, faces = [], []
        for j, s in enumerate(rows):
            for i in range(nph):
                phi = 2 * math.pi * i / nph
                t = t_of(s, phi)
                verts.append(tuple(S(t, phi) + N(t, phi) * grow))
        tip = spine(1.0) + tangent(1.0) * grow
        verts.append(tuple(tip))
        pole = len(verts) - 1
        R_ = len(rows)
        for j in range(R_ - 1):
            for i in range(nph):
                i2 = (i + 1) % nph
                faces.append((j * nph + i, j * nph + i2, (j + 1) * nph + i2, (j + 1) * nph + i))
        for i in range(nph):
            faces.append(((R_ - 1) * nph + i, (R_ - 1) * nph + (i + 1) % nph, pole))
        o = mesh_from(nm, verts, faces, part=part, rig='head')
        fix_normals(o)
        return o
    objs = [surface(name, lambda s, phi: s, list(t_rows), 0.0, layers[0], nphi)]
    for k, (t0, grow, nrows, amp) in enumerate(shells):
        def t_of(s, phi, t0=t0, amp=amp, k=k):
            # scalloped lower edge: round lobes hanging down, pinched cusps between them
            lo = t0 - amp * (abs(math.sin(0.5 * wave_n * phi + ph + k * 0.9)) ** 0.7 - 0.5)
            return lo + (1 - lo) * (1 - (1 - s) ** 1.35)
        rows = [j / nrows * 0.9 for j in range(nrows)] + [0.96]
        objs.append(surface(f'{name}_s{k}', t_of, rows, grow, layers[k + 1], nphi_shell or nphi))
    return objs


def flame_crown():
    objs = []
    up = Vector((0, 1, 0))
    back = Vector((0, 0, 1))
    # (az, el, length, radius, tilt-out, curl side)
    spec = [(0.0, 1.12, 0.33, 0.13, 0.0, 1),
            (0.98, 0.86, 0.255, 0.104, 0.22, -1), (-0.98, 0.86, 0.255, 0.104, 0.22, 1),
            (1.72, 0.45, 0.24, 0.085, 0.32, -1), (-1.72, 0.45, 0.24, 0.085, 0.32, 1)]
    for i, (az, el, L, r, tilt, cs) in enumerate(spec):
        p = hood_point(az, el, -0.04)
        nrm = hood_normal(p)
        radial = Vector((math.sin(az), 0, -math.cos(az)))          # flames are wide along the crown ring
        d = (up + nrm * tilt + back * 0.2).normalized()            # leaning back ~11 deg (+ curl)
        side = Vector((math.cos(az), 0, math.sin(az)))
        curl = side * (0.08 * cs) + back * 0.035
        objs += flame3d(f'fl{i}', p, d, L, r, curl, radial, ph=i * 1.3, nphi=14, nphi_shell=16)
    # small back nubs (cheaper: body + yellow tip)
    for i, az in enumerate((2.5, -2.5)):
        p = hood_point(az, 0.85, -0.04)
        nrm = hood_normal(p)
        radial = Vector((math.sin(az), 0, -math.cos(az)))
        d = (up + nrm * 0.35).normalized()
        objs += flame3d(f'nub{i}', p, d, 0.21, 0.088, nrm * 0.03, radial, nphi=10,
                        t_rows=(-0.1, 0.15, 0.4, 0.62, 0.82), shells=((0.5, 0.007, 3, 0.07),),
                        layers=('secondary', 'trim'), ph=i)
    return objs


def build_head():
    new_scene()
    kit.HR, kit.HC = HRP, HCP
    try:
        objs = [hood_shell(), flat_visor(), collar()]
        objs += flame_crown()
        objs += cups()
        return finish_head(objs, f'toy_head_{NAME}', eyes='pill', eye_colour=EYE, v=HV,
                           palette={'detail2': ORANGE, 'secondary': RED, 'tertiary': FLAME_OR, 'trim': YELLOW,
                                    'detail1': GOLD, 'detail3': GOLD_D, 'white': CUP, 'dark': '#2a2c31',
                                    'visor': VISOR, 'glow': EYE})
    finally:
        kit.HR, kit.HC = HR0, HC0


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
T_HEM = 0.735
T_KEYS = [  # y, rx, rz, n   (the smooth jacket body before quilting)
    (T_HEM, 0.305, 0.236, 2.5),
    (0.88, 0.318, 0.244, 2.5),
    (1.1, 0.284, 0.228, 2.5),
    (1.2, 0.272, 0.21, 2.4),
    (1.27, 0.22, 0.18, 2.2),
    (1.32, 0.16, 0.14, 2.0),
    (1.36, 0.12, 0.11, 2.0),
]
ROLL_TOP = 1.0        # the big smooth lower roll that carries the flames
RED_TOP = 0.835        # the solid red part of the bottom roll


def _key_at(keys, y):
    ys = [k[0] for k in keys]
    if y <= ys[0]:
        return keys[0][1:]
    if y >= ys[-1]:
        return keys[-1][1:]
    j = max(k for k in range(len(keys) - 1) if ys[k] <= y)
    f = (y - ys[j]) / (ys[j + 1] - ys[j])
    f = f * f * (3 - 2 * f)
    return tuple(keys[j][i] + (keys[j + 1][i] - keys[j][i]) * f for i in (1, 2, 3))


def puffer_torso():
    """Jacket body: one big smooth lower roll (red bottom + flame zone) + three quilt rolls up to the shoulders."""
    secs = []

    def add(y, k):
        rx, rz, n = _key_at(T_KEYS, y)
        secs.append({'c': (0, y, 0.0), 'rx': rx * k, 'rz': rz * k, 'n': n})
    for y, k in [(T_HEM, 0.86), (T_HEM + 0.018, 0.95), (T_HEM + 0.055, 1.0), (RED_TOP - 0.03, 1.02), (RED_TOP, 1.025),
                 (0.9, 1.02), (0.95, 1.0), (0.98, 0.975)]:
        add(y, k)
    pitch = (1.26 - ROLL_TOP) / 3
    for i in range(3):
        for f in QS:
            add(ROLL_TOP + (i + f) * pitch, puff_profile(f, 0.12) if (i, f) != (0, 0.0) else 0.95)
    add(1.26, 0.95)
    add(1.32, 1.0)
    add(1.36, 1.0)
    return loft('torso', secs, seg=18, cap0=True, cap1=False, part='primary', rig='torso',
                paint=lambda c, n: ('secondary', 0) if c.y < RED_TOP - 0.005 else None)


def puffer_sleeve(s, r=0.126, bands=5):
    sh, el, wr = J['shoulder' + s], J['elbow' + s], J['wrist' + s]
    inward = Vector((0.08 if s == 'L' else -0.08, 0.03, 0))
    a = sh + inward
    b = wr + (wr - el).normalized() * 0.0
    poly = [a, el, b]
    seg = [(poly[1] - poly[0]).length, (poly[2] - poly[1]).length]
    L = sum(seg)

    def at(dist):
        if dist <= seg[0]:
            return poly[0].lerp(poly[1], dist / seg[0])
        return poly[1].lerp(poly[2], min(1.0, (dist - seg[0]) / seg[1]))
    pts, radii = [], []
    pitch = L / bands
    for i in range(bands):
        for f in QS:
            dist = (i + f) * pitch
            rr = r * (1.0 - 0.06 * dist / L) * puff_profile(f, 0.2)
            if i == 0 and f < 0.3:
                rr = r * 0.95
            pts.append(at(dist))
            radii.append(rr)
    pts.append(at(L))
    radii.append(r * 0.86)
    return tube('sleeve' + s, [tuple(p) for p in pts], radii, seg=9, cap0=True, cap1=True, part='primary', rig='arm')


def jacket_collar():
    objs = []
    objs.append(lobed_torus('jcollar', (0, 1.35, 0.025), 0.16, 0.14, 0.08, 0.072, nu=20, nv=7, part='primary', rig='torso',
                            y_fn=lambda a: 0.035 * (1 - math.cos(a)) * 0.5))
    hood = loft('hood', [
        {'c': (0, 1.16, 0.14), 'rx': 0.13, 'rz': 0.05},
        {'c': (0, 1.24, 0.18), 'rx': 0.21, 'rz': 0.085},
        {'c': (0, 1.33, 0.18), 'rx': 0.23, 'rz': 0.095},
        {'c': (0, 1.41, 0.14), 'rx': 0.2, 'rz': 0.08},
        {'c': (0, 1.45, 0.09), 'rx': 0.14, 'rz': 0.05},
    ], seg=8, part='primary', shade=-1, rig='torso')
    subsurf(hood, 1)
    objs.append(hood)
    return objs


HARN_Y = 1.19
HARN_H = 0.064


def harness(torso):
    objs = []
    pj = Proj([torso], (0, 0.6, 0), (0, 1.5, 0))
    objs.append(band('hstrap', pj, lambda th: HARN_Y - 0.6 - HARN_H / 2, lambda th: HARN_Y - 0.6 + HARN_H / 2, nu=26, nv=2,
                     offset=0.004, thick=0.016, part='white', rig='torso'))
    # shoulder straps: straight down the chest into the chest strap, over the shoulders, down the back
    for s in (-1, 1):
        xc = s * 0.118
        ps = Proj([torso], (xc - 0.5, HARN_Y - 0.01, 0.0), (xc + 0.5, HARN_Y - 0.01, 0.0), reach=0.6)
        w = 0.064
        objs.append(band(f'sstrap{s}', ps, lambda th: 0.5 - w / 2, lambda th: 0.5 + w / 2,
                         th0=0.0, th1=math.pi + 0.25, nu=14, nv=1, offset=0.009, thick=0.018, part='white', rig='torso'))
    # big black side-release buckle at the sternum
    bz = min(pj(0.0, HARN_Y - 0.6 + dy, 0.0).z for dy in (-0.06, -0.03, 0.0, 0.03, 0.06)) - 0.022
    objs.append(rr_frame('buckle', (0, HARN_Y, bz), (0, 0, -1), (0, 1, 0), 0.17, 0.105, 0.03, 0.03, n=16, m=4, rig='torso'))
    objs.append(rbox('buckle_bar', (0, HARN_Y, bz), (0.034, 0.07, 0.024), bevel=0.008, segs=1, part='dark', rig='torso'))
    objs.append(rbox('buckle_fill', (0, HARN_Y, bz + 0.008), (0.15, 0.085, 0.012), bevel=0.004, segs=1, part='dark', shade=-1, rig='torso'))
    return objs


def mitten(s, part='detail1'):
    """Big rounded mitten: one fat capsule for the fingers + a thumb angled forward ~35 deg."""
    el, w = J['elbow' + s], J['wrist' + s]
    d = (w - el).normalized()
    fwd = Vector((0, 0, -1))
    inward = Vector((1 if s == 'L' else -1, 0, 0))
    side = d.cross(fwd).normalized()
    if side.dot(inward) < 0:
        side = -side
    objs = []
    a = w - d * 0.035
    pts = [a + d * (0.17 * k / 6) for k in range(7)]
    prof = [0.078, 0.092, 0.1, 0.1, 0.094, 0.078, 0.04]
    # flattened across the palm (side) so it reads as a mitten, broad from the front
    objs.append(tube(f'mitt{s}', [tuple(p) for p in pts], [(r * 0.86, r * 1.06) for r in prof], seg=12, cap0=True, cap1=True,
                     part=part, rig='hand', up=tuple(side)))
    tb = a + d * 0.06 + fwd * 0.07
    tdir = (fwd * math.cos(math.radians(35)) + d * math.sin(math.radians(35))).normalized()
    tpts = [tb - tdir * 0.02, tb + tdir * 0.03, tb + tdir * 0.07, tb + tdir * 0.085]
    objs.append(tube(f'thumb{s}', [tuple(p) for p in tpts], [0.036, 0.038, 0.03, 0.012], seg=9, part=part, rig='hand'))
    # cuff ring of the mitten
    objs.append(tube(f'mcuff{s}', [tuple(w - d * 0.05), tuple(w - d * 0.0)], [0.094, 0.09], seg=12, cap0=False, cap1=False,
                     part=part, shade=-1, rig='hand'))
    return objs


def jacket_flames(torso):
    """Solid red bottom roll with a wavy top, a wavy orange flame base and ~10 rounded curling orange
    licks with yellow rims rising out of it."""
    objs = []
    a, b = (0, 0.6, 0), (0, 1.5, 0)
    pj = Proj([torso], a, b)
    y0 = 0.6
    R = 0.29
    # red wavy top edge (sits on top of the orange base)
    objs += band_parts('red_wave', pj, lambda th: RED_TOP - 0.018 - y0,
                       lambda th: RED_TOP - y0 + 0.012 + round_flames(10, 0.03, phase=0.35, jitter=0.2)(th),
                       parts=2, nu=80, nv=1, offset=0.012, part='secondary', rig='torso')
    # orange flame base + yellow rim under it
    objs += band_parts('fl_rim', pj, lambda th: RED_TOP - 0.015 - y0, lambda th: RED_TOP - y0 + 0.062, parts=2, nu=40, nv=1,
                       offset=0.005, part='trim', rig='torso')
    n = 11
    heights = [0.13, 0.105, 0.135, 0.11, 0.125, 0.1, 0.135, 0.105, 0.13, 0.11, 0.12]
    for i in range(n):
        th = -math.pi + 2 * math.pi * (i + 0.5) / n
        u0 = th * R
        H = heights[i]
        cs = 1 if i % 2 else -1
        s0 = RED_TOP - y0 + 0.012
        sp, ws = lick(u0, s0, H, 0.14, 0.06, n=7)
        objs.append(ribbon(f'lick{i}', pj, R, sp, ws, 0.009, 'tertiary', 'torso', across=4))
        sp2, ws2 = lick(u0 - 0.003, s0, H + 0.022, 0.168, 0.062, n=7)
        objs.append(ribbon(f'lickr{i}', pj, R, sp2, ws2, 0.006, 'trim', 'torso', across=4))
    return objs


def build_top():
    new_scene()
    torso = puffer_torso()
    objs = [torso]
    objs += jacket_collar()
    objs += [puffer_sleeve('L'), puffer_sleeve('R')]
    objs += jacket_flames(torso)
    objs += harness(torso)
    objs += mitten('L') + mitten('R')
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}',
                    palette={'primary': GOLD, 'secondary': RED, 'tertiary': FLAME_OR, 'trim': YELLOW,
                             'white': STRAP_C, 'dark': BLACK, 'detail1': MITT})


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
P_LOBES = [0.765, 0.625, 0.52, 0.4]      # seams of the 4 puffy rolls per leg (top -> bottom)
P_RED = 0.52 
WAIST_Y = 0.7                                    # yellow waistband above this                                   # the bottom roll is solid red


def puffy_leg(s):
    """4 stacked bulging rolls (widening toward the red bottom roll, which sits on the boot cuff),
    then a slim section that tucks into the moon boot."""
    hip, knee, ank = J['hip' + s], J['knee' + s], J['ankle' + s]
    sx = -1 if s == 'L' else 1

    def cx(y):
        # leg centre line: hip -> knee -> ankle
        if y >= knee.y:
            f = (y - knee.y) / (hip.y - knee.y)
            return knee.x + (hip.x - knee.x) * f
        f = (knee.y - y) / (knee.y - ank.y)
        return knee.x + (ank.x - knee.x) * f
    env = [0.16, 0.172, 0.184]
    pts, radii = [], []
    # narrow above the hem (tucked under the hoodie / jacket), then the 4 rolls
    for y, r in ((0.9, 0.09), (0.85, 0.1), (0.8, 0.112)):
        pts.append((cx(y), y, 0.0)); radii.append(r)
    for i in range(3):
        y0, y1 = P_LOBES[i], P_LOBES[i + 1]
        for f in (0.0, 0.15, 0.35, 0.55, 0.78):
            y = y0 + (y1 - y0) * f
            pts.append((cx(y), y, 0.0))
            radii.append(env[i] * puff_profile(f, 0.16))
    pts.append((cx(0.4), 0.4, 0.0)); radii.append(env[2] * 0.78)
    # slim section that tucks into the moon boot shaft (hidden there; reads as a tucked cuff on short boots)
    pts.append((cx(0.385), 0.385, 0.0)); radii.append(0.112)
    pts.append((cx(0.365), 0.365, 0.0)); radii.append(0.104)
    pts.append((cx(0.3), 0.3, 0.0)); radii.append(0.102)
    pts.append((cx(0.24), 0.24, 0.0)); radii.append(0.094)
    pts.append((cx(0.2), 0.2, 0.0)); radii.append(0.088)
    return tube('leg' + s, pts, [(q, q * 1.04) for q in radii], seg=14, cap0=True, cap1=True,
                part='primary', rig='leg', up=(1, 0, 0),
                paint=lambda c, n: ('secondary', 0) if P_LOBES[-1] - 0.025 < c.y < P_RED - 0.004 else (('detail1', 0) if c.y > WAIST_Y else None))


def build_bottom():
    new_scene()
    # pelvis: stays inside the hoodie / jacket hem above ~0.76 (no poking through), widens below it
    pel = loft('pelvis', [
        {'c': (0, 0.64, 0.0), 'rx': 0.2, 'rz': 0.15, 'n': 2.3},
        {'c': (0, 0.7, 0.0), 'rx': 0.27, 'rz': 0.2, 'n': 2.3},
        {'c': (0, 0.75, 0.0), 'rx': 0.262, 'rz': 0.19, 'n': 2.3},
        {'c': (0, 0.8, 0.0), 'rx': 0.232, 'rz': 0.165, 'n': 2.3},
        {'c': (0, 0.95, 0.0), 'rx': 0.2, 'rz': 0.14, 'n': 2.3},
    ], seg=20, cap0=True, cap1=True, part='primary', rig='pelvis', paint=lambda c, n: ('detail1', 0) if c.y > WAIST_Y - 0.01 else None)
    legs = [puffy_leg('L'), puffy_leg('R')]
    objs = [pel] + legs
    # rounded drips hanging from the yellow waistband (kept on the smooth lower half of the top roll)
    pw = Proj([pel] + legs, (0, 0.4, 0), (0, 1.2, 0), reach=0.8)
    R = 0.3
    lens = [0.06, 0.04, 0.065, 0.045, 0.06, 0.06, 0.04, 0.065, 0.045, 0.06]
    ths = [0.42, 0.85, 1.3, 1.85, 2.4, -0.42, -0.85, -1.3, -1.85, -2.4]
    for i, (th, ln) in enumerate(zip(ths, lens)):
        sp, ws = drip(th * R, WAIST_Y + 0.008 - 0.4, ln, 0.07)
        objs.append(ribbon(f'drip{i}', pw, R, sp, ws, 0.006, 'detail1', 'leg', across=4))
    # red flame tongues rising from the red bottom roll of each leg (yellow rim under, orange inner tongues)
    for s, leg in zip(('L', 'R'), legs):
        ank, knee = J['ankle' + s], J['knee' + s]
        la, lb = (ank.x, 0.2, 0.0), (knee.x, 0.8, 0.0)
        pl = Proj([leg], la, lb, reach=0.5)
        ph = 0.15 if s == 'R' else -0.15
        base = P_RED - 0.2 - 0.025
        red = bells(6, 0.095, phase=ph, lean=0.8, jitter=0.3, q=1.3)
        rim = bells(6, 0.115, phase=ph, lean=0.8, jitter=0.3, q=1.0)
        objs += band_parts('tgr' + s, pl, lambda th: base, lambda th: base + 0.018 + rim(th), parts=2, nu=36, nv=3,
                           offset=0.005, part='trim', rig='leg')
        objs += band_parts('tg' + s, pl, lambda th: base - 0.005, lambda th: base + 0.012 + red(th), parts=2, nu=36, nv=4,
                           offset=0.009, part='secondary', rig='leg')
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}',
                    palette={'primary': ORANGE, 'secondary': RED, 'tertiary': FLAME_OR, 'trim': YELLOW, 'detail1': YELLOW})


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
# boot sheet (boot height 0.47): sole 0.063 tall, toe dome to ~0.15, lower strap ~0.16-0.22,
# upper strap ~0.247-0.298, flame band ~0.3-0.38, cuff roll ~0.4-0.47; width ~0.25, length ~0.37.
M_TOP = 0.47
SOLE_H = 0.064
SOLE_RX, SOLE_RZ = 0.134, 0.192
SH_RX, SH_RZ = 0.112, 0.12
SH_Z = 0.0                      # shaft centre z (ankle); sole/toe run forward of it
SOLE_Z = SH_Z - (SOLE_RZ - SH_RZ) - 0.004
SH_ROLLS = [0.165, 0.238, 0.31, 0.405]


def ring_strap(name, proj, y_fn, hh, t, n=16, off=0.004, part='tertiary', rig='foot'):
    """Flat wide strap hugging the shaft: a rounded-rectangle section (hh tall, t thick) swept round."""
    verts, faces = [], []
    for i in range(n):
        th = 2 * math.pi * i / n
        y = y_fn(th)
        o = proj.dir(th)
        # sit on the fullest part of the shaft under the strap (rolls bulge under its edges)
        rad = max((proj(th, y + dy, 0.0) - (proj.a + proj.ax * (y + dy))).dot(o) for dy in (-hh / 2, -hh / 4, 0.0, hh / 4, hh / 2))
        p = proj.a + proj.ax * y + o * (rad + off + t / 2)
        up = Vector((0, 1, 0))
        for (a, b) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            verts.append(tuple(p + o * (a * t / 2) + up * (b * hh / 2)))
    for i in range(n):
        i2 = (i + 1) % n
        for j in range(4):
            j2 = (j + 1) % 4
            faces.append((i * 4 + j, i * 4 + j2, i2 * 4 + j2, i2 * 4 + j))
    o = mesh_from(name, verts, faces, part=part, rig=rig)
    fix_normals(o)
    return o


def moon_boot(s):
    x = boot_x(s)
    rig = 'knee' + s
    objs = []
    # fat rounded sole slab (sticks out ~8% past the shaft/toe all round)
    sole = loft('sole' + s, [
        {'c': (x, 0.0, SOLE_Z), 'rx': SOLE_RX - 0.02, 'rz': SOLE_RZ - 0.02, 'n': 2.3},
        {'c': (x, 0.018, SOLE_Z), 'rx': SOLE_RX, 'rz': SOLE_RZ, 'n': 2.3},
        {'c': (x, SOLE_H - 0.016, SOLE_Z), 'rx': SOLE_RX, 'rz': SOLE_RZ, 'n': 2.3},
        {'c': (x, SOLE_H, SOLE_Z), 'rx': SOLE_RX - 0.018, 'rz': SOLE_RZ - 0.018, 'n': 2.3},
    ], seg=14, cap0=True, cap1=True, part='white', shade=0, rig=rig)
    objs.append(sole)
    # one loft: forward toe dome at the bottom (side view: round toe cap, crease above it),
    # then 3 puffy quilt rolls up to the cuff
    secs = [  # y, centre dz, rx, rz
        (SOLE_H - 0.012, SOLE_Z - SH_Z + 0.004, SOLE_RX - 0.022, SOLE_RZ - 0.024),
        (SOLE_H + 0.035, SOLE_Z - SH_Z + 0.006, SOLE_RX - 0.014, SOLE_RZ - 0.02),
        (0.135, SOLE_Z - SH_Z + 0.03, SH_RX + 0.004, SOLE_RZ - 0.05),
        (SH_ROLLS[0], -0.006, SH_RX * 0.93, SH_RZ * 0.95),
    ]
    for i in range(3):
        for f in (0.32, 0.68, 1.0):
            k = puff_profile(f % 1.0, 0.14) if f < 1.0 else 0.92
            if i == 2:          # the flame-band zone is a straight drum (flames lie flat on it)
                k = 1.0 if f < 1.0 else 0.94
            secs.append((SH_ROLLS[i] + f * (SH_ROLLS[i + 1] - SH_ROLLS[i]), 0.0, SH_RX * k, SH_RZ * k))
    sh = loft('boot' + s, [{'c': (x, y, SH_Z + dz), 'rx': rx, 'rz': rz, 'n': 2.15} for y, dz, rx, rz in secs],
              seg=14, cap0=False, cap1=True, part='white', rig=rig,
              paint=lambda c, n: ('dark', 0) if n.y > 0.85 and c.y > SH_ROLLS[-1] - 0.01 else None)
    objs.append(sh)
    # rolled cuff
    objs.append(lobed_torus('cuff' + s, (x, M_TOP - 0.036, SH_Z), SH_RX - 0.02, SH_RZ - 0.02, 0.036, 0.037, nu=12, nv=8,
                            part='white', rig=rig))
    pb = Proj([sh], (x, 0.0, SH_Z), (x, 0.6, SH_Z), reach=0.4)
    # red band whose top edge is rounded flame scallops; yellow flame tongues inlaid/peeking above it
    objs.append(band('bfl_y' + s, pb, lambda th: 0.3, lambda th: 0.343 + round_flames(5, 0.042, phase=0.1, lean=0.85, jitter=0.1)(th),
                     nu=36, nv=1, offset=0.005, part='detail1', rig=rig))
    objs.append(band('bfl_r' + s, pb, lambda th: 0.298, lambda th: 0.318 + round_flames(5, 0.035, phase=0.1, lean=0.85, jitter=0.1)(th),
                     nu=36, nv=1, offset=0.009, part='secondary', rig=rig))
    # two flat wide orange straps (the lower one tilts down toward the back) + solid black buckles on the front
    for k, (yc, tilt) in enumerate([(0.272, 0.0), (0.19, -0.06)]):
        hh, t = 0.058, 0.013
        yf = (lambda th, yc=yc, tilt=tilt: yc + tilt * (1 - math.cos(th)) / 2)
        objs.append(ring_strap(f'strap{s}{k}', pb, yf, hh, t, n=16, off=-0.004, rig=rig))
        f = pb(0.0, yc, 0.026)
        objs.append(rr_frame(f'buck{s}{k}', f, (0, 0, -1), (0, 1, 0), 0.088, 0.078, 0.016, 0.016, n=14, m=4, rig=rig, sq=5.0))
    return objs


def build_feet():
    new_scene()
    objs = moon_boot('L') + moon_boot('R')
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}',
                    palette={'white': CREAM, 'tertiary': '#ff7414', 'secondary': '#ff4626', 'detail1': YELLOW, 'dark': BLACK})


if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
