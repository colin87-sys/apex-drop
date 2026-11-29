# PROTOTYPE: author a clip in Blender from game-space joint angles and export an armature-only glb.
#   PY=~/.apex-bpy/bin/python   (tools/models/blender/setup.sh)
#   $PY plans/rider-animation/proto/blender-clip/author.py
# The armature is the shared toy rig (tools/models/blender/toy/lib.py make_armature). Keys are written in GAME terms
# (the same Euler angles rider.js uses on its joints) and converted to Blender pose-bone matrices, so a clip made here
# plays back on the game's joints exactly (check.html measured 0.004 degrees and 0.01 mm of error).
# rig_rest.json = TOY_BONES/TOY_PARENT/TOY_REST/TOY_BIND_ROT from src/render/toy/rig.js.
import sys, json, math
import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../../../..'))
sys.path.insert(0, os.path.join(ROOT, 'tools/models/blender/toy'))
import bpy
from mathutils import Matrix, Euler, Vector
import lib
R = json.load(open(os.path.join(HERE, 'rig_rest.json')))
spec = json.load(open(os.path.join(HERE, 'board_land_hard.spec.json')))
lib.new_scene()
arm = lib.make_armature()
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # game -> blender axes
Ci = C.transposed()
def fk(rots, hipsY):
    out = {}
    for b in R['bones']:
        p = R['parent'][b]
        pos = Vector(R['rest'][b]); 
        if b == 'hips': pos = Vector((0, hipsY, 0))
        e = rots.get(b, [0, 0, 0])
        L = Matrix.Translation(pos) @ Euler(e, 'ZYX').to_matrix().to_4x4()  # three.js XYZ = Rx*Ry*Rz = Blender 'ZYX'
        out[b] = (out[p] @ L) if p else L
    return out
bind = fk({b: R['bind'].get(b, [0, 0, 0]) for b in R['bones']}, R['rest']['hips'][1])
C4 = C.to_4x4(); Ci4 = Ci.to_4x4()
K = {}
for b in R['bones']:
    O = arm.data.bones[b].matrix_local
    Jb = C4 @ bind[b] @ Ci4
    K[b] = Jb.inverted() @ O
act = bpy.data.actions.new(spec['name']); arm.animation_data_create(); arm.animation_data.action = act
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
for key in spec['keys']:
    W = fk({b: key['rot'].get(b, [0, 0, 0]) for b in R['bones']}, key['hipsY'])
    for b in R['bones']:  # parents first (TOY_BONES order is parent-first)
        pb = arm.pose.bones[b]
        pb.matrix = C4 @ W[b] @ Ci4 @ K[b]
        bpy.context.view_layer.update()
    for b in R['bones']:
        pb = arm.pose.bones[b]
        pb.keyframe_insert('rotation_quaternion', frame=key['f'])
        pb.keyframe_insert('location', frame=key['f'])
bpy.ops.object.mode_set(mode='OBJECT')
bpy.context.scene.frame_start = 0; bpy.context.scene.frame_end = spec['keys'][-1]['f']; bpy.context.scene.render.fps = spec['fps']
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'board_land_hard.glb'), export_format='GLB', use_selection=True, export_yup=True,
    export_animations=True, export_skins=True, export_frame_range=True, export_force_sampling=True, export_animation_mode='ACTIONS')
print('EXPORTED')
