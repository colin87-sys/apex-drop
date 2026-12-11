"""Image backdrop: stitch generated panorama views into the 360 degree band (src/render/backdrop/imageBackdrop.js).

  python3 tools/backdrop/stitch.py --out public/assets/backdrops/threelines \
      --view 0:peak.png --view 90:right.png --view 180:back.png --view 270:left.png [--span 120] [--horizon 0.4] [--band -6,30]

Each --view is AZ:FILE, the azimuth (deg, 0 = -Z, + to the right) of the image's centre. Every view is taken to span
--span degrees across; its height follows from the aspect (a 16:9 image over 120 degrees is 67.5 degrees tall) with the
horizon --horizon of the way up (the prompt pack asks for 40%), or give --el bottom,top. Steps:

1. Sky key: the sky in the prompts is a plain gradient over the top of the frame. Its colour per row is fitted from the
   top rows (median across the width) and extrapolated down; a pixel's alpha grows with its distance from that colour
   and is then filled downward per column (once below the ridge, always opaque), so the snow never gets holes.
   Images that already have alpha (background=transparent) keep it (also filled downward).
2. Resample every view onto the band's grid (azimuth x elevation, linear) and blend the overlaps with a ramp, so
   neighbouring views cross-fade over --overlap degrees round the seam half way between them.
3. Cut 4 tiles of 90 degrees and write three sizes: pano_<i>.webp (2048 wide, high tier), pano_<i>_md.webp (1536,
   medium) and pano_<i>_lo.webp (1024, low), each covering --band elevation.
"""
import argparse, os
import numpy as np
from PIL import Image


def sky_key(rgb, thr=11.0, hold=4):
    """Alpha by walking down each column from the top: the sky (a plain gradient in the prompts) changes slowly from row
    to row, so the first row that differs from the colour tracked so far, and keeps differing for `hold` rows, is the
    ridge. Everything from there down is opaque (ridge edge antialiased over 2 px); spikes are removed by a median of
    the ridge row across neighbouring columns."""
    h, w, _ = rgb.shape
    sm = rgb.copy()
    sm[1:-1] = (rgb[:-2] + rgb[1:-1] * 2 + rgb[2:]) / 4  # a light vertical blur against single-pixel noise
    est = sm[: max(4, h // 100)].mean(axis=0)
    ridge = np.full(w, h, np.float32)
    done = np.zeros(w, bool)
    for y in range(h - hold):
        d = np.min([np.linalg.norm(sm[y + k] - est, axis=1) for k in range(hold)], axis=0)
        hit = (d > thr) & ~done
        ridge[hit] = y
        done |= hit
        est = np.where(done[:, None], est, est * 0.8 + sm[y] * 0.2)
        if done.all():
            break
    # median across 9 columns, so a single odd column cannot poke a spike up or down
    pad = np.pad(ridge, 4, mode='edge')
    ridge = np.median(np.stack([pad[i : i + w] for i in range(9)]), axis=0)
    yy = np.arange(h, dtype=np.float32)[:, None]
    return np.clip((yy - ridge[None, :] + 1) / 2, 0, 1)


def fill_down(a):
    return np.maximum.accumulate(a, axis=0)


def load_view(path):
    im = Image.open(path)
    arr = np.asarray(im.convert('RGBA')).astype(np.float32)
    rgb, a = arr[..., :3], arr[..., 3] / 255
    if a.min() > 0.99:
        a = sky_key(rgb)
    a = fill_down(a)
    # soften the key edge a touch (the far ridges are hazed anyway)
    return rgb, a


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--view', action='append', required=True)
    ap.add_argument('--span', type=float, default=120)
    ap.add_argument('--el', default=None, help='bottom,top elevation (deg) of every view; default: from the aspect and --horizon')
    ap.add_argument('--horizon', type=float, default=0.4, help='height of the horizon in the views, 0 = bottom (the prompt pack asks for 40%%)')
    ap.add_argument('--band', default='-6,30')
    ap.add_argument('--width', type=int, default=8192)
    ap.add_argument('--preview', default=None)
    ap.add_argument('--foot', default=None, help='el,rows: a foot zone below the band, rows at 8192 wide')
    ap.add_argument('--crop-top', type=int, default=0)
    ap.add_argument('--overlap', type=float, default=12, help='cross-fade width (deg) at each seam')
    ap.add_argument('--seam-search', type=float, default=0, help='look this far (deg) either side of half way between two views for the seam where their ridges agree best (and sit low), so no half-faded peak shows over the sky; 0: half way')
    o = ap.parse_args()
    b0, b1 = map(float, o.band.split(','))
    W = o.width
    H = int(round(W / 360 * (b1 - b0) / 4)) * 4
    az = (np.arange(W) + 0.5) / W * 360  # band column azimuth, left edge = 0
    el = b1 - (np.arange(H) + 0.5) / H * (b1 - b0)  # row elevation, top first
    if o.foot:
        # two zones: the main band keeps its rows (minus --crop-top empty rows at the top), a foot of --foot el,rows is appended below at its own density
        f_el, f_rows = o.foot.split(','); f_el = float(f_el); f_rows = int(f_rows)
        el = el[o.crop_top:]
        el = np.concatenate([el, b0 - (np.arange(f_rows) + 0.5) / f_rows * (b0 - f_el)])
        H = len(el)
        assert H % 4 == 0, H
        print('two zones: main rows', H - f_rows, 'top el', b1 - o.crop_top / (H - f_rows + o.crop_top) * (b1 - b0), 'foot rows', f_rows, 'v split', f_rows / H)
    acc_c = np.zeros((H, W, 3), np.float32)
    acc_a = np.zeros((H, W), np.float32)
    acc_w = np.zeros((W,), np.float32)
    views = []
    for v in o.view:
        k, f = v.split(':', 1)
        views.append((float(k), f))
    n = len(views)
    overlap = max(1.0, min(o.overlap, o.span - 360 / n))
    loaded = [load_view(f) for _, f in views]

    def geom(h, w):
        if o.el:
            return tuple(map(float, o.el.split(',')))
        vspan = o.span * h / w
        return -o.horizon * vspan, -o.horizon * vspan + vspan

    # the seams: half way between neighbouring centres, or (--seam-search) the azimuth near it where both ridges agree
    order = sorted(range(n), key=lambda i: views[i][0])
    seam_after = {}
    for k, i in enumerate(order):
        j = order[(k + 1) % n]
        ci, cj = views[i][0], views[j][0] + (360 if k == n - 1 else 0)
        mid = (ci + cj) / 2
        if o.seam_search > 0:
            def ridge(idx, azs):
                rgb_, a_ = loaded[idx]
                h_, w_ = a_.shape
                e0, e1 = geom(h_, w_)
                rel_ = (azs - views[idx][0] + 540) % 360 - 180
                u_ = np.clip(np.round((rel_ / o.span + 0.5) * (w_ - 1)).astype(int), 0, w_ - 1)
                top = np.argmax(a_ > 0.5, axis=0)  # first opaque row per column
                return e1 - top[u_] / (h_ - 1) * (e1 - e0)
            cand = mid + np.linspace(-o.seam_search, o.seam_search, int(o.seam_search * 8) + 1)
            ri, rj = ridge(i, cand % 360), ridge(j, cand % 360)
            score = np.abs(ri - rj) + 0.3 * np.maximum(ri, rj)
            mid = float(cand[np.argmin(score)])
            print(f'seam {views[i][0]:.0f}|{views[j][0]:.0f}: {mid % 360:.1f} deg (ridges {ri[np.argmin(score)]:.1f} / {rj[np.argmin(score)]:.1f})')
        seam_after[i] = mid
    seam_before = {order[(k + 1) % n]: seam_after[i] - (360 if k == n - 1 else 0) for k, i in enumerate(order)}
    for vi, (c, f) in enumerate(views):
        rgb, a = loaded[vi]
        h, w = a.shape
        if o.el:
            el0, el1 = map(float, o.el.split(','))
        else:
            vspan = o.span * h / w
            el0 = -o.horizon * vspan; el1 = el0 + vspan
        rel = (az - c + 540) % 360 - 180  # -180..180 from the view centre
        inside = np.abs(rel) <= o.span / 2
        u = (rel / o.span + 0.5) * (w - 1)
        vv = (el1 - el) / (el1 - el0) * (h - 1)
        # ramp: full in the middle, 0 at the edges over `overlap` degrees
        # the seam sits half way between neighbouring centres; the ramp straddles it
        # distance (deg) inside this view's own sector, from its nearer seam: + inside, - past it
        d_in = np.minimum(rel - (seam_before[vi] - c), (seam_after[vi] - c) - rel)
        wt = np.clip((d_in + overlap / 2) / overlap, 0, 1)
        wt = wt * wt * (3 - 2 * wt)
        cols = np.where(inside)[0]
        uu = np.clip(u[cols], 0, w - 1)
        rr = np.clip(vv, 0, h - 1)
        # bilinear sample
        x0 = np.floor(uu).astype(int); x1 = np.minimum(x0 + 1, w - 1); fx = (uu - x0)[None, :]
        y0 = np.floor(rr).astype(int); y1 = np.minimum(y0 + 1, h - 1); fy = (rr - y0)[:, None]
        def samp(img):
            if img.ndim == 3:
                fx3, fy3 = fx[..., None], fy[..., None]
                return (img[y0][:, x0] * (1 - fx3) + img[y0][:, x1] * fx3) * (1 - fy3) + (img[y1][:, x0] * (1 - fx3) + img[y1][:, x1] * fx3) * fy3
            return (img[y0][:, x0] * (1 - fx) + img[y0][:, x1] * fx) * (1 - fy) + (img[y1][:, x0] * (1 - fx) + img[y1][:, x1] * fx) * fy
        sc, sa = samp(rgb), samp(a)
        ww = wt[cols]
        acc_c[:, cols] += sc * (sa * ww[None, :])[..., None]
        acc_a[:, cols] += sa * ww[None, :]
        acc_w[cols] += ww
    alpha = acc_a / np.maximum(acc_w, 1e-6)[None, :]
    col = acc_c / np.maximum(acc_a, 1e-6)[..., None]
    out = np.dstack([np.clip(col, 0, 255), np.clip(alpha * 255, 0, 255)]).astype(np.uint8)
    strip = Image.fromarray(out, 'RGBA')
    os.makedirs(o.out, exist_ok=True)
    tw = W // 4
    for i in range(4):
        tile = strip.crop((i * tw, 0, (i + 1) * tw, H))
        for suf, tw2 in (('', 2048), ('_md', 1536), ('_lo', 1024)):
            t = tile.resize((tw2, int(round(H * tw2 / tw / 4)) * 4), Image.LANCZOS)
            t.save(os.path.join(o.out, f'pano_{i}{suf}.webp'), quality=86, method=6)
    if o.preview:
        bg = Image.new('RGBA', strip.size, (122, 167, 228, 255))
        Image.alpha_composite(bg, strip).convert('RGB').resize((W // 4, H // 4)).save(o.preview)
    print('band', W, 'x', H, 'el', b0, b1)


if __name__ == '__main__':
    main()
