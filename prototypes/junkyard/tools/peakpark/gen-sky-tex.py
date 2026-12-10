#!/usr/bin/env python3
"""PEAK PARK AAA look (WP1, PLAN_REV2 R2.2.7): the cloud sea's texture, procedural and seamlessly tiling.

  python3 tools/peakpark/gen-sky-tex.py [--out public/assets/peak] [--size 512] [--seed 20261209]

Writes cloud_sea.png: RGB, R = cloud-top height (0..1), G/B = the tangent-space normal's x/z (0.5 + 0.5 * n), from the height by central differences
(wrapping). The height is billowed cells: several octaves of tileable Worley noise inverted into domes ("cauliflower" tops), with a value-noise
fbm warp so no cell row lines up. Deterministic for a seed. numpy + Pillow only.
"""
import argparse
import os

import numpy as np
from PIL import Image


def worley(n, cells, rng):
    """Tileable F1 Worley distance on an n x n grid with `cells` x `cells` feature points (one per cell), normalised to ~0..1."""
    pts = rng.random((cells, cells, 2))
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n * cells
    cx, cy = np.floor(x).astype(int), np.floor(y).astype(int)
    best = np.full((n, n), 9.0, np.float32)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            gx, gy = cx + dx, cy + dy
            p = pts[gy % cells, gx % cells]
            d = np.hypot(gx + p[..., 0] - x, gy + p[..., 1] - y)
            best = np.minimum(best, d)
    return np.clip(best / 0.9, 0.0, 1.0)


def value_noise(n, cells, rng):
    """Tileable smooth value noise, 0..1."""
    v = rng.random((cells, cells)).astype(np.float32)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n * cells
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    sx, sy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b = v[yi % cells, xi % cells], v[yi % cells, (xi + 1) % cells]
    c, d = v[(yi + 1) % cells, xi % cells], v[(yi + 1) % cells, (xi + 1) % cells]
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy


def warp(img, ux, uy):
    """Sample a tileable image at (x + ux, y + uy) pixels, bilinear, wrapping."""
    n = img.shape[0]
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    X, Y = (x + ux) % n, (y + uy) % n
    x0, y0 = np.floor(X).astype(int), np.floor(Y).astype(int)
    fx, fy = X - x0, Y - y0
    x1, y1 = (x0 + 1) % n, (y0 + 1) % n
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '../../public/assets/peak'))
    ap.add_argument('--size', type=int, default=512)
    ap.add_argument('--seed', type=int, default=20261209)
    a = ap.parse_args()
    n, rng = a.size, np.random.default_rng(a.seed)
    # billows: inverted Worley domes, big to small; each octave rounded (sqrt) so the tops are soft domes with creases between them
    h = np.zeros((n, n), np.float32)
    for cells, w in ((3, 0.50), (7, 0.30), (15, 0.14), (31, 0.06)):
        h += w * np.sqrt(np.clip(1.0 - worley(n, cells, rng), 0.0, 1.0))
    # a soft warp so the cell grid never reads, and a broad swell so whole fields rise and sink
    wx = (value_noise(n, 6, rng) - 0.5) * n * 0.05
    wy = (value_noise(n, 6, rng) - 0.5) * n * 0.05
    h = warp(h, wx, wy)
    h = 0.75 * h + 0.25 * value_noise(n, 4, rng)
    h = (h - h.min()) / (h.max() - h.min())
    # normal from the height, lightly blurred, by wrapping central differences two texels apart; k: relief per tile (strong, so the big domes still
    # tilt the light once the texture is minified to a few texels per dome)
    hb = h
    for _ in range(2):
        hb = sum(np.roll(np.roll(hb, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9.0
    k = 40.0
    gx = (np.roll(hb, -2, 1) - np.roll(hb, 2, 1)) * 0.25 * k
    gz = (np.roll(hb, -2, 0) - np.roll(hb, 2, 0)) * 0.25 * k
    l = np.sqrt(gx * gx + gz * gz + 1.0)
    nx, nz = -gx / l, -gz / l
    print(f'normal tilt: mean {np.degrees(np.arccos(1 / l)).mean():.1f} deg, p90 {np.percentile(np.degrees(np.arccos(1 / l)), 90):.1f}')
    rgb = np.stack([h, 0.5 + 0.5 * nx, 0.5 + 0.5 * nz], -1)
    os.makedirs(a.out, exist_ok=True)
    p = os.path.join(a.out, 'cloud_sea.png')
    Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8), 'RGB').save(p, optimize=True)
    # wrap check: the mean step across the tile's edge against the interior's
    e = np.abs(h[:, 0] - h[:, -1]).mean() + np.abs(h[0, :] - h[-1, :]).mean()
    i = np.abs(np.diff(h, axis=1)).mean() + np.abs(np.diff(h, axis=0)).mean()
    print(f'{p}: {n}x{n}, edge step {e / 2:.4f} vs interior {i / 2:.4f}, {os.path.getsize(p)} bytes')


if __name__ == '__main__':
    main()
