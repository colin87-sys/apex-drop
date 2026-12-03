# Shared helpers for the landmark build scripts that export several named, separately movable
# nodes in one GLB (twister-build.py, boombox-build.py, pterosaur-build.py, skull-rock-build.py).
# Same style as galleon-build.py: procedural, flat materials, no textures, exported without
# normals (src/render/bossScenery.js loadLandmark computes them and flat-shades).
#
# Frame: build in Blender metres with x across the course, y DOWN the course (the way the rider
# rides) and z up. After the glTF export that is x across, y up, and the course running down -z,
# so code places a node with the course frame (bossScenery `P(x, u, y)` and `yawAt`) and no turn.
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def mat(name, hexc, em=None, ems=0.0, rough=0.85, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value = (*lin(hexc), 1); n.inputs['Roughness'].default_value = rough
    n.inputs['Metallic'].default_value = metal
    if em:
        n.inputs['Emission Color'].default_value = (*lin(em), 1); n.inputs['Emission Strength'].default_value = ems
    return m

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def _rot(p, rx=0.0, ry=0.0, rz=0.0):
    p = Vector(p)
    if rx: p = Vector((p.x, p.y * math.cos(rx) - p.z * math.sin(rx), p.y * math.sin(rx) + p.z * math.cos(rx)))
    if ry: p = Vector((p.x * math.cos(ry) + p.z * math.sin(ry), p.y, -p.x * math.sin(ry) + p.z * math.cos(ry)))
    if rz: p = Vector((p.x * math.cos(rz) - p.y * math.sin(rz), p.x * math.sin(rz) + p.y * math.cos(rz), p.z))
    return p

class Part:
    """One node: a bmesh with a material list, turned into an object by build()."""
    def __init__(self, name, mats, loc=(0, 0, 0), parent=None):
        self.name, self.mats, self.loc, self.parent = name, mats, Vector(loc), parent
        self.bm = bmesh.new(); self.obj = None

    def _tag(self, faces, mi):
        for f in faces: f.material_index = mi

    def box(self, c, s, mi, rx=0.0, ry=0.0, rz=0.0, taper=1.0):
        """A box centred on c, size s; `taper` scales its top face (z+) in x and y."""
        r = bmesh.ops.create_cube(self.bm, size=1)
        for v in r['verts']:
            k = taper if v.co.z > 0 else 1.0
            p = Vector((v.co.x * s[0] * k, v.co.y * s[1] * k, v.co.z * s[2]))
            v.co = _rot(p, rx, ry, rz) + Vector(c)
        self._tag({f for v in r['verts'] for f in v.link_faces}, mi)

    def cyl(self, a, b, r0, r1, mi, seg=8, cap=True):
        a, b = Vector(a), Vector(b)
        ax = (b - a).normalized()
        up = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
        u = ax.cross(up).normalized(); v = ax.cross(u).normalized()
        bm = self.bm
        ra = [bm.verts.new(a + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r0) for k in range(seg)]
        rb = [bm.verts.new(b + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r1) for k in range(seg)]
        for k in range(seg):
            bm.faces.new((ra[k], ra[(k + 1) % seg], rb[(k + 1) % seg], rb[k])).material_index = mi
        if cap:
            bm.faces.new(list(reversed(ra))).material_index = mi
            if r1 > 1e-4: bm.faces.new(rb).material_index = mi

    def blob(self, c, r, mi, seg=10, rings=6, rx=0.0, ry=0.0, rz=0.0, jitter=0.0, seed=0, squash=None):
        """An ellipsoid with radii r; `squash(z01)` scales each ring (0 bottom .. 1 top)."""
        rnd = random.Random(seed)
        bm = self.bm
        rows = []
        bottom = bm.verts.new(_rot((0, 0, -r[2]), rx, ry, rz) + Vector(c))
        top = bm.verts.new(_rot((0, 0, r[2]), rx, ry, rz) + Vector(c))
        for i in range(1, rings):
            th = math.pi * i / rings
            z = -math.cos(th); rr = math.sin(th)
            k = squash((z + 1) / 2) if squash else 1.0
            row = []
            for j in range(seg):
                ph = 2 * math.pi * j / seg
                jj = 1 + (rnd.uniform(-jitter, jitter) if jitter else 0)
                p = (math.cos(ph) * rr * r[0] * k * jj, math.sin(ph) * rr * r[1] * k * jj, z * r[2])
                row.append(bm.verts.new(_rot(p, rx, ry, rz) + Vector(c)))
            rows.append(row)
        for j in range(seg):
            bm.faces.new((bottom, rows[0][(j + 1) % seg], rows[0][j])).material_index = mi
            bm.faces.new((top, rows[-1][j], rows[-1][(j + 1) % seg])).material_index = mi
        for i in range(len(rows) - 1):
            for j in range(seg):
                bm.faces.new((rows[i][j], rows[i][(j + 1) % seg], rows[i + 1][(j + 1) % seg], rows[i + 1][j])).material_index = mi

    def quad(self, pts, mi):
        vs = [self.bm.verts.new(Vector(p)) for p in pts]
        self.bm.faces.new(vs).material_index = mi

    def loft(self, rings, mi, cap0=True, cap1=True):
        """Faces between rings of points (each the same count), in order."""
        bm = self.bm
        R = [[bm.verts.new(Vector(p)) for p in ring] for ring in rings]
        n = len(R[0])
        for i in range(len(R) - 1):
            for k in range(n):
                bm.faces.new((R[i][k], R[i][(k + 1) % n], R[i + 1][(k + 1) % n], R[i + 1][k])).material_index = mi
        if cap0: bm.faces.new(list(reversed(R[0]))).material_index = mi
        if cap1: bm.faces.new(R[-1]).material_index = mi

    def build(self):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-5)
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me); self.bm.free()
        for p in me.polygons: p.use_smooth = False
        used = sorted({p.material_index for p in me.polygons})
        remap = {m: i for i, m in enumerate(used)}
        for p in me.polygons: p.material_index = remap[p.material_index]
        for m in used: me.materials.append(self.mats[m])
        o = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(o)
        if self.parent is not None:
            o.parent = self.parent.obj
        o.location = self.loc
        self.obj = o
        return o

def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    if parent is not None: o.parent = parent.obj if isinstance(parent, Part) else parent
    o.location = Vector(loc)
    return o

class Root:
    """An empty to hang a set of parts on (so `obj` works as a parent)."""
    def __init__(self, name, loc=(0, 0, 0), parent=None):
        self.obj = empty(name, loc, parent)

def export(path):
    bpy.ops.object.select_all(action='SELECT')
    tris = sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_normals=False, export_apply=True)
    print(os.path.basename(path), 'TRIS', tris, 'SIZE', os.path.getsize(path))
