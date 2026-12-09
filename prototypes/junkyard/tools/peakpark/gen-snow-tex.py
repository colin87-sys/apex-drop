#!/usr/bin/env python3
# PEAK PARK AAA look, WP2 (PLAN.md 2.5, PLAN_REV2.md R2.3): our own procedural, exactly tileable textures for the snow and rock material
# (src/render/peak/snowMaterial.js). numpy + PIL only; deterministic (fixed seeds). Every map is periodic by construction (FFT noise, torus distances,
# integer wave numbers), so it tiles with no seam.
#
#   python3 tools/peakpark/gen-snow-tex.py [--out public/assets/peak] [--preview dir]
#
# Outputs (PNG, linear data unless noted; `_md` = 512² half-size copies for the medium tier, R2.7 memory rule, made by an exact 2x2 box so they tile too):
#   snow_detail.png   512² RGBA  RG fine grain normal (tile 1.7 m), BA wind-ripple normal (tile 11 m). xy * 0.5 + 0.5, z implied.
#   snow_macro.png    1024² RGB  R old board tracks (thin arcs, 1 = groove), G crust / wind-pack mask (soft blobs), B albedo variation (0.5 = mean). Tile 48 m.
#   snow_macro_md.png 512²
#   snow_glitter.png  256² RGBA  white noise: RG facet offset, B twinkle phase, A presence threshold (sampled NEAREST, never compressed). Tile 7.68 m (3 cm cells).
#   rock.png          1024² RGBA sRGB albedo (mean ~ (62,67,92), slate blue) + A height (0..1, cracks low). Tile 8 m. Fallback for WP7's gen_rock_cliff.
#   rock_md.png       512²
import argparse
import os
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '../../public/assets/peak'))
ap.add_argument('--preview', default=None, help='also write 2x2-tiled previews here')
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)


def freqs(n):
    k = np.fft.fftfreq(n) * n  # cycles per tile
    return np.meshgrid(k, k)  # kx varies along columns (x), ky along rows (y)


def spec_noise(n, seed, k_lo, k_hi, beta=1.0, ax=1.0, ay=1.0, rot=0.0):
    """Periodic band-limited noise: white noise filtered by k^-beta between k_lo and k_hi cycles per tile (soft edges), optionally anisotropic."""
    rng = np.random.default_rng(seed)
    w = rng.standard_normal((n, n))
    kx, ky = freqs(n)
    c, s = np.cos(rot), np.sin(rot)
    u, v = (kx * c + ky * s) * ax, (-kx * s + ky * c) * ay
    k = np.sqrt(u * u + v * v) + 1e-9
    band = (1 / (1 + (k_lo / k) ** 6)) * (1 / (1 + (k / k_hi) ** 6))
    f = np.fft.ifft2(np.fft.fft2(w) * band * k ** -beta).real
    f -= f.mean()
    return f / (f.std() + 1e-12)


def grad(h, scale):
    """Periodic central differences (height units per texel * scale)."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * scale
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * scale
    return gx, gy


def normal_xy(h, scale):
    gx, gy = grad(h, scale)
    l = np.sqrt(gx * gx + gy * gy + 1)
    return -gx / l, -gy / l


def u8(a):
    return np.clip(np.round(a * 255), 0, 255).astype(np.uint8)


def half(img):
    """Exact 2x2 box downscale (keeps a periodic image periodic)."""
    a = img.astype(np.float32)
    return np.round((a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4).astype(np.uint8)


def save(name, arr, md=False):
    mode = {2: 'L', 3: 'RGB', 4: 'RGBA'}[arr.shape[2] if arr.ndim == 3 else 2]
    Image.fromarray(arr, mode).save(os.path.join(args.out, name + '.png'), optimize=True)
    if md:
        Image.fromarray(half(arr), mode).save(os.path.join(args.out, name + '_md.png'), optimize=True)
    if args.preview:
        os.makedirs(args.preview, exist_ok=True)
        t = np.tile(arr, (2, 2, 1) if arr.ndim == 3 else (2, 2))
        Image.fromarray(t[..., :3] if arr.ndim == 3 and arr.shape[2] == 4 else t).save(os.path.join(args.preview, name + '_tiled.png'))
        if arr.ndim == 3 and arr.shape[2] == 4:
            Image.fromarray(np.tile(arr[..., 3], (2, 2))).save(os.path.join(args.preview, name + '_A_tiled.png'))
    print(name, arr.shape)


def torus_cells(n, pts, chunk=16):
    """Periodic Voronoi on an n x n torus: F1, F2 distances (texels) and the nearest point's index."""
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    f1 = np.full((n, n), 1e9, np.float32); f2 = np.full((n, n), 1e9, np.float32); idx = np.zeros((n, n), np.int32)
    for i, (px, py) in enumerate(pts):
        dx = np.abs(xx - px); dx = np.minimum(dx, n - dx)
        dy = np.abs(yy - py); dy = np.minimum(dy, n - dy)
        d = np.sqrt(dx * dx + dy * dy)
        closer = d < f1
        f2 = np.where(closer, f1, np.minimum(f2, d))
        idx = np.where(closer, i, idx)
        f1 = np.where(closer, d, f1)
    return f1, f2, idx


# ---- snow_detail: 512², RG fine grain (1.7 m tile, 3.3 mm texels), BA wind ripple (11 m tile, 2.1 cm texels)
N = 512
# fine grain: crystals and scuffs, 1.5 cm to 25 cm, plus sparse scuff dimples
g = spec_noise(N, 11, 7, 110, beta=0.6) * 0.8 + spec_noise(N, 12, 2, 8, beta=0.3) * 0.4
gx_, gy_ = normal_xy(g, 0.55)
# wind ripple: ridges across the wind (long along one axis), 0.4 to 2.5 m wavelengths, broken by a soft mask so it is not corrugated everywhere
rip = spec_noise(N, 21, 5, 26, beta=0.8, ax=1.0, ay=0.22, rot=0.18)
rip = np.sign(rip) * np.abs(rip) ** 0.8  # slightly sharper crests
mask = spec_noise(N, 22, 1, 4, beta=0.5)
rip *= np.clip(0.55 + 0.45 * mask, 0.1, 1.0)
rip += spec_noise(N, 23, 20, 120, beta=0.8) * 0.15
rx, ry = normal_xy(rip, 0.9)
detail = np.stack([u8(gx_ * 0.5 + 0.5), u8(gy_ * 0.5 + 0.5), u8(rx * 0.5 + 0.5), u8(ry * 0.5 + 0.5)], -1)
save('snow_detail', detail)

# ---- snow_macro: 1024², tile 48 m (4.7 cm texels)
N = 1024
M = 48.0
tex = N / M  # texels per metre
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
tracks = np.zeros((N, N), np.float32)
rng = np.random.default_rng(31)
# old board tracks: S-turns mostly down the fall line (texture v = park z), periodic: every term is an integer number of cycles per tile
for t in range(14):
    x0 = rng.uniform(0, N)
    a1, k1 = rng.uniform(1.5, 3.8) * tex, rng.integers(1, 3)       # long S-turns: 24-48 m
    a2, k2 = rng.uniform(0.3, 0.9) * tex, rng.integers(3, 7)       # wiggle
    p1, p2 = rng.uniform(0, 2 * np.pi, 2)
    width = rng.uniform(0.05, 0.09) * tex                          # half width 5-9 cm (thin)
    cx = x0 + a1 * np.sin(2 * np.pi * k1 * yy / N + p1) + a2 * np.sin(2 * np.pi * k2 * yy / N + p2)
    d = np.abs(xx - cx) % N; d = np.minimum(d, N - d)
    line = np.clip(1 - d / width, 0, 1) ** 0.7
    # broken into runs (integer cycles so it tiles), and faded between them
    runs = np.clip(np.sin(2 * np.pi * rng.integers(2, 5) * yy / N + rng.uniform(0, 6.3)) * 2.2 + 0.6, 0, 1)
    tracks = np.maximum(tracks, line * runs * rng.uniform(0.55, 1.0))
crust = spec_noise(N, 41, 2, 10, beta=1.2)
crust = np.clip((crust - 0.2) * 0.9 + 0.5, 0, 1)  # soft blobs, ~35 % above 0.5
alb = spec_noise(N, 51, 3, 60, beta=1.0)
alb = np.clip(0.5 + alb * 0.12, 0, 1)
macro = np.stack([u8(tracks), u8(crust), u8(alb)], -1)
save('snow_macro', macro, md=True)

# ---- snow_glitter: 256² white noise, 3 cm cells
rng = np.random.default_rng(61)
glit = rng.integers(0, 256, (256, 256, 4), dtype=np.uint8)
save('snow_glitter', glit)

# ---- rock: 1024², tile 8 m (7.8 mm texels): planar facets, fractures, strata; albedo slate blue, height in A
N = 1024
rng = np.random.default_rng(71)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
# domain warp (periodic) so cells and strata are not straight
wx = spec_noise(N, 72, 1, 6, beta=1.0) * 18; wy = spec_noise(N, 73, 1, 6, beta=1.0) * 18
def warp(f, x, y):
    xi = np.mod(np.round(x), N).astype(np.int32); yi = np.mod(np.round(y), N).astype(np.int32)
    return f[yi, xi]
# big facets: ~1.1 m blocks, each a tilted plane (the reference's planar faces)
pts = rng.uniform(0, N, (48, 2))
f1, f2, idx = torus_cells(N, pts)
f1 = warp(f1, xx + wx, yy + wy); f2 = warp(f2, xx + wx, yy + wy); idx = warp(idx, xx + wx, yy + wy)
tilt = rng.normal(0, 1, (48, 2)) * 0.0022
off = rng.uniform(-0.25, 0.25, 48)
dxp = (xx - pts[idx, 0] + N / 2) % N - N / 2; dyp = (yy - pts[idx, 1] + N / 2) % N - N / 2
facet = off[idx] + tilt[idx, 0] * dxp + tilt[idx, 1] * dyp
crack = np.clip(1 - (f2 - f1) / 14.0, 0, 1) ** 1.5          # wide soft fractures between blocks
# small chips inside the blocks
pts2 = rng.uniform(0, N, (260, 2))
g1, g2, idx2 = torus_cells(N, pts2)
chip = rng.uniform(-0.08, 0.08, 260)[idx2] + 0.12 * np.clip(1 - (g2 - g1) / 4.0, 0, 1) * -1
# strata: integer wave numbers (4 across, 22 down: dipping bands) under the warp
strata = np.sin(2 * np.pi * (4 * (xx + wx * 1.5) + 22 * (yy + wy * 1.5)) / N)
fine = spec_noise(N, 74, 20, 300, beta=0.7)
# ridged multi-scale relief (breaks the 'paving' read: blocks are lumpy, not flat tiles)
ridge = 1 - np.abs(spec_noise(N, 77, 3, 40, beta=0.9)); ridge2 = 1 - np.abs(spec_noise(N, 78, 12, 120, beta=0.8))
h = 1.6 * facet + 0.5 * chip - 0.28 * crack + 0.05 * strata + 0.012 * fine + 0.22 * ridge + 0.03 * ridge2
h = (h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1))
h = np.clip(h, 0, 1)
# albedo: slate blue; lighter on the high, sunward-tilted faces, darker in the cracks, block-to-block value shifts, a few pale (quartz) veins
val = 0.80 + 0.55 * (h - 0.5) + rng.uniform(-0.2, 0.2, 48)[idx] - 0.45 * crack + 0.10 * fine + 0.06 * strata + 0.12 * (ridge2 - 0.5)
val = np.clip(val, 0.12, None)
hue = spec_noise(N, 76, 1, 5, beta=1.0) * 0.04
target = np.array([62, 67, 92]) / 255.0
lin_target = target ** 2.2
rgb = np.stack([val * (1 + hue), val, val * (1 - hue * 0.5)], -1)
rgb = np.clip(rgb, 0.05, None)
rgb = rgb / rgb.reshape(-1, 3).mean(0) * lin_target    # colour-match the mean (linear) to the target
srgb = np.clip(rgb, 0, 1) ** (1 / 2.2)
rock = np.concatenate([u8(srgb), u8(h)[..., None]], -1)
print('rock mean sRGB', rock[..., :3].reshape(-1, 3).mean(0).round(1), 'height<0.36 share', round(float((h < 0.36).mean()), 3))
save('rock', rock, md=True)
