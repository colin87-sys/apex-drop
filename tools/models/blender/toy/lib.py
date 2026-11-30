"""APEX DROP toy-rider modelling helpers for Blender (bpy 4.2, headless).

Authoring happens in GAME coordinates (three.js: Y up, rider faces -Z, +X = rider's right) through
helpers that convert to Blender's Z-up space; the glTF exporter converts back on export.

Every object carries:
  - a default palette PART (+ shade step) that is written into the UVs as a palette-grid cell,
    optionally overridden per face by a painter(centre, normal) -> (part, shade) | None
  - a RIG tag that decides its skin weights (see weights_for)

Build flow:  new_scene() -> make objects with loft()/ellipsoid()/tube()/rbox()... -> finalize(...)
finalize() applies modifiers, paints palette UVs, computes skin weights, bakes AO into vertex
colours with Cycles, joins everything into one mesh and exports a skinned .glb.
"""
import bpy, bmesh, json, math, os
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
RIG = json.load(open(os.path.join(HERE, 'rig.json')))
PARTS = RIG['parts']
GRID_W, GRID_H = RIG['grid']
BONES = {b['name']: b for b in RIG['bones']}


def B(p):
    """game (x, y, z) -> blender (x, -z, y)"""
    return Vector((p[0], -p[2], p[1]))


def G(v):
    """blender -> game"""
    return Vector((v[0], v[2], -v[1]))


def bone_pos(name):
    return Vector(BONES[name]['head'])


def bone_point(name, x, y, z):
    m = BONES[name]['matrix']  # column-major 4x4, game space
    return Vector((m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]))


def bone_down(name):
    return (bone_point(name, 0, -1, 0) - bone_pos(name)).normalized()


J = {
    'hips': bone_pos('hips'), 'torso': bone_pos('torso'), 'neck': bone_pos('head'),
    'hipL': bone_pos('hipL'), 'hipR': bone_pos('hipR'), 'kneeL': bone_pos('kneeL'), 'kneeR': bone_pos('kneeR'),
    'shoulderL': bone_pos('armL'), 'shoulderR': bone_pos('armR'), 'elbowL': bone_pos('elbowL'), 'elbowR': bone_pos('elbowR'),
    'wristL': bone_point('elbowL', 0, -0.2, 0), 'wristR': bone_point('elbowR', 0, -0.2, 0),
    'handL': bone_point('elbowL', 0, -0.26, 0), 'handR': bone_point('elbowR', 0, -0.26, 0),
    'ankleL': bone_point('kneeL', 0, -0.36, 0), 'ankleR': bone_point('kneeR', 0, -0.36, 0),
    'head': bone_point('head', 0, 0.27, 0),
}


def smooth(a, b, x):
    if a == b:
        return 1.0 if x >= b else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------------------------------------
# scene
# ---------------------------------------------------------------------------------------------
def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.scale_length = 1.0
    world = bpy.data.worlds.new('World')
    sc.world = world
    world.light_settings.distance = 0.12
    return sc


def _link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def mesh_from(name, verts, faces, part='primary', shade=0, rig='torso', paint=None, smooth_shade=True):
    """verts in GAME coords."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(B(v)) for v in verts], [], faces)
    me.validate()
    if smooth_shade:
        for p in me.polygons:
            p.use_smooth = True
    obj = _link(bpy.data.objects.new(name, me))
    obj['part'] = part
    obj['shade'] = shade
    obj['rig'] = rig
    if paint:
        obj['_paint_id'] = _register_paint(paint)
    return obj


_PAINTERS = {}


def _register_paint(fn):
    k = len(_PAINTERS) + 1
    _PAINTERS[k] = fn
    return k


def superellipse(rx, rz, n, seg, phase=0.0):
    """ring points (x, z) of a superellipse; angle 0 = +X, pi/2 = -Z (front)"""
    pts = []
    for i in range(seg):
        a = phase + 2 * math.pi * i / seg
        c, s = math.cos(a), math.sin(a)
        x = rx * math.copysign(abs(c) ** (2 / n), c)
        z = -rz * math.copysign(abs(s) ** (2 / n), s)
        pts.append((x, z))
    return pts


def loft(name, sections, seg=16, cap0=True, cap1=True, **kw):
    """sections: list of dicts {c:(x,y,z), rx, rz, n=2, ox=0, oz=0, dz=0 (front push)}; a horizontal
    ring per section stacked along their centres (a vertical-ish body: torso, helmet, boot shaft)."""
    verts, faces = [], []
    for s in sections:
        c = s['c']
        for (x, z) in superellipse(s['rx'], s['rz'], s.get('n', 2.0), seg):
            front = max(0.0, -z / max(1e-6, s['rz']))
            verts.append((c[0] + x, c[1] + s.get('dy_front', 0.0) * front, c[2] + z - s.get('dz', 0.0) * front))
    R = len(sections)
    for r in range(R - 1):
        for i in range(seg):
            a, b = r * seg + i, r * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    if cap0:
        faces.append(tuple(reversed(range(0, seg))))
    if cap1:
        faces.append(tuple(range((R - 1) * seg, R * seg)))
    return mesh_from(name, verts, faces, **kw)


def tube(name, path, radii, seg=12, cap0=True, cap1=True, rz_scale=1.0, up=(0, 0, -1), **kw):
    """A tube along a polyline `path` (game coords) with per-point radius (number or (rx, rz))."""
    pts = [Vector(p) for p in path]
    verts, faces = [], []
    upv = Vector(up)
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = d.cross(upv)
        if side.length < 1e-4:
            side = d.cross(Vector((1, 0, 0)))
        side.normalize()
        fwd = side.cross(d).normalized()
        r = radii[i]
        rx, rz = (r, r * rz_scale) if not isinstance(r, (tuple, list)) else r
        for k in range(seg):
            a = 2 * math.pi * k / seg
            v = p + side * (math.cos(a) * rx) + fwd * (math.sin(a) * rz)
            verts.append(tuple(v))
    n = len(pts)
    for r in range(n - 1):
        for k in range(seg):
            a, b = r * seg + k, r * seg + (k + 1) % seg
            faces.append((a, a + seg, b + seg, b))
    if cap0:
        faces.append(tuple(range(0, seg)))
    if cap1:
        faces.append(tuple(reversed(range((n - 1) * seg, n * seg))))
    return mesh_from(name, verts, faces, **kw)


def ellipsoid(name, c, r, seg=16, rings=10, **kw):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = _link(bpy.data.objects.new(name, me))
    rx, ry, rz = r if isinstance(r, (tuple, list)) else (r, r, r)
    for v in me.vertices:
        g = G(v.co)
        v.co = B((c[0] + g.x * rx, c[1] + g.y * ry, c[2] + g.z * rz))
    for p in me.polygons:
        p.use_smooth = True
    obj['part'] = kw.get('part', 'primary')
    obj['shade'] = kw.get('shade', 0)
    obj['rig'] = kw.get('rig', 'torso')
    if kw.get('paint'):
        obj['_paint_id'] = _register_paint(kw['paint'])
    return obj


def rbox(name, c, size, bevel=0.02, segs=2, **kw):
    """Rounded box centred at c (game), size (w, h, d)."""
    w, h, d = size
    verts = [(c[0] + sx * w / 2, c[1] + sy * h / 2, c[2] + sz * d / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh_from(name, verts, faces, smooth_shade=False, **kw)
    if bevel > 0:
        m = obj.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = segs
        m.limit_method = 'NONE'
        obj['_smooth_after'] = 1
    return obj


def cylinder(name, c, r, h, seg=16, axis='y', **kw):
    verts, faces = [], []
    for k in range(2):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            u, v = math.cos(a) * r, math.sin(a) * r
            off = (k - 0.5) * h
            if axis == 'y':
                verts.append((c[0] + u, c[1] + off, c[2] + v))
            elif axis == 'x':
                verts.append((c[0] + off, c[1] + u, c[2] + v))
            else:
                verts.append((c[0] + u, c[1] + v, c[2] + off))
    for i in range(seg):
        faces.append((i, (i + 1) % seg, seg + (i + 1) % seg, seg + i))
    faces.append(tuple(reversed(range(seg))))
    faces.append(tuple(range(seg, 2 * seg)))
    obj = mesh_from(name, verts, faces, **kw)
    fix_normals(obj)
    return obj


def fix_normals(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()


def subsurf(obj, levels=2):
    m = obj.modifiers.new('subsurf', 'SUBSURF')
    m.levels = levels
    m.render_levels = levels
    return obj


def mirror_x(obj):
    m = obj.modifiers.new('mirror', 'MIRROR')
    m.use_axis[0] = True
    m.use_clip = False
    m.use_mirror_merge = False
    return obj


def solidify(obj, t=0.01):
    m = obj.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = t
    m.offset = 1
    return obj


def deform(obj, fn):
    """fn(game Vector) -> game Vector, applied to the base cage."""
    for v in obj.data.vertices:
        v.co = B(fn(G(v.co)))
    return obj


def duplicate(obj, name, mirror=False):
    o = obj.copy()
    o.data = obj.data.copy()
    o.name = name
    bpy.context.scene.collection.objects.link(o)
    if mirror:
        for v in o.data.vertices:
            v.co.x = -v.co.x
        o.data.flip_normals()
    return o


# ---------------------------------------------------------------------------------------------
# weights
# ---------------------------------------------------------------------------------------------
def _hand_w(p, s):
    """0 above the wrist .. 1 on the glove (skeleton v2 hand bone)."""
    t = (p - J['elbow' + s]).dot(bone_down('elbow' + s))
    return smooth(0.165, 0.215, t)


def _foot_w(p, s):
    """0 on the shin .. 1 below the ankle (skeleton v2 foot bone)."""
    t = (p - J['knee' + s]).dot(bone_down('knee' + s))
    return smooth(0.235, 0.305, t)


def _chest_w(p):
    """waist (torso bone) -> ribcage and shoulders (chest bone)"""
    return smooth(1.04, 1.15, p.y)


def weights_for(p, tag):
    """p: game Vector. Returns [(bone, w)]."""
    s = 'L' if p.x < 0 else 'R'
    # boots and gloves bound explicitly to a knee / elbow (one side only) get the v2 ankle / wrist split
    if tag in ('kneeL', 'kneeR'):
        w = _foot_w(p, tag[-1])
        return [(tag, 1 - w), ('foot' + tag[-1], w)]
    if tag in ('elbowL', 'elbowR'):
        w = _hand_w(p, tag[-1])
        return [(tag, 1 - w), ('hand' + tag[-1], w)]
    if tag == 'cape':
        # hangs from the collar (acc0): stiff at the top, swings fully from the shoulder blades down
        w = smooth(1.24, 1.08, p.y)
        return [('chest', 1 - w), ('acc0', w)]
    if tag == 'tail':
        # rides the seat (acc1), the root blends into the hips
        w = smooth(0.06, 0.2, p.z)
        return [('hips', 1 - w), ('acc1', w)]
    if tag in BONES:
        return [(tag, 1.0)]
    if tag == 'head':
        return [('head', 1.0)]
    if tag == 'hand':
        w = _hand_w(p, s)
        return [('elbow' + s, 1 - w), ('hand' + s, w)]
    if tag == 'foot':
        w = _foot_w(p, s)
        return [('knee' + s, 1 - w), ('foot' + s, w)]
    if tag == 'pelvis':
        hip = J['hip' + s]
        legw = smooth(hip.y, hip.y - 0.14, p.y) * smooth(0.02, 0.09, abs(p.x)) * 0.7
        return [('hips', 1 - legw), ('hip' + s, legw)]
    if tag == 'torso':
        wt = smooth(0.9, 1.04, p.y)
        wc = _chest_w(p)
        sh = J['shoulder' + s]
        cap = smooth(sh.y - 0.12, sh.y - 0.02, p.y) * smooth(abs(sh.x) - 0.06, abs(sh.x) + 0.02, abs(p.x)) * 0.45
        return [('hips', (1 - wt) * (1 - cap)), ('torso', wt * (1 - wc) * (1 - cap)), ('chest', wt * wc * (1 - cap)), ('arm' + s, cap)]
    if tag == 'leg':
        hip, knee = J['hip' + s], J['knee' + s]
        wh = smooth(hip.y + 0.04, hip.y - 0.08, p.y)
        wk = smooth(knee.y + 0.05, knee.y - 0.05, p.y)
        wf = _foot_w(p, s)
        return [('hips', 1 - wh), ('hip' + s, wh * (1 - wk)), ('knee' + s, wk * (1 - wf)), ('foot' + s, wk * wf)]
    if tag == 'arm':
        sh, el = J['shoulder' + s], J['elbow' + s]
        t1 = (p - sh).dot(bone_down('arm' + s))
        t2 = (p - el).dot(bone_down('elbow' + s))
        wa = smooth(-0.06, 0.03, t1)
        we = smooth(-0.04, 0.04, t2)
        wh = _hand_w(p, s)
        return [('chest', 1 - wa), ('arm' + s, wa * (1 - we)), ('elbow' + s, we * (1 - wh)), ('hand' + s, we * wh)]
    raise ValueError('unknown rig tag ' + tag)


# ---------------------------------------------------------------------------------------------
# palette UVs
# ---------------------------------------------------------------------------------------------
def cell_uv(part, shade=0):
    row = PARTS.index(part)
    col = max(0, min(4, int(round(shade)) + 2))
    # glTF/three uv: v measured from the top; Blender uv v is flipped by the exporter (v' = 1 - v)
    return ((col + 0.5) / GRID_W, 1.0 - (row + 0.5) / GRID_H)


def paint_uvs(obj):
    me = obj.data
    uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    painter = _PAINTERS.get(obj.get('_paint_id', 0))
    base = (obj.get('part', 'primary'), obj.get('shade', 0))
    mw = obj.matrix_world
    for poly in me.polygons:
        part, shade = base
        if painter:
            c = G(mw @ poly.center)
            n = G((mw.to_3x3() @ poly.normal).normalized())
            r = painter(c, n)
            if r:
                part = r[0] or part
                if len(r) > 1 and r[1] is not None:
                    shade = r[1]
        u, v = cell_uv(part, shade)
        for li in poly.loop_indices:
            uv.data[li].uv = (u, v)


# ---------------------------------------------------------------------------------------------
# finalize + export
# ---------------------------------------------------------------------------------------------
def make_armature():
    arm = bpy.data.armatures.new('ToyRig')
    obj = _link(bpy.data.objects.new('ToyRig', arm))
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for b in RIG['bones']:
        e = arm.edit_bones.new(b['name'])
        e.head = B(b['head'])
        e.tail = B(b['tail'])
        eb[b['name']] = e
    for b in RIG['bones']:
        if b['parent']:
            eb[b['name']].parent = eb[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


def _apply_all(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    if obj.get('_smooth_after'):
        for p in obj.data.polygons:
            p.use_smooth = True


def _assign_weights(obj):
    tag = obj.get('rig', 'torso')
    groups = {}
    for v in obj.data.vertices:
        p = G(obj.matrix_world @ v.co)
        ws = [(b, w) for b, w in weights_for(p, tag) if w > 0.002]
        ws.sort(key=lambda t: -t[1])
        ws = ws[:4]
        s = sum(w for _, w in ws) or 1.0
        for b, w in ws:
            if b not in groups:
                groups[b] = obj.vertex_groups.get(b) or obj.vertex_groups.new(name=b)
            groups[b].add([v.index], w / s, 'REPLACE')


def bake_ao(obj, samples=48, distance=0.1, strength=0.85):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.world.light_settings.distance = distance
    me = obj.data
    ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    me.color_attributes.active_color = ca
    mat = obj.data.materials[0]
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    # strength + keep glow/visor rows unshaded
    uv = me.uv_layers['UVMap']
    glow_rows = {PARTS.index('glow'), PARTS.index('glow2')}
    for poly in me.polygons:
        for li in poly.loop_indices:
            row = int((1.0 - uv.data[li].uv[1]) * GRID_H)
            c = ca.data[li].color
            a = c[0]
            k = 1.0 if row in glow_rows else 1.0 - strength * (1.0 - a)
            ca.data[li].color = (k, k, k, 1.0)


# triangle budgets per slot (whole rider <= ~15k incl. the screen)
BUDGET = {'head': 4200, 'top': 4600, 'bottom': 3200, 'feet': 2600}


def _tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def _decimate(o, ratio):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('dec', 'DECIMATE')
    m.decimate_type = 'COLLAPSE'
    m.ratio = ratio
    m.use_collapse_triangulate = False
    bpy.ops.object.modifier_apply(modifier=m.name)


def finalize(objects, out_path, palette=None, extras=None, screen=None, ao=True, name='part', budget=None):
    """Apply, decimate to the slot budget, paint, weight, join, bake AO and export a skinned glb.

    budget: max triangles (default from BUDGET by the name's slot: toy_<slot>_...). Smooth parts are
    collapsed evenly; small parts (< 300 tris) are left alone. Painting happens after decimation so
    palette regions stay crisp per face."""
    rig = make_armature()
    mat = bpy.data.materials.get('Wearables') or bpy.data.materials.new('Wearables')
    mat.use_nodes = True
    for o in objects:
        _apply_all(o)
    if budget is None:
        slot = name.split('_')[1] if name.startswith('toy_') and name.count('_') >= 1 else None
        budget = BUDGET.get(slot)
    if budget:
        total = sum(_tris(o) for o in objects)
        if total > budget:
            small = sum(_tris(o) for o in objects if _tris(o) < 300)
            ratio = max(0.12, (budget - small) / max(1, total - small))
            for o in objects:
                if _tris(o) >= 300:
                    _decimate(o, ratio)
    for o in objects:
        paint_uvs(o)
        _assign_weights(o)
        o.data.materials.clear()
        o.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    body.name = name
    body.data.name = name
    if ao:
        bake_ao(body)
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    body.parent = rig
    am = body.modifiers.new('rig', 'ARMATURE')
    am.object = rig
    if palette:
        body['toyPalette'] = json.dumps(palette)
    if extras:
        for k, v in extras.items():
            body[k] = json.dumps(v) if isinstance(v, (dict, list)) else v
    objs = [rig, body]
    if screen is not None:
        _apply_all(screen)
        sm = bpy.data.materials.get('Screen') or bpy.data.materials.new('Screen')
        screen.data.materials.clear()
        screen.data.materials.append(sm)
        vg = screen.vertex_groups.new(name='head')
        vg.add([v.index for v in screen.data.vertices], 1.0, 'REPLACE')
        screen.name = 'screen'
        screen.parent = rig
        sa = screen.modifiers.new('rig', 'ARMATURE')
        sa.object = rig
        tris += sum(len(p.vertices) - 2 for p in screen.data.polygons)
        objs.append(screen)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
        export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE', export_extras=True,
        export_skins=True, export_animations=False, export_morph=False, export_materials='EXPORT',
    )
    size = os.path.getsize(out_path)
    print(f'EXPORT {out_path} tris {tris} {size // 1024} KB')
    return tris
