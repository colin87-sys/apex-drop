# Renders a look sheet's four model views for a flight piece (VARIETY.md section 5):
#   python3 art/flight/sheet.py IN.glb OUTDIR [views]
# Views: rider (from behind and below, as you fly at it), three-quarter, side, and the silhouette
# test (filled black against the sky at the distance you first see it). Cycles on the CPU.
import sys, os, math
import bpy
from mathutils import Vector

IN, OUTDIR = sys.argv[-2], sys.argv[-1]
if IN.endswith('.py') or not IN.endswith('.glb'):
    IN, OUTDIR = sys.argv[1], sys.argv[2]
os.makedirs(OUTDIR, exist_ok=True)
SCALE = float(os.environ.get('SCALE', '1'))
CAMS = os.environ.get('CAMS')  # 'name:x,y,z:tx,ty,tz:lens;...'

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=IN)
objs = [o for o in sc.objects if o.type == 'MESH']
for o in objs:
    o.scale = (SCALE, SCALE, SCALE)
    for p in o.data.polygons: p.use_smooth = False
bb_min = Vector((min((o.matrix_world @ Vector(c)).x for o in objs for c in o.bound_box),
                 min((o.matrix_world @ Vector(c)).y for o in objs for c in o.bound_box), 0))
bb_max = Vector((max((o.matrix_world @ Vector(c)).x for o in objs for c in o.bound_box),
                 max((o.matrix_world @ Vector(c)).y for o in objs for c in o.bound_box),
                 max((o.matrix_world @ Vector(c)).z for o in objs for c in o.bound_box)))
size = max(bb_max.x - bb_min.x, bb_max.z)

# ground: a snow plane
bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))
g = bpy.context.object
gm = bpy.data.materials.new('Ground'); gm.use_nodes = True
gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.5, 0.56, 0.66, 1)
gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.95
g.data.materials.append(gm)
if os.environ.get('NOGROUND'): g.hide_render = True

# sky: a cold gradient, and a low sun from the front-left
w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True
nt = w.node_tree
bg = nt.nodes['Background']
grad = nt.nodes.new('ShaderNodeTexGradient'); grad.gradient_type = 'LINEAR'
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
mp.inputs['Rotation'].default_value = (0, -math.pi / 2, 0)
ramp = nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (0.62, 0.74, 0.9, 1)
ramp.color_ramp.elements[1].color = (0.16, 0.32, 0.62, 1)
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
nt.links.new(mp.outputs['Vector'], grad.inputs['Vector'])
nt.links.new(grad.outputs['Fac'], ramp.inputs['Fac'])
nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 1.0
sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy = float(os.environ.get('SUN', '2.2')); sun.angle = 0.05
so = bpy.data.objects.new('Sun', sun); sc.collection.objects.link(so)
so.rotation_euler = (math.radians(55), 0, math.radians(-140))

sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = int(os.environ.get('SAMPLES', '24'))
sc.cycles.use_denoising = False
sc.render.resolution_x, sc.render.resolution_y = 900, 560
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'
sc.render.film_transparent = False

def shoot(name, loc, tgt, lens=35):
    cam = bpy.data.cameras.new(name); cam.lens = lens; cam.clip_end = 2000
    co = bpy.data.objects.new(name, cam); sc.collection.objects.link(co)
    co.location = loc
    d = Vector(tgt) - Vector(loc)
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co
    sc.render.filepath = os.path.join(OUTDIR, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('WROTE', sc.render.filepath)

s = size
if CAMS:
    views = []
    for spec in CAMS.split(';'):
        n, a, b, l = spec.split(':')
        views.append((n, tuple(map(float, a.split(','))), tuple(map(float, b.split(','))), float(l)))
else:
    views = [
        ('rider', (0.6, -s * 2.3, 2.6), (0, 0, s * 0.33), 30),
        ('three-quarter', (s * 1.25, -s * 1.5, s * 0.45), (0, 0, s * 0.3), 32),
        ('side', (s * 1.9, s * 0.05, s * 0.3), (0, 0, s * 0.3), 32),
    ]
for v in views: shoot(*v)

# silhouette: everything black against the sky, from about 150 m (where you first see it)
if not CAMS and not os.environ.get('NOSIL'):
    blk = bpy.data.materials.new('Black'); blk.use_nodes = True
    blk.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
    blk.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
    for o in objs:
        for i in range(len(o.material_slots)): o.material_slots[i].material = blk
    g.hide_render = True
    ramp.color_ramp.elements[0].color = (0.85, 0.9, 0.97, 1)
    ramp.color_ramp.elements[1].color = (0.85, 0.9, 0.97, 1)
    shoot('silhouette', (0, -150, 2.6), (0, 0, s * 0.3), 50)
