# Rewrites features.real.js (and copies feature_spec.json) from a regenerated v3 spec, leaving heightfield.js and meshes.js alone.
# The same key list as build_data.py (the bulky keys the parity tools read from disk are dropped).
#   python3 -I tools/glacier/refresh_features.py <feature_spec.json> <data dir>
import sys, json, shutil
spec_path, out = sys.argv[1], sys.argv[2]
spec = json.load(open(spec_path))
dump = lambda v: json.dumps(v, separators=(',', ':'))
def trim(r):
    r = dict(r)
    g = r.get('geometry')
    if g:
        r['geometry'] = {k: v for k, v in g.items() if not (k.startswith('centreline_') or k.startswith('lip_cross_'))}
    if r.get('chains'):
        chains = []
        for c in r['chains']:
            c = dict(c)
            c.pop('polyline', None)
            if c.get('role') == 'leg' and c.get('section'):
                c['section'] = {k: v for k, v in c['section'].items() if k != 'hull_uv'}
            chains.append(c)
        r['chains'] = chains
    r.pop('v2_values', None)
    return r
lines = open(out + '/features.real.js').read().split('\n')
for i, l in enumerate(lines):
    if l.startswith('export const FEATURES'): lines[i] = 'export const FEATURES = ' + dump([trim(r) for r in spec['features']]) + ';'
    elif l.startswith('export const STAMPS'): lines[i] = 'export const STAMPS = ' + dump(spec['stamps']) + ';'
    elif l.startswith('export const COUNTS'): lines[i] = 'export const COUNTS = ' + dump(spec['counts']) + ';'
    elif l.startswith('export const BOARDERCROSS'): lines[i] = 'export const BOARDERCROSS = ' + dump(spec['boardercross']) + ';'
    elif l.startswith('export const PHYSICS'): lines[i] = 'export const PHYSICS = ' + dump(spec['physics']) + ';'
open(out + '/features.real.js', 'w').write('\n'.join(lines))
shutil.copy(spec_path, out + '/feature_spec.json')
print('features', len(spec['features']))
