# THREE LINES: read placements straight from a scene bundle (UnityPy): for each placement root (GameObject path id), every transform beneath it with its world 4 x 4
#   from the Transform chain, its components, and the non-batched meshes it uses (local vertices, npz).  python3 tools/threelines/scene_extract.py <bundle> <out> <go> ...
# world 4x4 of every transform under the given placement roots (GO path ids), from the scene's Transform chain; the meshes they use (non-batched: local verts)
import UnityPy, numpy as np, sys, json, os
from UnityPy.helpers.MeshHelper import MeshHandler
B, out = sys.argv[1], sys.argv[2]; ids = list(map(int, sys.argv[3:]))
os.makedirs(out, exist_ok=True)
env = UnityPy.load(B)
T = {}; G = {}
for o in env.objects:
    if o.type.name == 'Transform': T[o.path_id] = o
    elif o.type.name == 'GameObject': G[o.path_id] = o
cache = {}
def q2m(x, y, z, w):
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def local(t):
    M = np.eye(4); q = t.m_LocalRotation; s = t.m_LocalScale; p = t.m_LocalPosition
    M[:3, :3] = q2m(q.x, q.y, q.z, q.w) * np.array([s.x, s.y, s.z]); M[:3, 3] = [p.x, p.y, p.z]; return M
def world(tid):
    if tid in cache: return cache[tid]
    t = T[tid].read(); M = local(t)
    if t.m_Father.path_id: M = world(t.m_Father.path_id) @ M
    cache[tid] = M; return M
meshes = {}
combined = {}
def batched(pp, first, count):
    """A static-batched renderer's own triangles: submeshes first .. first + count - 1 of its Combined Mesh (world space), saved as npz."""
    m = pp.read(); ck = f'{m.m_Name}__{pp.path_id}'
    if ck not in combined:
        h = MeshHandler(m); h.process(); combined[ck] = (np.array(h.m_Vertices, float).reshape(-1, 3), h.get_triangles())
    V, subs = combined[ck]
    F = np.concatenate([np.array(subs[i], np.int64).reshape(-1, 3) for i in range(first, first + count)])
    used = np.unique(F); remap = -np.ones(len(V), np.int64); remap[used] = np.arange(len(used))
    key = f'{ck}__sub{first}x{count}'
    np.savez(f'{out}/{key}.npz', v=V[used], f=remap[F]); meshes[key] = len(used)
    return key
def mesh_of(pp):
    m = pp.read(); key = f'{m.m_Name}__{pp.path_id}'
    if key not in meshes and not m.m_Name.startswith('Combined Mesh'):
        h = MeshHandler(m); h.process(); V = np.array(h.m_Vertices, float).reshape(-1, 3); subs = h.get_triangles()
        F = np.concatenate([np.array(s, np.int64).reshape(-1, 3) for s in subs]) if subs else np.zeros((0, 3), int)
        np.savez(f'{out}/{key}.npz', v=V, f=F); meshes[key] = len(V)
    return key, m.m_Name
res = {}
def walk(tid, path, acc):
    t = T[tid].read(); g = t.m_GameObject.read(); gid = t.m_GameObject.path_id
    ent = dict(name=g.m_Name, go=gid, path=path + [g.m_Name], active=bool(g.m_IsActive), wm=world(tid).reshape(-1).tolist(), comps=[])
    for c in g.m_Component:
        pp = c.component if hasattr(c, 'component') else c[1]
        tn = pp.type.name; e = dict(type=tn)
        try:
            if tn == 'MeshFilter': e['mesh'] = mesh_of(pp.read().m_Mesh)
            elif tn == 'MeshCollider':
                mc = pp.read(); e['mesh'] = mesh_of(mc.m_Mesh) if mc.m_Mesh.path_id else None; e['enabled'] = bool(mc.m_Enabled); e['convex'] = bool(getattr(mc, 'm_Convex', False))
            elif tn == 'MeshRenderer':
                r = pp.read(); sb = getattr(r, 'm_StaticBatchInfo', None); e['enabled'] = bool(r.m_Enabled)
                if sb is not None: e['static_batch'] = [sb.firstSubMesh, sb.subMeshCount]
                mf = [x for x in g.m_Component if (x.component if hasattr(x, 'component') else x[1]).type.name == 'MeshFilter']
                if sb is not None and sb.subMeshCount and mf:
                    mm = (mf[0].component if hasattr(mf[0], 'component') else mf[0][1]).read().m_Mesh
                    if mm.path_id and mm.read().m_Name.startswith('Combined Mesh'): e['world_mesh'] = batched(mm, sb.firstSubMesh, sb.subMeshCount)
            elif tn == 'CapsuleCollider':
                c = pp.read(); e.update(center=[c.m_Center.x, c.m_Center.y, c.m_Center.z], radius=c.m_Radius, height=c.m_Height, direction=c.m_Direction,
                                        enabled=bool(c.m_Enabled), trigger=bool(c.m_IsTrigger))
            elif tn == 'MonoBehaviour':
                b = pp.read(); e['script'] = b.m_Script.read().m_ClassName if b.m_Script.path_id else None; e['enabled'] = bool(b.m_Enabled)
                e['sbroot'] = getattr(getattr(r, 'm_StaticBatchRoot', None), 'path_id', None)
            elif tn == 'BoxCollider':
                b = pp.read(); e['center'] = [b.m_Center.x, b.m_Center.y, b.m_Center.z]; e['size'] = [b.m_Size.x, b.m_Size.y, b.m_Size.z]; e['enabled'] = bool(b.m_Enabled); e['trigger'] = bool(b.m_IsTrigger)
        except Exception as ex: e['err'] = str(ex)[:100]
        ent['comps'].append(e)
    acc.append(ent)
    for ch in t.m_Children: walk(ch.path_id, path + [g.m_Name], acc)
for gid in ids:
    g = G[gid].read()
    tid = [ (c.component if hasattr(c,'component') else c[1]).path_id for c in g.m_Component if (c.component if hasattr(c,'component') else c[1]).type.name == 'Transform'][0]
    acc = []; walk(tid, [], acc); res[gid] = acc
    print(gid, g.m_Name, len(acc), flush=True)
json.dump(res, open(f'{out}/placements.json', 'w'), indent=0)
print('meshes', meshes)
