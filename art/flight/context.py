# Look-sheet context frames: the flight pieces standing in a stand-in ice slot canyon, seen from the
# game's chase camera (6.8 m back, about 2 m over the rider, vertical view 70 degrees sideways and
# 86 upright). Until the pieces are wired into the game, this is how they will sit in the flight.
#   python3 art/flight/context.py OUTDIR
import sys, os, math, random
import bpy, bmesh
from mathutils import Vector, noise

OUTDIR = sys.argv[-1]
os.makedirs(OUTDIR, exist_ok=True)
ARCH = os.environ.get('ARCH', 'public/assets/flight/arch-stone.glb')
BRIDGE = os.environ.get('BRIDGE', 'public/assets/flight/bridge-rope.glb')
ARCH_R = float(os.environ.get('ARCH_R', '7.0'))   # the game's arch radius (model is built at 5.5)
SAMPLES = int(os.environ.get('SAMPLES', '32'))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def flat(name, hexc, rough=0.9):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(hexc), 1); b.inputs['Roughness'].default_value = rough
    return m

ROCK, ROCK2, SNOW = flat('Rock', '#4d5d72'), flat('Rock dark', '#2f3a4c'), flat('Snow', '#e9f5ff')

# canyon half-width along y: open, then a slot pinch at the arch, wider at the bridge
def half_w(y):
    return 13.5 - 4.5 * math.exp(-((y - 70) / 30) ** 2)

def centre(y):
    return 2.5 * math.sin(y / 70)

def build_canyon():
    bm = bmesh.new()
    NY, NZ = 90, 14
    Y0, Y1 = -40, 380
    for side in (-1, 1):
        rows = []
        for j in range(NY + 1):
            y = Y0 + (Y1 - Y0) * j / NY
            row = []
            for i in range(NZ + 1):
                z = -1 + 46 * (i / NZ) ** 1.15
                n = noise.noise(Vector((y * 0.05, z * 0.08, side * 7.3)))
                n2 = noise.noise(Vector((y * 0.17, z * 0.21, side * 3.1)))
                x = centre(y) + side * (half_w(y) + 0.6 + z * 0.12 + n * 2.6 + n2 * 0.9 + max(0, z - 30) * 0.5)
                row.append(bm.verts.new((x, y, z)))
            rows.append(row)
        for j in range(NY):
            for i in range(NZ):
                q = (rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1])
                f = bm.faces.new(q if side < 0 else q[::-1])
                f.material_index = 2 if i >= NZ - 2 else (1 if (i + j * 3) % 5 == 0 else 0)
    # floor: snow with soft drifts
    fl = []
    for j in range(NY + 1):
        y = Y0 + (Y1 - Y0) * j / NY
        row = []
        for i in range(9):
            u = -1 + 2 * i / 8
            x = centre(y) + u * (half_w(y) + 3)
            z = 0.4 * noise.noise(Vector((x * 0.1, y * 0.05, 1.7))) + 0.9 * abs(u) ** 3
            row.append(bm.verts.new((x, y, z)))
        fl.append(row)
    for j in range(NY):
        for i in range(8):
            bm.faces.new((fl[j][i], fl[j][i + 1], fl[j + 1][i + 1], fl[j + 1][i])).material_index = 2
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new('Canyon'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('Canyon', me); sc.collection.objects.link(o)
    for m in (ROCK, ROCK2, SNOW): me.materials.append(m)

def place(path, loc, scale, rot_z=0.0):
    before = set(sc.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in sc.objects if o not in before]
    for o in new:
        if o.parent is None:
            o.location = loc; o.scale = scale; o.rotation_euler[2] = rot_z
        if o.type == 'MESH':
            for p in o.data.polygons: p.use_smooth = False
    return new

build_canyon()
YA, YB = 70, 170
place(ARCH, (centre(YA), YA, 0.0), (ARCH_R / 5.5,) * 3)
# the bridge spans wall to wall: its posts at the walls, deck underside 6 m over the floor
span = 2 * half_w(YB) + 2.0
place(BRIDGE, (centre(YB), YB, 6.0), (span / 40.0, 1.0, 1.0))

# sky and sun, as in sheet.py, a touch of mist so the far canyon falls back
w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes['Background']
grad = nt.nodes.new('ShaderNodeTexGradient'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
mp.inputs['Rotation'].default_value = (0, -math.pi / 2, 0)
ramp = nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (*lin('#b8dfff'), 1)
ramp.color_ramp.elements[1].color = (*lin('#0a4eb8'), 1)
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], grad.inputs['Vector'])
nt.links.new(grad.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy = 2.6; sun.angle = 0.05
so = bpy.data.objects.new('Sun', sun); sc.collection.objects.link(so)
so.rotation_euler = (math.radians(42), 0, math.radians(-150))

sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.view_settings.view_transform = 'Standard'

def chase(name, y_rider, h_rider, w, h, vfov, look=30):
    """The game's chase camera: 6.8 m behind and 2 m over a rider at (centre, y, h)."""
    cam = bpy.data.cameras.new(name); cam.clip_end = 3000
    cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(vfov)
    co = bpy.data.objects.new(name, cam); sc.collection.objects.link(co)
    x = centre(y_rider)
    co.location = (x, y_rider - 6.8, h_rider + 2.0)
    tgt = Vector((centre(y_rider + look), y_rider + look, h_rider + 0.6))
    co.rotation_euler = (tgt - Vector(co.location)).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.filepath = os.path.join(OUTDIR, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('WROTE', sc.render.filepath)

# the arch, about 1 s out, diving (rider 3 m up); the bridge from 1.3 s and from right under it
chase('arch-wide', YA - 75, 3.2, 844, 390, 70)
chase('arch-tall', YA - 55, 3.0, 390, 844, 86)
chase('bridge-wide', YB - 90, 3.0, 844, 390, 70, look=40)
chase('bridge-tall', YB - 18, 2.6, 390, 844, 86, look=25)
