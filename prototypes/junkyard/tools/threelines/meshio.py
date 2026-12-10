# THREE LINES: small mesh helpers for the pack OBJ files (raw Unity coordinates, x not mirrored, as every pack states) and a vertical ray cast.
import numpy as np

_cache = {}


def read_obj(path):
    """{group: (V float64 n x 3, F int n x 3)} (faces fanned to triangles, indices local to the group). A file with no group is one group ''."""
    if path in _cache:
        return _cache[path]
    V, groups, order, cur = [], {}, [], ''
    gstart = {'': 0}
    for line in open(path):
        if line.startswith(('o ', 'g ')):
            cur = line.split(maxsplit=1)[1].strip(); groups.setdefault(cur, []); order.append(cur); gstart[cur] = len(V)
        elif line.startswith('v '):
            V.append([float(t) for t in line.split()[1:4]])
        elif line.startswith('f '):
            idx = [int(t.split('/')[0]) for t in line.split()[1:]]
            idx = [i - 1 if i > 0 else len(V) + i for i in idx]
            for k in range(1, len(idx) - 1):
                groups.setdefault(cur, []).append([idx[0], idx[k], idx[k + 1]])
    V = np.asarray(V, float)
    out = {}
    for g, F in groups.items():
        if not F:
            continue
        F = np.asarray(F, int)
        used = np.unique(F)
        remap = -np.ones(len(V), int); remap[used] = np.arange(len(used))
        out[g] = (V[used], remap[F])
    _cache[path] = out
    return out


def one_mesh(path):
    g = read_obj(path)
    V = np.vstack([v for v, _ in g.values()]); F = []
    off = 0
    for v, f in g.values():
        F.append(f + off); off += len(v)
    return V, np.vstack(F)


def apply(M, V):
    M = np.asarray(M, float).reshape(4, 4)
    return V @ M[:3, :3].T + M[:3, 3]


def fit_affine(L, W):
    """The 3 x 4 affine map taking local L to world W (least squares) and the largest residual."""
    A = np.c_[L, np.ones(len(L))]
    M, *_ = np.linalg.lstsq(A, W, rcond=None)
    return np.r_[M.T, [[0, 0, 0, 1]]], float(np.abs(A @ M - W).max())


def q2m(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def trs(pos, quat, scale):
    M = np.eye(4); M[:3, :3] = q2m(quat) @ np.diag(scale); M[:3, 3] = pos
    return M


def top_at(V, F, x, z):
    """Highest triangle y at (x, z) (NaN: none). Vectorised over the triangles."""
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    d = (b[:, 2] - c[:, 2]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 2] - c[:, 2])
    ok = np.abs(d) > 1e-12
    d = np.where(ok, d, 1)
    l1 = ((b[:, 2] - c[:, 2]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (z - c[:, 2])) / d
    l2 = ((c[:, 2] - a[:, 2]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (z - c[:, 2])) / d
    l3 = 1 - l1 - l2
    inside = ok & (l1 >= -1e-9) & (l2 >= -1e-9) & (l3 >= -1e-9)
    if not inside.any():
        return np.nan
    y = l1 * a[:, 1] + l2 * b[:, 1] + l3 * c[:, 1]
    return float(y[inside].max())
