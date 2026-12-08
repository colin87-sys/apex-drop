# THREE LINES detail pass: pack the real scene dressing (tools/threelines/scene_dress.py, per line) for the game: every instance moved by its line's block
# (threelines_spec.json, the records' block T) into the map frame, its mesh simplified by vertex clustering (CLUSTER m), its colour from the material
# (a 64-colour palette). Clutter (world size under MIN_SIZE m) and the ridden features' stamps and quarter-pipe take-offs are left out.
#   python3 tools/threelines/dress_pack.py <dress dir> <threelines_spec.json> <out data dir> [--extra petrov:<dir>]
# Output data/dress.b64.txt (deflated binary, base64) and data/dress.meta.js (counts). Render only: nothing here is collided with or ridden.
import sys, json, re, zlib, base64, struct
import numpy as np
D, SPEC, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
CLUSTER, MIN_SIZE, TEMPLATE_CLUSTER = 0.12, 0.7, 1.1
DROP = re.compile(r'QP|Stamp|Takeoff|Take off|Kicker|Landing', re.I)
spec = json.load(open(SPEC)); Y0 = spec['frame']['y0']
T = {}
for r in spec['records']: T.setdefault(r['line'], np.array(r['block']['T'], float).reshape(4, 4))
meshes, mkey, inst, pal, palkey, TEMPL = [], {}, [], [], {}, {}
def cluster(V, F, cell):
    q = np.round(V / cell).astype(np.int64)
    _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    NV = np.zeros((len(idx), 3)); np.add.at(NV, inv, V); NV /= np.bincount(inv)[:, None]
    NF = inv[F]
    ok = (NF[:, 0] != NF[:, 1]) & (NF[:, 1] != NF[:, 2]) & (NF[:, 0] != NF[:, 2])
    NF = NF[ok]
    return NV, NF
import colorsys
# the material's average texture colour is the albedo under Shredders' bright stylised light: lifted and saturated here, and the colour variants the game
# makes by tint (a material or object name that says Red, Blue, Orange ...) put back, since an averaged tint-mask texture reads grey
TINT = [('red', 0.0), ('orange', 0.07), ('yellow', 0.13), ('green', 0.3), ('blue', 0.58), ('pink', 0.92)]
def look(c, name, mat):
    h, sat, v = colorsys.rgb_to_hsv(*[min(1, max(0, x)) for x in c])
    txt = f'{mat} {name}'.lower()
    leaf = 'leaf' in mat.lower()
    if leaf:  # the maples (Maple_17m Red / Orange / 1): autumn reds, oranges and yellows, as in the footage
        h, sat, v = (0.028, 0.8, 0.84) if 'red' in name.lower() else (0.075, 0.82, 0.95) if 'orange' in name.lower() else (0.12, 0.76, 0.97)  # sampled from the Steam shots: gold first
    else:
        for word, hue in TINT:
            if word in txt and sat < 0.35: h, sat = hue, 0.45; break
        sat = min(1, sat * 1.5); v = min(1, v * 1.2 + 0.04)
    r, g, b = colorsys.hsv_to_rgb(h, sat, v)
    return tuple(int(round(x * 15)) for x in (r, g, b))  # (sRGB, 16 levels a channel)
stats = {}
# --extra line:dir: more of a line's dressing from another scene_dress.py run (the Petrov finish: --around its lift gate), its instances not already in
EXTRA = [a.split(':', 1) for a in sys.argv[sys.argv.index('--extra') + 1].split(',')] if '--extra' in sys.argv else []
# Petrov's lift (PLAN 4.2: its run ends on the flat after the Garden Stairs, where a lift gate stands; the real Petrov has no lift there): a copy of Maple
# Acres' real ChairliftStation and its hut, placed as they stand at Maple's lift gate, turned from Maple's gate heading to Petrov's. The gates and their
# ground heights (heightfield hfAt) are features.real.js LIFT_GATES.
STATION_NAMES, STATION = ('ChairliftStation', 'ChairliftStation_Hut'), []
GATE_FROM, GATE_TO = (125.074, -90.6, 466.01, 82.15), (457.56, -112.2, 351.047, 43.82)
SOURCES = [(l, D) for l in ['peak', 'maple', 'petrov']] + [(l, d) for l, d in EXTRA]
seen_go = {}
for line, DD in SOURCES:
    recs = json.load(open(f'{DD}/{line}_dress.json')); Z = np.load(f'{DD}/{line}_dress.npz')
    n0 = len(recs); kept = 0; tris = 0
    sg = seen_go.setdefault(line, set())
    for r in recs:
        if DROP.search(r['name']) or (DD != D and r['go'] in sg): continue
        sg.add(r['go'])
        V, F = Z[r['mesh'] + '/v'].astype(float), Z[r['mesh'] + '/f'].astype(np.int64)
        if not len(F): continue
        M = np.asarray(r['M'], float).reshape(4, 4)
        W = (M[:3, :3] @ V.T).T + M[:3, 3]
        ext = W.max(0) - W.min(0)
        if np.linalg.norm(ext) < MIN_SIZE: continue
        Mm = T[line] @ M; Mm[1, 3] -= Y0
        subs = r.get('subs') or [len(F)]; cols = r.get('colours') or [r['colour']]; mats = r.get('materials') or [None]
        f0 = 0
        for si, nf in enumerate(subs):
            key = (line, DD, r['mesh'], si)
            if key not in mkey:
                # cluster in the local frame at CLUSTER m of world size (the instance's largest scale)
                sc = max(np.linalg.norm(M[:3, :3], axis=0).max(), 1e-6)
                NV, NF = cluster(V, F[f0:f0 + nf], CLUSTER / sc)
                mkey[key] = None
                if len(NF):
                    used = np.unique(NF); rm = -np.ones(len(NV), np.int64); rm[used] = np.arange(len(used))
                    mkey[key] = len(meshes); meshes.append((NV[used].astype(np.float32), rm[NF].astype(np.uint32)))
            f0 += nf
            mi = mkey[key]
            if mi is None: continue
            c = look(cols[min(si, len(cols) - 1)], r['name'], mats[min(si, len(mats) - 1)] or '')
            if c not in palkey: palkey[c] = len(pal); pal.append(c)
            inst.append((mi, palkey[c], Mm[:3, :4].reshape(-1).astype(np.float32)))
            if line == 'maple' and DD == D and r['name'] in STATION_NAMES: STATION.append((mi, palkey[c], Mm.copy()))
            tris += len(meshes[mi][1])
            # the maple trees are also templates: guide.js plants more of them (in the same three colours) to frame Maple Acres' lane
            tm = re.match(r'Maple_17m (Red|Orange|1)$', r['name'])
            if tm:
                tk = {'Red': 'maple_red', 'Orange': 'maple_orange', '1': 'maple_yellow'}[tm.group(1)]
                t = TEMPL.setdefault(tk, dict(parts=[], scale=float(np.linalg.norm(M[:3, :3], axis=0).mean()), src=r['go']))
                if t['src'] == r['go']:
                    t['parts'].append([mi, palkey[c]])
                    # a light copy for the planted stands (thousands of leaf cards merged into clumps at TEMPLATE_CLUSTER m)
                    sc = max(np.linalg.norm(M[:3, :3], axis=0).max(), 1e-6)
                    LV, LF = cluster(V, F[f0 - nf:f0], TEMPLATE_CLUSTER / sc)
                    if len(LF):
                        used = np.unique(LF); rm = -np.ones(len(LV), np.int64); rm[used] = np.arange(len(used))
                        t.setdefault('lo', []).append([len(meshes), palkey[c]]); meshes.append((LV[used].astype(np.float32), rm[LF].astype(np.uint32)))
        kept += 1
    stats[line if DD == D else line + '+'] = dict(source=n0, kept=kept, tris=tris)
d = np.radians(GATE_TO[3] - GATE_FROM[3]); cd, sd = np.cos(d), np.sin(d)
Rot = np.array([[cd, 0, sd, 0], [0, 1, 0, 0], [-sd, 0, cd, 0], [0, 0, 0, 1]])
Tf = np.eye(4); Tf[:3, 3] = [-GATE_FROM[0], -GATE_FROM[1], -GATE_FROM[2]]
Tt = np.eye(4); Tt[:3, 3] = GATE_TO[:3]
for mi, ci, Mm in STATION: inst.append((mi, ci, (Tt @ Rot @ Tf @ Mm)[:3, :4].reshape(-1).astype(np.float32)))
stats['petrov_lift'] = dict(copies=len(STATION))
# the binary: header, palette (rgb bytes), meshes (float32 verts, uint16/uint32 faces), instances (uint32 mesh, uint16 colour, 12 float32)
b = bytearray(struct.pack('<III', len(meshes), len(inst), len(pal)))
for c in pal: b += bytes(int(v * 17) for v in c)
while len(b) % 4: b += b'\0'
for V, F in meshes:
    big = len(V) > 65535
    b += struct.pack('<III', len(V), len(F), int(big)); b += V.tobytes()
    b += (F.astype(np.uint32) if big else F.astype(np.uint16)).tobytes()
    while len(b) % 4: b += b'\0'
for mi, ci, m in inst: b += struct.pack('<IHH', mi, ci, 0) + m.tobytes()
raw = bytes(b); z = zlib.compress(raw, 9)
open(f'{OUT}/dress.b64.txt', 'w').write(base64.b64encode(z).decode())
meta = dict(raw=len(raw), deflated=len(z), meshes=len(meshes), instances=len(inst), palette=len(pal), unique_tris=int(sum(len(f) for _, f in meshes)), lines=stats, templates=TEMPL)
open(f'{OUT}/dress.meta.js', 'w').write('// GENERATED by tools/threelines/dress_pack.py: the sizes and counts of dress.b64.txt\nexport const META = ' + json.dumps(meta) + ';\n')
print(json.dumps(meta))
