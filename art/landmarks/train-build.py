# Builds the FREIGHT GAP train for APEX DROP's Rim arena with Blender's Python module
# (pip install bpy):
#   python3 art/landmarks/train-build.py  [DIR=public/assets/landmarks]
# Writes loco.glb (a diesel locomotive) and boxcar.glb (one graffiti boxcar, instanced along the
# train and reused as the ore cars of the roof run). Flat materials, no textures, no normals.
#
# Frame (glTF, y up): the car runs along x, centred on x = 0; the rail top is y = 0; the roof top
# is y = ROOF = 4.6 (boxcar) and 4.6 at the loco's cab roof; 3.2 wide (z from -1.6 to 1.6).
# Boxcar 16 long, loco 19 long.
import bpy, bmesh, math, os, random
from mathutils import Vector

DIR = os.environ.get('DIR', 'public/assets/landmarks')
random.seed(9)

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def mat(name, hexc, em=None, ems=0.0, rough=0.8):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*lin(hexc), 1); n.inputs['Roughness'].default_value = rough
    if em:
        n.inputs['Emission Color'].default_value = (*lin(em), 1); n.inputs['Emission Strength'].default_value = ems
    return m

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return [mat('Body', '#a8432a'), mat('Roof', '#3a3a3e'), mat('Under', '#1c1c20', rough=0.6),
            mat('Paint pink', '#ff3b8d'), mat('Paint cyan', '#2fd6ff'), mat('Paint yellow', '#ffd21a'),
            mat('Outline', '#16101a'), mat('Lamp', '#fff0c0', em='#ffd080', ems=5.0), mat('Stripe', '#f2c21a')]

def box(bm, c, s, mi):
    r = bmesh.ops.create_cube(bm, size=1)
    for v in r['verts']:
        v.co = Vector((v.co.x * s[0] + c[0], v.co.y * s[1] + c[1], v.co.z * s[2] + c[2]))
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mi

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

def bogies(bm, half):
    for x in (-half + 2.6, half - 2.6):
        box(bm, (x, 0, 0.55), (3.6, 2.6, 1.1), 2)
    box(bm, (0, 0, 1.35), (half * 2 - 0.6, 2.9, 0.5), 2)

# ---------- boxcar ----------
mats = reset(); bm = bmesh.new()
bogies(bm, 8)
box(bm, (0, 0, 3.0), (16, 3.2, 3.0), 0)
box(bm, (0, 0, 4.55), (16.2, 3.3, 0.1), 1)
# graffiti pieces on both sides: blocky colour bursts with outlines
for sy in (-1, 1):
    y = sy * 1.62
    for k in range(5):
        x = -6.5 + k * 3.1 + random.uniform(-0.4, 0.4)
        h = random.uniform(1.0, 2.2); w = random.uniform(1.8, 2.8)
        z = 2.1 + random.uniform(0, 1.6 - h * 0.4)
        box(bm, (x, y + sy * 0.02, z + h / 2), (w + 0.4, 0.04, h + 0.4), 6)
        box(bm, (x, y + sy * 0.05, z + h / 2), (w, 0.04, h), 3 + (k % 3))
    box(bm, (0, y + sy * 0.03, 3.0), (1.6, 0.04, 2.6), 2)   # the door
export(bm, 'Boxcar', mats, os.path.join(DIR, 'boxcar.glb'))

# ---------- loco ----------
mats = reset(); bm = bmesh.new()
bogies(bm, 9.5)
box(bm, (-1.5, 0, 2.8), (14, 2.6, 2.6), 0)          # the long hood
box(bm, (6.6, 0, 3.1), (4.6, 3.2, 3.2), 0)           # the cab
box(bm, (6.6, 0, 4.55), (4.8, 3.3, 0.12), 1)
box(bm, (8.9, 0, 3.6), (0.1, 2.6, 1.0), 6)           # cab windows (front)
for sy in (-1, 1):
    box(bm, (6.6, sy * 1.62, 3.7), (2.6, 0.06, 0.9), 6)
    box(bm, (-1.5, sy * 1.31, 2.0), (14, 0.06, 0.4), 8)   # yellow stripe
box(bm, (9.3, 0, 2.2), (1.0, 2.4, 1.4), 8)           # the nose plate
box(bm, (9.85, 0, 4.0), (0.1, 0.8, 0.5), 7)          # headlight
box(bm, (-8.6, 0, 4.4), (1.0, 1.0, 0.6), 2)          # exhaust stack
export(bm, 'Loco', mats, os.path.join(DIR, 'loco.glb'))
