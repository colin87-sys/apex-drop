# THREE LINES, PR 0: the composite heightfield of PLAN 3.4 and 3.5.
#   core    : within CORE m of a line's path (its run-in and run-out included) or of a census neighbour, the height is the block's own sample, copied
#             (the stored integer plus the block's whole-unit height shift). Where two blocks' cores meet (only near the hub), the nearer path wins
#             outright when it is nearer by EXCL m or more; closer than that they blend.
#   feather : CORE to FEATHER m, the block blends smoothly (smoothstep) into the filler.
#   filler  : a harmonic (Laplace) surface through every core cell and the hub pad, solved on a 4-cell grid and upsampled.
#   hub     : a flat pad of radius PAD_R at height 0; from PAD_R to RING_R it blends into the ground, except within 6 m of a path (the run-ins start
#             on the rim as recorded).
# Heights are stored as uint16 with one scale (1200 / 32766, Unity kMaxHeight 32766: the Frozen Wood fence poles prove it); a block's height shift
# is a whole number of units, so a core sample is the source integer plus one constant. The composite lattice is x = I * SP, z = J * SP.
#   python3 -I tools/threelines/compose.py <out dir>   writes composite.npz (H uint16, diag uint8, owner int8, w float32), composite.json
import sys, json
import numpy as np
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve
import packs, census
from packs import SP
from blocks import Block
from layout import place, HUB_R

CORE, FEATHER, EXCL, PAD_R, RING_R, MARGIN = 40.0, 80.0, 6.0, 12.0, 24.0, 100.0
SCALE = 1200.0 / 32766
TURNS = {'peak': 2, 'maple': 0, 'petrov': 1}  # PLAN 3.3 (quarter turns clockwise); layout.json re-checks every combination


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def blocks_for(P_all):
    out = []
    for P in P_all:
        B, h = place(P, TURNS[P['id']])
        # height: the rim point at 0, by a whole number of composite units (PLAN 3.4 height shifts)
        T = P['terrain']
        # the raw sample nearest the rim, as stored: shift = -round(rim height / SCALE) units
        k = -int(round(P['rim'][1] / SCALE))
        out.append(Block(B.k, B.tc, k * SCALE))
        out[-1].units = k
    return out


def neighbour_points(cen, pid, P, B):
    pts = []
    for r in cen[pid]['placements']:
        if r['feature'] and r['dist'] <= CORE:
            pass
    return pts


def main(outdir):
    P_all = packs.all_packs()
    B_all = blocks_for(P_all)
    cen = json.load(open(f'{outdir}/census.json')) if False else None
    paths = [B.pts(P['path']) for P, B in zip(P_all, B_all)]
    # census neighbours (feature placements within 40 m) become core seeds too, so their footprint, approach and landing are real ground
    seeds = []
    for P, B in zip(P_all, B_all):
        rows, path, _ = {'peak': census.rows_peak, 'maple': census.rows_maple, 'petrov': census.rows_petrov}[P['id']](P)
        pts = []
        for q in rows:
            s, d, off, head = census.project(path, q['pos'][0], q['pos'][2])
            if d <= CORE and census.FEATURE.search(q['name']) and not census.NOT.search(q['name']):
                pts.append([q['pos'][0], q['pos'][1], q['pos'][2]])
        seeds.append(B.pts(np.array(pts)) if pts else np.zeros((0, 3)))
    allp = np.vstack(paths)
    x0 = np.floor((allp[:, 0].min() - MARGIN) / SP) * SP; x1 = np.ceil((allp[:, 0].max() + MARGIN) / SP) * SP
    z0 = np.floor((allp[:, 2].min() - MARGIN) / SP) * SP; z1 = np.ceil((allp[:, 2].max() + MARGIN) / SP) * SP
    I0, J0 = int(round(x0 / SP)), int(round(z0 / SP))
    nx, nz = int(round((x1 - x0) / SP)) + 1, int(round((z1 - z0) / SP)) + 1
    print('composite', nx, nz, nx * nz, 'x', x0, x1, 'z', z0, z1)
    JJ, II = np.mgrid[0:nz, 0:nx]
    X, Z = (II + I0) * SP, (JJ + J0) * SP
    nb = len(P_all)
    H = np.zeros((nb, nz, nx)); have = np.zeros((nb, nz, nx), bool); D = np.zeros((nb, nz, nx)); DP = np.zeros((nb, nz, nx))
    for b, (P, B) in enumerate(zip(P_all, B_all)):
        T = P['terrain']
        # composite cell -> world lattice index: (I, J) = R (i, j) + tc  =>  (i, j) = R^T ((I, J) - tc)
        Ri = B.R.T
        dI, dJ = II + I0 - B.tc[0], JJ + J0 - B.tc[1]
        wi = Ri[0, 0] * dI + Ri[0, 1] * dJ; wj = Ri[1, 0] * dI + Ri[1, 1] * dJ
        ci, cj = wi + 1024 - T.i0, wj + 2048 - T.j0  # world lattice i = x / SP; LAT_X0 = -1000 = -1024 cells, LAT_Z0 = -2000 = -2048 cells
        ok = (ci >= 0) & (ci < T.nx) & (cj >= 0) & (cj < T.nz)
        v = np.zeros((nz, nx), np.int64)
        v[ok] = T.a[cj[ok], ci[ok]].astype(np.int64) + B.units
        H[b] = v; have[b] = ok
        # distance to the path (and the census seeds), on a 0.5 m sampled path rasterised to the lattice
        mask = np.zeros((nz, nx), bool); mp = np.zeros((nz, nx), bool)
        for arr, m in ((paths[b], mp), (np.vstack([paths[b], seeds[b]]) if len(seeds[b]) else paths[b], mask)):
            pp = arr
            if arr is paths[b]:
                seg = np.linspace(0, 1, 3)[:, None]
                pp = np.vstack([arr[:-1] + (arr[1:] - arr[:-1]) * t for t in seg[:, 0]])
            gi = np.round(pp[:, 0] / SP).astype(int) - I0; gj = np.round(pp[:, 2] / SP).astype(int) - J0
            k = (gi >= 0) & (gi < nx) & (gj >= 0) & (gj < nz)
            m[gj[k], gi[k]] = True
        D[b] = ndimage.distance_transform_edt(~mask) * SP
        DP[b] = ndimage.distance_transform_edt(~mp) * SP
        # a block's data must reach FEATHER m from its path; where the crop ends sooner the weight is cut at the crop edge (reported)
        edge = ndimage.distance_transform_edt(ok) * SP
        D[b] = np.where(ok, D[b], 1e9)
        far = np.hypot(X, Z) > 60
        P['crop_margin'] = round(float(edge[(D[b] <= CORE) & far].min()), 1)
        print(P['id'], 'crop margin from the core outside the hub circle: min', P['crop_margin'], 'm')
    # weights: 1 in the core, smoothstep to 0 at FEATHER; competition where cores meet: exact when nearer by EXCL or more
    W = np.zeros_like(D)
    for b in range(nb):
        w = 1 - smooth((D[b] - CORE) / (FEATHER - CORE))
        other = np.min(np.delete(D, b, axis=0), axis=0)
        comp = smooth(0.5 + (other - D[b]) / (2 * EXCL))
        W[b] = w * comp * have[b]
        # the block's edge: fade over the last 8 m of the crop so no step is left where the data ends
        W[b] *= smooth(ndimage.distance_transform_edt(have[b]) * SP / 8.0)
    S = W.sum(0)
    over = S > 1
    W[:, over] /= S[over]
    S = W.sum(0)
    owner = np.where(S > 0, W.argmax(0), -1).astype(np.int8)
    core = np.zeros((nb, nz, nx), bool)
    for b in range(nb):
        core[b] = (W[b] >= 1 - 1e-9)
    R = np.hypot(X, Z)
    # filler: harmonic through the core cells and the pad, on a coarse grid (C cells)
    C = 4
    blockh = (W * H).sum(0) / np.maximum(S, 1e-9)
    fixed = np.zeros((nz, nx), bool); fval = np.zeros((nz, nx))
    anycore = core.any(0)
    # the filler is fixed to the blended block ground wherever the blocks weigh half or more (to about 60 m from a path), so the harmonic surface
    # continues the real ground beyond it instead of cutting a ramp through the feather
    held = S >= 0.5
    fixed[held] = True; fval[held] = blockh[held]
    pad = R <= PAD_R
    fixed[pad] = True; fval[pad] = 0
    cz, cx = (nz + C - 1) // C, (nx + C - 1) // C
    Fc = np.zeros((cz, cx)); Fix = np.zeros((cz, cx), bool)
    # a coarse cell is fixed when any fine cell in it is; its value is the mean of those fixed cells
    sumv = np.zeros((cz, cx)); cnt = np.zeros((cz, cx))
    np.add.at(sumv, (JJ // C, II // C), np.where(fixed, fval, 0)); np.add.at(cnt, (JJ // C, II // C), fixed)
    Fix = cnt > 0; Fc[Fix] = sumv[Fix] / cnt[Fix]
    n = cz * cx; idx = np.arange(n).reshape(cz, cx)
    rows, cols, vals = [], [], []; rhs = np.zeros(n)
    for (dj, di) in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        a = idx[max(0, -dj):cz - max(0, dj), max(0, -di):cx - max(0, di)].ravel()
        bnb = idx[max(0, dj):cz - max(0, -dj) if dj < 0 else cz, max(0, di):cx - max(0, -di) if di < 0 else cx]
        bnb = idx[max(0, dj):cz + min(0, dj), max(0, di):cx + min(0, di)].ravel()
        rows += [a, a]; cols += [a, bnb]; vals += [np.ones(len(a)), -np.ones(len(a))]
    rows = np.concatenate(rows); cols = np.concatenate(cols); vals = np.concatenate(vals)
    A = sparse.csr_matrix((vals, (rows, cols)), shape=(n, n))
    fx = Fix.ravel()
    A = A.tolil()
    for i in np.where(fx)[0]:
        A.rows[i] = [i]; A.data[i] = [1.0]
    A = A.tocsr(); rhs[fx] = Fc.ravel()[fx]
    Fsol = spsolve(A, rhs).reshape(cz, cx)
    # upsample (bilinear, cell centres at (c + 0.5) C - 0.5)
    fj = (JJ + 0.5) / C - 0.5; fi = (II + 0.5) / C - 0.5
    F = ndimage.map_coordinates(Fsol, [fj, fi], order=1, mode='nearest')
    Hc = blockh * S + F * (1 - S)
    Hc[anycore] = blockh[anycore]
    # hub: the pad and its ring (the run-ins keep their own ground within 6 m of a path)
    near = np.min(DP, axis=0)
    m = smooth((R - PAD_R) / (RING_R - PAD_R))
    keep = smooth((near - 4) / 6)
    Hc = np.where(R <= PAD_R, 0.0, Hc + (1 - m) * keep * (0 - Hc))
    Hc = np.where((R > PAD_R) & (R < RING_R) & (near < 4), Hc, Hc)
    # stored uint16: base so the lowest cell is >= 0
    base = int(np.floor(Hc.min())) - 2
    Hs = np.round(Hc - base).astype(np.int64)
    # cores: exactly the block integers (no rounding drift)
    for b in range(nb):
        c = core[b] & (R > RING_R)
        Hs[c] = H[b][c] - base
    assert Hs.min() >= 0 and Hs.max() < 65536
    Hs = Hs.astype(np.uint16)
    diag = np.zeros((nz, nx), np.uint8)
    for b, B in enumerate(B_all):
        if B.diag() == 'b': diag[owner == b] = 1
    # filler slope (degrees) outside the cores
    hy = Hs.astype(float) * SCALE
    gy, gx = np.gradient(hy, SP)
    slope = np.degrees(np.arctan(np.hypot(gx, gy)))
    fill = (S < 1e-6) & ~pad
    feath = (S > 1e-6) & ~anycore & ~pad
    rep = dict(nx=nx, nz=nz, I0=I0, J0=J0, x0=I0 * SP, z0=J0 * SP, spacing=SP, scale=SCALE, base_units=base, y_of_unit='y = (value + base_units) * scale (hub pad = 0)',
               blocks={P['id']: dict(**B.as_dict(), units=B.units, rim_world=P['rim']) for P, B in zip(P_all, B_all)},
               crop_margin_outside_hub={P['id']: P.get('crop_margin') for P in P_all},
               core_cells={P['id']: int(core[b].sum()) for b, P in enumerate(P_all)},
               filler_cells=int(fill.sum()), filler_slope_max=round(float(slope[fill].max()), 1), filler_slope_p99=round(float(np.percentile(slope[fill], 99)), 1),
               filler_over_40=int((slope[fill] > 40).sum()), feather_cells=int(feath.sum()), feather_slope_p99=round(float(np.percentile(slope[feath], 99)), 1), feather_over_40=int((slope[feath] > 40).sum()),
               core_slope_over_40={P['id']: int((slope[core[b]] > 40).sum()) for b, P in enumerate(P_all)}, size_m=[round(nx * SP), round(nz * SP)])
    # core overlap outside the hub circle (acceptance 3.5)
    ov = (core.sum(0) > 1) & (R > 60)
    rep['core_overlap_outside_hub'] = int(ov.sum())
    np.savez_compressed(f'{outdir}/composite.npz', H=Hs, diag=diag, owner=owner, W=W.astype(np.float32), core=core, D=np.min(DP, 0).astype(np.float32))
    json.dump(rep, open(f'{outdir}/composite.json', 'w'), indent=1)
    print(json.dumps({k: v for k, v in rep.items() if k != 'blocks'}))
    return rep


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
