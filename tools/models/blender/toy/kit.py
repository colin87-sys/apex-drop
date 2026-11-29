"""Shared toy-rider building blocks on top of lib.py.

Every character script (tools/models/blender/toy/chars/<name>.py) composes these: the base helmet
shell, visor, ear cups, hoodie body, sleeves, gloves, baggy legs and boots, plus helpers for the
bold sheet graphics (zigzag / chevron / flame bands that hug a body) and toy surface treatments
(fur clumps, puffer quilting).

Coordinates are GAME space (Y up, rider faces -Z, +X = rider's right). Proportions are matched to
the concept sheet base_rider.png with tools/models/toy/sheet_compare.py.
"""
import math
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from lib import *  # noqa: F401,F403
from lib import J, B, G, mesh_from, loft, tube, ellipsoid, rbox, cylinder, subsurf, solidify, deform, fix_normals, smooth

# ---------------------------------------------------------------------------------------------
# proportions (from the base sheet)
# ---------------------------------------------------------------------------------------------
HC = J['head']                 # helmet centre
HR = (0.31, 0.29, 0.305)       # helmet radii x, y, z
HEM_Y = 0.76                   # hoodie hem height
COLLAR_Y = 1.36
BOOT_TOP = 0.22


def helmet_point(az, el, grow=0.0, hc=None, hr=None):
    """Point on the helmet ellipsoid. az 0 = front (-Z), + toward the rider's right (+X); el up."""
    hc = hc or HC
    hr = hr or HR
    x = math.sin(az) * math.cos(el)
    y = math.sin(el)
    z = -math.cos(az) * math.cos(el)
    return Vector((hc.x + x * (hr[0] + grow), hc.y + y * (hr[1] + grow), hc.z + z * (hr[2] + grow)))


def helmet_normal(az, el):
    p = helmet_point(az, el) - HC
    return Vector((p.x / HR[0] ** 2, p.y / HR[1] ** 2, p.z / HR[2] ** 2)).normalized()


# Visor window on the helmet (angles): matches base_helmet.png (wide, sits a little below centre).
VISOR = dict(az_half=0.92, el_lo=-0.6, el_hi=0.42, sq=3.2)


def superellipse_patch(name, fn, nu=16, nv=10, sq=3.2, shrink=1.0, uv=False, **kw):
    """Rounded-rectangle patch: fn(uu, vv) -> game point for uu, vv in [-1, 1] (superellipse disc)."""
    verts, faces, uvs = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u = i / nu * 2 - 1
            v = j / nv * 2 - 1
            r = max(abs(u), abs(v))
            if r > 0:
                k = (abs(u) ** sq + abs(v) ** sq) ** (1 / sq)
                s = r / k
                uu, vv = u * s, v * s
            else:
                uu, vv = 0.0, 0.0
            verts.append(tuple(fn(uu * shrink, vv * shrink)))
            uvs.append(((uu + 1) / 2, (vv + 1) / 2))
    W = nu + 1
    for j in range(nv):
        for i in range(nu):
            a = j * W + i
            faces.append((a, a + W, a + W + 1, a + 1))
    obj = mesh_from(name, verts, faces, **kw)
    if uv:
        me = obj.data
        lay = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:
                lay.data[li].uv = uvs[me.loops[li].vertex_index]
    return obj


def visor_patch(name, grow, shrink=1.0, uv=False, v=None, nu=16, nv=10, **kw):
    v = dict(VISOR, **(v or {}))
    mid = (v['el_lo'] + v['el_hi']) / 2
    half = (v['el_hi'] - v['el_lo']) / 2
    obj = superellipse_patch(name, lambda uu, vv: helmet_point(uu * v['az_half'], mid + vv * half, grow),
                             nu=nu, nv=nv, sq=v['sq'], shrink=shrink, uv=uv, **kw)
    # outward normals
    me = obj.data
    c = G(me.polygons[len(me.polygons) // 2].center)
    n = G(me.polygons[len(me.polygons) // 2].normal)
    if n.dot(c - HC) < 0:
        me.flip_normals()
    return obj


# ---------------------------------------------------------------------------------------------
# HELMET pieces
# ---------------------------------------------------------------------------------------------
def helmet_shell(part='primary', paint=None, seg=28, rings=16, hr=None):
    shell = ellipsoid('shell', HC, hr or HR, seg=seg, rings=rings, part=part, rig='head', paint=paint)
    subsurf(shell, 1)
    return shell


def visor(part='visor', v=None, bulge=0.016, thick=0.014):
    """Dark glossy visor glass sitting proud of the shell."""
    vis = visor_patch('visor', bulge, v=v, part=part, rig='head', nu=18, nv=12)
    # a little domed: push the middle out
    deform(vis, lambda p: p + helmet_normal(0, 0) * 0.0)
    solidify(vis, thick)
    subsurf(vis, 1)
    return vis


def visor_rim(part='trim', v=None, r=0.012, grow=0.02, scale=1.03, n=56):
    v = dict(VISOR, **(v or {}))
    mid = (v['el_lo'] + v['el_hi']) / 2
    half = (v['el_hi'] - v['el_lo']) / 2
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        u, w = math.cos(a), math.sin(a)
        k = (abs(u) ** v['sq'] + abs(w) ** v['sq']) ** (1 / v['sq'])
        u, w = u / k * scale, w / k * scale
        pts.append(helmet_point(u * v['az_half'], mid + w * half, grow))
    pts.append(pts[0])
    return tube('visor_rim', pts, [r] * len(pts), seg=8, cap0=False, cap1=False, part=part, rig='head')


def screen(v=None):
    """The eye screen (runtime draws expressions on it): uv 0..1 across the visor."""
    return visor_patch('screen_src', 0.034, shrink=0.86, uv=True, v=v, nu=12, nv=8, part='visor', rig='head')


def ear_cups(part='robot', cap_part=None, r=0.118, depth=0.08, y=None, z=None, cap_r=0.085, band=True, band_part=None):
    """Round headphone ear cups (+ optional headband arcing over the top, as on the base sheet)."""
    objs = []
    y = HC.y - 0.06 if y is None else y
    z = HC.z + 0.03 if z is None else z
    for s in (-1, 1):
        x = s * (HR[0] - 0.01 + depth / 2)
        cup = cylinder(f'cup{s}', (x, y, z), r, depth, seg=24, axis='x', part=part, rig='head')
        b = cup.modifiers.new('bevel', 'BEVEL'); b.width = 0.024; b.segments = 3; b.limit_method = 'ANGLE'
        cup['_smooth_after'] = 1
        objs.append(cup)
        cap = cylinder(f'cupcap{s}', (x + s * (depth / 2 + 0.006), y, z), cap_r, 0.018, seg=24, axis='x', part=cap_part or part, shade=-1 if not cap_part else 0, rig='head')
        b = cap.modifiers.new('bevel', 'BEVEL'); b.width = 0.008; b.segments = 2; b.limit_method = 'ANGLE'
        cap['_smooth_after'] = 1
        objs.append(cap)
    if band:
        pts = []
        for i in range(25):
            el = math.pi * i / 24  # from +X side over the top to -X side
            a = math.pi / 2 if el < math.pi / 2 else -math.pi / 2
            ang = el
            pts.append(Vector((HC.x + math.cos(ang) * (HR[0] + 0.016), y + math.sin(ang) * (HC.y - y + HR[1] * 0.97), HC.z + 0.07 - 0.03 * math.sin(ang))))
        objs.append(tube('headband', pts, [(0.032, 0.013)] * len(pts), seg=10, part=band_part or part, rig='head', up=(0, 0, 1)))
    return objs


def neck(part='dark'):
    return cylinder('neck', (0, J['neck'].y + 0.03, 0.0), 0.085, 0.12, seg=16, part=part, rig='head')


def finish_head(objs, out_name, palette, eyes='pill', eye_colour=None, v=None, extras=None):
    from lib import finalize
    import os
    ex = {'toyScreen': {'eyes': eyes, 'colour': eye_colour or palette.get('glow', '#4ef2ff')}}
    if extras:
        ex.update(extras)
    return finalize(objs, os.path.join(OUT, out_name + '.glb'), screen=screen(v), name=out_name, palette=palette, extras=ex)


# ---------------------------------------------------------------------------------------------
# TOP pieces
# ---------------------------------------------------------------------------------------------
def torso_sections(hem=HEM_Y, rx=0.235, rz=0.17, flare=0.012, collar=COLLAR_Y, n=2.6):
    return [
        {'c': (0, hem, 0.0), 'rx': rx + flare, 'rz': rz + flare * 0.7, 'n': n},
        {'c': (0, hem + 0.07, 0.0), 'rx': rx + flare * 0.6, 'rz': rz + flare * 0.4, 'n': n},
        {'c': (0, 0.98, 0.0), 'rx': rx - 0.01, 'rz': rz - 0.005, 'n': n},
        {'c': (0, 1.12, -0.01), 'rx': rx, 'rz': rz + 0.01, 'n': n},
        {'c': (0, 1.2, -0.005), 'rx': rx - 0.02, 'rz': rz, 'n': n},
        {'c': (0, 1.27, 0.005), 'rx': rx - 0.07, 'rz': rz - 0.03, 'n': 2.3},
        {'c': (0, collar, 0.015), 'rx': 0.115, 'rz': 0.1, 'n': 2.0},
    ]


def torso_body(name='torso', part='primary', shade=0, paint=None, **kw):
    t = loft(name, torso_sections(**kw), seg=28, cap0=True, cap1=False, part=part, shade=shade, rig='torso', paint=paint)
    subsurf(t, 1)
    return t


def hem_band(part='primary', shade=-1, hem=HEM_Y, rx=0.25, rz=0.183, h=0.07):
    band = loft('hemband', [
        {'c': (0, hem - 0.01, 0.0), 'rx': rx - 0.012, 'rz': rz - 0.012, 'n': 2.6},
        {'c': (0, hem, 0.0), 'rx': rx + 0.004, 'rz': rz + 0.004, 'n': 2.6},
        {'c': (0, hem + h * 0.5, 0.0), 'rx': rx + 0.01, 'rz': rz + 0.01, 'n': 2.6},
        {'c': (0, hem + h, 0.0), 'rx': rx - 0.004, 'rz': rz - 0.004, 'n': 2.6},
        {'c': (0, hem + h + 0.01, 0.0), 'rx': rx - 0.02, 'rz': rz - 0.02, 'n': 2.6},
    ], seg=28, cap0=False, cap1=False, part=part, shade=shade, rig='torso')
    subsurf(band, 1)
    return band


def hood_back(part='primary', shade=-1):
    """Bunched hood resting on the upper back, visible in side and back views."""
    hood = loft('hood', [
        {'c': (0, 1.16, 0.1), 'rx': 0.12, 'rz': 0.05},
        {'c': (0, 1.24, 0.13), 'rx': 0.2, 'rz': 0.08},
        {'c': (0, 1.33, 0.14), 'rx': 0.22, 'rz': 0.09},
        {'c': (0, 1.4, 0.115), 'rx': 0.2, 'rz': 0.08},
        {'c': (0, 1.43, 0.07), 'rx': 0.14, 'rz': 0.05},
    ], seg=16, part=part, shade=shade, rig='torso')
    subsurf(hood, 1)
    return hood


def collar_ring(part='primary', shade=-1, y=COLLAR_Y - 0.02, rx=0.13, rz=0.115, r=0.03):
    pts = [(rx * math.cos(a), y - 0.025 * max(0.0, -math.sin(a)), 0.015 + rz * math.sin(a)) for a in [2 * math.pi * i / 24 for i in range(25)]]
    return tube('collar', pts, [r] * 25, seg=10, cap0=False, cap1=False, part=part, shade=shade, rig='torso')


def sleeve_path(s, ext=0.02):
    sh, el, wr = J['shoulder' + s], J['elbow' + s], J['wrist' + s]
    inward = Vector((0.07 if s == 'L' else -0.07, 0.02, 0))
    return [sh + inward, sh.lerp(el, 0.5), el, el.lerp(wr, 0.5), wr + (wr - el).normalized() * ext]


def sleeves(part='primary', radii=(0.105, 0.1, 0.097, 0.097, 0.098), cuff=True, cuff_part=None, cuff_shade=-1):
    objs = []
    for s in ('L', 'R'):
        sl = tube('sleeve' + s, [tuple(p) for p in sleeve_path(s)], list(radii), seg=16, cap0=True, cap1=False, part=part, rig='arm')
        subsurf(sl, 1)
        objs.append(sl)
        if cuff:
            wr, el = J['wrist' + s], J['elbow' + s]
            d = (wr - el).normalized()
            c = tube('cuff' + s, [tuple(wr - d * 0.04), tuple(wr + d * 0.02)], [radii[-1] + 0.008, radii[-1] + 0.004], seg=16, cap0=False, cap1=True,
                     part=cuff_part or part, shade=cuff_shade, rig='arm')
            subsurf(c, 1)
            objs.append(c)
    return objs


def glove(s, part='dark', cuff_part=None, scale=1.32, fingers=3, claws=None):
    """Chunky toy glove: a mitten palm, `fingers` fat fingers and a thumb, along the forearm."""
    k = scale
    objs = []
    d = (J['wrist' + s] - J['elbow' + s]).normalized()
    fwd = Vector((0, 0, -1))
    w = J['wrist' + s]
    palm_c = w + d * 0.06 * k
    side = d.cross(fwd).normalized()
    palm = ellipsoid(f'palm{s}', tuple(palm_c), (0.072 * k, 0.07 * k, 0.062 * k), seg=14, rings=10, part=part, rig='hand')
    objs.append(palm)
    offs = [(-0.036, 0.0, 0.036)] if fingers == 3 else [(-0.045, -0.015, 0.015, 0.045)]
    for i, off in enumerate(offs[0]):
        base = palm_c + d * 0.05 * k + fwd * off * k
        tip = base + d * 0.055 * k
        f = tube(f'finger{s}{i}', [tuple(base), tuple(base.lerp(tip, 0.5)), tuple(tip)], [0.027 * k, 0.028 * k, 0.022 * k], seg=10, part=part, rig='hand')
        objs.append(f)
        if claws:
            cl = tube(f'claw{s}{i}', [tuple(tip), tuple(tip + d * 0.03 * k + fwd * 0.004)], [0.016 * k, 0.004 * k], seg=8, part=claws, rig='hand')
            objs.append(cl)
    th = tube(f'thumb{s}', [tuple(palm_c + fwd * 0.045 * k), tuple(palm_c + fwd * 0.085 * k + d * 0.03 * k)], [0.028 * k, 0.022 * k], seg=10, part=part, rig='hand')
    objs.append(th)
    if cuff_part:
        cuff = tube(f'gcuff{s}', [tuple(w - d * 0.012), tuple(w + d * 0.03)], [0.08 * k, 0.076 * k], seg=16, part=cuff_part, rig='hand')
        objs.append(cuff)
    return objs


def gloves(**kw):
    return glove('L', **kw) + glove('R', **kw)


# ---------------------------------------------------------------------------------------------
# BOTTOM pieces
# ---------------------------------------------------------------------------------------------
def pelvis_body(part='primary', shade=0, rx=0.26, rz=0.17, top=0.95, paint=None):
    p = loft('pelvis', [
        {'c': (0, 0.68, 0.0), 'rx': rx - 0.02, 'rz': rz - 0.01, 'n': 2.3},
        {'c': (0, 0.8, 0.0), 'rx': rx, 'rz': rz, 'n': 2.3},
        {'c': (0, top, 0.0), 'rx': rx - 0.015, 'rz': rz - 0.01, 'n': 2.3},
    ], seg=24, cap0=True, cap1=True, part=part, shade=shade, rig='pelvis', paint=paint)
    subsurf(p, 1)
    return p


def leg_path(s, bottom=None):
    hip, knee, ank = J['hip' + s], J['knee' + s], J['ankle' + s]
    sx = -1 if s == 'L' else 1
    top = hip + Vector((sx * 0.01, 0.04, 0))
    bottom = 0.13 if bottom is None else bottom
    low = Vector((ank.x, bottom, ank.z))
    return [top, top.lerp(knee, 0.5), knee, knee.lerp(low, 0.5), low]


def baggy_leg(s, part='primary', shade=0, r_top=0.15, r_knee=0.145, r_low=0.145, bunch=3, bunch_amp=0.026, paint=None, bottom=None):
    """Baggy trouser leg: wide, with stacked bunching rolls above the ankle (base sheet)."""
    path = leg_path(s, bottom)
    pts, radii = [], []
    n = 22
    poly = path
    # resample along the polyline
    seglen = [(poly[i + 1] - poly[i]).length for i in range(len(poly) - 1)]
    L = sum(seglen)
    for i in range(n + 1):
        t = i / n * L
        j = 0
        while j < len(seglen) - 1 and t > seglen[j]:
            t -= seglen[j]
            j += 1
        p = poly[j].lerp(poly[j + 1], min(1.0, t / seglen[j]))
        f = i / n
        r = r_top + (r_knee - r_top) * smooth(0, 0.5, f) + (r_low - r_knee) * smooth(0.5, 1.0, f)
        if bunch and f > 0.42:
            w = (f - 0.42) / 0.58
            r += bunch_amp * (0.5 + 0.5 * math.cos(w * bunch * 2 * math.pi)) * smooth(0.0, 0.2, w)
        pts.append(p)
        radii.append((r, r * 1.02))
    leg = tube('leg' + s, [tuple(p) for p in pts], radii, seg=18, cap0=True, cap1=True, part=part, shade=shade, rig='leg', up=(1, 0, 0), paint=paint)
    subsurf(leg, 1)
    return leg


# ---------------------------------------------------------------------------------------------
# BOOT pieces
# ---------------------------------------------------------------------------------------------
def boot_x(s):
    return J['ankle' + s].x


def sneaker(s, part='primary', sole_part='white', sole_h=0.07, length=0.4, width=0.3, top=0.3, cz=-0.035, toe_drop=0.5, collar_part=None):
    """Chunky rounded boot: thick light sole, bulbous toe box, ankle shaft up to `top` (base/boot sheets).
    Returns [sole, upper(, collar)]; add laces, tabs and sole graphics in the character script."""
    x = boot_x(s)
    objs = []
    sole = rbox('sole' + s, (x, sole_h / 2, cz), (width, sole_h, length), bevel=0.03, segs=3, part=sole_part, rig='foot')
    objs.append(sole)
    w2, l2 = width / 2, length / 2
    upper = loft('upper' + s, [
        {'c': (x, sole_h - 0.01, cz), 'rx': w2 - 0.008, 'rz': l2 - 0.01, 'n': 2.5},
        {'c': (x, sole_h + 0.05, cz), 'rx': w2 - 0.01, 'rz': l2 - 0.015, 'n': 2.4},
        {'c': (x, sole_h + 0.1, cz + 0.02), 'rx': w2 - 0.02, 'rz': l2 - 0.05, 'n': 2.3},
        {'c': (x, top - 0.05, cz + 0.05), 'rx': w2 - 0.03, 'rz': 0.105, 'n': 2.2},
        {'c': (x, top, cz + 0.055), 'rx': w2 - 0.028, 'rz': 0.11, 'n': 2.2},
    ], seg=20, cap0=False, cap1=True, part=part, rig='foot')
    # round the toe box: pull the front-top down
    deform(upper, lambda p, x=x: Vector((p.x, p.y - max(0.0, -(p.z - cz + 0.04)) * toe_drop * max(0.0, p.y - sole_h), p.z)))
    subsurf(upper, 2)
    objs.append(upper)
    if collar_part:
        col = tube('bcollar' + s, [(x, top - 0.03, cz + 0.055), (x, top + 0.012, cz + 0.055)], [(w2 - 0.012, 0.122), (w2 - 0.016, 0.118)],
                   seg=18, cap0=False, cap1=True, part=collar_part, rig='foot', up=(1, 0, 0))
        subsurf(col, 1)
        objs.append(col)
    return objs


OUT = None  # set by the char scripts (output folder)


def set_out(path):
    global OUT
    OUT = path


# ---------------------------------------------------------------------------------------------
# BOLD GRAPHICS that hug a body: bands with zigzag / chevron / flame edges
# ---------------------------------------------------------------------------------------------
def _bvh_of(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    return BVHTree.FromObject(obj, dg)


def zigzag(n, amp, phase=0.0):
    """triangle wave over angle: returns f(theta) in [-amp, amp]."""
    def f(th):
        t = (th / (2 * math.pi) * n + phase) % 1.0
        return amp * (4 * abs(t - 0.5) - 1)
    return f


def chevron(amp, centre=0.0, width=math.pi):
    """V shape: lowest at `centre`, rising `amp` at +-width."""
    def f(th):
        d = abs((th - centre + math.pi) % (2 * math.pi) - math.pi)
        return amp * min(1.0, d / width)
    return f


def flames(n, amp, sharp=2.2, phase=0.0, jitter=0.35):
    """licking flame tongues: peaks of height amp (pointy, rounded valleys)."""
    def f(th):
        t = (th / (2 * math.pi) * n + phase) % 1.0
        k = int((th / (2 * math.pi) * n + phase) // 1)
        h = 1.0 - jitter * (0.5 + 0.5 * math.sin(k * 2.3 + 1.1))
        return amp * h * (1 - abs(2 * t - 1)) ** sharp
    return f


def conform_band(name, target, a, b, lo, hi, th0=-math.pi, th1=math.pi, nu=96, nv=4, offset=0.006, thick=0.008,
                 part='secondary', shade=0, rig='torso', closed=None):
    """A thin shell that hugs `target` (an object whose surface surrounds the axis a->b, game coords).

    lo(theta), hi(theta): band edges as distance (metres) along the axis from `a`. theta = 0 faces the
    front (-Z), +pi/2 the rider's right (+X). The band is ray-cast onto the target's evaluated surface
    (apply subsurf etc. first or keep modifiers - the evaluated mesh is used), pushed out by `offset`
    and solidified by `thick`. Use it for stripes, zigzags, chevrons and flames.
    """
    a, b = Vector(a), Vector(b)
    ax = (b - a)
    L = ax.length
    ax.normalize()
    fwd0 = Vector((0, 0, -1))
    fwd = (fwd0 - ax * fwd0.dot(ax)).normalized()
    right = ax.cross(fwd).normalized()
    if right.x < 0:
        right = -right
    bvh = _bvh_of(target)
    closed = (abs((th1 - th0) - 2 * math.pi) < 1e-6) if closed is None else closed
    cols = nu if closed else nu + 1
    verts = []
    for j in range(nv + 1):
        t = j / nv
        for i in range(cols):
            th = th0 + (th1 - th0) * i / nu
            s = lo(th) + (hi(th) - lo(th)) * t
            P = a + ax * s
            d = fwd * math.cos(th) + right * math.sin(th)
            hit = None
            origin = B(P)
            loc, nrm, _, _ = bvh.ray_cast(origin, B(d) - B((0, 0, 0)))
            if loc is None:
                # fall back: cast inward from far outside
                o2 = B(P + d * 1.0)
                loc, nrm, _, _ = bvh.ray_cast(o2, B(-d) - B((0, 0, 0)))
            if loc is None:
                hit = P + d * 0.1
                nrm_g = d
            else:
                hit = G(loc)
                nrm_g = G(nrm).normalized()
                if nrm_g.dot(d) < 0:
                    nrm_g = -nrm_g
            verts.append(tuple(hit + nrm_g * offset))
    faces = []
    for j in range(nv):
        for i in range(nu if closed else nu):
            i2 = (i + 1) % cols if closed else i + 1
            a0, a1 = j * cols + i, j * cols + i2
            faces.append((a0, a1, a1 + cols, a0 + cols))
    obj = mesh_from(name, verts, faces, part=part, shade=shade, rig=rig)
    me = obj.data
    c = G(me.polygons[0].center)
    n = G(me.polygons[0].normal)
    axp = a + ax * (c - a).dot(ax)
    if n.dot(c - axp) < 0:
        me.flip_normals()
    if thick:
        solidify(obj, thick)
    return obj


def body_axis(y0, y1, x=0.0, z=0.0):
    return (x, y0, z), (x, y1, z)


def leg_axis(s, y0=None, y1=None):
    """Axis along the lower leg (knee -> boot top) for conform_band on trousers."""
    knee, ank = J['knee' + s], J['ankle' + s]
    return tuple(Vector((ank.x, BOOT_TOP, ank.z))), tuple(J['hip' + s])


# ---------------------------------------------------------------------------------------------
# SURFACE treatments
# ---------------------------------------------------------------------------------------------
def fur_clumps(obj, size=0.06, strength=0.035, seed=0):
    """Big rounded fur clumps (vinyl-toy fur): Voronoi-cell bumps along the normal."""
    tex = bpy.data.textures.new(f'clump{seed}', 'VORONOI')
    tex.distance_metric = 'DISTANCE'
    tex.color_mode = 'INTENSITY'
    tex.weight_1 = 1.0
    tex.weight_2 = 0.0
    tex.noise_scale = size
    tex.noise_intensity = 1.0
    m = obj.modifiers.new('clumps', 'DISPLACE')
    m.texture = tex
    m.texture_coords = 'GLOBAL'
    m.strength = -strength
    m.mid_level = 0.5
    return obj


def quilt_rings(obj, y0, pitch, depth=0.18, axis_x=0.0, axis_z=0.0, y_from_game=True):
    """Puffer quilting: radial bulges in horizontal bands every `pitch` metres (pinched seams)."""
    def fn(p):
        f = ((p.y - y0) / pitch) % 1.0
        k = 1.0 + depth * (math.sin(math.pi * f) ** 0.6 - 0.65)
        return Vector((axis_x + (p.x - axis_x) * k, p.y, axis_z + (p.z - axis_z) * k))
    return deform(obj, fn)


def quilt_along(obj, a, b, pitch, depth=0.18):
    """Puffer quilting along an arbitrary axis (sleeves, legs)."""
    a, b = Vector(a), Vector(b)
    ax = (b - a).normalized()

    def fn(p):
        s = (p - a).dot(ax)
        c = a + ax * s
        f = (s / pitch) % 1.0
        k = 1.0 + depth * (math.sin(math.pi * f) ** 0.6 - 0.65)
        return c + (p - c) * k
    return deform(obj, fn)
