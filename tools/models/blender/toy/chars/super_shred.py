"""Super Shred toy rider (caped superhero): helmet, top, bottom, boots from the super_shred_*.png sheets.

Helmet: royal-blue shell, one wide yellow stripe over the top (forehead -> back), red mask band framing
the visor, yellow lightning bolt on the forehead, blue ear cups each with a white three-feather wing
sweeping back (hero shape), white pill eyes.
Top: blue suit top, red disc + yellow bolt chest emblem, gold collar clasp, a long stiff red cape from
the shoulders to about knee height with a flared rounded hem, a bunched red collar, big red sleeve
cuffs, chunky yellow gloves.
Bottom: blue puffy pants under long puffy red shorts with rolled cuffs, yellow belt with a big round buckle.
Boots: tall chunky red boots with a flared V-cut cuff on a thick yellow sole.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/super_shred.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
import bmesh
from mathutils import Vector
from lib import B, G, superellipse
import lib

# softer baked AO than the lib default (0.85): the sheet is a clean soft-lit vinyl toy, and strong AO
# crushed the saturated colours and dirtied the white wing crevices
_bake_ao = lib.bake_ao


def _soft_ao(obj, samples=48, distance=0.1, strength=0.85):
    r = _bake_ao(obj, samples=samples, distance=distance, strength=0.5)
    # the white wing feathers stay clean bright white (no occlusion between the feathers)
    me = obj.data
    uv = me.uv_layers['UVMap']
    ca = me.color_attributes['Col']
    # white feathers and the bright yellow parts (stripe, bolt, gloves, belt, soles) stay clean and bright:
    # AO on the yellow turned it ochre/mustard next to the sheet's clean saturated yellow
    clean = {lib.PARTS.index('white'): 0.25, lib.PARTS.index('tertiary'): 0.2, lib.PARTS.index('trim'): 0.4,
             lib.PARTS.index('detail3'): 0.4}
    for poly in me.polygons:
        for li in poly.loop_indices:
            f = clean.get(int((1.0 - uv.data[li].uv[1]) * lib.GRID_H))
            if f is not None:
                k = ca.data[li].color[0]
                k = 1.0 - (1.0 - k) * f
                ca.data[li].color = (k, k, k, 1.0)
    return r


lib.bake_ao = _soft_ao

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'super_shred'

# Albedos are pre-compensated for the preview/game lighting + ACES tonemap (which crushes saturated
# colours): these render as the sheet's royal blue (#2E52D6-ish), coral red (#DB4436) and gold (#F7B81E).
BLUE = '#4767f0'
RED = '#fd4b41'
YELLOW = '#ffba00'   # bright clean warm yellow (sheet #FCC222); AO mostly skipped on it
GOLD = '#f5a800'
RED_MASK = '#ff5444'   # the forward-facing mask band sits in less light: a touch lighter to read coral
WHITE = '#ffffff'
VISOR = '#07090d'
DARK = '#1e2024'


# ---------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------
def decal(name, poly, to3d, thick=0.012, cuts=1, outward=None, **kw):
    """Flat raised graphic: 2D polygon `poly` (may be concave) triangulated, mapped with
    to3d(x, y) -> game point (on/over a surface), then solidified outward by `thick`."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0.0)) for x, y in poly]
    f = bm.faces.new(vs)
    bmesh.ops.triangulate(bm, faces=[f])
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.index_update()
    verts = [tuple(to3d(v.co.x, v.co.y)) for v in bm.verts]
    faces = [tuple(v.index for v in fc.verts) for fc in bm.faces]
    bm.free()
    obj = mesh_from(name, verts, faces, smooth_shade=False, **kw)
    me = obj.data
    if outward is not None:
        tot = Vector((0, 0, 0))
        for p in me.polygons:
            tot += G(p.normal) * p.area
        if tot.dot(Vector(outward)) < 0:
            me.flip_normals()
    solidify(obj, thick)
    return obj


# lightning bolt outline (x right, y up), about 2 units tall
# as seen from the FRONT (viewer x right = rider's left = game -X): wide top bar, tip at the lower left
BOLT = [(-0.25, 0.875), (0.6, 0.875), (0.15, 0.125), (0.5, 0.125), (-0.5, -1.06), (-0.19, -0.19), (-0.56, -0.19)]


def bezier(p0, p1, p2, t):
    p0, p1, p2 = Vector(p0), Vector(p1), Vector(p2)
    return p0 * (1 - t) ** 2 + p1 * 2 * (1 - t) * t + p2 * t * t


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
V = dict(kit.VISOR, el_lo=-0.7, el_hi=0.27, az_half=0.8)
# the hero helmet is a little bigger than the base shell (sheet): grow ~7%, mostly upward
HC = Vector(J['head']) + Vector((0, 0.02, 0))
HR = (0.342, 0.32, 0.336)
kit.HC, kit.HR = HC, HR


def mask_band(inner=1.03, outer=1.47, grow=0.012, thick=0.021, n=36, rings=2):
    """Red mask framing the visor: a superellipse annulus hugging the shell, solidified."""
    v = V
    mid = (v['el_lo'] + v['el_hi']) / 2
    half = (v['el_hi'] - v['el_lo']) / 2
    sq = v['sq']
    verts, faces = [], []
    for j in range(rings + 1):
        sc = inner + (outer - inner) * j / rings
        for i in range(n):
            a = 2 * math.pi * i / n
            u, w = math.cos(a), math.sin(a)
            k = (abs(u) ** sq + abs(w) ** sq) ** (1 / sq)
            u, w = u / k, w / k
            # band a little wider at the bottom (chin) like the sheet
            scu = 1 + (sc - 1) * 0.55
            scw = sc + (0.11 if w < 0 else 0.0) * (j / rings)
            verts.append(tuple(helmet_point(u * v['az_half'] * scu, mid + w * half * scw, grow)))
    for j in range(rings):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    obj = mesh_from('mask', verts, faces, part='detail3', rig='head')
    me = obj.data
    c = G(me.polygons[0].center)
    nn = G(me.polygons[0].normal)
    if nn.dot(c - HC) < 0:
        me.flip_normals()
    solidify(obj, thick)
    return obj


def head_stripe(width=0.2, th0=1.2, th1=math.pi + 1.3, nu=24, grow=0.0026):
    """Wide yellow stripe over the top (forehead -> back of the neck): an analytic band on the shell
    with short side walls sunk into it (no solidify, stays under the decimation threshold)."""
    k = width / 2 / HR[0]

    def P(th, w, g):
        u = Vector((w * k, math.sin(th), -math.cos(th))).normalized()
        p = Vector((HC.x + u.x * HR[0], HC.y + u.y * HR[1], HC.z + u.z * HR[2]))
        n = Vector(((p.x - HC.x) / HR[0] ** 2, (p.y - HC.y) / HR[1] ** 2, (p.z - HC.z) / HR[2] ** 2)).normalized()
        return p + n * g
    # flush band, edges rounded down into the shell (no raised flange to rim-light in side view)
    prof = [(-1, -0.004), (-0.93, grow), (-0.46, grow), (0, grow), (0.46, grow), (0.93, grow), (1, -0.004)]
    verts, faces = [], []
    for i in range(nu + 1):
        th = th0 + (th1 - th0) * i / nu
        for w, g in prof:
            verts.append(tuple(P(th, w, g)))
    W = len(prof)
    for i in range(nu):
        for j in range(W - 1):
            a0 = i * W + j
            faces.append((a0, a0 + 1, a0 + W + 1, a0 + W))
    faces.append(tuple(range(W)))
    faces.append(tuple(reversed(range(nu * W, nu * W + W))))
    obj = mesh_from('stripe', verts, faces, part='tertiary', rig='head')
    fix_normals(obj)
    return obj


def front_on_shell(X, Y, grow):
    """Point on the helmet ellipsoid seen from the front at game (X, Y), pushed out along its normal."""
    dx, dy = (X - HC.x) / HR[0], (Y - HC.y) / HR[1]
    k = max(0.0, 1 - dx * dx - dy * dy)
    p = Vector((X, Y, HC.z - HR[2] * math.sqrt(k)))
    n = Vector(((p.x - HC.x) / HR[0] ** 2, (p.y - HC.y) / HR[1] ** 2, (p.z - HC.z) / HR[2] ** 2)).normalized()
    return p + n * grow


# forehead bolt measured off the helmet sheet front view: (viewer x right, y up) in metres from the
# helmet centre. Tall, leaning: wide top bar just under the crown, tip on the red mask band.
HBOLT = [(-0.052, 0.29), (0.082, 0.284), (0.047, 0.243), (0.128, 0.226), (-0.032, 0.062), (-0.017, 0.180), (-0.110, 0.190)]


def head_bolt():
    """Big yellow bolt on the forehead, from just under the crown down over the red mask band."""
    def to3d(x, y):
        x, y = x * HR[0] / 0.332, y * HR[1] / 0.31     # HBOLT was measured on a 0.332 x 0.31 shell
        Y = HC.y + y
        # ride up over the raised mask band at the bottom
        g = 0.003 + 0.03 * smooth(0.17, 0.142, y)
        return front_on_shell(HC.x - x, Y, g)
    return decal('hbolt', HBOLT, to3d, thick=0.016, cuts=3, outward=(0, 0.5, -1), part='tertiary', rig='head')


def feather(name, root, d0, up, length, width, thick, curl, n=9, seg=10):
    """Soft rounded capsule feather: a flattened tube along a gently up-curving spine in the wing plane,
    with a half-round tip (cap radius = the feather's half width) and a slightly narrower root."""
    pts, radii = [], []
    tipdir = (d0 * math.cos(curl) + up * math.sin(curl)).normalized()
    p0 = Vector(root)
    p2 = p0 + tipdir * length
    p1 = p0 + d0 * length * 0.55
    t0 = max(0.4, 1 - width / length)          # round cap starts one half-width before the tip
    for i in range(n + 1):
        t = i / n
        # bunch samples towards the round tip
        t = 1 - (1 - t) ** 1.35
        pts.append(tuple(bezier(p0, p1, p2, t)))
        if t > t0:
            f = math.sqrt(max(0.0, 1 - ((t - t0) / (1 - t0)) ** 2))
        else:
            f = 0.78 + 0.22 * smooth(0.0, 0.35, t)
        f = max(f, 0.12)
        radii.append((width * f, thick * (0.45 + 0.55 * f)))
    nrm = d0.cross(up).normalized()
    return tube(name, pts, radii, seg=seg, cap0=True, cap1=True, part='white', rig='head', up=tuple(nrm))


# (angle up from the wing's back axis, length, half width, root offset along the wing plane's up)
# sheet: three soft stacked feathers, longest on top, sweeping back almost level (~10-20 deg up)
FEATHERS = ((0.38, 0.235, 0.055, 0.052), (0.22, 0.188, 0.052, 0.0), (0.06, 0.142, 0.049, -0.05))


def wings(cup_y, cup_z, cup_x):
    """Compact hero wing on each ear cup: three soft rounded white feathers stacked top to bottom,
    sweeping back (~25 deg out of the side plane) and only a little up; roots overlap the cup rim."""
    objs = []
    for s in (-1, 1):
        back = Vector((s * 0.55, 0.0, 1.0)).normalized()    # back and outward (~29 deg out)
        upv = Vector((0, 1, 0))
        root = Vector((s * (cup_x - 0.012), cup_y + 0.055, cup_z + 0.07))
        pl_up = (upv - back * upv.dot(back)).normalized()
        for k, (ang, L, w, dy) in enumerate(FEATHERS):
            d0 = (back * math.cos(ang) + pl_up * math.sin(ang)).normalized()
            r0 = root + pl_up * dy
            objs.append(feather(f'feather{s}{k}', r0, d0, pl_up, L, w, 0.03, 0.1))
    return objs


def lite_visor(bulge=0.016, thick=0.014):
    """kit.visor without the subsurf (fewer tris, no decimation needed)."""
    vis = visor_patch('visor', bulge, v=V, part='visor', rig='head', nu=14, nv=8)
    solidify(vis, thick)
    return vis


def cups(r, depth, y, z):
    """Blue ear cups with a slightly darker cap (lighter copy of kit.ear_cups, no headband)."""
    objs = []
    for s in (-1, 1):
        x = s * (HR[0] - 0.01 + depth / 2)
        cup = cylinder(f'cup{s}', (x, y, z), r, depth, seg=16, axis='x', part='primary', rig='head')
        b = cup.modifiers.new('bevel', 'BEVEL'); b.width = 0.022; b.segments = 2; b.limit_method = 'ANGLE'
        cup['_smooth_after'] = 1
        cap = cylinder(f'cupcap{s}', (x + s * (depth / 2 + 0.006), y, z), r * 0.74, 0.018, seg=14, axis='x', part='primary', shade=-1, rig='head')
        b = cap.modifiers.new('bevel', 'BEVEL'); b.width = 0.007; b.segments = 1; b.limit_method = 'ANGLE'
        cap['_smooth_after'] = 1
        objs += [cup, cap]
    return objs


def build_head():
    new_scene()
    shell = ellipsoid('shell', HC, HR, seg=28, rings=16, part='primary', rig='head')
    objs = [shell, lite_visor(), mask_band(), head_stripe(), head_bolt()]
    cup_r, depth = 0.108, 0.066
    cy, cz = HC.y - 0.05, HC.z + 0.03
    objs += cups(cup_r, depth, cy, cz)
    objs += wings(cy, cz, HR[0] - 0.01 + depth)
    objs.append(neck('dark'))
    return finish_head(objs, f'toy_head_{NAME}', v=V, eyes='pill', eye_colour='#ffffff',
                       palette={'primary': BLUE, 'secondary': RED, 'detail3': RED_MASK, 'tertiary': YELLOW, 'white': WHITE,
                                'visor': VISOR, 'dark': DARK, 'glow': '#ffffff'})


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
CAPE_ROWS = [  # y, centre z, rx, rz, half angle (from straight back)
    (1.33, 0.03, 0.14, 0.15, 1.75),
    (1.24, 0.07, 0.165, 0.15, 1.56),     # narrow, gathered under the collar roll
    (1.10, 0.10, 0.205, 0.16, 1.52),
    (0.95, 0.115, 0.265, 0.2, 1.58),
    (0.79, 0.115, 0.33, 0.245, 1.66),
    (0.63, 0.105, 0.39, 0.28, 1.71),
    (0.518, 0.095, 0.43, 0.31, 1.72),
    (0.474, 0.095, 0.45, 0.35, 1.72),   # hem curls outward
]


def catmull(rows, n):
    """Catmull-Rom resample of a list of parameter tuples to n rows."""
    out = []
    R = len(rows)
    for k in range(n):
        t = k / (n - 1) * (R - 1)
        i = min(int(t), R - 2)
        u = t - i
        p0, p1, p2, p3 = rows[max(i - 1, 0)], rows[i], rows[i + 1], rows[min(i + 2, R - 1)]
        out.append(tuple(0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u ** 3)
                         for a, b, c, d in zip(p0, p1, p2, p3)))
    return out


def cape(nu=24, nrows=11, thick=0.03):
    """Stiff red cape: narrow under the collar, flaring to a wide hem that arcs (lower at the centre,
    rounded corners) with a few soft vertical folds that grow towards the hem."""
    verts, faces = [], []
    rows = catmull(CAPE_ROWS, nrows)
    R = len(rows)
    y_top, y_hem = rows[0][0], rows[-1][0]
    for j, (y, cz, rx, rz, ha) in enumerate(rows):
        h = (y_top - y) / (y_top - y_hem)          # 0 at the collar .. 1 at the hem
        for i in range(nu + 1):
            u = i / nu * 2 - 1
            ph = u * ha
            # soft vertical folds (4 waves across), fading in from the shoulders
            fold = 0.016 * smooth(0.1, 0.6, h) * math.cos(u * math.pi * 3.0)
            yy = y
            if j >= R - 2:
                # hem arc: corners 0.04 higher than the centre, plus rounded corners
                k = 1.0 if j == R - 1 else 0.6
                yy = y + k * (0.04 * u * u + 0.03 * smooth(0.72, 1.0, abs(u)) ** 2)
            r_x, r_z = rx + fold, rz + fold
            verts.append((r_x * math.sin(ph), yy, cz + r_z * math.cos(ph)))
    W = nu + 1
    for j in range(R - 1):
        for i in range(nu):
            a = j * W + i
            faces.append((a, a + 1, a + W + 1, a + W))
    obj = mesh_from('cape', verts, faces, part='secondary', rig='torso')
    me = obj.data
    c = G(me.polygons[len(me.polygons) // 2].center)
    nn = G(me.polygons[len(me.polygons) // 2].normal)
    if nn.dot(c - Vector((0, c.y, 0))) < 0:
        me.flip_normals()
    solidify(obj, thick)
    return obj


def cape_collar():
    """Bunched, gathered red collar roll around the neck and onto the shoulders (sheet: thick scarf-like
    roll that the cape hangs from), fattest at the back."""
    pts, rads = [], []
    n = 21
    for i in range(n + 1):
        a = 2 * math.pi * i / n
        x = 0.2 * math.sin(a)
        z = 0.03 - 0.155 * math.cos(a)
        y = 1.335 + 0.015 * math.cos(a) - 0.02 * abs(math.sin(a)) + 0.04 * max(0.0, -math.cos(a)) ** 2
        pts.append((x, y, z))
        back = max(0.0, -math.cos(a))
        g = 1 + 0.1 * math.cos(7 * a) * (0.4 + 0.6 * back)      # gathers
        rads.append(((0.046 + 0.016 * back) * g, (0.04 + 0.028 * back) * g))
    rads[-1] = rads[0]
    # close the loop seamlessly: shared end ring (tube from lib leaves a twisted seam at the front)
    pts[-1] = pts[0]
    return tube('ccollar', pts, rads, seg=7, cap0=False, cap1=False, part='secondary', rig='torso', up=(0, 1, 0))


def polar_disc(name, fn, r, rings=4, seg=28, **kw):
    """Disc of radius r: fn(x, y) -> game point; centre fan + quad rings (smooth, follows curvature)."""
    verts = [tuple(fn(0.0, 0.0))]
    for j in range(1, rings + 1):
        rr = r * j / rings
        for i in range(seg):
            a = 2 * math.pi * i / seg
            verts.append(tuple(fn(rr * math.cos(a), rr * math.sin(a))))
    faces = [(0, 1 + (i + 1) % seg, 1 + i) for i in range(seg)]
    for j in range(rings - 1):
        o0, o1 = 1 + j * seg, 1 + (j + 1) * seg
        for i in range(seg):
            faces.append((o0 + i, o0 + (i + 1) % seg, o1 + (i + 1) % seg, o1 + i))
    return mesh_from(name, verts, faces, **kw)


EMB_Y, EMB_R = 1.05, 0.152


def chest_emblem(torso):
    bvh = kit._bvh_of(torso)

    def proj(x, y, grow):
        o = Vector((x, y, -1.0))
        loc, nrm, _, _ = bvh.ray_cast(B(o), B((0, 0, 1)) - B((0, 0, 0)))
        p = G(loc) if loc is not None else Vector((x, y, -0.2))
        return p + Vector((0, 0, -grow))
    d = polar_disc('emblem', lambda x, y: proj(x, EMB_Y + y, 0.003), EMB_R, rings=2, seg=24, part='secondary', rig='torso')
    me = d.data
    if G(me.polygons[0].normal).z > 0:
        me.flip_normals()
    solidify(d, 0.014)
    bo = decal('cbolt', BOLT, lambda x, y: proj(-x * EMB_R * 0.95, EMB_Y + y * EMB_R, 0.015), thick=0.012, cuts=1,
               outward=(0, 0, -1), part='tertiary', rig='torso')
    return [d, bo]


def big_cuffs():
    objs = []
    for s in ('L', 'R'):
        wr, el = J['wrist' + s], J['elbow' + s]
        d = (wr - el).normalized()
        a = el.lerp(wr, 0.32)
        b = wr + d * 0.025
        pts = [a - d * 0.012, a, a + d * 0.012, a.lerp(b, 0.5), b - d * 0.014, b - d * 0.003, b]
        rad = [0.1, 0.122, 0.13, 0.132, 0.13, 0.124, 0.108]
        c = tube('rcuff' + s, [tuple(p) for p in pts], rad, seg=16, cap0=True, cap1=True, part='secondary', rig='arm')
        objs.append(c)
    return objs


def lite_sleeves(radii=(0.102, 0.098, 0.095, 0.094, 0.095)):
    """kit.sleeves without subsurf: a 14-sided tube resampled to 9 rings (the forearm hides in the cuff)."""
    objs = []
    for s in ('L', 'R'):
        path = sleeve_path(s)
        pts, rr = [], []
        for i in range(9):
            t = i / 8 * (len(path) - 1)
            k = min(int(t), len(path) - 2)
            u = t - k
            pts.append(tuple(path[k].lerp(path[k + 1], u)))
            rr.append(radii[k] + (radii[k + 1] - radii[k]) * u)
        objs.append(tube('sleeve' + s, pts, rr, seg=14, cap0=True, cap1=False, part='primary', rig='arm'))
    return objs


def lite_hem(hem=HEM_Y, rx=0.25, rz=0.183, h=0.07):
    """kit.hem_band without subsurf (more rows instead)."""
    band = loft('hemband', [
        {'c': (0, hem - 0.01, 0.0), 'rx': rx - 0.014, 'rz': rz - 0.014, 'n': 2.6},
        {'c': (0, hem, 0.0), 'rx': rx + 0.002, 'rz': rz + 0.002, 'n': 2.6},
        {'c': (0, hem + h * 0.3, 0.0), 'rx': rx + 0.009, 'rz': rz + 0.009, 'n': 2.6},
        {'c': (0, hem + h * 0.7, 0.0), 'rx': rx + 0.009, 'rz': rz + 0.009, 'n': 2.6},
        {'c': (0, hem + h, 0.0), 'rx': rx - 0.002, 'rz': rz - 0.002, 'n': 2.6},
        {'c': (0, hem + h + 0.01, 0.0), 'rx': rx - 0.02, 'rz': rz - 0.02, 'n': 2.6},
    ], seg=28, cap0=False, cap1=False, part='primary', shade=-1, rig='torso')
    return band


def capsule(name, a, b, r, n=8, seg=12, squash=1.0, up=(0, 0, -1), **kw):
    """Smooth rounded capsule a->b (rings bunched towards the round ends, tiny end caps), radius r."""
    a, b = Vector(a), Vector(b)
    pts, rad = [], []
    for i in range(n + 1):
        t = (1 - math.cos(math.pi * i / n)) / 2
        pts.append(tuple(a.lerp(b, t)))
        f = max(0.14, (1 - abs(2 * t - 1) ** 2.6) ** (1 / 2.6))
        rad.append((r * f, r * f * squash))
    return tube(name, pts, rad, seg=seg, up=up, **kw)


def mitt(s, part='tertiary'):
    """Chunky puffy mitten (sheet): one big rounded block (fingers fused, two soft grooves at the
    finger end), wrist slightly flared under the red cuff, and a separate fat thumb on the inner front."""
    d = (J['wrist' + s] - J['elbow' + s]).normalized()
    w = J['wrist' + s]
    fwd = Vector((0, 0, -1))
    fwd = (fwd - d * fwd.dot(d)).normalized()
    lat = d.cross(fwd).normalized()                       # across the hand (lateral)
    inward = Vector((-math.copysign(1.0, w.x), 0, 0))
    if lat.dot(inward) < 0:
        lat = -lat
    L = 0.245
    p0 = w - d * 0.03
    # (t along the hand, half depth front-back, half width lateral)
    prof = [(0.0, 0.112, 0.092), (0.08, 0.122, 0.1), (0.22, 0.118, 0.098), (0.42, 0.128, 0.1), (0.62, 0.132, 0.1),
            (0.78, 0.124, 0.095), (0.88, 0.106, 0.083), (0.95, 0.075, 0.062), (0.99, 0.035, 0.03), (1.0, 0.0, 0.0)]
    seg = 16
    verts, faces = [], []
    for t, rf, rl in prof:
        c = p0 + d * (L * t) + lat * 0.008 * smooth(0.3, 1.0, t)
        for k in range(seg):
            a = 2 * math.pi * k / seg
            ca, sa = math.cos(a), math.sin(a)
            # two shallow grooves between three fused fingers on the outer and inner faces
            g = 1.0
            if t > 0.55:
                for gx in (-0.36, 0.36):
                    g -= 0.07 * smooth(0.55, 0.85, t) * math.exp(-((sa - gx) / 0.09) ** 2) * abs(ca) ** 0.5
            verts.append(tuple(c + fwd * (sa * rf * g) + lat * (ca * rl * g)))
    n = len(prof)
    for r in range(n - 2):
        for k in range(seg):
            a_, b_ = r * seg + k, r * seg + (k + 1) % seg
            faces.append((a_, b_, b_ + seg, a_ + seg))
    tip = (n - 1) * seg
    verts = verts[:tip] + [verts[tip]]
    for k in range(seg):
        a_, b_ = (n - 2) * seg + k, (n - 2) * seg + (k + 1) % seg
        faces.append((a_, b_, tip))
    faces.append(tuple(reversed(range(seg))))
    body = mesh_from(f'mitt{s}', verts, faces, part=part, rig='hand')
    fix_normals(body)
    tb = p0 + d * (L * 0.16) + fwd * 0.07 + lat * 0.055
    tt = tb + d * 0.135 + fwd * 0.035 + lat * 0.02
    thumb = capsule(f'thumb{s}', tb, tt, 0.046, n=8, seg=10, part=part, rig='hand')
    return [body, thumb]


def build_top():
    new_scene()
    secs = torso_sections()
    rows = catmull([(d['c'][1], d['c'][2], d['rx'], d['rz'], d['n']) for d in secs], 12)
    torso = loft('torso', [{'c': (0, y, z), 'rx': rx, 'rz': rz, 'n': n} for y, z, rx, rz, n in rows],
                 seg=24, cap0=True, cap1=False, part='primary', rig='torso')
    objs = [torso, lite_hem()]
    objs += chest_emblem(torso)
    objs += lite_sleeves()
    objs += big_cuffs()
    objs += [cape(), cape_collar()]
    clasp = cylinder('clasp', (0, 1.295, -0.185), 0.05, 0.03, seg=16, axis='z', part='trim', rig='torso')
    b = clasp.modifiers.new('bevel', 'BEVEL'); b.width = 0.01; b.segments = 2; b.limit_method = 'ANGLE'
    clasp['_smooth_after'] = 1
    objs.append(clasp)
    objs += mitt('L') + mitt('R')
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}',
                    palette={'primary': BLUE, 'secondary': RED, 'tertiary': YELLOW, 'trim': GOLD, 'dark': DARK})


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
SHORTS_LOW = 0.535
SHORTS_TOP = 0.835


def shorts():
    """Puffy boxy red trunks from the belt to mid-thigh: a seat that stops above the crotch (clean
    inseam split, no bulge) + two fat leg tubes flaring to rolled hems at SHORTS_LOW."""
    objs = []
    seat = loft('shortsbody', [
        {'c': (0, 0.69, 0.0), 'rx': 0.2, 'rz': 0.13, 'n': 2.6},
        {'c': (0, 0.705, 0.0), 'rx': 0.255, 'rz': 0.158, 'n': 2.6},
        {'c': (0, 0.74, 0.0), 'rx': 0.272, 'rz': 0.168, 'n': 2.6},
        {'c': (0, 0.8, 0.0), 'rx': 0.272, 'rz': 0.17, 'n': 2.6},
        {'c': (0, SHORTS_TOP, 0.0), 'rx': 0.26, 'rz': 0.165, 'n': 2.6},
    ], seg=28, cap0=True, cap1=True, part='secondary', rig='pelvis')
    objs.append(seat)
    for s in ('L', 'R'):
        sx = -1 if s == 'L' else 1
        hip = J['hip' + s]
        top = Vector((hip.x + sx * 0.012, SHORTS_TOP - 0.03, 0.0))
        low = Vector((hip.x + sx * 0.044, SHORTS_LOW + 0.02, 0.0))
        ts = [0.0, 0.12, 0.3, 0.5, 0.7, 0.86, 1.0]
        rr = [0.155, 0.164, 0.171, 0.178, 0.186, 0.19, 0.185]
        pts = [top.lerp(low, t) for t in ts]
        leg = tube('shortleg' + s, [tuple(p) for p in pts], [(r, r * 1.03) for r in rr], seg=18,
                   cap0=True, cap1=True, part='secondary', rig='leg', up=(1, 0, 0))
        objs.append(leg)
        cpts = []
        for i in range(18):
            a = 2 * math.pi * i / 18
            cpts.append((low.x + 0.185 * math.cos(a), SHORTS_LOW + 0.022, 0.19 * math.sin(a)))
        objs.append(closed_tube('scuff' + s, cpts, 0.031, 7, lambda p, cx=low.x: (cx, p.y, 0.0),
                                part='secondary', shade=-1, rig='leg'))
    return objs


# blue pant leg radius by height: slim under the shorts, then two fat stacked puffy rolls (~1.2x the
# leg) from the shorts hem down to the boot cuff, tapering into the boot
LEG_PROFILE = [(0.7, 0.128), (0.575, 0.135), (0.55, 0.158), (0.51, 0.176), (0.475, 0.17), (0.445, 0.146),
               (0.415, 0.168), (0.385, 0.168), (0.36, 0.15), (0.335, 0.128), (0.3, 0.112), (0.26, 0.104), (0.15, 0.1)]


def leg_r(y):
    P = LEG_PROFILE
    for (y0, r0), (y1, r1) in zip(P, P[1:]):
        if y1 <= y <= y0:
            return r0 + (r1 - r0) * smooth(y0, y1, y)
    return P[-1][1] if y < P[-1][0] else P[0][1]


def puffy_leg(s, top_y=0.6, bottom=0.17, n=20):
    """Blue pant leg: slim under the shorts, two big puffs below the shorts hem, tapering into the boot."""
    hip = J['hip' + s]
    sx = -1 if s == 'L' else 1
    pts, radii = [], []
    for i in range(n + 1):
        y = top_y + (bottom - top_y) * i / n
        x = hip.x + (sx * 0.184 - hip.x) * smooth(0.7, 0.5, y)
        r = leg_r(y)
        pts.append((x, y, 0.0))
        radii.append((r, r * 1.02))
    leg = tube('pleg' + s, pts, radii, seg=15, cap0=True, cap1=True, part='primary', rig='leg', up=(1, 0, 0))
    return leg


BELT_Y = 0.79


def belt():
    """Thick yellow belt high on the hips (over the top's hem) with a big round buckle (~2x belt height)."""
    h = 0.05
    b = loft('belt', [
        {'c': (0, BELT_Y - h, 0.0), 'rx': 0.29, 'rz': 0.198, 'n': 2.3},
        {'c': (0, BELT_Y - h + 0.012, 0.0), 'rx': 0.307, 'rz': 0.214, 'n': 2.3},
        {'c': (0, BELT_Y + h - 0.012, 0.0), 'rx': 0.304, 'rz': 0.212, 'n': 2.3},
        {'c': (0, BELT_Y + h, 0.0), 'rx': 0.285, 'rz': 0.195, 'n': 2.3},
    ], seg=36, cap0=False, cap1=False, part='tertiary', rig='pelvis')
    br = 0.1
    buckle = cylinder('buckle', (0, BELT_Y, -0.222), br, 0.036, seg=24, axis='z', part='tertiary', rig='pelvis')
    bv = buckle.modifiers.new('bevel', 'BEVEL'); bv.width = 0.014; bv.segments = 2; bv.limit_method = 'ANGLE'
    buckle['_smooth_after'] = 1
    ring = []
    for i in range(20):
        a = 2 * math.pi * i / 20
        ring.append((0.074 * math.cos(a), BELT_Y + 0.074 * math.sin(a), -0.242))
    rr = closed_tube('bring', ring, 0.009, 4, lambda p: (0.0, BELT_Y, p.z), part='tertiary', shade=-1, rig='pelvis')
    return [b, buckle, rr]


def build_bottom():
    new_scene()
    objs = [puffy_leg('L'), puffy_leg('R')]
    objs += shorts()
    objs += belt()
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}',
                    palette={'primary': BLUE, 'secondary': RED, 'tertiary': YELLOW})


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
SOLE_H = 0.082
BTOP = 0.375
TOE_Z, HEEL_Z = -0.277, 0.138    # boot upper front/back (game z); the sole overhangs a little
SEG = 22


def bump(d, w, e=0.15):
    """1 at d=0 falling to 0 at d=w, with a slightly rounded tip (e)."""
    d = math.sqrt(d * d + e * e) - e
    return max(0.0, 1 - d / (w - e * 0.6)) ** 1.15


CUT_F, CUT_B = 0.085, 0.06      # V notch depth front / back (sheet: deep front V, shallower back V)


def vcut(t):
    """rim drop at ring parameter t (0 = front, pi = back): V notches front and back, peaks on the sides
    (sitting a little towards the back, so the side view top edge slopes down to the front)."""
    a = abs((t + math.pi) % (2 * math.pi) - math.pi)     # 0..pi from the front
    return CUT_F * bump(a, 1.15, 0.07) + CUT_B * bump(math.pi - a, 1.0, 0.08)


# side profile from the boot sheet: a round bulb toe sticking forward of a narrow straight shaft
# (vertical back edge), the shaft flaring into a wide funnel cuff at the top.  (y, front z, rx)
BOOT_FRONT = [(0.07, -0.254, 0.148), (0.092, -0.272, 0.153), (0.118, -0.278, 0.154), (0.142, -0.273, 0.152), (0.162, -0.259, 0.148),
              (0.177, -0.237, 0.144), (0.188, -0.205, 0.14), (0.196, -0.17, 0.136), (0.205, -0.138, 0.132), (0.222, -0.123, 0.127),
              (0.255, -0.116, 0.122), (0.285, -0.118, 0.125), (0.312, -0.127, 0.137), (0.338, -0.138, 0.151), (0.358, -0.146, 0.162),
              (BTOP, -0.153, 0.171)]
YC = BTOP - 0.13            # where the V-cut starts shaping the rows
WARP = 0.22                 # ring sampling: denser at the front/back notch tips


def boot_rows():
    rows = []
    for y, zf, rx in BOOT_FRONT:
        rx += 0.004                     # turnaround sheet boots are a touch wider
        zb = HEEL_Z - 0.004 * smooth(0.1, 0.07, y) + 0.036 * smooth(0.27, BTOP, y) ** 1.5
        n = 2.2 + 0.3 * smooth(0.13, 0.07, y)
        rows.append((y, rx, zf, zb, n))
    return rows


def se_pt(rx, rz, n, t):
    """superellipse point at parameter t (0 = front/-z, + towards +x)."""
    st, ct = math.sin(t), math.cos(t)
    return (rx * math.copysign(abs(st) ** (2 / n), st), -rz * math.copysign(abs(ct) ** (2 / n), ct))


def ring_t(k, seg):
    ph = 2 * math.pi * k / seg
    return ph - WARP * math.sin(2 * ph)


def rim_y(t):
    return BTOP - vcut(t)


def row_ring(x, row, seg, shrink=0.0, dy=0.0):
    """Ring of one profile row; rows above YC are squeezed towards the V-cut rim (monotonic, no folds)."""
    y, rx, zf, zb, n = row
    zc, rz = (zf + zb) / 2, (zb - zf) / 2
    out = []
    for k in range(seg):
        t = ring_t(k, seg)
        ux, uz = se_pt(rx - shrink, rz - shrink, n, t)
        yy = y
        if y > YC:
            yy = YC + (y - YC) * (rim_y(t) - YC) / (BTOP - YC)
        out.append((x + ux, yy + dy, zc + uz))
    return out


def ring_faces(nrings, seg, flip=False):
    f = []
    for r in range(nrings - 1):
        for i in range(seg):
            a, b = r * seg + i, r * seg + (i + 1) % seg
            f.append((a, a + seg, b + seg, b) if flip else (a, b, b + seg, a + seg))
    return f


def closed_tube(name, pts, r, seg, centre_fn, **kw):
    """Smooth closed ring tube (no seam: first/last rings are shared) along a closed loop of points;
    frames use the outward direction from centre_fn(p) so the cross-section never twists."""
    P = [Vector(p) for p in pts]
    N = len(P)
    verts = []
    for i in range(N):
        tg = (P[(i + 1) % N] - P[i - 1]).normalized()
        out = P[i] - Vector(centre_fn(P[i]))
        out = (out - tg * out.dot(tg)).normalized()
        bn = tg.cross(out).normalized()
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(tuple(P[i] + out * (math.cos(a) * r) + bn * (math.sin(a) * r)))
    faces = []
    for i in range(N):
        j = (i + 1) % N
        for k in range(seg):
            k2 = (k + 1) % seg
            faces.append((i * seg + k, i * seg + k2, j * seg + k2, j * seg + k))
    obj = mesh_from(name, verts, faces, **kw)
    fix_normals(obj)
    return obj


def boot_shell(s, x):
    """Tall chunky boot: bulbous toe box, narrow shaft flaring into a wide V-cut funnel cuff (deep
    front notch, shallower back notch), finished with one continuous rolled lip."""
    rows = boot_rows()
    R = len(rows)
    seg = 20
    verts = []
    for j, row in enumerate(rows):
        if j == R - 1:
            verts += row_ring(x, row, seg, shrink=0.006, dy=-0.006)     # tucked under the lip
        else:
            verts += row_ring(x, row, seg)
    faces = ring_faces(R, seg)
    faces.append(tuple(reversed(range(seg))))
    obj = mesh_from('boot' + s, verts, faces, part='primary', rig='knee' + s)
    fix_normals(obj)
    # inner wall of the open cuff (visible from above), following the same V-cut rim
    top = rows[-1]
    zc = (top[2] + top[3]) / 2
    inner = row_ring(x, top, seg, shrink=0.022, dy=-0.004)
    inner += row_ring(x, rows[-4], seg, shrink=0.03)
    inner += row_ring(x, rows[-8], seg, shrink=0.028)
    f2 = ring_faces(3, seg, flip=True)
    f2.append(tuple(range(2 * seg, 3 * seg)))
    inn = mesh_from('bootin' + s, inner, f2, part='primary', shade=-1, rig='knee' + s)
    me = inn.data
    c = G(me.polygons[0].center)
    nn = G(me.polygons[0].normal)
    if nn.dot(Vector((c.x - x, 0, c.z - zc))) > 0:
        me.flip_normals()
    # one continuous fat rolled lip along the V-cut rim
    N = 30
    y, rx, zf, zb, n = top
    rz = (zb - zf) / 2
    lip = []
    for k in range(N):
        t = ring_t(k, N)
        ux, uz = se_pt(rx - 0.008, rz - 0.008, n, t)
        lip.append((x + ux, rim_y(t) + 0.002, zc + uz))
    lipo = closed_tube('lip' + s, lip, 0.023, 6, lambda p: (x, p.y, zc), part='primary', rig='knee' + s)
    return [obj, inn, lipo]


def boot_sole(s, x):
    """Thick yellow sole: soft rounded edges (no hard dark seam at the top)."""
    rx = 0.178
    cz, rz = (TOE_Z - 0.014 + HEEL_Z + 0.016) / 2, (HEEL_Z + 0.016 - TOE_Z + 0.014) / 2
    sole = loft('sole' + s, [
        {'c': (x, 0.0, cz), 'rx': rx - 0.018, 'rz': rz - 0.018, 'n': 2.6},
        {'c': (x, 0.016, cz), 'rx': rx - 0.003, 'rz': rz - 0.003, 'n': 2.6},
        {'c': (x, 0.04, cz), 'rx': rx, 'rz': rz, 'n': 2.6},
        {'c': (x, SOLE_H - 0.026, cz), 'rx': rx, 'rz': rz, 'n': 2.6},
        {'c': (x, SOLE_H - 0.009, cz), 'rx': rx - 0.005, 'rz': rz - 0.005, 'n': 2.6},
        {'c': (x, SOLE_H, cz), 'rx': rx - 0.013, 'rz': rz - 0.013, 'n': 2.6},
    ], seg=18, cap0=True, cap1=True, part='tertiary', rig='knee' + s)
    return sole


def build_feet():
    new_scene()
    objs = []
    for s in ('L', 'R'):
        x = boot_x(s) + (0.02 if s == 'R' else -0.02)   # sheet boots stand a little wider apart
        objs += boot_shell(s, x)
        objs.append(boot_sole(s, x))
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}',
                    palette={'primary': RED, 'tertiary': YELLOW})


if __name__ == '__main__':
    import bpy  # noqa
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
