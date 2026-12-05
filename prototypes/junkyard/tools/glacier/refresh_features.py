# Rewrites features.real.js (and copies feature_spec.json) from a regenerated spec, leaving heightfield.js and FRAME alone
#   python3 -I tools/glacier/refresh_features.py <feature_spec.json> <data dir>
import sys, json, shutil
spec_path, out = sys.argv[1], sys.argv[2]
spec = json.load(open(spec_path))
DROP = ('profile_s_y', 'chord_angle_last_6m_deg', 'circle_fit_max_err_m', 'arc_to_lip_max_err_m', 'arc_to_lip_rms_err_m', 'engine_cubic_max_err_m', 'engine_cubic_rms_err_m', 'poly3_max_err_m', 'poly3_R_at_lip_m', 'poly3_R_min_m')
def trim(r):
    r = dict(r); t = r.get('takeoff')
    if t and r['cls'] == 'PK':
        t = dict(t)
        for k in DROP: t.pop(k, None)
        r['takeoff'] = t
    return r
lines = open(out + '/features.real.js').read().split('\n')
dump = lambda v: json.dumps(v, separators=(',', ':'))
for i, l in enumerate(lines):
    if l.startswith('export const FEATURES'): lines[i] = 'export const FEATURES = ' + dump([trim(r) for r in spec['features']]) + ';'
    elif l.startswith('export const STAMPS'): lines[i] = 'export const STAMPS = ' + dump(spec['stamps']) + ';'
    elif l.startswith('export const PREFABS'): lines[i] = 'export const PREFABS = ' + dump(spec['prefabs']) + ';'
    elif l.startswith('export const COUNTS'): lines[i] = 'export const COUNTS = ' + json.dumps(spec['counts']) + ';'
open(out + '/features.real.js', 'w').write('\n'.join(lines))
shutil.copy(spec_path, out + '/feature_spec.json')
print('features', len(spec['features']))
