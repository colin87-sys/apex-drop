"""Shark toy rider: helmet, top, bottom, boots from the shark_*.png concept sheets.

Helmet: teal shell with a cream muzzle/jaw, the visor framed as an open shark mouth (5 chunky cream
fangs top + 5 bottom), a tall swept-back navy dorsal fin (hero shape), eye dots, grey ear cups.
Top: puffy teal hoodie with a bold cream zigzag stripe across chest + upper arms, wide kangaroo pocket,
small navy back fin, charcoal gloves.
Bottom: charcoal joggers, navy flap cargo pockets on the front-outer thighs, cream zigzag stripes at
the knees, bunched ankles.
Boots: navy sneaker-boots with a fat toe box on a thick cream slab sole whose top edge is cut into
shark teeth, teal heel strap + loop, chunky cream tube laces, padded collar roll.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/shark.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
from mathutils import Vector
import bpy
from lib import B, G, superellipse

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'shark'

TEAL = '#0b9a97'
CREAM = '#f6d9a8'
SOLE_CREAM = '#ffe3b2'  # the sole's walls face sideways: a lighter cream reads like the sheet's
JAW_CREAM = '#ffdea6'   # the underside-facing jaw reads darker: a lighter cream keeps it matching the teeth
NAVY = '#3d64c2'          # (the renderer's tone curve darkens mid/dark tones: palette values sit above the sheet's)
FLAP_NAVY = '#5079d6'
BOOT_NAVY = '#4c6199'   # dusty navy (renders close to the sheet's #2e4072)
CHAR = '#5a5d64'
GLOVE = '#53565d'
GREY = '#acaaac'
EYE = '#00869c'

# shark mouth visor: a big rounded mouth sitting a little low, leaving a thick teal forehead (sheet)
V = dict(az_half=1.06, el_lo=-0.88, el_hi=0.47, sq=3.3)

# the shark helmet is a little bigger than the base shell (sheet)
HC = Vector(J['head']) + Vector((0, 0.04, 0))
HR = (0.35, 0.328, 0.37)
kit.HC, kit.HR = HC, HR
_round_point = kit.helmet_point


def head_shape(p):
    """Shark shell: a little wider at the crown, narrower at the jaw (sheet)."""
    k = max(-1.0, min(1.0, (p.y - HC.y) / HR[1]))
    return Vector((HC.x + (p.x - HC.x) * (1 + 0.06 * k), p.y, p.z))


def helmet_point(az, el, grow=0.0, hc=None, hr=None):  # noqa: F811 (shaped version, used by kit visor/screen too)
    p = _round_point(az, el, grow, hc, hr)
    if el < 0:
        # fuller, broader jaw (superellipse lower half): the cream chin shows below the mouth (sheet)
        c = max(1e-4, math.cos(el))
        f = c ** (2 / 2.7 - 1)
        p = Vector((HC.x + (p.x - HC.x) * f, p.y, HC.z + (p.z - HC.z) * f))
    return head_shape(p)


kit.helmet_point = helmet_point


def bz2(p0, p1, p2, t):
    return tuple(p0[j] * (1 - t) ** 2 + p1[j] * 2 * (1 - t) * t + p2[j] * t * t for j in range(len(p0)))


def edge_fin(name, L, T, thick, n=18, seg=14, part='tertiary', rig='head', x=0.0, tip=0.012):
    """Fin lofted between a leading-edge curve L(t) and a trailing-edge curve T(t) (game (y, z) in the
    sagittal plane, both meeting at the tip at t=1), rounded cross-section of half-thickness thick(t)."""
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n
        ly, lz = L(t)
        ty, tz = T(t)
        my, mz = (ly + ty) / 2, (lz + tz) / 2
        hy, hz = (ly - ty) / 2, (lz - tz) / 2
        w = max(tip, thick(t))
        if i == n:
            hy, hz = 0.0, 0.0
        for k in range(seg):
            a = 2 * math.pi * k / seg
            c, sn = math.cos(a), math.sin(a)
            verts.append((x + w * sn, my + hy * c, mz + hz * c))
    for i in range(n):
        for k in range(seg):
            a0, a1 = i * seg + k, i * seg + (k + 1) % seg
            faces.append((a0, a1, a1 + seg, a0 + seg))
    faces.append(tuple(reversed(range(seg))))
    obj = mesh_from(name, verts, faces, part=part, rig=rig)
    fix_normals(obj)
    return obj


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
EL_BACK = math.asin(-0.45)            # cream = lower 28% of the shell at the back/sides
EL_FRONT = (V['el_lo'] + V['el_hi']) / 2 + 0.02   # ...rising to mid-mouth around the mouth (muzzle)


def seam_el(az):
    a = abs(math.atan2(math.sin(az), math.cos(az)))
    f = smooth(V['az_half'] + 0.02, 1.45, a)
    # rise a touch toward the back centre so the line reads level from the (slightly high) camera
    return EL_FRONT + (EL_BACK - EL_FRONT) * f + 0.05 * smooth(1.7, math.pi, a)


def shell_grid(name, el0_fn, el1_fn, rows, part, cap0=False, cap1=False, nu=48, az0=-math.pi, az1=math.pi, hole=None):
    """Shell patch between two latitude curves el0(az) .. el1(az) (az0..az1; full turn by default),
    on the shaped ellipsoid. hole: cut the mouth opening (superellipse scale) with a clean snapped edge."""
    closed = abs((az1 - az0) - 2 * math.pi) < 1e-6
    cols = nu if closed else nu + 1
    verts, faces, ks, uvw = [], [], [], []
    for j in range(rows + 1):
        t = j / rows
        for i in range(cols):
            az = az0 + (az1 - az0) * i / nu
            e0, e1 = el0_fn(az), el1_fn(az)
            el = e0 + (e1 - e0) * t
            verts.append(tuple(helmet_point(az, el)))
            u, w = mouth_uv(az, el)
            uvw.append((u, w))
            ks.append(se_k(u, w) if abs(az) < 2.0 else 9.0)
    for j in range(rows):
        for i in range(nu):
            a, b = j * cols + i, j * cols + (i + 1) % cols
            faces.append((a, b, b + cols, a + cols))
    if cap0:
        faces.append(tuple(reversed(range(nu))))
    if cap1:
        faces.append(tuple(range(rows * nu, (rows + 1) * nu)))
    if hole:
        keep = [f for f in faces if sum(ks[v] for v in f) / len(f) >= hole]
        gone = [f for f in faces if sum(ks[v] for v in f) / len(f) < hole]
        kv = {v for f in keep for v in f}
        gv = {v for f in gone for v in f}
        for v in kv & gv:
            u, w = uvw[v]
            k = max(1e-4, ks[v])
            verts[v] = tuple(vpoint(u * hole / k, w * hole / k, 0.0))
        used = sorted(kv)
        remap = {v: i for i, v in enumerate(used)}
        verts = [verts[v] for v in used]
        faces = [tuple(remap[v] for v in f) for f in keep]
    obj = mesh_from(name, verts, faces, part=part, rig='head')
    outward(obj, HC)
    return obj


def outward(obj, centre):
    """Make a (possibly open) shell's normals point away from `centre`."""
    fix_normals(obj)
    me = obj.data
    s = sum(G(p.normal).dot(G(p.center) - Vector(centre)) * p.area for p in me.polygons)
    if s < 0:
        me.flip_normals()


def shark_shell():
    """Teal dome + cream jaw/muzzle sharing one seam curve (crisp, rounded colour line)."""
    lo = -math.pi / 2 + 0.16
    hi = math.pi / 2 - 0.1
    # the jaw in two halves (each a small undecimated object) with lifted shading normals: the
    # underside-facing cream would otherwise read grey-blue under the sky/ground light (sheet: bright cream)
    jaws = [shell_grid('jaw' + k, lambda az: lo, seam_el, 5, 'detail1', nu=32, az0=a0, az1=a0 + math.pi, hole=MOUTH_HOLE)
            for k, a0 in (('A', -math.pi), ('B', 0.0))]
    for j in jaws:
        lift_normals(j, 0.0)
    dome = shell_grid('dome', seam_el, lambda az: hi, 9, 'primary', cap1=True, nu=56, hole=MOUTH_HOLE)
    return jaws + [dome]


def lift_normals(obj, k):
    """Custom shading normals: the analytic shell normal with its downward part scaled by k."""
    me = obj.data
    ns = []
    for lp in me.loops:
        p = G(me.vertices[lp.vertex_index].co)
        d = p - HC
        n = Vector((d.x / HR[0] ** 2, d.y / HR[1] ** 2, d.z / HR[2] ** 2)).normalized()
        if n.y < 0:
            n.y *= k
        n.normalize()
        ns.append(tuple(B(n) - B((0, 0, 0))))
    me.normals_split_custom_set(ns)


def _vmid():
    return (V['el_lo'] + V['el_hi']) / 2, (V['el_hi'] - V['el_lo']) / 2


def mouth_uv(az, el):
    mid, half = _vmid()
    return az / V['az_half'], (el - mid) / half


def se_k(u, w):
    sq = V['sq']
    return (abs(u) ** sq + abs(w) ** sq) ** (1 / sq)


def vpoint(u, w, g):
    mid, half = _vmid()
    return helmet_point(u * V['az_half'], mid + w * half, g)


def vrim_w(u):
    sq = V['sq']
    return max(0.0, 1 - min(1.0, abs(u)) ** sq) ** (1 / sq)


MOUTH_HOLE = 1.0       # the shell is open over the mouth; the dark glass + eye screen sit recessed inside
RECESS = -0.022


def rim_uw(a, scale=1.0):
    """unit superellipse mouth rim point (u, w) at polar angle a (0 = rider's right, pi/2 = top)."""
    sq = V['sq']
    c, s = math.cos(a), math.sin(a)
    k = (abs(c) ** sq + abs(s) ** sq) ** (1 / sq)
    return c / k * scale, s / k * scale


def rim_arc(a0, a1, n, scale=1.0, dense=400):
    """n+1 polar angles from a0 to a1 evenly spaced by real (metric) arc length on the shell."""
    angs = [a0 + (a1 - a0) * i / dense for i in range(dense + 1)]
    pts = [vpoint(*rim_uw(a, scale), 0.0) for a in angs]
    cum = [0.0]
    for i in range(1, len(pts)):
        cum.append(cum[-1] + (pts[i] - pts[i - 1]).length)
    out, j = [], 0
    for k in range(n + 1):
        s = cum[-1] * k / n
        while j < dense - 1 and cum[j + 1] < s:
            j += 1
        t = (s - cum[j]) / max(1e-9, cum[j + 1] - cum[j])
        out.append(angs[j] + (angs[j + 1] - angs[j]) * min(1.0, t))
    return out


def teeth_ring(n_teeth=16, gum=0.017, inner_gum=0.008, pieces=7, part='secondary', bias=0.4):
    """Closed ring of big chunky triangle teeth round the mouth, flush with the shell: a cream gum
    band just outside the hole edge, and tooth tips pointing toward the mouth centre. Teeth are evenly
    spaced by arc length with one tooth at the top centre and one at the bottom centre; they are
    longest top/bottom and shorter round the sides (sheet). Split into a few small pieces so they are
    never decimated and the points stay crisp."""
    mid, half = _vmid()
    mu = V['az_half'] * HR[0] * math.cos(mid)
    mw = half * HR[1]
    N = n_teeth * 4
    angs = rim_arc(math.pi / 2, math.pi / 2 + 2 * math.pi, N)
    cols = []
    for idx in range(N + 1):
        a = angs[idx]
        q = (idx % 4) / 4
        u, w = rim_uw(a, MOUTH_HOLE)
        L = 0.034 + 0.058 * abs(math.sin(a)) ** 1.5
        depth = inner_gum + L * (1 - 2 * min(q, 1 - q))
        dm = Vector((-u * mu * bias, -w * mw)).normalized()
        cols.append((u, w, dm, depth))
    rows = [(-gum, -0.002), (-gum * 0.4, 0.006), (0.35, 0.008), (0.75, 0.005), (1.0, -0.002)]
    objs = []
    per = N // pieces
    for p in range(pieces):
        ids = [(2 + per * p + k) % N for k in range(per + 1)]
        verts = []
        for r, g in rows:
            for i in ids:
                u, w, dm, depth = cols[i]
                d = r * depth if r > 0 else r
                verts.append(tuple(vpoint(u + dm.x * d / mu, w + dm.y * d / mw, g)))
        C = len(ids)
        faces = []
        for j in range(len(rows) - 1):
            for i in range(C - 1):
                a0 = j * C + i
                faces.append((a0, a0 + 1, a0 + 1 + C, a0 + C))
        o = mesh_from(f'teeth{p}', verts, faces, part=part, rig='head')
        outward(o, HC)
        solidify(o, 0.008)
        objs.append(o)
    return objs


def mouth_teeth():
    return teeth_ring()


def mouth_lining(n=48):
    """Short dark wall from the hole edge down to the recessed glass, so the mouth reads as an opening."""
    verts = []
    for g, sc in ((0.004, MOUTH_HOLE), (RECESS - 0.006, MOUTH_HOLE * 0.985)):
        for i in range(n):
            a = 2 * math.pi * i / n
            verts.append(tuple(vpoint(*rim_uw(a, sc), g)))
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh_from('lining', verts, faces, part='visor', rig='head')
    fix_normals(o)
    me = o.data
    # normals point toward the mouth axis (inward of the opening)
    c = G(me.polygons[0].center)
    nn = G(me.polygons[0].normal)
    ax = vpoint(0, 0, RECESS)
    if nn.dot(ax - c) < 0:
        me.flip_normals()
    return o


def mouth_visor():
    """Dark glossy glass recessed in the mouth (behind the eye screen)."""
    return visor_patch('visor', RECESS - 0.004, shrink=1.0, v=V, part='visor', rig='head', nu=10, nv=6)


def mouth_screen():
    return visor_patch('screen_src', RECESS + 0.006, shrink=0.88, uv=True, v=V, nu=12, nv=8, part='visor', rig='head')


def dorsal_fin():
    """Hero dorsal fin, from the side view of the sheet: broad base from the forehead to the back of the
    crown, convex leading edge sweeping up and far back to a high tip behind the head, concave trailing edge."""
    Y, Z = HC.y, HC.z
    tipp = (Y + 0.52, Z + 0.4)
    F, Fc = (Y + 0.27, Z - 0.15), (Y + 0.58, Z - 0.02)   # leading edge: front base -> control
    Bk, Bc = (Y + 0.14, Z + 0.26), (Y + 0.36, Z + 0.25)  # trailing edge: back base -> control (concave)
    return edge_fin('dorsal', lambda t: bz2(F, Fc, tipp, t), lambda t: bz2(Bk, Bc, tipp, t ** 0.85),
                    lambda t: 0.087 * (1 - t) ** 0.8 + 0.013, n=16, seg=12, tip=0.013)


def shark_ear_cups(r=0.134, depth=0.1, y=None, z=None, cap_r=0.1):
    objs = []
    y = HC.y - 0.04 if y is None else y
    z = HC.z + 0.03 if z is None else z
    for s in (-1, 1):
        x = s * (HR[0] - 0.042 + depth / 2)
        cup = cylinder(f'cup{s}', (x, y, z), r, depth, seg=20, axis='x', part='robot', rig='head')
        b = cup.modifiers.new('bevel', 'BEVEL'); b.width = 0.03; b.segments = 3; b.limit_method = 'ANGLE'
        cup['_smooth_after'] = 1
        objs.append(cup)
        cap = cylinder(f'cupcap{s}', (x + s * (depth / 2 + 0.004), y, z), cap_r, 0.014, seg=20, axis='x', part='robot', shade=0, rig='head')
        b = cap.modifiers.new('bevel', 'BEVEL'); b.width = 0.008; b.segments = 1; b.limit_method = 'ANGLE'
        cap['_smooth_after'] = 1
        objs.append(cap)
    return objs


def build_head():
    new_scene()
    objs = shark_shell() + [mouth_visor(), mouth_lining()]
    objs += mouth_teeth()
    objs.append(dorsal_fin())
    # eye dots on the sides
    for s in (-1, 1):
        p = helmet_point(s * (math.pi / 2 - 0.42), 0.4, 0.002)
        objs.append(ellipsoid(f'eyedot{s}', tuple(p), (0.03, 0.034, 0.03), seg=10, rings=6, part='dark', rig='head'))
    # ear cups sit a little inside the bigger shell (sheet)
    objs += shark_ear_cups()
    objs.append(cylinder('neck', (0, J['neck'].y + 0.03, 0.0), 0.07, 0.12, seg=14, part='dark', rig='head'))
    name = f'toy_head_{NAME}'
    dbg(objs)
    return finalize(objs, os.path.join(OUT, name + '.glb'), screen=mouth_screen(), name=name, budget=4200 - 192,
                    palette={'primary': TEAL, 'secondary': CREAM, 'detail1': JAW_CREAM, 'tertiary': NAVY, 'robot': GREY,
                             'visor': '#07090d', 'dark': '#2a2c31', 'glow': EYE},
                    extras={'toyScreen': {'eyes': 'pill', 'colour': EYE}})


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
T_RX, T_RZ = 0.25, 0.18


def band_halves(name, target, a, b, lo, hi, n_teeth, per_tooth=4, nv=1, **kw):
    """Closed zigzag stripe kept light (4 samples per tooth hit every peak and valley exactly, one row
    across the stripe) so it stays a small, undecimated object with crisp points."""
    nu = n_teeth * per_tooth
    return [conform_band(name, target, a, b, lo, hi, nu=nu, nv=nv, **kw)]


def front_patch(name, target, y0, y1, w_fn, nu=10, nv=6, sq=3.0, off=0.0, **kw):
    """Rounded patch projected from the front onto `target`: rows y0..y1, half-width w_fn(y)."""
    bvh = kit._bvh_of(target)

    def fn(uu, vv):
        y = y0 + (vv + 1) / 2 * (y1 - y0)
        x = uu * w_fn(y)
        o = Vector((x, y, -1.0))
        loc, nrm, _, _ = bvh.ray_cast(B(o), B(Vector((0, 0, 1))) - B((0, 0, 0)))
        if loc is None:
            return Vector((x, y, -0.18))
        n = G(nrm).normalized()
        if n.z > 0:
            n = -n
        return G(loc) + n * off
    obj = superellipse_patch(name, fn, nu=nu, nv=nv, sq=sq, **kw)
    fix_normals(obj)
    me = obj.data
    if G(me.polygons[len(me.polygons) // 2].normal).z > 0:
        me.flip_normals()
    return obj


def shark_torso_sections(rx=T_RX, rz=T_RZ, hem=HEM_Y, flare=0.026, n=2.6):
    """kit.torso_sections with fuller, rounder (dropped) shoulders so the puffy sleeves blend in."""
    return [
        {'c': (0, hem, 0.0), 'rx': rx + flare, 'rz': rz + flare * 0.7, 'n': n},
        {'c': (0, hem + 0.07, 0.0), 'rx': rx + flare * 0.6, 'rz': rz + flare * 0.4, 'n': n},
        {'c': (0, 0.98, 0.0), 'rx': rx - 0.01, 'rz': rz - 0.005, 'n': n},
        {'c': (0, 1.12, -0.01), 'rx': rx, 'rz': rz + 0.01, 'n': n},
        {'c': (0, 1.21, -0.005), 'rx': rx - 0.006, 'rz': rz + 0.004, 'n': n},
        {'c': (0, 1.28, 0.005), 'rx': rx - 0.04, 'rz': rz - 0.02, 'n': 2.4},
        {'c': (0, 1.335, 0.01), 'rx': 0.165, 'rz': 0.125, 'n': 2.2},
        {'c': (0, COLLAR_Y, 0.015), 'rx': 0.115, 'rz': 0.1, 'n': 2.0},
    ]


def light_torso(rx=T_RX, rz=T_RZ):
    """Torso loft, dense enough to stay round without a subdivision pass (budget goes to the graphics)."""
    secs = shark_torso_sections(rx=rx, rz=rz)
    dense = []
    for i in range(len(secs) - 1):
        a, b = secs[i], secs[i + 1]
        dense.append(a)
        if i in (0, 1, 2, 3):
            m = {'c': tuple((a['c'][k] + b['c'][k]) / 2 for k in range(3)), 'rx': (a['rx'] + b['rx']) / 2 + 0.004,
                 'rz': (a['rz'] + b['rz']) / 2 + 0.003, 'n': (a['n'] + b['n']) / 2}
            dense.append(m)
    dense.append(secs[-1])
    return loft('torso', dense, seg=26, cap0=True, cap1=False, part='primary', rig='torso')


def light_hem(rx, rz, hem=HEM_Y, h=0.07):
    band = loft('hemband', [
        {'c': (0, hem - 0.01, 0.0), 'rx': rx - 0.012, 'rz': rz - 0.012, 'n': 2.6},
        {'c': (0, hem + 0.004, 0.0), 'rx': rx + 0.004, 'rz': rz + 0.004, 'n': 2.6},
        {'c': (0, hem + h * 0.5, 0.0), 'rx': rx + 0.012, 'rz': rz + 0.012, 'n': 2.6},
        {'c': (0, hem + h - 0.004, 0.0), 'rx': rx + 0.002, 'rz': rz + 0.002, 'n': 2.6},
        {'c': (0, hem + h + 0.01, 0.0), 'rx': rx - 0.02, 'rz': rz - 0.02, 'n': 2.6},
    ], seg=20, cap0=False, cap1=False, part='primary', shade=-1, rig='torso')
    return band


def light_hood():
    hood = loft('hood', [
        {'c': (0, 1.16, 0.1), 'rx': 0.12, 'rz': 0.05},
        {'c': (0, 1.24, 0.13), 'rx': 0.21, 'rz': 0.085},
        {'c': (0, 1.33, 0.145), 'rx': 0.23, 'rz': 0.095},
        {'c': (0, 1.405, 0.12), 'rx': 0.21, 'rz': 0.085},
        {'c': (0, 1.44, 0.07), 'rx': 0.15, 'rz': 0.055},
    ], seg=14, part='primary', shade=-1, rig='torso')
    return hood


def _resample(pts, vals, n):
    """resample a polyline (+ per-point values) to n points evenly by length."""
    seg = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
    L = sum(seg)
    out_p, out_v = [], []
    for k in range(n):
        t = L * k / (n - 1)
        j = 0
        while j < len(seg) - 1 and t > seg[j]:
            t -= seg[j]
            j += 1
        f = min(1.0, t / seg[j])
        out_p.append(pts[j].lerp(pts[j + 1], f))
        out_v.append(vals[j] + (vals[j + 1] - vals[j]) * f)
    return out_p, out_v


WRIST_UP = 0.055     # sleeve ends and gloves ride a little up the forearm (sheet: hands sit higher)


def light_sleeves(radii=(0.104, 0.118, 0.12, 0.122, 0.122)):
    """Puffy padded sleeves with a thick puffy cuff ring at each wrist. The sleeve starts low and inside
    the torso (sloped shoulders, sheet) and hangs a little closer to the body than the bones."""
    objs = []
    for s in ('L', 'R'):
        sx = -1 if s == 'L' else 1
        path = sleeve_path(s)
        path[0] = path[0] + Vector((0, -0.075, 0))
        dd = (path[4] - path[2]).normalized()
        path[4] = path[4] - dd * WRIST_UP
        for i, k in ((1, 0.0), (2, 0.008), (3, 0.008), (4, 0.006)):
            path[i] = path[i] + Vector((-sx * k, 0, 0))
        pts, rr = _resample(path, list(radii), 8)
        objs.append(tube('sleeve' + s, [tuple(p) for p in pts], rr, seg=18, cap0=True, cap1=False, part='primary', rig='arm'))
        wr, el = path[4], path[2]
        d = (wr - el).normalized()
        wr = wr - d * 0.02
        r = radii[-1]
        cpts = [wr - d * 0.06, wr - d * 0.05, wr - d * 0.03, wr - d * 0.005, wr + d * 0.012, wr + d * 0.022]
        crr = [r - 0.004, r + 0.014, r + 0.022, r + 0.022, r + 0.012, r - 0.012]
        objs.append(tube('cuff' + s, [tuple(p) for p in cpts], crr, seg=14, cap0=False, cap1=True, part='primary', shade=-1, rig='arm'))
    return objs


def oriented_ellipsoid(name, c, ax, seg=12, rings=8, **kw):
    """Ellipsoid centred at c with semi-axes ax = [(dir_x, r), (dir_y, r), (dir_z, r)] (game vectors)."""
    o = ellipsoid(name, (0, 0, 0), (1, 1, 1), seg=seg, rings=rings, **kw)
    (e1, r1), (e2, r2), (e3, r3) = [(Vector(e).normalized(), r) for e, r in ax]
    cc = Vector(c)
    deform(o, lambda p: cc + e1 * (p.x * r1) + e2 * (p.y * r2) + e3 * (p.z * r3))
    return o


GLOVE_K = 1.12


def mitten(s, part='dark'):
    """Big soft mitten glove (sheet): a round palm as wide as the cuff, three fat rounded finger lobes
    fanned slightly, and a chunky thumb toward the front/inside. The hand plane is turned ~50 degrees
    from the sagittal plane so the fan reads in the front view too."""
    objs = []
    sx = -1 if s == 'L' else 1
    d = (J['wrist' + s] - J['elbow' + s]).normalized()
    w = J['wrist' + s] + Vector((-sx * 0.004, 0, 0)) - d * WRIST_UP
    out = Vector((sx, 0, 0))
    spread = (Vector((0, 0, -1)) * 0.82 + out * 0.57)
    spread = (spread - d * spread.dot(d)).normalized()
    thick = d.cross(spread).normalized()
    pc = w + d * 0.078
    objs.append(oriented_ellipsoid(f'palm{s}', pc, [(thick, 0.072), (d, 0.1), (spread, 0.104)], seg=12, rings=8, part=part, rig='hand'))
    for i, off in enumerate((-0.06, 0.0, 0.06)):
        fd = (d + spread * off * 2.0).normalized()
        fc = pc + d * 0.08 + spread * off * 1.05 + fd * 0.025
        objs.append(oriented_ellipsoid(f'finger{s}{i}', fc, [(thick, 0.056), (fd, 0.062), (fd.cross(thick), 0.04)], seg=9, rings=6, part=part, rig='hand'))
    inward = -out
    td = (Vector((0, 0, -1)) * 0.7 + inward * 0.45 + d * 0.45).normalized()
    tc = pc - spread * 0.03 + Vector((0, 0, -0.07)) + inward * 0.02 + td * 0.03
    objs.append(oriented_ellipsoid(f'thumb{s}', tc, [(td, 0.06), (thick, 0.042), (td.cross(thick), 0.036)], seg=9, rings=6, part=part, rig='hand'))
    for o in objs:     # big soft toy mittens (sheet): scale the whole hand up round the wrist
        deform(o, lambda p, w=w: w + (p - w) * GLOVE_K)
    return objs


def bvh_multi(objs):
    """BVH over several objects' evaluated (modifier-applied) meshes, in blender world space."""
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    verts, polys = [], []
    for o in objs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = o.matrix_world
        base = len(verts)
        verts += [mw @ v.co for v in me.vertices]
        polys += [[base + i for i in p.vertices] for p in me.polygons]
        ev.to_mesh_clear()
    return BVHTree.FromPolygons(verts, polys)


def wrap_band(name, bvh, lo, hi, th0, th1, nu, nv=1, offset=0.005, thick=0.008, R=1.5, part='secondary', rig='torso'):
    """Band round the upper body seen from OUTSIDE: horizontal rays cast inward from radius R toward the
    vertical body axis hit whatever is outermost (chest, then the sleeves at the sides), so one band runs
    across the chest and straight over the upper arms like the sheet's yoke stripe."""
    verts = []
    for j in range(nv + 1):
        t = j / nv
        for i in range(nu + 1):
            th = th0 + (th1 - th0) * i / nu
            y = lo(th) + (hi(th) - lo(th)) * t
            dvec = Vector((math.sin(th), 0, -math.cos(th)))
            o = Vector((0, y, 0)) + dvec * R
            loc, nrm, _, _ = bvh.ray_cast(B(o), B(-dvec))
            if loc is None:
                p, n = Vector((0, y, 0)) + dvec * 0.25, dvec
            else:
                p, n = G(loc), G(nrm).normalized()
                if n.dot(dvec) < 0:
                    n = -n
                # offset straight out along the ray: facet normals would make the thin band ripple
                n = dvec
            verts.append(tuple(p + n * offset))
    C = nu + 1
    faces = [(j * C + i, j * C + i + 1, (j + 1) * C + i + 1, (j + 1) * C + i) for j in range(nv) for i in range(nu)]
    o = mesh_from(name, verts, faces, part=part, rig=rig)
    me = o.data
    c = G(me.polygons[0].center)
    n = G(me.polygons[0].normal)
    if n.dot(Vector((c.x, 0, c.z))) < 0:
        me.flip_normals()
    if thick:
        solidify(o, thick)
    return o


def build_top():
    new_scene()
    torso = light_torso()
    collar = []
    for i in range(17):
        a = 2 * math.pi * i / 16
        collar.append((0.138 * math.cos(a), COLLAR_Y - 0.008 - 0.03 * max(0.0, -math.sin(a)), 0.015 + 0.12 * math.sin(a)))
    objs = [torso, light_hem(T_RX + 0.028, T_RZ + 0.022), light_hood(),
            tube('collar', collar, [0.04] * 17, seg=6, cap0=False, cap1=False, part='primary', shade=-1, rig='torso')]
    sl = light_sleeves()
    objs += sl
    # bold cream zigzag yoke stripe (constant width) across chest, back and straight over both upper
    # sleeves: one band seen from outside; V points down at the centre front (sheet)
    n_teeth = 6
    zz = zigzag(n_teeth, 0.055, phase=0.5)
    yc, hw = 1.112, 0.06
    ax0, ax1 = (0, yc - 0.3, 0.0), (0, yc + 0.3, 0.0)
    for h, (t0, t1) in enumerate(((-math.pi, 0.0), (0.0, math.pi))):
        objs.append(conform_band(f'yoke{h}', torso, ax0, ax1, lambda th: 0.3 - hw + zz(th), lambda th: 0.3 + hw + zz(th),
                                 th0=t0, th1=t1, nu=n_teeth * 4, nv=2, offset=0.007, thick=0.007, part='secondary', rig='torso', closed=False))
    # ...continuing as a ring round each upper sleeve (rigged to the arm so it stays put when posed)
    for s, sleeve in zip(('L', 'R'), [o for o in sl if o.name.startswith('sleeve')]):
        sh, el = J['shoulder' + s], J['elbow' + s]
        zs = zigzag(4, 0.042, phase=0.5)
        for h, (t0, t1) in enumerate(((-math.pi, 0.0), (0.0, math.pi))):
            objs.append(conform_band(f'armzig{s}{h}', sleeve, tuple(sh), tuple(el), lambda th: 0.085 + zs(th), lambda th: 0.205 + zs(th),
                                     th0=t0, th1=t1, nu=10, nv=1, offset=0.005, thick=0.007, part='secondary', rig='arm', closed=False))
    # wide, low, flat kangaroo pocket (rounded trapezoid) just above the hem band, with slit openings
    py0, py1 = 0.83, 0.985
    wf = lambda y: 0.195 - 0.035 * (y - py0) / (py1 - py0)
    pk = front_patch('pocket', torso, py0, py1, wf, nu=10, nv=4, sq=4.0, off=0.004, part='primary', rig='torso')
    solidify(pk, 0.012)
    objs.append(pk)
    # small thick navy fin on the upper back: hugs the back, sweeps back and down
    tipb = (0.99, 0.41)
    objs.append(edge_fin('backfin', lambda t: bz2((1.26, 0.13), (1.25, 0.33), tipb, t), lambda t: bz2((1.04, 0.15), (1.07, 0.25), tipb, t),
                         lambda t: 0.05 * (1 - t) ** 0.45 + 0.012, n=10, seg=8, part='tertiary', rig='torso', tip=0.012))
    objs += mitten('L') + mitten('R')
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}',
                    palette={'primary': TEAL, 'secondary': CREAM, 'tertiary': NAVY, 'dark': GLOVE})


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
LEG_BOTTOM = 0.27
LEG_PROFILE = [(0.86, 0.16), (0.7, 0.163), (0.56, 0.165), (0.5, 0.167), (0.48, 0.168), (0.435, 0.168),
               (0.42, 0.166), (0.408, 0.172), (0.392, 0.183), (0.372, 0.182), (0.355, 0.163), (0.34, 0.14),
               (0.325, 0.13), (0.3, 0.124), (LEG_BOTTOM, 0.115)]
BAND_Y = 0.457


def leg_r(y):
    P = LEG_PROFILE
    if y >= P[0][0]:
        return P[0][1]
    for (y0, r0), (y1, r1) in zip(P, P[1:]):
        if y1 <= y <= y0:
            t = (y0 - y) / (y0 - y1)
            t = t * t * (3 - 2 * t)
            return r0 + (r1 - r0) * t
    return P[-1][1]


def leg_dx(y):
    """the lower leg splays out a little (sheet): cloth offset only, the bones stay put."""
    return 0.028 * smooth(0.6, 0.33, y)


def jogger_leg(s, part='primary', bottom=LEG_BOTTOM):
    """Straight smooth jogger leg, then two puffy folds bunched at the ankle and a gathered cuff
    (radius profile by height so the knee stripe sits on a clean, smooth band)."""
    path = leg_path(s, bottom)
    sx = -1 if s == 'L' else 1
    ys = [0.86, 0.74, 0.62, 0.53, 0.49, 0.465, 0.445, 0.425, 0.413, 0.402, 0.392, 0.382, 0.372, 0.362, 0.352, 0.342, 0.332, 0.32,
          0.305, 0.29, bottom]
    # path is monotonic in y: interpolate x, z by y
    pts, radii = [], []
    for y in ys:
        for i in range(len(path) - 1):
            p0, p1 = path[i], path[i + 1]
            if p1.y <= y <= p0.y + 1e-6:
                t = (p0.y - y) / max(1e-6, p0.y - p1.y)
                p = p0.lerp(p1, t)
                break
        else:
            p = path[0] if y > path[0].y else path[-1]
        p = Vector((p.x + sx * leg_dx(y), y, p.z))
        r = leg_r(y)
        pts.append(tuple(p))
        radii.append((r, r * 1.03))
    return tube('leg' + s, pts, radii, seg=18, cap0=True, cap1=True, part=part, rig='leg', up=(1, 0, 0))


def wrap_box(name, centre, leg_r, phi, size, sx, sq=4.0, nu=8, nv=6, **kw):
    """Rounded panel bent round a vertical leg axis: centre = axis point (x, y, z); phi = angle from the
    front toward the outside; size = (width along the surface, height, thickness)."""
    w, h, d = size
    cx, cy, cz = centre

    def fn(uu, vv):
        ang = phi + sx * uu * w / 2 / leg_r
        return Vector((cx + sx * math.sin(ang) * leg_r, cy + vv * h / 2, cz - math.cos(ang) * leg_r))
    o = superellipse_patch(name, fn, nu=nu, nv=nv, sq=sq, **kw)
    me = o.data
    c = G(me.polygons[len(me.polygons) // 2].center)
    n = G(me.polygons[len(me.polygons) // 2].normal)
    if n.dot(c - Vector((cx, c.y, cz))) < 0:
        me.flip_normals()
    solidify(o, d)
    return o


def kit_apply(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def light_pelvis(rx=0.26, rz=0.17, top=0.95):
    """kit.pelvis_body without the subdivision pass (mostly under the hoodie): budget goes to the legs."""
    return loft('pelvis', [
        {'c': (0, 0.68, 0.0), 'rx': rx - 0.03, 'rz': rz - 0.02, 'n': 2.3},
        {'c': (0, 0.72, 0.0), 'rx': rx - 0.008, 'rz': rz - 0.004, 'n': 2.3},
        {'c': (0, 0.8, 0.0), 'rx': rx, 'rz': rz, 'n': 2.3},
        {'c': (0, 0.9, 0.0), 'rx': rx - 0.01, 'rz': rz - 0.006, 'n': 2.3},
        {'c': (0, top, 0.0), 'rx': rx - 0.03, 'rz': rz - 0.02, 'n': 2.3},
    ], seg=24, cap0=True, cap1=True, part='primary', rig='pelvis')


def build_bottom():
    new_scene()
    objs = [light_pelvis()]
    legs = [jogger_leg('L'), jogger_leg('R')]
    objs += legs
    for s, leg in zip(('L', 'R'), legs):
        sx = -1 if s == 'L' else 1
        # bold cream zigzag ribbon round the lower leg, on the smooth part just above the ankle bunch
        ank = J['ankle' + s]
        a = (ank.x + sx * leg_dx(BAND_Y), BAND_Y - 0.2, ank.z)
        b = (ank.x + sx * leg_dx(BAND_Y), BAND_Y + 0.2, ank.z)
        zs = zigzag(6, 0.028, phase=0.5)
        for h, (t0, t1) in enumerate(((-math.pi, 0.0), (0.0, math.pi))):
            objs.append(conform_band(f'legzig{s}{h}', leg, a, b, lambda th: 0.176 + zs(th), lambda th: 0.226 + zs(th),
                                     th0=t0, th1=t1, nu=12, nv=1, offset=0.005, thick=0.006, part='secondary', rig='leg', closed=False))
        # big cargo pocket on the outer thigh just under the hoodie hem, with a flap + button
        hip, knee = J['hip' + s], J['knee' + s]
        yc = 0.585
        f = (hip.y - yc) / (hip.y - knee.y)
        c = hip.lerp(knee, f)
        r = leg_r(yc)
        phi = 0.95
        objs.append(wrap_box('cargo' + s, (c.x, yc, c.z), r - 0.008, phi, (0.165, 0.2, 0.02), sx, nu=6, nv=5, part='tertiary', rig='leg'))
        objs.append(wrap_box('flap' + s, (c.x, yc + 0.078, c.z), r + 0.01, phi, (0.172, 0.056, 0.016), sx, nu=6, nv=3, part='trim', rig='leg'))
        bx = c.x + sx * math.sin(phi) * (r + 0.028)
        bzz = c.z - math.cos(phi) * (r + 0.028)
        objs.append(ellipsoid("button" + s, (bx, yc + 0.064, bzz), (0.012, 0.012, 0.012), seg=8, rings=5, part='dark', rig='leg'))
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}',
                    palette={'primary': CHAR, 'secondary': CREAM, 'tertiary': NAVY, 'trim': FLAP_NAVY, 'dark': '#1d2a5c'})


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
B_CZ = -0.035
BOOT_K = (1.08, 1.09, 1.1)
B_TOP = 0.36
SOLE_W, SOLE_L = 0.3, 0.436     # sole outer size (long rounded toe, sheet)
SOLE_DZ = -0.016                 # sole centre shifted forward (the toe grew, the heel stays)
SOLE_VALLEY, SOLE_PEAK = 0.072, 0.138


def ring_arc(rx, rz, n, count, sq=2.6, dense=720):
    """`count` points evenly spaced by arc length round a superellipse (start at the toe, going +X)."""
    pts = superellipse(rx, rz, sq, dense, phase=-math.pi / 2)   # first point = front (-Z)
    cum = [0.0]
    for i in range(1, dense + 1):
        a, b = pts[(i - 1) % dense], pts[i % dense]
        cum.append(cum[-1] + math.hypot(a[0] - b[0], a[1] - b[1]))
    L = cum[-1]
    out, j = [], 0
    for k in range(count):
        s = L * k / count
        while cum[j + 1] < s:
            j += 1
        t = (s - cum[j]) / max(1e-9, cum[j + 1] - cum[j])
        a, b = pts[j % dense], pts[(j + 1) % dense]
        out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def tooth_h(t, valley, peak, tip=0.18):
    """shark-tooth profile over one tooth period t in [0, 1): valley at 0, rounded peak at 0.5."""
    tri = 1 - abs(2 * t - 1)
    # round the tip: blend the last `tip` of the triangle into a small arc
    if tri > 1 - tip:
        u = (tri - (1 - tip)) / tip
        tri = (1 - tip) + tip * (1 - (1 - u) ** 2) * 0.75
    return valley + (peak - valley) * tri


def tooth_sole(name, x, cz, rx, rz, n_teeth=12, valley=SOLE_VALLEY, peak=SOLE_PEAK, sq=2.6, rig='foot', part='secondary',
               per=4, pieces=4):
    """Fat cream slab sole: rounded bottom edge, a wall bulging a little, and the top edge cut into big
    wide shark teeth that have real thickness (flat top face stepping in to the upper). Split into small
    pieces so they are never decimated (teeth stay crisp)."""
    count = n_teeth * per
    ring = ring_arc(rx, rz, sq, count)
    ts = [((i % per) / per) for i in range(count)]
    # (scale, height) rows; 'zig' = the tooth edge height
    rows = [(0.88, 0.0), (0.985, 0.016), (1.012, 0.042), ('w', None), ('t', None)]
    def vert(i, r):
        ux, uz = ring[i % count]
        h = tooth_h(ts[i % count], valley, peak)
        sc, y = r
        if sc == 'w':
            sc, y = 1.0 - 0.012 * (h - valley) / (peak - valley), h
        elif sc == 't':
            sc, y = 0.94 - 0.01 * (h - valley) / (peak - valley), h + 0.002
        elif sc == 'i':
            sc, y = 0.86, h - 0.03
        return (x + ux * sc, y, cz + uz * sc)
    objs = []
    per_piece = count // pieces
    for p in range(pieces):
        ids = list(range(p * per_piece, (p + 1) * per_piece + 1))
        verts = [vert(i, r) for r in rows for i in ids]
        C = len(ids)
        faces = [(j * C + i, j * C + i + 1, (j + 1) * C + i + 1, (j + 1) * C + i) for j in range(len(rows) - 1) for i in range(C - 1)]
        o = mesh_from(f'{name}{p}', verts, faces, part=part, rig=rig)
        outward_y(o, Vector((x, 0.05, cz)))
        objs.append(o)
    return objs


def outward_y(obj, c):
    """normals away from a vertical axis through c."""
    fix_normals(obj)
    me = obj.data
    sgn = sum(G(p.normal).dot(Vector((G(p.center).x - c.x, 0, G(p.center).z - c.z))) * p.area for p in me.polygons)
    if sgn < 0:
        me.flip_normals()


def boot_profile(y):
    """front z, back z, half width at height y (boot-local, cz = 0); from the sheet side view:
    a long fat rounded toe dome in front, an upright shaft at the back."""
    zc, yc, a, bb = -0.07, 0.035, 0.158, 0.155
    k = max(0.0, 1 - ((y - yc) / bb) ** 2)
    toe = zc - a * math.sqrt(k) if y < yc + bb else 0.0
    shaft = -0.1 + 0.06 * smooth(0.15, 0.3, y) + 0.008 * smooth(0.3, 0.36, y)   # leans back (laces on the slope)
    kk = 0.035
    h = max(0.0, min(1.0, 0.5 + 0.5 * (shaft - toe) / kk))
    front = shaft * (1 - h) + toe * h - kk * h * (1 - h)
    back = 0.192 - 0.02 * smooth(0.04, 0.2, y) - 0.006 * smooth(0.2, 0.36, y)
    hw = 0.147 - 0.035 * smooth(0.08, 0.28, y)
    return front, back, hw


LOWER_ROWS = [(0.035, -0.016), (0.08, 0.0), (0.13, 0.0), (0.175, 0.0), (0.215, 0.0), (0.245, 0.0), (0.265, -0.006)]
COLLAR_ROWS = [(0.265, -0.006), (0.285, 0.014), (0.31, 0.028), (0.335, 0.03), (0.355, 0.018), (B_TOP + 0.008, -0.014)]


def boot_upper(s, x, cz, part='primary'):
    """Toe dome + upright shaft (boot_profile) and a separate padded collar roll on top (they meet in
    a crease). Two light objects (< 300 tris each) so neither is decimated."""
    out = []
    for nm, rows, c0, c1 in (('upper', LOWER_ROWS, False, False), ('bcollar', COLLAR_ROWS, False, True)):
        secs = []
        for y, g in rows:
            f, b, hw = boot_profile(min(y, 0.3))
            secs.append({'c': (x, y, cz + (f + b) / 2), 'rx': hw + g, 'rz': (b - f) / 2 + g, 'n': 2.5})
        up = loft(nm + s, secs, seg=22, cap0=c0, cap1=c1, part=part, rig='foot')
        fix_normals(up)
        out.append(up)
    return out


def surface_pts(target, x, cz, y, th0, th1, n, off, ycurve=0.0, ytilt=0.0):
    """Points on `target` around the vertical boot axis at height y, angles th0..th1 (0 = front)."""
    bpy.context.view_layer.update()
    bvh = kit._bvh_of(target)
    pts = []
    for k in range(n):
        t = k / (n - 1)
        th = th0 + (th1 - th0) * t
        d = Vector((math.sin(th), 0, -math.cos(th)))
        yy = y + ycurve * (1 - (2 * t - 1) ** 2) + ytilt * abs(2 * t - 1)
        o = Vector((x, yy, cz + 0.05)) + d * 0.6
        loc, nrm, _, _ = bvh.ray_cast(B(o), B(-d) - B((0, 0, 0)))
        p = G(loc) if loc is not None else Vector((x, yy, cz)) + d * 0.12
        pts.append(tuple(p + d * off))
    return pts


def back_pts(target, x, ys, off):
    """points on the back of the boot (rays from behind) at heights ys, pushed out by off."""
    bvh = bvh_multi(target)
    out = []
    for y in ys:
        o = Vector((x, y, 1.0))
        loc, nrm, _, _ = bvh.ray_cast(B(o), B(Vector((0, 0, -1))))
        p = G(loc) if loc is not None else Vector((x, y, 0.15))
        out.append(p + Vector((0, 0, off)))
    return out


def dbg(objs):
    if os.environ.get('SHARK_DBG'):
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        rows = []
        for o in objs:
            me = o.evaluated_get(dg).to_mesh()
            rows.append((sum(len(p.vertices) - 2 for p in me.polygons), o.name))
        print('DBG', sum(r[0] for r in rows), sorted(rows, reverse=True)[:14])


def build_feet():
    new_scene()
    objs = []
    for s in ('L', 'R'):
        n0 = len(objs)
        x = boot_x(s)
        cz = B_CZ
        upper, bcollar = boot_upper(s, x, cz)
        objs += [upper, bcollar]
        objs += tooth_sole('sole' + s, x, cz + SOLE_DZ, SOLE_W / 2, SOLE_L / 2, n_teeth=10, part='white', per=4)
        # dark opening inside the collar roll
        f2, b2, hw2 = boot_profile(B_TOP)
        oc = cz + (f2 + b2) / 2 + 0.01
        hole = [(x + 0.085 * math.cos(2 * math.pi * k / 16), B_TOP + 0.001, oc + 0.075 * math.sin(2 * math.pi * k / 16)) for k in range(16)]
        objs.append(mesh_from('hole' + s, hole, [tuple(reversed(range(16)))], part='dark', rig='foot'))
        # padded tongue at the front of the opening, leaning forward, just proud of the collar
        tc = Vector((x, B_TOP - 0.03, cz + f2 + 0.03))
        tg = ellipsoid('tongue' + s, tuple(tc), (0.068, 0.045, 0.02), seg=8, rings=5, part='primary', rig='foot')
        ca, sa = math.cos(0.6), math.sin(0.6)
        deform(tg, lambda p, tc=tc: Vector((p.x, tc.y + (p.y - tc.y) * ca + (p.z - tc.z) * sa, tc.z - (p.y - tc.y) * sa + (p.z - tc.z) * ca)))
        objs.append(tg)
        # three chunky cream lace loops centred on the front slope, ~60% of the boot width, ends tucked in
        bpy.context.view_layer.update()
        bvu = bvh_multi([upper, bcollar])
        for i, y in enumerate((0.19, 0.222, 0.254)):
            n = 6
            path, radii = [], []
            for k in range(n):
                t = abs(2 * k / (n - 1) - 1)
                th = -0.74 + 1.48 * k / (n - 1)
                dvec = Vector((math.sin(th), 0, -math.cos(th)))
                yy = y - 0.003 + 0.012 * t * t     # ends rise toward the back (laces follow the slope)
                loc, nrm, _, _ = bvu.ray_cast(B(Vector((x, yy, cz + 0.05)) + dvec * 0.6), B(-dvec))
                p = G(loc) if loc is not None else Vector((x, yy, cz - 0.1))
                nrm = (G(nrm).normalized() + dvec).normalized() if loc is not None else dvec
                path.append(tuple(p + nrm * (0.016 - 0.012 * t ** 3)))
                radii.append(0.0195 - 0.006 * t ** 4)
            objs.append(tube(f'lace{s}{i}', path, radii, seg=5, part='secondary', rig='foot'))
        # broad flat teal heel strap, full height of the heel, ending in a pull loop above the collar
        ys = [0.08, 0.16, 0.24, 0.29, 0.33, B_TOP + 0.004]
        strap = back_pts([upper, bcollar], x, ys, 0.002)
        zb = strap[-1].z
        # pull loop: a round ring (side view) sitting on top of the strap, leaning back a little
        lc = (B_TOP + 0.014, zb + 0.012)
        loop = []
        for k in range(1, 13):
            ang = 2 * math.pi * 0.96 * k / 12      # flat ribbon pull loop: up the back, over, down the front
            loop.append((lc[0] - math.cos(ang) * 0.034, lc[1] + math.sin(ang) * 0.022))
        objs.append(tube('heelstrap' + s, [tuple(p) for p in strap], [(0.007, 0.046)] * len(strap), seg=6, part='trim', rig='foot', up=(1, 0, 0)))
        lpath = [tuple(strap[-1])] + [(x, yy, zz) for yy, zz in loop]
        objs.append(tube('heelloop' + s, lpath, [(0.007, 0.042)] * len(lpath), seg=6, part='trim', rig='foot', up=(1, 0, 0)))
        # the shark boots are chunkier than the base boots (turnaround sheet): scale round the ankle
        for o in objs[n0:]:
            deform(o, lambda p, x=x, cz=cz: Vector((x + (p.x - x) * BOOT_K[0], p.y * BOOT_K[1], cz + (p.z - cz) * BOOT_K[2])))
            o['rig'] = 'knee' + s     # bind explicitly (the inner edge must never pick up the other foot)
    dbg(objs)
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}',
                    palette={'primary': BOOT_NAVY, 'secondary': CREAM, 'white': SOLE_CREAM, 'trim': '#0aa7a2', 'dark': '#15161a'})


if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
