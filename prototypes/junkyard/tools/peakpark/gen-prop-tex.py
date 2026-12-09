#!/usr/bin/env python3
# PEAK PARK AAA (PLAN.md 2.7, PLAN_REV2 R2.4.3; owner WP5b): public/assets/peak/prop_detail.png, the props' one detail texture, 512 x 512 RGBA, tileable,
# linear data (junk.js JJ_AAA samples it with textureGrad, planar on the dominant axis, PROPS.detailTile m a repeat):
#   R  wood grain (along u): WP7's public/assets/peak/wood_lum*.png (512 greyscale) when it exists, else procedural; mean ~0.5
#   G  fine grain (paint, metal, stone, needles): mean 0.5
#   B  plank / shingle edge: 1 on the seams between boards (8 boards a repeat, butt joints staggered), else 0
#   A  height for the snow caps' ragged edge: soft blobs, mean 0.5
# usage: python3 tools/peakpark/gen-prop-tex.py [--out public/assets/peak] [--seed 5] [--wood <wood_lum.png>]  (--wood: the grain source, default <out>/wood_lum*.png)
import argparse, os
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
here = os.path.dirname(os.path.abspath(__file__))
ap.add_argument('--out', default=os.path.join(here, '..', '..', 'public', 'assets', 'peak'))
ap.add_argument('--seed', type=int, default=5)
ap.add_argument('--wood', default=None)
a = ap.parse_args()
N = 512
rng = np.random.default_rng(a.seed)

def noise(fmin, fmax, slope=1.0, aniso=(1.0, 1.0)):
    """Periodic band-limited noise (FFT filtered white noise), normalised to mean 0, sd 1. aniso scales the u / v frequencies."""
    w = rng.standard_normal((N, N))
    fy = np.fft.fftfreq(N)[:, None] * N * aniso[1]; fx = np.fft.fftfreq(N)[None, :] * N * aniso[0]
    f = np.sqrt(fx * fx + fy * fy)
    filt = ((f >= fmin) & (f <= fmax)) / np.maximum(f, 1) ** slope
    out = np.real(np.fft.ifft2(np.fft.fft2(w) * filt))
    return (out - out.mean()) / (out.std() + 1e-9)

def to01(x, mean=0.5, sd=0.17): return np.clip(mean + sd * x, 0, 1)

# R: wood grain
wood = None
for p in ([a.wood] if a.wood else [os.path.join(a.out, n) for n in ('wood_lum.png', 'wood_lum_md.png')]):
    if os.path.exists(p):
        im = Image.open(p).convert('L').resize((N, N), Image.LANCZOS)
        g = np.asarray(im).astype(float) / 255
        # the grain runs along u: if the source's runs along v, turn it (the axis with the stronger long correlation)
        if np.abs(np.diff(g, axis=1)).mean() > np.abs(np.diff(g, axis=0)).mean(): g = g.T
        wood = to01((g - g.mean()) / (g.std() + 1e-9), 0.5, 0.18); print('wood grain from', p)
        break
if wood is None:
    y = np.arange(N)[:, None] / N
    warp = noise(1, 4, 1.0) * 0.012 + noise(4, 12, 1.0) * 0.004
    rings = np.sin((y + warp) * 2 * np.pi * 46) * 0.5 + 0.5          # growth lines along u (46 across a repeat)
    streak = noise(2, 40, 0.5, aniso=(12.0, 1.0))                    # long streaks: low frequency along u, high across
    knots = np.clip(noise(3, 8, 1.0) - 2.2, 0, None)
    wood = to01(0.9 * (rings - 0.5) / 0.35 + 0.7 * streak - 1.5 * knots, 0.5, 0.15)
    print('wood grain procedural (no wood_lum*.png)')

# G: fine grain
fine = to01(noise(20, 160, 0.6) * 0.8 + noise(4, 20, 1.0) * 0.4, 0.5, 0.15)

# B: plank / shingle edges: 8 boards across v, a seam 3 px wide (soft), butt joints staggered every 1-2 repeats of u
B = np.zeros((N, N))
board = N // 8
v = np.arange(N)
dv = np.minimum(v % board, board - (v % board)).astype(float)
B += np.clip(1.6 - dv, 0, 1)[:, None]
for b in range(8):
    x0 = int(rng.integers(0, N)); half = int(rng.integers(N // 3, N // 2 + 1))
    for x in (x0, (x0 + half) % N):
        dx = np.minimum(np.abs(np.arange(N) - x), N - np.abs(np.arange(N) - x)).astype(float)
        B[b * board:(b + 1) * board, :] = np.maximum(B[b * board:(b + 1) * board, :], np.clip(1.6 - dx, 0, 1)[None, :])
B = np.clip(B, 0, 1)

# A: height for the snow caps' edge
A = to01(noise(2, 10, 1.0) * 0.75 + noise(10, 40, 1.0) * 0.35, 0.5, 0.2)

img = np.stack([wood, fine, B, A], -1)
os.makedirs(a.out, exist_ok=True)
Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGBA').save(os.path.join(a.out, 'prop_detail.png'), optimize=True)
print('wrote', os.path.join(a.out, 'prop_detail.png'), 'means', [round(float(c.mean()), 3) for c in (wood, fine, B, A)])
