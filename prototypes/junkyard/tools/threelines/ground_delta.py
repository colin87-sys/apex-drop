# THREE LINES feature audit: how far our built ground (the composite heightfield) lies from Shredders' own terrain, everywhere Peak Park's block covers.
# The real terrain is the game's native 0.977 m world tiles (glacier/terrain/tile_<i>_<j>_height16.png from the extract; Peak Park reads tiles 1_2, 1_3,
# 2_2, 2_3), turned and shifted by Peak's block (half turn, t_m, dy_m). Checked against the pack's own native crop (play_height16_native.png): 0.0 m.
#   python3 -I tools/threelines/ground_delta.py <data dir> <tiles dir> <out dir> <play_height_meta.json> <play_height16_native.png>
# Writes <out>/delta.f32 (float32, ours - real in metres, row-major on the composite's own grid) and <out>/delta.json (the grid). ground_shift.mjs reads them.
import sys, json, zlib, base64, hashlib
import numpy as np
from PIL import Image
DATA = sys.argv[1]; TILES = sys.argv[2]; OUT = sys.argv[3]
SP = 0.9765625
hf = json.loads(open(f'{DATA}/heightfield.js').read().split('export const HF = ')[1].split(';\n')[0])
nx, nz = hf['nx'], hf['nz']
planes = np.frombuffer(zlib.decompress(base64.b64decode(open(f'{DATA}/heightfield.b64.txt').read())), np.uint8)
zz = (planes[:nx * nz].astype(np.int64) | (planes[nx * nz:].astype(np.int64) << 8)).reshape(nz, nx)
res = (zz >> 1) ^ (-(zz & 1))
H = np.cumsum(np.cumsum(res, axis=0), axis=1) % 65536
assert hashlib.sha256(H.astype('<u2').tobytes()).hexdigest() == hf['sha256']
ours = H * hf['scale'] - hf['y0']          # map y (raw composite)
X = hf['x0'] + np.arange(nx) * SP; Z = hf['z0'] + np.arange(nz) * SP
tiles = {}
def tile(i, j):
    if (i, j) not in tiles: tiles[(i, j)] = np.array(Image.open(f'{TILES}/tile_{i}_{j}_height16.png')).astype(np.float64)
    return tiles[(i, j)]
def real_world(wx, wz):
    out = np.full(wx.shape, np.nan)
    for i in (1, 2):
        for j in (2, 3):
            x0 = -3000 + 2000 * i; z0 = 2000 - 2000 * j
            m = (wx >= x0) & (wx < x0 + 2000) & (wz >= z0) & (wz < z0 + 2000)
            if not m.any(): continue
            T = tile(i, j)
            c = (wx[m] - x0) / SP; r = (wz[m] - z0) / SP   # row 0 south (as the crop meta says)
            c0 = np.floor(c).astype(int); r0 = np.floor(r).astype(int); fc = c - c0; fr = r - r0
            c0 = np.clip(c0, 0, 2047); r0 = np.clip(r0, 0, 2047)
            v = T[r0, c0] * (1 - fc) * (1 - fr) + T[r0, c0 + 1] * fc * (1 - fr) + T[r0 + 1, c0] * (1 - fc) * fr + T[r0 + 1, c0 + 1] * fc * fr
            out[m] = v * 1200 / 32767
    return out
# check the tile convention against the pack's native crop
cm = json.load(open(sys.argv[4]))
C = np.array(Image.open(sys.argv[5])).astype(np.float64)
rr = np.random.default_rng(1); ci = rr.integers(5, C.shape[1] - 5, 2000); cj = rr.integers(5, C.shape[0] - 5, 2000)
wx = cm['x_min'] + ci * SP; wz = cm['z_min'] + cj * SP
d = real_world(wx, wz) - C[cj, ci] * 1200 / 32767
print('tile vs crop: max |d|', np.nanmax(np.abs(d)), 'median', np.nanmedian(d))
# Peak's block (features.b64.txt BLOCKS.peak): a half turn, so world = (t_m - map); map y = world y + dy_m
XX, ZZ = np.meshgrid(X, Z)
F = json.loads(zlib.decompress(base64.b64decode(open(f'{DATA}/features.b64.txt').read())))
BK = F['BLOCKS']['peak']; assert BK['turn_cw_deg'] == 180
wx = BK['t_m'][0] - XX; wz = BK['t_m'][1] - ZZ
real = real_world(wx, wz) + BK['dy_m']
delta = ours - real
delta.astype('<f4').tofile(f'{OUT}/delta.f32')
json.dump({'x0': hf['x0'], 'z0': hf['z0'], 'nx': nx, 'nz': nz, 'sp': SP}, open(f'{OUT}/delta.json', 'w'))
ok = ~np.isnan(delta)
print('cells with real', ok.sum(), 'delta pct', np.nanpercentile(delta, [1, 5, 25, 50, 75, 95, 99]))
