#!/usr/bin/env python3
"""APEX DROP - far-range sky panorama baker (WS1-sky).

Bakes, per biome, the farthest receding mountain / mesa layers (6 to 70 km) into a strip the sky
dome samples by (azimuth, elevation):

  public/assets/env/<biome>/skypano.webp   RGBA: lit colour (linear * PANO_SCALE, sRGB encoded),
                                           alpha = coverage (anti-aliased silhouettes)
  public/assets/env/<biome>/skypanod.png   L: log distance, (log(d / 1 km) / log(80)), dilated into
                                           the sky so bilinear taps never mix in a 'sky' distance

Columns span azimuth AZ0..AZ1 degrees (0 = -Z, + right); rows span elevation EL0..EL1 degrees
(row 0 = top). The runtime (sky/pano.js, sky/dome.js) applies aerial perspective with the live
sky colours using the distance channel, and covers the bases with valley mist / the cloud sea.

The near and mid vista (1 to 6 km) belongs to WS3 (terrain/vista.js); these ranges start where it
fades out, so the two stack into receding layers.

Method: column ray casting over an analytic heightfield (y-buffer, 2x2 supersampled), earth
curvature, normals from central differences scaled with distance, sun shadows and concavity AO
from a 100 m grid. Lighting is baked with each biome's sun from sky/params.js (keep in sync).
Deterministic. Usage: python3 tools/envgen/skypano.py [alpine,canyon,chasm,sunset] [--preview dir]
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
SS = 2
R0, R1 = 1500.0, 70000.0
NEAR0, NEAR1 = 4500.0, 7000.0  # inside this the strip is a low valley floor (WS3 owns it)
STEP = 1.0035
R_EARTH = 6371000.0 / (1.0 - 0.13)  # with standard refraction
PANO_SCALE = 0.5  # stored = linear radiance * PANO_SCALE (the shader divides it out)
DIST_LOG = math.log(80.0)

F32 = np.float32

# ------------------------------------------------------------------------------- noise


class Noise:
    def __init__(self, seed):
        rng = np.random.default_rng(seed)
        p = rng.permutation(256).astype(np.int32)
        self.perm = np.concatenate([p, p])
        a = rng.random(256) * 2 * np.pi
        self.gx = np.cos(a).astype(F32)
        self.gy = np.sin(a).astype(F32)

    def perlin(self, x, y):
        xf0 = np.floor(x)
        yf0 = np.floor(y)
        xf = (x - xf0).astype(F32)
        yf = (y - yf0).astype(F32)
        xi = xf0.astype(np.int64) & 255
        yi = yf0.astype(np.int64) & 255
        perm = self.perm
        a = perm[xi] + yi
        b = perm[xi + 1] + yi
        h00 = perm[a]
        h01 = perm[a + 1]
        h10 = perm[b]
        h11 = perm[b + 1]
        gx, gy = self.gx, self.gy
        n00 = gx[h00] * xf + gy[h00] * yf
        n10 = gx[h10] * (xf - 1) + gy[h10] * yf
        n01 = gx[h01] * xf + gy[h01] * (yf - 1)
        n11 = gx[h11] * (xf - 1) + gy[h11] * (yf - 1)
        u = xf * xf * xf * (xf * (xf * 6 - 15) + 10)
        v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
        nx0 = n00 + (n10 - n00) * u
        nx1 = n01 + (n11 - n01) * u
        return (nx0 + (nx1 - nx0) * v) * F32(1.41)

    def fbm(self, x, y, octaves, lac=2.03, gain=0.5):
        s = np.zeros_like(x, dtype=F32)
        amp, f, norm = 1.0, 1.0, 0.0
        for i in range(octaves):
            s += F32(amp) * self.perlin(x * f + i * 17.3, y * f - i * 9.1)
            norm += amp
            amp *= gain
            f *= lac
        return s / F32(norm)

    def ridged(self, x, y, octaves, lac=2.07, gain=0.5, offset=1.0):
        """Musgrave ridged multifractal, roughly 0..1."""
        s = np.zeros_like(x, dtype=F32)
        w = np.ones_like(x, dtype=F32)
        amp, f, norm = 1.0, 1.0, 0.0
        for i in range(octaves):
            n = F32(offset) - np.abs(self.perlin(x * f + i * 31.7, y * f + i * 11.9))
            n = n * n * w
            w = np.clip(n * 1.6, 0, 1)
            s += n * F32(amp)
            norm += amp
            amp *= gain
            f *= lac
        return s / F32(norm)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def dir_to(az_deg, r):
    a = math.radians(az_deg)
    return math.sin(a) * r, -math.cos(a) * r  # x, z (forward = -Z)


def bump(x, z, az, r, radius, power=1.5):
    cx, cz = dir_to(az, r)
    d = np.sqrt((x - cx) ** 2 + (z - cz) ** 2)
    return np.maximum(0, 1 - d / radius) ** power


# ------------------------------------------------------------------------------- biomes
# Heights in metres relative to the camera. x right, z = world z (forward is -z).


class Biome:
    sun_az = 0.0
    sun_el = 30.0
    seed = 1
    floor = -900.0  # valley floor inside NEAR0

    def __init__(self):
        self.n = Noise(self.seed)
        a, e = math.radians(self.sun_az), math.radians(self.sun_el)
        self.L = np.array([math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)], dtype=F32)

    def warp(self, X, Z, s, amp):
        n = self.n
        return (X + amp * n.fbm(X / s + 3.1, Z / s - 1.7, 3), Z + amp * n.fbm(X / s - 5.3, Z / s + 7.7, 3))


class Alpine(Biome):
    # sky/params.js alpine: sunAzimuth 52, sunElevation 33
    sun_az, sun_el, seed = 52.0, 33.0, 11
    sun = np.array([1.0, 0.95, 0.86], F32) * 2.3
    amb = np.array([0.36, 0.52, 0.95], F32) * 0.62

    def height(self, x, z):
        X, Z = x / 1000.0, z / 1000.0
        r = np.sqrt(X * X + Z * Z)
        wx, wz = self.warp(X, Z, 9.0, 2.2)
        rd = self.n.ridged(wx / 7.5, wz / 7.5, 9)
        lo = self.n.fbm(X / 14.0 + 7.0, Z / 14.0, 2)  # some stretches of the horizon stay low
        h = -800 + 1700 * rd ** 1.35 * (0.75 + 0.6 * lo)
        # bigger far peaks peeking behind WS3's massif and on the left
        for az, rr, rad, amp in ((14, 18000, 6500, 1100), (40, 24000, 7000, 1000), (-30, 21000, 6000, 900),
                                 (-62, 16000, 5000, 600), (70, 17000, 5000, 600)):
            h += amp * bump(x, z, az, rr, rad, 1.6) * (0.55 + 0.6 * rd)
        h -= 260 * smoothstep(9.0, 6.0, r)  # first layer a little lower so WS3's mid range leads
        return h

    def material(self, h, nrm, x, z, dist):
        X, Z = x / 1000.0, z / 1000.0
        ny = nrm[1]
        n1 = self.n.fbm(X * 1.7, Z * 1.7, 4)
        n2 = self.n.fbm(X * 6.0 + 3, Z * 6.0, 3)
        snowline = 250 + 260 * n1
        snow = smoothstep(-120, 120, h - snowline) * smoothstep(0.45, 0.68, ny + 0.18 * n2)
        snow = np.maximum(snow, smoothstep(900, 1300, h + 300 * n1) * smoothstep(0.25, 0.45, ny))
        forest = smoothstep(150, -150, h - (-250 + 200 * n1)) * smoothstep(0.55, 0.7, ny) * (1 - snow)
        rock = np.array([0.10, 0.105, 0.12], F32)[:, None] * (0.8 + 0.4 * n2)
        fcol = np.array([0.030, 0.050, 0.045], F32)[:, None]
        scol = np.array([0.92, 0.94, 0.98], F32)[:, None]
        alb = rock * (1 - forest - snow) + fcol * forest + scol * snow
        return alb, snow


class Canyon(Biome):
    # sky/params.js canyon: sunAzimuth -45, sunElevation 57
    sun_az, sun_el, seed = -45.0, 57.0, 23
    sun = np.array([1.0, 0.93, 0.8], F32) * 2.0
    amb = np.array([0.42, 0.55, 0.95], F32) * 0.55

    def height(self, x, z):
        X, Z = x / 1000.0, z / 1000.0
        n = self.n
        wx, wz = self.warp(X, Z, 6.0, 1.4)
        m = n.fbm(wx / 6.5, wz / 6.5, 5)
        base = -800 + 60 * n.fbm(X / 3, Z / 3, 3)
        # stepped mesas: two tiers with sheer walls
        t1 = smoothstep(-0.08, -0.02, m) * 420
        t2 = smoothstep(0.16, 0.2, m) * 300
        t3 = smoothstep(0.38, 0.41, m) * 220
        h = base + t1 + t2 + t3
        # canyon network cut into the tablelands
        c = np.abs(n.fbm(wx / 9.0 + 4, wz / 9.0 - 2, 4))
        h -= (1 - smoothstep(0.02, 0.1, c)) * 380
        # ledges / talus
        h += 18 * n.fbm(X * 3, Z * 3, 3)
        # far rim of higher plateaus on the horizon
        h += 380 * smoothstep(25.0, 45.0, np.sqrt(X * X + Z * Z)) * (0.6 + 0.4 * n.fbm(X / 8, Z / 8, 2))
        return h

    def material(self, h, nrm, x, z, dist):
        X, Z = x / 1000.0, z / 1000.0
        ny = nrm[1]
        n1 = self.n.fbm(X * 2.0, Z * 2.0, 3)
        band = np.sin(h / 28.0 + 1.3 * n1) * 0.5 + 0.5
        band2 = np.sin(h / 9.0 + 2.0 * n1) * 0.5 + 0.5
        red = np.array([0.62, 0.17, 0.07], F32)[:, None]
        ora = np.array([0.78, 0.36, 0.15], F32)[:, None]
        cream = np.array([0.85, 0.62, 0.42], F32)[:, None]
        rock = red * (1 - band[None]) + ora * band[None]
        rock = rock * (1 - 0.25 * smoothstep(0.75, 0.95, band2))[None] + cream * (0.25 * smoothstep(0.75, 0.95, band2))[None]
        flat = smoothstep(0.9, 0.97, ny) * 0.8
        scrub = np.array([0.55, 0.30, 0.17], F32)[:, None] * (0.75 + 0.5 * self.n.fbm(X * 9, Z * 9, 2))[None]
        alb = rock * (1 - flat) + scrub * flat
        return alb, flat * 0


class Chasm(Biome):
    # sky/params.js chasm: sunAzimuth 33, sunElevation 14.5
    sun_az, sun_el, seed = 33.0, 14.5, 37
    floor = -1500.0
    sun = np.array([1.0, 0.80, 0.66], F32) * 2.4
    amb = np.array([0.50, 0.52, 0.95], F32) * 0.55

    def height(self, x, z):
        X, Z = x / 1000.0, z / 1000.0
        wx, wz = self.warp(X, Z, 7.0, 1.8)
        rd = self.n.ridged(wx / 5.5, wz / 5.5, 9)
        h = -1400 + 2500 * rd ** 1.45
        for az, rr, rad, amp in ((38, 13000, 5000, 1500), (-38, 11000, 4500, 1300), (8, 20000, 6000, 1400),
                                 (62, 18000, 6000, 1100), (-70, 16000, 5000, 900)):
            h += amp * bump(x, z, az, rr, rad, 1.5) * (0.5 + 0.7 * rd)
        return h

    def material(self, h, nrm, x, z, dist):
        X, Z = x / 1000.0, z / 1000.0
        ny = nrm[1]
        n2 = self.n.fbm(X * 7.0 + 3, Z * 7.0, 3)
        snow = smoothstep(0.22, 0.45, ny + 0.2 * n2)
        rock = np.array([0.12, 0.12, 0.17], F32)[:, None]
        scol = np.array([0.93, 0.94, 0.99], F32)[:, None]
        return rock * (1 - snow) + scol * snow, snow


class Sunset(Biome):
    # sky/params.js sunset: sunAzimuth -47, sunElevation 10.5
    sun_az, sun_el, seed = -47.0, 10.5, 53
    sun = np.array([1.0, 0.52, 0.30], F32) * 2.8
    amb = np.array([0.42, 0.30, 0.62], F32) * 0.6

    def height(self, x, z):
        X, Z = x / 1000.0, z / 1000.0
        wx, wz = self.warp(X, Z, 8.0, 2.0)
        rd = self.n.ridged(wx / 6.5, wz / 6.5, 9)
        az = np.degrees(np.arctan2(X, -Z))
        h = -800 + 1900 * rd ** 1.5
        h += 600 * smoothstep(-10, 15, az) * (1 - smoothstep(80, 100, az)) * (0.4 + 0.8 * rd)
        for az0, rr, rad, amp in ((22, 15000, 6000, 1100), (45, 19000, 6500, 1000), (-20, 20000, 6000, 700)):
            h += amp * bump(x, z, az0, rr, rad, 1.5) * (0.55 + 0.6 * rd)
        h -= 500 * smoothstep(-25, -60, az)  # lower toward the sun
        return h

    def material(self, h, nrm, x, z, dist):
        X, Z = x / 1000.0, z / 1000.0
        ny = nrm[1]
        n1 = self.n.fbm(X * 1.7, Z * 1.7, 4)
        n2 = self.n.fbm(X * 6.0 + 3, Z * 6.0, 3)
        snow = smoothstep(-100, 150, h - (100 + 300 * n1)) * smoothstep(0.42, 0.66, ny + 0.18 * n2)
        forest = smoothstep(100, -200, h - (-300 + 200 * n1)) * smoothstep(0.55, 0.7, ny) * (1 - snow)
        rock = np.array([0.13, 0.09, 0.10], F32)[:, None] * (0.8 + 0.4 * n2)
        fcol = np.array([0.035, 0.035, 0.04], F32)[:, None]
        scol = np.array([0.92, 0.90, 0.95], F32)[:, None]
        alb = rock * (1 - forest - snow) + fcol * forest + scol * snow
        return alb, snow


BIOMES = {'alpine': Alpine, 'canyon': Canyon, 'chasm': Chasm, 'sunset': Sunset}

# ------------------------------------------------------------------------------- baking


def height_chunked(b, x, z, chunk=1 << 20):
    out = np.empty(x.shape, F32)
    xf, zf, of = x.ravel(), z.ravel(), out.ravel()
    for i in range(0, xf.size, chunk):
        xc, zc = xf[i:i + chunk], zf[i:i + chunk]
        h = b.height(xc, zc)
        w = smoothstep(NEAR0, NEAR1, np.sqrt(xc * xc + zc * zc))
        of[i:i + chunk] = b.floor + (h - b.floor) * w
    return out


def grid_maps(b):
    """Shadow and concavity AO on a 100 m grid covering the panorama footprint."""
    cell = 100.0
    gx0, gx1, gz0, gz1 = -72000.0, 72000.0, -72000.0, 22000.0
    nx, nz = int((gx1 - gx0) / cell) + 1, int((gz1 - gz0) / cell) + 1
    xs = gx0 + np.arange(nx, dtype=F32) * cell
    zs = gz0 + np.arange(nz, dtype=F32) * cell
    GX, GZ = np.meshgrid(xs, zs)
    G = height_chunked(b, GX, GZ)
    # shadow: march toward the sun, soft by the clearance margin
    L = b.L
    lxz = math.hypot(L[0], L[2])
    dx, dz = L[0] / lxz, L[2] / lxz
    tan_el = L[1] / lxz
    clear = np.full(G.shape, 1e9, F32)
    s = cell
    while s < 16000:
        hs = sample_grid(G, (GX + dx * s - gx0) / cell, (GZ + dz * s - gz0) / cell)
        clear = np.minimum(clear, G + s * tan_el - hs + s * 0.012)
        s *= 1.06 if s > 600 else 1.0
        s += cell
    shadow = smoothstep(-40.0, 60.0, clear)
    # AO: height above the 1.5 km box-blurred surface
    blur = box_blur(G, 7)
    blur = box_blur(blur, 7)
    ao = np.clip(0.72 + (G - blur) / 900.0, 0.35, 1.0)
    return dict(G=G, shadow=shadow.astype(F32), ao=ao.astype(F32), x0=gx0, z0=gz0, cell=cell)


def box_blur(a, r):
    c = np.cumsum(np.pad(a, ((r + 1, r), (0, 0)), mode='edge'), axis=0)
    a = (c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1)
    c = np.cumsum(np.pad(a, ((0, 0), (r + 1, r)), mode='edge'), axis=1)
    return ((c[:, 2 * r + 1:] - c[:, :-2 * r - 1]) / (2 * r + 1)).astype(F32)


def sample_grid(G, fx, fz):
    nz, nx = G.shape
    fx = np.clip(fx, 0, nx - 1.001)
    fz = np.clip(fz, 0, nz - 1.001)
    ix = fx.astype(np.int64)
    iz = fz.astype(np.int64)
    tx = (fx - ix).astype(F32)
    tz = (fz - iz).astype(F32)
    a = G[iz, ix] * (1 - tx) + G[iz, ix + 1] * tx
    c = G[iz + 1, ix] * (1 - tx) + G[iz + 1, ix + 1] * tx
    return a + (c - a) * tz


def bake(name, preview=None):
    t0 = time.time()
    b = BIOMES[name]()
    ws, hs = W * SS, H * SS
    az = np.radians(AZ0 + (np.arange(ws, dtype=np.float64) + 0.5) / ws * (AZ1 - AZ0))
    el_rows = np.radians(EL1 - (np.arange(hs, dtype=np.float64) + 0.5) / hs * (EL1 - EL0))  # top first
    nsteps = int(math.log(R1 / R0) / math.log(STEP)) + 1
    rk = R0 * STEP ** np.arange(nsteps, dtype=np.float64)
    sa, ca = np.sin(az), np.cos(az)
    hit_r = np.full((hs, ws), np.nan)
    block = 256
    for c0 in range(0, ws, block):
        c1 = min(ws, c0 + block)
        X = (rk[:, None] * sa[None, c0:c1]).astype(F32)
        Z = (-rk[:, None] * ca[None, c0:c1]).astype(F32)
        h = height_chunked(b, X, Z).astype(np.float64)
        e = np.arctan2(h - rk[:, None] ** 2 / (2 * R_EARTH), rk[:, None])
        M = np.maximum.accumulate(e, axis=0)
        rows_asc = el_rows[::-1]
        for j in range(c1 - c0):
            idx = np.searchsorted(M[:, j], rows_asc, side='left')
            ok = idx < nsteps
            col = np.full(hs, np.nan)
            col[ok] = rk[idx[ok]]
            hit_r[:, c0 + j] = col[::-1]
    print(f'  {name}: raycast {time.time() - t0:.1f}s')
    cov = ~np.isnan(hit_r)
    r = np.where(cov, hit_r, R0)
    A = np.broadcast_to(az[None, :], r.shape)
    x = (r * np.sin(A)).astype(F32)
    z = (-r * np.cos(A)).astype(F32)
    xs, zs, rs = x[cov], z[cov], r[cov].astype(F32)
    hh = height_chunked(b, xs, zs)
    eps = np.maximum(25.0, rs * 0.0016).astype(F32)
    hx = (height_chunked(b, xs + eps, zs) - height_chunked(b, xs - eps, zs)) / (2 * eps)
    hz = (height_chunked(b, xs, zs + eps) - height_chunked(b, xs, zs - eps)) / (2 * eps)
    nrm = np.stack([-hx, np.ones_like(hx), -hz])
    nrm /= np.linalg.norm(nrm, axis=0, keepdims=True)
    print(f'  {name}: shading inputs {time.time() - t0:.1f}s')
    gm = grid_maps(b)
    fx = (xs - gm['x0']) / gm['cell']
    fz = (zs - gm['z0']) / gm['cell']
    shadow = sample_grid(gm['shadow'], fx, fz)
    ao = sample_grid(gm['ao'], fx, fz)
    dist = np.sqrt(rs.astype(np.float64) ** 2 + hh.astype(np.float64) ** 2)
    alb, snow = b.material(hh, nrm, xs, zs, dist)
    ndl = np.clip(nrm.T @ b.L, 0, 1)
    wrap = np.clip((nrm.T @ b.L + 0.25) / 1.25, 0, 1) * 0.08  # a little wrap so terminators stay soft
    sky = (0.55 + 0.45 * nrm[1]) * ao
    lit = alb * (b.sun[:, None] * ((ndl * shadow + wrap)[None]) + b.amb[:, None] * sky[None])
    print(f'  {name}: shaded {time.time() - t0:.1f}s')

    rgb = np.zeros((3, hs, ws), F32)
    for c in range(3):
        rgb[c][cov] = lit[c]
    dmap = np.zeros((hs, ws), F32)
    dmap[cov] = np.clip(np.log(dist / 1000.0) / DIST_LOG, 0, 1)
    covf = cov.astype(F32)
    # fade the lowest rows so the strip melts into the dome's below-horizon haze
    fade = smoothstep(0.0, 14.0 * SS, (hs - 1 - np.arange(hs))[:, None].astype(F32))
    covf *= fade
    # 2x2 downsample: premultiplied colour, coverage-weighted distance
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
    Image.fromarray(img, 'RGBA').save(os.path.join(out_dir, 'skypano.webp'), 'WEBP', quality=90, method=6, exact=True)
    dimg = (np.clip(dd, 0, 1) * 255 + 0.5).astype(np.uint8)
    dimg = dimg.reshape(H // 2, 2, W // 2, 2).mean(axis=(1, 3)).astype(np.uint8)
    Image.fromarray(dimg, 'L').save(os.path.join(out_dir, 'skypanod.png'), optimize=True)
    if preview:
        os.makedirs(preview, exist_ok=True)
        bg = np.array([150, 185, 230], F32)
        a = cw[..., None]
        prev = img[..., :3].astype(F32) * a + bg * (1 - a)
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
