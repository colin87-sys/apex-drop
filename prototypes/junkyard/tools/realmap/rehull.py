# FROZEN WOOD F2/F4: re-triangulate the '#cooked' hulls of data/meshes.js as the convex hull of their cooked vertices (what tools/realmap/build_data.py now writes), without
# regenerating the other data files:  python3 -I tools/realmap/rehull.py src/park/layout/frozenwood/data/meshes.js
# PhysX hull polygons are not planar to a few centimetres, so a fan triangulation of a polygon cuts the hull (BLDG-OUT-04's top stood 0.23 m low).
import sys, re, json, zlib, base64, hashlib
import numpy as np
from scipy.spatial import ConvexHull
path = sys.argv[1]
src = open(path).read()
m = re.search(r'export const MESHES = (\{.*\});\nexport const PATCHES', src, re.S)
meshes = json.loads(m.group(1))
unz = lambda b: zlib.decompress(base64.b64decode(b))
def pack(arr):
    b = np.ascontiguousarray(arr).astype(arr.dtype.newbyteorder('<')).tobytes()
    return base64.b64encode(zlib.compress(b, 9)).decode(), hashlib.sha256(b).hexdigest()
n = 0
for k, d in meshes.items():
    if not k.endswith('#cooked'): continue
    v = np.frombuffer(unz(d['v']), '<f4').reshape(-1, 3)
    f = ConvexHull(v.astype(np.float64)).simplices.astype(np.uint32 if d['wide'] else np.uint16)
    d['f'], d['sha_f'] = pack(f); d['nt'] = int(f.shape[0]); n += 1
out = src[:m.start(1)] + json.dumps(meshes, separators=(',', ':')) + src[m.end(1):]
open(path, 'w').write(out)
print('re-triangulated', n, 'cooked hulls')
