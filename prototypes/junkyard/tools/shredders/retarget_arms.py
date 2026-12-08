# Retarget the ride / carve hands in shredRideData.js arm by arm: each hand's direction from its shoulder and its
# reach as a share of the arm (theirs 0.511 m, ours 0.435), placed from our NOMINAL shoulders (arms.js), so our arm
# takes their arm's shape. (The first pass scaled the hands from the pelvis, which left our arms ~10 cm off theirs:
# our shoulders sit 9 cm lower and 7 cm wider, our forearm is shorter.)
import sys, json, re; sys.path.insert(0, '/home/user/shredclips')
from fk import *
NOM = {'L': np.array([0.05, 0.4, -0.22]), 'R': np.array([0.05, 0.4, 0.22])}
K = 0.435 / 0.511
def hands(name, t):
  P = pose(C[name], t); g = lambda k: P['Bip01 ' + k][0] * 0.037
  bp, bq = P['Snowboard']; bp = bp * 0.037; B = qmat(bq); up = B[:, 2]; nose = B[:, 1]; toe = np.cross(up, nose)
  R = np.stack([toe, up, nose], 1)
  rel = lambda p: (R.T @ (p - bp)) * np.array([1, 1, -1])
  out = {}
  for s in 'LR':
    v = (rel(g(s + ' Hand')) - rel(g(s + ' UpperArm'))) * K
    h = NOM[s] + v
    out['h' + s + 'x'], out['h' + s + 'y'], out['h' + s + 'z'] = [round(float(x), 3) for x in h]
  return out
p = 'src/render/poseAnim/shredRideData.js'; s = open(p).read()
i = s.index('export const RIDE_DATA = ') + len('export const RIDE_DATA = '); j = s.index('\n', s.index('"breath"'))
body = s[i:j].rstrip().rstrip(';')
D = json.loads(body)
src = {'ride': [('ridingidle', 1)], 'heel': [('carveleft', 5)], 'toe': [('carveright', 5)], 'toHeel': [('carveLeftTransition', 3)], 'toToe': [('carveRightTransition', 3)]}
for key, [(clip, n)] in src.items():
  L = C[clip]['len']
  if key == 'ride': D[key].update(hands(clip, 0))
  else:
    for i2, f in enumerate(D[key]): f.update(hands(clip, L * i2 / (n - 1)))
s = s[:i] + json.dumps(D, separators=(',', ':')) + ';' + s[j:]
open(p, 'w').write(s)
print(D['ride'])
