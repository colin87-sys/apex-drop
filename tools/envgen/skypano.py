#!/usr/bin/env python3
"""APEX DROP - far-range sky panorama baker (WS1-sky), toy-world style.

Bakes, per biome, 3 flat layered silhouettes of far ranges (about 7 to 40 km, beyond WS3's
camera-relative vista) into a strip the sky dome samples by (azimuth, elevation):

  public/assets/env/<biome>/skypano.webp   RGBA: flat colour (linear * PANO_SCALE, sRGB encoded),
                                           alpha = coverage (anti-aliased silhouettes)
  public/assets/env/<biome>/skypanod.png   L: log distance, (log(d / 1 km) / log(80)), one constant
                                           per layer, dilated into the sky so bilinear taps never
                                           mix in a 'sky' distance

Style (toy diorama): a few big rounded forms, 2-3 flat colours per object, no rock texture or
noise. Alpine / chasm / sunset: rounded snowy peaks, a cream lit face and a lavender shadow face
split by a soft ridge line, scalloped snow caps over a periwinkle base. Canyon: flat-topped
banded mesas (two orange tones, a pale lit cap, a plum shadow wall on the side away from the sun).
Each layer sits at one distance, so the runtime aerial perspective (sky/pano.js) tints whole
layers toward the haze colour: 3 clear depth layers.

Columns span azimuth AZ0..AZ1 degrees (0 = -Z, + right); rows span elevation EL0..EL1 degrees
(row 0 = top). Lit sides follow each biome's sun azimuth from sky/params.js (keep in sync).
Deterministic, a few seconds per biome.
Usage: python3 tools/envgen/skypano.py [alpine,canyon,chasm,sunset] [--preview dir]
"""

import math
import os
import sys
import time

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
W, H = 2560, 256  # output texels
AZ0, AZ1 = -105.0, 105.0
EL0, EL1 = -10.0, 12.0
SS = 3  # supersampling per axis
R_EARTH = 6371000.0 / (1.0 - 0.13)  # with standard refraction
PANO_SCALE = 0.5  # stored = linear radiance * PANO_SCALE (the shader divides it out)
DIST_LOG = math.log(80.0)

F32 = np.float32


def srgb_to_lin(hexstr):
    h = hexstr.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], F32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F32)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def smax(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return b + (a - b) * h + k * h * (1 - h)


# ------------------------------------------------------------------------------- shapes
# A layer is a list of features along the arc at one distance. x is metres along the arc
# (azimuth in radians * distance), heights are metres relative to the camera.


def peak_height(x, f):
    """Rounded cone: a soft round tip, straight-ish flanks."""
    tip = 0.22 * f['w']
    dx = np.sqrt((x - f['x']) ** 2 + tip * tip) - tip
    return f['h'] * np.clip(1.0 - dx / f['w'], 0, None) ** 1.25


def mesa_height(x, f):
    """Flat top with steep rounded walls, optionally a lower wider tier."""
    dx = np.abs(x - f['x'])
    top = f['h'] * smoothstep(f['w'], f['w'] - f['wall'], dx)
    tier = f['h'] * f['tier'] * smoothstep(f['w'] * 1.45, f['w'] * 1.45 - f['wall'], dx)
    return np.maximum(top, tier)


def make_peaks(rng, x0, x1, count, h_rng, w_rng, base):
    xs = np.sort(rng.uniform(x0, x1, count))
    out = []
    for x in xs:
        h = rng.uniform(*h_rng)
        out.append(dict(x=float(x), h=float(h - base), w=float(rng.uniform(*w_rng)), base=base,
                        tilt=float(rng.uniform(0.15, 0.45)), scal=float(rng.uniform(0, 6.28))))
    return out


# ------------------------------------------------------------------------------- biomes


class Biome:
    sun_az = 0.0
    kind = 'peaks'

    def layers(self):
        raise NotImplementedError


class Alpine(Biome):
    # sky/params.js alpine: sunAzimuth 52
    sun_az = 52.0
    snow_lit, snow_shade = '#f1e9dc', '#c3b1dd'
    base_lit, base_shade = '#8f9ee6', '#6c70c8'

    def layers(self):
        rng = np.random.default_rng(11)
        L = []
        # (distance m, peak count, height range, half-width range, base height, snow depth share)
        for dist, n, hr, wr, base, snow in ((34000, 15, (900, 2300), (2600, 5200), -700, 1.0),
                                            (16000, 13, (300, 1150), (1300, 2600), -500, 0.6),
                                            (7500, 11, (-120, 520), (650, 1300), -400, 0.45)):
            span = math.radians(AZ1 - AZ0) * dist
            pk = make_peaks(rng, -span / 2, span / 2, n, hr, wr, base)
            L.append(dict(dist=dist, base=base, feats=pk, snow=snow, relief=hr[1] - base))
        return L


class Chasm(Alpine):
    # sky/params.js chasm: sunAzimuth 33
    sun_az = 33.0
    snow_lit, snow_shade = '#f6e8e2', '#b9a8e0'
    base_lit, base_shade = '#9a9ce6', '#7466c4'

    def layers(self):
        rng = np.random.default_rng(37)
        L = []
        for dist, n, hr, wr, base, snow in ((32000, 14, (1200, 2800), (2600, 5000), -900, 1.0),
                                            (15000, 12, (500, 1500), (1300, 2500), -800, 0.7),
                                            (7000, 10, (0, 650), (650, 1200), -700, 0.5)):
            span = math.radians(AZ1 - AZ0) * dist
            pk = make_peaks(rng, -span / 2, span / 2, n, hr, wr, base)
            L.append(dict(dist=dist, base=base, feats=pk, snow=snow, relief=hr[1] - base))
        return L


class Sunset(Alpine):
    # sky/params.js sunset: sunAzimuth -47 (the sun sits low, left: keep the ranges low there)
    sun_az = -47.0
    snow_lit, snow_shade = '#f6c6b4', '#a98ad0'
    base_lit, base_shade = '#9a7ad0', '#6e58b0'

    def layers(self):
        rng = np.random.default_rng(53)
        L = []
        for dist, n, hr, wr, base, snow in ((34000, 14, (900, 2300), (2600, 5200), -700, 1.0),
                                            (16000, 12, (300, 1100), (1300, 2500), -500, 0.6),
                                            (7500, 10, (-150, 480), (650, 1300), -400, 0.45)):
            span = math.radians(AZ1 - AZ0) * dist
            pk = make_peaks(rng, -span / 2, span / 2, n, hr, wr, base)
            for p in pk:
                az = math.degrees(p['x'] / dist)
                # lower toward the sun (left of frame): the disc must stay clear in H4
                low = float(smoothstep(-20.0, -55.0, np.float32(az)))
                p['h'] *= 1.0 - 0.75 * low
            L.append(dict(dist=dist, base=base, feats=pk, snow=snow, relief=hr[1] - base))
        return L


class Canyon(Biome):
    # sky/params.js canyon: sunAzimuth -45
    sun_az = -45.0
    kind = 'mesas'
    band_a, band_b, cap = '#d74f19', '#e8814a', '#f4b07a'
    shade, ground = '#7c3c74', '#c06040'

    def layers(self):
        rng = np.random.default_rng(23)
        L = []
        # (distance, count, height range, half-width range, base, bands per mesa: 0 = one flat tone)
        for dist, n, hr, wr, base, nb in ((38000, 14, (900, 2200), (1400, 3400), -600, 0),
                                          (17000, 12, (250, 900), (700, 1800), -500, 2.2),
                                          (8000, 10, (-120, 240), (350, 900), -400, 3.4)):
            span = math.radians(AZ1 - AZ0) * dist
            xs = np.sort(rng.uniform(-span / 2, span / 2, n))
            feats = []
            for x in xs:
                w = float(rng.uniform(*wr))
                hh = float(rng.uniform(*hr) - base)
                feats.append(dict(x=float(x), h=hh, w=w, wall=w * 0.2,
                                  tier=float(rng.uniform(0.35, 0.6)) if rng.random() < 0.6 else 0.0,
                                  band=hh / (nb * float(rng.uniform(0.9, 1.15))) if nb else 1e9, base=base))
            L.append(dict(dist=dist, base=base, feats=feats))
        return L


BIOMES = {'alpine': Alpine, 'canyon': Canyon, 'chasm': Chasm, 'sunset': Sunset}

# ------------------------------------------------------------------------------- baking


def shade_peak(b, lay, f, xm, ym):
    """Colour of one rounded snowy peak: lit / shadow faces split by a slanted ridge line from
    the summit, scalloped snow cap over the periwinkle base."""
    sl, ss = srgb_to_lin(b.snow_lit), srgb_to_lin(b.snow_shade)
    bl, bs = srgb_to_lin(b.base_lit), srgb_to_lin(b.base_shade)
    dist = lay['dist']
    cx, cw = f['x'], f['w']
    ch = f['h'] + f['base']  # summit height
    side = 1.0 if math.sin(math.radians(b.sun_az) - cx / dist) >= 0 else -1.0  # sun on the right?
    dx = xm - cx
    below = np.maximum(ch - ym, 0)
    ridge = -side * below * f['tilt']
    lit = smoothstep(-0.006, 0.006, (dx - ridge) * side / cw)
    # the faces flatten into the rolling base colour toward the foot (no seam with the base fill)
    lit = 0.5 + (lit - 0.5) * smoothstep(f['base'], f['base'] + 0.2 * f['h'], ym)
    depth = f['h'] * lay['snow'] * 0.6 + 80
    scallop = 0.5 + 0.5 * np.cos(dx / cw * 10.0 + f['scal'])
    capline = ch - depth - scallop * depth * 0.18
    snow = smoothstep(-6, 6, ym - capline) if lay['snow'] < 0.99 else np.ones_like(ym)
    snow_col = ss[:, None, None] + (sl - ss)[:, None, None] * lit[None]
    base_col = bs[:, None, None] + (bl - bs)[:, None, None] * lit[None]
    return base_col + (snow_col - base_col) * snow[None]


def shade_mesas(b, lay, xm, ym, own, fx, top):
    ba, bb, cap = srgb_to_lin(b.band_a), srgb_to_lin(b.band_b), srgb_to_lin(b.cap)
    sh, gr = srgb_to_lin(b.shade), srgb_to_lin(b.ground)
    dist = lay['dist']
    cx = np.array([f['x'] for f in fx], F32)[own]
    cw = np.array([f['w'] for f in fx], F32)[own]
    wall = np.array([f['wall'] for f in fx], F32)[own]
    tier = np.array([f['tier'] for f in fx], F32)[own]
    band = np.array([f['band'] for f in fx], F32)[own]
    paz = cx / dist
    side = np.sign(np.sin(math.radians(b.sun_az) - paz))
    side = np.where(side == 0, 1, side)
    dx = (xm - cx) * side  # + toward the sun
    adx = np.abs(xm - cx)
    rel = ym - lay['base']
    # horizontal bands, two oranges
    k = np.floor(rel / np.maximum(band, 1))
    col = np.where((k % 2 == 0)[None], ba[:, None, None], bb[:, None, None])
    # pale cap on the top of each tier (the flat top catches the high sun)
    capw = band * 0.45
    col = np.where((ym > top - capw)[None], cap[:, None, None], col)
    # shadow wall on the side away from the sun (outer wall of the top or of the lower tier)
    w_top = cw - wall * 0.5
    w_tier = cw * 1.45 - wall * 0.5
    in_top = adx < cw
    shadow = np.where(in_top, (dx < -(w_top - wall * 2.2)), (dx < -(w_tier - wall * 2.2)) & (tier > 0))
    col = np.where(shadow[None], sh[:, None, None], col)
    # flat valley floor between mesas, and the ground below the mesa feet
    flat = (top < lay['base'] + 30) | (rel < 0)
    col = np.where(flat[None], gr[:, None, None], col)
    return col


def bake(name, preview=None):
    t0 = time.time()
    b = BIOMES[name]()
    ws, hs = W * SS, H * SS
    az = np.radians(AZ0 + (np.arange(ws, dtype=np.float64) + 0.5) / ws * (AZ1 - AZ0)).astype(F32)
    el = np.radians(EL1 - (np.arange(hs, dtype=np.float64) + 0.5) / hs * (EL1 - EL0)).astype(F32)
    rgb = np.zeros((3, hs, ws), F32)
    cov = np.zeros((hs, ws), F32)
    dmap = np.ones((hs, ws), F32)
    for lay in b.layers():  # far to near
        dist = lay['dist']
        xm = az * dist
        fx = lay['feats']
        drop = dist * dist / (2 * R_EARTH)
        ym = (np.tan(el)[:, None] * dist + drop).astype(F32)  # height of each row at this distance
        Y = np.broadcast_to(ym, (hs, ws))
        X = np.broadcast_to(xm[None, :], (hs, ws))
        dval = np.float32(math.log(dist / 1000.0) / DIST_LOG)

        def put(top, col, floor=-1e9):
            nonlocal rgb, cov, dmap
            inside = (Y <= top[None, :]) & (Y >= floor)
            m = inside.astype(F32)
            rgb = rgb * (1 - m[None]) + col * m[None]
            cov = np.maximum(cov, m)
            dmap = np.where(inside, dval, dmap)

        if b.kind == 'mesas':
            hs_each = np.stack([mesa_height(xm, f) for f in fx])
            own = np.argmax(hs_each, axis=0)
            prof = lay['base'] + hs_each.max(axis=0)
            put(prof, shade_mesas(b, lay, X, Y, np.broadcast_to(own[None, :], (hs, ws)), fx,
                                  np.broadcast_to(prof[None, :], (hs, ws))))
        else:
            # rolling base under the peaks, then the peaks tallest first (lower ones in front)
            roll = lay['base'] + 0.25 * lay['relief'] * (0.5 + 0.5 * np.sin(xm / (lay['dist'] * 0.09) + 1.3))
            bl = srgb_to_lin(b.base_lit) * 0.5 + srgb_to_lin(b.base_shade) * 0.5
            put(roll, np.broadcast_to(bl[:, None, None], (3, hs, ws)))
            for f in sorted(fx, key=lambda f: -(f['h'] + f['base'])):
                ph = peak_height(xm, f)
                top = np.where(ph > 0, f['base'] + ph, -1e9).astype(F32)
                put(top, shade_peak(b, lay, f, X, Y), f['base'])
    print(f'  {name}: layers {time.time() - t0:.1f}s')
    # fade the lowest rows so the strip melts into the dome's below-horizon haze
    fade = smoothstep(0.0, 14.0 * SS, (hs - 1 - np.arange(hs))[:, None].astype(F32))
    covf = cov * fade

    def down(a):
        return a.reshape(a.shape[:-2] + (H, SS, W, SS)).mean(axis=(-1, -3))
    cw = down(covf)
    pre = down(rgb * covf[None])
    dw = down(dmap * covf)
    with np.errstate(invalid='ignore', divide='ignore'):
        col = np.where(cw[None] > 1e-4, pre / np.maximum(cw[None], 1e-4), 0)
        dd = np.where(cw > 1e-4, dw / np.maximum(cw, 1e-4), 0)
    # dilate colour and distance into the empty sky texels (no dark / zero-distance fringes)
    filled = cw > 1e-4
    for _ in range(6):
        if filled.all():
            break
        acc = np.zeros_like(col)
        accd = np.zeros_like(dd)
        n = np.zeros_like(dd)
        for oy, ox in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            m = np.roll(np.roll(filled, oy, 0), ox, 1)
            acc += np.roll(np.roll(col, oy, 1), ox, 2) * m[None]
            accd += np.roll(np.roll(dd, oy, 0), ox, 1) * m
            n += m
        new = (~filled) & (n > 0)
        col[:, new] = acc[:, new] / n[new]
        dd[new] = accd[new] / n[new]
        filled |= new
    dd[~filled] = 1.0
    srgb = np.clip(col * PANO_SCALE, 0, 1)
    srgb = np.where(srgb <= 0.0031308, srgb * 12.92, 1.055 * np.power(srgb, 1 / 2.4) - 0.055)
    rgba = np.concatenate([srgb, cw[None]], axis=0)
    img = (np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8).transpose(1, 2, 0)
    out_dir = os.path.join(ROOT, 'public/assets/env', name)
    os.makedirs(out_dir, exist_ok=True)
    Image.fromarray(img, 'RGBA').save(os.path.join(out_dir, 'skypano.webp'), 'WEBP', quality=92, method=6, exact=True)
    dimg = (np.clip(dd, 0, 1) * 255 + 0.5).astype(np.uint8)
    dimg = dimg.reshape(H // 2, 2, W // 2, 2).mean(axis=(1, 3)).astype(np.uint8)
    Image.fromarray(dimg, 'L').save(os.path.join(out_dir, 'skypanod.png'), optimize=True)
    if preview:
        os.makedirs(preview, exist_ok=True)
        bg = np.array([150, 170, 235], F32)
        a = cw[..., None]
        lin = np.clip(col, 0, 1).transpose(1, 2, 0)
        disp = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055) * 255
        prev = disp * a + bg * (1 - a)
        Image.fromarray(prev.astype(np.uint8)).save(os.path.join(preview, f'{name}.png'))
        Image.fromarray(dimg).save(os.path.join(preview, f'{name}_d.png'))
    print(f'  {name}: done {time.time() - t0:.1f}s')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:]]
    preview = None
    if '--preview' in args:
        i = args.index('--preview')
        preview = args[i + 1]
        del args[i:i + 2]
    names = args[0].split(',') if args else list(BIOMES)
    for nm in names:
        bake(nm, preview)
