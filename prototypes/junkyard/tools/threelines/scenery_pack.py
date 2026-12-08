# THREE LINES rideable scenery: scene_colliders.py's colliders (per line) moved into the map frame (the line's block T, y - Y0) for the game.
#   python3 tools/threelines/scenery_pack.py <colliders dir> <census dir> <dress dir> <threelines_spec.json> <out data/scenery.js>
#   rails   thin capsules (r <= 0.5 m, 1 m or longer, under 45 degrees), joined end to end per parent into polylines: grindable neighbour rails
#           (a tap hops on, as the packs' neighbour rails). `drawn`: the scene dressing already draws its body (Petrov's pipes), so no tube is added
#   posts   tree trunks, lift poles, pillars and upright capsules: solid posts
#   solids  box colliders (12 triangles) and the scenery mesh colliders (roofs, statues, billboards): solid and ridden on top. The game's own park
#           features that no line uses (kickers, take-offs, pads, quarter-pipe take-offs) are left out: they are not drawn either
import sys, json, re, os
import numpy as np
CD, CEN, DD, SPEC, OUT = sys.argv[1:6]
spec = json.load(open(SPEC)); Y0 = spec['frame']['y0']
T = {}
for r in spec['records']: T.setdefault(r['line'], np.array(r['block']['T'], float).reshape(4, 4))
CENSUS = {'peak': 'peak.json', 'maple': 'maple.json', 'petrov': 'industrial.json'}
FEATURE = re.compile(r'^Cube|SphereBun|Kick|Takeoff|Take off|Butter|Pad|QP|Hip|Spine|Fill|Landing|Rail shapes|Crater|Volcano|Wall \d\d - Mesh|Boxes \d', re.I)
BODY = re.compile(r'Pipe|Railing|Rail|Fence|Ledge|Bar', re.I)
POST = re.compile(r'Maple|Tree|Pole|Pillar|Pylon|Lamp', re.I)
def to_map(line, p):
    q = T[line] @ np.array([p[0], p[1], p[2], 1.0])
    return [round(float(q[0]), 3), round(float(q[2]), 3), round(float(q[1] - Y0), 3)]  # [px, pz, py]
rails, posts, solids = [], [], []
stats = {}
for line in ['peak', 'maple', 'petrov']:
    d = json.load(open(os.path.join(CD, f'{line}.json')))
    rows = json.load(open(os.path.join(CEN, CENSUS[line]))); by = {r['go']: r for r in rows}
    dress = json.load(open(os.path.join(DD, f'{line}_dress.json')))
    def anc(g, n):
        out = []
        for _ in range(n):
            if g not in by: break
            g = by[g]['parent']; out.append(g)
        return out
    drawn_set = set()
    for x in dress: drawn_set.add(x['go']); drawn_set.update(anc(x['go'], 2))
    P = line.upper()
    # rails: thin capsules, chained per parent
    groups = {}
    for c in d['capsules']:
        a, b = np.array(c['a']), np.array(c['b']); L = np.linalg.norm(b - a)
        slope = np.degrees(np.arcsin(min(1, abs(b[1] - a[1]) / max(L, 1e-6))))
        if POST.search(c['name']) and not re.search(r'Rail', c['name'], re.I):
            lo, hi = (a, b) if a[1] < b[1] else (b, a)
            m = to_map(line, lo); m2 = to_map(line, hi)
            posts.append({'id': f'{P}-sc{c["go"]}', 'name': c['name'], 'x0': min(m[0], m2[0]) - c['r'], 'x1': max(m[0], m2[0]) + c['r'], 'z0': min(m[1], m2[1]) - c['r'], 'z1': max(m[1], m2[1]) + c['r'], 'y0': min(m[2], m2[2]) - c['r'], 'y1': max(m[2], m2[2]) + c['r']})
            continue
        if c['r'] > 0.5 or L < 0.3 or slope > 45: continue
        par = by.get(c['go'], {}).get('parent', c['go'])
        groups.setdefault(par, []).append((a, b, c))
    for par, segs in groups.items():
        segs = [list(s) for s in segs]
        chains = []
        while segs:
            a, b, c = segs.pop(0); ch = [a, b]; r = c['r']; gos = [c['go']]
            grown = True
            while grown:
                grown = False
                for i, (sa, sb, sc) in enumerate(segs):
                    for x, y in ((sa, sb), (sb, sa)):
                        if np.linalg.norm(x - ch[-1]) < 0.2: ch.append(y); grown = True
                        elif np.linalg.norm(y - ch[0]) < 0.2: ch.insert(0, x); grown = True
                        else: continue
                        gos.append(sc['go']); segs.pop(i); break
                    if grown: break
            chains.append((ch, r, gos, c['name']))
        for ch, r, gos, name in chains:
            L = sum(np.linalg.norm(ch[i + 1] - ch[i]) for i in range(len(ch) - 1))
            if L < 1.0: continue
            if ch[0][1] < ch[-1][1] - 0.5: ch = ch[::-1]  # a falling rail is entered at its high end (as the packs' neighbours)
            drawn = any(g in drawn_set or any(q in drawn_set for q in anc(g, 2)) for g in gos)
            # a standalone rail collider (Petrov's 'Industrial - R20', 'Rail') whose body is a dressing pipe or railing beside it
            if not drawn:
                W = np.array(ch); seg = lambda q: min(np.linalg.norm(np.cross(W[i + 1] - W[i], q - W[i])) / max(1e-6, np.linalg.norm(W[i + 1] - W[i])) if 0 <= np.dot(q - W[i], W[i + 1] - W[i]) <= np.dot(W[i + 1] - W[i], W[i + 1] - W[i]) else min(np.linalg.norm(q - W[i]), np.linalg.norm(q - W[i + 1])) for i in range(len(W) - 1))
                drawn = any(BODY.search(x['name']) and seg(np.array([x['M'][3], x['M'][7], x['M'][11]])) < 1.2 for x in dress)
            rails.append({'id': f'{P}-sc{gos[0]}', 'name': name, 'line': line, 'r': round(float(r), 3), 'pts': [to_map(line, p) for p in ch], 'drawn': bool(drawn), 'len': round(float(L), 2)})
    for bx in d['boxes']:
        if FEATURE.search(bx['name']): continue
        C = np.array([to_map(line, p) for p in bx['c']])  # [px, pz, py], corners in order (x-, y-, z-) ... (x+, y+, z+)
        V = C[:, [0, 2, 1]]  # map frame (x, y, z)
        ce = V.mean(0)
        faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        tri = []
        for f in faces:
            for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3])):
                a, b, c = V[t[0]], V[t[1]], V[t[2]]
                n = np.cross(b - a, c - a)
                if np.dot(n, (a + b + c) / 3 - ce) < 0: b, c = c, b  # outward, as the packs' roofs are wound in the map frame
                tri += [round(float(v), 3) for v in (*a, *b, *c)]
        size = V.max(0) - V.min(0)
        if size.max() < 0.3: continue
        solids.append({'id': f'{P}-sc{bx["go"]}', 'name': bx['name'], 'line': line, 'tri': tri})
    for m in d['meshes']:
        if FEATURE.search(m['name']): continue
        W = np.array(m['tri'], float).reshape(-1, 3)
        Mp = np.array([to_map(line, p) for p in W])[:, [0, 2, 1]]
        if (Mp.max(0) - Mp.min(0)).max() > 40: continue  # (a hidden ground or bounds mesh, Petrov's 380 m 'no-material Mesh COLLIDER': not scenery)
        solids.append({'id': f'{P}-sc{m["go"]}', 'name': m['name'], 'line': line, 'tri': [round(float(v), 3) for v in Mp.reshape(-1)]})
    stats[line] = {'rails': sum(1 for r in rails if r['line'] == line), 'drawn': sum(1 for r in rails if r['line'] == line and r['drawn']), 'solids': sum(1 for s in solids if s['line'] == line), 'posts': sum(1 for p in posts if p['id'].startswith(P))}
with open(OUT, 'w') as f:
    f.write('// generated by tools/threelines/scenery_pack.py (the scenes\' own colliders beside each line): rideable scenery. Do not edit.\n')
    f.write('export const SCENERY = ' + json.dumps({'rails': rails, 'posts': posts, 'solids': solids, 'stats': stats}, separators=(',', ':')) + ';\n')
print(json.dumps(stats))
