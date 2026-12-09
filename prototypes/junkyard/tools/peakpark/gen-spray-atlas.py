#!/usr/bin/env python3
"""PEAK PARK AAA look (PLAN.md 2.9, owner WP4): the spray sprite atlas, procedural (no generated or third-party images).

  python3 tools/peakpark/gen-spray-atlas.py [--size 256] [--out public/assets/peak/spray_atlas.png]

A 2 x 2 atlas of soft snow-spray sprites, each cell `size/2` px, zero at the cell border (mips do not bleed):
  0, 1, 2  billows: a few overlapping soft lobes, eroded by fractal noise at the rim, so a cloud reads as a soft voluminous puff, not a disc
  3        a grain: a small compact soft blob (clumps, crystals, sparks)
Channels (linear, not sRGB): R, G = the puff's surface normal x, y in sprite space (0.5 + 0.5 n, from the gradient of the blurred density read as a
height field; +y up); B = thickness (the density blurred, for the light's soak through); A = density (coverage). Deterministic (fixed seed).
"""
import argparse
import os
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--size', type=int, default=256)
ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '../../public/assets/peak/spray_atlas.png'))
args = ap.parse_args()
N = args.size // 2
rng = np.random.default_rng(20261209)


def value_noise(n, cells, rng):
    """Tileable smooth value noise in 0..1 on an n x n grid with `cells` lattice cells."""
    g = rng.random((cells, cells))
    t = np.arange(n) / n * cells
    i0 = np.floor(t).astype(int)
    f = t - i0
    f = f * f * (3 - 2 * f)
    i1 = (i0 + 1) % cells
    a = g[np.ix_(i0, i0)]; b = g[np.ix_(i0, i1)]; c = g[np.ix_(i1, i0)]; d = g[np.ix_(i1, i1)]
    fy = f[:, None]; fx = f[None, :]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(n, rng, octaves=5, base=4):
    out = np.zeros((n, n)); amp = 0.5; tot = 0
    for o in range(octaves):
        out += value_noise(n, base * 2 ** o, rng) * amp; tot += amp; amp *= 0.5
    return out / tot


def blur(a, r):
    """Separable box blur, three passes (about Gaussian), radius r px, edges clamped."""
    for _ in range(3):
        for ax in (0, 1):
            p = np.pad(a, [(r, r) if k == ax else (0, 0) for k in (0, 1)], mode='edge')
            c = np.cumsum(p, axis=ax)
            c = np.concatenate([np.zeros_like(np.take(c, [0], axis=ax)), c], axis=ax)
            a = (np.take(c, range(2 * r + 1, c.shape[ax]), axis=ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), axis=ax)) / (2 * r + 1)
    return a


y, x = np.mgrid[0:N, 0:N]
u = (x + 0.5) / N * 2 - 1
v = 1 - (y + 0.5) / N * 2  # +v up


def billow(rng, lobes):
    dens = np.zeros((N, N))
    for _ in range(lobes):
        cx, cy = rng.uniform(-0.28, 0.28), rng.uniform(-0.25, 0.22)
        r = rng.uniform(0.26, 0.42)
        dens = np.maximum(dens, np.exp(-((u - cx) ** 2 + (v - cy) ** 2) / (2 * r * r)) * rng.uniform(0.75, 1.0))
    # erode the rim with fractal noise: wispy, cauliflower edges
    n1 = fbm(N, rng, 5, 3)
    dens = dens * (0.55 + 0.9 * n1) - 0.18
    dens = np.clip(dens / 0.75, 0, 1)
    dens = blur(dens, max(1, N // 64))
    # a soft round window so the cell border is zero
    rr = np.sqrt(u * u + v * v)
    dens *= np.clip((0.97 - rr) / 0.25, 0, 1)
    dens = dens / max(1e-6, dens.max())  # a full-density core: the billow reads as thick snow, its rim stays wispy
    return np.clip(dens, 0, 1) ** 0.8


def grain():
    rr = np.sqrt(u * u + v * v)
    d = np.exp(-(rr / 0.42) ** 2 * 2.2)
    d = np.clip((d - 0.04) / 0.96, 0, 1)
    return d


cells = [billow(rng, 5), billow(rng, 4), billow(rng, 6), grain()]
atlas = np.zeros((2 * N, 2 * N, 4))
for k, dens in enumerate(cells):
    h = blur(dens, max(2, N // 24))  # the puff's height field
    gy, gx = np.gradient(h)
    s = N / 6.0
    nx, ny, nz = -gx * s, gy * s, np.ones_like(h)  # image rows go down: +v is -row
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx /= ln; ny /= ln
    thick = blur(dens, max(2, N // 16))
    thick = thick / max(1e-6, thick.max())
    cell = np.stack([0.5 + 0.5 * nx, 0.5 + 0.5 * ny, thick, dens], axis=-1)
    r0, c0 = (k // 2) * N, (k % 2) * N
    atlas[r0:r0 + N, c0:c0 + N] = cell

os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
Image.fromarray(np.round(np.clip(atlas, 0, 1) * 255).astype(np.uint8), 'RGBA').save(args.out, optimize=True)
cov = [float((c > 0.02).mean()) for c in cells]
print(f'wrote {args.out} {2 * N}x{2 * N}; coverage per cell', [round(c, 3) for c in cov])
