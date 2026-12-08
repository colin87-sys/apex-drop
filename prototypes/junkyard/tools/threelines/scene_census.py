# THREE LINES detail pass: every GameObject of a scene bundle with its world 4x4 (the Transform chain) and its components, for scene_dress.py.
#   python3 tools/threelines/scene_census.py <bundle> <out.json>
import UnityPy, numpy as np, sys, json, re, collections
B, out = sys.argv[1], sys.argv[2]
env = UnityPy.load(B)
T = {}; G = {}
for o in env.objects:
    if o.type.name == 'Transform': T[o.path_id] = o
    elif o.type.name == 'GameObject': G[o.path_id] = o
print('objects', len(T), len(G), flush=True)
def q2m(x, y, z, w):
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
rd = {}
def tr(tid):
    if tid not in rd: rd[tid] = T[tid].read()
    return rd[tid]
cache = {}
def world(tid):
    if tid in cache: return cache[tid]
    t = tr(tid); M = np.eye(4); q = t.m_LocalRotation; s = t.m_LocalScale; p = t.m_LocalPosition
    M[:3, :3] = q2m(q.x, q.y, q.z, q.w) * np.array([s.x, s.y, s.z]); M[:3, 3] = [p.x, p.y, p.z]
    if t.m_Father.path_id: M = world(t.m_Father.path_id) @ M
    cache[tid] = M; return M
rows = []
for gid, g in G.items():
    gg = g.read(); name = gg.m_Name
    tid = None; comps = []
    for c in gg.m_Component:
        pp = c.component if hasattr(c, 'component') else c[1]
        tn = pp.type.name if hasattr(pp, 'type') else ''
        comps.append(tn)
        if tn == 'Transform': tid = pp.path_id
    if tid is None or tid not in T: continue
    t = tr(tid)
    M = world(tid)
    rows.append({'go': gid, 'name': name, 'parent': t.m_Father.path_id, 'nchild': len(t.m_Children), 'M': [round(v, 4) for v in M.flatten().tolist()], 'comps': comps, 'active': bool(gg.m_IsActive)})
json.dump(rows, open(out, 'w'))
c = collections.Counter(re.sub(r'\s*\(\d+\)$', '', r['name']) for r in rows)
print(len(rows)); print(c.most_common(150))
