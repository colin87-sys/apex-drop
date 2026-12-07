// Glacier look plan PR 4: the backdrop's three layers as plain typed arrays (pure: no three.js). Each layer is a ring of flat-shaded triangles
// around the play tile rect, from one offset distance to another; a vertex's height is generate.js's heightAt. Colours are baked per face from the
// fixed sun (lit, turned away, cast shadow), with dark rock where it is steep. Haze is NOT baked: backdrop.js's shader applies jjHaze.
//
//   near shell  0 to 2.5 km out, cells 18 to 250 m radially, about 11,000 triangles
//   mid range   2.5 to 6 km, about 7,000
//   far range   6 to 14 km, about 2,000
import { COMP } from './generate.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const srgb = (h) => { const n = parseInt(h.slice(1), 16); return [16, 8, 0].map((s) => { const c = ((n >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); };

/** The point at arc fraction `frac` (0..1) along the rect's offset curve at distance r (a rounded rectangle), starting at the top-left, clockwise (top edge toward +px). */
function offsetPoint(rect, r, frac) {
  const W = rect.x1 - rect.x0, H = rect.z1 - rect.z0, arc = Math.PI * r / 2, L = 2 * W + 2 * H + 4 * arc;
  let s = ((frac % 1) + 1) % 1 * L;
  const segs = [[W, (t) => [rect.x0 + t, rect.z0 - r]], [arc, (t) => { const a = t / (r || 1); return [rect.x1 + Math.sin(a) * r, rect.z0 - Math.cos(a) * r]; }],
    [H, (t) => [rect.x1 + r, rect.z0 + t]], [arc, (t) => { const a = t / (r || 1); return [rect.x1 + Math.cos(a) * r, rect.z1 + Math.sin(a) * r]; }],
    [W, (t) => [rect.x1 - t, rect.z1 + r]], [arc, (t) => { const a = t / (r || 1); return [rect.x0 - Math.sin(a) * r, rect.z1 + Math.cos(a) * r]; }],
    [H, (t) => [rect.x0 - r, rect.z1 - t]], [arc, (t) => { const a = t / (r || 1); return [rect.x0 - Math.cos(a) * r, rect.z0 - Math.sin(a) * r]; }]];
  for (const [len, f] of segs) { if (s <= len) return f(s); s -= len; }
  return [rect.x0, rect.z0 - r];
}

/** Radii from r0 to r1 in n steps, geometric (ratio q), so cells grow with distance. */
function radii(r0, r1, n, q) { const out = []; for (let k = 0; k <= n; k++) out.push(r0 + (r1 - r0) * (q === 1 ? k / n : (Math.pow(q, k) - 1) / (Math.pow(q, n) - 1))); return out; }

export const LAYERS = [
  { name: 'near', r0: 0, r1: 2500, nR: 28, q: 1.1, nS: 200 },
  { name: 'mid', r0: 2500, r1: 6000, nR: 12, q: 1.12, nS: 300 },
  { name: 'far', r0: 6000, r1: 14000, nR: 6, q: 1.3, nS: 160 },
];

/**
 * @param B createBackdrop(...)
 * @param opt { sun: [x, y, z] in park axes (toward the sun), colours: { snowSun, snowAway, snowShadow, rock } hex, layers }
 * @returns { layers: [{ name, pos: Float32Array (world x, y, -pz), col: Float32Array, tris }] }
 */
export function buildBackdropMesh(B, { sun, colours, layers = LAYERS }) {
  const rect = B.rect, C = Object.fromEntries(Object.entries({ forest: '#1F2B2A', forestShade: '#161F22', lake: '#56688A', ...colours }).map(([k, v]) => [k, srgb(v)]));
  // a coarse copy of the height function over everything, for the cast-shadow march (256 m cells, bilinear)
  const CELL = 256, gx0 = rect.x0 - 15000, gz0 = rect.z0 - 15000, gN = Math.ceil((15000 * 2 + (rect.x1 - rect.x0 + 3 * 256)) / CELL), gM = Math.ceil((15000 * 2 + (rect.z1 - rect.z0)) / CELL);
  const grid = new Float32Array(gN * gM);
  for (let j = 0; j < gM; j++) for (let i = 0; i < gN; i++) { const px = gx0 + i * CELL, pz = gz0 + j * CELL; grid[j * gN + i] = B.outside(px, pz) === 0 ? B.edgeAt(px, pz) : B.heightAt(px, pz); }
  const gh = (px, pz) => {
    const fx = (px - gx0) / CELL, fz = (pz - gz0) / CELL, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= gN - 1 || j >= gM - 1) return -1e4;
    const u = fx - i, v = fz - j, a = grid[j * gN + i], b = grid[j * gN + i + 1], c = grid[(j + 1) * gN + i], d = grid[(j + 1) * gN + i + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const tanE = sun[1] / Math.hypot(sun[0], sun[2]), sx = sun[0] / Math.hypot(sun[0], sun[2]), sz = sun[2] / Math.hypot(sun[0], sun[2]);
  const shadowed = (px, pz, y) => { let t = 120; for (let k = 0; k < 48 && t < 9000; k++) { if (gh(px + sx * t, pz + sz * t) > y + t * tanE + 8 + 0.03 * t) return true; t *= 1.09; t += 20; } return false; };
  const hash = (a, b) => { let n = (Math.imul(Math.floor(a), 73856093) ^ Math.imul(Math.floor(b), 19349663)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const out = [];
  for (const L of layers) {
    const R = radii(L.r0, L.r1, L.nR, L.q), nS = L.nS;
    // vertex grid
    const V = new Float32Array((L.nR + 1) * nS * 3);
    for (let k = 0; k <= L.nR; k++) for (let i = 0; i < nS; i++) { const [px, pz] = offsetPoint(rect, R[k], i / nS), o = (k * nS + i) * 3; V[o] = px; V[o + 2] = pz; V[o + 1] = B.heightAt(px, pz) - (k === 0 ? 0.5 : 0); }
    const tris = L.nR * nS * 2, pos = new Float32Array(tris * 9), col = new Float32Array(tris * 9);
    let f = 0;
    const emit = (a, b, c) => {
      const ax = V[a], ay = V[a + 1], az = V[a + 2], bx = V[b], by = V[b + 1], bz = V[b + 2], cx = V[c], cy = V[c + 1], cz = V[c + 2];
      let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
      const ndl = nx * sun[0] + ny * sun[1] + nz * sun[2], slope = 1 - ny;
      const inShadow = ndl > 0 && shadowed(mx, mz, my);
      let rgb;
      const jitter = 0.97 + 0.06 * hash(mx * 0.1, mz * 0.1);
      const strata = Math.sin(my * 0.05 + hash(Math.floor(mx / 400), Math.floor(mz / 400)) * 6.0);
      const rockAmt = clamp((slope + 0.035 * strata - 0.25) / 0.07, 0, 1); // steeper than about 42 degrees, in broken bands
      const outD = B.outside(mx, mz), jf = hash(mx * 0.37 + 1, mz * 0.37);
      const lake = B.region(mx, mz) === 'lake';
      if (lake) rgb = C.lake.map((v) => v * jitter);
      else if (outD > B.comp.forest.minOut && rockAmt < 0.5 && B.forestAt(mx, my, mz, slope, jf, true)) {
        rgb = (inShadow || ndl <= 0 ? C.forestShade : C.forest).map((v) => v * (0.9 + 0.2 * jf)); // dark conifers; a dusting of snow on the lit side
        if (ndl > 0.3 && !inShadow) rgb = rgb.map((v, i) => v + (C.snowSun[i] - v) * 0.14);
      } else if (rockAmt > 0.5) { rgb = C.rock.slice(); const k = ndl > 0.2 && !inShadow ? 1.25 : 0.8; rgb = rgb.map((v) => v * k * jitter); }
      else if (inShadow) rgb = C.snowShadow.map((v) => v * jitter);
      else if (ndl <= 0) rgb = C.snowAway.map((v) => v * jitter * 0.96);
      else if (ndl > 0.3) rgb = C.snowSun.map((v) => v * jitter);
      else { const t = ndl / 0.3; rgb = C.snowAway.map((v, i) => (v + (C.snowSun[i] - v) * t) * jitter); }
      const o = f * 9; f++;
      // world = (px, y, -pz)
      pos.set([ax, ay, -az, bx, by, -bz, cx, cy, -cz], o); for (let q = 0; q < 3; q++) col.set(rgb, o + q * 3);
    };
    for (let k = 0; k < L.nR; k++) for (let i = 0; i < nS; i++) {
      const i1 = (i + 1) % nS, a = (k * nS + i) * 3, b = (k * nS + i1) * 3, c = ((k + 1) * nS + i1) * 3, d = ((k + 1) * nS + i) * 3;
      emit(a, d, b); emit(b, d, c);
    }
    out.push({ name: L.name, pos, col, tris });
  }
  return { layers: out };
}
export { COMP };
