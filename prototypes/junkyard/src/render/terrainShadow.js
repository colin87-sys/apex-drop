// Glacier look plan PR 6: shadows cast by the terrain itself (kickers, pipe walls, ridges, boxes), baked once at load.
// The sun never moves, so the shadow ceiling S(p) = max over points q toward the sun of (ground(q) - dist(p, q) * tan(elevation)) is one sweep over a
// 3 m grid in sun order, two cells of upwind interpolation: S(p) = max(ground(p), S(upwind) - step * tan(elevation)). The texture stores S - ground
// (0 to 16 m, 8 bits, linear filtering); the snow shader reads it once. Pure compute here (Node tests run it); the DataTexture is made in lookScene.
export const TSHADOW = { CELL: 3, MAX: 16 };

/**
 * @param groundAt (px, pz) => y
 * @param rect { x0, z0, x1, z1 } in park axes
 * @param sun [x, y, z] unit, toward the sun, park axes (pz = -world z)
 * @returns { data: Uint8Array (nx * nz, row j = pz z0 + j * cell, column i = px x0 + i * cell), nx, nz, cell, rect }
 */
export function computeTerrainShadow(groundAt, rect, sun, cell = TSHADOW.CELL) {
  const nx = Math.ceil((rect.x1 - rect.x0) / cell), nz = Math.ceil((rect.z1 - rect.z0) / cell);
  const G = new Float32Array(nx * nz), S = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) G[j * nx + i] = groundAt(rect.x0 + (i + 0.5) * cell, rect.z0 + (j + 0.5) * cell);
  const hl = Math.hypot(sun[0], sun[2]), hx = sun[0] / hl, hz = sun[2] / hl, tanE = sun[1] / hl;
  const dz = Math.sign(hz) || 1, drop = (cell / Math.abs(hz)) * tanE, shiftCells = (cell / Math.abs(hz)) * hx / cell; // upwind: one row toward the sun, shifted sideways
  const jStart = dz > 0 ? nz - 1 : 0, jEnd = dz > 0 ? -1 : nz;
  for (let j = jStart; j !== jEnd; j -= dz) {
    const ju = j + dz;
    for (let i = 0; i < nx; i++) {
      let s = G[j * nx + i];
      if (ju >= 0 && ju < nz) {
        const fx = Math.min(nx - 1, Math.max(0, i + shiftCells)), i0 = Math.floor(fx), i1 = Math.min(nx - 1, i0 + 1), t = fx - i0;
        const up = S[ju * nx + i0] * (1 - t) + S[ju * nx + i1] * t - drop;
        if (up > s) s = up;
      }
      S[j * nx + i] = s;
    }
  }
  // the margin, blurred with a 3 x 3 box (twice the cell width of softness): the shadow edge of a vertical wall would otherwise show the grid as stair steps
  const M = new Float32Array(nx * nz); for (let k = 0; k < M.length; k++) M[k] = Math.min(TSHADOW.MAX, Math.max(0, S[k] - G[k]));
  const data = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let a = 0, c = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const jj = j + dj, ii = i + di; if (jj >= 0 && jj < nz && ii >= 0 && ii < nx) { a += M[jj * nx + ii]; c++; } }
    data[j * nx + i] = Math.round(Math.min(1, a / c / TSHADOW.MAX) * 255);
  }
  return { data, nx, nz, cell, rect };
}
