# THREE LINES, PR 0: the overview picture: hillshade of the composite heightfield, the cores (white outline), the feather edge (grey), filler slope
# over 40 degrees (red), the three line paths (Peak Park orange, Maple Acres green, Petrov blue) and the hub. North is up.
#   python3 -I tools/threelines/overview.py <out dir>   reads composite.npz / composite.json, writes overview.png
import sys, json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
import packs
from compose import blocks_for, SCALE

COL = {'peak': (255, 140, 30), 'maple': (60, 220, 90), 'petrov': (40, 150, 255)}


def main(outdir, scale=1):
    c = np.load(f'{outdir}/composite.npz'); meta = json.load(open(f'{outdir}/composite.json'))
    H = (c['H'].astype(float) + meta['base_units']) * SCALE
    sp = meta['spacing']
    gy, gx = np.gradient(H, sp)
    slope = np.degrees(np.arctan(np.hypot(gx, gy)))
    # hillshade, light from the north-west
    az, alt = np.radians(315), np.radians(45)
    asp = np.arctan2(-gx, gy)
    sl = np.arctan(np.hypot(gx, gy))
    hs = np.sin(alt) * np.cos(sl) + np.cos(alt) * np.sin(sl) * np.cos(az - asp)
    g = np.clip(hs * 200 + 40, 0, 255)
    img = np.dstack([g, g, g]).astype(np.uint8)
    core = c['core']; W = c['W']
    anycore = core.any(0)
    feather = (W.sum(0) > 0.01) & ~anycore
    img[feather] = (img[feather] * 0.75 + np.array([90, 90, 140]) * 0.25).astype(np.uint8)
    steep = (slope > 40) & ~anycore
    img[steep] = (img[steep] * 0.4 + np.array([255, 40, 40]) * 0.6).astype(np.uint8)
    edge = anycore & ~ndimage.binary_erosion(anycore)
    img[edge] = 255
    img = img[::-1]  # row 0 south -> north up
    im = Image.fromarray(img)
    d = ImageDraw.Draw(im)
    nz = H.shape[0]
    P_all = packs.all_packs(); B_all = blocks_for(P_all)
    to = lambda x, z: ((x - meta['x0']) / sp, nz - 1 - (z - meta['z0']) / sp)
    for P, B in zip(P_all, B_all):
        p = B.pts(P['path'])
        d.line([to(q[0], q[2]) for q in p], fill=COL[P['id']], width=3)
        d.text(to(p[-1][0], p[-1][2]), P['name'], fill=COL[P['id']])
    cx, cz = to(0, 0)
    d.ellipse([cx - 12 / sp, cz - 12 / sp, cx + 12 / sp, cz + 12 / sp], outline=(255, 255, 0), width=2)
    d.ellipse([cx - 60 / sp, cz - 60 / sp, cx + 60 / sp, cz + 60 / sp], outline=(255, 255, 0), width=1)
    d.text((10, 10), f"THREE LINES composite {meta['size_m'][0]} x {meta['size_m'][1]} m, north up. White: cores (exact source ground). Blue tint: feather. Red: filler steeper than 40 deg.", fill=(255, 255, 255))
    im.save(f'{outdir}/overview.png')
    print('overview', im.size)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
