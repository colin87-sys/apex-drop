# THREE LINES, the whole of Peak Park (owner, 2026-12-08: "the whole park"): widens the composite heightfield from the Peak line's strip to every Peak Park
# section (TOP, MID, BOTTOM). Works on the generated data in src/park/layout/threelines/data (the composite is decoded losslessly; the Maple and Petrov
# packs are not needed), so every cell the other two lines stand on is kept bit for bit.
#   Peak's ground  the pack's native 0.98 m crop (exact, same integers as the strip's core) where it reaches; past it (MID's east end and all of BOTTOM,
#                  which the pack does not carry) the Shredders world heightmap (world_height16_7.8m.png, 7.8 m, bicubic), its difference to the crop
#                  carried 60 m out from the crop's edge so the two meet without a step.
#   zones          kept: the old cells within 40 m of Maple's and Petrov's lines and records, the hub (40 m) and everything north of pz 25. Peak: within
#                  45 m of every active Peak Park placement and of the race course (the mission ghost to its finish). Between: the difference
#                  (kept - Peak's ground) is spread harmonically (Laplace on a 3.9 m grid), so the Peak ground meets the kept cells smoothly.
#   python3 -I tools/threelines/peak_whole_terrain.py <data dir> <peakpark_top dir> <world_height16_7.8m.png> <work dir>
# Writes <work dir>/H_new.npy, diag_new.npy, hf_new.json (then peak_whole.py packs them).
import sys, json, zlib, base64, hashlib
import numpy as np
from PIL import Image
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve

DATA, PK, WORLD, WORK = sys.argv[1:5]
SP = 0.9765625


def decode():
    hf = json.loads(open(f'{DATA}/heightfield.js').read().split('export const HF = ')[1].split(';\n')[0])
    nx, nz = hf['nx'], hf['nz']
    planes = np.frombuffer(zlib.decompress(base64.b64decode(open(f'{DATA}/heightfield.b64.txt').read())), np.uint8)
    zz = (planes[:nx * nz].astype(np.int64) | (planes[nx * nz:].astype(np.int64) << 8)).reshape(nz, nx)
    res = (zz >> 1) ^ (-(zz & 1))
    H = np.cumsum(np.cumsum(res, axis=0), axis=1) % 65536
    assert hashlib.sha256(H.astype('<u2').tobytes()).hexdigest() == hf['sha256']
    dg = np.frombuffer(zlib.decompress(base64.b64decode(open(f'{DATA}/diag.b64.txt').read())), np.uint8).reshape(nz, nx)
    return hf, H.astype(np.int64), dg.copy()


def features():
    raw = zlib.decompress(base64.b64decode(open(f'{DATA}/features.b64.txt').read()))
    return json.loads(raw)


hf, H0, D0 = decode()
F = features()
B = F['BLOCKS']['peak']; t0, t1 = B['t_m']
base = -round(hf['y0'] / hf['scale'])
OFF = B['units'] - base  # composite value = Peak source integer + OFF
to_map = lambda x, z: (-np.asarray(x) + t0, -np.asarray(z) + t1)  # the half turn
to_world = to_map  # (its own inverse)

# ---- Peak Park's placements and race course (map frame) ----
md = json.load(open(f'{PK}/peakpark_map_data.json'))
pp = []
for c in ('kickers', 'rail_pieces', 'bend_rails', 'pipes_and_shapes', 'stamps', 'molders'):
    for q in md.get(c, []):
        if not q.get('active_in_hierarchy'): continue
        p = q.get('pos') or (q.get('control_points') or [None])[0]
        if p is None: continue
        if 'Helipad' in (q.get('name') or ''): continue
        pp.append(to_map(p[0], p[2]))
g = np.load(f'{PK}/line/ghost_recording.npz')['sb'][:, :3]
gx, gz = to_map(g[:, 0], g[:, 2])
pp += list(zip(gx[::10], gz[::10]))
pp = np.array(pp, float)

# ---- the new grid: the old one widened west and south, on the same lattice ----
M = 80.0
I0o, J0o = round(hf['x0'] / SP), round(hf['z0'] / SP)
I0 = min(I0o, int(np.floor((pp[:, 0].min() - M) / SP))); J0 = min(J0o, int(np.floor((pp[:, 1].min() - M) / SP)))
nx = I0o - I0 + hf['nx']; nz = J0o - J0 + hf['nz']
oi, oj = I0o - I0, J0o - J0  # the old grid's offset in the new one
X = (I0 + np.arange(nx)) * SP; Z = (J0 + np.arange(nz)) * SP
print('grid', nx, nz, 'x0', I0 * SP, 'z0', J0 * SP, 'old at', oi, oj, flush=True)
old = np.zeros((nz, nx), bool); old[oj:oj + hf['nz'], oi:oi + hf['nx']] = True
Hold = np.zeros((nz, nx), np.int64); Hold[old] = H0.ravel()

# ---- Peak's ground R (composite units) ----
cm = json.load(open(f'{PK}/terrain/play_height_meta.json'))
C = np.array(Image.open(f'{PK}/terrain/play_height16_native.png')).astype(np.int64)  # row 0 south
W = np.array(Image.open(WORLD)).astype(float); WS, WX0, WZ0 = 8000 / 1024, -3000.0, -4000.0
XX, ZZ = np.meshgrid(X, Z)
wx, wz = to_world(XX, ZZ)
ci = np.round((wx - cm['x_min']) / SP).astype(np.int64); cj = np.round((wz - cm['z_min']) / SP).astype(np.int64)
inC = (ci >= 0) & (ci < C.shape[1]) & (cj >= 0) & (cj < C.shape[0])
assert np.allclose((wx[inC] - cm['x_min']) / SP, ci[inC], atol=1e-6)  # lattice points land on lattice points
Wv = ndimage.map_coordinates(W, [(wz - WZ0) / WS, (wx - WX0) / WS], order=3, mode='nearest')
crop = np.zeros((nz, nx)); crop[inC] = C[cj[inC], ci[inC]]
E = np.where(inC, crop - Wv, 0.0)
# the crop's own edge 6 cells in (its outermost rows can differ); carried out over 60 m, fading
inner = ndimage.binary_erosion(inC, iterations=6)
dist, (ni, nj) = ndimage.distance_transform_edt(~inner, return_indices=True)
fade = np.clip(1 - dist * SP / 60.0, 0, 1)
Eo = E[ni, nj] * fade
R = np.where(inner, crop, Wv + Eo) + OFF
print('crop cells', int(inC.sum()), 'world-map cells', int((~inC).sum()), flush=True)

# ---- zones ----
def near(points, r):
    m = np.zeros((nz, nx), bool)
    ii = np.round((points[:, 0] / SP) - I0).astype(int); jj = np.round((points[:, 1] / SP) - J0).astype(int)
    ok = (ii >= 0) & (ii < nx) & (jj >= 0) & (jj < nz); m[jj[ok], ii[ok]] = True
    return ndimage.distance_transform_edt(~m) * SP <= r
others = [q[:2] for k in ('maple', 'petrov') for q in F['LINES'][k]['pts']]
others += [[r['wm'][3], r['wm'][11]] for r in F['RECORDS'] if r['line'] != 'peak']
K = old & (near(np.array(others), 40.0) | (np.hypot(XX, ZZ) < 40) | (ZZ > 25))
# the old Peak strip's own core: where the old composite already is the crop's integer (kept as it is)
core = old & inC & (Hold == np.round(R).astype(np.int64)) & near(np.array([q[:2] for q in F['LINES']['peak']['pts']]), 60.0)
# a 40 m band between the kept cells and Peak's ground, where the harmonic difference carries one into the other
band = ndimage.distance_transform_edt(~K) * SP <= 40.0
Pz = (near(pp, 45.0) & ~band) | core
print('kept', int(K.sum()), 'peak', int(Pz.sum()), 'core', int(core.sum()), flush=True)

# ---- the difference, harmonic between the zones (a 4 x coarser grid), then exact on both zones ----
c = 4
cz, cx = (nz + c - 1) // c, (nx + c - 1) // c
def coarse(a, how):
    p = np.zeros((cz * c, cx * c), a.dtype); p[:nz, :nx] = a
    p = p.reshape(cz, c, cx, c)
    return p.mean(axis=(1, 3)) if how == 'mean' else p.any(axis=(1, 3))
Dk = np.where(K, Hold - R, 0.0)
Kc = coarse(K, 'any'); Pc = coarse(Pz, 'any') & ~Kc
Dc = coarse(Dk, 'mean') / np.maximum(coarse(K.astype(float), 'mean'), 1e-9)
fixed = Kc | Pc
val = np.where(Kc, Dc, 0.0)
n = cz * cx; idx = np.arange(n).reshape(cz, cx)
rows, cols, vals = [], [], []
b = np.zeros(n)
fr = fixed.ravel()
rows.append(idx.ravel()[fr]); cols.append(idx.ravel()[fr]); vals.append(np.ones(fr.sum())); b[fr] = val.ravel()[fr]
free = ~fixed
deg = np.zeros((cz, cx))
for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
    nb = np.zeros((cz, cx), bool)
    sj = slice(max(dj, 0), cz + min(dj, 0)); si = slice(max(di, 0), cx + min(di, 0))
    tj = slice(max(-dj, 0), cz + min(-dj, 0)); ti = slice(max(-di, 0), cx + min(-di, 0))
    m = np.zeros((cz, cx), bool); m[tj, ti] = True  # cells that have this neighbour
    a = idx[tj, ti][free[tj, ti]]; bb = idx[sj, si][free[tj, ti]]
    rows.append(a); cols.append(bb); vals.append(-np.ones(len(a)))
    deg += m
fi = idx[free]
rows.append(fi); cols.append(fi); vals.append(deg[free])
A = sparse.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
print('solving', n, flush=True)
sol = spsolve(A.tocsc(), b).reshape(cz, cx)
# back to the fine grid (bilinear on the coarse cell centres)
fj = (np.arange(nz) + 0.5) / c - 0.5; fi_ = (np.arange(nx) + 0.5) / c - 0.5
FJ, FI = np.meshgrid(fj, fi_, indexing='ij')
Dfine = ndimage.map_coordinates(sol, [FJ, FI], order=1, mode='nearest')
Dfine[Pz] = 0.0
Hn = np.round(R + Dfine).astype(np.int64)
Hn[K] = Hold[K]
Hn[core] = Hold[core]
# BOTTOM lies 730 m under the hub: every sample moves up by SHIFT units and HF.y0 by SHIFT * scale, so map heights are unchanged (records keep FRAME.y0)
SHIFT = max(0, int(-Hn.min()) + 64)
Hn += SHIFT
assert Hn.min() >= 0 and Hn.max() < 65536
diag = np.zeros((nz, nx), np.uint8); diag[old] = D0.ravel(); diag[Pz] = 0
# report: the step at the zone edges (largest neighbour difference in metres, against Peak's own ground)
gx_, gz_ = np.abs(np.diff(Hn, axis=1)) * hf['scale'], np.abs(np.diff(Hn, axis=0)) * hf['scale']
slope = np.degrees(np.arctan(np.hypot(np.gradient(Hn.astype(float), axis=1), np.gradient(Hn.astype(float), axis=0)) * hf['scale'] / SP))
print('max step x', round(gx_.max(), 2), 'z', round(gz_.max(), 2), 'slope p99', round(np.percentile(slope, 99), 1), 'max', round(slope.max(), 1))
print('shift', SHIFT, 'old cells changed', int((Hn[old] != Hold[old] + SHIFT).sum()), 'of', int(old.sum()), '; kept changed', int((Hn[K] != Hold[K] + SHIFT).sum()))
np.save(f'{WORK}/H_new.npy', Hn.astype(np.uint16)); np.save(f'{WORK}/diag_new.npy', diag)
np.save(f'{WORK}/zones.npy', (K * 1 + Pz * 2 + inC * 4).astype(np.uint8))
json.dump(dict(nx=int(nx), nz=int(nz), x0=I0 * SP, z0=J0 * SP, shift=SHIFT, y0=hf['y0'] + SHIFT * hf['scale'], I0=int(I0), J0=int(J0), oi=int(oi), oj=int(oj)), open(f'{WORK}/hf_new.json', 'w'))
