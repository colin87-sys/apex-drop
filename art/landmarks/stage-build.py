# Builds THE DROP's festival main stage for APEX DROP with Blender's Python module (pip install bpy):
#   python3 art/landmarks/stage-build.py  [OUT=public/assets/landmarks/stage.glb]
# Fully procedural. Blender axes: +Y is the stage FRONT (the crowd and the landing), -Y the back
# (scaffold and cables, the side the run-in sees), Z up, ground at z = 0. The roof's crown is the
# model's highest point, on x = 0 (the flight line), so the game scales the model to the hero top.
# Exported without normals, a few flat materials, no textures (see TORII-TEMPLATE section 3).
import bpy, bmesh, math, os
from mathutils import Matrix, Vector

OUT = os.environ.get('OUT', 'public/assets/landmarks/stage.glb')
W = 64.0      # clear span between the towers (m)
D = 26.0      # stage depth, back wall to front edge
HT = 39.0     # tower and roof-eave height
HC = 46.0     # roof crown (the hero top)
TW = 5.0      # tower footprint

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def mat(name, hexc, em=None, ems=0.0, rough=0.8, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*lin(hexc), 1); n.inputs['Roughness'].default_value = rough
    n.inputs['Metallic'].default_value = metal
    if em:
        n.inputs['Emission Color'].default_value = (*lin(em), 1); n.inputs['Emission Strength'].default_value = ems
    return m

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [
    mat('Truss', '#9a9aa8', rough=0.5, metal=0.6),            # 0 silver truss
    mat('Steel dark', '#2b2a33', rough=0.7),                  # 1 deck, posts, back frame
    mat('Black cloth', '#131218', rough=1.0),                 # 2 back wall, skirts
    mat('Roof skin', '#e9e6f2', rough=0.9),                   # 3 roof membrane (lit by the sunset)
    mat('Speaker', '#1b1a20', rough=0.6),                     # 4 line arrays, subs
    mat('LED magenta', '#ff3b8d', em='#ff3b8d', ems=3.0),     # 5 screens
    mat('LED cyan', '#3dd6ff', em='#3dd6ff', ems=3.0),        # 6 screens, roof edge strip
    mat('Lamp', '#ffe2a0', em='#ffd27a', ems=5.0),            # 7 work lights, par cans
    mat('Roof underside', '#3a3448', rough=1.0),              # 8 roof inner face
    mat('Scrim', '#4a3f5e', rough=1.0),                       # 9 printed scrim on the back scaffold
    mat('Banner', '#ff8a2a', em='#ff6a1a', ems=1.2),          # 10 the headliner banner across the back
]
TRUSS, STEEL, CLOTH, SKIN, SPK, LEDM, LEDC, LAMP, UNDER, SCRIM, BANNER = range(11)
bm = bmesh.new()

def box(c, s, m, rx=0.0, rz=0.0):
    """Axis box centred at c, size s, rotated rx about X then rz about Z (radians)."""
    res = bmesh.ops.create_cube(bm, size=1.0)
    M = Matrix.Translation(Vector(c)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((*s, 1))
    bmesh.ops.transform(bm, matrix=M, verts=res['verts'])
    for f in {f for v in res['verts'] for f in v.link_faces}: f.material_index = m

def beam(a, b, w, m):
    """A square member from a to b, w thick."""
    a, b = Vector(a), Vector(b)
    d = b - a
    L = d.length
    res = bmesh.ops.create_cube(bm, size=1.0)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    M = Matrix.Translation((a + b) / 2) @ rot @ Matrix.Diagonal((w, w, L, 1))
    bmesh.ops.transform(bm, matrix=M, verts=res['verts'])
    for f in {f for v in res['verts'] for f in v.link_faces}: f.material_index = m

def lattice(x0, y0, z0, x1, y1, z1, step, w, m, diag=True):
    """A box truss: four chords along the long axis, rungs and diagonals every `step`."""
    a, b = Vector((x0, y0, z0)), Vector((x1, y1, z1))
    d = b - a
    ax = max(range(3), key=lambda i: abs(d[i]))
    n = max(1, round(abs(d[ax]) / step))
    lo = [a[i] for i in range(3)]; hi = [b[i] for i in range(3)]
    other = [i for i in range(3) if i != ax]
    corners = []
    for p in (lo[other[0]], hi[other[0]]):
        for q in (lo[other[1]], hi[other[1]]):
            corners.append((p, q))
    def pt(k, pq):
        v = [0, 0, 0]
        v[ax] = a[ax] + d[ax] * k / n
        v[other[0]], v[other[1]] = pq
        return v
    for pq in corners: beam(pt(0, pq), pt(n, pq), w, m)
    ring = [corners[0], corners[1], corners[3], corners[2]]
    for k in range(n + 1):
        for i in range(4): beam(pt(k, ring[i]), pt(k, ring[(i + 1) % 4]), w * 0.6, m)
        if diag and k < n:
            for i in range(4):
                p, q = (ring[i], ring[(i + 1) % 4]) if k % 2 == 0 else (ring[(i + 1) % 4], ring[i])
                beam(pt(k, p), pt(k + 1, q), w * 0.5, m)

# --- stage deck and skirt
box((0, 0, 1.6), (W + 2 * TW, D, 3.2), STEEL)
box((0, D / 2 + 0.05, 1.4), (W + 2 * TW, 0.2, 2.8), CLOTH)
# a thrust runway nose out of the front, toward the crowd
box((0, D / 2 + 7, 1.3), (10, 14, 2.6), STEEL)
for sx in (-1, 1): box((sx * 5.05, D / 2 + 7, 2.6), (0.25, 14, 0.25), LEDC)

# --- four lattice towers, corners of the roof
for sx in (-1, 1):
    for sy in (-1, 1):
        cx, cy = sx * (W / 2 + TW / 2), sy * (D / 2 - TW / 2)
        lattice(cx - TW / 2, cy - TW / 2, 0, cx + TW / 2, cy + TW / 2, HT, 5.6, 0.35, TRUSS)
        box((cx, cy, 0.4), (TW + 1.5, TW + 1.5, 0.8), STEEL)  # ballast feet

# --- the arched roof: a membrane over curved truss ribs, eave HT at the towers, crown HC at x = 0
NSEG = 18
span = W / 2 + TW
def roof_z(x):
    u = x / span
    return HT + (HC - HT) * (1 - u * u) ** 0.8
ribs_y = [-D / 2, -D / 6, D / 6, D / 2]
xs = [-span + 2 * span * i / NSEG for i in range(NSEG + 1)]
# membrane: a curved slab with a little overhang at the front
TH = 1.2
y0, y1 = -D / 2 - 1.0, D / 2 + 3.0
top_f, top_b, bot_f, bot_b = [], [], [], []
for x in xs:
    z = roof_z(x)
    top_b.append(bm.verts.new((x, y0, z + TH / 2)))
    top_f.append(bm.verts.new((x, y1, z + TH / 2)))
    bot_b.append(bm.verts.new((x, y0, z - TH / 2)))
    bot_f.append(bm.verts.new((x, y1, z - TH / 2)))
for i in range(NSEG):
    bm.faces.new((top_b[i], top_f[i], top_f[i + 1], top_b[i + 1])).material_index = SKIN
    bm.faces.new((bot_b[i], bot_b[i + 1], bot_f[i + 1], bot_f[i])).material_index = UNDER
    bm.faces.new((top_f[i], bot_f[i], bot_f[i + 1], top_f[i + 1])).material_index = LEDC   # front edge strip
    bm.faces.new((top_b[i], top_b[i + 1], bot_b[i + 1], bot_b[i])).material_index = STEEL
for row in ((top_b[0], bot_b[0], bot_f[0], top_f[0]), (top_b[-1], top_f[-1], bot_f[-1], bot_b[-1])):
    bm.faces.new(row).material_index = STEEL
# ribs under the membrane (curved truss arches) and purlins between them
for ry in ribs_y:
    for i in range(NSEG):
        za, zb = roof_z(xs[i]) - TH / 2, roof_z(xs[i + 1]) - TH / 2
        beam((xs[i], ry, za - 0.3), (xs[i + 1], ry, zb - 0.3), 0.45, TRUSS)
        beam((xs[i], ry, za - 2.6), (xs[i + 1], ry, zb - 2.6), 0.4, TRUSS)
        beam((xs[i], ry, za - 0.3), (xs[i + 1], ry, zb - 2.6), 0.25, TRUSS)
        beam((xs[i], ry, za - 0.3), (xs[i], ry, za - 2.6), 0.25, TRUSS)
for i in range(0, NSEG + 1, 3):
    z = roof_z(xs[i]) - TH / 2 - 0.3
    beam((xs[i], ribs_y[0], z), (xs[i], ribs_y[-1], z), 0.35, TRUSS)
# par cans under the front rib, beacons on the crown
for i in range(1, NSEG):
    z = roof_z(xs[i]) - TH / 2 - 3.2
    box((xs[i], D / 2 - 0.5, z), (0.9, 0.9, 1.1), LAMP)
for x in (-6, 0, 6):
    box((x, 0, roof_z(x) + TH / 2 + 0.5), (1.0, 1.0, 1.0), LAMP)

# --- back wall: black cloth with an exposed scaffold grid on the outside (the run-in side)
box((0, -D / 2 + 0.3, (HT - 2) / 2 + 1.5), (W, 0.4, HT - 2), CLOTH)
GY = -D / 2 - 1.8
for i in range(17):
    x = -W / 2 + W * i / 16
    beam((x, GY, 0), (x, GY, HT - 3), 0.3, STEEL)
for k in range(1, 10):
    z = k * 3.8
    beam((-W / 2, GY, z), (W / 2, GY, z), 0.25, STEEL)
    if k % 2:
        for i in range(0, 16, 2):
            x = -W / 2 + W * i / 16
            beam((x, GY, z - 3.8), (x + W / 16, GY, z), 0.18, STEEL)
# scrim panels on the scaffold, in two tones, and the headliner banner high across the back: the
# run-in sees this side, so it needs a big, warm, readable shape, not a black box
for i in range(16):
    x = -W / 2 + W * (i + 0.5) / 16
    box((x, GY - 0.25, (HT - 10) / 2 + 0.5), (W / 16 - 0.3, 0.1, HT - 11), SCRIM if (i // 2) % 2 else CLOTH)
box((0, GY - 0.45, HT - 6.5), (W * 0.86, 0.2, 5.5), BANNER)
for sx in (-1, 1): box((sx * W * 0.47, GY - 0.45, HT - 6.5), (2.2, 0.2, 5.5), LEDM)
# work lights on the back scaffold: a few warm dots that read from the run-in
for i in range(1, 16, 3):
    for k in (2, 5, 8):
        box((-W / 2 + W * i / 16, GY - 0.4, k * 3.8 - 0.6), (0.8, 0.5, 0.6), LAMP)

# --- LED wall and side screens facing the crowd
box((0, -D / 2 + 1.0, 15), (W * 0.62, 0.4, 20), LEDM)
for sx in (-1, 1):
    box((sx * (W / 2 - 6.5), -D / 2 + 1.0, 15), (8, 0.35, 20), LEDC)
    # IMAG screens on the front towers, portrait
    box((sx * (W / 2 + TW / 2), D / 2 + 0.6, 22), (TW + 3, 0.4, 14), LEDC if sx < 0 else LEDM)
    # flown line arrays: 12 cabinets each, curving in at the bottom (J shape)
    for a, ax in ((0, W / 2 - 4), (1, W / 2 - 11)):
        x = sx * ax
        z = roof_z(x) - TH / 2 - 3.5
        box((x, D / 2 - 2, z + 0.4), (2.0, 1.6, 0.4), STEEL)   # flying frame
        for c in range(12):
            tilt = 0.02 * c * c
            box((x, D / 2 - 2 + math.sin(tilt) * 0.6, z - 0.5 - c * 1.05), (1.8, 1.3, 1.0), SPK, rx=-tilt)
    # sub stacks either side of the deck front
    for c in range(3):
        box((sx * (W / 2 - 2), D / 2 + 1.2, 3.2 + 0.7 + c * 1.4), (3.6, 1.6, 1.4), SPK)

# --- backstage clutter under the deck at the back: flight cases and a ramp
for i in range(6):
    box((-W / 2 + 8 + i * 9.5, -D / 2 - 5, 1.0), (3.0, 1.6, 2.0), SPK if i % 2 else STEEL)
beam((W / 2 - 8, -D / 2 - 10, 0), (W / 2 - 8, -D / 2 - 0.5, 3.2), 3.0, STEEL)

bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
bmesh.ops.triangulate(bm, faces=bm.faces)
me = bpy.data.meshes.new('Stage'); bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth = False
o = bpy.data.objects.new('Stage', me)
bpy.context.scene.collection.objects.link(o)
for m in MATS: me.materials.append(m)
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.material_slot_remove_unused()
print('TRIS', len(me.polygons), 'MATS', len(o.material_slots))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_normals=False, export_apply=True)
