#!/usr/bin/env python3
"""PEAK PARK AAA look (the review loop): the rock texture's height (A) rebuilt as a structure height.

  python3 -I tools/peakpark/assets/rock-height.py [--name gen_rock_cliff] [--dir public/assets/peak] [--sigma 5] [--fine 0.22]
  then: node tools/peakpark/encode-ktx2.mjs public/assets/peak/gen_rock_cliff.png public/assets/peak/gen_rock_cliff_md.png --kind data

make-tile.py's A was the luminance high-passed: salt-and-pepper at the texel scale. Every edge the shaders cut through it (snow / rock contours,
snow in the cracks, the props' snow caps, the height bump) came out as speckle. Here A is the luminance low-passed to the blocks' own scale (a periodic
Gaussian, sigma px at 1024) with a little of the finer relief left in, then rank-matched to the old A's distribution, so every threshold in the
shaders keeps its share of the surface. RGB is untouched. numpy + Pillow only.
"""
import argparse
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('--name', default='gen_rock_cliff')
ap.add_argument('--dir', default=os.path.join(HERE, '../../../public/assets/peak'))
ap.add_argument('--sigma', type=float, default=5.0)
ap.add_argument('--fine', type=float, default=0.22)
args = ap.parse_args()


def gblur(a, sigma):
    H, W = a.shape
    fy = np.fft.fftfreq(H)[:, None]
    fx = np.fft.fftfreq(W)[None, :]
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))).real


p = os.path.join(args.dir, args.name + '.png')
im = np.asarray(Image.open(p).convert('RGBA')).copy()
rgb = im[..., :3].astype(np.float64) / 255
lum = rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722
s = im.shape[0] / 1024
coarse, fine = gblur(lum, args.sigma * s), gblur(lum, 1.3 * s)
z = lambda a: (a - a.mean()) / (a.std() + 1e-9)
h = (1 - args.fine) * z(coarse) + args.fine * z(fine)
# rank-match to the old height's distribution
old = np.sort(im[..., 3].ravel())
order = np.argsort(h.ravel(), kind='stable')
out = np.empty(h.size, np.uint8)
out[order] = old
im[..., 3] = out.reshape(h.shape)
Image.fromarray(im, 'RGBA').save(p, optimize=True)
a = im.astype(np.float32)
half = np.round((a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4).astype(np.uint8)
Image.fromarray(half, 'RGBA').save(os.path.join(args.dir, args.name + '_md.png'), optimize=True)
print(args.name, im.shape, 'A mean', im[..., 3].mean().round(1), 'share < 0.36:', float((im[..., 3] < 92).mean()).__round__(3))
