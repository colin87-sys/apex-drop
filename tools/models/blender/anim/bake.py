"""Bake a vehicle's clips into Blender and export them as one armature-only glb (like BFCM's clips.glb).

  PY=/tmp/claude-0/bpyenv/bin/python           # or ~/.apex-bpy/bin/python (tools/models/blender/setup.sh)
  $PY tools/models/blender/anim/bake.py board   # board | ski | bike | wing | char | react | all
  node tools/anim/pack-clips.mjs                # glb -> runtime packs in public/assets/anim/

Writes tools/models/blender/anim/out/anim_<vehicle>.glb and anim_<vehicle>.blend (open it to scrub or tweak:
one action per clip on the 'AnimRig' armature, FK keys on every frame, 24 fps).

The armature is skeleton v2 (same bone names and bind pose as the game, tools/models/blender/toy/rig.json)
plus the vehicle's bones. Keys are written as pose-bone matrices converted from GAME-space world matrices
(the axis change and the per-bone rest correction K are the ones the prototype proved to 0.004 degrees).
"""
import sys, os, json, math, importlib, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Matrix, Vector, Quaternion
import posekit
from posekit import FK, BONES, PARENT, REST, BIND, VEH, E, TR, FPS
from builders import build

TOY_RIG = json.load(open(os.path.join(HERE, '..', 'toy', 'rig.json')))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # game -> blender axes
C4 = C.to_4x4()
Ci4 = C.transposed().to_4x4()


def B(p):
    return Vector((p[0], -p[2], p[1]))


def bind_world(vehicle):
    """game-space world matrices of every bone in the bind pose (rider A-pose, vehicle at rest)"""
    W = {}
    for b in FK:
        p = PARENT[b]
        L = TR(REST[b], E(*BIND[b]))
        W[b] = (W[p] @ L) if p else L
    for vb in VEH[vehicle]['bones']:
        W[vb['name']] = Matrix.Translation(Vector(posekit_rest_world(vehicle, vb['name'])))
    return W


def posekit_rest_world(vehicle, name):
    by = {b['name']: b for b in VEH[vehicle]['bones']}
    p = Vector((0, 0, 0))
    b = by[name]
    while b:
        p += Vector(b['rest'])
        b = by.get(b['parent']) if b['parent'] else None
    return p


def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS


def make_armature(vehicle):
    arm = bpy.data.armatures.new('AnimRig')
    obj = bpy.data.objects.new('AnimRig', arm)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for b in TOY_RIG['bones']:
        e = arm.edit_bones.new(b['name'])
        e.head = B(b['head'])
        e.tail = B(b['tail'])
        eb[b['name']] = e
    for b in TOY_RIG['bones']:
        if b['parent']:
            eb[b['name']].parent = eb[b['parent']]
    for vb in VEH[vehicle]['bones']:
        h = posekit_rest_world(vehicle, vb['name'])
        e = arm.edit_bones.new(vb['name'])
        e.head = B(h)
        e.tail = B(h + Vector((0, -0.12 if vb['name'].startswith('pole') else 0.12, 0)))
        eb[vb['name']] = e
    for vb in VEH[vehicle]['bones']:
        if vb.get('attach'):
            eb[vb['name']].parent = eb[vb['attach']['bone']]
        elif vb['parent']:
            eb[vb['name']].parent = eb[vb['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


def bake_clip(obj, clip, K, Orest):
    """Create one action with keys on every frame (location + quaternion per bone)."""
    act = bpy.data.actions.new(clip.name)
    act.use_fake_user = True
    act.id_root = 'OBJECT'
    names = [pb.name for pb in obj.pose.bones]
    frames = clip.frames()
    data = {n: {'loc': [], 'rot': []} for n in names}
    for t in frames:
        pose = build(clip.vehicle, clip.spec_at(t))
        W = pose.world()
        M = {}
        for n in names:
            M[n] = C4 @ W[n] @ Ci4 @ K[n]        # pose matrix in armature space
        for n in names:
            bone = obj.data.bones[n]
            if bone.parent:
                rel = bone.parent.matrix_local.inverted() @ bone.matrix_local
                basis = rel.inverted() @ M[bone.parent.name].inverted() @ M[n]
            else:
                basis = bone.matrix_local.inverted() @ M[n]
            loc, rot, _ = basis.decompose()
            data[n]['loc'].append(loc)
            data[n]['rot'].append(rot)
    for n in names:
        # keep quaternions in one hemisphere so interpolation never takes the long way round
        rots = data[n]['rot']
        for i in range(1, len(rots)):
            if rots[i].dot(rots[i - 1]) < 0:
                rots[i] = -rots[i]
        for path, comps, series in (('location', 3, data[n]['loc']), ('rotation_quaternion', 4, rots)):
            dp = 'pose.bones["%s"].%s' % (n, path)
            for c in range(comps):
                fc = act.fcurves.new(dp, index=c, action_group=n)
                fc.keyframe_points.add(len(frames))
                co = []
                for i, v in enumerate(series):
                    co += [i, v[c]]
                fc.keyframe_points.foreach_set('co', co)
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR'
                fc.update()
    # clip metadata travels in the action's custom properties (exported as glTF extras)
    act['apex'] = json.dumps({'loop': clip.loop, 'mask': clip.mask, 'events': clip.events, 'hold': clip.hold,
                              'ik': clip.ik, 'tags': clip.tags, 'duration': clip.duration})
    return act


def bake(vehicle):
    t0 = time.time()
    mod = importlib.import_module('clips_' + vehicle)
    clips = mod.clips()
    base_vehicle = clips[0].vehicle
    new_scene()
    obj = make_armature(base_vehicle)
    for pb in obj.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    Wb = bind_world(base_vehicle)
    K = {}
    Orest = {}
    for pb in obj.pose.bones:
        O = obj.data.bones[pb.name].matrix_local
        K[pb.name] = (C4 @ Wb[pb.name] @ Ci4).inverted() @ O
        Orest[pb.name] = O
    obj.animation_data_create()
    meta = []
    for clip in clips:
        act = bake_clip(obj, clip, K, Orest)
        # one muted NLA track per clip so the exporter (ACTIONS mode) and a person in Blender find them all
        tr = obj.animation_data.nla_tracks.new()
        tr.name = clip.name
        tr.strips.new(clip.name, 0, act)
        tr.mute = True
        meta.append({'name': clip.name, 'frames': len(clip.frames()), 'loop': clip.loop})
    obj.animation_data.action = bpy.data.actions[clips[0].name]
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = max(m['frames'] for m in meta) - 1
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    glb = os.path.join(OUT, 'anim_%s.glb' % vehicle)
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True,
                              export_animations=True, export_skins=True, export_frame_range=False,
                              export_force_sampling=True, export_animation_mode='ACTIONS', export_extras=True,
                              export_def_bones=False, export_optimize_animation_size=False)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'anim_%s.blend' % vehicle), compress=True)
    # manifest of the clip metadata for the packer (glTF extras on animations are not always kept)
    json.dump({'vehicle': base_vehicle, 'fps': FPS, 'clips': [
        {'name': c.name, 'loop': c.loop, 'mask': c.mask, 'events': c.events, 'hold': c.hold, 'ik': c.ik,
         'tags': c.tags, 'duration': c.duration} for c in clips]},
        open(os.path.join(OUT, 'anim_%s.json' % vehicle), 'w'), indent=1)
    # round-trip reference: the authored game-space local rotations / translations at a few frames per clip,
    # compared with the packed runtime data by tests/anim-clips.test.mjs (plan: under 0.05 degrees)
    check = {}
    for clip in clips:
        fr = clip.frames()
        picks = sorted(set([0, len(fr) // 2, len(fr) - 1]))
        rows = []
        for i in picks:
            pose = build(clip.vehicle, clip.spec_at(fr[i]))
            rows.append({'frame': i, 'rot': {b: [q.x, q.y, q.z, q.w] for b, q in pose.rot.items()},
                         'pos': {b: list(v) for b, v in pose.pos.items()}})
        check[clip.name] = rows
    json.dump(check, open(os.path.join(OUT, 'anim_%s.check.json' % vehicle), 'w'))
    print('BAKED', vehicle, len(clips), 'clips', '%.1fs' % (time.time() - t0), glb)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    which = args or ['board']
    if which == ['all']:
        which = ['board', 'ski', 'bike', 'wing', 'char', 'react']
    for v in which:
        bake(v)
    sys.stdout.flush()
    os._exit(0)  # skip bpy's teardown (it can segfault on exit in the pip module)
