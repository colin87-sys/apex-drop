# THREE LINES rideable scenery: the real colliders of the scene beside a line (the owner's playtest: "a few objects or rails or buildings can't be ridden").
# The detail pass drew the scene's props but gave them no collision. Here every enabled, solid (not trigger, not a moving Rigidbody) Box, Capsule and
# Mesh collider within R m of the line's source path is read from the bundle (UnityPy) into world space, except those of the ridden features (the
# records' own GameObjects and their children, already built from the packs).
#   python3 tools/threelines/scene_colliders.py <line> <bundle> <census.json> <R> <records go ids, comma separated> <out.json>
# Output: { boxes: [{go, name, c: 8 corners}], capsules: [{go, name, a, b, r}], meshes: [{go, name, tri}] }, Unity world (x, y, z).
import sys, json, os, re, collections
import numpy as np, UnityPy
from UnityPy.helpers.MeshHelper import MeshHandler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import packs
line, B, census, R, recs, out = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5], sys.argv[6]
P = getattr(packs, line)()['path']
rows = json.load(open(census)); by = {r['go']: r for r in rows}
rec_go = set(int(x) for x in recs.split(',') if x)
# not scenery: helpers and soft volumes that the rider passes through in the game too, and the moving parts
SKIP = re.compile(r'LowSpeed|Trigger|Spawn|Audio|Camera|Bounds|Kill|Respawn|Finish|Checkpoint|Gate|Zone|Volume|Wind|Water|Particle|Whl|Wheel|CHAIR|Chairlift|Winch', re.I)
def under_record(g):
    n = 0
    while g in by and n < 30:
        if g in rec_go: return True
        g = by[g]['parent']; n += 1
    return False
def active_chain(g):
    n = 0
    while g in by and n < 30:
        if not by[g]['active']: return False
        g = by[g]['parent']; n += 1
    return True
def near(M):
    return np.hypot(P[:, 0] - M[0, 3], P[:, 2] - M[2, 3]).min() <= R
env = UnityPy.load(B)
OBJ = {o.path_id: o for o in env.objects}
boxes, caps, meshes, skipped = [], [], [], collections.Counter()
mesh_cache = {}
TRI_CAP = 4000
for o in env.objects:
    tn = o.type.name
    if tn not in ('BoxCollider', 'CapsuleCollider', 'MeshCollider'): continue
    try: c = o.read()
    except Exception: skipped['unreadable'] += 1; continue
    g = c.m_GameObject.path_id
    if g not in by: skipped['no go'] += 1; continue
    r = by[g]
    if not getattr(c, 'm_Enabled', True) or getattr(c, 'm_IsTrigger', False): skipped['trigger/off'] += 1; continue
    if 'Rigidbody' in r['comps']: skipped['rigidbody'] += 1; continue
    if SKIP.search(r['name']): skipped['name'] += 1; continue
    M = np.array(r['M']).reshape(4, 4)
    if not near(M): continue
    if not active_chain(g): skipped['inactive'] += 1; continue
    if under_record(g): skipped['feature'] += 1; continue
    W = lambda p: (M @ np.array([p[0], p[1], p[2], 1.0]))[:3]
    if tn == 'BoxCollider':
        ce, sz = c.m_Center, c.m_Size
        cs = [W([ce.x + sx * sz.x / 2, ce.y + sy * sz.y / 2, ce.z + sz_ * sz.z / 2]) for sx in (-1, 1) for sy in (-1, 1) for sz_ in (-1, 1)]
        boxes.append({'go': g, 'name': r['name'], 'c': [[round(float(v), 3) for v in p] for p in cs]})
    elif tn == 'CapsuleCollider':
        ce, d = c.m_Center, c.m_Direction
        ax = np.zeros(3); ax[d] = 1
        sc = np.linalg.norm(M[:3, :3], axis=0)
        rad = c.m_Radius * max(sc[i] for i in range(3) if i != d)
        half = max(0.0, c.m_Height * sc[d] / 2 - rad) / sc[d]
        cc = np.array([ce.x, ce.y, ce.z])
        caps.append({'go': g, 'name': r['name'], 'a': [round(float(v), 3) for v in W(cc - ax * half)], 'b': [round(float(v), 3) for v in W(cc + ax * half)], 'r': round(float(rad), 3)})
    else:
        mp = c.m_Mesh
        if not mp.path_id or mp.path_id not in OBJ: skipped['no mesh'] += 1; continue
        if mp.path_id not in mesh_cache:
            try:
                m = OBJ[mp.path_id].read(); h = MeshHandler(m); h.process()
                V = np.array(h.m_Vertices, float).reshape(-1, 3)
                F = np.concatenate([np.array(t, int).reshape(-1, 3) for t in h.get_triangles()]) if h.get_triangles() else np.zeros((0, 3), int)
                mesh_cache[mp.path_id] = (V, F)
            except Exception as e:
                mesh_cache[mp.path_id] = None
        vf = mesh_cache[mp.path_id]
        if vf is None or len(vf[1]) == 0: skipped['bad mesh'] += 1; continue
        V, F = vf
        if len(F) > TRI_CAP: skipped['too big'] += 1; continue
        Wv = (M[:3, :3] @ V.T).T + M[:3, 3]
        meshes.append({'go': g, 'name': r['name'], 'tri': [round(float(v), 3) for v in Wv[F].reshape(-1)]})
json.dump({'line': line, 'R': R, 'boxes': boxes, 'capsules': caps, 'meshes': meshes}, open(out, 'w'))
name = lambda s: re.sub(r'\s*\(\d+\)$', '', s)
print(line, 'boxes', len(boxes), 'capsules', len(caps), 'meshes', len(meshes), 'mesh tris', sum(len(m['tri']) // 9 for m in meshes), 'skipped', dict(skipped))
for k, L in (('boxes', boxes), ('capsules', caps), ('meshes', meshes)):
    print(' ', k, collections.Counter(name(x['name']) for x in L).most_common(30))
