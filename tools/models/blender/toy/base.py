"""Style-lock base pieces: helmet base (with visor screen), hoodie, cargo pants, boots.

Run:  ~/.apex-bpy/bin/python tools/models/blender/toy/base.py [head|top|bottom|feet ...]
Writes public/assets/toy/toy_<slot>_base*.glb
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')


# ---------------------------------------------------------------------------------------------
# HELMET BASE
# ---------------------------------------------------------------------------------------------
HC = J['head']  # helmet centre (game)
HR = (0.25, 0.25, 0.265)


def helmet_point(az, el, grow=0.0):
    """Point on the helmet ellipsoid. az 0 = front (-Z), + toward rider's right (+X); el up."""
    x = math.sin(az) * math.cos(el)
    y = math.sin(el)
    z = -math.cos(az) * math.cos(el)
    return Vector((HC.x + x * (HR[0] + grow), HC.y + y * (HR[1] + grow), HC.z + z * (HR[2] + grow)))


def visor_patch(name, grow, az_half=0.98, el_lo=-0.42, el_hi=0.3, nu=16, nv=10, sq=4.0, shrink=1.0, uv=False, **kw):
    """Rounded-rectangle patch on the helmet front (superellipse outline)."""
    verts, faces, uvs = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u = i / nu * 2 - 1
            v = j / nv * 2 - 1
            # squash the square grid into a superellipse disc
            r = max(abs(u), abs(v))
            if r > 0:
                k = (abs(u) ** sq + abs(v) ** sq) ** (1 / sq)
                s = r / k
                uu, vv = u * s, v * s
            else:
                uu, vv = 0.0, 0.0
            az = uu * az_half * shrink
            el = (el_lo + el_hi) / 2 + vv * (el_hi - el_lo) / 2 * shrink
            verts.append(tuple(helmet_point(az, el, grow)))
            uvs.append(((uu + 1) / 2, (vv + 1) / 2))
    W = nu + 1
    for j in range(nv):
        for i in range(nu):
            a = j * W + i
            faces.append((a, a + W, a + W + 1, a + 1))
    obj = mesh_from(name, verts, faces, **kw)
    fix_normals(obj)
    # make sure normals face outward (front)
    me = obj.data
    if G(me.polygons[len(me.polygons) // 2].normal).z > 0:
        me.flip_normals()
    if uv:
        lay = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                lay.data[li].uv = uvs[vi]
    return obj


def build_head():
    new_scene()
    objs = []
    shell = ellipsoid('shell', HC, HR, seg=24, rings=14, part='primary', rig='head',
                      paint=lambda c, n: ('secondary', 0) if c.y < HC.y - 0.12 else None)
    subsurf(shell, 1)
    objs.append(shell)
    # visor glass (dark, glossy) slightly proud of the shell, with a trim rim
    visor = visor_patch('visor', 0.012, part='visor', rig='head')
    solidify(visor, 0.012)
    objs.append(visor)
    rim_pts = []
    for i in range(48):
        a = 2 * math.pi * i / 48
        u, v = math.cos(a), math.sin(a)
        k = (abs(u) ** 4 + abs(v) ** 4) ** 0.25
        u, v = u / k, v / k
        rim_pts.append(helmet_point(u * 0.98 * 1.02, -0.06 + v * 0.36 * 1.03, 0.014))
    rim_pts.append(rim_pts[0])
    rim = tube('rim', rim_pts, [0.012] * len(rim_pts), seg=8, cap0=False, cap1=False, part='trim', rig='head')
    objs.append(rim)
    # headphone ear cups
    for s in (-1, 1):
        cup = cylinder(f'cup{s}', (s * (HR[0] + 0.012), HC.y - 0.02, HC.z + 0.01), 0.085, 0.07, seg=20, axis='x', part='robot', rig='head')
        b = cup.modifiers.new('bevel', 'BEVEL'); b.width = 0.018; b.segments = 3; b.limit_method = 'ANGLE'
        cup['_smooth_after'] = 1
        objs.append(cup)
        pad = cylinder(f'cupcap{s}', (s * (HR[0] + 0.05), HC.y - 0.02, HC.z + 0.01), 0.055, 0.02, seg=20, axis='x', part='trim', rig='head')
        b = pad.modifiers.new('bevel', 'BEVEL'); b.width = 0.008; b.segments = 2; b.limit_method = 'ANGLE'
        pad['_smooth_after'] = 1
        objs.append(pad)
    # neck ring + neck
    neck = cylinder('neck', (0, J['neck'].y + 0.02, 0.0), 0.065, 0.11, seg=16, part='robot', rig='head', paint=None)
    objs.append(neck)
    ring = tube('ring', [(0.11 * math.cos(a), J['neck'].y + 0.06, 0.11 * math.sin(a) * 0.95) for a in [2 * math.pi * i / 24 for i in range(25)]],
                [0.026] * 25, seg=8, cap0=False, cap1=False, part='trim', rig='head')
    objs.append(ring)
    # visor screen (eyes drawn by the runtime), uv 0..1 across the face
    screen = visor_patch('screen_src', 0.026, uv=True, shrink=0.9, nu=12, nv=8, part='visor', rig='head')
    return finalize(objs, os.path.join(OUT, 'toy_head_base.glb'), screen=screen, name='toy_head_base',
                    palette={'primary': '#d8dde6', 'secondary': '#b9c0cc', 'trim': '#2a2d36', 'robot': '#8d96a6', 'visor': '#0b0f16', 'glow': '#4ef2ff'},
                    extras={'toyScreen': {'eyes': 'dot', 'colour': '#4ef2ff'}})


# ---------------------------------------------------------------------------------------------
# HOODIE
# ---------------------------------------------------------------------------------------------
def sleeve_path(s, ext=0.015):
    sh, el, wr = J['shoulder' + s], J['elbow' + s], J['wrist' + s]
    inward = Vector((0.06 if s == 'L' else -0.06, 0.02, 0))
    return [sh + inward, sh.lerp(el, 0.5), el, el.lerp(wr, 0.5), wr + (wr - el).normalized() * ext]


def glove(s):
    """Chunky 3-finger glove at the hand, built along the forearm direction."""
    objs = []
    d = (J['wrist' + s] - J['elbow' + s]).normalized()
    out = Vector((-1 if s == 'L' else 1, 0, 0))
    side = d.cross(Vector((0, 0, 1))).normalized()
    if side.dot(out) < 0:
        side = -side
    fwd = Vector((0, 0, -1))
    w = J['wrist' + s]
    palm_c = w + d * 0.055
    palm = ellipsoid(f'palm{s}', tuple(palm_c), (0.066, 0.062, 0.058), seg=12, rings=8, part='dark', rig='hand')
    deform(palm, lambda p, c=palm_c, d=d: c + (p - c) - d * (p - c).dot(d) * 0.0 + Vector((0, 0, 0)))
    objs.append(palm)
    for k, off in enumerate((-0.034, 0.0, 0.034)):
        base = palm_c + d * 0.045 + fwd * off
        tip = base + d * 0.06
        f = tube(f'finger{s}{k}', [tuple(base), tuple(base.lerp(tip, 0.5)), tuple(tip)], [0.024, 0.026, 0.021], seg=8, part='dark', rig='hand')
        objs.append(f)
    th_base = palm_c + fwd * -0.0 + fwd * 0.04 - side * 0.0
    th = tube(f'thumb{s}', [tuple(palm_c + fwd * 0.04), tuple(palm_c + fwd * 0.075 + d * 0.03)], [0.024, 0.02], seg=8, part='dark', rig='hand')
    objs.append(th)
    cuff = tube(f'gcuff{s}', [tuple(w - d * 0.01), tuple(w + d * 0.03)], [0.068, 0.064], seg=14, part='trim', rig='hand')
    objs.append(cuff)
    return objs


def build_top():
    new_scene()
    objs = []
    hem = 0.86
    torso = loft('torso', [
        {'c': (0, hem, 0.0), 'rx': 0.205, 'rz': 0.14, 'n': 2.4},
        {'c': (0, hem + 0.06, 0.0), 'rx': 0.2, 'rz': 0.138, 'n': 2.4},
        {'c': (0, 1.02, 0.0), 'rx': 0.19, 'rz': 0.135, 'n': 2.4},
        {'c': (0, 1.16, 0.005), 'rx': 0.2, 'rz': 0.14, 'n': 2.4},
        {'c': (0, 1.27, 0.01), 'rx': 0.21, 'rz': 0.13, 'n': 2.6},
        {'c': (0, 1.33, 0.015), 'rx': 0.15, 'rz': 0.11, 'n': 2.2},
        {'c': (0, 1.37, 0.015), 'rx': 0.095, 'rz': 0.085, 'n': 2.0},
    ], seg=24, cap0=True, cap1=False, part='primary', rig='torso',
        paint=lambda c, n: ('primary', -1) if c.y < 0.91 else None)
    subsurf(torso, 1)
    objs.append(torso)
    # hem band
    band = loft('hemband', [{'c': (0, hem - 0.015, 0.0), 'rx': 0.212, 'rz': 0.146, 'n': 2.4}, {'c': (0, hem + 0.045, 0.0), 'rx': 0.21, 'rz': 0.145, 'n': 2.4}],
                seg=20, cap0=False, cap1=False, part='primary', shade=-1, rig='torso')
    solidify(band, 0.012); subsurf(band, 1)
    objs.append(band)
    # bunched hood behind the neck
    hood = loft('hood', [
        {'c': (0, 1.3, 0.07), 'rx': 0.13, 'rz': 0.09},
        {'c': (0, 1.38, 0.09), 'rx': 0.15, 'rz': 0.1},
        {'c': (0, 1.44, 0.1), 'rx': 0.13, 'rz': 0.085},
    ], seg=16, part='primary', shade=-1, rig='torso')
    deform(hood, lambda p: Vector((p.x, p.y, max(p.z, 0.02 + (0.12 - abs(p.x)) * 0.2))))
    subsurf(hood, 1)
    objs.append(hood)
    # kangaroo pocket
    pocket = rbox('pocket', (0, 0.96, -0.142), (0.24, 0.12, 0.03), bevel=0.012, segs=2, part='primary', shade=1, rig='torso')
    deform(pocket, lambda p: Vector((p.x, p.y, p.z + (p.x * p.x) * 1.6)))
    objs.append(pocket)
    # drawstrings
    for s in (-1, 1):
        ds = tube(f'string{s}', [(s * 0.035, 1.34, -0.115), (s * 0.04, 1.26, -0.142), (s * 0.042, 1.19, -0.15)], [0.007, 0.007, 0.007], seg=6, part='white', rig='torso')
        objs.append(ds)
        tip = ellipsoid(f'aglet{s}', (s * 0.042, 1.18, -0.15), 0.011, seg=8, rings=6, part='trim', rig='torso')
        objs.append(tip)
    # sleeves (puffy, bunched cuff)
    for s in ('L', 'R'):
        path = sleeve_path(s)
        sl = tube('sleeve' + s, [tuple(p) for p in path], [0.085, 0.08, 0.075, 0.074, 0.07], seg=14, cap0=True, cap1=False, part='primary', rig='arm')
        subsurf(sl, 1)
        objs.append(sl)
        wr, el = J['wrist' + s], J['elbow' + s]
        d = (wr - el).normalized()
        cuff = tube('cuff' + s, [tuple(wr - d * 0.035), tuple(wr + d * 0.012)], [0.079, 0.075], seg=14, cap0=False, cap1=True, part='primary', shade=-1, rig='arm')
        subsurf(cuff, 1)
        objs.append(cuff)
        objs += glove(s)
    return finalize(objs, os.path.join(OUT, 'toy_top_hoodie.glb'), name='toy_top_hoodie',
                    palette={'primary': '#4f6be0', 'white': '#f1e9dc', 'trim': '#1c1f27', 'dark': '#20232b'})


# ---------------------------------------------------------------------------------------------
# CARGO PANTS
# ---------------------------------------------------------------------------------------------
def build_bottom():
    new_scene()
    objs = []
    pelvis = loft('pelvis', [
        {'c': (0, 0.74, 0.0), 'rx': 0.19, 'rz': 0.125, 'n': 2.3},
        {'c': (0, 0.84, 0.0), 'rx': 0.185, 'rz': 0.128, 'n': 2.3},
        {'c': (0, 0.95, 0.0), 'rx': 0.178, 'rz': 0.122, 'n': 2.3},
    ], seg=20, cap0=True, cap1=True, part='primary', rig='pelvis')
    subsurf(pelvis, 1)
    objs.append(pelvis)
    for s in ('L', 'R'):
        hip, knee, ank = J['hip' + s], J['knee' + s], J['ankle' + s]
        sx = -1 if s == 'L' else 1
        top = hip + Vector((sx * 0.01, 0.02, 0))
        path = [top, top.lerp(knee, 0.5), knee, knee.lerp(ank, 0.45), ank + Vector((0, 0.08, 0)), ank + Vector((0, 0.035, 0))]
        leg = tube('leg' + s, [tuple(p) for p in path], [(0.1, 0.1), (0.098, 0.1), (0.094, 0.096), (0.09, 0.092), (0.085, 0.088), (0.088, 0.09)],
                   seg=14, cap0=True, cap1=True, part='primary', rig='leg', up=(1, 0, 0))
        subsurf(leg, 1)
        objs.append(leg)
        # bunched cuff
        cuff = tube('pcuff' + s, [tuple(ank + Vector((0, 0.1, 0))), tuple(ank + Vector((0, 0.04, 0)))], [(0.094, 0.096), (0.092, 0.094)],
                    seg=14, cap0=False, cap1=True, part='primary', shade=-1, rig='leg', up=(1, 0, 0))
        subsurf(cuff, 1)
        objs.append(cuff)
        # cargo pocket on the outer thigh
        pc = knee.lerp(hip, 0.38) + Vector((sx * 0.092, 0, 0.0))
        pk = rbox('cargo' + s, tuple(pc), (0.035, 0.12, 0.11), bevel=0.012, segs=2, part='primary', shade=1, rig='leg')
        objs.append(pk)
        flap = rbox('flap' + s, tuple(pc + Vector((sx * 0.004, 0.06, 0))), (0.04, 0.03, 0.115), bevel=0.01, segs=2, part='primary', shade=-1, rig='leg')
        objs.append(flap)
    belt = loft('belt', [{'c': (0, 0.925, 0.0), 'rx': 0.183, 'rz': 0.127, 'n': 2.3}, {'c': (0, 0.965, 0.0), 'rx': 0.181, 'rz': 0.125, 'n': 2.3}],
                seg=20, cap0=False, cap1=False, part='trim', rig='pelvis')
    solidify(belt, 0.01)
    objs.append(belt)
    return finalize(objs, os.path.join(OUT, 'toy_bottom_cargo.glb'), name='toy_bottom_cargo',
                    palette={'primary': '#3f5a3a', 'trim': '#1c1f27'})


# ---------------------------------------------------------------------------------------------
# BOOTS
# ---------------------------------------------------------------------------------------------
def build_feet():
    new_scene()
    objs = []
    for s in ('L', 'R'):
        ank = J['ankle' + s]
        x = ank.x
        sole = rbox('sole' + s, (x, 0.034, -0.05), (0.155, 0.068, 0.315), bevel=0.026, segs=3, part='sole', rig='foot',
                    paint=lambda c, n: ('white', 0) if c.y > 0.03 and abs(n.y) < 0.7 else None)
        objs.append(sole)
        upper = loft('upper' + s, [
            {'c': (x, 0.06, -0.045), 'rx': 0.072, 'rz': 0.145, 'n': 2.2},
            {'c': (x, 0.11, -0.035), 'rx': 0.07, 'rz': 0.13, 'n': 2.2},
            {'c': (x, 0.145, 0.0), 'rx': 0.064, 'rz': 0.092, 'n': 2.2},
            {'c': (x, 0.185, 0.015), 'rx': 0.066, 'rz': 0.076, 'n': 2.0},
        ], seg=16, cap0=False, cap1=True, part='primary', rig='foot')
        deform(upper, lambda p, x=x: Vector((p.x, p.y - max(0.0, -(p.z + 0.05)) * 0.35 * max(0.0, p.y - 0.06), p.z)))
        subsurf(upper, 1)
        objs.append(upper)
        toe = ellipsoid('toe' + s, (x, 0.085, -0.14), (0.072, 0.05, 0.068), seg=12, rings=8, part='secondary', rig='foot')
        objs.append(toe)
        collar = tube('collar' + s, [(x, 0.175, 0.016), (x, 0.215, 0.02)], [(0.074, 0.082), (0.072, 0.08)], seg=14, cap0=False, cap1=True,
                      part='secondary', rig='foot', up=(1, 0, 0))
        subsurf(collar, 1)
        objs.append(collar)
        for k in range(3):
            lace = rbox(f'lace{s}{k}', (x, 0.11 + k * 0.025, -0.085 + k * 0.03), (0.07, 0.012, 0.02), bevel=0.005, segs=1, part='white', rig='foot')
            objs.append(lace)
    return finalize(objs, os.path.join(OUT, 'toy_feet_boots.glb'), name='toy_feet_boots',
                    palette={'primary': '#2a2c33', 'secondary': '#d74f19', 'white': '#f1e9dc', 'sole': '#f1e9dc'})


if __name__ == '__main__':
    which = sys.argv[1:] or ['head', 'top', 'bottom', 'feet']
    for w in which:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
