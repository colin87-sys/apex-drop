# THREE LINES detail pass: the real scene dressing beside a line, straight from its scene bundle (UnityPy): every active MeshRenderer within R m of the
# line's source path whose name is not a ridden feature, an LOD copy, a decal or a collider, with its world 4x4 (the Transform chain), its mesh (local
# vertices, deduplicated by mesh) and its colour (the material's main texture averaged over opaque pixels, times its colour). Render only.
#   python3 tools/threelines/scene_dress.py <line> <bundle> <census.json> <R> <out dir> [--exclude-go go,go,...] [--around x,z,r;...]
import sys, json, re, os, collections
import numpy as np, UnityPy
from UnityPy.helpers.MeshHelper import MeshHandler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import packs
line, B, census, R, out = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5]
excl = set(int(x) for x in (sys.argv[sys.argv.index('--exclude-go') + 1].split(',') if '--exclude-go' in sys.argv else []) if x)
os.makedirs(out, exist_ok=True)
P = getattr(packs, line)()['path']
# not dressing: the ridden features (built from the packs), their paint and molds, LOD copies and impostors, decals, colliders, helpers
SKIP = re.compile(r'Placer|Paint|Impost|LOD[1-9]|_lod[1-9]|ParkKickFeature|Jump Takeoff|^Rails? |Rail shapes|Rail Platform|RailSection|Landing|Butter pad|Boxes \d|'
                  r'Crater|Hip \d|Roller|Volcano|Spine|Decal|Logo_Decal|HB Mesh|Pastel park - Custom|^Fill|ShortStraightKicker|Kicker|^Cyl$|Collider|colider|'
                  r'^Cube$|^Plane$|BendyPart|LogRail|Wall \d\d - Mesh|Stairs \d\d - |Extra assets - Stairs|^segment$|^p$|ctrl point|Winch|Snow_Stairs|Stair_01|'
                  r'Whl |Caliper|Chairlift_Model|suspension_part|StairSet|Stair ledge|Stair_ledge|Wallride|WallRAIL|WallSlider|RoofRail|Flat pipe|Triple_Pipes|Garden Stairs|Ledge', re.I)
# --around x,z,r[;x,z,r]: also every instance within r m of these Unity-world points (the Petrov finish: the flat after the line's last rail)
AROUND = [tuple(float(v) for v in c.split(',')) for c in sys.argv[sys.argv.index('--around') + 1].split(';')] if '--around' in sys.argv else []
EXTRA = re.compile(sys.argv[sys.argv.index('--also-skip') + 1]) if '--also-skip' in sys.argv else None
rows = json.load(open(census))
cand = []
for r in rows:
    if not r['active'] or 'MeshRenderer' not in r['comps'] or 'MeshFilter' not in r['comps'] or r['go'] in excl: continue
    if SKIP.search(r['name']) or (EXTRA and EXTRA.search(r['name'])): continue
    x, z = r['M'][3], r['M'][11]
    if np.hypot(P[:, 0] - x, P[:, 2] - z).min() > R and not any(np.hypot(x - ax, z - az) <= ar for ax, az, ar in AROUND): continue
    cand.append(r)
print(line, 'candidates', len(cand), flush=True)
env = UnityPy.load(B)
OBJ = {o.path_id: o for o in env.objects}
tex_col, meshes, recs, combined, sub_n = {}, {}, [], {}, {}
TRI_CAP = 6000 # (an instance over this is a high-poly prop: a car wheel set, a chair of the lift)
def colour_of(mats):
    return [colour_one(mp) for mp in mats] or [([0.6, 0.6, 0.6], None)]
def colour_one(mp):
    for _ in [0]:
        if not mp.path_id: break
        try: m = mp.read()
        except Exception: break
        props = m.m_SavedProperties
        col = np.ones(3)
        for k, v in (props.m_Colors or []):
            if k in ('_Color', '_BaseColor', '_MainColor'): col = np.array([v.r, v.g, v.b]); break
        for k, te in (props.m_TexEnvs or []):
            if k not in ('_MainTex', '_BaseMap', '_BaseColorMap', '_Albedo'): continue
            tp = te.m_Texture
            if not tp.path_id: continue
            key = (tp.file_id, tp.path_id)
            if key not in tex_col:
                try:
                    im = tp.read().image.convert('RGBA').resize((64, 64))
                    a = np.asarray(im, float) / 255.0; msk = a[..., 3] > 0.5
                    tex_col[key] = (a[..., :3][msk].mean(0) if msk.any() else a[..., :3].reshape(-1, 3).mean(0)).tolist()
                except Exception as e:
                    tex_col[key] = None
            if tex_col[key] is not None: return (np.array(tex_col[key]) * col).tolist(), m.m_Name
        return col.tolist(), m.m_Name
    return [0.6, 0.6, 0.6], None
by_name = collections.Counter()
for r in cand:
    g = OBJ[r['go']].read()
    mf = mr = None
    for c in g.m_Component:
        pp = c.component if hasattr(c, 'component') else c[1]
        tn = pp.type.name
        if tn == 'MeshFilter': mf = pp.read()
        elif tn == 'MeshRenderer': mr = pp.read()
    if not mf or not mr or not mr.m_Enabled or not mf.m_Mesh.path_id: continue
    mp = mf.m_Mesh
    try: mesh = mp.read()
    except Exception: continue
    M = r['M']
    if mesh.m_Name.startswith('Combined Mesh'):
        # static-batched: the renderer's own submeshes of the combined mesh, already in world space (its matrix is the identity)
        sb = mr.m_StaticBatchInfo; first, count = sb.firstSubMesh, sb.subMeshCount
        if not count: continue
        ck = f'combined__{mp.path_id}'
        if ck not in combined:
            h = MeshHandler(mesh); h.process(); combined[ck] = (np.array(h.m_Vertices, float).reshape(-1, 3), h.get_triangles())
        CV, subs = combined[ck]
        parts = [np.array(subs[i], np.int64).reshape(-1, 3) for i in range(first, first + count)]
        F = np.concatenate(parts)
        used = np.unique(F); remap = -np.ones(len(CV), np.int64); remap[used] = np.arange(len(used))
        key = f'{ck}__sub{first}x{count}'
        meshes[key] = (CV[used], remap[F]); M = np.eye(4).reshape(-1).tolist(); sub_n[key] = [len(q) for q in parts]
    else:
        key = f'{re.sub(r"[^A-Za-z0-9_]+", "_", mesh.m_Name)}__{mp.path_id}'
        if key not in meshes:
            h = MeshHandler(mesh); h.process()
            V = np.array(h.m_Vertices, float).reshape(-1, 3)
            parts = [np.array(t, np.int64).reshape(-1, 3) for t in h.get_triangles()]
            F = np.concatenate(parts) if parts else np.zeros((0, 3), np.int64)
            meshes[key] = (V, F); sub_n[key] = [len(q) for q in parts]
    if len(meshes[key][1]) > TRI_CAP: continue
    cm = colour_of(mr.m_Materials); colour, mat = cm[0]
    recs.append(dict(go=r['go'], name=r['name'], M=M, batched=M is not r['M'], mesh=key, tris=int(len(meshes[key][1])), colour=[round(c, 4) for c in colour], material=mat,
                     subs=sub_n[key], colours=[[round(c, 4) for c in cc] for cc, _ in cm], materials=[n for _, n in cm]))
    by_name[re.sub(r'\s*\(\d+\)$', '', r['name'])[:40]] += len(meshes[key][1])
np.savez_compressed(f'{out}/{line}_dress.npz', **{f'{k}/v': v.astype(np.float32) for k, (v, f) in meshes.items()}, **{f'{k}/f': f.astype(np.int32) for k, (v, f) in meshes.items()})
json.dump(recs, open(f'{out}/{line}_dress.json', 'w'))
print(line, 'records', len(recs), 'meshes', len(meshes), 'tris', sum(r['tris'] for r in recs))
print(by_name.most_common(40))
