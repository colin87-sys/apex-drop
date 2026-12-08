# THREE LINES: the rigid block moves of PLAN 3.2. A block (one line's terrain crop with its features) may only be turned by a quarter turn about the
# vertical (never mirrored), moved sideways by whole terrain cells and moved up or down by one constant. World lattice points (multiples of 0.9765625 m,
# the one Shredders terrain grid) land on composite lattice points, so heightmap samples are copied, never resampled.
#
# Turn k (0..3) = k x 90 degrees CLOCKWISE seen from above (x east, z north): a heading h becomes h + 90 k. In Unity's left-handed frame that is
# Quaternion.Euler(0, 90 k, 0): (x, z) -> (x cos + z sin, -x sin + z cos). Its determinant is +1 (no mirror).
import numpy as np
from packs import SP

ROT = {0: np.array([[1, 0], [0, 1]]), 1: np.array([[0, 1], [-1, 0]]), 2: np.array([[-1, 0], [0, -1]]), 3: np.array([[0, -1], [1, 0]])}


class Block:
    """p' = R p + t (xz), y' = y + dy. t is a whole number of cells; dy is a whole number of composite height units times the composite scale."""

    def __init__(self, k, t_cells, dy):
        self.k = k % 4
        self.R = ROT[self.k]
        self.tc = (int(t_cells[0]), int(t_cells[1]))
        self.t = np.array(self.tc, float) * SP
        self.dy = float(dy)

    @staticmethod
    def place(k, world_xz, target_xz, dy=0.0):
        """The block of turn k that puts world point `world_xz` on the lattice point nearest `target_xz`."""
        R = ROT[k % 4]
        rp = R @ np.asarray(world_xz, float)
        tc = np.round((np.asarray(target_xz, float) - rp) / SP).astype(int)
        return Block(k, tc, dy)

    def xz(self, x, z):
        x, z = np.asarray(x, float), np.asarray(z, float)
        return self.R[0, 0] * x + self.R[0, 1] * z + self.t[0], self.R[1, 0] * x + self.R[1, 1] * z + self.t[1]

    def inv_xz(self, X, Z):
        X, Z = np.asarray(X, float) - self.t[0], np.asarray(Z, float) - self.t[1]
        Ri = self.R.T
        return Ri[0, 0] * X + Ri[0, 1] * Z, Ri[1, 0] * X + Ri[1, 1] * Z

    def pts(self, P):
        P = np.asarray(P, float)
        x, z = self.xz(P[:, 0], P[:, 2])
        return np.c_[x, P[:, 1] + self.dy, z]

    def heading(self, h):
        return (h + 90 * self.k) % 360

    def matrix4(self):
        """The 4 x 4 (row-major) block transform in Unity's xyz: rotation about y, then the move."""
        c, s = self.R[0, 0], self.R[0, 1]
        return np.array([[c, 0, s, self.t[0]], [0, 1, 0, self.dy], [-s, 0, c, self.t[1]], [0, 0, 0, 1]], float)

    def apply_matrix(self, wm):
        """A world matrix (16, row-major) through the block: B @ M."""
        return (self.matrix4() @ np.asarray(wm, float).reshape(4, 4)).reshape(-1)

    def lattice_ij(self, i, j):
        """Composite lattice index (I, J) of world lattice index (i, j) (world x = i SP, z = j SP; LAT_X0, LAT_Z0 are themselves lattice points)."""
        I = self.R[0, 0] * i + self.R[0, 1] * j + self.tc[0]
        J = self.R[1, 0] * i + self.R[1, 1] * j + self.tc[1]
        return I, J

    def diag(self):
        """Unity's terrain collider splits every cell along (i, j)-(i+1, j+1) ('a'). A quarter turn swaps it to the other diagonal ('b'); a half turn keeps it."""
        return 'a' if self.k % 2 == 0 else 'b'

    def as_dict(self):
        return dict(turn_cw_deg=90 * self.k, t_cells=list(self.tc), t_m=[float(v) for v in self.t], dy_m=self.dy, diag=self.diag())
