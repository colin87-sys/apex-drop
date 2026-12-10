# THREE LINES (map `threelines`): readers for the three Shredders data packs (offline; the packs are not committed).
#   Peak Park top line  : <root>/peakpark_top            (H:\ShreddersExtract\peakpark_top; copy in /mnt/project-files/three-lines/peakpark_top/)
#   Maple Acres Lower   : <root>/maple/maple_lower_datapack (/mnt/project-files/maple-lower/maple_lower_datapack.zip)
#   Petrov Village      : <root>/petrov/petrov_datapack  (/mnt/project-files/petrov-line/petrov_datapack.zip)
# All three are in the one Shredders world frame (Unity metres, x east, y up, z north, left-handed) on the one terrain lattice
# (x = -1000 + i * 0.9765625, z = -2000 + j * 0.9765625). Each reader returns the terrain crop (raw uint16, row 0 south), the guide path
# of its line (world x, y, z per metre of arc) and the pack's own height formula. Pure numpy; no game code.
import json, os, csv
import numpy as np
from PIL import Image

SP = 0.9765625
LAT_X0, LAT_Z0 = -1000.0, -2000.0
ROOT = os.environ.get('TL_PACKS', '/home/user/data')


def lattice(x0, z0):
    i, j = (x0 - LAT_X0) / SP, (z0 - LAT_Z0) / SP
    assert abs(i - round(i)) < 1e-6 and abs(j - round(j)) < 1e-6, (x0, z0)
    return int(round(i)), int(round(j))


def resample(pts, step=1.0):
    """A polyline (N x 3, world x y z) resampled every `step` m of horizontal arc."""
    p = np.asarray(pts, float)
    d = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]
    s = np.arange(0, d[-1] + 1e-9, step)
    return np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1]), np.interp(s, d, p[:, 2])], s


class Terrain:
    def __init__(self, png, x0, z0, denom):
        self.a = np.asarray(Image.open(png)).astype(np.uint16)  # (nz, nx), row 0 south
        self.x0, self.z0, self.denom = x0, z0, denom
        self.scale = 1200.0 / denom
        self.i0, self.j0 = lattice(x0, z0)
        self.nz, self.nx = self.a.shape

    def y(self, x, z):  # bilinear, for census and layout only (the game reads the exact samples)
        fx, fz = (np.asarray(x) - self.x0) / SP, (np.asarray(z) - self.z0) / SP
        i = np.clip(np.floor(fx).astype(int), 0, self.nx - 2); j = np.clip(np.floor(fz).astype(int), 0, self.nz - 2)
        u, v = np.clip(fx - i, 0, 1), np.clip(fz - j, 0, 1)
        a = self.a.astype(float)
        h = a[j, i] * (1 - u) * (1 - v) + a[j, i + 1] * u * (1 - v) + a[j + 1, i] * (1 - u) * v + a[j + 1, i + 1] * u * v
        return h * self.scale

    def extent(self):
        return self.x0, self.z0, self.x0 + (self.nx - 1) * SP, self.z0 + (self.nz - 1) * SP


def peak():
    r = f'{ROOT}/peakpark_top'
    m = json.load(open(f'{r}/terrain/play_height_meta.json'))
    T = Terrain(f'{r}/terrain/play_height16_native.png', m['x_min'], m['z_min'], 32767)
    rl = json.load(open(f'{r}/run_lines.json'))
    pre = [[q[1], q[3], q[2]] for q in rl['top_line_preroll']['samples']]  # [s, x, z, y, slope, heading]
    top = [[q[1], q[3], q[2]] for q in rl['top_line']['samples']]
    sp = json.load(open(f'{r}/line/line_features.json'))
    spawn = [-427.199, 960.677, -2341.665]
    path, s = resample([spawn] + pre[1:] + top[1:], 1.0)
    # the run-out to the lift gate: 60 m further on the last heading, on the real slope (PLAN 4.2)
    d = path[-1] - path[-20]; d[1] = 0; d /= np.hypot(d[0], d[2])
    out = np.array([path[-1] + d * k for k in range(1, 61)]); out[:, 1] = T.y(out[:, 0], out[:, 2])
    path = np.vstack([path, out])
    return dict(id='peak', name='Peak Park', terrain=T, path=path, spawn=spawn, rim=spawn, pre_len=159.1, line_features=sp['features'])


MAPLE_LANE = [  # the corrected middle lane (maple-lower/video-check/VIDEO_CHECK.md): run-in point, then the features' points in ride order
    ('rim', [2127.0, None, 490.0]), ('138 entry', [2127.0, 224.6, 541.7]), ('138 exit', [2117.5, 224.6, 546.2]), ('134 entry', [2116.8, 222.1, 558.6]),
    ('158', [2122.0, 200.0, 638.0]), ('147 lip', [2133.5, 194.7, 707.1]), ('186 approach', [2200.0, None, 781.0]), ('186 lip', [2185.4, 174.1, 786.7]),
    ('155 entry', [2170.2, 167.2, 818.6]), ('sign 4 mound', [2185.0, 160.0, 872.0]), ('49 entry', [2166.0, 154.3, 901.4]),
    ('stamp 57', [2190.0, None, 935.0]), ('station B', [2252.4, 134.9, 943.6]),
]


def maple():
    r = f'{ROOT}/maple/maple_lower_datapack'
    m = json.load(open(f'{r}/terrain/lower_area_height_meta.json'))
    T = Terrain(f'{r}/terrain/lower_area_height16_native.png', m['x_min'], m['z_min'], 32766)
    pts = [[p[0], T.y(p[0], p[2]) if p[1] is None else p[1], p[2]] for _, p in MAPLE_LANE]
    path, s = resample(pts, 1.0)
    path[:, 1] = T.y(path[:, 0], path[:, 2])
    return dict(id='maple', name='Maple Acres', terrain=T, path=path, rim=[2127.0, float(T.y(2127.0, 490.0)), 490.0], lane=MAPLE_LANE)


def petrov(end_s=690.0):
    r = f'{ROOT}/petrov/petrov_datapack'
    m = json.load(open(f'{r}/terrain/play_height_meta.json'))
    T = Terrain(f'{r}/terrain/play_height16_native.png', m['x_min'], m['z_min'], 32767)
    rows = list(csv.DictReader(open(f'{r}/line_profile_1m.csv')))
    full = np.array([[float(q['x']), float(q['terrain_y']), float(q['z'])] for q in rows])
    path = full[: int(end_s) + 1]
    line = json.load(open(f'{r}/line.json'))
    return dict(id='petrov', name='Petrov', terrain=T, path=path, full=full, rim=[2823.22, 184.10, 1031.22], line=line)


def all_packs():
    return [peak(), maple(), petrov()]
