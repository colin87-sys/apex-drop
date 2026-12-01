# Builds BIG FROST, Frost Park's giant snow statue of a toy rider, with Blender's Python module
# (pip install bpy):
#   POSE=stand OUT=public/assets/landmarks/big-frost.glb      python3 art/landmarks/big-frost-build.py
#   POSE=hold  OUT=public/assets/landmarks/big-frost-hold.glb python3 art/landmarks/big-frost-build.py
#   POSE=lift  OUT=public/assets/landmarks/big-frost-lift.glb python3 art/landmarks/big-frost-build.py
#
# Fully procedural, like fuji-build.py. Chunky toy proportions: a round helmet head with a dark
# visor and a screen face, a beanie with goggles pushed up on it, a puffy jacket, baggy pants and
# big boots. Snow-white with blue shadow planes, five flat materials, no textures, no normals
# (loadLandmark computes them and shades flat).
#
# Units: the statue is 10 units tall (feet at 0, top of the pompom at 10); the game scales it per
# jump. Blender -Y is the front (three.js +Z after export).
#   stand: standing, his snowboard planted on its tail at his right hand (laps 1 and 2).
#   hold:  leaning in, both arms forward and down, hands open, no board.
#   lift:  standing tall, both arms raised in a wide goalpost (upper arms out level with the
#          shoulders, forearms straight up), open palms up at LIFT_Y, no board (THE GIANT'S BOARD:
#          the game lays the board across his palms, over his head). The space between the
#          forearms is open from the shoulders to the palms, so riders fly over his head and
#          under the board without ever crossing an arm.
# Level fractions of the height (measured on this model, used by the height gauge in breach.js):
#   belt 0.53, shoulder 0.72, goggles 0.893 (stand). Hold: palms 0.48 up, 0.42 in front of his feet.
# The face quad is a separate material named `face` (UV 0..1), so the game can swap its texture.
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

POSE = os.environ.get('POSE', 'stand')
OUT = os.environ.get('OUT', f'big-frost{"" if POSE == "stand" else "-" + POSE}.glb')
HOLD = POSE == 'hold'
LIFT = POSE == 'lift'
LIFT_X = 3.75   # forearm centre, either side of the centre line (units; the statue is 10 to the pompom)
LIFT_Y = 15.0   # top of the palms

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

bpy.ops.wm.read_factory_settings(use_empty=True)
M = {
    'snow': mat('snow', '#f6f9ff'),
    'shade': mat('shade', '#a8c3ea'),
    'dark': mat('dark', '#223049', rough=0.4),
    'accent': mat('accent', '#2f7dff', rough=0.6),
    'face': mat('face', '#0b1426', em='#3fd0ff', ems=1.0, rough=0.3),
}
parts = []

def _finish(o, m):
    o.data.materials.append(M[m])
    parts.append(o)
    return o

def sphere(loc, scl, m, seg=18, rings=11):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=loc)
    o = bpy.context.object; o.scale = scl
    return _finish(o, m)

def box(loc, scl, m, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=2, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = scl
    if bevel:
        bpy.ops.object.transform_apply(scale=True)
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 2
        bpy.ops.object.modifier_apply(modifier='b')
    return _finish(o, m)

def limb(a, b, r0, r1, m, seg=12, caps=True):
    """A tapered cylinder from a to b with spheres on both ends (a puffy sleeve or a leg)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r0, radius2=r1, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    _finish(o, m)
    if caps:
        sphere(a, (r0, r0, r0), m, seg, 8)
        sphere(b, (r1, r1, r1), m, seg, 8)

# ---------- body (standing; the hold pose bends the upper body forward at the belt) ----------
BELT = 5.4
# Boots and baggy pants (shade: the lower half sits in its own shadow)
for sx in (-1, 1):
    box((sx * 0.95, -0.25, 0.45), (0.62, 0.95, 0.45), 'dark', bevel=0.25)
    limb((sx * 0.92, 0, 0.9), (sx * 0.85, 0, 3.0), 0.72, 0.8, 'shade', 14)
    limb((sx * 0.85, 0, 3.0), (sx * 0.78, 0, BELT - 0.2), 0.8, 0.9, 'shade', 14)
    # knee pads: a puffier ring, snow
    sphere((sx * 0.88, -0.35, 3.0), (0.78, 0.6, 0.62), 'snow', 14, 8)
lower = len(parts)
# Belt
limb((0, 0, BELT - 0.15), (0, 0, BELT + 0.2), 1.75, 1.75, 'dark', 20, caps=False)
# Puffy jacket: a squat torso with two puff rings
sphere((0, 0, 6.35), (1.95, 1.5, 1.45), 'snow', 20, 12)
sphere((0, 0, 5.75), (1.85, 1.45, 0.55), 'shade', 20, 8)
sphere((0, 0, 6.85), (1.98, 1.52, 0.5), 'snow', 20, 8)
# Collar
limb((0, 0, 7.35), (0, 0, 7.6), 1.15, 0.95, 'shade', 16, caps=False)
# Head: a round toy helmet, the dark visor and the screen face on its front
HEAD = Vector((0, 0, 8.45))
sphere(HEAD, (1.38, 1.3, 1.3), 'snow', 22, 14)
sphere(HEAD + Vector((0, -0.62, -0.05)), (1.08, 0.78, 0.78), 'dark', 20, 12)
# The face: one quad in front of the visor, separate material (the game swaps its texture)
bm = bmesh.new()
fw, fh = 1.55, 0.95
fy = HEAD.y - 1.34
v = [bm.verts.new((x, fy, HEAD.z - 0.05 + z)) for x, z in ((-fw / 2, -fh / 2), (fw / 2, -fh / 2), (fw / 2, fh / 2), (-fw / 2, fh / 2))]
f = bm.faces.new(v)
uv = bm.loops.layers.uv.new()
for loop, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
    loop[uv].uv = c
me = bpy.data.meshes.new('face'); bm.to_mesh(me); bm.free()
fo = bpy.data.objects.new('face', me); bpy.context.collection.objects.link(fo)
fo.data.materials.append(M['face'])
# Beanie: snow dome with a blue cuff and a pompom
sphere(HEAD + Vector((0, 0.05, 0.55)), (1.36, 1.3, 1.0), 'snow', 20, 10)
limb(HEAD + Vector((0, 0.05, 0.42)), HEAD + Vector((0, 0.05, 0.72)), 1.42, 1.38, 'accent', 22, caps=False)
sphere(HEAD + Vector((0, 0.1, 1.5)), (0.42, 0.42, 0.42), 'snow', 12, 8)
# Goggles pushed up on the beanie: two dark lenses on a strap (the gauge's top level, 0.915)
GOG = 9.15
limb((0, 0, GOG), (0, 0, GOG + 0.18), 1.47, 1.45, 'dark', 22, caps=False)
for sx in (-1, 1):
    sphere((sx * 0.5, HEAD.y - 1.2, GOG + 0.08), (0.48, 0.25, 0.34), 'accent', 14, 8)
# ---------- arms ----------
SH = 7.4  # shoulder height (0.74)
if HOLD:
    # Both arms reach forward and down to the front of the chest, hands side by side and open,
    # palms up: he holds his board's nose there (the game builds the board on the sim's perch)
    for sx in (-1, 1):
        sh = Vector((sx * 2.0, 0, SH - 0.2))
        el = Vector((sx * 1.9, -2.0, SH - 0.9))
        wr = Vector((sx * 0.38, -3.7, SH - 1.2))
        limb(sh, el, 0.75, 0.68, 'snow', 14)
        limb(el, wr, 0.68, 0.6, 'snow', 14)
        # Open hand, palm up: a flat mitten and a thumb
        box(wr + Vector((0, -0.55, -0.15)), (0.55, 0.7, 0.2), 'shade', bevel=0.15)
        sphere(wr + Vector((sx * 0.6, -0.35, 0.05)), (0.22, 0.38, 0.2), 'shade', 10, 6)
elif LIFT:
    # Goalpost: upper arms out level with the shoulders to the elbows, forearms straight up to
    # the palms, palms up and open (the board rests on them)
    for sx in (-1, 1):
        sh = Vector((sx * 2.0, 0, SH - 0.2))
        el = Vector((sx * LIFT_X, 0, SH + 0.35))
        wr = Vector((sx * LIFT_X, 0, LIFT_Y - 0.75))
        limb(sh, el, 0.78, 0.72, 'snow', 14)
        limb(el, wr, 0.7, 0.62, 'snow', 14)
        # puffy cuff and an open mitten, palm up, thumb pointing in
        limb(wr + Vector((0, 0, -0.9)), wr + Vector((0, 0, -0.45)), 0.74, 0.74, 'accent', 14, caps=False)
        box(wr + Vector((0, 0, 0.45)), (0.7, 0.85, 0.3), 'shade', bevel=0.2)
        sphere(wr + Vector((-sx * 0.75, -0.2, 0.55)), (0.25, 0.3, 0.42), 'shade', 10, 6)
else:
    # Right arm (+x) bent down to the board's top edge, left arm hanging, mitten on the hip
    limb((2.0, 0, SH - 0.2), (2.45, 0.05, 6.0), 0.75, 0.68, 'snow', 14)
    limb((2.45, 0.05, 6.0), (2.55, -0.1, 4.9), 0.68, 0.6, 'snow', 14)
    sphere((2.6, -0.1, 4.55), (0.6, 0.55, 0.65), 'shade', 12, 8)
    limb((-2.0, 0, SH - 0.2), (-2.35, 0.1, 6.0), 0.75, 0.68, 'snow', 14)
    limb((-2.35, 0.1, 6.0), (-2.1, 0.0, 5.0), 0.68, 0.6, 'snow', 14)
    sphere((-2.0, -0.05, 4.7), (0.6, 0.55, 0.62), 'shade', 12, 8)
    # His board, planted on its tail beside him: snow deck, blue base graphics, dark edges
    bx, by = 3.35, 0.15
    box((bx, by, 4.45), (0.16, 0.85, 4.1), 'accent', bevel=0.12)
    box((bx + 0.02, by, 4.45), (0.17, 0.62, 3.4), 'snow')
    for zz in (0.3, 8.6):
        sphere((bx, by, zz), (0.16, 0.85, 0.5), 'accent', 14, 6)
    # bindings
    for zz in (3.1, 5.8):
        box((bx - 0.25, by, zz), (0.2, 0.55, 0.3), 'dark')

# Join, then the hold pose leans the upper body forward at the belt
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
if HOLD:
    # 18 degrees forward about the belt, for everything from the belt up (arms and head included)
    piv = Vector((0, 0, BELT))
    # a positive rotation about +X tips +Z toward -Y (forward)
    R = Matrix.Translation(piv) @ Matrix.Rotation(math.radians(18), 4, 'X') @ Matrix.Translation(-piv)
    for o in parts[lower:] + [fo]:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
        o.data.transform(R)
fo.select_set(True)
bpy.ops.object.join()
body = bpy.context.object
body.name = 'big-frost'
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.01)
bpy.ops.object.mode_set(mode='OBJECT')
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
bb = [body.matrix_world @ Vector(c) for c in body.bound_box]
zs = [c.z for c in bb]
print(f'big-frost {POSE}: {tris} triangles, z {min(zs):.3f} to {max(zs):.3f}')
if LIFT:
    top = max(zs)
    print('lift: head top', round(10.37 / top, 4), 'shoulder', round(SH / top, 4), 'palms', round(LIFT_Y / top, 4), 'forearm x', round(LIFT_X / top, 4), 'forearm r', round(0.7 / top, 4))
if HOLD:
    # where the hands end up after the lean (the game hangs the board here): fractions of the height
    for sx in (-1, 1):
        wr = Vector((sx * 0.38, -3.7 - 0.55, SH - 1.2 - 0.15))
        print('hand', sx, [round(c / 10, 3) for c in (R @ wr)])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_normals=False, export_apply=True)
print('wrote', OUT, os.path.getsize(OUT), 'bytes')
