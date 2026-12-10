#!/usr/bin/env python3
"""PEAK PARK AAA look, WP7 (PLAN_REV2.md R2.5): generated (Tripo / GPT Image) sources -> seamless game textures. numpy + Pillow only.

  python3 tools/peakpark/assets/make-tile.py rock   <src.png> [--name gen_rock_cliff] [--out public/assets/peak] [--preview dir]
  python3 tools/peakpark/assets/make-tile.py cirrus <src.png> [--name gen_cirrus]
  python3 tools/peakpark/assets/make-tile.py wood   <src.png> [--name wood_lum]
  then KTX2: node tools/peakpark/encode-ktx2.mjs <png ...> --kind colour|data|normal   (rock: --kind data, UASTC: ETC1S
  moved the height in A by 8/255 mean, 73 max; normal: --kind normal; cirrus: --kind colour)

Steps (rock; the other kinds take the subset that applies):
  1. centre-crop to the kind's aspect, Lanczos to the working size (rock 2048^2, cirrus 2048x1024, wood 1024^2)
  2. de-light: divide by the blurred luminance (sigma 1/12 of the size, mirror-padded), gain clamped 0.6..1.6, so the baked top light and the
     big bright/dark patches go and only the local relief stays
  3. seam fix, one axis at a time (--seam overlap, the default): period P ~ 0.8 N (the column / row with the smallest source step near there);
     over the first N - P pixels the image is blended toward itself offset by P (src[x + P]) through a Laplacian band stack under a mask whose
     boundary meanders by periodic noise: low frequencies blend wide, fine ones narrow. The wrap is then plain continuous source and no
     feature appears twice. --seam roll is the plan's half-rolled-self blend (seam_axis): it tiles too, but shows the edge bands' features
     twice, half a tile apart (visible as a half-period repeat on rock), so it is kept only for comparison. Cirrus (sparse wisps on black)
     takes the same offsets with a max-union instead of the band stack (no grey halos).
  4. rock colour: per-channel mean to the target (R2.3 (62,67,92) moved 20% toward the panorama rock hue (73,96,160) at the same luminance),
     luminance spread set to --spread (coefficient of variation), the source's own chroma deviation kept at --chroma
  5. rock height (A): the luminance high-passed (sigma 1/16 of the size), then rank-matched to WP2's procedural rock height distribution
     (public/assets/peak/rock.png A), so every threshold in the snow shader (cracks h < 0.36 ~ 23%) behaves as with the procedural rock
  6. rock normal: Sobel on the (periodic) height, RG = xy * 0.5 + 0.5, B = z (the shader rebuilds z from RG)
  7. write <name>.png (1024) and <name>_md.png (512) by a wrap-padded Lanczos (the small copies still tile)
"""
import argparse
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '../../..'))


# ---------- basics ----------
def srgb_to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lum(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def gblur(a, sigma):
    """Periodic Gaussian blur through the FFT (2-D, or H x W x C)."""
    if sigma <= 0:
        return a
    H, W = a.shape[:2]
    fy = np.fft.fftfreq(H)[:, None]
    fx = np.fft.fftfreq(W)[None, :]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))
    if a.ndim == 3:
        g = g[..., None]
    return np.fft.ifft2(np.fft.fft2(a, axes=(0, 1)) * g, axes=(0, 1)).real


def gblur_mirror(a, sigma):
    """Gaussian blur of a non-periodic image (mirror padding), for the de-light before the seam fix."""
    p = int(min(3 * sigma, min(a.shape[:2]) // 2 - 1))
    pad = ((p, p), (p, p)) + (((0, 0),) if a.ndim == 3 else ())
    return gblur(np.pad(a, pad, mode='reflect'), sigma)[p:-p, p:-p]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def periodic_noise1(n, seed, k_hi=6):
    """Smooth periodic 1-D noise, sd 1."""
    rng = np.random.default_rng(seed)
    k = np.fft.rfftfreq(n) * n
    spec = (rng.standard_normal(k.shape) + 1j * rng.standard_normal(k.shape)) * (k > 0) * (k <= k_hi) / np.maximum(k, 1) ** 0.7
    f = np.fft.irfft(spec, n)
    return f / (f.std() + 1e-12)


def periodic_noise2(h, w, seed, k_lo=2, k_hi=16):
    rng = np.random.default_rng(seed)
    ky = np.fft.fftfreq(h)[:, None] * h
    kx = np.fft.fftfreq(w)[None, :] * w
    k = np.sqrt(kx * kx + ky * ky) + 1e-9
    band = (k >= k_lo) * (k <= k_hi) / k
    f = np.fft.ifft2(np.fft.fft2(rng.standard_normal((h, w))) * band).real
    return f / (f.std() + 1e-12)


# ---------- the seam fix ----------
def down(a):
    return gblur(a, 1.0)[::2, ::2]


def up(a, shape):
    u = np.repeat(np.repeat(a, 2, 0), 2, 1)[:shape[0], :shape[1]]
    return gblur(u, 1.0)


def pyramid_blend(A, B, m, levels=6):
    """Laplacian-pyramid blend: out = A * (1 - m) + B * m per frequency band (mask's Gaussian pyramid per level)."""
    if A.ndim == 3:
        m = m[..., None]
    ga, gb, gm = [A], [B], [m]
    for _ in range(levels):
        ga.append(down(ga[-1]))
        gb.append(down(gb[-1]))
        gm.append(down(gm[-1]))
    out = ga[-1] * (1 - gm[-1]) + gb[-1] * gm[-1]
    for i in range(levels - 1, -1, -1):
        la = ga[i] - up(ga[i + 1], ga[i].shape)
        lb = gb[i] - up(gb[i + 1], gb[i].shape)
        out = up(out, ga[i].shape) + la * (1 - gm[i]) + lb * gm[i]
    return out


def seam_axis(img, axis, seed, lo=0.70, hi=0.84, warp=0.07):
    """Make `img` periodic along `axis` (0 rows / y, 1 columns / x)."""
    H, W = img.shape[:2]
    N = img.shape[axis]
    B = np.roll(img, N // 2, axis)
    t = (np.arange(N) + 0.5) / N
    d = np.abs(t - 0.5) * 2  # 0 in the middle (B's seam), 1 at the wrap edges (A's seam)
    other = W if axis == 0 else H
    wv = periodic_noise1(other, seed) * warp * 0.6
    w2 = periodic_noise2(H, W, seed + 1, 3, 20) * warp * 0.4
    if axis == 1:
        D = d[None, :] + wv[:, None] + w2
    else:
        D = d[:, None] + wv[None, :] + w2
    m = smoothstep(lo, hi, D)  # weight of the rolled copy
    return pyramid_blend(img, B, m)


def seam_fix(img, seed=7):
    return seam_axis(seam_axis(img, 1, seed), 0, seed + 10)


def blur_axis(a, sigma, axis):
    """1-D Gaussian blur along `axis` of a non-periodic signal (mirror padding, FFT); the other axis is untouched (stays periodic)."""
    if sigma <= 0:
        return a
    N = a.shape[axis]
    p = int(min(3 * sigma + 2, N - 1))
    pad = [(0, 0)] * a.ndim
    pad[axis] = (p, p)
    b = np.pad(a, pad, mode='reflect')
    f = np.fft.fftfreq(b.shape[axis])
    shape = [1] * a.ndim
    shape[axis] = -1
    g = np.exp(-2 * (np.pi * sigma * f) ** 2).reshape(shape)
    b = np.fft.ifft(np.fft.fft(b, axis=axis) * g, axis=axis).real
    return np.take(b, np.arange(p, p + N), axis=axis)


def pick_period(img, axis, keep):
    """The period near keep * N (+-5%, even) whose source step src[P - 1] -> src[P] is smallest: the wrap is that step."""
    N = img.shape[axis]
    best, bp = 1e18, None
    for P in range(int(N * (keep - 0.05)) & ~1, int(N * (keep + 0.05)), 2):
        d = np.abs(np.take(img, P - 1, axis=axis) - np.take(img, P, axis=axis)).mean()
        if d < best:
            best, bp = d, P
    return bp


def overlap_axis(img, axis, seed, keep=0.8, levels=7, warp=0.25):
    """Make `img` periodic along `axis` with period P = keep * N, without duplicating any content: out[x] = src[x] blended toward src[x + P]
    over the first N - P pixels. At x = 0 the output is src[P], at x = P - 1 it is src[P - 1]: the wrap is continuous source. The blend is a
    Laplacian (band-pass) stack along the axis: band k (scale 2^k px) crosses over a width ~ 2^k around a boundary that meanders by periodic
    noise along the other axis, so coarse tone blends wide and fine detail switches over a narrow, irregular line (no ghosting, no straight
    seam). The half-rolled-self blend (seam_axis) also tiles, but shows every edge-band feature twice, half a tile apart; this does not."""
    N = img.shape[axis]
    P = pick_period(img, axis, keep)
    ov = N - P
    other = img.shape[1 - axis]
    c = ov * 0.5 + periodic_noise1(other, seed) * ov * warp * 0.5  # boundary position (px) per row / column of the other axis
    x = np.arange(P, dtype=np.float64)
    # bands of the whole source along the axis (non-periodic blur), then A = [0, P), B = [P, N) (+ mirror fill, never weighted)
    G = [img]
    for k in range(levels):
        G.append(blur_axis(G[0], 2.0 ** k, axis))
    bands = [G[k] - G[k + 1] for k in range(levels)] + [G[levels]]
    out = 0
    for k, band in enumerate(bands):
        A = np.take(band, np.arange(P), axis=axis)
        idx = np.arange(P) + P
        idx = np.where(idx < N, idx, 2 * N - 2 - idx)
        B = np.take(band, idx, axis=axis)
        w = min(2.0 ** min(k, levels - 1) * 1.5 + 2, ov * 0.45)
        cc = np.clip(c, w, ov - w)
        if axis == 1:
            m = 1 - smoothstep(cc[:, None] - w, cc[:, None] + w, x[None, :])
        else:
            m = 1 - smoothstep(cc[None, :] - w, cc[None, :] + w, x[:, None])
        if img.ndim == 3:
            m = m[..., None]
        out = out + A * (1 - m) + B * m
    return out


def overlap_fix(img, seed=7, keep=0.8):
    return overlap_axis(overlap_axis(img, 1, seed, keep), 0, seed + 10, keep)


def union_axis(img, axis, seed, warp=0.08):
    """The seam fix for sparse bright shapes on black (cirrus wisps): no pyramid (its low bands smear grey halos into the black); the source
    fades out toward its wrap edges and the half-rolled copy fades in, each at full strength over the middle of the band, and the brighter wins
    (a union of wisps there, never a dimmed or ghosted one)."""
    H, W = img.shape[:2]
    N = img.shape[axis]
    B = np.roll(img, N // 2, axis)
    t = (np.arange(N) + 0.5) / N
    d = np.abs(t - 0.5) * 2
    other = W if axis == 0 else H
    wv = periodic_noise1(other, seed) * warp
    D = (d[None, :] + wv[:, None]) if axis == 1 else (d[:, None] + wv[None, :])
    m = smoothstep(0.30, 0.80, D)
    return np.maximum(img * np.clip(2 * (1 - m), 0, 1), B * np.clip(2 * m, 0, 1))


def union_fix(img, seed=7):
    return union_axis(union_axis(img, 1, seed), 0, seed + 10)


def union_overlap_axis(img, axis, seed, keep=0.8, warp=0.2):
    """union_axis without repeated content (as overlap_axis): period P = keep * N; over the first N - P pixels the source src[x] fades in
    while src[x + P] fades out, each at full strength over half the band, and the brighter wins."""
    N = img.shape[axis]
    P = pick_period(img, axis, keep)
    ov = N - P
    other = img.shape[1 - axis]
    c = ov * 0.5 + periodic_noise1(other, seed) * ov * warp * 0.5
    x = np.arange(P, dtype=np.float64)
    A = np.take(img, np.arange(P), axis=axis)
    idx = np.arange(P) + P
    B = np.take(img, np.where(idx < N, idx, 2 * N - 2 - idx), axis=axis)
    w = ov * 0.3
    c = np.clip(c, w + 1, ov - w - 1)  # the band ends inside [0, ov): x = 0 is pure src[P], x >= ov pure src[x]
    m = 1 - (smoothstep(c[:, None] - w, c[:, None] + w, x[None, :]) if axis == 1 else smoothstep(c[None, :] - w, c[None, :] + w, x[:, None]))
    return np.maximum(A * np.clip(2 * (1 - m), 0, 1), B * np.clip(2 * m, 0, 1))


def union_overlap_fix(img, seed=7, keep=0.8):
    return union_overlap_axis(union_overlap_axis(img, 1, seed, keep), 0, seed + 10, keep)


# ---------- io ----------
def load_crop(path, aspect, size):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    if w / h > aspect:
        cw, ch = int(round(h * aspect)), h
    else:
        cw, ch = w, int(round(w / aspect))
    x0, y0 = (w - cw) // 2, (h - ch) // 2
    im = im.crop((x0, y0, x0 + cw, y0 + ch)).resize(size, Image.LANCZOS)
    return np.asarray(im).astype(np.float64) / 255.0


def resize_wrap(a, size):
    """Lanczos resize of a periodic image (wrap-padded, so the result still tiles). a: float 0..1, H x W [x C]."""
    H, W = a.shape[:2]
    p = 16
    pad = ((p, p), (p, p)) + (((0, 0),) if a.ndim == 3 else ())
    big = np.pad(a, pad, mode='wrap')
    sx, sy = size[0] / W, size[1] / H
    chans = [big] if big.ndim == 2 else [big[..., c] for c in range(big.shape[2])]
    outs = []
    for c in chans:
        im = Image.fromarray(c.astype(np.float32), 'F')
        im = im.resize((int(round(big.shape[1] * sx)), int(round(big.shape[0] * sy))), Image.LANCZOS)
        r = np.asarray(im)
        px, py = int(round(p * sx)), int(round(p * sy))
        outs.append(r[py:py + size[1], px:px + size[0]])
    return outs[0] if a.ndim == 2 else np.stack(outs, -1)


def u8(a):
    return np.clip(np.round(a * 255), 0, 255).astype(np.uint8)


def save(arr, out, name, sizes, mode):
    paths = []
    for suffix, s in sizes:
        r = resize_wrap(arr, s) if (arr.shape[1], arr.shape[0]) != s else arr
        p = os.path.join(out, name + suffix + '.png')
        Image.fromarray(u8(r), mode).save(p, optimize=True)
        paths.append(p)
        print(f'{p}  {s[0]}x{s[1]} {mode}  {os.path.getsize(p) // 1024} KB')
    return paths


def preview(arr, path, n=3, scale=None):
    t = np.tile(arr, (n, n, 1) if arr.ndim == 3 else (n, n))
    im = Image.fromarray(u8(t))
    if scale:
        im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
    im.save(path)
    print('preview', path)


# ---------- kinds ----------
def delight(rgb, sigma_frac=1 / 12, lo=0.6, hi=1.6):
    L = lum(rgb)
    Lb = gblur_mirror(L, rgb.shape[0] * sigma_frac)
    g = np.clip(L.mean() / np.maximum(Lb, 1e-4), lo, hi)
    return np.clip(rgb * g[..., None], 0, 1)


def rock_target():
    t = np.array([62, 67, 92], float)
    pano = np.array([73, 96, 160], float)
    w = np.array([0.2126, 0.7152, 0.0722])
    pano_at_l = pano * (t @ w) / (pano @ w)  # the panorama's rock hue at the target's luminance
    return (t * 0.8 + pano_at_l * 0.2) / 255.0


def height_quantiles():
    p = os.path.join(GAME, 'public/assets/peak/rock.png')
    if os.path.exists(p):
        a = np.asarray(Image.open(p))[..., 3].astype(np.float64) / 255.0
        return np.quantile(a, np.linspace(0, 1, 257))
    return np.clip(np.linspace(0, 1, 257) * 1.1 - 0.05, 0, 1)


def rank_match(x, q):
    r = np.argsort(np.argsort(x.ravel())).reshape(x.shape) / (x.size - 1)
    return np.interp(r, np.linspace(0, 1, len(q)), q)


def do_rock(a):
    W = 2048
    rgb = load_crop(a.src, 1.0, (W, W))
    rgb = delight(rgb)
    rgb = overlap_fix(rgb, a.seed) if a.seam == 'overlap' else seam_fix(rgb, a.seed)
    # colour: per-channel mean -> target, luminance spread -> a.spread, own chroma deviation x a.chroma
    T = rock_target()
    L = lum(rgb)
    Ln = L / L.mean()
    Ln = 1 + (Ln - 1) * (a.spread / Ln.std())
    D = rgb / rgb.reshape(-1, 3).mean(0) - (L / L.mean())[..., None]
    out = T * (Ln[..., None] + a.chroma * D)
    out = np.clip(out, 0, 1)
    # height: high-passed luminance, light smoothing, rank-matched to WP2's height distribution
    Lh = lum(out)
    hp = gblur(Lh, 0.8) - gblur(Lh, W / 16)
    h = rank_match(hp, height_quantiles())
    print('rock mean sRGB', (out.reshape(-1, 3).mean(0) * 255).round(1), 'target', (T * 255).round(1),
          'lum cv', round(float(Ln.std()), 3), 'h<0.36', round(float((h < 0.36).mean()), 3))
    rgba = np.concatenate([out, h[..., None]], -1)
    os.makedirs(a.out, exist_ok=True)
    paths = save(rgba, a.out, a.name, [('', (1024, 1024)), ('_md', (512, 512))], 'RGBA')
    # normal from the 1024 height (periodic Sobel), strength: a 1.0 height step over 1 m ~ 8 m tile / 1024 texels -> k
    h1 = np.asarray(Image.open(paths[0]))[..., 3].astype(np.float64) / 255.0
    k = a.bump
    sx = (np.roll(h1, -1, 1) - np.roll(h1, 1, 1)) * 2 + (np.roll(np.roll(h1, -1, 1), 1, 0) - np.roll(np.roll(h1, 1, 1), 1, 0)) + (np.roll(np.roll(h1, -1, 1), -1, 0) - np.roll(np.roll(h1, 1, 1), -1, 0))
    sy = (np.roll(h1, -1, 0) - np.roll(h1, 1, 0)) * 2 + (np.roll(np.roll(h1, -1, 0), 1, 1) - np.roll(np.roll(h1, 1, 0), 1, 1)) + (np.roll(np.roll(h1, -1, 0), -1, 1) - np.roll(np.roll(h1, 1, 0), -1, 1))
    # image rows run down while v runs up (flipY): y slope flips sign
    nx, ny = -sx / 8 * k, sy / 8 * k
    l = np.sqrt(nx * nx + ny * ny + 1)
    n = np.stack([nx / l * 0.5 + 0.5, ny / l * 0.5 + 0.5, 1 / l], -1)
    print('normal mean tilt deg', round(float(np.degrees(np.arccos(1 / l)).mean()), 1))
    paths += save(n, a.out, a.name + '_n', [('', (1024, 1024))], 'RGB')
    if a.preview:
        os.makedirs(a.preview, exist_ok=True)
        preview(rgba[..., :3], os.path.join(a.preview, a.name + '_3x3.jpg'), 3, 1 / 3)
        preview(h, os.path.join(a.preview, a.name + '_A_3x3.jpg'), 3, 1 / 3)
    return paths


def do_cirrus(a):
    W, H = 2048, 1024
    rgb = load_crop(a.src, 2.0, (W, H))
    g = lum(rgb)
    g = np.clip(g - np.quantile(g, a.floor), 0, None)  # black stays black (the source's dark field carries faint generator noise)
    g = union_overlap_fix(g, a.seed) if a.seam == 'overlap' else union_fix(g, a.seed)
    g = np.clip(g / max(np.quantile(g, 0.997), 1e-4), 0, 1) ** a.gamma
    print('cirrus coverage >0.55', round(float((g > 0.55).mean()), 3), '>0.1', round(float((g > 0.1).mean()), 3))
    os.makedirs(a.out, exist_ok=True)
    paths = save(g, a.out, a.name, [('', (1024, 512))], 'L')
    if a.preview:
        os.makedirs(a.preview, exist_ok=True)
        preview(g, os.path.join(a.preview, a.name + '_3x3.jpg'), 3, 1 / 4)
    return paths


def do_wood(a):
    W = 1024
    rgb = load_crop(a.src, 1.0, (W, W))
    rgb = delight(rgb, 1 / 8, 0.7, 1.4)
    g = lum(rgb)
    g = overlap_fix(g, a.seed) if a.seam == 'overlap' else seam_fix(g, a.seed)
    g = 0.5 + (g - g.mean()) * (0.17 / g.std())  # mean 0.5, sd 0.17: grain only, the instance colour carries the hue
    g = np.clip(g, 0, 1)
    g = np.roll(g, W // 24, 0)  # the source's planks are 1/6 of the image: move a plank gap off the wrap row (cosmetic, for check-tile)
    os.makedirs(a.out, exist_ok=True)
    paths = save(g, a.out, a.name, [('', (512, 512)), ('_md', (256, 256))], 'L')
    if a.preview:
        os.makedirs(a.preview, exist_ok=True)
        preview(g, os.path.join(a.preview, a.name + '_3x3.jpg'), 3, 1 / 2)
    return paths


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('kind', choices=['rock', 'cirrus', 'wood'])
    ap.add_argument('src')
    ap.add_argument('--name', default=None)
    ap.add_argument('--out', default=os.path.join(GAME, 'public/assets/peak'))
    ap.add_argument('--preview', default=None)
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--seam', choices=['overlap', 'roll'], default='overlap', help='rock / wood seam fix: overlap (default, no repeated content) or roll (half-rolled self)')
    ap.add_argument('--spread', type=float, default=0.22, help='rock: luminance coefficient of variation')
    ap.add_argument('--chroma', type=float, default=0.5, help='rock: share of the source chroma deviation kept')
    ap.add_argument('--bump', type=float, default=6.0, help='rock: normal strength')
    ap.add_argument('--gamma', type=float, default=0.75, help='cirrus: tone curve on the normalised wisps')
    ap.add_argument('--floor', type=float, default=0.55, help='cirrus: luminance quantile taken as black')
    a = ap.parse_args()
    a.name = a.name or {'rock': 'gen_rock_cliff', 'cirrus': 'gen_cirrus', 'wood': 'wood_lum'}[a.kind]
    {'rock': do_rock, 'cirrus': do_cirrus, 'wood': do_wood}[a.kind](a)
