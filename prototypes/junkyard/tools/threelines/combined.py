# Export every Mesh named like "Combined Mesh (root: scene) N" from a scene bundle: per submesh, world-space vertices and triangles (npz).
import sys, re, numpy as np, UnityPy
B, out, names = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
env = UnityPy.load(B)
for obj in env.objects:
    if obj.type.name != 'Mesh': continue
    m = obj.read()
    if m.m_Name not in names: continue
    V = np.array(m.m_Vertices if hasattr(m, 'm_Vertices') and m.m_Vertices else [], float)
    try:
        from UnityPy.helpers.MeshHelper import MeshHandler
        h = MeshHandler(m); h.process(); V = np.array(h.m_Vertices, float).reshape(-1, 3); subs = h.get_triangles()
    except Exception as e:
        print('handler failed', e); continue
    d = {'v': V}
    for i, tri in enumerate(subs): d[f'f{i}'] = np.array(tri, np.int64).reshape(-1, 3)
    fn = f"{out}/{re.sub(r'[^A-Za-z0-9]+', '_', m.m_Name)}__{obj.assets_file.name.replace('/', '_')}__{obj.path_id}.npz"
    np.savez(fn, **d)
    print(m.m_Name, obj.assets_file.name, obj.path_id, V.shape, [len(s) for s in subs], V.min(0).round(1), V.max(0).round(1), flush=True)
