import bpy, bmesh, math, mathutils, os
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.environ.get('SRC','art/landmarks/pagoda-source.glb'))
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]
def mat(name, hexc, em=None, ems=0.0, metal=0.0, rough=0.7):
    m=bpy.data.materials.new(name); m.use_nodes=True
    n=m.node_tree.nodes['Principled BSDF']
    n.inputs['Base Color'].default_value=(*lin(hexc),1); n.inputs['Metallic'].default_value=metal; n.inputs['Roughness'].default_value=rough
    if em: n.inputs['Emission Color'].default_value=(*lin(em),1); n.inputs['Emission Strength'].default_value=ems
    return m
M={
 'roof': mat('Roof slate','#5a6680'),
 'roofDark': mat('Roof slate shadow','#3c4458'),
 'gold': mat('Gold trim','#f2b41d', em='#6a4200', ems=0.6, metal=0.4, rough=0.4),
 'red': mat('Vermilion','#d83a1c', rough=0.55),
 'redDark': mat('Deep lacquer','#7a1410'),
 'plaster': mat('Cream plaster','#f1e4c8', rough=0.85),
 'glow': mat('Window glow','#ffd58a', em='#ffa53a', ems=2.2),
 'lattice': mat('Lattice','#4a1a10'),
 'stone': mat('Stone','#9a958e', rough=0.95),
 'stoneDark': mat('Stone dark','#6e6a66', rough=0.95),
}
remap={'Roof charcoal':'roof','Roof slate':'roof','Roof dusk violet':'roof','Roof deep violet':'roofDark','Roof shadow':'roofDark',
 'Ridge brass':'gold','Finial bronze':'gold','Vermilion':'red','Warm lacquer':'red','Deep lacquer':'redDark','Ivory plaster':'plaster',
 'Amber paper':'glow','Lantern core':'glow','Lantern rim':'lattice','Window lattice':'lattice',
 'Stone 1':'stoneDark','Stone 3':'stoneDark','Stone mortar':'stoneDark','Stone 2':'stone','Stone 4':'stone','Stone 5':'stone'}
for o in bpy.data.objects:
    if o.type!='MESH': continue
    for s in o.material_slots: s.material=M[remap[s.material.name]]
# Taper: scale each story about the axis, cumulative extra narrowing per tier
extra={1:1.0,2:0.96,3:0.92,4:0.87,5:0.82}
for o in bpy.data.objects:
    if o.type!='MESH': continue
    k=int(o.name[:2])
    if 1<=k<=5:
        f=extra[k]
        o.data.transform(mathutils.Matrix.Diagonal((f,f,1,1)))  # mesh space; check axes below
# Replace the finial with a tall ring spire (sorin)
fin=[o for o in bpy.data.objects if o.name.startswith('06')][0]
bb=[fin.matrix_world @ mathutils.Vector(c) for c in fin.bound_box]
zb=min(v.z for v in bb)
bpy.data.objects.remove(fin)
parts=[]
def add(op, **kw):
    op(**kw); o=bpy.context.active_object; parts.append(o); return o
H=9.0  # spire height
add(bpy.ops.mesh.primitive_cube_add, size=1, location=(0,0,zb+0.35)); parts[-1].scale=(1.5,1.5,0.7)
add(bpy.ops.mesh.primitive_cylinder_add, vertices=8, radius=0.16, depth=H, location=(0,0,zb+H/2))
for i in range(9):
    r=1.05-i*0.05
    add(bpy.ops.mesh.primitive_torus_add, major_radius=r, minor_radius=0.11, major_segments=16, minor_segments=6, location=(0,0,zb+1.2+i*0.62))
add(bpy.ops.mesh.primitive_cylinder_add, vertices=8, radius=0.55, depth=0.35, location=(0,0,zb+1.2+9*0.62))
add(bpy.ops.mesh.primitive_uv_sphere_add, segments=10, ring_count=7, radius=0.5, location=(0,0,zb+H-1.0))
add(bpy.ops.mesh.primitive_cone_add, vertices=6, radius1=0.22, depth=1.2, location=(0,0,zb+H-0.15))
for p in parts:
    p.data.materials.append(M['gold'])
# Join everything into one mesh, apply transforms
bpy.ops.object.select_all(action='DESELECT')
meshes=[o for o in bpy.data.objects if o.type=='MESH']
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
bpy.ops.object.join()
o=bpy.context.active_object
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
o.name='Pagoda'
# Clean: merge doubles and dissolve coplanar faces (keeps the shape, drops redundant tris)
bm=bmesh.new(); bm.from_mesh(o.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.5), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
bmesh.ops.triangulate(bm, faces=bm.faces)
bm.to_mesh(o.data); bm.free()
for e in list(bpy.data.objects):
    if e.type=='EMPTY': bpy.data.objects.remove(e)
R=float(os.environ.get('DEC','1'))
if R<1:
    d=o.modifiers.new('dec','DECIMATE'); d.ratio=R; d.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier='dec')
for p in o.data.polygons: p.use_smooth=False
if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
# drop unused material slots
bpy.ops.object.material_slot_remove_unused()
print('TRIS2',len(o.data.polygons),'MATS',len(o.material_slots))
bb=[mathutils.Vector(c) for c in o.bound_box]; print('BB',[round(min(v[i] for v in bb),2) for i in range(3)],[round(max(v[i] for v in bb),2) for i in range(3)])
bpy.ops.export_scene.gltf(filepath=os.environ.get('OUT','pagoda-edit.glb'), export_format='GLB', use_selection=False, export_apply=True, export_normals=os.environ.get('NORMALS','1')=='1')
