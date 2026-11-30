# Builds the BROADSIDE galleon pair for APEX DROP's Rim arena with Blender's Python module
# (pip install bpy):
#   python3 art/landmarks/galleon-build.py  [DIR=public/assets/landmarks]
# Writes galleon.glb (the ship, wedged across the canyon) and galleon-stern.glb (its broken-off
# stern castle, lying on the landing: LEGEND's perch). Fully procedural, flat materials, no
# textures, exported without normals.
#
# galleon.glb frame (glTF, y up): the keel runs along x (bow at +x), the beam along z, the main
# deck at y = 0. The stern is broken off at x = -42 (jagged planks), so the hull ends there.
#   Fore mast at x = +22 and mizzen mast at x = -22, both MAST = 42 tall above the deck. Their
#   yards are at 0.62 (lower yard) and 0.80 (upper yard) of the mast, the masthead truck at 1.0.
#   The main mast at x = 0 is snapped off at 0.40 with the crow's nest on the stump (top at 0.43),
#   so it stays well under the lowest flight (the camera trails 9 m behind the rider).
#   src/render/boss/landmarks/galleon.js fits these levels to the tier arcs (the height gauge).
# galleon-stern.glb frame: the quarterdeck's top is the plane y = 0, 26 wide (x from -13 to 13)
# and 24 long (z from -12 to 12, the broken edge at z = +12 faces the rider); the castle hangs
# 10 below it. Code scales it to the perch deck.
import bpy, bmesh, math, os, random
from mathutils import Vector

DIR = os.environ.get('DIR', 'public/assets/landmarks')
MAST = 42.0
LEVELS = (0.62, 0.80, 1.0)
random.seed(3)

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def mat(name, hexc, em=None, ems=0.0, rough=0.85):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*lin(hexc), 1); n.inputs['Roughness'].default_value = rough
    if em:
        n.inputs['Emission Color'].default_value = (*lin(em), 1); n.inputs['Emission Strength'].default_value = ems
    return m

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return [
        mat('Hull', '#5a3420'),           # 0 dark timber
        mat('Hull trim', '#c8a040'),      # 1 gilt trim
        mat('Deck', '#9a7448'),           # 2 deck planks
        mat('Mast', '#6e4a2c'),           # 3 masts and yards
        mat('Sail', '#1c1a20'),           # 4 torn black sails
        mat('Port', '#120c0a'),           # 5 gun ports and broken timber ends
        mat('Iron', '#26262a', rough=0.5),# 6 cannons
        mat('Lantern', '#ffc060', em='#ff8a20', ems=3.0),  # 7 stern windows and lanterns
        mat('Flag', '#e0203c'),           # 8 the pennant
        mat('Skull', '#f2ead8'),          # 9 the skull on the flag and sail
    ]

def export(bm, name, mats, path):
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = False
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.material_slot_remove_unused()
    print(name, 'TRIS', len(me.polygons))
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_normals=False, export_apply=True)
    print(name, 'SIZE', os.path.getsize(path))

def box(bm, c, s, mi, rz=0.0):
    r = bmesh.ops.create_cube(bm, size=1)
    for v in r['verts']:
        p = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
        if rz: p = Vector((p.x * math.cos(rz) - p.y * math.sin(rz), p.x * math.sin(rz) + p.y * math.cos(rz), p.z))
        v.co = p + Vector(c)
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mi

def cyl(bm, a, b, r0, r1, mi, seg=6):
    a, b = Vector(a), Vector(b)
    ax = (b - a).normalized()
    up = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    u = ax.cross(up).normalized(); v = ax.cross(u).normalized()
    ra = [bm.verts.new(a + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r0) for k in range(seg)]
    rb = [bm.verts.new(b + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r1) for k in range(seg)]
    for k in range(seg):
        bm.faces.new((ra[k], ra[(k + 1) % seg], rb[(k + 1) % seg], rb[k])).material_index = mi
    bm.faces.new(list(reversed(ra))).material_index = mi
    bm.faces.new(rb).material_index = mi

def torn_sail(bm, x, z0, z1, ytop, ybot, mi, seed):
    """A sail hanging in the plane x = const from a yard, its foot torn into a jagged edge."""
    rnd = random.Random(seed)
    N = 8
    top = [bm.verts.new((x, z0 + (z1 - z0) * k / N, ytop)) for k in range(N + 1)]
    bot = []
    for k in range(N + 1):
        tear = rnd.uniform(0.0, 0.45) if 0 < k < N else rnd.uniform(0.0, 0.15)
        billow = 1.2 * math.sin(math.pi * k / N)
        bot.append(bm.verts.new((x + billow, z0 + (z1 - z0) * k / N, ybot + (ytop - ybot) * tear)))
    for k in range(N):
        if rnd.random() < 0.12: continue      # a hole shot through it
        bm.faces.new((top[k], top[k + 1], bot[k + 1], bot[k])).material_index = mi

# ---------- the ship ----------
mats = reset()
bm = bmesh.new()
L0, L1 = -42.0, 46.0       # broken stern to the bow
DEPTH = 13.0
def beam(x):
    """Half-beam at the deck along the keel: full amidships, pointed at the bow."""
    k = (x - L0) / (L1 - L0)
    return 9.5 * (1 - max(0.0, (k - 0.6) / 0.4) ** 1.8) + 0.3
NX = 16
secs = []
for i in range(NX + 1):
    x = L0 + (L1 - L0) * i / NX
    b = beam(x)
    sheer = 1.5 * ((x / 46) ** 2)            # the deck line rises toward bow
    # a U section: deck edge, tumblehome bulge, the turn of the bilge, the keel
    pts = [(b * 0.92, 2.5 + sheer), (b * 1.05, -2.0), (b * 0.95, -7.0), (b * 0.55, -11.0), (0.0, -DEPTH)]
    ring = [bm.verts.new((x, z, y)) for (z, y) in pts] + [bm.verts.new((x, -z, y)) for (z, y) in reversed(pts[:-1])]
    secs.append(ring)
n = len(secs[0])
for i in range(NX):
    for k in range(n - 1):
        f = bm.faces.new((secs[i][k], secs[i + 1][k], secs[i + 1][k + 1], secs[i][k + 1]))
        f.material_index = 1 if k in (0, n - 2) else 0
    # bulwark top: close across between the two deck edges
bm.faces.new(list(reversed(secs[0]))).material_index = 5   # the broken stern face, dark
bm.faces.new(secs[-1]).material_index = 0
# deck planking (y = 0) and the bulwark rails
box(bm, ((L0 + L1) / 2 - 2, 0, -0.3), (L1 - L0 - 4, 17, 0.6), 2)
for sz in (-1, 1):
    for i in range(NX):
        x = L0 + (L1 - L0) * (i + 0.5) / NX
        box(bm, (x, sz * beam(x) * 0.92, 1.6), ((L1 - L0) / NX * 0.98, 0.5, 1.4), 1)
# jagged broken planks at the stern
for k in range(9):
    z = -8 + k * 2
    box(bm, (L0 - random.uniform(0.5, 3.5), z, random.uniform(-9, 1.5)), (random.uniform(2, 5), 1.6, 0.6), 5, rz=random.uniform(-0.6, 0.6))
# gun ports and cannons, both sides
for sz in (-1, 1):
    for i in range(9):
        x = -34 + i * 8
        b = beam(x)
        box(bm, (x, sz * (b * 1.05 + 0.05), -3.6), (2.4, 0.3, 2.0), 5)
        cyl(bm, (x, sz * b * 1.0, -3.6), (x, sz * (b * 1.05 + 2.6), -3.6), 0.55, 0.45, 6)
# bowsprit and figurehead block
cyl(bm, (L1 - 2, 0, 2.5), (L1 + 18, 0, 10), 0.9, 0.4, 3)
# the forecastle
box(bm, (L1 - 13, 0, 2.2), (14, 13, 4.4), 0)
box(bm, (L1 - 13, 0, 4.6), (14.4, 13.4, 0.4), 1)
# masts
for mx, h in ((22.0, MAST), (-22.0, MAST)):
    cyl(bm, (mx, 0, 0), (mx, 0, h), 0.9, 0.45, 3)
    for lv, span in ((LEVELS[0], 15.0), (LEVELS[1], 11.0)):
        y = h * lv
        cyl(bm, (mx, -span, y), (mx, span, y), 0.35, 0.35, 3)
        # the sail under each yard, torn
        top = y - 0.4
        bot = y - (h * (LEVELS[0] - 0.25) if lv == LEVELS[0] else h * (LEVELS[1] - LEVELS[0]) - 1.2)
        torn_sail(bm, mx + 0.6, -span * 0.95, span * 0.95, top, bot, 4, int(mx * 10 + lv * 100))
    # top: the truck and a pennant
    box(bm, (mx, 0, h + 0.5), (1.6, 1.6, 1.0), 1)
    box(bm, (mx - 3.5, 0, h - 1.4), (6.0, 0.15, 2.6), 8)
# the snapped main mast with the crow's nest on the stump
cyl(bm, (0, 0, 0), (0, 0, MAST * 0.40), 1.1, 0.8, 3)
for k in range(5):
    a = 2 * math.pi * k / 5
    cyl(bm, (0, 0, MAST * 0.40), (math.cos(a) * 0.5, math.sin(a) * 0.5, MAST * 0.40 + random.uniform(0.6, 1.4)), 0.4, 0.05, 5, seg=4)
cyl(bm, (0, 0, MAST * 0.35), (0, 0, MAST * 0.425), 2.6, 2.8, 0, seg=8)       # the nest
cyl(bm, (0, 0, MAST * 0.425), (0, 0, MAST * 0.43), 2.9, 2.9, 1, seg=8)
# the broken top mast and its yard lie across the deck, a black flag with a skull
cyl(bm, (-6, -7, 1.5), (14, 6, 3.5), 0.6, 0.4, 3)
box(bm, (-14, -3.5, 4.0), (0.2, 7.0, 5.0), 4)
box(bm, (-14.15, -3.5, 4.3), (0.1, 2.4, 2.4), 9)
# lanterns along the rails
for x in (-36, -12, 12, 34):
    for sz in (-1, 1):
        box(bm, (x, sz * beam(x) * 0.92, 3.2), (0.9, 0.9, 1.2), 7)
export(bm, 'Galleon', mats, os.path.join(DIR, 'galleon.glb'))

# ---------- the broken stern castle (the perch) ----------
mats = reset()
bm = bmesh.new()
W, LEN = 26.0, 24.0
# the quarterdeck: top face at y = 0 (Blender z), planks, gilt edges
box(bm, (0, 0, -0.4), (W, LEN, 0.8), 2)
for sx in (-1, 1):
    box(bm, (sx * (W / 2 - 0.4), 0, 0.5), (0.8, LEN, 1.0), 1)
# the castle hull under it: dark timber, tapering, with glowing stern windows on the back (+y,
# away from the rider) and the sides
secs = []
for i, zz in enumerate((-0.8, -4.0, -7.5, -10.0)):
    k = 1 - 0.1 * i
    secs.append([bm.verts.new(p) for p in ((-W / 2 * k, -LEN / 2, zz), (W / 2 * k, -LEN / 2, zz), (W / 2 * k, LEN / 2, zz), (-W / 2 * k, LEN / 2, zz))])
for i in range(3):
    for k in range(4):
        bm.faces.new((secs[i][k], secs[i][(k + 1) % 4], secs[i + 1][(k + 1) % 4], secs[i + 1][k])).material_index = 0
bm.faces.new(list(reversed(secs[-1]))).material_index = 0
for i in range(5):
    x = -10 + i * 5
    box(bm, (x, LEN / 2 + 0.1, -4.5), (2.6, 0.3, 3.0), 7)
for sx in (-1, 1):
    for i in range(3):
        box(bm, (sx * (W / 2 * 0.92 + 0.1), -6 + i * 6, -4.5), (0.3, 2.4, 2.4), 7)
# the broken front edge (toward the rider): splintered planks hanging down, dark
for k in range(12):
    x = -12 + k * 2.2
    box(bm, (x, -LEN / 2 - random.uniform(0.2, 1.6), -random.uniform(1.0, 6.0)), (1.4, 0.6, random.uniform(3, 8)), 5, rz=random.uniform(-0.2, 0.2))
# the stern lantern pair and a gilt taffrail at the back
for sx in (-1, 1):
    cyl(bm, (sx * 9, LEN / 2 - 1, 0), (sx * 9, LEN / 2 - 1, 4.5), 0.25, 0.25, 6)
    box(bm, (sx * 9, LEN / 2 - 1, 5.2), (1.4, 1.4, 1.8), 7)
box(bm, (0, LEN / 2 - 0.3, 1.0), (W, 0.5, 2.0), 1)
export(bm, 'GalleonStern', mats, os.path.join(DIR, 'galleon-stern.glb'))
