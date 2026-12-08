# THREE LINES, PLAN 9.3: the ORIGINAL picture of a feature, from the pack data alone, for the side-by-side picture check against the prototype's still.
# The pose comes from tools/threelines/shots.mjs (it writes <dir>/cams.json: name, eye, look, fov in the MAP frame). The pose is taken back through the
# line's block (inverse quarter turn and move, minus the whole-unit height shift) into the pack's own Shredders world, and the pack is drawn there:
#   terrain  the pack's own height crop (ray-marched, bilinear), not our composite
#   meshes   the pack's own baked WORLD meshes (Peak Park extra/meshes_world and line/, Petrov combined_split/world, Maple Acres placements' render meshes
#            through their recorded world matrices), not our spec's matrices; z-buffered triangles, flat shaded
#   rails    the pack's rails_R3.json capsule chains as tubes
# So the two pictures share nothing but the camera: a wrong block move, matrix or height shows as a shifted or missing object.
# This extends maple-lower/video-check/render.py (same idea: ray-marched ride surface plus every placed mesh and rail) to the three packs.
#   python3 -I tools/threelines/render_original.py <dir with cams.json> [names...]
import sys, os, json, glob, re, math
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import packs, meshio
from compose import blocks_for, SCALE

W, H = 960, 540
# not drawn: paint decals, and the terrain molders (Landing 0x, moldings), which shape the heightmap and are not seen in the game
SKIP = re.compile(r'Paint|paint|Impost|stamp|Stamp|MOLD|Landing_0|molding|Molder', re.I)
LINE_OF = {'PEAK': 'peak', 'MAPLE': 'maple', 'PETROV': 'petrov'}
_P = packs.all_packs()
BLOCKS = dict(zip([p['id'] for p in _P], blocks_for(_P)))
TERR = {p['id']: p['terrain'] for p in _P}


def world_meshes(line):
    """[(name, V world (n, 3), F)] of the pack, cached."""
    cache = f'/tmp/tl_orig_{line}.npz'
    if os.path.exists(cache):
        z = np.load(cache, allow_pickle=True)
        return list(z['m'])
    out = []
    if line == 'peak':
        r = f'{packs.ROOT}/peakpark_top'
        files = glob.glob(f'{r}/extra/meshes_world/*.obj') + glob.glob(f'{r}/line/**/*.obj', recursive=True)
        for fn in files:
            for g, (V, F) in meshio.read_obj(fn).items():
                if not SKIP.search(g) and len(F): out.append((os.path.basename(fn) + ':' + g, V, F))
    elif line == 'petrov':
        r = f'{packs.ROOT}/petrov/petrov_datapack'
        have = set()
        for fn in glob.glob(f'{r}/combined_split/world/**/*.obj', recursive=True):
            have.update(int(x) for x in re.findall(r'__go(\d+)', fn))
            for g, (V, F) in meshio.read_obj(fn).items():
                if not SKIP.search(g) and len(F): out.append((os.path.basename(fn) + ':' + g, V, F))
        # placements the pack has no world copy of (the neighbour kickers): their visual through the scene's own Transform chain (petrov/scene_extract)
        X = f'{packs.ROOT}/petrov/scene_extract'
        if os.path.exists(f'{X}/placements.json'):
            Vv, Fv = meshio.one_mesh(f'{r}/meshes/ParkKickFeature08__shared_844.obj')
            for go, ents in json.load(open(f'{X}/placements.json')).items():
                E = {e['name']: e for e in ents}
                if int(go) in have or 'ParkKickFeature03' not in E: continue
                out.append((f'scene:go{go}:ParkKickFeature03', meshio.apply(np.array(E['ParkKickFeature03']['wm'], float).reshape(4, 4), Vv), Fv))
    else:
        r = f'{packs.ROOT}/maple/maple_lower_datapack'
        for q in json.load(open(f'{r}/placements_lower_area.json')):
            for m in q.get('meshes', []):
                if m.get('role') != 'render' or not m.get('file') or not m.get('active', True) or SKIP.search(m.get('name') or ''): continue
                V, F = meshio.one_mesh(f'{r}/{m["file"]}')
                if len(F): out.append((f'cat{q["cat_index"]}:{m.get("name")}', meshio.apply(np.array(m['world_matrix'], float).reshape(4, 4), V), F))
    np.savez(cache, m=np.array(out, dtype=object))
    return out


def rails(line):
    r = {'peak': 'peakpark_top/extra', 'maple': 'maple/maple_lower_datapack', 'petrov': 'petrov/petrov_datapack'}[line]
    out = []
    for q in json.load(open(f'{packs.ROOT}/{r}/rails_R3.json')):
        for ch in q['chains']:
            for s in ch['segments']:
                if s.get('active', True) and not s.get('trigger'): out.append((np.array(s['start'], float), np.array(s['end'], float), float(s['radius'])))
    return out


def to_source(line, p):
    """A map-frame point [px, py, pz] in the pack's world (inverse of the block move; map py = source y + units * SCALE)."""
    B = BLOCKS[line]
    x, z = B.inv_xz(p[0], p[2])
    return np.array([float(x), p[1] - B.units * SCALE, float(z)])


def tube(a, b, r, n=8):
    d = b - a; L = np.linalg.norm(d); d = d / L
    u = np.cross(d, [0, 1, 0]); u = u / (np.linalg.norm(u) + 1e-9) if np.linalg.norm(u) > 1e-6 else np.array([1., 0, 0]); v = np.cross(d, u)
    ang = np.linspace(0, 2 * np.pi, n, endpoint=False)
    ring = np.cos(ang)[:, None] * u + np.sin(ang)[:, None] * v
    V = np.vstack([a + r * ring, b + r * ring])
    F = [[i, (i + 1) % n, n + i] for i in range(n)] + [[(i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    return V, np.array(F)


def render(line, eye, look, fov, out):
    T = TERR[line]
    o = to_source(line, eye); la = to_source(line, look)
    f = la - o; f /= np.linalg.norm(f)
    rgt = np.cross([0, 1, 0], f); rgt /= np.linalg.norm(rgt)  # left-handed: x east, z north, looking along f, right is up x f
    up = np.cross(f, rgt)
    fl = (H / 2) / math.tan(math.radians(fov) / 2)
    u, v = np.meshgrid(np.arange(W) - W / 2 + 0.5, H / 2 - np.arange(H) - 0.5)
    d = f * fl + rgt * u[..., None] + up * v[..., None]
    dn = d / np.linalg.norm(d, axis=2, keepdims=True)
    D = dn.reshape(-1, 3); N = len(D)
    t = np.full(N, 0.2); hit = np.zeros(N, bool); dep = np.full(N, np.inf)
    for _ in range(900):
        a = np.nonzero(~hit)[0]
        if not len(a): break
        p = o + D[a] * t[a, None]
        below = p[:, 1] < T.y(p[:, 0], p[:, 2])
        hi = a[below]
        # refine: half a step back
        dep[hi] = t[hi] - 0.5 * np.maximum(0.05, t[hi] * 0.004)
        hit[hi] = True
        lo = a[~below]
        t[lo] += np.maximum(0.05, t[lo] * 0.004)
        far = lo[t[lo] > 700]; hit[far] = True
    zb = (dep * (D @ f)).reshape(H, W)  # camera z
    img = np.zeros((H, W, 3))
    img[:] = [150, 190, 235]
    g = np.isfinite(zb)
    P = o + D[g.reshape(-1)] * dep[g.reshape(-1), None]
    e = 0.5
    nx = -(T.y(P[:, 0] + e, P[:, 2]) - T.y(P[:, 0] - e, P[:, 2])) / (2 * e)
    nz = -(T.y(P[:, 0], P[:, 2] + e) - T.y(P[:, 0], P[:, 2] - e)) / (2 * e)
    n = np.stack([nx, np.ones_like(nx), nz], 1); n /= np.linalg.norm(n, axis=1, keepdims=True)
    sun = np.array([0.4, 0.7, -0.6]); sun /= np.linalg.norm(sun)
    lam = np.clip(n @ sun, 0, 1) * 0.55 + 0.45
    # contour lines every 1 m of height help read the ground shape
    cl = (np.abs(((P[:, 1] + 0.5) % 1.0) - 0.5) < 0.03 * np.maximum(1, dep[g.reshape(-1)] / 30))
    base = np.where(cl[:, None], [205, 210, 222], [245, 247, 252]).astype(float)
    img[g] = base * lam[:, None]

    def raster(V, F, col):
        q = V - o
        zc = q @ f; X = W / 2 + fl * (q @ rgt) / np.maximum(zc, 1e-3) - 0.5; Y = H / 2 - fl * (q @ up) / np.maximum(zc, 1e-3) - 0.5
        # cull (vectorised): behind the camera, off the screen
        Z3, X3, Y3 = zc[F], X[F], Y[F]
        keep = (Z3.min(1) >= 0.3) & (X3.max(1) >= 0) & (X3.min(1) < W) & (Y3.max(1) >= 0) & (Y3.min(1) < H)
        for tri in F[keep]:
            z3 = zc[tri]
            if (z3 < 0.3).any(): continue
            x3, y3 = X[tri], Y[tri]
            x0, x1 = int(max(0, np.floor(x3.min()))), int(min(W - 1, np.ceil(x3.max())))
            y0, y1 = int(max(0, np.floor(y3.min()))), int(min(H - 1, np.ceil(y3.max())))
            if x0 > x1 or y0 > y1: continue
            den = (y3[1] - y3[2]) * (x3[0] - x3[2]) + (x3[2] - x3[1]) * (y3[0] - y3[2])
            if abs(den) < 1e-9: continue
            yy, xx = np.mgrid[y0:y1 + 1, x0:x1 + 1]
            w0 = ((y3[1] - y3[2]) * (xx - x3[2]) + (x3[2] - x3[1]) * (yy - y3[2])) / den
            w1 = ((y3[2] - y3[0]) * (xx - x3[2]) + (x3[0] - x3[2]) * (yy - y3[2])) / den
            w2 = 1 - w0 - w1
            m = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
            if not m.any(): continue
            iz = w0 / z3[0] + w1 / z3[1] + w2 / z3[2]
            zz = 1 / iz
            ys, xs = yy[m], xx[m]; zs = zz[m]
            ok = zs < zb[ys, xs] + 0.02
            if not ok.any(): continue
            A, B, C = V[tri]
            nrm = np.cross(B - A, C - A); nrm /= np.linalg.norm(nrm) + 1e-12
            sh = abs(nrm @ sun) * 0.55 + 0.45
            zb[ys[ok], xs[ok]] = zs[ok]; img[ys[ok], xs[ok]] = np.array(col) * sh

    cnt = 0
    for name, V, F in world_meshes(line):
        c = V.mean(0)
        if np.linalg.norm(c - o) > 130: continue
        if ((V - o) @ f).max() < 0.3: continue
        col = [70, 110, 235] if re.search('Takeoff|Kick|QP|Jump', name) else [200, 60, 60] if re.search('Rail|rail|Pipe|Tanker', name) else [150, 120, 90]
        raster(V, F, col); cnt += 1
    for a, b, r in rails(line):
        if np.linalg.norm((a + b) / 2 - o) > 130: continue
        V, F = tube(a, b, max(r, 0.03)); raster(V, F, [235, 30, 30])
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    im.save(out)
    return cnt


def main(d, names):
    C = json.load(open(f'{d}/cams.json'))
    for c in C:
        if names and c['name'] not in names: continue
        line = LINE_OF.get(c['name'].split('-')[0])
        if not line: continue
        n = render(line, np.array(c['eye'], float), np.array(c['look'], float), c['fov'], f'{d}/{c["name"]}__orig.png')
        print(c['name'], 'meshes', n)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
