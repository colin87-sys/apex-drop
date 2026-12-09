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
  { name: 'mid', r0: 2500, r1: 6000, nR: 12, q: 1.12, nS: 360 },
  { name: 'far', r0: 6000, r1: 14000, nR: 6, q: 1.3, nS: 160 },
];

/**
 * @param B createBackdrop(...)
 * @param opt { sun: [x, y, z] in park axes (toward the sun), colours: { snowSun, snowAway, snowShadow, rock } hex, layers,
 *              extra: PEAK PARK's AAA skirt (peak/mountains.js), lit per pixel: each layer comes back INDEXED, one vertex per grid point, with
 *              pos (world x, y, -pz), nrm (the smoothed vertex normal, world axes), shd (1 where the sun's march found a cast shadow), out (metres outside
 *              the play rect) and index (Uint32Array); no baked colours. sink { from, to, y } (extra only) lowers the outer ring under a cloud deck; ground(px, pz) (extra only) pins the
 *              first 150 m to the play terrain's own border height. Off (the glacier family): the arrays below, as before }
 * @returns { layers: [{ name, pos: Float32Array (world x, y, -pz), col: Float32Array, tris }] } (extra: [{ name, pos, nrm, shd, out, index, tris }])
 */
export function buildBackdropMesh(B, { sun, colours, layers = LAYERS, extra = false, sink = null, ground = null }) {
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
    for (let k = 0; k <= L.nR; k++) for (let i = 0; i < nS; i++) { const [px, pz] = offsetPoint(rect, R[k], i / nS), o = (k * nS + i) * 3; V[o] = px; V[o + 2] = pz; V[o + 1] = B.heightAt(px, pz) - (k === 0 ? 0.5 : 0);
      // (extra only) ground(px, pz): the play terrain's own height at the nearest border point, eased into heightAt over the first 150 m, so the ring
      // meets the tiles' edge exactly (heightAt's seam follows edgeAt, smoothed over 400 m of border, which leaves the tiles' side walls in view)
      if (extra && ground) { const d = B.outside(px, pz), t = clamp(d / 150, 0, 1), g = ground(clamp(px, rect.x0 + 1, rect.x1 - 1), clamp(pz, rect.z0 + 1, rect.z1 - 1)) - 0.3; V[o + 1] = g + (V[o + 1] - g) * t * t * (3 - 2 * t); }
      // (extra only) sink { from, to, y }: the ground eases down to y between `from` and `to` m outside the rect
      if (extra && sink && V[o + 1] > sink.y) { const t = clamp((B.outside(px, pz) - sink.from) / (sink.to - sink.from), 0, 1); V[o + 1] += (sink.y - V[o + 1]) * t * t * (3 - 2 * t); } }
    const tris = L.nR * nS * 2, pos = new Float32Array(tris * 9), col = new Float32Array(tris * 9), rcol = new Float32Array(tris * 9), ramt = new Float32Array(tris * 3);
    // Review pass 2: one colour per VERTEX, from a normal smoothed over the neighbouring grid points, with soft ramps between the tones. Shading each
    // triangle on its own with hard lit / away / rock thresholds drew a checkerboard of light and dark triangles on every slope; now the faces keep
    // their faceted silhouette but the tones run along the ridges: snow on the shoulders, dark rock ribs on the steep faces and the convex crests.
    const nV = (L.nR + 1) * nS, VC = new Float32Array(nV * 3), RC = new Float32Array(nV * 3), RA = new Float32Array(nV);
    const VN = extra ? new Float32Array(nV * 3) : null, VS = extra ? new Float32Array(nV) : null, VO = extra ? new Float32Array(nV) : null;
    const P = (k, i) => (clamp(k, 0, L.nR) * nS + ((i % nS) + nS) % nS) * 3;
    const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
    const mix3 = (x, y, t) => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
    for (let k = 0; k <= L.nR; k++) for (let i = 0; i < nS; i++) {
      const o = P(k, i), px = V[o], py = V[o + 1], pz = V[o + 2];
      const t1 = P(k, i + 1), t0 = P(k, i - 1), r1 = P(k + 1, i), r0 = P(k - 1, i);
      const ux = V[t1] - V[t0], uy = V[t1 + 1] - V[t0 + 1], uz = V[t1 + 2] - V[t0 + 2], vx = V[r1] - V[r0], vy = V[r1 + 1] - V[r0 + 1], vz = V[r1 + 2] - V[r0 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const ndl = nx * sun[0] + ny * sun[1] + nz * sun[2], slope = 1 - ny;
      // convexity: how far the point stands above its four neighbours, per metre of cell: crests and ribs come out as rock
      const cell = Math.max(1, (Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 4);
      const convex = (py - (V[t1 + 1] + V[t0 + 1] + V[r1 + 1] + V[r0 + 1]) / 4) / cell;
      const jitter = 0.97 + 0.06 * hash(px * 0.1, pz * 0.1);
      const strata = Math.sin(py * 0.045 + hash(Math.floor(px / 400), Math.floor(pz / 400)) * 6.0);
      const outD = B.outside(px, pz), jf = hash(px * 0.37 + 1, pz * 0.37);
      // a crisp but not hard edge; the play terrain draws its own rock, so the shell's first 300 m only keep the steepest faces (no smudges at the seam)
      const RS = B.comp.rockSlope || [0.16, 0.25]; // a map's composition may keep more of its faces snow (Three Lines: [0.24, 0.34])
      const rockAmt = clamp(smooth(RS[0], RS[1], slope + 0.05 * strata) + smooth(0.035, 0.1, convex) * smooth(0.07, 0.15, slope), 0, 1) * (0.35 + 0.65 * smooth(80, 400, outD));
      const inShadow = ndl > 0 && shadowed(px, pz, py);
      if (extra) { VN[o] = nx; VN[o + 1] = ny; VN[o + 2] = -nz; VS[o / 3] = inShadow ? 1 : 0; VO[o / 3] = outD; continue; } // (world axes: z = -pz)
      const lit = inShadow ? 0 : smooth(0.0, 0.3, ndl);
      // snow: away tone to the lit tone along the sun, the cast shadow its own deeper tone
      let rgb = mix3(C.snowAway, C.snowSun, lit);
      if (inShadow) rgb = mix3(C.snowShadow, C.snowAway, smooth(-0.3, 0.3, ndl) * 0.3);
      // rock: shade to a lighter lit face
      const rk = mix3(C.rock.map((v) => v * 0.7), C.rock.map((v) => v * 1.35), lit);
      // visual pass 3: the rock is no longer blended into the vertex colour (that smeared grey across whole triangles); its tone and amount go to
      // their own attributes and the shader cuts a crisp edge between snow and rock
      RC[o] = rk[0] * jitter; RC[o + 1] = rk[1] * jitter; RC[o + 2] = rk[2] * jitter; RA[o / 3] = rockAmt;
      if (B.region(px, pz) === 'lake') { rgb = C.lake.slice(); RA[o / 3] = 0; }
      else if (outD > B.comp.forest.minOut && rockAmt < 0.5 && B.forestAt(px, py, pz, slope, jf, true)) {
        const fo = mix3(C.forestShade, C.forest, lit).map((v) => v * (0.9 + 0.2 * jf));
        rgb = mix3(fo, C.snowSun, 0.12 * lit); // a dusting of snow on the lit side
        RA[o / 3] = 0;
      }
      VC[o] = rgb[0] * jitter; VC[o + 1] = rgb[1] * jitter; VC[o + 2] = rgb[2] * jitter;
    }
    if (extra) {
      const pos = new Float32Array(nV * 3), index = new Uint32Array(tris * 3);
      for (let v = 0; v < nV; v++) { pos[v * 3] = V[v * 3]; pos[v * 3 + 1] = V[v * 3 + 1]; pos[v * 3 + 2] = -V[v * 3 + 2]; }
      let n = 0;
      for (let k = 0; k < L.nR; k++) for (let i = 0; i < nS; i++) {
        const i1 = (i + 1) % nS, a = k * nS + i, b = k * nS + i1, c = (k + 1) * nS + i1, d = (k + 1) * nS + i;
        index[n++] = a; index[n++] = d; index[n++] = b; index[n++] = b; index[n++] = d; index[n++] = c;
      }
      out.push({ name: L.name, pos, nrm: VN, shd: VS, out: VO, index, tris });
      continue;
    }
    let f = 0;
    const emit = (a, b, c) => {
      const o = f * 9; f++;
      // world = (px, y, -pz)
      pos.set([V[a], V[a + 1], -V[a + 2], V[b], V[b + 1], -V[b + 2], V[c], V[c + 1], -V[c + 2]], o);
      col.set([VC[a], VC[a + 1], VC[a + 2], VC[b], VC[b + 1], VC[b + 2], VC[c], VC[c + 1], VC[c + 2]], o);
      rcol.set([RC[a], RC[a + 1], RC[a + 2], RC[b], RC[b + 1], RC[b + 2], RC[c], RC[c + 1], RC[c + 2]], o);
      ramt.set([RA[a / 3], RA[b / 3], RA[c / 3]], o / 3);
    };
    for (let k = 0; k < L.nR; k++) for (let i = 0; i < nS; i++) {
      const i1 = (i + 1) % nS, a = (k * nS + i) * 3, b = (k * nS + i1) * 3, c = ((k + 1) * nS + i1) * 3, d = ((k + 1) * nS + i) * 3;
      emit(a, d, b); emit(b, d, c);
    }
    out.push({ name: L.name, pos, col, rcol, ramt, tris });
  }
  return { layers: out };
}
export { COMP };
