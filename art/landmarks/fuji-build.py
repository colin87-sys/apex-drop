# Builds the Mount Fuji pair for APEX DROP with Blender's Python module (pip install bpy):
#   python3 art/landmarks/fuji-build.py  [MODE=backdrop|eruption OUT=path.glb]
# Both share one silhouette function, so the eruption piece reads as the same mountain.
import bpy, bmesh, math, os, random
from mathutils import Vector

MODE = os.environ.get('MODE', 'backdrop')
OUT = os.environ.get('OUT', f'fuji-{MODE}.glb')
R0, H = 2100.0, 720.0          # base radius and summit height (m): Fuji's wide, low spread
RT = 175.0                     # summit radius: Fuji's top is broad and flat
NS = 88 if MODE == 'eruption' else 80   # segments round
NR = 34 if MODE == 'eruption' else 32   # rings up the slope

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def mat(name, hexc, em=None, ems=0.0, rough=0.9):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*lin(hexc), 1); n.inputs['Roughness'].default_value = rough
    if em:
        n.inputs['Emission Color'].default_value = (*lin(em), 1); n.inputs['Emission Strength'].default_value = ems
    return m

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [
    mat('Snow lit', '#f7f2f6'),          # 0
    mat('Snow shade', '#c2c3dc'),        # 1
    mat('Slope violet', '#6c6c98'),      # 2
    mat('Slope dusk', '#4f4f78'),        # 3
    mat('Foot shadow', '#44445f'),       # 4
    mat('Warm rock', '#8a5a66'),         # 5
    mat('Ash basalt', '#2c2230'),        # 6
    mat('Lava', '#ffb040', em='#ff7a1a', ems=6.0, rough=0.5),        # 7
    mat('Lava crust', '#c03a12', em='#ff3a08', ems=1.6),             # 8
    mat('Plume glow', '#c85a3a', em='#ff4a10', ems=1.2),             # 9
    mat('Ash plume', '#5a4a5e', rough=1.0),                           # 10
]
erupt = MODE == 'eruption'

def gully(th):
    # Radial ridges and gullies: a few octaves of angular noise, fixed seeds
    return (0.55 * math.sin(11 * th + 0.7) + 0.3 * math.sin(23 * th + 2.1) + 0.15 * math.sin(41 * th + 4.0))

def surface(s, th):
    """s: 0 at the rim, 1 at the foot. Returns (r, z) of the slope (concave Fuji profile)."""
    r = RT + (R0 - RT) * s
    # straight upper cone that curves out into a long, flat skirt (from the photo)
    z = H * (1 - s) ** 1.85
    # ridges cut deeper higher up (gullies), the foot stays smooth
    amp = (1 - s) ** 0.8 * 0.03 * r + 3
    r += gully(th) * amp
    z += gully(th * 1.3 + 1) * 6 * (1 - s)
    return r, z

NOTCH = math.radians(180)       # landing notch faces the run (−y in Blender = +z in three)
bm = bmesh.new()
rings = []
for i in range(NR + 1):
    s = (i / NR) ** 1.6            # denser rings near the summit
    ring = []
    for j in range(NS):
        th = 2 * math.pi * j / NS
        r, z = surface(s, th)
        if erupt and i == 0:
            d = abs((th - NOTCH + math.pi) % (2 * math.pi) - math.pi)
            z -= 80 * max(0, 1 - d / 0.3)    # the notch in the rim you fly through
        ring.append(bm.verts.new((r * math.cos(th), r * math.sin(th), z)))
    rings.append(ring)
faces = []
KIND = bm.faces.layers.int.new('kind')     # 1 = slope face, coloured after triangulation
def quad(a, b, c, d, m):
    f = bm.faces.new((a, b, c, d)); f.material_index = m; faces.append(f); return f

random.seed(21)
STREAKS = [(random.uniform(0, 2 * math.pi), random.uniform(0.12, 0.3)) for _ in range(14)]

def classify(zc, th):
    """Material for a slope triangle at height zc and angle th."""
    h = zc / H
    # pointed streaks: sharp peaks of a few sines, so the snow runs down in tongues
    # A solid cap with an irregular lower edge, and a handful of long thin streaks down the
    # gullies (from the photo), not a regular comb
    wobble = 0.06 * math.sin(5.3 * th + 1.1) + 0.045 * math.sin(11.7 * th + 0.3) + 0.03 * math.sin(23.9 * th + 2.0)
    streak = 0.0
    for a0, ln in STREAKS:
        dd = abs((th - a0 + math.pi) % (2 * math.pi) - math.pi)
        streak = max(streak, ln * math.exp(-(dd / 0.03) ** 2))
    snowline = 0.55 - wobble - streak
    lit = math.cos(th - math.radians(200)) > -0.1   # sun from the camera's side
    dn = abs((th - NOTCH + math.pi) % (2 * math.pi) - math.pi)
    if erupt and h > 0.8 and dn < 0.3:
        m = 8                                  # the notch glows: your line through the rim
    elif erupt and h > 0.93:
        m = 6                                  # scorched lip round the active crater
    elif h > snowline:
        m = 0 if lit else 1
    elif h > 0.18:
        m = 2 if lit else 3
    else:
        m = 4
    if erupt and h > 0.25:
        # glowing lava flows down three gullies, widening as they run down
        for fl in (math.radians(150), math.radians(215), math.radians(60)):
            dd = abs((th - fl + math.pi) % (2 * math.pi) - math.pi)
            w = 0.06 + 0.07 * (1 - h)
            if dd < w:
                m = 7 if dd < w * 0.55 else 8
    return m

for i in range(NR):
    for j in range(NS):
        j2 = (j + 1) % NS
        f = quad(rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j], 2)
        f[KIND] = 1
# Summit
cen_z = H - (115 if erupt else 30)
if erupt:
    # Crater: the rim falls to a lava lake, crust rings round it
    inner = []
    for k, (fr, fz, m) in enumerate([(0.85, H - 50, 6), (0.68, H - 95, 6), (0.58, cen_z, 8)]):
        ring = []
        for j in range(NS):
            th = 2 * math.pi * j / NS
            rr = RT * fr * (1 + 0.06 * gully(th * 2))
            ring.append(bm.verts.new((rr * math.cos(th), rr * math.sin(th), fz + 8 * gully(th * 3))))
        prev = rings[0] if k == 0 else inner[-1][0]
        for j in range(NS):
            j2 = (j + 1) % NS
            quad(ring[j], ring[j2], prev[j2], prev[j], m)
        inner.append((ring, m))
    last = inner[-1][0]
    c = bm.verts.new((0, 0, cen_z + 2))
    for j in range(NS):
        f = bm.faces.new((last[j], last[(j + 1) % NS], c)); f.material_index = 7
    # Lava fountain: glowing spikes out of the lake
    random.seed(3)
    for n in range(7):
        a = random.uniform(0, 2 * math.pi); rr = random.uniform(0, RT * 0.3)
        hgt = random.uniform(60, 170)
        x, y = rr * math.cos(a), rr * math.sin(a)
        base = [bm.verts.new((x + 9 * math.cos(b), y + 9 * math.sin(b), cen_z)) for b in (0, 2.1, 4.2)]
        tip = bm.verts.new((x * 1.3, y * 1.3, cen_z + hgt))
        for q in range(3):
            f = bm.faces.new((base[q], base[(q + 1) % 3], tip)); f.material_index = 7
else:
    # Quiet summit: a shallow snow-filled crater
    ring = []
    for j in range(NS):
        th = 2 * math.pi * j / NS
        rr = RT * 0.7
        ring.append(bm.verts.new((rr * math.cos(th), rr * math.sin(th), H - 12 + 4 * gully(th * 2))))
    for j in range(NS):
        j2 = (j + 1) % NS
        quad(ring[j], ring[j2], rings[0][j2], rings[0][j], 1)
    c = bm.verts.new((0, 0, H - 22))
    for j in range(NS):
        f = bm.faces.new((ring[j], ring[(j + 1) % NS], c)); f.material_index = 0
pb = bmesh.new()
if erupt:
    # Ash plume: tumbling puffs that rise and spread, glowing from below, so the eruption reads
    # from the far horizon; built from icospheres
    random.seed(5)
    for n in range(26):
        k = n / 25
        zc = cen_z + 120 + k * 1300
        rad = 70 + k * 330
        off = k * 260
        for q in range(2 if k < 0.3 else 3):
            a = random.uniform(0, 2 * math.pi)
            x = off + math.cos(a) * rad * 0.4
            y = math.sin(a) * rad * 0.4
            res = bmesh.ops.create_icosphere(pb, subdivisions=1, radius=rad * random.uniform(0.6, 0.9))
            for v in res['verts']:
                v.co = Vector((v.co.x * 1.1 + x, v.co.y * 1.1 + y, v.co.z * 0.8 + zc))
            fs = {f for v in res['verts'] for f in v.link_faces}
            for f in fs: f.material_index = 9 if k < 0.12 else 10
# Foothills: a broken ring of low ridges in front of the base, like the reference painting
random.seed(11)
for n in range(0 if erupt else 16):
    a = 2 * math.pi * n / 16 + random.uniform(-0.1, 0.1)
    d = R0 * random.uniform(1.05, 1.45)
    w, hgt = random.uniform(300, 520), random.uniform(55, 120)
    cx, cy = d * math.cos(a), d * math.sin(a)
    tx, ty = -math.sin(a), math.cos(a)
    pts = []
    for k in range(7):
        u = (k / 6 - 0.5) * 2
        zz = hgt * (1 - abs(u)) ** 1.3 * (0.8 + 0.2 * math.sin(k * 2.3 + n))
        pts.append(bm.verts.new((cx + tx * u * w + math.cos(a) * 40, cy + ty * u * w + math.sin(a) * 40, zz)))
    back = [bm.verts.new((p.co.x - math.cos(a) * 160, p.co.y - math.sin(a) * 160, 0)) for p in pts]
    front = [bm.verts.new((p.co.x + math.cos(a) * 160, p.co.y + math.sin(a) * 160, 0)) for p in pts]
    for k in range(6):
        for row, m in ((front, 5 if k % 3 == 0 else 3), (back, 4)):
            f = bm.faces.new((row[k], row[k + 1], pts[k + 1], pts[k]) if row is front else (pts[k], pts[k + 1], row[k + 1], row[k]))
            f.material_index = m
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bmesh.ops.triangulate(bm, faces=bm.faces)
# Colour the slope per triangle: diagonal edges turn the snow line into tapered tongues
for f in bm.faces:
    if f[KIND] == 1:
        c = f.calc_center_median()
        f.material_index = classify(c.z, math.atan2(c.y, c.x) % (2 * math.pi))
me = bpy.data.meshes.new('Fuji'); bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth = False
o = bpy.data.objects.new('Fuji ' + MODE, me)
bpy.context.scene.collection.objects.link(o)
for m in MATS: me.materials.append(m)
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.material_slot_remove_unused()
if len(pb.faces):
    pm = bpy.data.meshes.new('Plume'); pb.to_mesh(pm)
    for p in pm.polygons: p.use_smooth = False
    po = bpy.data.objects.new('Plume', pm); bpy.context.scene.collection.objects.link(po)
    for m in MATS: pm.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = po; po.select_set(True)
    bpy.ops.object.material_slot_remove_unused()
    print('PLUME TRIS', len(pm.polygons))
pb.free()
print('TRIS', len(me.polygons), 'MATS', len(o.material_slots))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_normals=False, export_apply=True)
