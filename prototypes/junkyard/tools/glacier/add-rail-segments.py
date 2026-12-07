# S2a (backcountry flow): adds `segments` (every collider capsule's own start and end, [sx, sy, sz, ex, ey, ez] in WORLD metres, path order) to each rail record's main chain in
# data/feature_spec.json and data/features.real.js, from /mnt/project-files/rails_R3.json (chains[].segments[]). Matched to the spec record by scene_name and root_pos.
# tools/glacier/build_data.py emits the same field when it regenerates (see the `segments` step there). usage: python3 -I tools/glacier/add-rail-segments.py [rails_R3.json]
import json, sys, re, math
R3 = json.load(open(sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/rails_R3.json'))
D = 'src/park/layout/glacier/data/'
def segs_for(rec):
    ms = [x for x in R3 if x['name'] == rec['scene_name'] and all(abs(a - b) < 0.01 for a, b in zip(x['pos'], rec['root_pos']))]
    if len(ms) != 1: return None
    main = max(ms[0]['chains'], key=lambda c: c['total_length'])
    return [[*s['start'], *s['end']] for s in main['segments']]
def patch(feats):
    n = 0
    for r in feats:
        main = next((c for c in (r.get('chains') or []) if c.get('role') == 'main'), None)
        if not main: continue
        s = segs_for(r)
        if not s: print('no capsule data (kept as is):', r['id']); continue
        main['segments'] = s; n += 1
    return n
spec = json.load(open(D + 'feature_spec.json'))
print('spec rails patched', patch(spec['features']))
json.dump(spec, open(D + 'feature_spec.json', 'w'), separators=(',', ':'), ensure_ascii=False)
src = open(D + 'features.real.js').read()
m = re.search(r'export const FEATURES = (\[.*?\]);\n', src, re.S)
feats = json.loads(m.group(1))
print('bundle rails patched', patch(feats))
src = src[:m.start(1)] + json.dumps(feats, separators=(',', ':'), ensure_ascii=False) + src[m.end(1):]
open(D + 'features.real.js', 'w').write(src)
