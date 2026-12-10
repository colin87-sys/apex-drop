# THREE LINES, PR 0: the layout search of PLAN 3.3, on the full corridors. Every combination of quarter turns of the three blocks is tried; each
# block's rider start (its rim point) is put on a ring of radius HUB_R around the hub centre in the direction its line first heads after the turn,
# and its height is shifted so the rim point is at 0. Reported per combination: the separation of the line paths after 40, 80, 120 and 200 m, and
# the PLAN 3.5 acceptance: (1) the cores (CORE m around each path) of different blocks never overlap outside a HUB_CIRCLE m circle; (2) inside it no
# core of one block covers a feature, approach or landing of another. Writes layout.json.
#   python3 -I tools/threelines/layout.py <out dir>
import sys, json, itertools
import numpy as np
import packs
from blocks import Block

HUB_R, CORE, HUB_CIRCLE = 12.0, 40.0, 60.0


def first_heading(path, d=25.0):
    s = np.r_[0, np.cumsum(np.hypot(np.diff(path[:, 0]), np.diff(path[:, 2])))]
    k = np.searchsorted(s, d)
    v = path[k] - path[0]
    return np.degrees(np.arctan2(v[0], v[2])) % 360


def arc(path):
    return np.r_[0, np.cumsum(np.hypot(np.diff(path[:, 0]), np.diff(path[:, 2])))]


def place(P, k, start_offset=(0.0, 0.0)):
    """Block of turn k for pack P: its rim point on the hub ring, in the direction the turned line first heads."""
    h = (first_heading(P['path']) + 90 * k) % 360
    tgt = np.array([np.sin(np.radians(h)), np.cos(np.radians(h))]) * HUB_R + np.asarray(start_offset)
    B = Block.place(k, [P['rim'][0], P['rim'][2]], tgt, dy=-P['rim'][1])
    return B, h


def min_dist(a, b):
    d = np.hypot(a[:, None, 0] - b[None, :, 0], a[:, None, 2] - b[None, :, 2])
    return d.min()


def key_points(P):
    """Features, approaches and landings of a line near its start (the first 120 m of the path): for the inside-hub rule, every path point there."""
    s = arc(P['path'])
    return P['path'][s <= 120]


def evaluate(packs_, ks):
    blocks, heads, paths = [], [], []
    for P, k in zip(packs_, ks):
        B, h = place(P, k)
        blocks.append(B); heads.append(h); paths.append(B.pts(P['path']))
    # rims must not coincide (two lines from one point)
    rims = [p[0] for p in paths]
    out = dict(turns=[90 * k for k in ks], first_heading=[round(h, 1) for h in heads], sep={}, ok=True, why=[])
    for a, b in itertools.combinations(range(3), 2):
        if np.hypot(*(rims[a] - rims[b])[[0, 2]]) < 10:
            out['ok'] = False; out['why'].append(f'rims {a},{b} within 10 m')
        row = {}
        for L in (40, 80, 120, 200):
            pa = paths[a][arc(paths[a]) <= L][-1]; pb = paths[b][arc(paths[b]) <= L][-1]
            row[L] = [round(float(np.hypot(pa[0] - pb[0], pa[2] - pb[2])), 1), round(float(abs(pa[1] - pb[1])), 1)]
        out['sep'][f'{packs_[a]["id"]}-{packs_[b]["id"]}'] = row
        # (1) cores never overlap outside the hub circle: the paths there are at least 2 x CORE apart
        A = paths[a][::2]; Bp = paths[b][::2]
        A = A[np.hypot(A[:, 0], A[:, 2]) > HUB_CIRCLE - CORE]; Bp = Bp[np.hypot(Bp[:, 0], Bp[:, 2]) > HUB_CIRCLE - CORE]
        d = np.hypot(A[:, None, 0] - Bp[None, :, 0], A[:, None, 2] - Bp[None, :, 2])
        # a pair of path points closer than 2 CORE whose core cells would meet outside the circle (the mid point outside it)
        ii, jj = np.where(d < 2 * CORE)
        mids = (A[ii][:, [0, 2]] + Bp[jj][:, [0, 2]]) / 2
        bad = np.hypot(mids[:, 0], mids[:, 1]) > HUB_CIRCLE
        if bad.any():
            out['ok'] = False
            out['why'].append(f'cores of {packs_[a]["id"]} and {packs_[b]["id"]} meet outside the hub circle ({int(bad.sum())} pairs, closest {d[ii[bad], jj[bad]].min():.1f} m)')
        out['sep'][f'{packs_[a]["id"]}-{packs_[b]["id"]}']['min_outside_hub'] = round(float(d.min()) if d.size else 1e9, 1)
    # (2) inside the hub circle: no core of one block covers the first 120 m (features, approaches, landings) of another, except within 14 m of the
    # centre (the pad and its rim, where the three starts are)
    for a in range(3):
        for b in range(3):
            if a == b: continue
            kp = blocks[b].pts(key_points(packs_[b]))
            kp = kp[np.hypot(kp[:, 0], kp[:, 2]) > HUB_R + 2]
            pa = paths[a]
            d = np.hypot(kp[:, None, 0] - pa[None, :, 0], kp[:, None, 2] - pa[None, :, 2]).min(axis=1)
            # inside the circle the core is shared by nearest-path rule; a point of b is covered by a's core when it is nearer a's path than its own
            own = np.hypot(kp[:, None, 0] - paths[b][None, :, 0], kp[:, None, 2] - paths[b][None, :, 2]).min(axis=1)
            cov = (d < CORE) & (d < own)
            if cov.any():
                out['ok'] = False; out['why'].append(f'{packs_[a]["id"]} core covers {int(cov.sum())} start points of {packs_[b]["id"]}')
    out['blocks'] = [B.as_dict() for B in blocks]
    ends = [p[-1] for p in paths]
    out['ends'] = [[round(float(e[0])), round(float(e[2])), round(float(e[1]), 1)] for e in ends]
    # score: the smallest separation at 40 m (wider is better), then at 80 m
    out['score'] = min(v[40][0] for v in out['sep'].values()) + 0.25 * min(v[80][0] for v in out['sep'].values())
    return out, blocks


def main(outdir):
    P = packs.all_packs()
    res = []
    for ks in itertools.product(range(4), repeat=3):
        r, _ = evaluate(P, ks)
        res.append(r)
    res.sort(key=lambda r: (not r['ok'], -r['score']))
    json.dump(dict(hub_r=HUB_R, core=CORE, hub_circle=HUB_CIRCLE, results=res), open(f'{outdir}/layout.json', 'w'), indent=1)
    for r in res[:8]:
        print(r['ok'], r['turns'], r['first_heading'], {k: (v[40], v[80], v[120], v['min_outside_hub']) for k, v in r['sep'].items()}, r['why'][:2])
    plan = [r for r in res if r['turns'] == [180, 0, 90]][0]
    print('PLAN (180, 0, 90):', plan['ok'], plan['first_heading'], plan['sep'], plan['why'], plan['ends'])
    return res


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
