#!/usr/bin/env python3
"""npm run compare -- --target target_snowboard_resort --ours shots/H1-resort.png --out dir
                    [--crops full,rail_stream] [--targets-dir /mnt/project-files/aaa-visual/targets]

Cuts each crop (plans/aaa-visual-overhaul/targets/crops.json) from the lossless target and from
our render, writes a side-by-side sheet per crop (target LEFT, ours RIGHT, equal size) and logs
three supporting numbers for the lead's log (never shown to the critic):
  deltaE8   mean CIE76 Lab difference of the 8x8 downsample (colour/value layout)
  histDist  L1 distance of 32-bin luminance histograms, 0..2 (value distribution)
  edgeRatio mean gradient magnitude ours / target (richness proxy; 1.0 = same detail)
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
CROPS = json.load(open(os.path.join(ROOT, 'plans/aaa-visual-overhaul/targets/crops.json')))


def srgb_to_lab(img):
    a = np.asarray(img.convert('RGB'), dtype=np.float64) / 255.0
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = a @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    L = 116 * f[..., 1] - 16
    A = 500 * (f[..., 0] - f[..., 1])
    B = 200 * (f[..., 1] - f[..., 2])
    return np.stack([L, A, B], -1)


def metrics(t, o):
    t8 = srgb_to_lab(t.resize((8, 8), Image.BOX))
    o8 = srgb_to_lab(o.resize((8, 8), Image.BOX))
    de = float(np.sqrt(((t8 - o8) ** 2).sum(-1)).mean())
    tl = np.asarray(t.convert('L'), dtype=np.float64)
    ol = np.asarray(o.convert('L'), dtype=np.float64)
    ht, _ = np.histogram(tl, 32, (0, 255))
    ho, _ = np.histogram(ol, 32, (0, 255))
    hd = float(np.abs(ht / ht.sum() - ho / ho.sum()).sum())

    def edge(x):
        gx = np.abs(np.diff(x, axis=1)).mean()
        gy = np.abs(np.diff(x, axis=0)).mean()
        return gx + gy

    er = float(edge(ol) / max(1e-6, edge(tl)))
    return {'deltaE8': round(de, 2), 'histDist': round(hd, 3), 'edgeRatio': round(er, 3)}


def sheet(t, o, label):
    w, h = t.size
    scale = min(1.0, 1600 / (2 * w + 30))
    tw, th = max(1, int(w * scale)), max(1, int(h * scale))
    t2, o2 = t.resize((tw, th), Image.LANCZOS), o.resize((tw, th), Image.LANCZOS)
    pad = 10
    out = Image.new('RGB', (2 * tw + 3 * pad, th + pad * 2 + 22), (24, 24, 28))
    out.paste(t2, (pad, pad + 22))
    out.paste(o2, (2 * pad + tw, pad + 22))
    d = ImageDraw.Draw(out)
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
    except Exception:
        font = ImageFont.load_default()
    d.text((pad, 6), 'TARGET', fill=(255, 255, 255), font=font)
    d.text((2 * pad + tw, 6), f'OURS  ({label})', fill=(255, 255, 255), font=font)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--target', required=True)
    ap.add_argument('--ours', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--crops', default='')
    ap.add_argument('--targets-dir', default='/mnt/project-files/aaa-visual/targets')
    a = ap.parse_args()
    name = a.target.replace('.png', '').replace('.jpg', '')
    spec = CROPS[name]
    tp = os.path.join(a.targets_dir, name + '.png')
    if not os.path.exists(tp):
        tp = os.path.join(ROOT, 'plans/aaa-visual-overhaul/targets', name + '.jpg')
    T = Image.open(tp).convert('RGB')
    O = Image.open(a.ours).convert('RGB')
    if O.size != T.size:
        O = O.resize(T.size, Image.LANCZOS)
    os.makedirs(a.out, exist_ok=True)
    wanted = [c for c in a.crops.split(',') if c] or [k for k in spec if k not in ('shot',)]
    res = {}
    for c in wanted:
        box = tuple(spec[c])
        t, o = T.crop(box), O.crop(box)
        t.save(os.path.join(a.out, f'{c}_target.png'))
        o.save(os.path.join(a.out, f'{c}_ours.png'))
        sheet(t, o, c).save(os.path.join(a.out, f'{c}_sheet.png'))
        res[c] = metrics(t, o)
        print(f'{c:28s} {res[c]}')
    json.dump(res, open(os.path.join(a.out, 'compare.json'), 'w'), indent=2)


if __name__ == '__main__':
    main()
