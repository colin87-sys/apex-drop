#!/usr/bin/env python3
"""APEX DROP - far-range sky panorama baker (WS1-sky), street-graffiti cel style.

Bakes, per biome, 3 layered ranges of far peaks / mesas (about 9 to 45 km, behind WS3's
camera-relative vista) into a strip the sky dome samples by (azimuth, elevation):

  public/assets/env/<biome>/skypano.webp   RGBA: cel colour (linear * PANO_SCALE, sRGB encoded),
                                           alpha = coverage (anti-aliased silhouettes)
  public/assets/env/<biome>/skypanod.png   RGB: r = log distance (log(d / 1 km) / log(80)), one
                                           constant per layer (one haze step per range),
                                           dilated into the sky so bilinear taps never mix in a
                                           'sky' distance;
                                           g = shadow mask (the dome lays a halftone dot screen
                                           over it, anchored to the dome);
                                           b = ink (silhouettes heavy, overlaps and aretes thinner)

Method (round 2): each range is a real 2D HEIGHTFIELD slab (faceted n-gon pyramids with sharp
aretes plus ridged detail, or terraced mesas with noisy footprints) rendered from the camera
with a voxel-space column renderer: for every azimuth column, depth samples near -> far, the
first sample whose elevation angle reaches a pixel row owns it. Normals come from the
heightfield, so every face is lit from the biome's sun side with a hard 3-band cel split (hot
gold / white or orange lit, blue-violet or plum shadow, deep indigo core), with ink on the
silhouette, on every ridge that overlaps a farther one, and thin ink on the aretes.
Heights are authored in elevation degrees so the ranges rise above WS3's vista in the hero shots.

Columns span azimuth AZ0..AZ1 degrees (0 = -Z, + right); rows span elevation EL0..EL1 degrees
(row 0 = top). Sun azimuths follow sky/params.js (keep in sync). Deterministic.
Usage: python3 tools/envgen/skypano.py [alpine,canyon,chasm,sunset] [--preview dir]
"""

import math
import os
import sys
import time

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
W, H = 2560, 320  # output texels (keep EL range / H in sync with sky/pano.js)
AZ0, AZ1 = -105.0, 105.0
EL0, EL1 = -8.0, 20.0
SS = 2  # supersampling per axis
NZ = 240  # depth samples per range slab
PANO_SCALE = 0.5  # stored = linear radiance * PANO_SCALE (the shader divides it out)
DIST_LOG = math.log(80.0)
R_EARTH = 6371000.0 / (1.0 - 0.13)

F32 = np.float32


def srgb_to_lin(hexstr):
    h = hexstr.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], F32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F32)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tri(x):
    f = x - np.floor(x)
    return 1.0 - np.abs(f * 2.0 - 1.0)


# ------------------------------------------------------------------------------- noise

def _hash2(ix, iy, seed):
    h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    return h


def gnoise(x, y, seed=0):
    """2D gradient noise, roughly -1..1."""
    x = np.asarray(x, np.float64)
    y = np.asarray(y, np.float64)
    ix = np.floor(x).astype(np.int64)
    iy = np.floor(y).astype(np.int64)
    fx = x - ix
    fy = y - iy

    def grad(cx, cy, dx, dy):
        a = (_hash2(cx, cy, seed) & 1023) / 1023.0 * 6.2831853
        return np.cos(a) * dx + np.sin(a) * dy
    ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
    uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    n00 = grad(ix, iy, fx, fy)
    n10 = grad(ix + 1, iy, fx - 1, fy)
    n01 = grad(ix, iy + 1, fx, fy - 1)
    n11 = grad(ix + 1, iy + 1, fx - 1, fy - 1)
    return ((n00 * (1 - ux) + n10 * ux) * (1 - uy) + (n01 * (1 - ux) + n11 * ux) * uy) * 1.4


def ridged(x, y, seed=0, octaves=4):
    """Ridged fractal 0..1 with sharp crests."""
    s = 0.0
    a = 0.5
    f = 1.0
    norm = 0.0
    for o in range(octaves):
        n = 1.0 - np.abs(gnoise(x * f, y * f, seed + o * 17))
        s = s + n * n * a
        norm += a
        a *= 0.5
        f *= 2.03
    return s / norm


def fbm(x, y, seed=0, octaves=3):
    s = 0.0
    a = 0.5
    f = 1.0
    for o in range(octaves):
        s = s + gnoise(x * f, y * f, seed + o * 31) * a
        a *= 0.5
        f *= 2.1
    return s


# ------------------------------------------------------------------------------- biomes
# Layer spec: dist (m), slab half depth (share of dist), count, peak elevation range (deg),
# flank slope (height / base radius), base elevation (deg, the range floor), ink weight.


class Peaks:
    kind = 'peaks'
    sun_az = 0.0
    seed = 1
    # (dist, slab, count, el range, slope range, base el, ink, forest)
    specs = ()
    # colours: lit hot (sun-facing), lit, shade, deep, rock lit, rock shade, forest, crest gold
    hot, lit, shade, deep = '#ffd88a', '#ffffff', '#7d86ea', '#4a46b8'
    rock_lit, rock_shade = '#a9a6ee', '#3c3aa6'
    forest, forest_lit = '#22267e', '#33409a'
    snow_line = 0.35  # share of the peak height above the range floor where snow starts
    nsides = (3, 5)
    detail = 0.22
    crest = '#ffcf5a'  # hot rim light along the sun-facing crests (just inside the ink)

    def height_scale(self, az_deg):
        return 1.0

    def light(self, az_rad):
        """Painted light direction per column: x right, y up, z away from the camera."""
        d = math.radians(self.sun_az) - az_rad
        lx = np.clip(np.sin(d) * 2.5, -1, 1) * 0.85
        L = np.stack([lx, np.full_like(lx, 0.62), np.full_like(lx, -0.42)])
        return L / np.linalg.norm(L, axis=0, keepdims=True)

    def features(self, rng, dist, slab, n, elr, sr, base_el):
        span = math.radians(AZ1 - AZ0) * dist
        xs = np.sort(rng.uniform(-span / 2, span / 2, n))
        feats = []
        for x in xs:
            el = float(rng.uniform(*elr)) * self.height_scale(math.degrees(x / dist))
            z = dist * (1 + float(rng.uniform(-0.45, 0.45)) * slab)
            h = z * math.tan(math.radians(el)) - z * math.tan(math.radians(base_el))
            slope = float(rng.uniform(*sr))
            feats.append(dict(x=float(x), z=z, h=max(h, 50.0), R=max(h, 50.0) / slope,
                              n=int(rng.integers(self.nsides[0], self.nsides[1] + 1)),
                              rot=float(rng.uniform(0, 6.28)), asym=float(rng.uniform(0.75, 1.3))))
            # a shoulder peak or two riding the flank
            for _ in range(int(rng.integers(1, 3))):
                s = 1 if rng.random() < 0.5 else -1
                off = float(rng.uniform(0.35, 0.7))
                R0 = max(h, 50.0) / slope
                hh = max(h, 50.0) * float(rng.uniform(0.45, 0.72))
                feats.append(dict(x=float(x) + s * off * R0, z=z + float(rng.uniform(-0.3, 0.3)) * R0,
                                  h=hh, R=hh / (slope * float(rng.uniform(0.9, 1.3))),
                                  n=int(rng.integers(3, 6)), rot=float(rng.uniform(0, 6.28)), asym=1.0))
        return feats

    def heightfield(self, lay, X, Z):
        """Heights (m above the range floor) on the sample grid."""
        h = np.zeros_like(X)
        for f in lay['feats']:
            dx = (X - f['x']) / f['asym']
            dz = Z - f['z']
            near = np.abs(dx) < f['R'] * 1.6
            if not near.any():
                continue
            r = np.sqrt(dx * dx + dz * dz)
            th = np.arctan2(dz, dx) + f['rot']
            k = 2 * math.pi / f['n']
            # polygonal cone: flat facets meeting in sharp aretes
            rp = r * np.cos(np.mod(th, k) - k / 2) / math.cos(k / 2)
            c = f['h'] * np.clip(1 - rp / f['R'], 0, None) ** 1.05
            h = np.maximum(h, c)
        s = lay['dist'] / 9000.0
        # domain-warped ridged detail: aretes wander, the crest line turns jagged; strongest
        # toward the summits so the feet stay calm
        wx = X + 900 * s * fbm(X / (3000 * s), Z / (3000 * s), self.seed + 21)
        rd = ridged(wx / (2200 * s), Z / (2200 * s), self.seed + lay['i'] * 7, 4)
        rd2 = ridged(wx / (700 * s), Z / (700 * s), self.seed + lay['i'] * 7 + 3, 2)
        top = np.clip(h / max(lay['relief_hint'], 1.0), 0, 1)
        h = h * (1 - self.detail + self.detail * 2 * rd) + (rd2 - 0.5) * lay['relief_hint'] * 0.05 * top
        # rolling range floor
        h = h + lay['relief'] * 0.05 * (0.5 + 0.5 * fbm(X / (9000 * s), Z / (9000 * s), self.seed + 3))
        return h

    def paint(self, lay, h, nx, ny, nz, L, X, Z):
        """Colour (3, N, C), shadow mask, arete flag on the sample grid."""
        lt = nx * L[0][None] + ny * L[1][None] + nz * L[2][None]
        relief = lay['relief']
        snow_h = relief * (self.snow_line + 0.12 * fbm(X / 3000, Z / 3000, self.seed + 9))
        steep = ny < 0.55
        snow = (h > snow_h) & ~(steep & (fbm(X / 1400, Z / 1400, self.seed + 4) > 0.3))
        lit = lt > 0.18
        hot = lt > 0.72

        def C(hx):
            return srgb_to_lin(hx)[:, None, None]
        col = np.where(snow[None], np.where(hot[None], C(self.hot), np.where(lit[None], C(self.lit), C(self.shade))),
                       np.where(lit[None], C(self.rock_lit), C(self.rock_shade)))
        deep = lt < -0.25
        col = np.where((deep & snow)[None], C(self.deep), col)
        sh = np.where(lit, 0.0, np.where(deep, 1.0, 0.65))
        # forest at the foot of the near ranges: serrated pine line
        if lay['forest'] > 0:
            ft = relief * lay['forest'] * (0.7 + 0.5 * (0.5 + 0.5 * fbm(X / 1500, Z / 1500, self.seed + 5)))
            forest = h < ft
            col = np.where(forest[None], np.where(lit[None], C(self.forest_lit), C(self.forest)), col)
            sh = np.where(forest, 0.85, sh)
        return col, sh.astype(F32), lit

    def layers(self):
        rng = np.random.default_rng(self.seed)
        out = []
        for i, (dist, slab, n, elr, sr, base_el, ink, forest) in enumerate(self.specs):
            lay = dict(i=i, dist=dist, slab=slab, ink=ink, forest=forest, base=dist * math.tan(math.radians(base_el)))
            lay['feats'] = self.features(rng, dist, slab, n, elr, sr, base_el)
            lay['relief'] = max(f['h'] for f in lay['feats'])
            lay['relief_hint'] = float(np.median([f['h'] for f in lay['feats']]))
            if forest > 0:
                lay['tree'] = True
            out.append(lay)
        return out


class Alpine(Peaks):
    # sky/params.js alpine: sunAzimuth 30, elevation 11 (keep the peaks low under the sun)
    sun_az = 30.0
    seed = 11
    specs = ((44000, 0.25, 20, (6.5, 12.5), (0.9, 1.3), -1.5, 0.6, 0.0),
             (21000, 0.3, 16, (3.5, 8.0), (0.8, 1.2), -2.5, 0.8, 0.0),
             (10000, 0.3, 13, (1.5, 4.5), (0.7, 1.0), -4.0, 1.0, 0.25))

    def height_scale(self, az):
        # low under the sun; a broad high snow massif behind the hero view's centre valley
        # (az -20..+5) so it rises above WS3's vista instead of two lone shards
        return (1.0 - 0.45 * float(np.exp(-((az - 30.0) / 12.0) ** 2))) * \
            (1.0 + 0.4 * float(np.exp(-((az + 8.0) / 13.0) ** 2)))


class Chasm(Peaks):
    # sky/params.js chasm: sunAzimuth 33 - crystalline ice spires
    sun_az = 33.0
    seed = 37
    hot, lit, shade, deep = '#ffd6ec', '#effcff', '#6a74ee', '#3c34b8'
    crest = '#ffd2a0'
    rock_lit, rock_shade = '#8fd6ff', '#3646c4'
    forest, forest_lit = '#3a2a9a', '#4a3ab0'
    snow_line = 0.0
    nsides = (3, 4)
    detail = 0.1
    specs = ((42000, 0.25, 16, (7.0, 13.0), (1.4, 2.0), -2.0, 0.6, 0.0),
             (20000, 0.3, 15, (4.0, 8.5), (1.3, 1.9), -3.0, 0.8, 0.0),
             (9500, 0.3, 12, (1.5, 4.5), (1.2, 1.7), -5.0, 1.0, 0.0))

    def height_scale(self, az):
        return 1.0 - 0.4 * float(np.exp(-((az - 33.0) / 12.0) ** 2))


class Sunset(Peaks):
    # sky/params.js sunset: sunAzimuth -24 (the sun sits low, left: keep the ranges low there)
    sun_az = -24.0
    seed = 53
    hot, lit, shade, deep = '#ffd04a', '#ff9a3a', '#8a38c4', '#561c9a'
    crest = '#ffe070'
    rock_lit, rock_shade = '#f07a3a', '#5a2496'
    forest, forest_lit = '#3c1470', '#4c1c88'
    snow_line = 0.0
    specs = ((44000, 0.25, 14, (5.0, 10.5), (0.8, 1.15), -1.5, 0.6, 0.0),
             (21000, 0.3, 13, (3.0, 7.0), (0.75, 1.1), -2.5, 0.8, 0.0),
             (10000, 0.3, 12, (1.2, 3.8), (0.7, 1.0), -4.0, 1.0, 0.3))

    def height_scale(self, az):
        return 1.0 - 0.75 * float(np.exp(-((az + 24.0) / 14.0) ** 2))


class Canyon(Peaks):
    # sky/params.js canyon: sunAzimuth -45 - terraced mesas and buttes
    kind = 'mesas'
    sun_az = -45.0
    seed = 23
    band_a, band_b, line = '#ff8c1c', '#f26a16', '#9a2a5a'
    cap, cap_hot = '#ffc45a', '#ffe08a'
    crest = '#ffe8a0'
    shade, deep, ground, ground_sh = '#7a2a8e', '#52207a', '#c8642e', '#7a3070'
    specs = ((46000, 0.25, 18, (3.0, 7.0), (0.0, 0.0), -1.0, 0.6, 0.0),
             (22000, 0.3, 15, (1.8, 5.0), (0.0, 0.0), -2.0, 0.8, 0.0),
             (11000, 0.3, 12, (0.8, 3.0), (0.0, 0.0), -3.0, 1.0, 0.0))

    def light(self, az_rad):
        d = math.radians(self.sun_az) - az_rad
        lx = np.clip(np.sin(d) * 2.5, -1, 1) * 0.9
        L = np.stack([lx, np.full_like(lx, 0.5), np.full_like(lx, -0.2)])
        return L / np.linalg.norm(L, axis=0, keepdims=True)

    def features(self, rng, dist, slab, n, elr, sr, base_el):
        span = math.radians(AZ1 - AZ0) * dist
        xs = np.sort(rng.uniform(-span / 2, span / 2, n))
        feats = []
        for x in xs:
            el = float(rng.uniform(*elr))
            z = dist * (1 + float(rng.uniform(-0.45, 0.45)) * slab)
            h = z * math.tan(math.radians(el)) - z * math.tan(math.radians(base_el))
            butte = rng.random() < 0.25
            w = h * (float(rng.uniform(0.3, 0.5)) if butte else float(rng.uniform(0.7, 1.7)))
            feats.append(dict(x=float(x), z=z, h=h, wx=w, wz=w * float(rng.uniform(0.4, 0.8)),
                              tier=0.0 if butte else float(rng.uniform(0.4, 0.62)), s=int(rng.integers(0, 999))))
        return feats

    def heightfield(self, lay, X, Z):
        h = np.zeros_like(X)
        for f in lay['feats']:
            dx = (X - f['x']) / f['wx']
            dz = (Z - f['z']) / f['wz']
            near = np.abs(dx) < 2.2
            if not near.any():
                continue
            # superellipse footprint with an eroded, noisy rim
            d = (np.abs(dx) ** 4 + np.abs(dz) ** 4) ** 0.25
            d = d + 0.07 * fbm(X / (f['wx'] * 0.9), Z / (f['wx'] * 0.9), f['s'])
            top = f['h'] * smoothstep(1.0, 0.94, d)
            tier = f['h'] * f['tier'] * smoothstep(1.5, 1.42, d) if f['tier'] > 0 else 0.0
            apron = f['h'] * 0.22 * np.clip(1 - (d - 1.0) / 0.9, 0, 1) ** 1.5
            h = np.maximum(h, np.maximum(np.maximum(top, tier), apron))
        return h

    def paint(self, lay, h, nx, ny, nz, L, X, Z):
        lt = nx * L[0][None] + ny * L[1][None] + nz * L[2][None]
        relief = lay['relief']

        def C(hx):
            return srgb_to_lin(hx)[:, None, None]
        band = max(relief / 6.0, 60.0)
        hb = h + 0.25 * band * fbm(X / 4000, Z / 4000, 5)
        k = np.floor(hb / band)
        st = hb / band - k
        flat = ny > 0.8
        lit = lt > 0.12
        col = np.where((k % 2 == 0)[None], C(self.band_a), C(self.band_b))
        col = np.where((st < 0.1)[None], C(self.line), col)
        col = np.where(~lit[None], np.where((lt < -0.3)[None], C(self.deep), C(self.shade)), col)
        cap = flat & (h > relief * 0.08)
        col = np.where(cap[None], np.where((lt > 0.55)[None], C(self.cap_hot), C(self.cap)), col)
        ground = flat & (h <= relief * 0.08)
        col = np.where(ground[None], np.where(lit[None], C(self.ground), C(self.ground_sh)), col)
        sh = np.where(cap, 0.0, np.where(~lit, np.where(lt < -0.3, 1.0, 0.7), 0.0))
        sh = np.where(ground, 0.35, sh)
        return col, sh.astype(F32), lit | cap


BIOMES = {'alpine': Alpine, 'canyon': Canyon, 'chasm': Chasm, 'sunset': Sunset}

# ------------------------------------------------------------------------------- render


def box(a, axis, n):
    k = np.ones(n) / n
    pad = [(0, 0)] * a.ndim
    pad[axis] = (n // 2, n // 2)
    ap = np.pad(a, pad, mode='edge')
    c = np.cumsum(ap, axis=axis)
    c = np.concatenate([np.zeros_like(np.take(c, [0], axis=axis)), c], axis=axis)
    return (np.take(c, range(n, c.shape[axis]), axis=axis) - np.take(c, range(0, c.shape[axis] - n), axis=axis))


def dilate(mask, rad):
    """Disc dilation by shifting (rad in pixels)."""
    out = mask.copy()
    r = int(math.ceil(rad))
    for oy in range(-r, r + 1):
        for ox in range(-r, r + 1):
            if (oy == 0 and ox == 0) or oy * oy + ox * ox > rad * rad:
                continue
            out |= np.roll(np.roll(mask, oy, 0), ox, 1)
    return out


def render_layer(b, lay, az, el_rows):
    """Voxel-space render of one range. Returns per pixel (rows, cols): coverage, rgb, shadow,
    ink."""
    dist = lay['dist']
    zs = np.linspace(dist * (1 - lay['slab']), dist * (1 + lay['slab']), NZ)
    X = (az[None, :] * zs[:, None])
    Z = np.broadcast_to(zs[:, None], X.shape)
    hgt = b.heightfield(lay, X, Z)
    # trees: serrated spikes on the forest band of the nearest range
    if lay['forest'] > 0:
        tp = dist * 0.008
        ft = lay['relief'] * lay['forest']
        hgt = hgt + np.where(hgt < ft, tri(X / tp) ** 1.4 * tp * 0.9, 0)
    dxs = (az[1] - az[0]) * zs[:, None]
    gx = np.gradient(hgt, axis=1) / dxs
    gz = np.gradient(hgt, axis=0) / (zs[1] - zs[0])
    # shade from a slightly smoothed slope: big clean cel faces, no speckle from the detail
    gx = box(box(gx, 1, 7), 0, 3)
    gz = box(box(gz, 1, 7), 0, 3)
    nrm = np.sqrt(gx * gx + gz * gz + 1)
    nx, ny, nz = -gx / nrm, 1 / nrm, -gz / nrm
    L = b.light(az)
    col, sh, lit = b.paint(lay, hgt, nx, ny, nz, L, X, Z)
    drop = zs * zs / (2 * R_EARTH)
    elev = np.arctan2(lay['base'] + hgt - drop[:, None], zs[:, None])
    cm = np.maximum.accumulate(elev, axis=0)
    idx = np.zeros((len(el_rows), len(az)), np.int32)
    er = el_rows[:, None]
    for i in range(NZ):
        idx += (cm[i][None, :] < er)
    cov = idx < NZ
    ii = np.minimum(idx, NZ - 1)
    take = lambda a: np.take_along_axis(a, ii, axis=0)
    rgb = np.stack([take(col[c]) for c in range(3)])
    shp = take(sh)
    zp = np.take(zs, ii)
    litp = take(lit)
    # ink: silhouette (against the sky), overlaps (a near ridge over a farther one), aretes
    # (lit / shadow edges on the upper half of the peaks), in supersampled pixels
    up = np.roll(cov, 1, 0)
    up[0] = False
    side = np.roll(cov, 1, 1) & np.roll(cov, -1, 1)
    sil_edge = cov & (~up | ~side)
    zup = np.roll(zp, 1, 0)
    over = cov & up & (zup - zp > dist * 0.06)
    hrel = take(hgt)
    lup = np.roll(litp, 1, 0)
    lle = np.roll(litp, 1, 1)
    arete = cov & ((litp != lup) | (litp != lle)) & (hrel > lay['relief'] * 0.3)
    w = SS * lay['ink']
    # warm rim light: a hard band just under the silhouette top on the sun-facing (lit) faces
    k_in = max(1, int(round(2.0 * w)))
    k_out = int(round(4.6 * w))
    sky_above = np.zeros(cov.shape, bool)
    for k in range(k_in, k_out + 1):
        sh_k = np.roll(cov, k, 0)
        sh_k[:k] = False
        sky_above |= ~sh_k
    crest = cov & sky_above & litp
    rgb = np.where(crest[None], srgb_to_lin(b.crest)[:, None, None], rgb)
    shp = np.where(crest, 0.0, shp)
    ink = np.zeros(cov.shape, F32)
    ink = np.maximum(ink, dilate(sil_edge, 2.2 * w).astype(F32))
    ink = np.maximum(ink, dilate(over, 1.4 * w).astype(F32) * 0.95)
    ink = np.maximum(ink, dilate(arete, 0.7 * w).astype(F32) * 0.6)
    ink *= cov
    return cov, rgb, shp, ink


def bake(name, preview=None):
    t0 = time.time()
    b = BIOMES[name]()
    ws, hs = W * SS, H * SS
    az = np.radians(AZ0 + (np.arange(ws, dtype=np.float64) + 0.5) / ws * (AZ1 - AZ0))
    el = np.radians(EL1 - (np.arange(hs, dtype=np.float64) + 0.5) / hs * (EL1 - EL0))
    rgb = np.zeros((3, hs, ws), F32)
    cov = np.zeros((hs, ws), F32)
    dmap = np.ones((hs, ws), F32)
    shm = np.zeros((hs, ws), F32)
    inkm = np.zeros((hs, ws), F32)
    for lay in b.layers():  # far to near
        c, col, sh, ink = render_layer(b, lay, az, el)
        dval = np.float32(math.log(lay['dist'] / 1000.0) / DIST_LOG)
        m = c.astype(F32)
        rgb = rgb * (1 - m[None]) + col * m[None]
        cov = np.maximum(cov, m)
        dmap = np.where(c, dval, dmap)
        shm = np.where(c, sh, shm)
        inkm = np.where(c, ink, inkm)
        print(f'  {name}: range {lay["dist"] / 1000:.0f} km {time.time() - t0:.1f}s')
    fade = smoothstep(0.0, 10.0 * SS, (hs - 1 - np.arange(hs))[:, None].astype(F32))
    covf = cov * fade

    def down(a):
        return a.reshape(a.shape[:-2] + (H, SS, W, SS)).mean(axis=(-1, -3))
    cw = down(covf)
    pre = down(rgb * covf[None])
    dw = down(dmap * covf)
    sw = down(shm * covf)
    iw = down(inkm * cov)
    icov = down(cov)
    with np.errstate(invalid='ignore', divide='ignore'):
        col = np.where(cw[None] > 1e-4, pre / np.maximum(cw[None], 1e-4), 0)
        dd = np.where(cw > 1e-4, dw / np.maximum(cw, 1e-4), 0)
        ss = np.where(cw > 1e-4, sw / np.maximum(cw, 1e-4), 0)
        ik = np.where(icov > 1e-4, iw / np.maximum(icov, 1e-4), 0)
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
        bg = np.array([40, 80, 220], F32)
        a = cw[..., None]
        lin = np.clip(col, 0, 1).transpose(1, 2, 0)
        disp = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055) * 255
        disp = disp * (1 - 0.35 * (ss[..., None] > 0.5))
        ikk = smoothstep(0.3, 0.6, ik)[..., None]
        disp = disp * (1 - ikk) + np.array([22, 18, 58], F32) * ikk
        prev = disp * a + bg * (1 - a)
        Image.fromarray(prev.astype(np.uint8)).save(os.path.join(preview, f'{name}.png'))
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
