#!/usr/bin/env python3
"""PEAK PARK AAA look, WP7 (PLAN_REV2.md R2.5): does a texture tile? numpy + Pillow only.

  python3 tools/peakpark/assets/check-tile.py <file.png ...> [--preview dir] [--limit 1.15]

Per file and per channel group (RGB, A): the mean absolute step across the wrap edges (last column -> first, last row -> first) against the mean step
between neighbouring interior columns / rows. Fails (exit 1) when a wrap step exceeds --limit x the interior step. --preview writes a 3 x 3 tiled copy.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image


def steps(a):
    """(wrap x, interior x, wrap y, interior y) mean |step| of a float H x W [x C] image."""
    ix = np.abs(np.diff(a, axis=1)).mean()
    iy = np.abs(np.diff(a, axis=0)).mean()
    wx = np.abs(a[:, 0] - a[:, -1]).mean()
    wy = np.abs(a[0] - a[-1]).mean()
    return wx, ix, wy, iy


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='+')
    ap.add_argument('--preview', default=None)
    ap.add_argument('--limit', type=float, default=1.15)
    a = ap.parse_args()
    bad = 0
    for f in a.files:
        im = Image.open(f)
        arr = np.asarray(im).astype(np.float64) / 255.0
        groups = {'all': arr}
        if arr.ndim == 3 and arr.shape[2] == 4:
            groups = {'rgb': arr[..., :3], 'a': arr[..., 3]}
        for g, x in groups.items():
            wx, ix, wy, iy = steps(x)
            rx, ry = wx / max(ix, 1e-9), wy / max(iy, 1e-9)
            ok = rx <= a.limit and ry <= a.limit
            bad += not ok
            print(f'{"ok  " if ok else "FAIL"} {os.path.basename(f)} [{g}] {im.size[0]}x{im.size[1]} wrap/interior x {rx:.3f}  y {ry:.3f}')
        if a.preview:
            os.makedirs(a.preview, exist_ok=True)
            t = np.tile(arr, (3, 3, 1) if arr.ndim == 3 else (3, 3))
            if t.ndim == 3 and t.shape[2] == 4:
                t = t[..., :3]
            Image.fromarray(np.clip(t * 255 + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(a.preview, os.path.splitext(os.path.basename(f))[0] + '_tile3.png'))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
