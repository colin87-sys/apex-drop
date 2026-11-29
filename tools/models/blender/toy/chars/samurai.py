"""Samurai toy rider: helmet, top, bottom, boots from the samurai_*.png concept sheets.

Helmet: ink-black kabuto dome with a brim, a wide flared neck guard of three stacked dark-olive
rounded plates around the back and sides, one tall lime crescent-moon crest rising from the forehead
(hero shape), a black oni mask over the lower face with two bone-white fangs, grey ear cups, lime
slant eyes on the screen.
Top: black wrap jacket (V lapels, short flared skirt below the belt), light-grey inner hood/collar,
big rounded dark-olive shoulder plates of three stacked bands, a dark-olive chest panel, a thick
twisted lime rope belt with a front bow knot and two hanging tassels, chunky black gloves.
Bottom: very wide black hakama with a lime waistband, a short dark-olive armour skirt of plates
around the front, sides and back, a bone-white jagged mountain range around each lower leg.
Boots: chunky black split-toe tabi, dark-olive rolled cuff, lime strap over the instep, thick
bone-white sole.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/samurai.py [head|top|bottom|feet ...]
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
NAME = 'samurai'

BLACK = '#232325'      # ink-black helmet / jacket / hakama
BLACK2 = '#2c2c2f'     # gloves / boot upper (a hair lighter so they read)
MASK = '#3a3a3f'      # oni mask: a step lighter than the black face
OLIVE = '#4a4d37'      # dark-olive armour
OLIVE2 = '#63664c'     # the top sheet's armour reads a step lighter
GLOVE = '#424246'
LIME = '#b6ff00'      # pushed past the sheet's #c0e522: the toy shader desaturates it
EYE = '#6c9e00'       # screen colour (the runtime multiplies it by 2.2)
BONE = '#e6ddcc'
GREY = '#8a888b'       # ear cups
LGREY = '#c6c5c8'      # inner hood / collar
VISOR = '#07090d'

HC, HR = kit.HC, kit.HR
FACE_V = dict(el_lo=-0.3, el_hi=0.4)   # visor window: shortened at the bottom for the oni mask


# ---------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------
def oriented_ellipsoid(name, c, r, ax, ay, az, seg=16, rings=10, **kw):
    o = ellipsoid(name, (0, 0, 0), r, seg=seg, rings=rings, **kw)
    c, ax, ay, az = Vector(c), Vector(ax), Vector(ay), Vector(az)
    deform(o, lambda p: c + ax * p.x + ay * p.y + az * p.z)
    fix_normals(o)
    return o


def sweep_plate(name, centre, axis, ref, th0, th1, h_top, h_bot, r_top, r_bot, thick, nth=24, nsec=10,
                s0=1.0, s1=1.0, sq=4.0, hfun=None, part='primary', shade=0, rig='torso', round_ends=True):
    """A rounded armour plate swept around `axis` (through `centre`) over angles th0..th1.

    The cross-section is a rounded rectangle in the (radius, height) plane running from
    (r_top, h_top) to (r_bot, h_bot) with thickness `thick` outward. th = 0 points along `ref`,
    + toward axis x ref. s0 / s1 scale the radius along ref / axis x ref (elliptical plates).
    hfun(th) adds a height offset per angle."""
    C, A = Vector(centre), Vector(axis).normalized()
    R0 = Vector(ref)
    R0 = (R0 - A * R0.dot(A)).normalized()
    R1 = A.cross(R0).normalized()
    # cross-section (r, h) loop
    mr, mh = (r_top + r_bot) / 2, (h_top + h_bot) / 2
    ur, uh = r_bot - r_top, h_bot - h_top
    L = math.hypot(ur, uh)
    ur, uh = ur / L, uh / L
    nr, nh = uh, -ur          # outward normal of the slanted section (points away from the axis)
    if nr < 0:
        nr, nh = -nr, -nh
    sec = []
    for k in range(nsec):
        a = 2 * math.pi * k / nsec
        c, s = math.cos(a), math.sin(a)
        cu = math.copysign(abs(c) ** (2 / sq), c)
        cn = math.copysign(abs(s) ** (2 / sq), s)
        sec.append((mr + nr * thick / 2 + ur * L / 2 * cu + nr * thick / 2 * cn,
                    mh + nh * thick / 2 + uh * L / 2 * cu + nh * thick / 2 * cn))
    verts, faces = [], []
    ths = [th0 + (th1 - th0) * i / nth for i in range(nth + 1)]
    for i, th in enumerate(ths):
        dirv = R0 * (math.cos(th) * s0) + R1 * (math.sin(th) * s1)
        dh = hfun(th) if hfun else 0.0
        k_end = 1.0
        if round_ends and (i == 0 or i == nth):
            k_end = 0.55
        for (r, h) in sec:
            # shrink the end rings toward the section centre (rounded plate ends)
            rr = mr + nr * thick / 2 + (r - mr - nr * thick / 2) * k_end
            hh = mh + nh * thick / 2 + (h - mh - nh * thick / 2) * k_end
            verts.append(tuple(C + A * (hh + dh) + dirv * rr))
    n = nsec
    for i in range(nth):
        for k in range(n):
            a0, a1 = i * n + k, i * n + (k + 1) % n
            faces.append((a0, a1, a1 + n, a0 + n))
    faces.append(tuple(range(0, n)))
    faces.append(tuple(reversed(range(nth * n, nth * n + n))))
    o = mesh_from(name, verts, faces, part=part, shade=shade, rig=rig)
    fix_normals(o)
    return o


def tri_report(objs):
    """debug: evaluated triangle count per object (SAMURAI_TRIS=1)."""
    if not os.environ.get('SAMURAI_TRIS'):
        return
    import bpy
    dg = bpy.context.evaluated_depsgraph_get()
    tot = 0
    for o in objs:
        me = o.evaluated_get(dg).to_mesh()
        n = sum(len(p.vertices) - 2 for p in me.polygons)
        tot += n
        print(f'  {o.name:14s} {n}')
    print('  TOTAL', tot)


def ring_path(rx, rz, y, n=2.0, seg=48, cz=0.0):
    return [Vector((x, y, cz + z)) for (x, z) in superellipse(rx, rz, n, seg)]


def twisted_rope(name, path, r, strands=3, twists_per_m=28.0, depth=0.22, seg=12, closed=True, **kw):
    """A rope: tube along a path whose cross-section has `strands` round lobes; the section (vertices
    included) rotates along the path so the lobes read as clean helical strands."""
    pts = [Vector(p) for p in path]
    N = len(pts)
    L = sum((pts[(i + 1) % N] - pts[i]).length for i in range(N if closed else N - 1))
    turns = max(1, round(twists_per_m * L)) if closed else twists_per_m * L   # whole turns so a closed rope meets itself
    verts, faces = [], []
    s_acc = 0.0
    up = Vector((0, 1, 0))
    for i, p in enumerate(pts):
        if i:
            s_acc += (p - pts[i - 1]).length
        nxt, prv = pts[(i + 1) % N], pts[(i - 1) % N]
        d = (nxt - prv).normalized()
        side = d.cross(up)
        if side.length < 1e-4:
            side = d.cross(Vector((1, 0, 0)))
        side.normalize()
        fw = side.cross(d).normalized()
        phi = 2 * math.pi * turns * s_acc / L / strands
        for k in range(seg):
            a = 2 * math.pi * k / seg
            lobe = abs(math.cos(strands * a / 2)) ** 0.7       # round bumps, creases between strands
            rr = r * (1 - depth + depth * lobe)
            verts.append(tuple(p + side * math.cos(a + phi) * rr + fw * math.sin(a + phi) * rr))
    rows = N if closed else N - 1
    for i in range(rows):
        i2 = (i + 1) % N
        for k in range(seg):
            a0, a1 = i * seg + k, i * seg + (k + 1) % seg
            b0, b1 = i2 * seg + k, i2 * seg + (k + 1) % seg
            faces.append((a0, b0, b1, a1))
    o = mesh_from(name, verts, faces, **kw)
    fix_normals(o)
    return o


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
# The sheet's kabuto sits lower and squatter than the base egg (dome top ~1.91, eyes ~1.555, guard
# bottom ~1.29; px/m calibrated on the helmet sheet), so the head has its own centre/radii and builds
# its own visor + screen.
HC2 = Vector((0.0, 1.6, 0.0))
HR2 = (0.30, 0.27, 0.30)
FACE_V = dict(az_half=0.9, el_lo=-0.47, el_hi=0.22, sq=3.0)
DOME_C = Vector((0.0, 1.585, 0.045))
DOME_R = (0.312, 0.325, 0.335)
DOME_N = 2.15         # superellipse exponent of the dome profile (squarer shoulders than a sphere)


def hp(az, el, grow=0.0):
    return kit.helmet_point(az, el, grow, HC2, HR2)


def face_patch(name, grow, shrink=1.0, uv=False, nu=14, nv=8, **kw):
    v = FACE_V
    mid = (v['el_lo'] + v['el_hi']) / 2
    half = (v['el_hi'] - v['el_lo']) / 2
    obj = superellipse_patch(name, lambda uu, vv: hp(uu * v['az_half'], mid + vv * half, grow),
                             nu=nu, nv=nv, sq=v['sq'], shrink=shrink, uv=uv, **kw)
    me = obj.data
    c = G(me.polygons[len(me.polygons) // 2].center)
    n = G(me.polygons[len(me.polygons) // 2].normal)
    if n.dot(c - HC2) < 0:
        me.flip_normals()
    return obj


# eye screen: geometry covers the visible face window only; its uvs are a sub-window of the eye cell
# so the runtime 'tall' eyes land at the sheet's size and spacing (0.055 x 0.115, 0.22 apart).
EYE_EL = -0.15                 # eye centre elevation (y ~1.555)
EYE_AZU, EYE_ELV = 0.85, 0.76  # half-spans (rad) of the full uv cell
SCR = dict(az_half=0.74, el_lo=-0.43, el_hi=0.1)


def eye_screen(grow=0.03, nu=12, nv=8):
    verts, faces, uvs = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u = i / nu * 2 - 1
            v = j / nv * 2 - 1
            r = max(abs(u), abs(v))
            if r > 0:
                k = (abs(u) ** 3.2 + abs(v) ** 3.2) ** (1 / 3.2)
                u, v = u * r / k, v * r / k
            az = u * SCR['az_half']
            el = (SCR['el_lo'] + SCR['el_hi']) / 2 + v * (SCR['el_hi'] - SCR['el_lo']) / 2
            verts.append(tuple(hp(az, el, grow)))
            uvs.append((0.5 + az / (2 * EYE_AZU), 0.5 + (el - EYE_EL) / (2 * EYE_ELV)))
    W = nu + 1
    for j in range(nv):
        for i in range(nu):
            a = j * W + i
            faces.append((a, a + W, a + W + 1, a + 1))
    obj = mesh_from('screen_src', verts, faces, part='visor', rig='head')
    me = obj.data
    lay = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li in poly.loop_indices:
            lay.data[li].uv = uvs[me.loops[li].vertex_index]
    c = G(me.polygons[len(me.polygons) // 2].center)
    n = G(me.polygons[len(me.polygons) // 2].normal)
    if n.dot(c - HC2) < 0:
        me.flip_normals()
    return obj


def _sp(c, n):
    return math.copysign(abs(c) ** (2 / n), c)


def dome_point(az, el, grow=0.0):
    ce, se = _sp(math.cos(el), DOME_N), _sp(math.sin(el), DOME_N)
    # the back of the bowl flares out toward the rim like a bell (sheet side view)
    back = max(0.0, -math.cos(az)) * max(0.0, 1 - el / 0.7) ** 2 * 0.035
    return Vector((DOME_C.x + math.sin(az) * ce * (DOME_R[0] + grow + back * 0.4),
                   DOME_C.y + se * (DOME_R[1] + grow),
                   DOME_C.z - math.cos(az) * ce * (DOME_R[2] + grow + back)))


def rim_y(az):
    """Kabuto bowl rim: level with the dome's widest line at the back/sides, rising to ~1.66 over the brow."""
    return DOME_C.y + 0.075 * max(0.0, math.cos(az)) ** 1.5


def rim_el(az):
    s = max(-1.0, min(1.0, (rim_y(az) - DOME_C.y) / DOME_R[1]))
    # invert the superellipse sin: se = |sin el|^(2/n)
    return math.asin(math.copysign(abs(s) ** (DOME_N / 2), s))


def kabuto_dome(seg=28, rings=7):
    """Ink-black bowl with a small rolled under-lip (no brim ring)."""
    verts, faces = [], []
    rows = []
    for j in range(rings + 1):
        t = j / rings
        rows.append(t)
    lip = [(-0.012, -0.004), (-0.022, -0.024)]   # (dy, grow) rows below the rim, curling in
    nring = 0
    for (dy, gr) in reversed(lip):
        for i in range(seg):
            az = 2 * math.pi * i / seg
            p = dome_point(az, rim_el(az), gr)
            p.y += dy
            verts.append(tuple(p))
        nring += 1
    for t in rows:
        for i in range(seg):
            az = 2 * math.pi * i / seg
            e0 = rim_el(az)
            el = e0 + (math.pi / 2 - 0.02 - e0) * (1 - (1 - t) ** 1.4)
            verts.append(tuple(dome_point(az, el)))
        nring += 1
    for j in range(nring - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, a + seg, b + seg, b))
    faces.append(tuple(range((nring - 1) * seg, nring * seg)))
    o = mesh_from('dome', verts, faces, part='primary', rig='head')
    fix_normals(o)
    return o


def brow_visor():
    """Mabisashi: a black lip across the forehead, angled forward-down over the eyes, plus the crest tab."""
    o = sweep_plate('brow', (0.0, 0.0, DOME_C.z), (0, 1, 0), (0, 0, -1), -1.32, 1.32, 1.722, 1.622, 0.262, 0.296, 0.05,
                    nth=20, nsec=8, s0=1.0, s1=1.04, part='primary', shade=0, rig='head')
    tab = rbox('crestmount', (0, 1.672, -0.305), (0.15, 0.075, 0.05), bevel=0.02, segs=2, part='primary', rig='head')
    return [o, tab]


def neck_guard():
    """Shikoro: three dark-olive plates stepping out like a bell around the back and sides, each
    tucked under the one above; plus the turned-back cheek flaps (fukigaeshi) framing the face."""
    objs = []
    spec = [  # y_top, y_bot, r_top, r_bot, half angle from the back
        (1.592, 1.47, 0.262, 0.312, 1.8),
        (1.49, 1.376, 0.278, 0.334, 1.75),
        (1.396, 1.282, 0.292, 0.352, 1.7),
    ]
    for k, (yt, yb, rt, rb, half) in enumerate(spec):
        objs.append(sweep_plate(f'guard{k}', (0.0, 0.0, DOME_C.z), (0, 1, 0), (0, 0, 1), -half, half, yt, yb, rt, rb, 0.042,
                                nth=18, nsec=8, s0=1.1, s1=1.0, part='secondary', rig='head',
                                hfun=lambda th: -0.012 * math.cos(th)))
    for s in (-1, 1):
        th0, th1 = (1.0, 1.66) if s < 0 else (-1.66, -1.0)
        objs.append(sweep_plate(f'cheek{s}', (0.0, 0.0, 0.0), (0, 1, 0), (0, 0, -1), th0, th1, 1.65, 1.35, 0.262, 0.378, 0.04,
                                nth=8, nsec=8, part='secondary', shade=-1, rig='head'))
    return objs


def crest():
    """Tall acid-lime crescent moon on the forehead tab (hero shape): a flat plate with rounded edges,
    tapering to sharp tips, leaning back ~18 degrees."""
    tilt = math.radians(18)
    upv = Vector((0, math.cos(tilt), math.sin(tilt)))
    nrm = Vector((0, -math.sin(tilt), math.cos(tilt)))
    base = Vector((0, 1.695, -0.3))
    Ro = 0.252                       # outer circle, centred Ro above the base
    ci, ri = 0.335, 0.205           # inner circle centre height / radius
    tip_x = 0.185
    ph_t = math.pi - math.asin(tip_x / Ro)
    ps_t = math.pi - math.asin(tip_x / ri)
    n, seg = 30, 10
    verts, faces = [], []
    for k in range(n + 1):
        t = -1 + 2 * k / n
        ph, ps = t * ph_t, t * ps_t
        O = Vector((Ro * math.sin(ph), 0, Ro - Ro * math.cos(ph)))
        I = Vector((ri * math.sin(ps), 0, ci - ri * math.cos(ps)))
        M, D = (O + I) / 2, (O - I) / 2
        th = 0.023 * (1 - abs(t) ** 4) ** 0.5 + 0.004
        Mw = base + Vector((M.x, 0, 0)) + upv * M.z
        Dw = Vector((D.x, 0, 0)) + upv * D.z
        for q in range(seg):
            a = 2 * math.pi * q / seg
            cu, cn = _sp(math.cos(a), 3.5), _sp(math.sin(a), 3.5)
            verts.append(tuple(Mw + Dw * cu + nrm * th * cn))
    for k in range(n):
        for q in range(seg):
            a0, a1 = k * seg + q, k * seg + (q + 1) % seg
            faces.append((a0, a0 + seg, a1 + seg, a1))   # outward winding (tips close to a point)
    c = mesh_from('crest', verts, faces, part='tertiary', rig='head')
    return [c]


def oni_mask():
    """Black mempo over the lower face, close to the face: a raised ridge along its top edge that dips
    at the nose (the sheet's bat-wing line under the eyes), and two big bone-white fangs."""
    objs = []
    el_lo, el_hi, az_half = -1.1, -0.47, 0.98

    def top_el(uu):
        return el_hi - 0.07 * math.exp(-(uu / 0.22) ** 2) + 0.04 * uu * uu

    def fn(uu, vv):
        t = (vv + 1) / 2
        el = el_lo + (top_el(uu) - el_lo) * t
        az = uu * az_half * (1 - 0.15 * (1 - t))
        bump = 0.018 + 0.018 * (1 - uu * uu) * (1 - t) + 0.035 * (1 - t) ** 2 * (1 - uu * uu)
        return hp(az, el, bump)
    m = superellipse_patch('mask', fn, nu=14, nv=6, sq=3.0, part='dark', rig='head')
    me = m.data
    c = G(me.polygons[len(me.polygons) // 2].center)
    n = G(me.polygons[len(me.polygons) // 2].normal)
    if n.dot(c - HC2) < 0:
        me.flip_normals()
    solidify(m, 0.02)
    objs.append(m)
    # ridge along the top edge
    pts = []
    N = 16
    for i in range(N + 1):
        uu = -0.92 + 1.84 * i / N
        pts.append(tuple(hp(uu * az_half, top_el(uu) - 0.02, 0.045)))
    objs.append(tube('ridge', pts, [(0.034, 0.03)] * (N + 1), seg=8, part='dark', shade=0, rig='head', up=(0, 1, 0)))
    for s in (-1, 1):
        x = s * 0.118
        root = Vector((x, 1.43, -0.262))
        pts = [root + Vector((0, 0.02, 0.03)), root, root + Vector((0, -0.045, -0.006)), root + Vector((0, -0.098, 0.004))]
        objs.append(tube(f'fang{s}', [tuple(p) for p in pts], [0.03, 0.034, 0.023, 0.003], seg=10, part='white', rig='head'))
    return objs


def cups(r=0.105, y=1.6, z=0.03, depth=0.07, cap_r=0.075, cx=0.345):
    """Big grey ear cups proud of the helmet at the temples."""
    objs = []
    for s in (-1, 1):
        x = s * cx
        cup = cylinder(f'cup{s}', (x, y, z), r, depth, seg=20, axis='x', part='robot', rig='head')
        b = cup.modifiers.new('bevel', 'BEVEL'); b.width = 0.024; b.segments = 2; b.limit_method = 'ANGLE'
        cup['_smooth_after'] = 1
        objs.append(cup)
        cap = cylinder(f'cupcap{s}', (x + s * (depth / 2 + 0.004), y, z), cap_r, 0.012, seg=20, axis='x', part='robot', shade=-1, rig='head')
        b = cap.modifiers.new('bevel', 'BEVEL'); b.width = 0.005; b.segments = 1; b.limit_method = 'ANGLE'
        cap['_smooth_after'] = 1
        objs.append(cap)
    return objs


def build_head():
    new_scene()
    from lib import finalize
    shell = ellipsoid('shell', tuple(HC2), HR2, seg=18, rings=10, part='primary', rig='head')
    vis = face_patch('visor', 0.014, part='visor', rig='head', nu=12, nv=6)
    solidify(vis, 0.014)
    objs = [shell, vis, kabuto_dome()]
    objs += brow_visor()
    objs += neck_guard()
    objs += crest()
    objs += oni_mask()
    objs += cups()
    objs.append(neck('dark'))
    tri_report(objs)
    scr = eye_screen()
    palette = {'primary': BLACK, 'secondary': OLIVE, 'tertiary': LIME, 'white': BONE, 'robot': GREY,
               'dark': MASK, 'visor': VISOR, 'glow': LIME}
    return finalize(objs, os.path.join(OUT, f'toy_head_{NAME}.glb'), screen=scr, name=f'toy_head_{NAME}', palette=palette,
                    extras={'toyScreen': {'eyes': 'tall', 'colour': EYE}})


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
JHEM = 0.62
BELT_Y = 0.852


def jacket_body():
    """Black wrap jacket: cinched at the rope belt, a short flared skirt below it."""
    secs = [
        {'c': (0, JHEM, 0.0), 'rx': 0.302, 'rz': 0.222, 'n': 2.5},
        {'c': (0, JHEM + 0.03, 0.0), 'rx': 0.305, 'rz': 0.223, 'n': 2.5},
        {'c': (0, 0.74, 0.0), 'rx': 0.3, 'rz': 0.218, 'n': 2.5},
        {'c': (0, 0.8, 0.0), 'rx': 0.288, 'rz': 0.208, 'n': 2.5},
        {'c': (0, BELT_Y, 0.0), 'rx': 0.242, 'rz': 0.178, 'n': 2.5},
        {'c': (0, 0.97, 0.0), 'rx': 0.226, 'rz': 0.168, 'n': 2.5},
        {'c': (0, 1.08, -0.008), 'rx': 0.235, 'rz': 0.178, 'n': 2.5},
        {'c': (0, 1.17, -0.006), 'rx': 0.226, 'rz': 0.172, 'n': 2.5},
        {'c': (0, 1.25, 0.004), 'rx': 0.18, 'rz': 0.145, 'n': 2.3},
        {'c': (0, 1.31, 0.01), 'rx': 0.14, 'rz': 0.115, 'n': 2.1},
        {'c': (0, COLLAR_Y, 0.015), 'rx': 0.112, 'rz': 0.098, 'n': 2.0},
    ]
    t = loft('torso', secs, seg=24, cap0=True, cap1=False, part='primary', rig='torso')
    return t


def shoulder_plates(s):
    """Three stacked rounded olive bands wrapping the shoulder / upper arm (sode)."""
    sx = -1 if s == 'L' else 1
    sh, el = J['shoulder' + s], J['elbow' + s]
    d = (el - sh).normalized()           # down the arm
    perp = Vector((d.y, -d.x, 0))
    if perp.y < 0:
        perp = -perp                      # outward-up, perpendicular to the arm
    objs = []
    top = sh + Vector((sx * -0.02, 0.0, 0))
    spec = [(0.0, 0.082, 0.108, 0.128), (0.074, 0.082, 0.122, 0.142), (0.148, 0.084, 0.136, 0.156)]
    for k, (s0, h, rt, rb) in enumerate(spec):
        objs.append(sweep_plate(f'sode{s}{k}', tuple(top), tuple(-d), tuple(perp), -1.85, 1.85, -s0, -s0 - h, rt, rb, 0.044,
                                nth=8, nsec=6, s0=1.0, s1=1.1, part='secondary', rig='arm'))
    return objs


def chest_panel(torso):
    a, b = body_axis(0.7, 1.4)
    half = 0.86

    def lo(th):
        u = abs(th) / half
        return 0.21 + 0.06 * smooth(0.4, 1.0, u)

    def hi(th):
        u = abs(th) / half
        return 0.385 - 0.012 * smooth(0.8, 1.0, u)
    return conform_band('chest', torso, a, b, lo, hi, th0=-half, th1=half, nu=14, nv=2, offset=0.004, thick=0.026,
                        part='secondary', rig='torso', closed=False)


def lapels():
    """Wrap-jacket V: two raised black lapel rolls crossing over the chest above the panel."""
    objs = []
    for s in (-1, 1):
        pts = [(s * 0.105, 1.335, -0.07), (s * 0.08, 1.27, -0.145), (s * 0.04, 1.18, -0.178), (s * -0.004, 1.105, -0.19)]
        objs.append(tube(f'lapel{s}', pts, [0.024, 0.024, 0.022, 0.016], seg=8, part='primary', shade=0, rig='torso'))
    pts = [(0.02, BELT_Y - 0.03, -0.196), (0.04, 0.74, -0.218), (0.06, JHEM + 0.02, -0.232)]
    objs.append(tube('wrapedge', pts, [0.014, 0.014, 0.014], seg=6, part='primary', shade=0, rig='torso'))
    return objs


def grey_hood():
    """Light-grey inner hood bunched around the neck: a thick roll in front, a soft hood at the back."""
    objs = []
    pts = []
    for i in range(21):
        a = 2 * math.pi * i / 20
        # V dip at the front (a = -pi/2 is the front)
        front = max(0.0, -math.sin(a))
        pts.append((0.135 * math.cos(a), COLLAR_Y - 0.01 - 0.12 * front ** 2, 0.015 + 0.125 * math.sin(a)))
    objs.append(tube('collar', pts, [0.055] * 21, seg=6, cap0=False, cap1=False, part='white', rig='torso'))
    hood = hood_back(part='white', shade=0)
    hood.modifiers.remove(hood.modifiers['subsurf'])
    objs.append(hood)
    return objs


def rope_belt():
    """Fat twisted lime rope with a front bow (knot + two loops), two cords and two bell tassels."""
    objs = []
    path = ring_path(0.262, 0.194, BELT_Y, n=2.5, seg=46)
    objs.append(twisted_rope('rope', path, 0.04, strands=3, twists_per_m=7.0, depth=0.3, seg=9, part='tertiary', rig='torso'))
    zf = -0.222
    objs.append(ellipsoid('knot', (0, BELT_Y + 0.008, zf - 0.035), (0.036, 0.04, 0.03), seg=10, rings=6, part='tertiary', rig='torso'))
    for s in (-1, 1):
        loop = []
        for i in range(13):
            a = 2 * math.pi * i / 12
            loop.append((s * (0.073 + 0.04 * math.cos(a)), BELT_Y + 0.012 + 0.03 * math.sin(a) + 0.008 * math.cos(a), zf - 0.032))
        objs.append(tube(f'bow{s}', loop, [0.02] * 13, seg=6, cap0=False, cap1=False, part='tertiary', rig='torso'))
        x0 = s * 0.022
        cord = [(x0, BELT_Y - 0.02, zf - 0.04), (x0 + s * 0.02, BELT_Y - 0.075, zf - 0.046), (x0 + s * 0.042, 0.745, zf - 0.054)]
        objs.append(tube(f'cord{s}', cord, [0.018, 0.017, 0.017], seg=8, part='tertiary', rig='hips'))
        cx = x0 + s * 0.045
        objs.append(tube(f'tassel{s}', [(cx, 0.758, zf - 0.054), (cx, 0.745, zf - 0.055), (cx, 0.715, zf - 0.057),
                                        (cx, 0.672, zf - 0.06), (cx, 0.652, zf - 0.06)],
                         [0.018, 0.03, 0.042, 0.056, 0.05], seg=12, part='tertiary', rig='hips'))
    return objs


def mitt(s):
    """Big soft black mitten: a round palm, one fused finger block and a fat thumb (no knuckle points)."""
    sx = -1 if s == 'L' else 1
    w, el = J['wrist' + s], J['elbow' + s]
    da = (w - el).normalized()
    d = (da * 0.45 + Vector((0, -1, 0)) * 0.55).normalized()     # the mitt hangs more downward than the forearm
    fwd = Vector((0, 0, -1))
    side = d.cross(fwd).normalized()
    inward = Vector((-sx, 0, 0))
    objs = []
    pc = w + da * 0.02 + d * 0.08
    objs.append(oriented_ellipsoid(f'palm{s}', pc, (0.1, 0.096, 0.086), side, d, fwd, seg=11, rings=7, part='dark', rig='hand'))
    fc = pc + d * 0.088 - inward * 0.012
    objs.append(oriented_ellipsoid(f'mittf{s}', fc, (0.092, 0.088, 0.08), side, d, fwd, seg=11, rings=7, part='dark', rig='hand'))
    t0 = pc + inward * 0.06 + fwd * 0.014
    t1 = pc + inward * 0.1 + d * 0.06 + fwd * 0.028
    objs.append(tube(f'thumb{s}', [tuple(t0), tuple(t0.lerp(t1, 0.5)), tuple(t1)], [0.042, 0.042, 0.035], seg=12, part='dark', rig='hand'))
    return objs


def build_top():
    new_scene()
    torso = jacket_body()
    objs = [torso]
    objs += grey_hood()
    objs += lapels()
    objs.append(chest_panel(torso))
    objs += rope_belt()
    sl = sleeves('primary', radii=(0.112, 0.108, 0.108, 0.118, 0.124), cuff_shade=-1)
    for o in sl:
        o.modifiers.remove(o.modifiers['subsurf'])
    objs += sl
    objs += shoulder_plates('L') + shoulder_plates('R')
    objs += mitt('L') + mitt('R')
    tri_report(objs)
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}',
                    palette={'primary': BLACK, 'secondary': OLIVE2, 'tertiary': LIME, 'white': LGREY, 'dark': GLOVE})


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
def hakama_leg(s):
    """Very wide hakama leg: a bell that balloons out toward the ankle, then rounds in like a bag
    onto the boot (no separate cuff)."""
    sx = -1 if s == 'L' else 1
    prof = [  # y, x centre, rx, rz
        (0.93, 0.11, 0.1, 0.15),
        (0.76, 0.125, 0.12, 0.162),
        (0.6, 0.145, 0.142, 0.178),
        (0.45, 0.17, 0.166, 0.198),
        (0.33, 0.193, 0.192, 0.22),
        (0.26, 0.205, 0.206, 0.232),
        (0.215, 0.203, 0.196, 0.226),
        (0.185, 0.196, 0.172, 0.204),
        (0.168, 0.188, 0.13, 0.16),
        (0.162, 0.182, 0.07, 0.09),
    ]
    # densify the profile (Catmull-Rom) instead of subdividing: smooth bell, controlled triangle count
    dense = []
    P = [prof[0]] + prof + [prof[-1]]
    for i in range(1, len(P) - 2):
        for k in range(2 if i < len(P) - 3 else 3):
            t = k / 2
            t2, t3 = t * t, t * t * t
            dense.append(tuple(0.5 * (2 * P[i][c] + (-P[i - 1][c] + P[i + 1][c]) * t + (2 * P[i - 1][c] - 5 * P[i][c] + 4 * P[i + 1][c] - P[i + 2][c]) * t2
                                      + (-P[i - 1][c] + 3 * P[i][c] - 3 * P[i + 1][c] + P[i + 2][c]) * t3) for c in range(4)))
    pts = [(sx * x, y, 0.0) for y, x, rx, rz in dense]
    radii = [(rx, rz) for y, x, rx, rz in dense]
    leg = tube('leg' + s, pts, radii, seg=20, cap0=True, cap1=True, part='primary', rig='leg', up=(0, 0, -1))
    return leg


# Mountain motif measured off the bottom sheet (front view): u runs across the motif (0 = inner foot,
# 1 = outer foot), heights in metres. A clean band: top = peaks, bottom = a parallel snow line with notches.
MTN_TOP = [(0.0, 0.2), (0.365, 0.415), (0.513, 0.322), (0.57, 0.358), (0.8, 0.252), (1.0, 0.2)]
MTN_LOW = [(0.0, 0.2), (0.214, 0.262), (0.258, 0.25), (0.378, 0.292), (0.54, 0.246), (0.57, 0.262), (0.814, 0.208), (1.0, 0.2)]


def _pl(pts, u):
    for (u0, y0), (u1, y1) in zip(pts, pts[1:]):
        if u0 <= u <= u1:
            return y0 + (y1 - y0) * (u - u0) / max(1e-9, u1 - u0)
    return pts[-1][1]


def surface_decal(name, target, axis_x, cols, nv=2, offset=0.004, thick=0.0, part='white', rig='leg'):
    """A thin flush decal on `target` around the vertical axis at x = axis_x. cols: [(th, y_lo, y_hi)];
    th 0 faces front (-Z), +pi/2 toward +X. Rays are cast horizontally from the axis."""
    bvh = kit._bvh_of(target)
    verts, faces = [], []
    for j in range(nv + 1):
        t = j / nv
        for th, lo, hi in cols:
            y = lo + (hi - lo) * t
            P = Vector((axis_x, y, 0.0))
            d = Vector((math.sin(th), 0.0, -math.cos(th)))
            loc, nrm, _, _ = bvh.ray_cast(B(P + d * 1.0), B(-d) - B((0, 0, 0)))
            if loc is None:
                hit, n = P + d * 0.2, d
            else:
                hit, n = G(loc), G(nrm).normalized()
                if n.dot(d) < 0:
                    n = -n
            verts.append(tuple(hit + n * offset))
    W = len(cols)
    for j in range(nv):
        for i in range(W - 1):
            a0 = j * W + i
            faces.append((a0, a0 + 1, a0 + 1 + W, a0 + W))
    o = mesh_from(name, verts, faces, part=part, rig=rig)
    me = o.data
    c, n = G(me.polygons[0].center), G(me.polygons[0].normal)
    if n.dot(c - Vector((axis_x, c.y, 0.0))) < 0:
        me.flip_normals()
    if thick:
        solidify(o, thick)
    return o


def mountains(leg, s):
    """Bone-white mountain bands on the lower leg: front, outer side and back, big peak toward each view."""
    sx = -1 if s == 'L' else 1
    objs = []
    us = sorted({u for u, _ in MTN_TOP} | {u for u, _ in MTN_LOW} | {i / 14 for i in range(15)})
    span = math.radians(95)
    for k, peak in enumerate((0.0, math.radians(96), math.radians(186))):
        th0 = peak - 0.365 * span
        cols = []
        for u in us:
            lo, hi = _pl(MTN_LOW, u), _pl(MTN_TOP, u)
            if hi - lo < 1e-4:
                hi = lo + 1e-4
            cols.append((sx * (th0 + u * span), lo, hi))
        if sx < 0:
            cols.reverse()
        objs.append(surface_decal(f'mtn{s}{k}', leg, sx * 0.2, cols))
    return objs


def armour_skirt():
    """Kusazuri: four flat dark-olive plates hanging close under the waistband (front, back, sides)."""
    objs = []
    # front / back: broad and flat
    for i, ref in enumerate(((0, 0, -1), (0, 0, 1))):
        objs.append(sweep_plate(f'kusazuri{i}', (0, 0.0, 0.0), (0, 1, 0), ref, -0.55, 0.55, 0.712, 0.505, 0.18, 0.2, 0.03,
                                nth=8, nsec=8, s0=1.0, s1=1.5, part='secondary', rig='pelvis'))
    for i, ref in enumerate(((1, 0, 0), (-1, 0, 0))):
        objs.append(sweep_plate(f'kusazuri{i + 2}', (0, 0.0, 0.0), (0, 1, 0), ref, -0.7, 0.7, 0.712, 0.505, 0.248, 0.305, 0.03,
                                nth=10, nsec=8, s0=1.0, s1=0.92, part='secondary', rig='pelvis'))
    return objs


def waistband():
    """Clean, straight-edged lime band."""
    band = loft('waist', [
        {'c': (0, 0.696, 0.0), 'rx': 0.232, 'rz': 0.172, 'n': 2.4},
        {'c': (0, 0.702, 0.0), 'rx': 0.244, 'rz': 0.184, 'n': 2.4},
        {'c': (0, 0.766, 0.0), 'rx': 0.244, 'rz': 0.184, 'n': 2.4},
        {'c': (0, 0.772, 0.0), 'rx': 0.232, 'rz': 0.172, 'n': 2.4},
    ], seg=28, cap0=False, cap1=False, part='tertiary', rig='pelvis')
    return band


def build_bottom():
    new_scene()
    pel = pelvis_body('primary', rx=0.25, rz=0.17)
    pel.modifiers.remove(pel.modifiers['subsurf'])
    objs = [pel]
    legs = [hakama_leg('L'), hakama_leg('R')]
    objs += legs
    objs.append(waistband())
    objs += armour_skirt()
    objs += mountains(legs[0], 'L') + mountains(legs[1], 'R')
    tri_report(objs)
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}',
                    palette={'primary': BLACK, 'secondary': OLIVE, 'tertiary': LIME, 'white': BONE})


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
def toe_box(name, c, r, split_x, inner_sign, rig):
    """One rounded toe box (poles along X so its rings are x-slices) with a groove pinched in at
    split_x on the front/top: the tabi split between the big toe and the other toes."""
    o = oriented_ellipsoid(name, c, (r[0], r[1], r[2]), (0, 1, 0), (1, 0, 0), (0, 0, 1), seg=14, rings=16, part='primary', rig=rig)
    # note: local x -> world Y, local y (poles) -> world X, local z -> world Z; radii are (Y, X, Z)
    cx, cy, cz = c

    def pinch(p):
        dx = p.x - split_x
        w = math.exp(-(dx / 0.015) ** 2)
        front = smooth(cz + 0.02, cz - r[2] * 0.55, p.z)          # only the front half
        up = smooth(cy - r[0] * 0.75, cy - r[0] * 0.2, p.y)       # not under the toes
        k = 1 - 0.3 * w * front * up
        return Vector((p.x, cy + (p.y - cy) * k, cz + (p.z - cz) * k))
    deform(o, pinch)
    return o


def ring_tube(name, pts, rh, rv, seg=8, **kw):
    """Closed seamless loop with an elliptical section: rh outward (horizontal), rv vertical."""
    pts = [Vector(p) for p in pts]
    N = len(pts)
    verts, faces = [], []
    up = Vector((0, 1, 0))
    for i, p in enumerate(pts):
        d = (pts[(i + 1) % N] - pts[(i - 1) % N]).normalized()
        side = d.cross(up).normalized()
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(tuple(p + side * math.cos(a) * rh + up * math.sin(a) * rv))
    for i in range(N):
        i2 = (i + 1) % N
        for k in range(seg):
            a0, a1 = i * seg + k, i * seg + (k + 1) % seg
            faces.append((a0, i2 * seg + k, i2 * seg + (k + 1) % seg, a1))
    o = mesh_from(name, verts, faces, **kw)
    fix_normals(o)
    return o


def _bvhs(objs):
    return [kit._bvh_of(o) for o in objs]


def wrap_strap(name, targets, P0, n, width, phi_max, y_min, offset=0.005, thick=0.014, nphi=20, part='tertiary', rig='foot'):
    """A flat strap lying on the outermost of `targets`: the band around axis n through P0, |across| <= width/2,
    swept over the top from one side (phi=-phi_max) to the other; points below y_min are clamped."""
    n = Vector(n).normalized()
    e1 = Vector((1, 0, 0))
    e2 = n.cross(e1).normalized()
    if e2.y < 0:
        e2 = -e2
    bvhs = _bvhs(targets)
    verts, faces = [], []
    rows = 3
    for j in range(rows):
        t = (j / (rows - 1) - 0.5) * width
        for i in range(nphi + 1):
            phi = -phi_max + 2 * phi_max * i / nphi
            d = e1 * math.sin(phi) + e2 * math.cos(phi)
            O = Vector(P0) + n * t + d * 1.0
            best = None
            for bv in bvhs:
                loc, nrm, _, dist = bv.ray_cast(B(O), B(-d) - B((0, 0, 0)))
                if loc is not None and (best is None or dist < best[2]):
                    best = (G(loc), G(nrm).normalized(), dist)
            if best is None:
                hit, nn = Vector(P0) + n * t + d * 0.1, d
            else:
                hit, nn = best[0], best[1]
                if nn.dot(d) < 0:
                    nn = -nn
            q = hit + nn * offset
            if q.y < y_min:
                q.y = y_min
            verts.append(tuple(q))
    W = nphi + 1
    for j in range(rows - 1):
        for i in range(nphi):
            a0 = j * W + i
            faces.append((a0, a0 + 1, a0 + 1 + W, a0 + W))
    o = mesh_from(name, verts, faces, part=part, rig=rig)
    me = o.data
    c, nm = G(me.polygons[nphi // 2].center), G(me.polygons[nphi // 2].normal)
    if nm.y < 0:
        me.flip_normals()
    solidify(o, thick)
    return o


T_W, T_L, T_SOLE, T_TOP, T_CZ = 0.27, 0.42, 0.062, 0.33, -0.04


def tabi(s):
    """Split-toe tabi boot: thick bone sole, black upper with one rounded split toe box, a fat olive
    rolled cuff and a broad lime strap lying across the instep down to the sole."""
    sx = -1 if s == 'L' else 1
    bone = 'knee' + s
    x = boot_x(s)
    cz = T_CZ
    w2, l2 = T_W / 2, T_L / 2
    objs = []
    sole = loft('sole' + s, [
        {'c': (x, 0.0, cz), 'rx': w2 - 0.004, 'rz': l2 - 0.004, 'n': 2.3},
        {'c': (x, 0.014, cz), 'rx': w2 + 0.012, 'rz': l2 + 0.012, 'n': 2.3},
        {'c': (x, T_SOLE - 0.016, cz), 'rx': w2 + 0.014, 'rz': l2 + 0.014, 'n': 2.3},
        {'c': (x, T_SOLE, cz), 'rx': w2 + 0.002, 'rz': l2 + 0.002, 'n': 2.3},
    ], seg=26, cap0=True, cap1=True, part='sole', rig=bone)
    objs.append(sole)
    sc = cz + 0.085   # shaft centre (toward the heel)
    up = loft('upper' + s, [
        {'c': (x, T_SOLE - 0.012, cz + 0.03), 'rx': w2 - 0.012, 'rz': l2 - 0.04, 'n': 2.4},
        {'c': (x, T_SOLE + 0.05, cz + 0.035), 'rx': w2 - 0.01, 'rz': l2 - 0.045, 'n': 2.4},
        {'c': (x, T_SOLE + 0.11, cz + 0.06), 'rx': w2 - 0.016, 'rz': l2 - 0.08, 'n': 2.3},
        {'c': (x, T_SOLE + 0.17, sc), 'rx': w2 - 0.02, 'rz': 0.122, 'n': 2.2},
        {'c': (x, T_TOP, sc), 'rx': w2 - 0.022, 'rz': 0.118, 'n': 2.2},
    ], seg=10, cap0=False, cap1=True, part='primary', rig=bone)
    subsurf(up, 1)
    objs.append(up)
    # one toe box with the tabi groove (big toe on the inner side)
    tc = (x, T_SOLE + 0.058, cz - l2 + 0.118)
    tr = (0.074, w2 - 0.008, 0.122)
    split = x - sx * 0.028
    toe = toe_box('toe' + s, tc, tr, split, -sx, bone)
    objs.append(toe)
    # rolled olive cuff
    cy = T_TOP + 0.04
    cpath = [Vector((x + px, cy, sc + pz)) for (px, pz) in superellipse(w2 - 0.032, 0.11, 2.2, 18)]
    cuff = ring_tube('cuff' + s, cpath, 0.04, 0.058, seg=9, part='secondary', rig=bone)
    objs.append(cuff)
    # broad lime strap across the instep, top leaning forward, down to the sole on both sides
    tilt = math.radians(42)
    nrm = (0, math.sin(tilt), math.cos(tilt))
    objs.append(wrap_strap('strap' + s, [up, toe], (x, 0.13, cz + 0.005), nrm, 0.062, 1.95, T_SOLE + 0.004, rig=bone))
    return objs


def build_feet():
    new_scene()
    objs = tabi('L') + tabi('R')
    tri_report(objs)
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}',
                    palette={'primary': BLACK2, 'secondary': OLIVE2, 'tertiary': LIME, 'sole': BONE})


if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
