# THREE LINES, the whole of Peak Park (owner, 2026-12-08: "the whole park"): adds every other active Peak Park placement (TOP, MID and BOTTOM) to the
# generated data, extends the Peak guide down the race course to its finish (the mission ghost past TraversalPoint 6, to TraversalPoint 14 and the
# stop) with the lift gate there, and packs the widened heightfield (peak_whole_terrain.py). Works on the generated data in
# src/park/layout/threelines/data: the Maple and Petrov records, meshes and cells are carried over unchanged.
#   Each new record is built as spec.py builds Peak's (spec.Peak.record: the COL meshes at their recorded transform, the rail capsules), moved by Peak's
#   block. A ParkKickFeature08 or take-off the pack did not measure (BOTTOM is outside its box) gets its lip from its own collider (derived_takeoff).
#   Scenery (rocks, pillars, flags, houses, eagles, frames, billboards) anywhere in the park: the baked world mesh where the pack has one, else every
#   active, enabled, non-batched LOD0 renderer's local mesh at its world matrix (no collision, as the strip's scenery).
#   Run once, on the strip's data (git: the data before this tool). 
#   TL_PACKS=/mnt/project-files/three-lines python3 -I tools/threelines/peak_whole.py <data dir> <work dir (peak_whole_terrain.py's)>
import sys, os, json, re, zlib, base64, hashlib, ast
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import spec, meshio
from blocks import Block
from spec import SCALE

DATA, WORK = sys.argv[1], sys.argv[2]
SP = 0.9765625
F = json.loads(zlib.decompress(base64.b64decode(open(f'{DATA}/features.b64.txt').read())))
MESHES = json.load(open(f'{DATA}/meshes.json'))
R = spec.Peak()
PK = R.r
BK = F['BLOCKS']['peak']
B = Block(BK['turn_cw_deg'] // 90, BK['t_cells'], BK['dy_m']); B.units = BK['units']
base = -round(F['FRAME']['y0'] / SCALE)
lit = lambda v: (json.loads(v) if v.strip().startswith('[') else ast.literal_eval(v)) if isinstance(v, str) else v

# ---- which placements: every active rideable Peak Park placement not built yet (the strip's 67 stay as they are) ----
md = json.load(open(f'{PK}/peakpark_map_data.json'))
built = {r['src'] for r in F['RECORDS'] if r['line'] == 'peak'}
want = {}
for c in ('kickers', 'rail_pieces', 'bend_rails', 'pipes_and_shapes'):
    for q in md[c]:
        if not q.get('active_in_hierarchy'): continue
        go = int(q.get('placement_go') or q['go']) if c == 'bend_rails' else int(q['go'])
        # Helipad (4) stands on the hub pad (the strip left it out for the same reason)
        if f'go{go}' in built or 'Helipad' in (q.get('name') or ''): continue
        want.setdefault(go, (c, q.get('group')))
print('new placements', len(want), flush=True)


def derived_takeoff(go, W, Fc):
    """A take-off the pack did not measure, from its own collider (Petrov.derived_takeoff's way): the riding axis up its top's slope (a plane fitted to
    the top on a 0.25 m grid), the centreline at mid width, the lip at the profile's top, the angle over the last 3 m."""
    lo, hi = W[:, [0, 2]].min(0), W[:, [0, 2]].max(0)
    G = [(x, z, meshio.top_at(W, Fc, x, z)) for x in np.arange(lo[0], hi[0], 0.25) for z in np.arange(lo[1], hi[1], 0.25)]
    G = np.array([g for g in G if not np.isnan(g[2])])
    if len(G) < 10: return None
    a = -np.linalg.lstsq(np.c_[G[:, 0], G[:, 1], np.ones(len(G))], G[:, 2], rcond=None)[0][:2]  # downhill of the top is backwards: up the ramp is forward
    a = -a
    a = a / np.linalg.norm(a); n = np.array([-a[1], a[0]])
    xz = W[:, [0, 2]]; pn, pa = xz @ n, xz @ a; cn = (pn.min() + pn.max()) / 2
    ss = np.arange(pa.min() - 0.1, pa.max() + 0.1, 0.05)
    h = np.array([meshio.top_at(W, Fc, *(a * s + n * cn)) for s in ss]); ok = ~np.isnan(h); ss, h = ss[ok], h[ok]
    if len(ss) < 10: return None
    i = int(np.argmax(h)); lip = a * ss[i] + n * cn; y3 = np.interp(ss[i] - 3, ss, h)
    lxyz = [float(lip[0]), float(h[i]), float(lip[1])]
    ang = float(np.degrees(np.arctan2(h[i] - y3, 3)))
    return dict(launch_xyz=lxyz, lip_xyz=lxyz, forward_xz=a.tolist(), heading_deg=float(np.degrees(np.arctan2(a[0], a[1])) % 360), angle_deg=ang,
                lip_angle_deg=ang, width_m=float(pn.max() - pn.min()), length_m=float(ss[i] - ss[0]), lip_height_m=float(h[i] - h.min()), v_real=None, flights=None,
                source='derived from the COL (peakpark_top extra), no pack take-off')


# a take-off the pack did not measure, from a measured placement of the same prefab: the reference's launch point and forward in its own collider's frame
# (the first ground part's matrix), carried through this placement's matrix. ParkKickFeature08s and Jump Takeoffs share one collider mesh per prefab
# (the pack's own lips; the angle is the reference's, a placement's scale stretches its length and width)
def prefab(name): return re.sub(r'\s*\(\d+\)$', '', name).strip()
REF = {}
def ref_takeoff(name, O):
    k = prefab(name)
    if k in REF: return REF[k]
    REF[k] = None
    for go, j in R.jumps.items():
        if prefab(j.get('name') or R.pall.get(go, {}).get('name', '')) != k: continue
        rr = R.record(go, O); gp = [p for p in rr['parts'] if p['role'] == 'ground']
        if not gp or not rr.get('takeoff'): continue
        M = np.array(gp[0]['matrix'], float).reshape(4, 4); Mi = np.linalg.inv(M); t = rr['takeoff']
        f3 = np.array([t['forward_xz'][0], 0, t['forward_xz'][1]])
        REF[k] = dict(go=go, launch=(Mi @ np.r_[t['launch_xyz'], 1])[:3], lip=(Mi @ np.r_[t['lip_xyz'], 1])[:3], fwd=Mi[:3, :3] @ f3, t=t, scale=np.linalg.norm(M[:3, :3], axis=0))
        break
    return REF[k]
def carried_takeoff(rec, O):
    ref = ref_takeoff(rec['name'], O)
    gp = [p for p in rec['parts'] if p['role'] == 'ground']
    if not ref or not gp: return None
    M = np.array(gp[0]['matrix'], float).reshape(4, 4)
    la, li = (M @ np.r_[ref['launch'], 1])[:3], (M @ np.r_[ref['lip'], 1])[:3]
    f = M[:3, :3] @ ref['fwd']; f = np.array([f[0], f[2]]); f /= np.linalg.norm(f)
    k = float(np.mean(np.linalg.norm(M[:3, :3], axis=0) / ref['scale']))
    t = ref['t']
    # the lip and angle from this placement's own collider (a MeshModifier's scale is not uniform, and some placements are mirrored: the reference's
    # lip, angle and riding sense do not carry): the top along the carried axis; the lip is its highest point, the ramp the side with more top under it
    W = meshio.apply(M, O.meshes[gp[0]['mesh']][0].astype(float)); Fc = O.meshes[gp[0]['mesh']][1]
    ss = np.arange(-30, 30.01, 0.1)
    h = np.array([meshio.top_at(W, Fc, la[0] + f[0] * d, la[2] + f[1] * d) for d in ss]); ok = ~np.isnan(h)
    if ok.sum() < 20: return None
    i = int(np.nanargmax(np.where(ok, h, -np.inf)))
    if ok[:i].sum() < ok[i + 1:].sum(): f = -f; ss = -ss[::-1]; h = h[::-1]; ok = ok[::-1]; i = len(ss) - 1 - i  # the ramp ahead of the max: ridden the other way
    la = np.array([la[0] + f[0] * ss[i], h[i], la[2] + f[1] * ss[i]]); li = la
    y3 = np.interp(ss[i] - 3, ss[ok], h[ok])
    ang = float(np.degrees(np.arctan2(h[i] - y3, 3)))
    return dict(launch_xyz=la.tolist(), lip_xyz=li.tolist(), forward_xz=f.tolist(), heading_deg=float(np.degrees(np.arctan2(f[0], f[1])) % 360),
                angle_deg=ang, lip_angle_deg=ang, width_m=t['width_m'] * k, length_m=t['length_m'] * k, lip_height_m=t['lip_height_m'] * k,
                v_real=t.get('v_real'), flights=None, source=f'carried from go{ref["go"]} (same prefab, peakpark_top/jumps.json) through its own matrix')

O = spec.Out()
recs, skipped = [], []
# Helipad (4) on the hub pad, and ParkKickFeature08 (104) and (137) 41 m and 92 m from the hub: the hub and Maple's start keep their ground there, so these
# two would stand 8 to 15 m under it (left out)
LEFT_OUT = {1058: 'ParkKickFeature08 (104): under the hub ground', 1040: 'ParkKickFeature08 (137): under the hub ground'}
for go, (cat, grp) in sorted(want.items()):
    if go in LEFT_OUT: skipped.append((go, LEFT_OUT[go])); continue
    try:
        rec = R.record(go, O)
    except Exception as e:  # noqa: BLE001 (reported, not hidden)
        skipped.append((go, f'{type(e).__name__}: {e}')); continue
    if not rec['parts']:
        skipped.append((go, rec['name'] + ': no collider, rail or mesh in the pack')); continue
    if rec['kind'] == 'kicker' and not rec.get('takeoff'):
        t = carried_takeoff(rec, O)
        if t: rec['takeoff'] = t
    if rec['kind'] == 'kicker' and not rec.get('takeoff'):
        gp = [p for p in rec['parts'] if p['role'] == 'ground']
        if gp:
            V, Fc = O.meshes[gp[0]['mesh']]
            W = np.vstack([meshio.apply(np.array(p['matrix'], float).reshape(4, 4), O.meshes[p['mesh']][0].astype(float)) for p in gp])
            Fs, off = [], 0
            for p in gp:
                Fs.append(O.meshes[p['mesh']][1] + off); off += len(O.meshes[p['mesh']][0])
            t = derived_takeoff(go, W, np.vstack(Fs))
            if t: rec['takeoff'] = t
    rec.update(id=f'PEAK-go{go}', line='peak', role='neighbour', order=None, step=17, section=(grp or '').replace('PeakPark ', ''))
    recs.append(spec.move_record(rec, B, base))
print('built', len(recs), 'skipped', skipped, flush=True)

# ---- scenery anywhere in the park (the strip has its 40 m core's already) ----
have = {r['src'] for r in F['RECORDS'] if r['line'] == 'peak'}
LOD_DUP, SCN = spec.LOD_DUP, spec.SCENERY
mesh_index = json.load(open(f'{PK}/extra/prefab_mesh_index.json'))
by_shared = {}
for k, v in mesh_index.items():
    if k.startswith('_'): continue
    by_shared[k] = v
nsc, nsc_local = 0, 0
for go, q in sorted(R.pall.items()):
    if q.get('active_in_hierarchy') in (False, 'False') or not SCN.search(q['prefab_name']) or f'go{go}' in have: continue
    if 'Helipad' in q['name']: continue
    parts = []
    ch = lit(q['children'])
    wobj = R.world_obj(go)
    if wobj:
        dup = {re.sub(r'[^A-Za-z0-9]+', '_', c['name']) for c in ch if LOD_DUP.search(c.get('mesh_name') or '') or LOD_DUP.search(c['name'])}
        for g, (V, Fm) in meshio.read_obj(wobj).items():
            if spec.SKIP_VIS.search(g) or LOD_DUP.search(g) or g.split('__go')[0] in dup or not len(Fm): continue
            parts.append(dict(role='visual', shape='mesh', mesh=O.mesh('pkw:' + g, V, Fm), matrix=np.eye(4).reshape(-1).tolist()))
    else:
        for c in ch:
            m = c.get('mesh')
            if not c.get('active_in_hierarchy') or not c.get('renderer_enabled') or c.get('static_batched') or not m or not m.startswith('shared:'): continue
            if LOD_DUP.search(c.get('mesh_name') or '') or LOD_DUP.search(c['name']) or spec.SKIP_VIS.search(c['name']): continue
            key = f"{re.sub(r'[^A-Za-z0-9_().-]', '_', c['mesh_name'])}__shared_{m.split(':')[1]}"
            f = f'{PK}/extra/meshes/{key}.obj'
            if not os.path.exists(f):
                cand = [x for x in os.listdir(f'{PK}/extra/meshes') if x.endswith(f"__shared_{m.split(':')[1]}.obj")]
                if not cand: continue
                f = f'{PK}/extra/meshes/{cand[0]}'
            V, Fm = meshio.one_mesh(f)
            M = meshio.trs(c['world_pos'], c['world_quat'], c['world_scale'])
            parts.append(dict(role='visual', shape='mesh', mesh=O.mesh('pk:' + os.path.basename(f)[:-4], V, Fm), matrix=M.reshape(-1).tolist()))
        nsc_local += bool(parts)
    if not parts: continue
    wm = lit(q['wm'])
    rec = dict(src=f'go{go}', name=q['name'], kind='scenery', wm=wm, parts=parts, id=f'PEAK-go{go}', line='peak', role='scenery', order=None, step=17,
               section=(q.get('group') or '').replace('PeakPark ', ''))
    recs.append(spec.move_record(rec, B, base)); nsc += 1
print('scenery', nsc, 'of them from local meshes', nsc_local, flush=True)

# ---- the records into the data's shape (build_data.py) ----
rnd = lambda o, nd=6: round(o, nd) + 0.0 if isinstance(o, float) else ({k: rnd(x, nd) for k, x in o.items()} if isinstance(o, dict) else ([rnd(x, nd) for x in o] if isinstance(o, list) else o))
for r in recs:
    q = {k: r[k] for k in ('id', 'line', 'src', 'name', 'kind', 'role', 'order', 'step', 'parts', 'wm', 'wm_source', 'section') if k in r}
    if r.get('takeoff'):
        t = dict(r['takeoff']); fl = t.pop('flights', None)
        for k in ('sim', 'ghost'):
            if isinstance(t.get(k), dict): t[k] = {kk: vv for kk, vv in t[k].items() if not isinstance(vv, (list, dict))}
        q['takeoff'] = t
        if isinstance(fl, str): fl = ast.literal_eval(fl)
        q['flights'] = fl
    F['RECORDS'].append(rnd(q))

# ---- the Peak guide down the race course: the strip's line to its last touchdown, then the mission ghost (board on the snow) to the stop ----
g = np.load(f'{PK}/line/ghost_recording.npz')['sb'][:, :3]
gj = json.load(open(f'{PK}/line/ghost_recording.json'))
G = g[gj['frame_line_end']:].copy(); G[:, 1] -= gj['sb_height_above_surface_m']
gm = np.c_[B.xz(G[:, 0], G[:, 2])[0], G[:, 1] + B.units * SCALE, B.xz(G[:, 0], G[:, 2])[1]]  # [x, y_rel, z]
old = F['LINES']['peak']['pts']
# the strip's guide ran on 60 m past the touchdown (its run-out to the old lift gate): cut it where the ghost's continuation starts
a = np.array([[p[0], p[1]] for p in old]); d = np.hypot(a[:, 0] - gm[0, 0], a[:, 1] - gm[0, 2]); cut = int(np.argmin(d))
pts = old[:cut + 1]
acc, last = 0.0, np.array(pts[-1][:2], float)
for p in gm:
    if np.hypot(p[0] - last[0], p[2] - last[1]) >= 2.0:
        pts.append([round(float(p[0]), 2), round(float(p[2]), 2), round(float(p[1]), 2)]); last = np.array([p[0], p[2]])
F['LINES']['peak']['pts'] = pts
e, e2 = pts[-1], pts[-12]
for gt in F['LIFT_GATES']:
    if gt['line'] == 'peak':
        gt['at'] = [e[0], e[1]]; gt['heading_deg'] = round(float(np.degrees(np.arctan2(e[0] - e2[0], e[1] - e2[1]))), 2)
L = np.array([[p[0], p[1]] for p in pts]); print('peak guide', len(pts), 'points', round(float(np.hypot(*np.diff(L, axis=0).T).sum())), 'm; was', len(old), flush=True)

# ---- the widened heightfield ----
hn = json.load(open(f'{WORK}/hf_new.json'))
H = np.load(f'{WORK}/H_new.npy').astype('<u2'); diag = np.load(f'{WORK}/diag_new.npy').astype(np.uint8)
nz, nx = H.shape
hf = json.loads(open(f'{DATA}/heightfield.js').read().split('export const HF = ')[1].split(';\n')[0])
v = H.astype(np.int32)
pred = np.zeros_like(v); pred[:, 1:] += v[:, :-1]; pred[1:, :] += v[:-1, :]; pred[1:, 1:] -= v[:-1, :-1]
res = ((v - pred + 32768) & 0xFFFF) - 32768
zz = ((res << 1) ^ (res >> 31)) & 0xFFFF
planes = np.concatenate([(zz & 0xFF).astype(np.uint8).ravel(), (zz >> 8).astype(np.uint8).ravel()])
open(f'{DATA}/heightfield.b64.txt', 'w').write(base64.b64encode(zlib.compress(planes.tobytes(), 9)).decode())
open(f'{DATA}/diag.b64.txt', 'w').write(base64.b64encode(zlib.compress(diag.tobytes(), 9)).decode())
# meshY0: the records' frame (FRAME.y0) for the mesh instancing (layout/real/meshes.js), which HF.y0 no longer equals
hf.update(nx=nx, nz=nz, x0=hn['x0'], z0=hn['z0'], y0=hn['y0'], shift=hn['shift'], meshY0=F['FRAME']['y0'], sha256=hashlib.sha256(H.tobytes()).hexdigest(), diag_sha256=hashlib.sha256(diag.tobytes()).hexdigest())
src = open(f'{DATA}/heightfield.js').read()
head = src.split('export const HF = ')[0]
head = re.sub(r'\d+ x \d+ samples, ([0-9.]+) m, x0 [-0-9.]+, z0 [-0-9.]+', f'{nx} x {nz} samples, \\1 m, x0 {hn["x0"]}, z0 {hn["z0"]}', head)
if 'peak_whole' not in head:
    head = head.replace('// The collider', '// Widened to the whole of Peak Park by tools/threelines/peak_whole_terrain.py (samples raised by %d units, HF.y0 with them).\n// The collider' % hn['shift'])
tail = src.split(';\n', 1)[1] if src.count('export const HF = ') else ''
tail = src[src.index('export const HF = '):].split(';\n', 1)[1]
open(f'{DATA}/heightfield.js', 'w').write(head + 'export const HF = ' + json.dumps(hf) + ';\n' + tail)
F['BOUNDS'] = [hn['x0'], hn['z0'], hn['x0'] + (nx - 1) * SP, hn['z0'] + (nz - 1) * SP]

# ---- features and meshes ----
raw = json.dumps(F, separators=(',', ':'), allow_nan=False).encode()
open(f'{DATA}/features.b64.txt', 'w').write(base64.b64encode(zlib.compress(raw, 9)).decode())
js = open(f'{DATA}/features.real.js').read()
js = re.sub(r'features\.b64\.txt, \d+ bytes of JSON', f'features.b64.txt, {len(raw)} bytes of JSON', js)
js = re.sub(r'inflateZlib\(zz, \d+\)', f'inflateZlib(zz, {len(raw)})', js)
open(f'{DATA}/features.real.js', 'w').write(js)
def pack(a):
    b = np.ascontiguousarray(a).astype(a.dtype.newbyteorder('<')).tobytes()
    return base64.b64encode(zlib.compress(b, 9)).decode(), hashlib.sha256(b).hexdigest()
used = {p['mesh'] for r in recs for p in r['parts'] if p.get('mesh')}
for k in sorted(used):
    if k in MESHES: continue
    vv, ff = O.meshes[k]; vv = np.asarray(vv, np.float32); ff = np.asarray(ff)
    wide = int(ff.max()) > 65535
    ff = ff.astype(np.uint32 if wide else np.uint16)
    vb, vs = pack(vv); fb, fs = pack(ff)
    MESHES[k] = dict(nv=int(vv.shape[0]), nt=int(ff.shape[0]), wide=wide, v=vb, f=fb, sha_v=vs, sha_f=fs)
json.dump(MESHES, open(f'{DATA}/meshes.json', 'w'), separators=(',', ':'))
mj = open(f'{DATA}/meshes.js').read()
open(f'{DATA}/meshes.js', 'w').write(re.sub(r'the \d+ meshes', f'the {len(MESHES)} meshes', mj))
from collections import Counter
print('records', len(F['RECORDS']), Counter((r['line'], r['kind']) for r in recs), 'meshes', len(MESHES), 'features JSON', len(raw))
print('kickers without a take-off', [r['id'] + ' ' + r['name'] for r in recs if r['kind'] == 'kicker' and not r.get('takeoff')])
