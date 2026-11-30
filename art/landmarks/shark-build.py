# Builds the BREACH shark for APEX DROP with Blender's Python module (pip install bpy):
#   OUT=public/assets/landmarks/shark.glb python3 art/landmarks/shark-build.py
# A cartoon shark bursting nose-up out of the ice, mouth wide open. Fully procedural: a lofted
# body (grey back, white belly), an open jaw with a ring of teeth, dorsal, pectoral and tail fins,
# big eyes. Built 10 units long, nose up (+Y in three.js), belly and mouth facing +Z (toward the
# riders coming down the course). The game scales it to ~55 m. Five flat materials, no normals.
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

OUT = os.environ.get('OUT', 'shark.glb')

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def mat(name, hexc, em=None, ems=0.0, rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*lin(hexc), 1); n.inputs['Roughness'].default_value = rough
    if em:
        n.inputs['Emission Color'].default_value = (*lin(em), 1); n.inputs['Emission Strength'].default_value = ems
    return m

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [mat('back', '#5f7890'), mat('belly', '#eef3f7'), mat('mouth', '#6a1024', em='#3a0010', ems=0.4), mat('tooth', '#ffffff'), mat('eye', '#0b0f16', rough=0.2)]
BACK, BELLY, MOUTH, TOOTH, EYE = range(5)
bm = bmesh.new()

L = 10.0
NS, NR = 22, 24  # rings along, segments round

def prof(k):
    """Body radius at k (0 tail .. 1 nose): a thin tail stock, fat in the middle, a rounded snout."""
    if k < 0.18:
        return 0.22 + 0.25 * (k / 0.18)
    q = (k - 0.18) / 0.82  # 0 .. 1 from the tail stock to the nose
    body = 0.47 + 1.05 * math.sin(math.pi * min(0.999, 0.5 + 0.5 * q) if q > 0.5 else math.pi * q) ** 0.8
    if q > 0.85:  # round the snout off
        body *= math.sqrt(max(0.0, 1 - ((q - 0.85) / 0.15) ** 2)) * 0.6 + 0.4 * (1 - (q - 0.85) / 0.15)
    return body

# Body: rings along Blender Z (nose up), ellipse section: rx across, ry front-back (y<0 = belly/front)
rings = []
for i in range(NS + 1):
    k = i / NS
    z = k * L
    r = max(0.05, prof(k))
    ring = []
    for j in range(NR):
        a = 2 * math.pi * j / NR
        x, y = math.cos(a) * r * 0.95, math.sin(a) * r * 1.08
        ring.append(bm.verts.new((x, y, z)))
    rings.append(ring)
for i in range(NS):
    for j in range(NR):
        a, b = rings[i][j], rings[i][(j + 1) % NR]
        c, d = rings[i + 1][(j + 1) % NR], rings[i + 1][j]
        f = bm.faces.new((a, b, c, d))
        cy = (a.co.y + b.co.y + c.co.y + d.co.y) / 4
        f.material_index = BELLY if cy < -0.15 * max(0.1, prof(i / NS)) else BACK
tip = bm.verts.new((0, 0, L + 0.25))
for j in range(NR):
    bm.faces.new((rings[NS][j], rings[NS][(j + 1) % NR], tip)).material_index = BACK
tail = bm.verts.new((0, 0, -0.1))
for j in range(NR):
    bm.faces.new((rings[0][(j + 1) % NR], rings[0][j], tail)).material_index = BACK

def add_obj(fn):
    b2 = bmesh.new(); fn(b2); return b2

def prism(b2, pts, depth, mi, M=Matrix.Identity(4)):
    """A flat fin: polygon pts (in the XZ-like local plane, (u, v)) extruded `depth` along local Y."""
    top = [b2.verts.new(M @ Vector((u, -depth / 2, v))) for u, v in pts]
    bot = [b2.verts.new(M @ Vector((u, depth / 2, v))) for u, v in pts]
    b2.faces.new(top).material_index = mi
    b2.faces.new(list(reversed(bot))).material_index = mi
    n = len(pts)
    for i in range(n):
        b2.faces.new((top[i], top[(i + 1) % n], bot[(i + 1) % n], bot[i])).material_index = mi

# Dorsal fin on the back (+Y), a tall swept triangle
M = Matrix.Translation((0, 1.15, 5.2)) @ Matrix.Rotation(math.radians(90), 4, 'Z')
prism(bm, [(0, -0.9), (1.8, 0.5), (0.2, 1.0)], 0.22, BACK, M)
# Pectoral fins, swept out and down
for sx in (-1, 1):
    M = Matrix.Translation((sx * 1.05, -0.2, 6.4)) @ Matrix.Rotation(math.radians(sx * 20), 4, 'Y')
    prism(bm, [(0, 0), (sx * 2.4, -1.4), (sx * 0.4, 0.8)], 0.18, BACK, M)
# Tail fin: a crescent across the tail, upper lobe bigger
M = Matrix.Translation((0, 0, 0.2)) @ Matrix.Rotation(math.radians(90), 4, 'Z')
prism(bm, [(0, 0.6), (1.9, -1.6), (0.15, -0.2), (-1.3, -1.3)], 0.2, BACK, M)
# The open mouth: a dark disc on the front near the nose, a lower jaw hinged out, teeth round it
mz = 7.9
my = -(prof(mz / L) * 1.08) - 0.04
mouth_c = bm.verts.new((0, my - 0.05, mz))
NM = 16
rim = []
for j in range(NM):
    a = 2 * math.pi * j / NM
    rim.append(bm.verts.new((math.cos(a) * 0.95, my, mz + math.sin(a) * 0.75)))
for j in range(NM):
    bm.faces.new((rim[j], rim[(j + 1) % NM], mouth_c)).material_index = MOUTH
# lower jaw: a belly-coloured wedge dropping forward from under the mouth
jaw = [(-0.95, mz - 0.7), (0.95, mz - 0.7), (0.7, mz - 1.7), (-0.7, mz - 1.7)]
J = [bm.verts.new((u, my - 0.1, v)) for u, v in jaw] + [bm.verts.new((u * 0.9, my - 0.9, v - 0.35)) for u, v in jaw]
for f, mi in (((0, 1, 2, 3), BELLY), ((7, 6, 5, 4), MOUTH), ((0, 4, 5, 1), TOOTH), ((1, 5, 6, 2), BELLY), ((2, 6, 7, 3), BELLY), ((3, 7, 4, 0), BELLY)):
    bm.faces.new([J[i] for i in f]).material_index = mi
# teeth: little cones round the upper rim
for j in range(NM):
    a = 2 * math.pi * j / NM
    base = Vector((math.cos(a) * 0.95, my - 0.06, mz + math.sin(a) * 0.75))
    d = (Vector((0, my, mz)) - base).normalized() * 0.42
    t = Vector((-math.sin(a), 0, math.cos(a))) * 0.13
    s1 = base + t; s2 = base - t; s3 = base + Vector((0, -0.08, 0))
    tv = bm.verts.new(base + d)
    v1, v2, v3 = (bm.verts.new(p) for p in (s1, s2, s3))
    for f in ((v1, v2, tv), (v2, v3, tv), (v3, v1, tv)):
        bm.faces.new(f).material_index = TOOTH
# eyes: dark bulbs on the sides above the mouth
for sx in (-1, 1):
    c = Vector((sx * 0.95, -0.6, 8.75))
    ev = []
    for i in range(5):
        for j in range(8):
            th, ph = math.pi * i / 4, 2 * math.pi * j / 8
            ev.append(bm.verts.new(c + Vector((math.sin(th) * math.cos(ph) * 0.3, math.sin(th) * math.sin(ph) * 0.3, math.cos(th) * 0.3))))
    for i in range(4):
        for j in range(8):
            q = (ev[i * 8 + j], ev[i * 8 + (j + 1) % 8], ev[(i + 1) * 8 + (j + 1) % 8], ev[(i + 1) * 8 + j])
            try:
                bm.faces.new(q).material_index = EYE
            except ValueError:
                pass

bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
me = bpy.data.meshes.new('shark')
bm.to_mesh(me)
bm.free()
ob = bpy.data.objects.new('shark', me)
bpy.context.collection.objects.link(ob)
for m in MATS:
    me.materials.append(m)
tris = sum(len(p.vertices) - 2 for p in me.polygons)
print(f'shark: {tris} triangles')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_normals=False, export_apply=True)
print('wrote', OUT, os.path.getsize(OUT), 'bytes')
