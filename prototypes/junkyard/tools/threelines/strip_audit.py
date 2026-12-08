# THREE LINES strip audit (the owner's rule: each line is one strip of real map, the line and the side options close to it; inside the strip every real
# feature and natural hit is built). Every placement of each pack within W m of its path, as built (a record of threelines_spec.json) or not, by kind.
#   python3 tools/threelines/strip_audit.py <threelines_spec.json> [W = 40]
import sys, json, re, collections
import packs, census
spec = json.load(open(sys.argv[1])); W = float(sys.argv[2]) if len(sys.argv) > 2 else 40.0
built = {r['id'] for r in spec['records']}
LID = {'peak': 'PEAK', 'maple': 'MAPLE', 'petrov': 'PETROV'}
SKIP = re.compile(r'Fence|Flag|Plane|Snowmobile|Helipad|RailPlacer|Sign|Banner|Light|Lamp|Tree|Pine|Rock|Camera|Trigger|Spawn|Audio|Volume|Bounds', re.I)
NATURAL = re.compile(r'stamp|Landing|Roller|Banked|molder|Dome|Bump|Knuckle|Hip|Berm', re.I)
for P in packs.all_packs():
    rows, path, _ = {'peak': census.rows_peak, 'maple': census.rows_maple, 'petrov': census.rows_petrov}[P['id']](P)
    miss, ok = collections.defaultdict(list), 0
    for q in rows:
        if q.get('active') is False: continue
        s, d, off, head = census.project(path, q['pos'][0], q['pos'][2])
        if d > W: continue
        nat = bool(NATURAL.search(q['name']))
        if not (census.FEATURE.search(q['name']) or nat) or (SKIP.search(q['name']) and not nat): continue
        if f"{LID[P['id']]}-{q['key']}" in built: ok += 1; continue
        miss['natural hit' if nat else 'feature'].append(f"{q['key']} {q['name']} (s {s:.0f}, {off:+.0f} m)")
    print(f"{P['id']}: within {W:.0f} m of the line: {ok} built; missing: " + ', '.join(f'{k} {len(v)}' for k, v in miss.items()))
    for k, v in miss.items():
        for x in v: print(f'   {k}: {x}')
