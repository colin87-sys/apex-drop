"""Side-by-side + silhouette comparison of a toy rider against a 4-view concept sheet.

  python3 tools/models/toy/sheet_compare.py SHEET.png OUT.png --parts toy_head_x,toy_top_x,toy_bottom_x,toy_feet_x [--port 4173] [--q "expr=happy"]

Renders the parts with tools/preview/toy.html?sheet=1 (front, side, back, three-quarter), finds each
figure on both images, scales ours to the sheet figure's height and writes:
  row 1: the sheet   row 2: our render   row 3: silhouette overlay (red = sheet only, blue = ours only)
and prints per-view silhouette IoU plus width/height ratios as JSON.
Needs the dev server (npm run dev -- --port 4173) and NODE_PATH=$(npm root -g) for playwright.
"""
import sys, os, json, argparse, subprocess, tempfile
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))


def mask_of(img, thr=60):
    a = np.asarray(img.convert('RGB')).astype(np.int16)
    bg = a[2:12, 2:12].reshape(-1, 3).mean(0)
    return np.abs(a - bg).sum(-1) > thr


def figures(m, min_w=20):
    cols = m.sum(0) > 2
    segs, s = [], None
    for x, c in enumerate(list(cols) + [False]):
        if c and s is None:
            s = x
        if not c and s is not None:
            if x - s > min_w:
                segs.append((s, x))
            s = None
    out = []
    for x0, x1 in segs:
        rows = np.where(m[:, x0:x1].sum(1) > 0)[0]
        out.append((x0, int(rows[0]), x1, int(rows[-1]) + 1))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet')
    ap.add_argument('out')
    ap.add_argument('--parts', required=True)
    ap.add_argument('--port', default='4173')
    ap.add_argument('--q', default='')
    ap.add_argument('--skip', default='', help='comma list of sheet figure indices to ignore (e.g. 3 = the top view on boot sheets)')
    ap.add_argument('--boot', action='store_true', help='boot sheet: render one boot, skip the top view')
    a = ap.parse_args()
    sheet = Image.open(a.sheet).convert('RGB')
    W, H = sheet.size
    tmp = tempfile.mktemp(suffix='.png')
    if a.boot:
        a.skip = a.skip or '3'
        a.q = 'onefoot=1&spacing=0.5&yaws=3.14159,4.712,0,2.5' + (('&' + a.q) if a.q else '')
    query = f'sheet=1&parts={a.parts}' + (('&' + a.q) if a.q else '')
    env = dict(os.environ)
    if 'NODE_PATH' not in env:
        env['NODE_PATH'] = subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip()
    r = subprocess.run(['node', os.path.join(HERE, 'toyshot.cjs'), tmp, query, str(W), str(H), a.port], capture_output=True, text=True, env=env, timeout=180)
    if not os.path.exists(tmp):
        print(r.stdout, r.stderr)
        sys.exit(1)
    ours = Image.open(tmp).convert('RGB')
    ms, mo = mask_of(sheet), mask_of(ours)
    fs, fo = figures(ms), figures(mo)
    skip = {int(i) for i in a.skip.split(',') if i.strip()}
    fs = [f for i, f in enumerate(fs) if i not in skip]
    n = min(len(fs), len(fo), 4)
    overlay = Image.new('RGB', (W, H), (255, 255, 255))
    ours_fit = Image.new('RGB', (W, H), tuple(int(c) for c in np.asarray(ours)[5, 5]))
    ov = np.full((H, W, 3), 255, np.uint8)
    stats = []
    for i in range(n):
        sx0, sy0, sx1, sy1 = fs[i]
        ox0, oy0, ox1, oy1 = fo[i]
        k = (sy1 - sy0) / (oy1 - oy0)
        crop = ours.crop((ox0, oy0, ox1, oy1))
        cw, ch = max(1, round((ox1 - ox0) * k)), sy1 - sy0
        crop = crop.resize((cw, ch), Image.LANCZOS)
        cx = (sx0 + sx1) // 2 - cw // 2
        ours_fit.paste(crop, (cx, sy0))
        mcrop = np.asarray(Image.fromarray(mo[oy0:oy1, ox0:ox1].astype(np.uint8) * 255).resize((cw, ch), Image.NEAREST)) > 127
        mo_fit = np.zeros((H, W), bool)
        x0c, x1c = max(0, cx), min(W, cx + cw)
        mo_fit[sy0:sy1, x0c:x1c] = mcrop[:, x0c - cx:x1c - cx]
        sm = np.zeros((H, W), bool)
        sm[sy0:sy1, sx0:sx1] = ms[sy0:sy1, sx0:sx1]
        both, s_only, o_only = sm & mo_fit, sm & ~mo_fit, mo_fit & ~sm
        ov[both] = (90, 90, 90)
        ov[s_only] = (230, 40, 40)
        ov[o_only] = (40, 90, 230)
        iou = both.sum() / max(1, (sm | mo_fit).sum())
        stats.append({'view': ['front', 'side', 'back', 'threeq'][i], 'iou': round(float(iou), 3),
                      'sheet_w_over_h': round((sx1 - sx0) / (sy1 - sy0), 3), 'ours_w_over_h': round((ox1 - ox0) / (oy1 - oy0), 3)})
    out = Image.new('RGB', (W, H * 3), (255, 255, 255))
    out.paste(sheet, (0, 0))
    out.paste(ours_fit, (0, H))
    out.paste(Image.fromarray(ov), (0, 2 * H))
    d = ImageDraw.Draw(out)
    for i, s in enumerate(stats):
        d.text((fs[i][0] + 4, 2 * H + 8), f"IoU {s['iou']:.2f}", fill=(0, 0, 0))
    out = out.resize((W * 2 // 3, H * 2))
    out.save(a.out)
    # 64 px silhouettes (how the rider reads at distance): sheet row above ours, black on white
    sil = Image.new('L', (n * 80 + 16, 2 * 72 + 8), 255)
    for i in range(n):
        for row, (m, f) in enumerate(((ms, fs[i]), (mo, fo[i]))):
            x0, y0, x1, y1 = f
            crop = Image.fromarray((~m[y0:y1, x0:x1]).astype(np.uint8) * 255)
            w64 = max(1, round((x1 - x0) * 64 / (y1 - y0)))
            crop = crop.resize((w64, 64), Image.LANCZOS)
            sil.paste(crop, (8 + i * 80 + (72 - w64) // 2, 4 + row * 76))
    sil_path = os.path.splitext(a.out)[0] + '_sil64.png'
    sil.save(sil_path)
    os.remove(tmp)
    print(json.dumps({'views': stats, 'mean_iou': round(float(np.mean([s['iou'] for s in stats])) if stats else 0, 3), 'out': a.out, 'sil64': sil_path}))


if __name__ == '__main__':
    main()
