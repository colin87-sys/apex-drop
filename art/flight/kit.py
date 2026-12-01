# Shared helpers for the flight obstacle models (art/flight/*-build.py), run with Blender's Python
# module (pip install bpy). Same conventions as art/landmarks: Blender axes, Z up, metres, flat
# materials, no textures, exported without normals so the game shades them faceted.
#
# Every flight piece exports two meshes so the game can colour the lit edge per state (next target,
# taken, missed) without touching the rock:
#   'Body'  the object itself, in a handful of flat materials
#   'Trim'  the lit edge that marks the opening (one material; the game swaps in its own)
import bpy, bmesh, math, random
from mathutils import Matrix, Vector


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


class Kit:
    """A bmesh being built, with material indices into `mats`."""

    def __init__(self, seed=1):
        self.bm = bmesh.new()
        self.rng = random.Random(seed)

    def _tag(self, verts, m):
        for f in {f for v in verts for f in v.link_faces}: f.material_index = m

    def box(self, c, s, m, rx=0.0, ry=0.0, rz=0.0):
        """Box centred at c, size s, rotated rx about X, ry about Y, then rz about Z."""
        res = bmesh.ops.create_cube(self.bm, size=1.0)
        M = (Matrix.Translation(Vector(c)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y')
             @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((*s, 1)))
        bmesh.ops.transform(self.bm, matrix=M, verts=res['verts'])
        self._tag(res['verts'], m)
        return res['verts']

    def beam(self, a, b, w, m, h=None, roll=0.0):
        """A square member from a to b, w wide (h deep)."""
        a, b = Vector(a), Vector(b)
        d = b - a
        res = bmesh.ops.create_cube(self.bm, size=1.0)
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        M = Matrix.Translation((a + b) / 2) @ rot @ Matrix.Rotation(roll, 4, 'Z') @ Matrix.Diagonal((w, h or w, d.length, 1))
        bmesh.ops.transform(self.bm, matrix=M, verts=res['verts'])
        self._tag(res['verts'], m)
        return res['verts']

    def hull(self, pts, m):
        """Convex hull of a point cloud: a faceted chunk (wedge blocks, rocks, ice)."""
        vs = [self.bm.verts.new(p) for p in pts]
        res = bmesh.ops.convex_hull(self.bm, input=vs)
        geom = res['geom']
        for v in res.get('geom_unused', []) + res.get('geom_interior', []):
            if isinstance(v, bmesh.types.BMVert) and v.is_valid and not v.link_faces: self.bm.verts.remove(v)
        verts = [g for g in geom if isinstance(g, bmesh.types.BMVert)]
        self._tag(verts, m)
        return verts

    def rock(self, c, s, m, n=10, jag=0.35):
        """A lumpy rock: a hull of jittered points on an ellipsoid of radii s."""
        r = self.rng
        pts = []
        for i in range(n):
            # spread directions with a golden spiral, then jitter
            y = 1 - 2 * (i + 0.5) / n; rr = math.sqrt(1 - y * y); th = i * 2.39996
            d = Vector((math.cos(th) * rr, math.sin(th) * rr, y))
            k = 1 + (r.random() * 2 - 1) * jag
            pts.append(Vector(c) + Vector((d.x * s[0] * k, d.y * s[1] * k, d.z * s[2] * k)))
        return self.hull(pts, m)

    def spike(self, top, length, w, m, tilt=0.0, n=5):
        """A hanging icicle: a cone pointing down from `top`."""
        r = self.rng
        a0 = r.random() * 6.28
        ring = [Vector(top) + Vector((math.cos(a0 + i * 6.283 / n) * w * (0.8 + 0.4 * r.random()),
                                      math.sin(a0 + i * 6.283 / n) * w * (0.8 + 0.4 * r.random()), 0)) for i in range(n)]
        tip = Vector(top) + Vector((tilt, 0, -length))
        return self.hull(ring + [tip], m)

    def to_object(self, name, mats):
        bm = self.bm
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = False
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        for mm in mats: me.materials.append(mm)
        bpy.context.view_layer.objects.active = o
        for ob in bpy.context.scene.objects: ob.select_set(ob is o)
        bpy.ops.object.material_slot_remove_unused()
        return o


def export(out, objs):
    tris = 0
    for o in objs: tris += len(o.data.polygons)
    print('TRIS', tris, ' '.join(f'{o.name}={len(o.data.polygons)}' for o in objs))
    for ob in bpy.context.scene.objects: ob.select_set(ob in objs)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_normals=False, export_apply=True,
                              use_selection=True)
    return tris
