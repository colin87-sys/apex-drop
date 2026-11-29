"""Unicorn toy rider: helmet, top, bottom, boots from the unicorn_*.png concept sheets.

Rainbow unicorn: cloud-white helmet with a tall gold spiral horn (the hero shape), lilac cat ears
and a chunky rainbow mane: a fringe of five fat comma locks (pink, yellow, mint, sky, lilac) fanning
from the horn base down toward the rider's left, and a full round dome of vertical stripes over the
back of the head (its envelope measured off the sheet); big pink heart eyes.
Lilac hoodie with a two-tier cloud collar of big round puffs, yellow star patch, compact white
three-lobed wings and a fat S-curved rainbow tail bundle off the back, pink mittens. Lilac trousers
into four touching rainbow ring leg warmers. White hoof boots on a thin rounded gold hoof sole with a
hoof cleft, under a big bubblegum cuff that sits outside the pant hem.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/unicorn.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
import lib

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'unicorn'

# Very soft AO on the candy pastels (the default 0.85 greys them out). Only this script's exports.
_bake_ao = lib.bake_ao
lib.bake_ao = lambda obj, **kw: _bake_ao(obj, **dict(dict(strength=0.22), **kw))

# Palette (hex), sampled from the sheets: clean warm cloud-white and saturated candy pastels.
# Palette inputs are pre-compensated for the preview renderer (it renders flat albedo at ~0.62x linear with
# a cool cast, so the sheet's candy pastels need more saturated inputs; see the r5 calibration boards).
HELM = '#fdf1fe'
CUP = '#fdf1fe'
GOLD = '#ffc746'
M_PINK = '#fe82bd'
M_YEL = '#fed75e'
M_MINT = '#a6ffbc'
M_SKY = '#91c8fe'
M_LIL = '#c9b2ff'
EAR = '#d1b7ff'
EAR_IN = '#feb1d5'
HEART = '#ff5fae'
HOODIE = '#d0b4fe'
PANTS = '#ceaaff'
STAR = '#ffd36e'
MITT = '#ff9cc8'
CLOUD = '#fbf4ff'
WING = '#fbf4ff'
R_PINK = '#fe99d0'
R_YEL = '#fecf63'
R_MINT = '#8cffd8'
R_SKY = '#6ccbfe'
CUFF = '#ffa8cc'
BOOT = '#feecf6'
SOLE = '#ffc52c'

RAINBOW = {'secondary': M_PINK, 'tertiary': M_YEL, 'detail1': M_MINT, 'detail2': M_SKY, 'detail3': M_LIL}
PINK, YEL, MINT, SKY, LIL = 'secondary', 'tertiary', 'detail1', 'detail2', 'detail3'
VIS = dict(sq=2.7, az_half=0.9, el_lo=-0.58, el_hi=0.4)


def udir(az, el):
    return Vector((math.sin(az) * math.cos(el), math.sin(el), -math.cos(az) * math.cos(el)))


def on_shell(u, grow=0.0):
    """unit direction -> point on the (grown) helmet ellipsoid, plus its outward normal."""
    u = u.normalized()
    rx, ry, rz = HR[0] + grow, HR[1] + grow, HR[2] + grow
    p = Vector((HC.x + u.x * rx, HC.y + u.y * ry, HC.z + u.z * rz))
    n = Vector((u.x / rx, u.y / ry, u.z / rz)).normalized()
    return p, n


def catmull(points, n):
    """n+1 samples along a uniform Catmull-Rom spline through `points` (Vectors)."""
    P = [points[0] * 2 - points[1]] + list(points) + [points[-1] * 2 - points[-2]]
    segs = len(points) - 1
    out = []
    for i in range(n + 1):
        t = i / n * segs
        k = min(segs - 1, int(t))
        u = t - k
        p0, p1, p2, p3 = P[k], P[k + 1], P[k + 2], P[k + 3]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u))
    return out


def resample(pts, n):
    """n+1 points evenly spaced by arc length along a polyline."""
    d = [0.0]
    for i in range(1, len(pts)):
        d.append(d[-1] + (pts[i] - pts[i - 1]).length)
    out = []
    j = 0
    for i in range(n + 1):
        s = d[-1] * i / n
        while j < len(d) - 2 and d[j + 1] < s:
            j += 1
        f = (s - d[j]) / max(1e-9, d[j + 1] - d[j])
        out.append(pts[j].lerp(pts[j + 1], min(1.0, max(0.0, f))))
    return out


def orient_out(obj, ref_point, ref_dir):
    """Flip an open mesh so its middle face points along ref_dir."""
    me = obj.data
    best, bd = None, 1e9
    for p in me.polygons:
        dd = (G(p.center) - ref_point).length
        if dd < bd:
            best, bd = p, dd
    if best is not None and G(best.normal).dot(ref_dir) < 0:
        me.flip_normals()


def lock(name, dirs, part, w, h, lift=None, root=0.55, tipk=0.8, rootk=0.12, K=8, skirt=0.014, full=0.75, grow=0.0, wfun=None, point=0.0, oval=0.0):
    """A fat rounded mane lock lying on the helmet along unit directions `dirs`: an open dome
    cross-section (half-width w, height h above the surface + lift(t)) whose skirt tucks into the
    shell, soft round root and a round hemispherical tip."""
    n = len(dirs) - 1
    verts, faces = [], []
    P = []
    for i, u in enumerate(dirs):
        p, nn = on_shell(u, grow)
        P.append((p, nn))
    prof_n = K + 3
    for i, (p, nn) in enumerate(P):
        t = i / n
        d = (P[min(i + 1, n)][0] - P[max(i - 1, 0)][0]).normalized()
        nn2 = (nn - d * nn.dot(d)).normalized()
        side = d.cross(nn2).normalized()
        tip = math.sqrt(max(0.0, 1 - ((t - tipk) / (1 - tipk)) ** 2)) if t > tipk else 1.0
        if point and t > tipk:   # comma tip: taper to a soft point instead of a round end
            u = (t - tipk) / (1 - tipk)
            tip = (1 - u) ** point * (1 - 0.15 * u)
        rt = math.sqrt(max(0.0, 1 - ((rootk - t) / rootk) ** 2)) if t < rootk else 1.0
        k = max(0.03, min(tip, rt))
        rw = root + (1 - root) * smooth(0.0, 0.35, t)
        wi = w * rw * k * (wfun(t) if wfun else 1.0)
        hi = h * rw * max(0.05, k)
        li = (lift(t) if lift else 0.0) * max(k, 0.3)
        if oval:
            # a lifted lock as a round sausage lying on the shell (no flat curtain walls in profile):
            # an ellipse from just inside the shell up to the lock top, open at the bottom
            top = li + hi
            ry = (top + skirt) / 2
            cc = p + nn2 * (top - ry)
            wo = max(wi, min(ry, wi * (1 + oval)))
            for j in range(K + 3):
                ph = math.radians(28 + (360 - 56) * j / (K + 2))
                verts.append(tuple(cc - side * (math.sin(ph) * wo) - nn2 * (math.cos(ph) * ry)))
        else:
            verts.append(tuple(p - side * wi * 0.92 - nn2 * skirt))
            for j in range(K + 1):
                a = math.pi * j / K
                c, s = math.cos(a), math.sin(a)
                verts.append(tuple(p - side * (c * wi) + nn2 * (li + hi * (s ** full))))
            verts.append(tuple(p + side * wi * 0.92 - nn2 * skirt))
    for i in range(n):
        for j in range(prof_n - 1):
            a, b = i * prof_n + j, i * prof_n + j + 1
            faces.append((a, b, b + prof_n, a + prof_n))
    o = mesh_from(name, verts, faces, part=part, rig='head')
    mid = P[n // 2]
    orient_out(o, mid[0] + mid[1] * (h + (lift(0.5) if lift else 0)), mid[1])
    return o


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
# Front fringe: fat comma locks that all start round the horn base on the crown and fan out and down
# toward the viewer's right (rider's left, az -) to the top edge of the visor; pink sweeps the other
# way to the rider's right temple and bulges past the head outline; sky and lilac run on down the
# rider's left side over the top of the ear cup.  (az, el) control points; az + = rider's right.
FRINGE = [
    (PINK, [(0.06, 1.4), (0.36, 1.22), (0.66, 1.0), (0.9, 0.74), (1.04, 0.5), (1.06, 0.32), (1.0, 0.22)], 0.092, 0.082, 0.035),
    (YEL, [(-0.02, 1.52), (-0.16, 1.28), (-0.32, 1.02), (-0.48, 0.76), (-0.58, 0.56), (-0.54, 0.42)], 0.078, 0.084, 0.025),
    (MINT, [(-0.24, 1.52), (-0.46, 1.28), (-0.66, 1.02), (-0.82, 0.76), (-0.9, 0.56), (-0.86, 0.42)], 0.078, 0.084, 0.03),
    (SKY, [(-0.5, 1.46), (-0.76, 1.22), (-0.98, 0.96), (-1.14, 0.7), (-1.2, 0.48), (-1.18, 0.32)], 0.078, 0.082, 0.035),
    (LIL, [(-0.8, 1.36), (-1.06, 1.12), (-1.26, 0.86), (-1.38, 0.56), (-1.42, 0.28), (-1.4, 0.06)], 0.08, 0.08, 0.045),
]


def fringe():
    objs = []
    for i, (part, ctrl, w, h, tipl) in enumerate(FRINGE):
        dirs = [d.normalized() for d in resample(catmull([udir(a, e) for a, e in ctrl], 40), 12)]

        def lift(t, tipl=tipl):
            return 0.075 * (1 - smooth(0.0, 0.7, t)) + 0.02 + tipl * smooth(0.55, 1.0, t)
        objs.append(lock(f'fringe{i}', dirs, part, w, h, lift=lift, root=0.85, tipk=0.64, rootk=0.1, K=6, point=0.26))
    return objs


# Rear mane: a full dome of fat locks, each lying in a plane x = const (equal vertical stripes from the
# back: pink, yellow, mint, sky, lilac; nested rainbow arcs from the side), from the crown over the
# back of the head down to the nape.  The two side locks continue the outer colours down behind the
# ear cups so no shell shows between the cup and the mane in profile.
BACK = [(-0.86, PINK, 1), (-0.62, PINK, 0), (-0.31, YEL, 0), (0.0, MINT, 0), (0.31, SKY, 0), (0.62, LIL, 0), (0.86, LIL, 1)]


def back_dir(f, phi):
    """direction on the unit sphere in the plane x = f; phi 0 = front, 90 deg = top, 180 = back."""
    c = math.sqrt(max(0.0, 1 - f * f))
    return Vector((f, c * math.sin(phi), -c * math.cos(phi)))


# Outer envelope of the mane dome measured off the sheet's side/back views (game units): a ball set
# back and up from the helmet centre, narrow across (the mane stays inside the ear cups from the front).
MANE_C = Vector((0.0, HC.y + 0.1, HC.z + 0.135))
MANE_R = (0.325, 0.39, 0.405)


def to_envelope(p, n):
    """distance along n from p to the mane envelope (0 if p is outside it)."""
    q = p - MANE_C
    a = sum((n[i] / MANE_R[i]) ** 2 for i in range(3))
    b = 2 * sum(q[i] * n[i] / MANE_R[i] ** 2 for i in range(3))
    c = sum((q[i] / MANE_R[i]) ** 2 for i in range(3)) - 1
    disc = b * b - 4 * a * c
    if disc < 0:
        return 0.0
    return max(0.0, (-b + math.sqrt(disc)) / (2 * a))


def back_mane():
    objs = []
    for i, (f, part, side) in enumerate(BACK):
        af = abs(f)
        if side:
            p0, p1 = math.radians(98), math.radians(200)
        else:
            p0 = math.radians(78 + 10 * af)
            p1 = math.radians(236 - 12 * af)
        ctrl = []
        m = 7
        for k in range(m + 1):
            t = k / m
            ff = f * (1 - 0.08 * smooth(0.6, 1.0, t)) if not side else f
            ctrl.append(back_dir(ff, p0 + (p1 - p0) * t))
        dirs = [d.normalized() for d in resample(catmull(ctrl, 60), 11 if side else 13)]
        # equal stripe widths seen from the back: widen with the surface tilt
        w = 0.072 / max(0.5, math.sqrt(1 - min(0.8, af) ** 2)) * (0.8 if side else 1.0)
        h = 0.05 if side else 0.09 - 0.03 * af
        env = []
        for d in dirs:
            pp, nn = on_shell(d, 0.0)
            env.append(to_envelope(pp, nn))
        n = len(dirs) - 1

        def lift(t, env=env, h=h, n=n):
            x = t * n
            k = min(n - 1, int(x))
            e = env[k] + (env[k + 1] - env[k]) * (x - k)
            return max(0.012, e - h)
        objs.append(lock(f'back{i}', dirs, part, w, h, lift=lift, root=0.85, tipk=0.84, rootk=0.08, K=6, oval=0.15))
    return objs


def horn():
    """Tall gold soft-serve spiral horn on the forehead, tipped a little forward."""
    base, nb = on_shell(udir(0, 1.36), 0.07)
    ax = (Vector((0, 1, 0)) * 0.92 + Vector((0, 0, -1)) * 0.26).normalized()
    L, r0, turns = 0.26, 0.084, 3.0
    side0 = ax.cross(Vector((1, 0, 0))).normalized()
    side1 = ax.cross(side0).normalized()
    objs = []
    seg = 10
    for half, (s0, s1, nr) in enumerate(((0.0, 0.5, 8), (0.5, 1.0, 8))):
        verts, faces = [], []
        for i in range(nr + 1):
            s = s0 + (s1 - s0) * i / nr
            c = base + ax * (L * s)
            rr = r0 * (1 - s) ** 0.85 + 0.012
            for k in range(seg):
                a = 2 * math.pi * k / seg
                ph = turns * s * 2 * math.pi - a
                groove = (0.5 + 0.5 * math.cos(ph)) ** 2
                r = rr * (1.0 - 0.24 * groove * smooth(0.0, 0.08, s))
                verts.append(tuple(c + side0 * math.cos(a) * r + side1 * math.sin(a) * r))
        R = nr + 1
        for r in range(R - 1):
            for k in range(seg):
                a, b = r * seg + k, r * seg + (k + 1) % seg
                faces.append((a, b, b + seg, a + seg))
        faces.append(tuple(reversed(range(seg))))
        faces.append(tuple(range((R - 1) * seg, R * seg)))
        o = mesh_from(f'horn{half}', verts, faces, part='trim', rig='head')
        fix_normals(o)
        objs.append(o)
    tip = base + ax * L
    objs.append(ellipsoid('horntip', tuple(tip - ax * 0.004), 0.017, seg=8, rings=5, part='trim', rig='head'))
    return objs


def ears():
    """Broad rounded lilac cat ears standing clear at the top corners, with a pink inner face."""
    objs = []
    H = 0.28
    for s in (-1, 1):
        base, nb = on_shell(udir(s * 1.36, 0.84), -0.02)
        up = (Vector((0, 1, 0)) + Vector((s * 0.56, 0, 0)) + Vector((0, 0, 0.06))).normalized()
        fwd = Vector((0, 0, -1))
        hs = [0.0, 0.05, 0.1, 0.145, 0.185, 0.215, 0.24, H]
        pts, radii = [], []
        for h in hs:
            f = h / H
            wv = 0.098 * (1 - f ** 1.5) ** 0.8
            wv = max(wv, 0.03 * math.sqrt(max(0.0, 1 - ((f - 0.84) / 0.16) ** 2)) if f > 0.84 else wv)
            if f >= 1.0:
                wv = 0.004
            pts.append(base + up * h)
            radii.append((max(0.004, wv), max(0.004, wv * 0.42)))
        objs.append(tube(f'ear{s}', [tuple(p) for p in pts], radii, seg=8, part='sole', rig='head', up=(0, 0, -1)))
        hs2 = [0.07, 0.12, 0.165, 0.2, 0.225, 0.236]
        pts2, radii2 = [], []
        for h in hs2:
            f = (h - 0.07) / 0.166
            wv = 0.06 * (1 - f ** 1.6) ** 0.75
            pts2.append(base + up * h + fwd * 0.03)
            radii2.append((max(0.004, wv), max(0.004, wv * 0.35)))
        objs.append(tube(f'earin{s}', [tuple(p) for p in pts2], radii2, seg=8, part='skin', rig='head', up=(0, 0, -1)))
    for o in objs:
        fix_normals(o)
    return objs


def uni_shell():
    """Helmet shell; the faces hidden under the rear mane are dropped (budget goes to the mane)."""
    import bmesh
    sh = ellipsoid('shell', HC, HR, seg=24, rings=14, part='primary', rig='head')
    bm = bmesh.new()
    bm.from_mesh(sh.data)
    kill = []
    for f in bm.faces:
        q = G(f.calc_center_median()) - HC
        q = Vector((q.x / HR[0], q.y / HR[1], q.z / HR[2])).normalized()
        phi = math.degrees(math.atan2(q.y, -q.z)) % 360
        if (abs(q.x) < 0.6 and 100 < phi < 222) or q.y > 0.84:
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(sh.data)
    bm.free()
    return sh


def uni_visor(bulge=0.012, skirt=0.03):
    """Dark glass visor: a soft rounded-rectangle patch just proud of the shell whose edge turns
    down into the shell as a skirt (flush, no thick side lip)."""
    import bmesh
    vis = visor_patch('visor', bulge, v=VIS, part='visor', rig='head', nu=10, nv=6)
    bm = bmesh.new()
    bm.from_mesh(vis.data)
    edges = [e for e in bm.edges if e.is_boundary]
    ret = bmesh.ops.extrude_edge_only(bm, edges=edges)
    for v in [g for g in ret['geom'] if isinstance(g, bmesh.types.BMVert)]:
        p = G(v.co)
        q = p - HC
        v.co = B(p - q.normalized() * skirt)
    bm.to_mesh(vis.data)
    bm.free()
    fix_normals(vis)
    return vis


def uni_cups(r=0.118, depth=0.075, cap_r=0.084):
    objs = []
    y, z = HC.y - 0.06, HC.z + 0.03
    for s in (-1, 1):
        x = s * (HR[0] - 0.01 + depth / 2)
        cup = cylinder(f'cup{s}', (x, y, z), r, depth, seg=16, axis='x', part='white', rig='head')
        b = cup.modifiers.new('bevel', 'BEVEL'); b.width = 0.026; b.segments = 1; b.limit_method = 'ANGLE'
        cup['_smooth_after'] = 1
        objs.append(cup)
        cap = cylinder(f'cupcap{s}', (x + s * (depth / 2 + 0.004), y, z), cap_r, 0.016, seg=14, axis='x', part='white', rig='head')
        objs.append(cap)
    return objs


def heart_screen(scale_u=0.85, scale_v=0.44, shift_v=0.0):
    """The eye screen with its uv window set so the runtime's heart eyes come out round (the
    visor is ~1.9x wider than tall) and spaced like the sheet, with dark margin above and below."""
    scr = visor_patch('screen_src', 0.026, shrink=0.88, v=VIS, uv=True, nu=12, nv=8, part='visor', rig='head')
    lay = scr.data.uv_layers['UVMap']
    for d in lay.data:
        u, v = d.uv
        d.uv = (0.5 + (u - 0.5) * scale_u, 0.5 - (v - 0.5) * scale_v + shift_v)   # v flipped: atlas is upside down on glTF uvs
    return scr


def build_head(out_name=None, eye=HEART):
    new_scene()
    objs = [uni_shell(), uni_visor()]
    objs += uni_cups()
    objs += [cylinder('neck', (0, J['neck'].y + 0.03, 0.0), 0.085, 0.12, seg=14, part='dark', rig='head')]
    objs += fringe()
    objs += back_mane()
    objs += horn()
    objs += ears()
    pal = dict(RAINBOW, primary=HELM, sole=EAR, skin=EAR_IN, white=CUP, visor='#07090d', dark='#2a2c31', trim=GOLD, glow=eye)
    name = out_name or f'toy_head_{NAME}'
    ex = {'toyScreen': {'eyes': 'heart', 'colour': eye}}
    return finalize(objs, os.path.join(OUT, name + '.glb'), screen=heart_screen(), name=name, palette=pal, extras=ex)


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
def oell(name, c, axes, radii, seg=12, rings=8, **kw):
    """Ellipsoid with arbitrary axes (three orthonormal game-space Vectors) and radii."""
    verts, faces = [], []
    for j in range(1, rings):
        th = math.pi * j / rings
        for i in range(seg):
            ph = 2 * math.pi * i / seg
            x, y, z = math.sin(th) * math.cos(ph), math.cos(th), math.sin(th) * math.sin(ph)
            verts.append(tuple(c + axes[0] * (x * radii[0]) + axes[1] * (y * radii[1]) + axes[2] * (z * radii[2])))
    top = len(verts); verts.append(tuple(c + axes[1] * radii[1]))
    bot = len(verts); verts.append(tuple(c - axes[1] * radii[1]))
    for j in range(rings - 2):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    for i in range(seg):
        faces.append((top, (i + 1) % seg, i))
        o = (rings - 2) * seg
        faces.append((bot, o + i, o + (i + 1) % seg))
    ob = mesh_from(name, verts, faces, **kw)
    fix_normals(ob)
    return ob


def mitten2(s, part='trim'):
    """Chunky round pastel-pink mitten: a fat rounded palm (flattened front to back) and a clear
    thumb lobe forward and up on the inner side."""
    d = (J['wrist' + s] - J['elbow' + s]).normalized()
    w = J['wrist' + s]
    L = 0.235
    prof = [(0.0, 0.62), (0.03, 0.8), (0.07, 0.94), (0.115, 1.0), (0.155, 0.96), (0.185, 0.86), (0.207, 0.68), (0.223, 0.44), (0.232, 0.2), (L, 0.03)]
    pts = [w - d * 0.02 + d * t for t, _ in prof]
    radii = [(0.106 * f, 0.09 * f) for _, f in prof]
    palm = tube(f'mitt{s}', [tuple(p) for p in pts], radii, seg=10, cap0=True, cap1=True, part=part, rig='hand', up=(0, 0, -1))
    fwd = Vector((0, 0, -1))
    inner = Vector((1, 0, 0)) if s == 'L' else Vector((-1, 0, 0))
    if J['wrist' + s].x < 0:
        inner = Vector((1, 0, 0))
    else:
        inner = Vector((-1, 0, 0))
    pc = w + d * 0.08
    a = pc + fwd * 0.02 + inner * 0.05
    b = pc + fwd * 0.04 + inner * 0.1 - d * 0.035
    c = pc + fwd * 0.045 + inner * 0.115 - d * 0.07
    th = tube(f'thumb{s}', [tuple(a), tuple(a.lerp(b, 0.5)), tuple(b), tuple(b.lerp(c, 0.6)), tuple(c)],
              [0.046, 0.047, 0.044, 0.036, 0.014], seg=10, part=part, rig='hand')
    fix_normals(palm)
    fix_normals(th)
    return [palm, th]


def star_patch(target, cy=1.06, R=0.15, r=0.074, thick=0.012):
    """Puffy rounded five-point star projected onto the chest."""
    bvh = kit._bvh_of(target)
    pts = []
    for k in range(10):
        a = math.pi * k / 5
        rad = R if k % 2 == 0 else r
        pts.append((rad * math.sin(a), rad * math.cos(a)))
    for _ in range(2):  # chaikin rounding
        new = []
        for i in range(len(pts)):
            p0, p1 = pts[i], pts[(i + 1) % len(pts)]
            new.append((0.8 * p0[0] + 0.2 * p1[0], 0.8 * p0[1] + 0.2 * p1[1]))
            new.append((0.2 * p0[0] + 0.8 * p1[0], 0.2 * p0[1] + 0.8 * p1[1]))
        pts = new
    N = len(pts)
    rings = [(1.0, 0.0), (0.9, 0.85), (0.5, 1.0)]

    def proj(x, y):
        loc, nrm, _, _ = bvh.ray_cast(B(Vector((x, cy + y, -0.6))), B((0, 0, 1)) - B((0, 0, 0)))
        return G(loc) if loc is not None else Vector((x, cy + y, -0.19))
    verts = []
    for f, hgt in rings:
        for (x, y) in pts:
            verts.append(tuple(proj(x * f, y * f) + Vector((0, 0, -0.004 - thick * hgt))))
    verts.append(tuple(proj(0, 0) + Vector((0, 0, -0.004 - thick))))
    faces = []
    for j in range(len(rings) - 1):
        for i in range(N):
            a, b = j * N + i, j * N + (i + 1) % N
            faces.append((a, b, b + N, a + N))
    c = len(verts) - 1
    last = (len(rings) - 1) * N
    for i in range(N):
        faces.append((last + i, last + (i + 1) % N, c))
    o = mesh_from('star', verts, faces, part='tertiary', rig='torso')
    fix_normals(o)
    return o


def uni_hem(hem=HEM_Y, rx=0.25, rz=0.18, h=0.07):
    return loft('hemband', [
        {'c': (0, hem - 0.01, 0.0), 'rx': rx - 0.012, 'rz': rz - 0.012, 'n': 2.6},
        {'c': (0, hem, 0.0), 'rx': rx + 0.004, 'rz': rz + 0.004, 'n': 2.6},
        {'c': (0, hem + h * 0.5, 0.0), 'rx': rx + 0.01, 'rz': rz + 0.01, 'n': 2.6},
        {'c': (0, hem + h, 0.0), 'rx': rx - 0.004, 'rz': rz - 0.004, 'n': 2.6},
        {'c': (0, hem + h + 0.01, 0.0), 'rx': rx - 0.02, 'rz': rz - 0.02, 'n': 2.6},
    ], seg=18, cap0=False, cap1=False, part='primary', shade=0, rig='torso')


def uni_sleeves(radii=(0.114, 0.109, 0.105, 0.105, 0.106)):
    objs = []
    for s in ('L', 'R'):
        sl = tube('sleeve' + s, [tuple(p) for p in sleeve_path(s)], list(radii), seg=8, cap0=True, cap1=False, part='primary', rig='arm')
        subsurf(sl, 1)
        objs.append(sl)
        wr, el = J['wrist' + s], J['elbow' + s]
        d = (wr - el).normalized()
        c = tube('cuff' + s, [tuple(wr - d * 0.05), tuple(wr - d * 0.012), tuple(wr + d * 0.02)], [radii[-1] + 0.012, radii[-1] + 0.016, radii[-1] + 0.006],
                 seg=16, cap0=False, cap1=True, part='primary', shade=-1, rig='arm')
        objs.append(c)
    return objs


def cloud_collar3(y=1.32, rx=0.168, rz=0.142, n=7, r=0.108):
    """Tall chunky cloud collar: a ring of 7 big round puffs (front puff centred under the chin) and a
    smaller upper tier stacked toward the chin, offset half a puff."""
    objs = []
    for i in range(n):
        a = 2 * math.pi * i / n
        fb = 0.5 + 0.5 * math.cos(a)            # 1 at the front
        rr = r * (0.94 + 0.12 * fb)
        c = (rx * math.sin(a), y - 0.012 * fb, 0.012 - rz * math.cos(a))
        objs.append(ellipsoid(f'puff{i}', c, (rr * 1.02, rr * 0.98, rr), seg=12, rings=6, part='white', rig='torso'))
    for i, a in enumerate((-1.35, -0.45, 0.45, 1.35)):   # upper tier, offset half a puff (the back is under the helmet)
        c = (0.118 * math.sin(a), y + 0.08, 0.012 - 0.1 * math.cos(a))
        objs.append(ellipsoid(f'puffup{i}', c, (0.078, 0.07, 0.076), seg=8, rings=5, part='white', rig='torso'))
    return objs


# wing lobes in the wing plane (u out, v up): centre u, v, angle (deg), half-length, half-height, half-thickness
WING3 = [
    (0.17, 0.065, 14, 0.175, 0.056, 0.03),     # leading arm, sweeping up and out to a round tip
    (0.145, 0.0, -2, 0.13, 0.05, 0.027),
    (0.09, -0.047, -22, 0.088, 0.045, 0.026),  # short inner feather
]


def wing3(s, k=1.06):
    """Compact puffy white cartoon wing: a round leading arm and two round feathers below it (the
    trailing edge reads as three scallops), set under the back of the cloud collar, swept up and back
    so from the front only the tips peek out beside the collar."""
    root = Vector((s * 0.1, 1.1, 0.17))
    back = math.radians(46)
    up = math.radians(18)
    U = Vector((s * math.cos(back), 0.0, math.sin(back)))
    U = (U * math.cos(up) + Vector((0, 1, 0)) * math.sin(up)).normalized()
    side = Vector((0, 1, 0)).cross(U).normalized()
    V = U.cross(side).normalized()
    if V.y < 0:
        V = -V
    N = U.cross(V).normalized()
    objs = []
    for i, (cu, cv, ang, a, b, th) in enumerate(WING3):
        an = math.radians(ang)
        du = U * math.cos(an) + V * math.sin(an)
        dv = V * math.cos(an) - U * math.sin(an)
        c = root + U * cu * k + V * cv * k
        objs.append(oell(f'wing{s}_{i}', c, (du, dv, N), (a * k, b * k, th), seg=14, rings=7, part='white', shade=1, rig='torso'))
    return objs


def tail3(target, r=0.045, gap=0.056, n=12):
    """Fat S-curved rainbow tail: four round locks (pink, yellow, mint, sky from the rider's left) side by
    side along one spline from under the collar, bowing out off the back (a lobe in profile), first to
    the rider's right then left, and hanging past the hoodie hem with tapered, curled tips."""
    bvh = kit._bvh_of(target)
    parts = [PINK, YEL, MINT, SKY]
    ctrl = [Vector((0.0, 1.27, 0.0)), Vector((0.06, 1.1, 0.0)), Vector((0.04, 0.94, 0.0)),
            Vector((-0.04, 0.8, 0.0)), Vector((-0.085, 0.71, 0.0)), Vector((-0.07, 0.665, 0.0))]
    path = resample(catmull(ctrl, 60), n)
    off_out = [0.0, 0.04, 0.09, 0.115, 0.11, 0.085, 0.06]   # off the back surface, by t

    def outk(t):
        x = t * (len(off_out) - 1)
        k = min(len(off_out) - 2, int(x))
        return off_out[k] + (off_out[k + 1] - off_out[k]) * (x - k)
    objs = []
    for i, part in enumerate(parts):
        pts, radii = [], []
        for k in range(n + 1):
            t = k / n
            p = path[k]
            d = (path[min(n, k + 1)] - path[max(0, k - 1)])
            d.z = 0
            d.normalize()
            lat = Vector((-d.y, d.x, 0.0))
            if lat.x < 0:
                lat = -lat
            tip = math.sqrt(max(0.0, 1 - ((t - 0.78) / 0.22) ** 2)) ** 0.8 if t > 0.78 else 1.0
            o = (i - 1.5) * gap * (0.6 + 0.4 * tip)
            tw = math.radians(28) * smooth(0.3, 0.85, t)      # the bundle twists: locks stack in depth lower down
            q = p + lat * (o * math.cos(tw))
            dz = o * math.sin(tw)
            loc, nn, _, _ = bvh.ray_cast(B((q.x, q.y, 0.6)), B((0, 0, -1)) - B((0, 0, 0)))
            zb = G(loc).z if loc is not None else 0.2
            if q.y < HEM_Y + 0.02:       # below the hoodie: keep the back plane of the hem
                zb = max(zb, 0.2)
            rt = math.sqrt(max(0.0, 1 - ((0.08 - t) / 0.08) ** 2)) if t < 0.08 else 1.0
            rr = r * max(0.12, min(tip, rt)) * (0.9 + 0.1 * smooth(0.0, 0.3, t))
            z = zb + rr * 0.6 + outk(t) - 0.012 * abs(i - 1.5) * smooth(0.2, 0.6, t) * (1 - smooth(0.3, 0.85, t)) + dz
            pts.append((q.x, q.y, z))
            radii.append((max(0.003, rr), max(0.003, rr)))
        o = tube(f'tail{i}', pts, radii, seg=6, part=part, rig='torso', up=(0, 0, 1))
        fix_normals(o)
        objs.append(o)
    return objs


def build_top():
    new_scene()
    body = loft('torso', torso_sections(), seg=20, cap0=True, cap1=False, part='primary', rig='torso')
    objs = [body, uni_hem()]
    objs += uni_sleeves()
    objs += mitten2('L') + mitten2('R')
    objs += cloud_collar3()
    objs.append(star_patch(body))
    objs += wing3(-1) + wing3(1)
    objs += tail3(body)
    pal = dict(RAINBOW, primary=HOODIE, white=CLOUD, trim=MITT, tertiary=STAR)
    pal.update(secondary=R_PINK, tertiary=STAR, detail1=R_MINT, detail2=R_SKY, white=CLOUD)
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}', palette=pal)


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
RING_LO, RING_N, RING_R = 0.318, 4, 0.033      # four touching rainbow rings from mid-shin down
RING_HI = RING_LO + RING_N * RING_R * 2


def shin_point(s, y):
    knee, ank = J['knee' + s], J['ankle' + s]
    t = (y - ank.y) / (knee.y - ank.y)
    sx = -1 if s == 'L' else 1
    return Vector((ank.x + (knee.x - ank.x) * t + sx * 0.02, y, 0.0))


def ring(name, c, R, rr, ru, part, na=20, nphi=7):
    """Chunky torus around a vertical axis: major radius R, tube half-width rr (radial), ru (up)."""
    verts, faces = [], []
    for i in range(na):
        a = 2 * math.pi * i / na
        dv = Vector((math.sin(a), 0, -math.cos(a)))
        for j in range(nphi):
            ph = 2 * math.pi * j / nphi
            verts.append(tuple(Vector(c) + dv * (R + rr * math.cos(ph)) + Vector((0, ru * math.sin(ph), 0))))
    for i in range(na):
        for j in range(nphi):
            a0, a1 = i * nphi + j, i * nphi + (j + 1) % nphi
            b0, b1 = ((i + 1) % na) * nphi + j, ((i + 1) % na) * nphi + (j + 1) % nphi
            faces.append((a0, b0, b1, a1))
    o = mesh_from(name, verts, faces, part=part, rig='leg')
    fix_normals(o)
    return o


def warmer(s):
    objs = []
    order = [SKY, MINT, YEL, PINK]   # bottom -> top
    for k in range(RING_N):
        y = RING_LO + RING_R * (2 * k + 1)
        c = shin_point(s, y)
        objs.append(ring(f'ring{s}{k}', c, 0.126, 0.049, RING_R * 1.24, order[k], na=18, nphi=8))
    # core sleeve under the rings so nothing shows through between them
    a, b = shin_point(s, RING_LO - 0.01), shin_point(s, RING_HI + 0.02)
    objs.append(tube(f'core{s}', [tuple(a), tuple(b)], [0.12, 0.12], seg=14, cap0=False, cap1=False, part=MINT, shade=-1, rig='leg'))
    return objs


def uni_leg(s, r_top=0.138, r_mid=0.158, r_low=0.15, bottom=RING_HI - 0.008, n=10, seg=16):
    """Straight baggy lilac trouser leg (slightly elliptic, a little outward so the legs part),
    with a soft roll that tucks under the top rainbow ring."""
    hip, knee = J['hip' + s], J['knee' + s]
    sx = -1 if s == 'L' else 1
    top = hip + Vector((sx * 0.02, -0.01, 0))
    low = shin_point(s, bottom)
    pts, radii = [], []
    for i in range(n + 1):
        f = i / n
        p = top.lerp(low, f)
        r = r_top + (r_mid - r_top) * smooth(0, 0.45, f) + (r_low - r_mid) * smooth(0.5, 0.85, f)
        r -= 0.045 * smooth(0.9, 1.0, f)
        pts.append(p)
        radii.append((r * 0.9, r))
    return tube('leg' + s, [tuple(p) for p in pts], radii, seg=seg, cap0=True, cap1=True, part='primary', rig='leg', up=(1, 0, 0))


def build_bottom():
    new_scene()
    pel = loft('pelvis', [
        {'c': (0, 0.72, 0.0), 'rx': 0.16, 'rz': 0.11, 'n': 2.0},
        {'c': (0, 0.77, 0.0), 'rx': 0.21, 'rz': 0.145, 'n': 2.1},
        {'c': (0, 0.83, 0.0), 'rx': 0.205, 'rz': 0.14, 'n': 2.1},
    ], seg=20, cap0=True, cap1=True, part='primary', rig='pelvis')
    objs = [pel]
    objs += [uni_leg('L'), uni_leg('R')]
    objs += warmer('L') + warmer('R')
    pal = dict(primary=PANTS, secondary=R_PINK, tertiary=R_YEL, detail1=R_MINT, detail2=R_SKY)
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}', palette=pal)


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
SOLE_H = 0.08
B_HW = 0.172             # sole half-width (the upper sits ~0.01 inside it): wide enough to swallow the pant hem
B_TOE, B_HEEL = -0.31, 0.19
B_OUT = 0.014            # boots sit a little outboard of the ankles so the pair doesn't merge
CUFF_LO, CUFF_HI = 0.205, 0.348


def bx(s):
    return boot_x(s) + (-B_OUT if s == 'L' else B_OUT)


def hoof_sole(s, h=SOLE_H, hw=B_HW, toe=B_TOE, heel=B_HEEL):
    """Rounded gold hoof sole: a slab with a fully rounded rim that sits flush with the upper at the
    sides and heel and runs out mainly at the toe, with a small V hoof cleft at the front centre."""
    x = bx(s)
    cz, hl = (toe + heel) / 2, (heel - toe) / 2
    rows = [(0.0, 0.03), (0.08, 0.011), (0.22, 0.002), (0.4, 0.0), (0.6, 0.0), (0.78, 0.005), (0.9, 0.015), (0.97, 0.028), (1.0, 0.042)]
    secs = [{'c': (x, y * h, cz), 'rx': hw - ins, 'rz': hl - ins, 'n': 2.4} for (y, ins) in rows]
    o = loft('hoof' + s, secs, seg=24, part='sole', rig='knee' + s)

    def notch(p):
        f = max(0.0, (cz - p.z) / hl - 0.7) / 0.3
        return Vector((p.x, p.y, p.z + 0.022 * f * math.exp(-((p.x - x) / 0.022) ** 2)))
    deform(o, notch)
    return o


def hoof_upper(s, y0=SOLE_H - 0.015, top=CUFF_LO + 0.06, hw=B_HW - 0.008, toe=B_TOE + 0.025, heel=B_HEEL - 0.012):
    """Cloud-white rounded boot: a round shaft over the ankle with a domed toe running forward."""
    x = bx(s)
    rz = (heel - 0.0) * 0.95                  # shaft round, centred just behind the ankle
    zc = heel - rz
    toe_push = (zc - rz) - toe                # extra length at the front at the bottom
    secs = []
    n = 10
    for i in range(n + 1):
        t = i / n
        y = y0 + (top - y0) * t
        bulge = math.sin(min(1.0, t * 1.6 + 0.2) * math.pi * 0.5)
        rx = hw * (0.94 + 0.06 * bulge) * (1 - 0.2 * smooth(0.4, 1.0, t))
        dz = toe_push * math.sqrt(max(0.0, 1 - (t / 0.72) ** 2)) ** 1.1 + 0.003
        secs.append({'c': (x, y, zc), 'rx': rx, 'rz': rz * (1 - 0.2 * smooth(0.4, 1.0, t)), 'n': 2.3, 'dz': dz})
    return loft('upper' + s, secs, seg=20, cap0=False, cap1=True, part='white', rig='knee' + s)


def fluffy_cuff(name, c, R, r_rad, r_up, lobes, amp, na=40, nphi=9, rig='torso', sx=1.0):
    """Tall fluffy cuff: a fat round torus whose outside swells into `lobes` round puffs."""
    verts, faces = [], []
    for i in range(na):
        a = 2 * math.pi * i / na
        L = 0.5 + 0.5 * math.cos(lobes * a)
        dv = Vector((math.sin(a) * sx, 0, -math.cos(a)))
        for j in range(nphi):
            ph = 2 * math.pi * j / nphi
            rr = r_rad + amp * L
            ru = r_up + amp * 0.6 * L
            verts.append(tuple(Vector(c) + dv * (R + rr * math.cos(ph)) + Vector((0, ru * math.sin(ph), 0))))
    for i in range(na):
        for j in range(nphi):
            a0, a1 = i * nphi + j, i * nphi + (j + 1) % nphi
            b0, b1 = ((i + 1) % na) * nphi + j, ((i + 1) % na) * nphi + (j + 1) % nphi
            faces.append((a0, b0, b1, a1))
    o = mesh_from(name, verts, faces, part='secondary', rig=rig)
    fix_normals(o)
    return o


def build_feet():
    new_scene()
    objs = []
    for s in ('L', 'R'):
        x = bx(s)
        objs.append(hoof_upper(s))
        objs.append(hoof_sole(s))
        cy = (CUFF_LO + CUFF_HI) / 2
        zc = B_HEEL - B_HEEL * 0.95
        # big fluffy bubblegum cuff, wider than the pant hem and the upper so it always reads
        objs.append(fluffy_cuff('cuff' + s, (x, cy, zc + 0.004), 0.142, 0.046, (CUFF_HI - CUFF_LO) / 2 - 0.012, 7, 0.02,
                                na=35, nphi=10, rig='knee' + s, sx=0.95))
    pal = dict(white=BOOT, sole=SOLE, secondary=CUFF)
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}', palette=pal)


if __name__ == '__main__':
    for w in [a for a in sys.argv[1:] if a != 'none'] or ([] if 'none' in sys.argv else ['head', 'top', 'bottom', 'feet']):
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
