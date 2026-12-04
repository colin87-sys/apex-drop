// Round 2 N5 (junkyard-proto/v2-natural/FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 6.4, primitive N7 `crag`): where a
// crag of layout.CRAGS stands. Pure: no three.js. render/rocks.js draws from these points, colliders.js boxes the
// solid ones, tests/shelf.test.mjs checks the sightline from them.
//
// A face (no `above`) is draped over the snow across its line: rows from just past the lip (h / 2 - 0.3 m uphill of
// the line) to the foot of the drop (h / 2 + 0.6 m downhill), each point lifted off the snow along its normal. A
// buttress (`above`) stands on its line: its foot on the snow, its top `h` m over the highest snow within REACH m of
// the line (so a buttress beside a lip stands `h` m over the lip, not over the slope at its foot).
import { snowAt, normalAt } from './terrain.js';

export const REACH = 3;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The highest snow within REACH m either side of (x, z) across the direction (dx, dz). */
function highSnow(x, z, dx, dz) {
  let top = -Infinity;
  for (let k = -REACH; k <= REACH; k += 0.5) top = Math.max(top, snowAt(x - dz * k, z + dx * k));
  return top;
}

/**
 * A buttress's stations along a -> b: [{ x, z, y0, y1, nx, nz }] with (nx, nz) the unit across its line. y0 is the
 * snow at the station, y1 its top. Deterministic.
 */
export function buttressStations(c) {
  const [ax, az] = c.a, [bx, bz] = c.b, len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
  const n = c.segs || 6, out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    out.push({ x, z, y0: snowAt(x, z), y1: highSnow(x, z, dx, dz) + c.h, nx: -dz, nz: dx });
  }
  return out;
}

/** The top of a buttress over its line: the highest y1 of its stations. */
export function buttressTop(c) { return Math.max(...buttressStations(c).map((s) => s.y1)); }

/**
 * A face's grid: rows (uphill to downhill) of points [x, y, z] (park axes), `segs` + 1 across, jittered and lifted
 * 0.15 to 0.6 m off the snow (0.05 on the top row, so the lip's edge is not raised).
 */
export function faceGrid(c, rows = 4) {
  const [ax, az] = c.a, [bx, bz] = c.b, n = c.segs || 12, r = rng(Math.round(az * 97 + ax * 13));
  const z0 = (az + bz) / 2 - c.h / 2 + 0.3, z1 = (az + bz) / 2 + c.h / 2 + 0.6;
  const grid = [];
  for (let j = 0; j <= rows; j++) {
    const row = [];
    for (let i = 0; i <= n; i++) {
      const edge = i === 0 || i === n;
      const x = ax + ((bx - ax) * i) / n + (edge ? 0 : (r() - 0.5) * 0.6);
      const z = z0 + ((z1 - z0) * j) / rows + (j === 0 ? 0 : (r() - 0.5) * 0.5);
      const lift = j === 0 ? 0.05 : edge ? 0.05 : 0.15 + r() * 0.45;
      const [nx, ny, nz] = normalAt(x, z);
      row.push([x + nx * lift, snowAt(x, z) + ny * lift, z + nz * lift]);
    }
    grid.push(row);
  }
  return grid;
}
