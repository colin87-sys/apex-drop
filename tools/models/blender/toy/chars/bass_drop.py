"""Bass Drop toy rider (speaker DJ): helmet, top, bottom, boots from the bass_drop_*.png concept sheets.

Helmet: gloss-black shell, GIANT chrome headphones (about twice the base cups), each cup a round speaker
with a magenta cone + dark dust cap facing outward (toed a little forward), a thick chrome headband
arching over the top (hero shape), magenta 'bars' equaliser eyes.
Top: black bomber with a thick magenta collar roll, cuffs and hem, a chunky chrome chain with a round
speaker pendant, a cream rounded boombox backpack (two magenta speakers, carry handle, shoulder straps),
black gloves.
Bottom: baggy black track pants, two wide magenta stripes down the outside of each leg, chrome zip cuffs.
Boots: chunky black high-tops with rolled padded collars, a rounded chrome toe cap and a thick glowing
magenta sole.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/bass_drop.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit
import bpy
from mathutils import Vector
from lib import B, G

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'bass_drop'

BLACK = '#1c1c1f'
PANTS = '#2c2c30'
GLOSS = '#141417'
MAGENTA = '#f0208d'
CHROME = '#ffffff'
CHROME_HI = '#f4f6f8'
CREAM = '#e2dbd2'
CREAM_STRAP = '#ece6da'
CONE_DARK = '#2a2a2e'
VISOR = '#07090d'
CHR = 'robot'          # chrome slot (satin metal reads as bright silver like the sheets)
CHW = 'detail2'        # chrome sky highlight
DCH = 'detail1'        # dark chrome reflections (non-metal slot: a readable dark grey, no black metal)
CHROME_DARK = '#50545b'
EYE = '#ff2fa8'
EYE_GLOW = '#b8076a'   # emissive x2.4 + ACES: renders as saturated #ff2fa8-ish


# ---------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------
def tri_report(objs):
    """BASS_DEBUG=1: print evaluated triangles per object (what finalize will see before decimation)."""
    if not os.environ.get('BASS_DEBUG'):
        return
    dg = bpy.context.evaluated_depsgraph_get()
    rows, small, big = [], 0, 0
    for o in objs:
        me = o.evaluated_get(dg).to_mesh()
        t = sum(len(p.vertices) - 2 for p in me.polygons)
        o.evaluated_get(dg).to_mesh_clear()
        rows.append((t, o.name))
        if t < 300:
            small += t
        else:
            big += t
    rows.sort(reverse=True)
    print('TRIS small', small, 'big', big, rows[:int(os.environ.get('BASS_DEBUG'))])


def frame(axis):
    a = Vector(axis).normalized()
    ref = Vector((0, 1, 0)) if abs(a.y) < 0.9 else Vector((1, 0, 0))
    u = a.cross(ref).normalized()
    v = a.cross(u).normalized()
    return a, u, v


def lathe(name, c, axis, profile, seg=24, close0=True, close1=True, facing=None, **kw):
    """Surface of revolution: profile [(r, h)] revolved around `axis` through `c` (game coords).
    A profile point with r == 0 becomes a single pole vertex (fan). facing: None (closed solid: recalc
    normals), 'axis' (open dish faces +axis) or 'radial' (open band faces away from the axis)."""
    c = Vector(c)
    a, u, v = frame(axis)
    verts, faces, rows = [], [], []
    for (r, h) in profile:
        if r <= 1e-6:
            rows.append([len(verts)])
            verts.append(tuple(c + a * h))
        else:
            idx = []
            for i in range(seg):
                t = 2 * math.pi * i / seg
                idx.append(len(verts))
                verts.append(tuple(c + a * h + (u * math.cos(t) + v * math.sin(t)) * r))
            rows.append(idx)
    for r0, r1 in zip(rows, rows[1:]):
        if len(r0) == 1 and len(r1) == 1:
            continue
        if len(r0) == 1:
            for i in range(seg):
                faces.append((r0[0], r1[(i + 1) % seg], r1[i]))
        elif len(r1) == 1:
            for i in range(seg):
                faces.append((r0[i], r0[(i + 1) % seg], r1[0]))
        else:
            for i in range(seg):
                faces.append((r0[i], r0[(i + 1) % seg], r1[(i + 1) % seg], r1[i]))
    if close0 and len(rows[0]) > 1:
        faces.append(tuple(reversed(rows[0])))
    if close1 and len(rows[-1]) > 1:
        faces.append(tuple(rows[-1]))
    obj = mesh_from(name, verts, faces, **kw)
    if facing is None:
        fix_normals(obj)
    else:
        me = obj.data
        tot = 0.0
        for p in me.polygons:
            cc, nn = G(p.center), G(p.normal)
            if facing == 'axis':
                tot += nn.dot(a) * p.area
            else:
                rr = (cc - c) - a * (cc - c).dot(a)
                tot += nn.dot(rr.normalized()) * p.area
        if tot < 0:
            me.flip_normals()
    return obj


def torus(name, c, axis, R, r, seg=24, tseg=8, **kw):
    c = Vector(c)
    a, u, v = frame(axis)
    pts = [tuple(c + (u * math.cos(2 * math.pi * i / seg) + v * math.sin(2 * math.pi * i / seg)) * R) for i in range(seg + 1)]
    return tube(name, pts, [r] * (seg + 1), seg=tseg, cap0=False, cap1=False, up=tuple(a), **kw)


def speaker(prefix, c, axis, R, rim_part='robot', cone_part='secondary', cap_part='dark', seg=24, rim_r=None, rig='head',
            depth=None, tseg=6):
    """Round speaker face at c facing `axis`: a rim torus, a dished magenta cone and a domed dust cap."""
    c = Vector(c)
    a = Vector(axis).normalized()
    rim_r = rim_r or R * 0.16
    depth = R * 0.32 if depth is None else depth
    objs = [torus(prefix + 'rim', c, a, R, rim_r, seg=seg, tseg=tseg, part=rim_part, rig=rig)]
    Rc = R - rim_r * 0.4
    cone = lathe(prefix + 'cone', c, a, [(Rc, 0.0), (Rc * 0.8, -depth * 0.45), (Rc * 0.55, -depth * 0.85), (Rc * 0.34, -depth)],
                 seg=seg, close0=False, close1=True, facing='axis', part=cone_part, rig=rig)
    objs.append(cone)
    capr = Rc * 0.36
    cap = lathe(prefix + 'cap', c - a * depth, a, [(capr, -0.002), (capr * 0.95, capr * 0.3), (capr * 0.7, capr * 0.6), (0, capr * 0.75)],
                seg=max(12, seg // 2), close0=True, close1=False, facing='axis', part=cap_part, rig=rig)
    objs.append(cap)
    return objs


def flat_speaker(name, c, axis, R, rim_w, depth, seg=16, rim_paint=None, rig='torso', rim_h=0.016, cone_part='secondary'):
    """One-object speaker (cheap): a raised rounded rim ring, a dished magenta cone and a dark dust cap,
    coloured by distance from the axis. rim_paint(c, n) -> (part, shade) for the rim faces."""
    c = Vector(c)
    a = Vector(axis).normalized()
    Rc = R - rim_w
    capr = Rc * 0.34
    prof = [(R * 0.97, -0.04), (R, rim_h * 0.5), (R - rim_w * 0.3, rim_h), (R - rim_w * 0.75, rim_h * 0.9), (Rc, rim_h * 0.2),
            (Rc * 0.97, 0.0), (Rc * 0.62, -depth * 0.7), (capr * 1.05, -depth), (capr * 0.8, -depth + capr * 0.45),
            (0.0, -depth + capr * 0.62)]
    rim_r = Rc * 0.985
    cap_r = capr * 1.1

    def paint(p, n):
        d = p - c
        r = (d - a * d.dot(a)).length
        if r > rim_r:
            return rim_paint(p, n) if rim_paint else ('dark', 0)
        if r > cap_r:
            return (cone_part, 0)
        return ('dark', 0)
    return lathe(name, c, a, prof, seg=seg, close0=True, close1=False, part='secondary', rig=rig, paint=paint)


def proj_front(target, x, y, grow=0.0, z0=-1.0):
    """Point on target's surface hit by a ray from the front at game (x, y), pushed out by grow (-Z)."""
    bvh = kit._bvh_of(target)
    loc, nrm, _, _ = bvh.ray_cast(B((x, y, z0)), B((0, 0, 1)) - B((0, 0, 0)))
    p = G(loc) if loc is not None else Vector((x, y, -0.2))
    return p + Vector((0, 0, -grow))


def proj_top(target, x, z, grow=0.0):
    bvh = kit._bvh_of(target)
    loc, nrm, _, _ = bvh.ray_cast(B((x, 2.5, z)), B((0, -1, 0)) - B((0, 0, 0)))
    p = G(loc) if loc is not None else Vector((x, 1.3, z))
    return p + Vector((0, grow, 0))


def proj_back(target, x, y, grow=0.0):
    bvh = kit._bvh_of(target)
    loc, nrm, _, _ = bvh.ray_cast(B((x, y, 1.0)), B((0, 0, -1)) - B((0, 0, 0)))
    p = G(loc) if loc is not None else Vector((x, y, 0.2))
    return p + Vector((0, 0, grow))


def rtube(name, path, radii, seg=16, n=4.0, cap0=True, cap1=True, up=(0, 0, -1), **kw):
    """lib.tube with a rounded-rectangle (superellipse, exponent n) cross-section: radii (r_side, r_fwd)."""
    pts = [Vector(p) for p in path]
    verts, faces = [], []
    upv = Vector(up)
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = d.cross(upv)
        if side.length < 1e-4:
            side = d.cross(Vector((1, 0, 0)))
        side.normalize()
        fwd = side.cross(d).normalized()
        r = radii[i]
        rx, rz = (r, r) if not isinstance(r, (tuple, list)) else r
        for k in range(seg):
            a = 2 * math.pi * k / seg
            c, s_ = math.cos(a), math.sin(a)
            u = math.copysign(abs(c) ** (2 / n), c)
            w = math.copysign(abs(s_) ** (2 / n), s_)
            verts.append(tuple(p + side * (u * rx) + fwd * (w * rz)))
    m = len(pts)
    for r in range(m - 1):
        for k in range(seg):
            a, b = r * seg + k, r * seg + (k + 1) % seg
            faces.append((a, a + seg, b + seg, b))
    if cap0:
        faces.append(tuple(range(0, seg)))
    if cap1:
        faces.append(tuple(reversed(range((m - 1) * seg, m * seg))))
    obj = mesh_from(name, verts, faces, **kw)
    fix_normals(obj)
    return obj


def oell(name, c, axes, radii, seg=16, rings=10, **kw):
    """Oriented ellipsoid: unit sphere scaled by radii along the three (orthonormal-ish) game axes."""
    o = ellipsoid(name, (0, 0, 0), 1.0, seg=seg, rings=rings, **kw)
    c = Vector(c)
    ax = [Vector(a).normalized() for a in axes]
    deform(o, lambda p: c + ax[0] * (p.x * radii[0]) + ax[1] * (p.y * radii[1]) + ax[2] * (p.z * radii[2]))
    return o


# ---------------------------------------------------------------------------------------------
# smooth chrome: every chrome face uses ONE bright palette cell (CHR) and the shading comes from the
# per-corner vertex colour (multiplied over the palette colour by the stock material), written right
# after the AO bake from the smooth corner normal through a studio 'environment' ramp. Interpolated
# across faces, so no flat colour bands / staircase (the preview has no env map).
# ---------------------------------------------------------------------------------------------
import lib as _lib
_orig_bake_ao = _lib.bake_ao
# perceptual value by how much the normal faces the sky: white sky cap, bright shoulders, a soft dark
# horizon reflection just below the equator, lighter ground bounce underneath
ENV_RAMP = [(-1.0, 0.64), (-0.55, 0.52), (-0.25, 0.36), (0.0, 0.46), (0.2, 0.72), (0.4, 0.92), (0.6, 1.0), (1.0, 1.0)]


def chrome_env(n):
    y = max(-1.0, min(1.0, n.y))
    v = ENV_RAMP[-1][1]
    for (a, va), (b, vb) in zip(ENV_RAMP, ENV_RAMP[1:]):
        if y <= b:
            t = (y - a) / (b - a)
            t = t * t * (3 - 2 * t)
            v = va + (vb - va) * t
            break
    # a soft studio-window glint on surfaces facing up-and-forward/back (reads as polish)
    # narrow studio softbox glints up-front / up-back (the sheet views)
    d = max(0.0, abs(n.z) * 0.8 + n.y * 0.6 - 0.86) / 0.14
    return min(1.0, v + 0.35 * d)


def _bake_ao_chrome(obj, *a, **kw):
    _orig_bake_ao(obj, *a, **kw)
    me = obj.data
    uv = me.uv_layers['UVMap']
    ca = me.color_attributes.active_color
    row = _lib.PARTS.index(CHR)
    row2 = _lib.PARTS.index(DCH)       # contrasty chrome (toe domes): horizon pushed up the dome
    try:
        cn = me.corner_normals
        nrm = lambda li: cn[li].vector
    except AttributeError:
        me.calc_normals_split()
        nrm = lambda li: me.loops[li].normal
    for poly in me.polygons:
        for li in poly.loop_indices:
            rr = int((1.0 - uv.data[li].uv[1]) * _lib.GRID_H)
            if rr != row and rr != row2:
                continue
            n = G(Vector(nrm(li))).normalized()
            ao = ca.data[li].color[0]
            if rr == row2:
                v = chrome_env(Vector((n.x, n.y - 0.32, n.z)))
            else:
                v = chrome_env(n)
            v = v ** 2.2 * (0.35 + 0.65 * ao)
            ca.data[li].color = (v, v, v, 1.0)


_lib.bake_ao = _bake_ao_chrome


def chrome_paint(c, n):
    """Toon chrome by face normal (the preview has no env map): see chrome_level."""
    return chrome_level(n.y)


# ---------------------------------------------------------------------------------------------
# HEAD
# ---------------------------------------------------------------------------------------------
# the sheet helmet is a little bigger than the base shell: grow ~5% (screen/visor follow kit.HC/HR)
kit.HC = Vector(J['head']) + Vector((0, 0.008, 0.005))
kit.HR = (0.352, 0.33, 0.364)
CUP_R = 0.232          # outer radius at the rolled rim (r2 0.25: front view was ~12% too tall)
CUP_YAW = 0.4         # ~22 deg toe-in toward the front so both magenta cones read from the front
CUP_Y = kit.HC.y - 0.062
CUP_Z = kit.HC.z + 0.085
CUP_IN = 0.262           # back of the puck on the axis (buried in the shell)
CUP_D = 0.205          # back -> front of the rolled rim
RIM_T = 0.042          # rolled rim tube radius (~0.18 R): a fat chrome doughnut round the cone
CUP_BULGE = 0.014      # barrel wall bulge


def cup_axis(s):
    return Vector((s * math.cos(CUP_YAW), 0.0, -math.sin(CUP_YAW))).normalized()


def cup_base(s):
    return Vector((s * CUP_IN, CUP_Y, CUP_Z))


def cup_profile():
    """One continuous lathe profile (r, h) for the whole chrome puck: rounded back (fillet ~0.3R),
    convex barrel wall, then a fat rolled rim that curls over the front and tucks back in behind the
    cone. No seams between body and rim."""
    R, D, t = CUP_R, CUP_D, RIM_T
    prof = [(0.0, 0.0), (R * 0.8, 0.018), (R * 0.93, 0.046), (R - 0.004 + CUP_BULGE * 0.6, 0.074)]
    h0, h1 = 0.074, D - t
    for k in (1, 2):
        f = k / 3
        h = h0 + (h1 - h0) * f
        prof.append((R - 0.004 + CUP_BULGE * math.sin(math.pi * (0.35 + 0.65 * f)) * 1.0 + 0.004 * f, h))
    # rolled rim: circle centre (R - t, D - t), from the outside (0 deg) over the front to the inside
    for deg in (0, 35, 70, 105, 140, 180, 215):
        q = math.radians(deg)
        prof.append((R - t + t * math.cos(q), D - t + t * math.sin(q)))
    prof.append((R - 2 * t + 0.006, D - 1.75 * t))
    return prof


def chrome_level(e):
    """All chrome is one palette cell now (shading comes from the vertex-colour env ramp)."""
    return (CHR, 0)


def chrome_level_old(e):
    if e > 0.6:
        return (CHW, 0)
    if e > 0.2:
        return (CHR, 1)
    if e > -0.2:
        return (CHR, 0)
    if e > -0.6:
        return (DCH, 1)
    return (DCH, 0)


def cup_paint(s):
    """Chrome for the lathed puck, keyed on the face's angle round the cup axis (constant along each
    meridian of the lathe, so the colour bands follow mesh edges: crisp, no staircase). The rim's inner
    lip (facing the cone) is lit the other way round and kept darker, so the doughnut reads round."""
    a = cup_axis(s)
    c0 = cup_base(s)

    def paint(c, n):
        d = c - c0
        h = d.dot(a)
        rad = d - a * h
        r = rad.length
        if r < 1e-5:
            return chrome_level(n.y)
        rad = rad / r
        e = rad.y                       # elevation of this meridian
        nr = n.dot(rad)
        if h > CUP_D - RIM_T and nr < -0.2:            # inner lip, facing the cone
            lv = chrome_level(-e * 0.8 - 0.35)
            return lv
        if nr < 0.25:                                   # back plate / front face of the roll
            return chrome_level(e * 0.9 + (0.25 if n.dot(a) > 0 else -0.35))
        return chrome_level(e)
    return paint


def band_paint(c, n):
    """Headband: stripes along the arch (outer face bright, inner face dark)."""
    d = Vector((c.x - kit.HC.x, c.y - kit.HC.y, 0.0))
    if d.length < 1e-5:
        return chrome_level(n.y)
    o = n.dot(d.normalized())
    if o > 0.55:
        return chrome_level(0.3 + 0.5 * d.normalized().y)
    if o > -0.4:
        return chrome_level(0.05 if n.z < 0 else -0.1)
    return chrome_level(-0.7)


def headphone_cup(s):
    """Puffy chrome puck (single lathe: rounded back, barrel wall, fat rolled rim) toed ~22 deg forward,
    with a dished magenta cone and a dark dust cap set inside the rim."""
    a = cup_axis(s)
    c = cup_base(s)
    R, D, t = CUP_R, CUP_D, RIM_T
    objs = [lathe(f'puck{s}', c, a, cup_profile(), seg=32, close0=False, close1=False, part=CHR, rig='head',
                  paint=cup_paint(s))]
    Rc = R - 2 * t + 0.014        # cone outer edge tucked behind the rim lip
    dep = 0.04
    h = D - t * 0.95
    objs.append(lathe(f'cone{s}', c + a * h, a, [(Rc, 0.0), (Rc * 0.86, -dep * 0.4), (Rc * 0.62, -dep * 0.82), (Rc * 0.3, -dep)],
                      seg=30, close0=False, close1=True, facing='axis', part='secondary', rig='head'))
    capr = Rc * 0.3
    objs.append(lathe(f'cap{s}', c + a * (h - dep), a, [(capr, -0.002), (capr * 0.95, capr * 0.3), (capr * 0.72, capr * 0.6), (0, capr * 0.75)],
                      seg=14, close0=False, close1=False, facing='axis', part='dark', rig='head'))
    return objs


def headband():
    """Thick chrome arch over the top: a rounded section (0.04 radial x 0.13 wide), standing ~0.03 clear
    of the shell; its ends dive into the tops of the cups."""
    n = 22
    gap = 0.005          # stands clear of the dome (visible gap at the crown)
    T = 0.041            # half thickness (radial), ~20% thicker than r3
    Wd = 0.072          # half width (along z)
    zc = CUP_Z - 0.03
    pts = []
    for i in range(n + 1):
        t = math.pi * i / n                    # 0 = +x side, pi = -x side
        ex = kit.HR[0] + gap + T
        ey = kit.HR[1] + gap + T
        x = ex * math.cos(t)
        y = kit.HC.y + ey * math.sin(t)
        # flare outward a little where it meets the cups (sheet: the arch lands on the cup tops)
        x *= 1.0 + 0.06 * (1 - math.sin(t)) ** 2
        pts.append(Vector((x, y, zc)))
    full = [p for p in pts if p.y > CUP_Y + CUP_R * 0.55]
    full.sort(key=lambda p: -p.x)
    return rtube('headband', [tuple(p) for p in full], [(T, Wd)] * len(full), seg=12, n=2.4, part=CHR, rig='head',
                 up=(0, 0, 1), paint=band_paint)


def lean_visor():
    """kit.visor without the subsurf/solidify (it cost ~4k tris for a flat dark glass); the rim hides the edge."""
    return visor_patch('visor', 0.02, part='visor', rig='head', nu=12, nv=8)


def lean_visor_rim(r=0.01, grow=0.014, scale=1.03, n=32):
    """Thin dark bead round the visor (kit.visor_rim with a 4-sided section so it stays un-decimated)."""
    v = kit.VISOR
    mid = (v['el_lo'] + v['el_hi']) / 2
    half = (v['el_hi'] - v['el_lo']) / 2
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        u, w = math.cos(a), math.sin(a)
        k = (abs(u) ** v['sq'] + abs(w) ** v['sq']) ** (1 / v['sq'])
        pts.append(helmet_point(u / k * scale * v['az_half'], mid + w / k * scale * half, grow))
    pts.append(pts[0])
    return tube('visor_rim', pts, [r] * len(pts), seg=4, cap0=False, cap1=False, part='dark', rig='head')


def on_shell(x, y, grow):
    hx, hy, hz = (r + grow for r in kit.HR)
    dx, dy = (x - kit.HC.x) / hx, (y - kit.HC.y) / hy
    return Vector((x, y, kit.HC.z - hz * math.sqrt(max(0.0, 1 - dx * dx - dy * dy))))


EQ_BOTTOM = -0.112     # bar bottoms, relative to the helmet centre (sheet: below the visor middle)
EQ_H = 0.165           # tallest bar
EQ_W, EQ_GAP = 0.05, 0.02
EQ_X = 0.152           # group centres


def eq_eyes():
    """Two magenta equaliser icons (3 rounded bars rising left -> right as seen from the front), glowing
    geometry just proud of the screen."""
    objs = []
    y0 = kit.HC.y + EQ_BOTTOM
    for g, gx in enumerate((-EQ_X, EQ_X)):
        for k, hf in enumerate((0.36, 0.66, 1.0)):
            # viewer's left -> right is game +x -> -x (the rider faces -Z)
            cx = gx + (1 - k) * (EQ_W + EQ_GAP)
            h = EQ_H * hf
            fn = (lambda uu, vv, cx=cx, h=h: on_shell(cx + uu * EQ_W / 2, y0 + h / 2 + vv * h / 2, 0.042))
            bar = superellipse_patch(f'eq{g}{k}', fn, nu=3, nv=5 if hf > 0.5 else 3, sq=5.0, part='glow', rig='head')
            me = bar.data
            if G(me.polygons[0].normal).z > 0:
                me.flip_normals()
            objs.append(bar)
    return objs


def build_head():
    new_scene()
    shell = ellipsoid('shell', kit.HC, kit.HR, seg=30, rings=16, part='visor', rig='head')
    objs = [shell, lean_visor(), lean_visor_rim()]
    objs += eq_eyes()
    for s in (-1, 1):
        objs += headphone_cup(s)
    objs.append(headband())
    objs.append(neck('dark'))
    tri_report(objs)
    return finish_head(objs, f'toy_head_{NAME}', eyes='blank', eye_colour=EYE,
                       palette={CHR: CHROME, DCH: CHROME_DARK, CHW: CHROME_HI, 'secondary': MAGENTA, 'dark': CONE_DARK,
                                'visor': GLOSS, 'glow': EYE_GLOW})


# ---------------------------------------------------------------------------------------------
# TOP
# ---------------------------------------------------------------------------------------------
PEND_Y = 0.955
PEND_R = 0.114
CHAIN_X = 0.118


def lean_torso(seg=24, rows=12):
    """kit.torso_body without subsurf: the kit sections Catmull-Rom resampled to `rows` rings."""
    S = torso_sections()
    keys = ['rx', 'rz', 'n']
    out = []
    for i in range(rows):
        t = i / (rows - 1) * (len(S) - 1)
        j = min(int(t), len(S) - 2)
        f = t - j
        q = [S[max(j - 1, 0)], S[j], S[j + 1], S[min(j + 2, len(S) - 1)]]

        def cr(v0, v1, v2, v3):
            return 0.5 * ((2 * v1) + (-v0 + v2) * f + (2 * v0 - 5 * v1 + 4 * v2 - v3) * f * f + (-v0 + 3 * v1 - 3 * v2 + v3) * f ** 3)
        c = tuple(cr(*[Vector(s['c'])[k] for s in q]) for k in range(3))
        d = {'c': c}
        for k in keys:
            d[k] = cr(*[s.get(k, 2.0) for s in q])
        out.append(d)
    return loft('torso', out, seg=seg, cap0=True, cap1=False, part='primary', rig='torso')


def lean_sleeves(part='primary', radii=(0.105, 0.1, 0.097, 0.097, 0.098), n=8, seg=12):
    """kit.sleeves without subsurf: the same path resampled smoothly (cheap enough to stay un-decimated)."""
    objs = []
    for s in ('L', 'R'):
        P = sleeve_path(s)
        pts, rr = [], []
        for i in range(n):
            t = i / (n - 1) * (len(P) - 1)
            j = min(int(t), len(P) - 2)
            f = t - j
            # Catmull-Rom through the kit path points
            p0, p1, p2, p3 = P[max(j - 1, 0)], P[j], P[j + 1], P[min(j + 2, len(P) - 1)]
            f2, f3 = f * f, f * f * f
            p = 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (-p0 + 3 * p1 - 3 * p2 + p3) * f3)
            pts.append(tuple(p))
            rr.append(radii[j] + (radii[j + 1] - radii[j]) * f)
        objs.append(tube('sleeve' + s, pts, rr, seg=seg, cap0=True, cap1=False, part=part, rig='arm'))
    return objs


def big_cuffs():
    objs = []
    for s in ('L', 'R'):
        wr, el = J['wrist' + s], J['elbow' + s]
        d = (wr - el).normalized()
        a = el.lerp(wr, 0.36)
        b = wr + d * 0.02
        pts = [a - d * 0.01, a + d * 0.014, a.lerp(b, 0.5), b - d * 0.014, b]
        rad = [0.104, 0.12, 0.124, 0.12, 0.106]
        c = tube('mcuff' + s, [tuple(p) for p in pts], rad, seg=14, cap0=True, cap1=True, part='secondary', rig='arm')
        objs.append(c)
    return objs


def hem_roll(hem=HEM_Y, rx=0.258, rz=0.192, h=0.08, seg=28):
    """Thick magenta bomber hem (kit.hem_band shape without the subsurf pass)."""
    return loft('hemband', [
        {'c': (0, hem - 0.012, 0.0), 'rx': rx - 0.014, 'rz': rz - 0.014, 'n': 2.6},
        {'c': (0, hem, 0.0), 'rx': rx + 0.002, 'rz': rz + 0.002, 'n': 2.6},
        {'c': (0, hem + h * 0.25, 0.0), 'rx': rx + 0.01, 'rz': rz + 0.01, 'n': 2.6},
        {'c': (0, hem + h * 0.6, 0.0), 'rx': rx + 0.012, 'rz': rz + 0.012, 'n': 2.6},
        {'c': (0, hem + h, 0.0), 'rx': rx - 0.002, 'rz': rz - 0.002, 'n': 2.6},
        {'c': (0, hem + h + 0.01, 0.0), 'rx': rx - 0.02, 'rz': rz - 0.02, 'n': 2.6},
    ], seg=seg, cap0=False, cap1=False, part='secondary', rig='torso')


def mitten(s, part='trim'):
    """Big soft toy mitten (sheet: ~1.35x the kit glove): a palm ball, one rounded finger block and a fat
    thumb capsule angled 35 degrees forward."""
    w = J['wrist' + s]
    d = (w - J['elbow' + s]).normalized()
    fwd = Vector((0, 0, -1))
    fwd = (fwd - d * fwd.dot(d)).normalized()
    side = d.cross(fwd).normalized()
    objs = []
    palm_c = w + d * 0.085
    objs.append(oell(f'palm{s}', palm_c, (side, d, fwd), (0.084, 0.098, 0.088), seg=10, rings=7, part=part, rig='hand'))
    objs.append(oell(f'fing{s}', w + d * 0.175 - fwd * 0.004, (side, d, fwd), (0.076, 0.085, 0.094), seg=10, rings=7,
                     part=part, rig='hand'))
    tdir = (d * math.cos(math.radians(35)) + fwd * math.sin(math.radians(35))).normalized()
    t0 = palm_c + fwd * 0.058 - d * 0.015
    t1 = t0 + tdir * 0.095
    objs.append(tube(f'thumb{s}', [tuple(t0), tuple(t0.lerp(t1, 0.5)), tuple(t1), tuple(t1 + tdir * 0.022)], [0.04, 0.041, 0.036, 0.018], seg=8,
                     part=part, rig='hand'))
    return objs


def collar():
    """Thick magenta bomber collar: a fat roll round the neck that dips into a short V at the front."""
    n = 20
    pts, rads = [], []
    for i in range(n + 1):
        t = 2 * math.pi * i / n
        f = max(0.0, math.cos(t)) ** 4          # 1 at the front
        x = (0.178 - 0.055 * f) * math.sin(t)
        z = 0.015 - 0.145 * math.cos(t) - 0.025 * f
        y = 1.325 - 0.095 * f + 0.015 * max(0.0, -math.cos(t))
        pts.append((x, y, z))
        rads.append((0.05 - 0.014 * f, 0.044 - 0.01 * f))
    col = tube('collar', pts, rads, seg=8, cap0=False, cap1=False, part='secondary', rig='torso', up=(0, 1, 0))
    return col


def chain_path(torso):
    """Compact V: from just inside the magenta collar (x +-0.12) straight down the chest to the pendant
    bail, projected onto the torso."""
    pts = []
    n = 14
    yb = PEND_Y + PEND_R + 0.036
    y0 = 1.262
    for side in (-1, 1):
        half = []
        for i in range(n + 1):
            t = i / n
            x = side * CHAIN_X * (1 - t) ** 1.15
            y = y0 - (y0 - yb) * t ** 0.95
            half.append(proj_front(torso, x, y, 0.03 + 0.012 * (1 - t)))
        pts.append(half)
    return pts


def chain_links(torso, pitch=0.062, L=0.04, W=0.029, wire=0.017):
    """Chunky chrome curb chain: interlocking oval links alternating flat / edge-on."""
    objs = []
    k = 0
    for half in chain_path(torso):
        acc = [0.0]
        for i in range(1, len(half)):
            acc.append(acc[-1] + (half[i] - half[i - 1]).length)
        total = acc[-1]
        s = pitch * 0.3
        while s < total - 0.01:
            j = 0
            while j < len(acc) - 2 and acc[j + 1] < s:
                j += 1
            f = (s - acc[j]) / max(1e-6, acc[j + 1] - acc[j])
            c = half[j].lerp(half[j + 1], f)
            d = (half[j + 1] - half[j]).normalized()
            out = Vector((0, 0, -1))
            a1 = d.cross(out).normalized()
            n1 = out if k % 2 == 0 else a1
            side = n1.cross(d).normalized()
            m = 8
            ring = [tuple(c + d * math.cos(2 * math.pi * i / m) * L + side * math.sin(2 * math.pi * i / m) * W) for i in range(m + 1)]
            objs.append(tube(f'link{k}', ring, [wire] * (m + 1), seg=4, cap0=False, cap1=False, part=CHR, rig='torso',
                             up=tuple(n1), paint=chrome_paint))
            k += 1
            s += pitch
    return objs


def pendant(torso):
    """Big chrome speaker pendant: a chrome body, a fat rolled chrome rim, a bright magenta cone (0.74 R)
    and a dark dust cap (0.25 of the cone radius), on a chunky bail."""
    c = proj_front(torso, 0.0, PEND_Y, 0.034)
    a = Vector((0, -0.12, -1)).normalized()
    R = PEND_R
    objs = []
    objs.append(lathe('pbody', c, a, [(0.0, -0.035), (R * 0.9, -0.035), (R, -0.022), (R, 0.0), (R * 0.9, 0.006)], seg=20,
                      close0=False, close1=False, part=CHR, rig='torso', paint=chrome_paint))
    rt = R * 0.19
    objs.append(torus('prim', c + a * 0.004, a, R - rt, rt, seg=20, tseg=5, part=CHR, rig='torso',
                      paint=lambda c_, n_: chrome_level(n_.y)))
    Rc = R * 0.74
    objs.append(lathe('pcone', c + a * 0.006, a, [(Rc, 0.0), (Rc * 0.75, -0.012), (Rc * 0.3, -0.02)], seg=20,
                      close0=False, close1=True, facing='axis', part='tertiary', rig='torso'))
    objs.append(lathe('pcap', c - a * 0.014, a, [(Rc * 0.25, 0.0), (Rc * 0.21, 0.012), (0, 0.018)], seg=12,
                      close0=False, close1=False, facing='axis', part='dark', rig='torso'))
    objs.append(torus('bail', c + Vector((0, R + 0.024, 0.004)), Vector((1, 0, 0)), 0.03, 0.014, seg=10, tseg=5, part=CHR,
                      rig='torso', paint=lambda c_, n_: chrome_level(n_.y)))
    return objs


PACK_Y = 1.0
PACK_W, PACK_H, PACK_D = 0.57, 0.31, 0.285


def backpack(torso):
    back = proj_back(torso, 0.0, PACK_Y)
    zc = back.z + PACK_D / 2 - 0.03
    objs = []
    objs.append(rbox('pack', (0, PACK_Y, zc), (PACK_W, PACK_H, PACK_D), bevel=0.11, segs=3, part='white', rig='torso'))
    zb = zc + PACK_D / 2
    for i, x in enumerate((-0.132, 0.132)):
        objs.append(flat_speaker(f'bk{i}', (x, PACK_Y - 0.01, zb + 0.017), (0, 0, 1), 0.112, 0.014, 0.012, seg=18, cone_part='tertiary', rim_h=0.01))
    # tall carry handle (rounded-rect arch, 0.07 above the pack)
    yt = PACK_Y + PACK_H / 2
    hp = [(-0.125, yt - 0.04, zc), (-0.125, yt + 0.045, zc), (-0.11, yt + 0.078, zc), (-0.08, yt + 0.088, zc),
          (0.08, yt + 0.088, zc), (0.11, yt + 0.078, zc), (0.125, yt + 0.045, zc), (0.125, yt - 0.04, zc)]
    objs.append(rtube('handle', hp, [(0.024, 0.04)] * len(hp), seg=8, n=3.0, part='white', rig='torso', up=(0, 0, 1)))
    return objs


def straps(torso):
    """Broad flat cream shoulder straps: a loop round each shoulder (pack top -> over the shoulder and the
    sleeve top -> down the chest -> back under the arm), ray-cast onto the torso in the plane x = +-0.17,
    pushed clear of the sleeves."""
    objs = []
    bvh = kit._bvh_of(torso)
    for s in (-1, 1):
        side = 'L' if s < 0 else 'R'
        P = sleeve_path(side)
        sa, sb = P[0], P[2]
        x = s * 0.168
        cy, cz = 1.04, 0.0
        pts = []
        n = 16
        for i in range(n + 1):
            t = 2 * math.pi * i / n
            sy = math.sin(t) * (1.0 if math.sin(t) > 0 else 0.42)
            d = Vector((0, sy, -math.cos(t) * 1.15)).normalized()   # t=0 front, t=pi/2 top; shallow under the arm
            o = Vector((x, cy, cz))
            loc, nrm, _, _ = bvh.ray_cast(B(o + d * 0.6), B(-d) - B((0, 0, 0)))
            p = G(loc) if loc is not None else o + d * 0.2
            p = p + d * 0.016
            # clear the sleeve (radius ~0.105 round its axis)
            ab = sb - sa
            f = max(0.0, min(1.0, (p - sa).dot(ab) / ab.length_squared))
            q = sa + ab * f
            v = p - q
            if v.length < 0.122:
                v.x = 0.0
                if v.length > 1e-4:
                    p = q + v.normalized() * 0.122
                    p.x = x
            pts.append(tuple(p))
        objs.append(rtube(f'strap{s}', pts, [(0.013, 0.03)] * (n + 1), seg=6, n=5.0, cap0=False, cap1=False, part='white',
                          rig='torso', up=(1, 0, 0)))
    return objs


def build_top():
    new_scene()
    torso = lean_torso()
    objs = [torso, hem_roll(), collar()]
    objs += lean_sleeves('primary')
    objs += big_cuffs()
    objs += mitten('L') + mitten('R')
    objs += chain_links(torso)
    objs += pendant(torso)
    objs += backpack(torso)
    objs += straps(torso)
    tri_report(objs)
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}',
                    palette={'primary': BLACK, 'secondary': MAGENTA, 'tertiary': '#ff2d9a', 'dark': '#1a1a1d', 'trim': '#121214', CHR: CHROME, DCH: CHROME_DARK, CHW: CHROME_HI, 'white': CREAM_STRAP})


# ---------------------------------------------------------------------------------------------
# BOTTOM
# ---------------------------------------------------------------------------------------------
LEG_BOTTOM = 0.222
ROLL_OUT = 0.142       # outer radius of the boots' lowest padded roll (sheet: about the trouser width, gap between legs)
LEG_DEPTH = 1.2        # trouser depth / width (sheet side view: deep baggy legs)
LEG_BACK = 0.024       # legs sit this much toward the back (the extra depth goes to the seat / calves)
SHAFT_STANCE = 0.018
FEET_STANCE = 0.04    # boots (and the trouser cuffs) sit this much outside the ankle joints
STANCE = 0.04         # lower legs + boots sit this much outside the ankle joints (sheet: a clear gap between the legs)
CUFF_Y = 0.262
R_CUFF = 0.141         # ankle cinch
# soft bunching rolls above the ankle: (y centre, amplitude, half width, tilt, phase)
FOLDS = ((0.435, 0.018, 0.03, 0.008, 0.6), (0.365, 0.024, 0.031, 0.01, 2.2), (0.297, 0.022, 0.027, 0.006, 4.1))


def lean_pelvis(rx=0.23, rz=0.17):
    """kit.pelvis_body, hips 12% narrower, no subsurf (more rings instead)."""
    return loft('pelvis', [
        {'c': (0, 0.655, 0.0), 'rx': 0.06, 'rz': rz - 0.05, 'n': 2.0},
        {'c': (0, 0.69, 0.0), 'rx': rx * 0.6, 'rz': rz - 0.025, 'n': 2.2},
        {'c': (0, 0.735, 0.0), 'rx': rx - 0.02, 'rz': rz - 0.01, 'n': 2.3},
        {'c': (0, 0.78, 0.0), 'rx': rx - 0.002, 'rz': rz, 'n': 2.3},
        {'c': (0, 0.84, 0.0), 'rx': rx, 'rz': rz, 'n': 2.3},
        {'c': (0, 0.92, 0.0), 'rx': rx - 0.01, 'rz': rz - 0.008, 'n': 2.3},
        {'c': (0, 0.98, 0.0), 'rx': rx - 0.03, 'rz': rz - 0.025, 'n': 2.3},
    ], seg=24, cap0=True, cap1=True, part='primary', rig='pelvis')


def leg_radius(y):
    """Baggy but tapered: full at the thigh, a little narrower through the knee and shin (where the soft
    bunching rolls sit), cinched into the zip cuff. Stays just clear of the boots' padded rolls."""
    r_top, r_knee, r_low = 0.124, 0.14, 0.146
    hip, kn = 0.85, J['kneeL'].y
    if y > kn:
        r = r_knee + (r_top - r_knee) * smooth(kn, hip, y)
    else:
        r = r_knee + (r_low - r_knee) * smooth(kn, 0.36, y)
    # stay roomier than the high-top's padded rolls (y 0.27..0.44) so they never poke through
    w = smooth(0.245, 0.27, y) * (1 - smooth(0.44, 0.5, y))
    r = r + (max(r, ROLL_OUT + 0.004) - r) * w
    # cinch into the zip cuff
    r = r + (R_CUFF - r) * smooth(0.325, 0.276, y)
    return r


def track_leg(s, bottom=LEG_BOTTOM, n=26, seg=16):
    """Track-pant leg: wide from the hip, bunched into 2-3 uneven soft folds on the lower leg, cinched
    into the ankle zip cuff."""
    path = leg_path(s, bottom)
    sx = -1 if s == 'L' else 1
    # splay the lower legs out a little (sheet stance: a clear gap between the legs)
    kn = J['knee' + s].y
    path = [p + Vector((sx * (0.006 + (STANCE - 0.006) * smooth(J['hip' + s].y, kn, p.y)
                                - (STANCE - SHAFT_STANCE) * smooth(0.36, LEG_BOTTOM + 0.04, p.y)), 0, 0)) for p in path]
    path[0] = path[0] + Vector((0, 0.03, 0))          # tuck the top up inside the bomber hem
    seglen = [(path[i + 1] - path[i]).length for i in range(len(path) - 1)]
    L = sum(seglen)
    pts, radii = [], []
    # denser rings on the lower leg where the bunching rolls sit (u = 0 hip .. 1 ankle)
    def warp(u):
        return u + 0.12 * math.sin(math.pi * u) * (1 - u) * 1.6

    for i in range(n + 1):
        t = warp(i / n) * L
        j = 0
        while j < len(seglen) - 1 and t > seglen[j]:
            t -= seglen[j]
            j += 1
        p = path[j].lerp(path[j + 1], min(1.0, t / seglen[j]))
        r = leg_radius(p.y)
        pts.append(p)
        p = p + Vector((0, 0, LEG_BACK * smooth(0.9, 0.7, p.y)))
        radii.append((r, r * (1.04 + (LEG_DEPTH - 1.04) * smooth(0.29, 0.4, p.y))))
    leg = tube('leg' + s, [tuple(p) for p in pts], radii, seg=seg, cap0=True, cap1=True, part='primary', rig='leg', up=(1, 0, 0))

    # uneven, slightly diagonal folds (lower 40% of the leg), pushed out radially from the leg axis
    def axis_at(y):
        for k in range(len(pts) - 1):
            a, b = pts[k], pts[k + 1]
            if (a.y - y) * (b.y - y) <= 0 and abs(a.y - b.y) > 1e-6:
                return a.lerp(b, (y - a.y) / (b.y - a.y))
        return pts[-1] if y < pts[-1].y else pts[0]

    def fold(p):
        if p.y > 0.5 or p.y < 0.25:
            return p
        c = axis_at(p.y)
        d = Vector((p.x - c.x, 0.0, p.z - c.z))
        if d.length < 1e-5:
            return p
        th = math.atan2(d.x * sx, -d.z)
        bump = 0.0
        for (yc, amp, w, tilt, ph) in FOLDS:
            u = (p.y - yc - tilt * math.sin(th + ph + (0.7 if s == 'L' else 0.0))) / w
            bump += amp * (0.86 + 0.14 * math.cos(2 * th + ph)) * math.exp(-u * u)
        bump *= smooth(0.25, 0.28, p.y)
        return p + d.normalized() * bump
    deform(leg, fold)
    return leg


def leg_stripes(s, leg):
    """Two wide raised magenta stripes (0.056 wide, 0.036 black gap) on the front-outer quadrant of each
    leg (pair centred 35 deg forward of the outer seam), ray-cast onto the bunched cloth from the hip to
    the zip cuff so they wrap the folds; both read from the front and from the side."""
    a = Vector((shaft_x(s), CUFF_Y + 0.012, 0.0))
    b = Vector((J['hip' + s].x, J['hip' + s].y + 0.06, 0.0))
    L = (b - a).length
    sg = -1 if s == 'L' else 1
    r = 0.15
    hw = 0.028 / r
    off = (0.028 + 0.018) / r          # stripe centre offset from the pair centre
    cen = sg * math.radians(52)
    objs = []
    for k, o in enumerate((-off, off)):
        c = cen + o
        objs.append(conform_band(f'stripe{s}{k}', leg, tuple(a), tuple(b), lambda th: 0.0, lambda th: L,
                                 th0=c - hw, th1=c + hw, nu=1, nv=18, offset=0.004, thick=0.008, part='secondary', rig='leg',
                                 closed=False))
    return objs


def ankle_x(s):
    return J['ankle' + s].x + (-FEET_STANCE if s == 'L' else FEET_STANCE)


def shaft_x(s):
    """Boot shaft / padded rolls / trouser cuff centre: a little inside the sole (rolls stay under base cargo legs)."""
    return J['ankle' + s].x + (-SHAFT_STANCE if s == 'L' else SHAFT_STANCE)


def zip_cuff(s, teeth=32):
    """Chrome zip band round the trouser cuff (0.035 tall, a rounded 0.012 bead top and bottom) with a
    light alternating tooth row, a slider and a 0.03 x 0.05 pull tab hanging at the front centre."""
    x = shaft_x(s)
    cy = CUFF_Y
    r0 = R_CUFF + 0.006
    h = 0.023
    prof = [(r0 - 0.006, -h), (r0 + 0.011, -h * 0.5), (r0 + 0.011, h * 0.5), (r0 - 0.006, h)]
    c = Vector((x, cy, 0.0))

    def paint(p, n):
        ang = math.atan2(p.z, p.x - x) % (2 * math.pi)
        if abs(p.y - cy) < 0.008 and abs(n.y) < 0.5:
            return (CHR, 0) if int(ang / (2 * math.pi) * teeth) % 2 == 0 else ('detail3', 0)
        return (CHR, 0)
    band = lathe('zcuff' + s, c, (0, 1, 0), prof, seg=teeth, close0=False, close1=False,
                 facing='radial', part=CHR, rig='leg', paint=paint)
    dirv = Vector((0.0, 0.0, -1.0))          # front centre
    side = Vector((1.0, 0.0, 0.0))
    pc = c + dirv * (r0 + 0.015)
    slider = oell('zslide' + s, pc, (side, Vector((0, 1, 0)), dirv), (0.024, 0.02, 0.01), seg=8, rings=5, part=CHR, rig='leg')
    tc = pc + dirv * 0.007 + Vector((0, -0.042, 0))
    pull = rbox('zpull' + s, tuple(tc), (0.034, 0.056, 0.01), bevel=0.004, segs=1, part=CHR, rig='leg')
    return [band, slider, pull]


def build_bottom():
    new_scene()
    objs = [lean_pelvis()]
    for s in ('L', 'R'):
        leg = track_leg(s)
        objs.append(leg)
        objs += leg_stripes(s, leg)
        objs += zip_cuff(s)
    tri_report(objs)
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}',
                    palette={'primary': PANTS, 'secondary': MAGENTA, CHR: CHROME, 'detail3': '#e6e9ee', 'dark': '#101012'})


# ---------------------------------------------------------------------------------------------
# FEET
# ---------------------------------------------------------------------------------------------
SOLE_H = 0.098
SOLE_L, SOLE_W, SOLE_CZ = 0.55, 0.37, -0.07
ROLL_Y0, ROLL_P = 0.268, 0.068   # three padded collar rolls from ROLL_Y0, ROLL_P tall each
SOLE_GLOW = '#a3095c'            # emissive x2.4 + ACES: renders as a saturated #ff1f9e-ish neon sole


DOME = (0.17, 0.182, 0.255)    # toe dome radii x, y (~0.5 x the upper's height), z (~0.45 x the boot length)


def dome_paint(x):
    """Mirror-chrome toe dome keyed on the elevation of each ring (so bands follow the mesh rings): white
    sky cap on top, bright silver shoulders, a dark reflection low on the dome."""
    dc = dome_centre(x)

    def paint(c, n):
        return (DCH, 0)
    return paint


def dome_centre(x):
    return Vector((x, SOLE_H - 0.008, SOLE_CZ - SOLE_L / 2 + 0.03 + DOME[2]))


def toe_dome(s, x, nu=16, nv=9):
    """Polished chrome toe cap: the front half of an upper half-ellipsoid sitting on the sole, covering the
    front ~45% of the foot; its open back edge is buried in the upper."""
    rx, ry, rz = DOME
    dc = dome_centre(x)
    zc, yc = dc.z, dc.y
    verts, faces = [], []
    for j in range(nv + 1):
        el = (math.pi / 2) * j / nv
        for i in range(nu + 1):
            amax = math.pi / 2 * (1 - 0.3 * math.sin(el) ** 1.5)    # edge sweeps forward over the top
            az = -amax + 2 * amax * i / nu
            if j == nv and i > 0:
                break
            k = 1.0 - 0.075 * abs(math.sin(az)) ** 6       # tuck the cut edge at the back into the upper
            verts.append((x + rx * k * math.sin(az) * math.cos(el), yc + ry * math.sin(el), zc - rz * math.cos(az) * math.cos(el)))
    W = nu + 1
    for j in range(nv - 1):
        for i in range(nu):
            a0 = j * W + i
            faces.append((a0, a0 + 1, a0 + W + 1, a0 + W))
    top = nv * W
    for i in range(nu):
        a0 = (nv - 1) * W + i
        faces.append((a0, a0 + 1, top))
    obj = mesh_from('toecap' + s, verts, faces, part=CHR, rig='knee' + s, paint=dome_paint(x))
    me = obj.data
    c0 = Vector((x, yc, zc))
    if sum(G(p.normal).dot(G(p.center) - c0) for p in me.polygons) < 0:
        me.flip_normals()
    return obj


ROLL_T = 0.029          # padded collar roll tube radius


def high_top(s):
    """Chunky black high-top: a toe box tucked under a big chrome dome, a slim shaft ringed by three even
    padded rolls (equal tori, radii -3% per roll, one tube diameter apart), a thick glowing magenta sole."""
    x = ankle_x(s)
    objs = []
    rows = [  # y, rx, rz, centre z: toe box (under the chrome dome) -> slim shaft inside the rolls
        (SOLE_H - 0.01, 0.149, 0.248, SOLE_CZ + 0.006),
        (SOLE_H + 0.03, 0.15, 0.238, SOLE_CZ + 0.012),
        (0.16, 0.148, 0.205, -0.045),
        (0.2, 0.142, 0.16, -0.018),
        (0.235, 0.135, 0.14, -0.002),
        (ROLL_Y0 + 0.01, 0.13, 0.13, 0.0),
        (ROLL_Y0 + 6 * ROLL_T, 0.12, 0.12, 0.0),
    ]
    yt = rows[-1][0]
    xs = shaft_x(s)
    upper = loft('upper' + s, [{'c': (x + (xs - x) * smooth(0.14, 0.27, y), y, zc), 'rx': rx, 'rz': rz, 'n': 2.4 if y < 0.2 else 2.05} for (y, rx, rz, zc) in rows],
                 seg=20, cap0=False, cap1=False, part='primary', rig='knee' + s)
    # tuck the toe box inside the chrome dome so the dome's edge reads clean (no upper poking through)
    dc = dome_centre(x)

    def tuck(p):
        if p.y < dc.y - 0.004 or p.z > dc.z + 0.03:
            return p
        d = p - dc
        q = math.sqrt((d.x / DOME[0]) ** 2 + (d.y / DOME[1]) ** 2 + (d.z / DOME[2]) ** 2)
        lim = 0.92
        if q <= lim:
            return p
        w = smooth(dc.z + 0.03, dc.z, p.z) * smooth(0.27, 0.24, p.y)
        return dc + d * (1 + (lim / q - 1) * w)
    deform(upper, tuck)
    objs.append(upper)
    for k in range(3):
        R = (ROLL_OUT - ROLL_T) * (1 - 0.03 * k)
        yk = ROLL_Y0 + ROLL_T * (1 + 2 * k)
        objs.append(torus(f'roll{s}{k}', (xs, yk, 0.0), (0, 1, 0), R, ROLL_T, seg=16, tseg=6, part='primary', rig='knee' + s))
    objs.append(toe_dome(s, x))
    objs.append(lathe('open' + s, (xs, yt, 0.0), (0, 1, 0), [(0.12, 0.0), (0.0, -0.01)], seg=12, close0=False, close1=False,
                      facing='axis', part='dark', rig='knee' + s))
    # one thick solid neon-magenta sole (glow)
    rx, rz = SOLE_W / 2, SOLE_L / 2
    objs.append(loft('sole' + s, [
        {'c': (x, 0.0, SOLE_CZ), 'rx': rx - 0.018, 'rz': rz - 0.018, 'n': 2.8},
        {'c': (x, 0.022, SOLE_CZ), 'rx': rx, 'rz': rz, 'n': 2.8},
        {'c': (x, SOLE_H - 0.016, SOLE_CZ), 'rx': rx, 'rz': rz, 'n': 2.8},
        {'c': (x, SOLE_H, SOLE_CZ), 'rx': rx - 0.022, 'rz': rz - 0.022, 'n': 2.8},
    ], seg=22, cap0=True, cap1=True, part='glow', rig='knee' + s))
    return objs


def build_feet():
    new_scene()
    objs = high_top('L') + high_top('R')
    tri_report(objs)
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}',
                    palette={'primary': BLACK, CHR: CHROME, DCH: CHROME, 'dark': '#0c0c0e', 'glow': SOLE_GLOW})


if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
