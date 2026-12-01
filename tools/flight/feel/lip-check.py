# Scores the frames from lip-check.mjs against FEEL 2.3: lip edge contrast (25%), nothing blank
# under the lip (no 120 px window with under 6% luminance spread), rider's shins vs the surface (40%).
import json, sys, os
from PIL import Image
d = sys.argv[1]
meta = json.load(open(os.path.join(d, 'lip.json')))['meta']
L = lambda p: 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]
ok = True
for m in meta:
    im = Image.open(os.path.join(d, m['tag'] + '.png')).convert('RGB'); px = im.load(); W, H = im.size
    nr = Image.open(os.path.join(d, m['tag'] + '-norider.png')).convert('RGB').load()
    line = m['lipLine']
    def lipY(x):
        for a, b in zip(line, line[1:]):
            if min(a[0], b[0]) <= x <= max(a[0], b[0]) and a[0] != b[0]:
                return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
        return None
    # (the edge is scored on the frame without the rider: the rider standing over the lip is not
    # the edge; a column through a mast or a rival may miss, at most 5% of them)
    ep = nr
    worst = 1.0; cols = 0; miss = 0
    for x in range(int(W * 0.1), int(W * 0.9), 6):
        y = lipY(x)
        if y is None: continue
        y = int(round(y))
        # (the painted band is 1.2 m deep: the 6 px under the line are the band itself)
        up = [L(ep[x, yy]) for yy in range(max(0, y - 8), max(0, y - 2))]
        dn = [L(ep[x, yy]) for yy in range(min(H - 1, y + 1), min(H - 1, y + 7))]
        if not up or not dn: continue
        a, b = sum(up) / len(up), sum(dn) / len(dn)
        r = abs(a - b) / max(a, b, 1)
        cols += 1
        if r < 0.25: miss += 1
        else: worst = min(worst, r)
    # blank windows under the lip: 120x120 windows stepped by 40 px, below the line and above the rider's feet
    yl = max(p[1] for p in line)
    blank = 0
    for y0 in range(int(yl) + 4, H - 120, 40):
        for x0 in range(0, W - 120, 40):
            vals = sorted(L(px[x, y]) for x in range(x0, x0 + 120, 6) for y in range(y0, y0 + 120, 6))
            lo, hi = vals[len(vals) // 20], vals[-len(vals) // 20 - 1]
            if (hi - lo) / max(hi, 1) < 0.06: blank += 1
    # shins: rider pixels vs the same pixels without the rider
    (sx0, sy0), (sx1, sy1) = m['shin']
    diffs = []
    for k in range(5):
        f = k / 4; x = int(sx0 + (sx1 - sx0) * f); y = int(sy0 + (sy1 - sy0) * f)
        if 0 <= x < W and 0 <= y < H:
            a, b = L(px[x, y]), L(nr[x, y])
            diffs.append(abs(a - b) / max(a, b, 1))
    shin = max(diffs) if diffs else 0
    good = miss <= 0.05 * cols and blank == 0 and shin >= 0.4
    ok &= good
    print(f"{m['tag']:>10} at {m['s']:6.1f} m: lip edge {cols - miss}/{cols} columns 25%+ (worst passing {worst*100:3.0f}%)  blank windows {blank}  shins {shin*100:4.0f}%  {'PASS' if good else 'FAIL'}")
print('ALL PASS' if ok else 'SOME FAIL')
