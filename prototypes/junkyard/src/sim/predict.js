// The air predictor: step a ballistic path at 1/60 s for up to 4 s over the snow and box tops, and return the
// time left, the landing point and what it lands on. Rails join the predictor in step 6.
// Pure: no three.js, no DOM.
import { AIR } from '../config.js';
import { groundAt, snowAt } from '../park/terrain.js';
import { solidAt } from '../park/solids.js';

/**
 * predictAir({ x, y, z, vx, vy, vz }) -> { time, x, y, z, surface, maxAbove }
 * surface is 'snow' or a solid id; time is Infinity if nothing is hit within AIR.PREDICT_MAX (it never is in
 * this park). maxAbove is the greatest height of the path above the ground beneath it.
 */
export function predictAir(s, { dt = AIR.PREDICT_DT, maxTime = AIR.PREDICT_MAX, gravity = AIR.GRAVITY } = {}) {
  let { x, y, z, vx, vy, vz } = s;
  let t = 0, maxAbove = 0;
  while (t < maxTime) {
    const nx = x + vx * dt, nz = z + vz * dt;
    const nvy = vy - gravity * dt;
    const ny = y + (vy + nvy) * 0.5 * dt;
    const g = groundAt(nx, nz);
    if (ny <= g) {
      // refine the touchdown inside the step
      const g0 = groundAt(x, z);
      const a = y - g0, b = ny - g;
      const f = a - b > 1e-6 ? Math.min(1, Math.max(0, a / (a - b))) : 1;
      const lx = x + vx * dt * f, lz = z + vz * dt * f;
      const solid = solidAt(lx, lz);
      const surface = solid && groundAt(lx, lz) > snowAt(lx, lz) + 1e-3 ? solid.id : 'snow';
      return { time: t + dt * f, x: lx, y: groundAt(lx, lz), z: lz, surface, maxAbove };
    }
    maxAbove = Math.max(maxAbove, ny - g);
    x = nx; y = ny; z = nz; vy = nvy; t += dt;
  }
  return { time: Infinity, x, y, z, surface: null, maxAbove };
}
