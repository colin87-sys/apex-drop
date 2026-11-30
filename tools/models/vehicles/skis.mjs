// APEX DROP vehicle — Skis: orange/white/red brush-slash paint, black/orange bindings.
import {
  THREE, V3, TAU, Model, slab, loft, blob, box, cyl, rod, tube, torus, sphere, lathe, extrude,
  xf, mat4, col, mix, shade, tri, frac, hash, smooth, clamp, lerp, circlePts, gridSurface, orientOutward,
} from '../lib/kit.mjs';
import { C } from './palette.mjs';

function skiBinding(m, x, zToe, zHeel) {
  const y = 0.026;
  // Riser plate
  m.add(box(0.062, 0.014, zHeel - zToe + 0.08, 0.005), 'dark', C.black, { at: { p: [x, y + 0.007, (zToe + zHeel) / 2] } });
  // Toe piece: rounded housing with silver jaw and orange accent
  m.add(box(0.07, 0.042, 0.075, 0.016), 'dark', C.black, { at: { p: [x, y + 0.034, zToe - 0.02] } });
  m.add(box(0.074, 0.018, 0.03, 0.006), 'metal', C.steel, { at: { p: [x, y + 0.05, zToe + 0.015] } });
  m.add(box(0.05, 0.012, 0.03, 0.005), 'accent', C.orange, { at: { p: [x, y + 0.058, zToe - 0.035], r: [0.25, 0, 0] } });
  m.add(box(0.026, 0.026, 0.04, 0.006), 'metal', C.steel, { at: { p: [x, y + 0.04, zToe - 0.068], r: [-0.4, 0, 0] } });
  // Heel piece: tall block with lever and brake
  m.add(box(0.072, 0.06, 0.085, 0.016), 'dark', C.black, { at: { p: [x, y + 0.042, zHeel + 0.03] } });
  m.add(box(0.05, 0.02, 0.07, 0.006), 'metal', C.steel, { at: { p: [x, y + 0.078, zHeel + 0.05], r: [0.22, 0, 0] } });
  m.add(box(0.046, 0.014, 0.05, 0.005), 'accent', C.orange, { at: { p: [x, y + 0.064, zHeel + 0.0], r: [0.1, 0, 0] } });
  m.add(box(0.034, 0.03, 0.06, 0.008), 'dark', C.rubber, { at: { p: [x, y + 0.095, zHeel + 0.1], r: [0.55, 0, 0] } });
  // Brake arms
  for (const s of [-1, 1]) {
    m.add(rod([x + s * 0.03, y + 0.01, zHeel - 0.03], [x + s * 0.05, y - 0.01, zHeel + 0.06], 0.006, 6), 'metal', C.steel);
  }
}

export function buildSkis({ rig = false } = {}) {
  const m = new Model(rig ? 'ski_rig' : 'skis');
  // ?anim=2 rig: each ski follows its own boot (edging, daffies, tail crosses) and the toy riders get poles back
  if (rig) {
    m.bones = ['skiL', 'skiR', 'poleL', 'poleR'];
    m.bone = (p) => [[p.x < 0 ? 'skiL' : 'skiR', 1]];
  }
  const L = 0.86;
  for (const x of [-0.135, 0.135]) {
    const hw = (z) => {
      const s = z / L;
      const base = 0.042 + 0.012 * Math.pow(Math.abs(s), 2);
      return base + (s < 0 ? 0.004 * smooth(0.7, 0.95, -s) : 0);
    };
    const yc = (z) => {
      const s = z / L;
      const tip = s < 0 ? Math.pow(smooth(0.72, 1, -s), 1.5) * 0.11 : Math.pow(smooth(0.82, 1, s), 1.5) * 0.06;
      return 0.009 + tip;
    };
    const th = (z) => 0.016 - 0.007 * smooth(0.6, 1, Math.abs(z / L));
    const ski = slab({ z0: -L, z1: L, hw, yc, th, nz: 140, nx: 10, edge: 3, tipR: 0.06 });
    const seed = x > 0 ? 3 : 7;
    m.add(ski, 'white', C.white, {
      at: { p: [x, 0, 0] },
      paint: (c) => {
        const lx = c.p.x - x;
        const s = c.p.z / L;
        if (c.n.y > 0.5) {
          const xn = lx / 0.05;
          const brush = hash(Math.floor(s * 60), seed) * 0.08;
          // orange tips with torn edge
          if (s < -0.6 + brush - 0.05 * tri(xn * 2, 1) || s > 0.7 - brush + 0.05 * tri(xn * 2, 1)) return ['accent', C.orange];
          // diagonal brush slashes in red / maroon / orange
          const d = s * 7 + xn * 0.9;
          const band = frac(d + hash(seed) * 0.5);
          const ragged = 0.08 * hash(Math.floor(s * 90), Math.floor(xn * 3), seed);
          const zone = Math.abs(s + 0.12) < 0.52;
          if (zone && band < 0.16 + ragged) return ['primary', C.red];
          if (zone && band > 0.16 + ragged && band < 0.22 + ragged && Math.abs(s) > 0.15) return ['dark', C.maroon];
          if (!zone && band < 0.22) return ['accent', C.orangeHot];
          if (Math.abs(s - 0.42) < 0.12 && band > 0.6 && band < 0.72) return ['primary', C.red];
          return ['white', C.white];
        }
        if (c.n.y < -0.5) return Math.abs(s) > 0.75 ? ['accent', C.orange] : ['dark', C.black];
        return c.p.y > yc(c.p.z) ? ['accent', C.orange] : ['dark', C.black];
      },
    });
    skiBinding(m, x, -0.19, 0.12);
  }
  if (rig) addPoles(m);
  return m;
}

// ---------------------------------------------------------------------------
// DOWNHILL MTB — front toward -Z, wheels on the ground, pedals under the feet.
// ---------------------------------------------------------------------------

/** Toy ski poles, hanging straight down from the grip at their rest point (VEHICLE_RIGS.ski). */
function addPoles(m) {
  for (const [bone, x] of [['poleL', -0.42], ['poleR', 0.42]]) {
    const g = [x, 0.95, -0.1];
    const at = (dy, r) => ({ at: { p: [g[0], g[1] + dy, g[2]], ...(r ? { r } : {}) }, bone });
    m.add(cyl(0.03, 0.026, 0.15, 12), 'dark', C.black, at(-0.04));
    m.add(cyl(0.034, 0.034, 0.02, 12), 'accent', C.orange, at(0.035));
    m.add(cyl(0.016, 0.011, 0.98, 8), 'primary', C.red, at(-0.56));
    m.add(cyl(0.07, 0.06, 0.016, 14), 'accent', C.orange, at(-0.98));
    m.add(cyl(0.011, 0.003, 0.08, 6), 'metal', C.steel, at(-1.07));
  }
}
