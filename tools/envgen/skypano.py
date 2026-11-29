#!/usr/bin/env python3
"""APEX DROP - far-range sky panorama baker (WS1-sky), street-graffiti cel style.

Bakes, per biome, 3 layered ranges of far peaks / mesas (about 7 to 40 km, beyond WS3's
camera-relative vista) into a strip the sky dome samples by (azimuth, elevation):

  public/assets/env/<biome>/skypano.webp   RGBA: cel colour (linear * PANO_SCALE, sRGB encoded),
                                           alpha = coverage (anti-aliased silhouettes)
  public/assets/env/<biome>/skypanod.png   RGB: r = log distance (log(d / 1 km) / log(80)), one
                                           constant per layer, dilated into the sky so bilinear
                                           taps never mix in a 'sky' distance;
                                           g = shadow-face mask (the dome lays a halftone dot
                                           screen over it, anchored to the dome);
                                           b = ink (silhouettes heavier, ridge lines thinner)

Style: jagged peaks with sub-peaks along the flanks, hard 2-tone faces (a white / gold-lit sun
face, a blue-violet shadow face) split by a zig-zag ridge line from each summit, shadow gullies
cutting across the lit faces, a gold crest on the sun-side silhouette, serrated dark forest at
the foot of the near layers, ink on every silhouette (also where a front peak overlaps the one
behind) and on the ridge lines. Canyon: stepped mesas (orange lit walls with darker strata, gold
caps, plum shadow walls), inked. Each layer sits at one distance, so the runtime aerial
perspective (sky/pano.js) tints whole layers toward the haze colour: 3 clear depth layers.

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
TEXEL = math.radians((AZ1 - AZ0) / W)  # one output texel, radians

F32 = np.float32


def srgb_to_lin(hexstr):
    h = hexstr.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], F32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F32)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tri(x):
    """Triangle wave 0..1..0 with period 1."""
    f = x - np.floor(x)
    return 1.0 - np.abs(f * 2.0 - 1.0)


# ------------------------------------------------------------------------------- shapes
# A layer is a list of features along the arc at one distance. x is metres along the arc
# (azimuth in radians * distance), heights are metres relative to the camera.


def make_group(rng, x, h, w, base):
    """A jagged peak: a main sharp cone plus sub-peaks riding its flanks."""
    asym = float(rng.uniform(0.65, 1.35))
    cones = [dict(x=x, h=h, wl=w * asym, wr=w / asym, w=w)]
    for _ in range(int(rng.integers(3, 7))):
        s = 1 if rng.random() < 0.5 else -1
        off = float(rng.uniform(0.15, 0.8)) * w * s
        hm = h * (1 - abs(off) / (w * (asym if s < 0 else 1 / asym)))  # main profile there
        cw = w * float(rng.uniform(0.22, 0.42))
        a2 = float(rng.uniform(0.5, 1.5))
        cones.append(dict(x=x + off, h=max(hm, 0) + h * float(rng.uniform(0.04, 0.14)), wl=cw * a2, wr=cw / a2, w=cw))
    return dict(x=x, h=h, w=w, base=base, cones=cones, tilt=float(rng.uniform(0.25, 0.55)),
                zig=float(rng.uniform(0, 6.28)), gully=float(rng.uniform(0, 1)))


def cone_height(x, c):
    dx = x - c['x']
    w = np.where(dx < 0, c['wl'], c['wr'])
    return c['h'] * np.clip(1.0 - np.abs(dx) / w, 0, None) ** 1.08


def mesa_height(x, f):
    """Flat top with steep walls, optionally a lower wider tier."""
    dx = np.abs(x - f['x'])
    top = f['h'] * smoothstep(f['w'], f['w'] - f['wall'], dx)
    tier = f['h'] * f['tier'] * smoothstep(f['w'] * 1.45, f['w'] * 1.45 - f['wall'] * 1.4, dx)
    return np.maximum(top, tier)


# ------------------------------------------------------------------------------- biomes


class Biome:
    sun_az = 0.0
    kind = 'peaks'
    # layer specs: (distance m, count, height range, half-width range, base, snow share, ink)
    specs = ()
    seed = 1
    snow_lit, snow_gold, snow_shade = '#ffffff', '#ffd77a', '#6f7fe2'
    rock_lit, rock_shade = '#8f9cf0', '#3e44b4'
    forest = '#26298a'

    def height_scale(self, az_deg):
        return 1.0

    def layers(self):
        rng = np.random.default_rng(self.seed)
        L = []
        for dist, n, hr, wr, base, snow, ink in self.specs:
            span = math.radians(AZ1 - AZ0) * dist
            xs = np.sort(rng.uniform(-span / 2, span / 2, n))
            groups = []
            for x in xs:
                h = float(rng.uniform(*hr) - base) * self.height_scale(math.degrees(x / dist))
                groups.append(make_group(rng, float(x), h, float(rng.uniform(*wr)), base))
            L.append(dict(dist=dist, base=base, groups=groups, snow=snow, ink=ink, relief=hr[1] - base))
        return L


class Alpine(Biome):
    # sky/params.js alpine: sunAzimuth 30
    sun_az = 30.0
    seed = 11
    specs = ((34000, 15, (900, 2300), (2600, 5200), -700, 1.0, 0.55),
             (16000, 13, (300, 1150), (1300, 2600), -500, 0.62, 0.8),
             (7500, 11, (-120, 520), (650, 1300), -400, 0.45, 1.0))


class Chasm(Biome):
    # sky/params.js chasm: sunAzimuth 33
    sun_az = 33.0
    seed = 37
    snow_lit, snow_gold, snow_shade = '#f4fbff', '#ffc4d8', '#6a6ae6'
    rock_lit, rock_shade = '#7fc8ff', '#3a3ab8'
    forest = '#3a2a9a'
    specs = ((32000, 14, (1200, 2800), (2600, 5000), -900, 1.0, 0.55),
             (15000, 12, (500, 1500), (1300, 2500), -800, 0.7, 0.8),
             (7000, 10, (0, 650), (650, 1200), -700, 0.55, 1.0))


class Sunset(Biome):
    # sky/params.js sunset: sunAzimuth -42 (the sun sits low, left: keep the ranges low there)
    sun_az = -42.0
    seed = 53
    snow_lit, snow_gold, snow_shade = '#ffb35a', '#ffd25a', '#7a3ab8'
    rock_lit, rock_shade = '#e2702e', '#5a2a9a'
    forest = '#3c1c78'
    specs = ((34000, 14, (900, 2300), (2600, 5200), -700, 1.0, 0.55),
             (16000, 12, (300, 1100), (1300, 2500), -500, 0.65, 0.8),
             (7500, 10, (-150, 480), (650, 1300), -400, 0.5, 1.0))

    def height_scale(self, az):
        # lower toward the sun (left of frame): the disc must stay clear in H4
        return 1.0 - 0.75 * float(smoothstep(-15.0, -35.0, np.float32(az)))


class Canyon(Biome):
    # sky/params.js canyon: sunAzimuth -45
    sun_az = -45.0
    kind = 'mesas'
    band_a, band_b, cap, gold = '#e2642a', '#c44a22', '#f6a85a', '#ffd07a'
    shade, ground = '#6e2a86', '#b8562e'

    def layers(self):
        rng = np.random.default_rng(23)
        L = []
        # (distance, count, height range, half-width range, base, bands per mesa, ink)
        for dist, n, hr, wr, base, nb, ink in ((38000, 14, (900, 2200), (1400, 3400), -600, 2.0, 0.55),
                                               (17000, 12, (250, 900), (700, 1800), -500, 3.0, 0.8),
                                               (8000, 10, (-120, 240), (350, 900), -400, 4.0, 1.0)):
            span = math.radians(AZ1 - AZ0) * dist
            xs = np.sort(rng.uniform(-span / 2, span / 2, n))
            feats = []
            for x in xs:
                w = float(rng.uniform(*wr))
                hh = float(rng.uniform(*hr) - base)
                feats.append(dict(x=float(x), h=hh, w=w, wall=w * 0.12,
                                  tier=float(rng.uniform(0.35, 0.6)) if rng.random() < 0.7 else 0.0,
                                  band=hh / (nb * float(rng.uniform(0.9, 1.15))), base=base))
            L.append(dict(dist=dist, base=base, feats=feats, ink=ink))
        return L


BIOMES = {'alpine': Alpine, 'canyon': Canyon, 'chasm': Chasm, 'sunset': Sunset}

# ------------------------------------------------------------------------------- painting


def paint_group(b, lay, g, X, Y, xm):
    """Paint one jagged peak group. Returns (top profile per column, rgb, shadow mask, ink)."""
    dist = lay['dist']
    cones = g['cones']
    hs = np.stack([cone_height(xm, c) for c in cones])  # (n, ws)
    own = np.argmax(hs, axis=0)
    prof = hs.max(axis=0)
    top = np.where(prof > 0, g['base'] + prof, -1e9).astype(F32)
    cx = np.array([c['x'] for c in cones], F32)[own][None, :]
    ch = (np.array([c['h'] for c in cones], F32)[own] + g['base'])[None, :]
    cw = np.array([c['w'] for c in cones], F32)[own][None, :]
    side = 1.0 if math.sin(math.radians(b.sun_az) - g['x'] / dist) >= 0 else -1.0  # sun on the right?
    below = np.maximum(ch - Y, 0)
    # zig-zag ridge from each summit down the face
    zig = (tri(below / (g['w'] * 0.22) + g['zig']) - 0.5) * g['w'] * 0.06
    ridge = cx - side * below * g['tilt'] + zig
    sdist = (X - ridge) * side  # + on the sun face
    lit = sdist > 0
    # shadow gullies slanting down across the lit face
    u = (X - cx) * side / (g['w'] * 0.21) + below / (g['w'] * 0.34) + g['gully']
    gu = tri(u) * (0.55 + 0.45 * tri(u * 0.37 + 0.2))
    gully = lit & (gu > 0.62) & (below > g['h'] * 0.14) & (sdist > g['w'] * 0.06)
    # lit nicks on the shadow face (a few bright facets)
    nick = (~lit) & (tri((X - cx) * side / (g['w'] * 0.2) - below / (g['w'] * 0.26) + g['gully'] * 1.7) > 0.86) \
        & (below > g['h'] * 0.08) & (below < g['h'] * 0.6)
    face_lit = (lit & ~gully) | nick
    # snow / rock / forest by height
    depth = g['h'] * lay['snow'] * 0.7 + 60
    capline = ch - depth - (0.5 + 0.5 * np.cos((X - cx) / cw * 9.0 + g['zig'])) * depth * 0.2
    snow = Y > capline if lay['snow'] < 0.99 else np.ones_like(Y, bool)
    ftop = g['base'] + (lay['relief'] * 0.18) * (1 - lay['snow']) + tri(X / (dist * 0.0016)) * dist * 0.0012
    forest = (Y < ftop) & (lay['snow'] < 0.99)
    # gold crest: the sun-side silhouette band
    tex_m = TEXEL * dist  # one output texel in metres at this distance
    slope = np.gradient(top, xm)
    slope = np.where(np.abs(slope) > 50, 0, slope)
    perp = (top[None, :] - Y) / np.sqrt(1 + slope[None, :] ** 2)
    crest = lit & (perp < tex_m * 3.2) & (perp > 0) & (below < g['h'] * 0.55)

    def C(h):
        return srgb_to_lin(h)[:, None, None]
    col = np.where(face_lit[None], np.where(snow[None], C(b.snow_lit), C(b.rock_lit)),
                   np.where(snow[None], C(b.snow_shade), C(b.rock_shade)))
    col = np.where(crest[None] & snow[None], C(b.snow_gold), col)
    col = np.where(forest[None], C(b.forest), col)
    shadow = ((~face_lit) | forest).astype(F32) * np.where(forest, 1.0, 0.8)
    # ink: heavy silhouette, thinner ridge line
    ink_sil = smoothstep(tex_m * 2.6, tex_m * 1.9, perp)
    rd = np.abs(sdist) / np.sqrt(1 + g['tilt'] ** 2)
    ink_ridge = smoothstep(tex_m * 1.3, tex_m * 0.7, rd) * (below > g['h'] * 0.03) * (below < g['h'] * 0.75)
    ink = np.maximum(ink_sil * np.where(forest, 0.35, 1.0), ink_ridge * 0.85) * lay['ink']
    return top, col, shadow, ink


def paint_mesas(b, lay, X, Y, xm):
    fx = lay['feats']
    dist = lay['dist']
    hs_each = np.stack([mesa_height(xm, f) for f in fx])
    own = np.argmax(hs_each, axis=0)
    prof = lay['base'] + hs_each.max(axis=0)
    top = prof.astype(F32)
    cx = np.array([f['x'] for f in fx], F32)[own][None, :]
    cw = np.array([f['w'] for f in fx], F32)[own][None, :]
    wall = np.array([f['wall'] for f in fx], F32)[own][None, :]
    tier = np.array([f['tier'] for f in fx], F32)[own][None, :]
    band = np.array([f['band'] for f in fx], F32)[own][None, :]
    paz = cx / dist
    side = np.sign(np.sin(math.radians(b.sun_az) - paz))
    side = np.where(side == 0, 1, side)
    dx = (X - cx) * side  # + toward the sun
    adx = np.abs(X - cx)
    rel = Y - lay['base']

    def C(h):
        return srgb_to_lin(h)[:, None, None]
    k = np.floor(rel / np.maximum(band, 1))
    stripe = (rel / np.maximum(band, 1)) - k
    col = np.where((k % 2 == 0)[None], C(b.band_a), C(b.band_b))
    # thin dark strata line at the bottom of each band
    col = np.where((stripe < 0.08)[None], C(b.shade) * 0.6 + C(b.band_b) * 0.4, col)
    # gold cap along the top of each tier
    tex_m = TEXEL * dist
    capw = np.maximum(band * 0.22, tex_m * 3)
    on_top = Y > top[None, :] - capw
    col = np.where(on_top[None], C(b.gold), col)
    # shadow walls on the side away from the sun (outer wall of the top or of the lower tier)
    w_top = cw - wall * 0.5
    w_tier = cw * 1.45 - wall * 0.7
    in_top = adx < cw
    shadow = np.where(in_top, dx < -(w_top - wall * 2.6), (dx < -(w_tier - wall * 2.6)) & (tier > 0))
    # vertical crevices: a few plum cracks down the lit walls
    col = np.where(shadow[None], C(b.shade), col)
    flat = (top[None, :] < lay['base'] + 30) | (rel < 0)
    col = np.where(flat[None], C(b.ground), col)
    sh = shadow.astype(F32) * 0.85 + flat.astype(F32) * 0.3
    slope = np.gradient(top, xm)
    slope = np.where(np.abs(slope) > 50, 0, slope)
    perp = (top[None, :] - Y) / np.sqrt(1 + np.minimum(slope[None, :] ** 2, 400))
    # walls: steep columns -> use horizontal distance to the wall edge
    ink_sil = smoothstep(tex_m * 2.6, tex_m * 1.9, perp)
    # shadow-wall edges and tier lips get thinner lines
    edge = np.abs(dx + (w_top - wall * 2.6)) < tex_m * 0.9
    edge = edge & in_top & (Y < top[None, :] - tex_m)
    lip = np.abs(Y - (lay['base'] + tier * np.array([f['h'] for f in fx], F32)[own][None, :])) < tex_m * 0.8
    lip = lip & ~in_top & (tier > 0)
    ink = np.maximum(ink_sil, (edge | lip).astype(F32) * 0.8) * lay['ink']
    return top, col, sh, ink


def bake(name, preview=None):
    t0 = time.time()
    b = BIOMES[name]()
    ws, hs = W * SS, H * SS
    az = np.radians(AZ0 + (np.arange(ws, dtype=np.float64) + 0.5) / ws * (AZ1 - AZ0)).astype(F32)
    el = np.radians(EL1 - (np.arange(hs, dtype=np.float64) + 0.5) / hs * (EL1 - EL0)).astype(F32)
    rgb = np.zeros((3, hs, ws), F32)
    cov = np.zeros((hs, ws), F32)
    dmap = np.ones((hs, ws), F32)
    shm = np.zeros((hs, ws), F32)
    inkm = np.zeros((hs, ws), F32)
    for lay in b.layers():  # far to near
        dist = lay['dist']
        xm = (az * dist).astype(np.float64)
        drop = dist * dist / (2 * R_EARTH)
        ym = (np.tan(el)[:, None] * dist + drop).astype(F32)  # height of each row at this distance
        Y = np.broadcast_to(ym, (hs, ws))
        X = np.broadcast_to(xm[None, :].astype(F32), (hs, ws))
        dval = np.float32(math.log(dist / 1000.0) / DIST_LOG)

        def put(top, col, sh, ink, floor=-1e9):
            nonlocal rgb, cov, dmap, shm, inkm
            inside = (Y <= top[None, :]) & (Y >= floor)
            m = inside.astype(F32)
            rgb = rgb * (1 - m[None]) + col * m[None]
            cov = np.maximum(cov, m)
            dmap = np.where(inside, dval, dmap)
            shm = np.where(inside, sh, shm)
            inkm = np.where(inside, ink, inkm)

        if b.kind == 'mesas':
            top, col, sh, ink = paint_mesas(b, lay, X, Y, xm)
            put(top, col, sh, ink)
        else:
            # rolling forested base under the peaks, then the peaks tallest first (lower in front)
            roll = (lay['base'] + 0.16 * lay['relief'] * (0.5 + 0.5 * np.sin(xm / (dist * 0.09) + 1.3))).astype(F32)
            fc = srgb_to_lin(b.forest if lay['snow'] < 0.99 else b.rock_shade)
            put(roll, np.broadcast_to(fc[:, None, None], (3, hs, ws)), np.ones((hs, ws), F32),
                np.zeros((hs, ws), F32))
            for g in sorted(lay['groups'], key=lambda g: -(g['h'] + g['base'])):
                top, col, sh, ink = paint_group(b, lay, g, X, Y, xm)
                put(top, col, sh, ink, g['base'] - 200)
    print(f'  {name}: layers {time.time() - t0:.1f}s')
    # fade the lowest rows so the strip melts into the dome's below-horizon haze
    fade = smoothstep(0.0, 14.0 * SS, (hs - 1 - np.arange(hs))[:, None].astype(F32))
    covf = cov * fade

    def down(a):
        return a.reshape(a.shape[:-2] + (H, SS, W, SS)).mean(axis=(-1, -3))
    cw = down(covf)
    pre = down(rgb * covf[None])
    dw = down(dmap * covf)
    sw = down(shm * covf)
    iw = down(inkm * cov)  # ink keeps full strength over the silhouette AA
    icov = down(cov)
    with np.errstate(invalid='ignore', divide='ignore'):
        col = np.where(cw[None] > 1e-4, pre / np.maximum(cw[None], 1e-4), 0)
        dd = np.where(cw > 1e-4, dw / np.maximum(cw, 1e-4), 0)
        ss = np.where(cw > 1e-4, sw / np.maximum(cw, 1e-4), 0)
        ik = np.where(icov > 1e-4, iw / np.maximum(icov, 1e-4), 0)
    # dilate colour, distance, masks into the empty sky texels (no dark / zero-distance fringes)
    filled = cw > 1e-4
    for _ in range(6):
        if filled.all():
            break
        acc = np.zeros_like(col)
        accd = np.zeros_like(dd)
        accs = np.zeros_like(dd)
        acci = np.zeros_like(dd)
        n = np.zeros_like(dd)
        for oy, ox in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            m = np.roll(np.roll(filled, oy, 0), ox, 1)
            acc += np.roll(np.roll(col, oy, 1), ox, 2) * m[None]
            accd += np.roll(np.roll(dd, oy, 0), ox, 1) * m
            accs += np.roll(np.roll(ss, oy, 0), ox, 1) * m
            acci += np.roll(np.roll(ik, oy, 0), ox, 1) * m
            n += m
        new = (~filled) & (n > 0)
        col[:, new] = acc[:, new] / n[new]
        dd[new] = accd[new] / n[new]
        ss[new] = accs[new] / n[new]
        ik[new] = acci[new] / n[new]
        filled |= new
    dd[~filled] = 1.0
    srgb = np.clip(col * PANO_SCALE, 0, 1)
    srgb = np.where(srgb <= 0.0031308, srgb * 12.92, 1.055 * np.power(srgb, 1 / 2.4) - 0.055)
    rgba = np.concatenate([srgb, cw[None]], axis=0)
    img = (np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8).transpose(1, 2, 0)
    out_dir = os.path.join(ROOT, 'public/assets/env', name)
    os.makedirs(out_dir, exist_ok=True)
    Image.fromarray(img, 'RGBA').save(os.path.join(out_dir, 'skypano.webp'), 'WEBP', quality=92, method=6, exact=True)
    dimg = (np.clip(np.stack([dd, ss, ik], -1), 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(dimg, 'RGB').save(os.path.join(out_dir, 'skypanod.png'), optimize=True)
    if preview:
        os.makedirs(preview, exist_ok=True)
        bg = np.array([60, 110, 235], F32)
        a = cw[..., None]
        lin = np.clip(col, 0, 1).transpose(1, 2, 0)
        disp = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055) * 255
        disp = disp * (1 - ik[..., None]) + np.array([16, 14, 40], F32) * ik[..., None]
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
