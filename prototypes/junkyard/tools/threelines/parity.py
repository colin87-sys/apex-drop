# THREE LINES: PLAN 9.1 terrain parity, independently of compose.py. Every core cell of the composite (outside the hub ring) is read back through the
# block's inverse move into its source crop: stored value + base = source integer + the block's unit shift, exactly. Also writes a fixture of 400 sampled
# core cells per line (composite (I, J), expected stored value) for the Node test (tests/threeLines.test.mjs), which reads them through the shipped data.
#   python3 -I tools/threelines/parity.py <pr0 out dir> <fixture json>
import sys, json
import numpy as np
import packs
from compose import blocks_for, RING_R
from packs import SP

out, fx = sys.argv[1], sys.argv[2]
c = np.load(f'{out}/composite.npz'); meta = json.load(open(f'{out}/composite.json'))
H = c['H'].astype(np.int64); core = c['core']; base = meta['base_units']; I0, J0 = meta['I0'], meta['J0']
P_all = packs.all_packs(); B_all = blocks_for(P_all)
rng = np.random.default_rng(2026)
res, fixture = {}, {}
for b, (P, B) in enumerate(zip(P_all, B_all)):
    jj, ii = np.where(core[b])
    X, Z = (ii + I0) * SP, (jj + J0) * SP
    keep = np.hypot(X, Z) > RING_R
    jj, ii, X, Z = jj[keep], ii[keep], X[keep], Z[keep]
    wx, wz = B.inv_xz(X, Z)
    ci = np.round((wx - P['terrain'].x0) / SP).astype(int); cj = np.round((wz - P['terrain'].z0) / SP).astype(int)
    src = P['terrain'].a[cj, ci].astype(np.int64)
    diff = (H[jj, ii] + base) - (src + B.units)
    res[P['id']] = dict(cells=int(len(diff)), mismatches=int((diff != 0).sum()), max_abs_units=int(np.abs(diff).max()))
    pick = rng.choice(len(jj), size=min(400, len(jj)), replace=False)
    fixture[P['id']] = [[int(ii[k] + I0), int(jj[k] + J0), int(src[k] + B.units - base), int(c['diag'][jj[k], ii[k]])] for k in pick]
json.dump(dict(rule='stored value at composite lattice (I, J) (x = I * 0.9765625, z = J * 0.9765625) = source integer + block units - base; diag 1 = b', base_units=base, samples=fixture, result=res), open(fx, 'w'))
print(json.dumps(res))
