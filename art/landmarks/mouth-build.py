# Builds THE MOUTH for APEX DROP's Rim arena with Blender's Python module (pip install bpy):
#   python3 art/landmarks/mouth-build.py  [OUT=public/assets/landmarks/mouth.glb]
#
# A natural rock arch shaped and painted as a roaring mouth: a slab of canyon rock with the
# opening carved through it, stone fangs along the top and the bottom of the opening, a throat
# that glows, the lips painted round it, "MOUTH" in blocky wildstyle letters across the brow and
# two glowing eye slits above. Fully procedural, flat materials, no textures, exported without
# normals (loadLandmark computes them and flat-shades).
#
# Model frame after export (glTF, y up): x across, y up, the face looks down +z (toward the
# rider; Blender -y). The floor of the opening is at y = 0 and the arch is centred on x = 0.
#   Bounding box:      about 112 wide, 96 tall (y from -10 to 86), 30 deep
#   Clear opening:     56 wide (x from -28 to 28) between the fang tips, 50 tall at the centre
#                      (straight sides 34 tall, then a round arch). It is open right down to the
#                      bottom of the model (no sill), so the feet can stand in a gap or on snow.
#   As fractions of the bounding box (code can scale by these):
#     opening width = 0.50 of the box width
#     opening top   = 60 / 96 = 0.625 of the box height, from the box bottom
#     opening floor = 10 / 96 = 0.104 of the box height, from the box bottom
# Empties OpeningBL and OpeningTR mark the clear opening's corners (floor left, top right at the
# centre of the arch); src/render/boss/rim.js reads them when present.
import bpy, bmesh, math, os
from mathutils import Vector, noise

OUT = os.environ.get('OUT', 'public/assets/landmarks/mouth.glb')
OW, OH, OS = 56.0, 50.0, 34.0   # clear opening width, height at the centre, straight side height
X0, X1, Y0, Y1 = -56.0, 56.0, -10.0, 86.0
CELL = 2.0
D = 26.0                         # depth front to back (before relief)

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
    mat('Rock red', '#b65a3c'),            # 0 canyon red
    mat('Rock dark', '#6e3024'),           # 1 strata and shade
    mat('Throat', '#4a0f10', em='#ff4a1a', ems=1.6),   # 2 the glowing throat lining
    mat('Fang', '#efe3c8', rough=0.6),     # 3 stone teeth
    mat('Graffiti pink', '#ff3b8d', em='#ff3b8d', ems=0.3),    # 4 letter fill (low)
    mat('Graffiti yellow', '#ffd21a', em='#ffb000', ems=0.3),  # 5 letter fill (high)
    mat('Graffiti cyan', '#2fd6ff', em='#2fd6ff', ems=0.3),    # 6 letter shine / drips
    mat('Outline', '#16101a'),             # 7 graffiti outline
    mat('Eye', '#ffb030', em='#ff7a00', ems=4.0),              # 8 eye slits
    mat('Lips', '#c0182c', em='#7a0010', ems=0.4),             # 9 painted lips
    mat('Rock pale', '#d08a5c'),           # 10 sunlit band
]

def arch_top(x):
    r = OW / 2
    if abs(x) >= r: return OS
    return OS + (OH - OS) * math.sqrt(1 - (x / r) ** 2)

def half_width(y):
    """Outer silhouette: a rough boulder, widest at the cheeks, a rounded crown."""
    w = 52 + 3.5 * noise.noise(Vector((y * 0.05, 1.3, 0))) + 2.0 * math.sin(y * 0.31)
    if y > 58:
        k = (y - 58) / (Y1 - 58)
        w *= math.sqrt(max(0.0, 1 - k ** 1.6))
    if y < 2: w += (2 - y) * 0.5   # the feet splay
    return w

def solid(cx, cy):
    """Is the cell centred at (cx, cy) rock?"""
    if abs(cx) > half_width(cy): return False
    if abs(cx) < OW / 2 and cy < arch_top(cx): return False
    return True

# A 5x7 block font for the brow tag
FONT = {
    'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
}
WORD = 'MOUTH'
LET_W, LET_GAP, LET_H = 5, 1, 7
TAG_Y0 = 56.0                     # bottom of the letters
tag = set()
ncols = len(WORD) * (LET_W + LET_GAP) - LET_GAP
c0 = -ncols // 2
for li, ch in enumerate(WORD):
    for r, row in enumerate(FONT[ch]):
        for c, bit in enumerate(row):
            if bit == '1':
                col = c0 + li * (LET_W + LET_GAP) + c
                # letters bounce: every other one sits a cell higher
                tag.add((col, int(TAG_Y0 / CELL) + (6 - r) + (li % 2)))

nx, ny = int((X1 - X0) / CELL), int((Y1 - Y0) / CELL)
cells = {}
for i in range(nx):
    for j in range(ny):
        cx, cy = X0 + (i + 0.5) * CELL, Y0 + (j + 0.5) * CELL
        if solid(cx, cy): cells[(i, j)] = True

def relief(x, y, side):
    n = noise.noise(Vector((x * 0.07, y * 0.07, side * 5.0)))
    n2 = noise.noise(Vector((x * 0.21, y * 0.21, side * 9.0)))
    crown = max(0, (y - 40) / 40)
    return D / 2 + 3.5 * n + 1.2 * n2 + 4 * crown * (1 if side < 0 else 0.6)

bm = bmesh.new()
V = {}
def vert(i, j, side):
    k = (i, j, side)
    if k not in V:
        x, y = X0 + i * CELL, Y0 + j * CELL
        d = relief(x, y, side)
        # the opening's edge stays clean (the fangs make the teeth)
        if abs(x) <= OW / 2 + 0.01 and y <= arch_top(x) + CELL: d = min(d, D / 2 + 1)
        V[k] = bm.verts.new((x, -d if side < 0 else d, y))
    return V[k]

def paint(i, j, front):
    cx, cy = X0 + (i + 0.5) * CELL, Y0 + (j + 0.5) * CELL
    if not front:
        return 1 if (int(cy // 6) % 3 == 0) else 0
    col = i - nx // 2
    near = lambda a, b: (a, b) in tag
    if (col, j) in tag:
        if (col, j + 1) not in tag and (col - 1, j) not in tag: return 6   # a shine on top-left corners
        return 5 if j >= int(TAG_Y0 / CELL) + 4 else 4
    if any(near(col + a, j + b) for a in (-1, 0, 1) for b in (-1, 0, 1)): return 7
    # the painted lips: a band round the opening
    if abs(cx) < OW / 2 + 6 and cy < arch_top(cx) + 5 and cy > -4: return 9
    # strata
    s = cy + 3 * noise.noise(Vector((cx * 0.05, 0, 2)))
    if int(s // 7) % 4 == 0: return 1
    if int(s // 7) % 4 == 2 and cy > 20: return 10
    return 0

for (i, j) in cells:
    f = bm.faces.new((vert(i, j, -1), vert(i + 1, j, -1), vert(i + 1, j + 1, -1), vert(i, j + 1, -1)))
    f.material_index = paint(i, j, True)
    f = bm.faces.new((vert(i, j + 1, 1), vert(i + 1, j + 1, 1), vert(i + 1, j, 1), vert(i, j, 1)))
    f.material_index = paint(i, j, False)
# Walls along every boundary edge of the rock: outer sides and the throat
for (i, j) in cells:
    cx, cy = X0 + (i + 0.5) * CELL, Y0 + (j + 0.5) * CELL
    for (di, dj, a, b) in ((-1, 0, (i, j + 1), (i, j)), (1, 0, (i + 1, j), (i + 1, j + 1)), (0, -1, (i, j), (i + 1, j)), (0, 1, (i + 1, j + 1), (i, j + 1))):
        if (i + di, j + dj) in cells: continue
        if j + dj < 0: continue  # leave the feet open underneath (they stand in the ground)
        f = bm.faces.new((vert(*a, -1), vert(*b, -1), vert(*b, 1), vert(*a, 1)))
        ni, nj = i + di, j + dj
        ocx, ocy = X0 + (ni + 0.5) * CELL, Y0 + (nj + 0.5) * CELL
        throat = abs(ocx) < OW / 2 and ocy < arch_top(ocx)
        f.material_index = 2 if throat else (1 if dj < 0 else 0)
# Smooth the stair-stepped silhouette: boundary verts slide onto the true outline and opening
def is_solid(i, j): return (i, j) in cells
for (i, j, side), v in V.items():
    around = [is_solid(i - 1, j - 1), is_solid(i, j - 1), is_solid(i - 1, j), is_solid(i, j)]
    if all(around): continue
    x, y = X0 + i * CELL, Y0 + j * CELL
    if abs(x) > OW / 2 + CELL * 1.5 or y > OH + CELL * 1.5:
        # outer edge: onto the silhouette, radially from the arch centre
        if y > 58 and abs(x) < half_width(58):
            # crown: walk up/down onto the outline
            lo, hi = 58.0, Y1
            for _ in range(20):
                m = (lo + hi) / 2
                if abs(x) < half_width(m): lo = m
                else: hi = m
            v.co.z = lo if abs(y - lo) < CELL * 2 else v.co.z
        else:
            v.co.x = math.copysign(half_width(y), x)
    else:
        if y < OS - 0.01 and abs(x) >= OW / 2 - CELL: v.co.x = math.copysign(OW / 2, x)
        elif abs(x) < OW / 2: v.co.z = arch_top(x)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

# Fangs: cones along the top of the opening pointing down, and along the floor's edges pointing
# up. Tips stop on the clear opening (OW x OH) so code can trust its size.
def cone(base, tip, r, mi, seg=5):
    ax = (tip - base).normalized()
    up = Vector((0, 1, 0))
    u = ax.cross(up).normalized(); v = ax.cross(u).normalized()
    ring = [bm.verts.new(base + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)]
    tv = bm.verts.new(tip)
    for k in range(seg):
        bm.faces.new((ring[k], ring[(k + 1) % seg], tv)).material_index = mi
for yy in (-D * 0.42, D * 0.3):
    front = yy < 0
    for j in range(11):
        x = -OW / 2 + 2.5 + j * (OW - 5) / 10
        mid = 1 - abs(x) / (OW / 2)
        L = (5 + 7 * (1 - mid) ** 1.5) if front else (3 + 3 * (1 - mid))
        top = arch_top(x)
        if front or j % 2 == 0:
            cone(Vector((x, yy, top + 3)), Vector((x * 0.96, yy, top - L)), 1.8 + 1.4 * (1 - mid), 3)
    for x in (-27, -23.5, -19.5, 19.5, 23.5, 27):
        L = 8 - (abs(x) < 21) * 3
        cone(Vector((x, yy, -4)), Vector((x * 0.98, yy, L)), 1.9, 3)

# Eye slits over the tag: angry, tilted in toward the middle
for sx in (-1, 1):
    x0, z0 = sx * 17, 77
    yv = -relief(x0, z0, -1) - 0.4
    pts = [Vector((x0 - sx * 8, yv, z0 + 3.2)), Vector((x0 + sx * 7, yv, z0 - 0.8)),
           Vector((x0 + sx * 6, yv, z0 - 3.4)), Vector((x0 - sx * 7, yv, z0 + 0.2))]
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs if sx < 0 else list(reversed(vs))); f.material_index = 8

bmesh.ops.triangulate(bm, faces=bm.faces)
me = bpy.data.meshes.new('Mouth'); bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth = False
o = bpy.data.objects.new('Mouth', me)
bpy.context.scene.collection.objects.link(o)
for m in MATS: me.materials.append(m)
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.material_slot_remove_unused()
for name, loc in (('OpeningBL', (-OW / 2, 0, 0)), ('OpeningTR', (OW / 2, 0, OH))):
    e = bpy.data.objects.new(name, None); e.location = loc
    bpy.context.scene.collection.objects.link(e)
print('TRIS', len(me.polygons), 'MATS', len(o.material_slots))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_normals=False, export_apply=True)
print('SIZE', os.path.getsize(OUT))
