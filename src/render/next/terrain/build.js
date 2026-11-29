// APEX DROP next — chunk builder for the track surface and mid-ground shell rings (WS3).
//
// A chunk is a grid of rows along s and a fixed column list across u. Building is an
// allocation-free state machine: step() computes one row of heights (plus margin rows), then one
// row of finished vertices (grid normals, baked AO, baked sun visibility, albedo/material masks),
// so the caller can time-slice it to ~1.5 ms per frame. The finished vertex data stays in the
// builder's scratch arrays until the ring copies it into a slot.

import { SKY_PARAMS } from '../sky/params.js';
import { BIOME_IDS, LIP_U, B_ALPINE, B_CANYON, B_CHASM, B_SUNSET } from './heights.js';
import { fbm, ridged, smoothstep, clamp } from './noise.js';

/** Column lists (u, metres). */
function sym(half) {
  const out = [];
  for (let i = half.length - 1; i >= 0; i--) out.push(-half[i]);
  for (const v of half) if (v !== 0 || out[out.length - 1] !== 0) out.push(v);
  return out;
}

function trackHalf() {
  const h = [0];
  // Centre: ~0.99 m spacing up to the wall start, 0.5 m through the lip, exact kink at LIP_U.
  const nC = 14;
  for (let i = 1; i <= nC; i++) h.push((13.8 * i) / nC);
  const nL = 9;
  for (let i = 1; i <= nL; i++) h.push(13.8 + ((LIP_U - 13.8) * i) / nL);
  h.push(19.15, 20);
  return h;
}

function nearShellHalf() {
  const h = [];
  for (let u = 20; u <= 60; u += 2) h.push(u);
  for (let u = 65; u <= 150; u += 5) h.push(u);
  for (let u = 160; u <= 350; u += 10) h.push(u);
  for (let u = 370; u <= 650; u += 20) h.push(u);
  h.push(820, 1100, 1600, 2400);
  return h;
}

function farHalf() {
  const h = [0, 3.5, 7, 10.5, 13.8, 16.5, LIP_U, 20];
  for (let u = 24; u <= 60; u += 4) h.push(u);
  for (let u = 68; u <= 150; u += 8) h.push(u);
  for (let u = 165; u <= 350; u += 15) h.push(u);
  for (let u = 375; u <= 650; u += 25) h.push(u);
  h.push(820, 1100, 1600, 2400);
  return h;
}

export const TRACK_COLS = (() => {
  const c = sym(trackHalf());
  // Skirt columns (duplicates of the outer columns, dropped) hide T-junction cracks against the shell.
  return { u: [c[0], ...c, c[c.length - 1]], skirt: [1, ...c.map(() => 0), 1] };
})();
export const NEAR_SHELL_COLS = (() => {
  const h = nearShellHalf();
  const left = h.map((v) => -v).reverse();
  return { u: [...left, ...h], hole: left.length }; // hole between index hole-1 and hole (|u| < 20)
})();
export const FAR_COLS = (() => ({ u: sym(farHalf()) }))();

// --- per-biome surface classification ------------------------------------------------------

function sunFor(id, out) {
  const p = SKY_PARAMS[id] || SKY_PARAMS.alpine;
  const az = (p.sunAzimuth * Math.PI) / 180;
  // baked at >= 15 deg: a grazing sunset sun would leave every far ridge in the left range's shadow
  const el = (Math.max(15, p.sunElevation || 30) * Math.PI) / 180;
  out[0] = Math.cos(az); // along +s
  out[1] = Math.sin(az); // along +u
  out[2] = Math.tan(el); // rise per horizontal metre
  return out;
}

const SUNS = BIOME_IDS.map((id) => sunFor(id, new Float32Array(3)));
const KIND_OF = BIOME_IDS.map((id) => ({ alpine: B_ALPINE, canyon: B_CANYON, chasm: B_CHASM, sunset: B_SUNSET })[id] ?? 0);
const SUN_BY_KIND = [0, 1, 2, 3].map((k) => SUNS[Math.max(0, KIND_OF.indexOf(k))]);

const MARCH = [4, 10, 21, 42, 85, 170];
const MARCH_TRACK = [9, 26, 65, 160];

/**
 * Colour (linear rgb) + surface coverage for biome kind k into out[0..3].
 * d = lateral distance beyond the lip (negative inside the track), rel = height above the lip edge.
 */
function classify(hm, k, s, u, d, rel, ny, y, out) {
  const side = u < 0 ? -1 : 1;
  const n1 = fbm(s / 70 + side * 31, u / 70, 2);
  const n2 = fbm(s / 23 - 7, u / 23 + side * 5, 2);
  let r, g, b, a;
  if (k === B_ALPINE || k === B_SUNSET) {
    const sunset = k === B_SUNSET;
    // snow
    r = sunset ? 0.95 : 0.9;
    g = sunset ? 0.9 : 0.91;
    b = sunset ? 0.95 : 0.95;
    a = 1;
    // rock on steep faces, with snow lying on the flatter parts
    const steep = 1 - smoothstep(0.6, 0.8 + 0.06 * n2, ny);
    if (steep > 0) {
      const rr = sunset ? 0.16 : 0.12;
      const rg = sunset ? 0.115 : 0.12;
      const rb = sunset ? 0.11 : 0.13;
      const v = 0.75 + 0.5 * (0.5 + 0.5 * n2);
      r += (rr * v - r) * steep;
      g += (rg * v - g) * steep;
      b += (rb * v - b) * steep;
      a *= 1 - steep;
    }
    // painted distant forest (kits own the near trees)
    if (d > 30) {
      const lim = (sunset ? 200 : 250) + 70 * n1;
      const f =
        smoothstep(30, 60, d) *
        (1 - smoothstep(lim - 40, lim + 10, rel)) *
        smoothstep(0.62, 0.76, ny) *
        smoothstep(-0.45, -0.1, n1 + 0.35 * n2);
      if (f > 0) {
        const fr = sunset ? 0.02 : 0.022;
        const fg = sunset ? 0.034 : 0.05;
        const fb = sunset ? 0.03 : 0.032;
        r += (fr - r) * f;
        g += (fg - g) * f;
        b += (fb - b) * f;
        a *= 1 - f;
      }
    }
    if (sunset && side > 0 && d > 180 && d < 450) {
      const gl = hm.glacierMask(s, d) * smoothstep(0.85, 0.95, ny);
      if (gl > 0) {
        r += (0.58 - r) * gl;
        g += (0.66 - g) * gl;
        b += (0.86 - b) * gl;
        a *= 1 - gl;
      }
    }
  } else if (k === B_CANYON) {
    // packed dirt / sand on flats, sandstone on walls (the shader adds bedding strata)
    const steep = 1 - smoothstep(0.55, 0.78, ny);
    r = 0.5 + 0.06 * n1;
    g = 0.2 + 0.03 * n1;
    b = 0.075;
    a = 1 - smoothstep(-1, 5, d);
    // sage scrub dots on the bench and mesa tops
    const scrub = smoothstep(0.05, 0.4, n2 + 0.2 * n1) * smoothstep(1, 6, d) * 0.65;
    r += (0.17 - r) * scrub;
    g += (0.2 - g) * scrub;
    b += (0.12 - b) * scrub;
    if (side > 0) {
      const rd = hm.riverD(s);
      const veg = (1 - smoothstep(10, 34, Math.abs(d - rd))) * smoothstep(0.75, 0.9, ny);
      r += (0.035 - r) * veg;
      g += (0.085 - g) * veg;
      b += (0.025 - b) * veg;
      // pale mesa caps
      const cap = smoothstep(20, 80, rel) * smoothstep(0.85, 0.95, ny);
      r += (0.62 - r) * cap * 0.6;
      g += (0.36 - g) * cap * 0.6;
      b += (0.18 - b) * cap * 0.6;
    }
    r += (0.4 - r) * steep;
    g += (0.12 - g) * steep;
    b += (0.045 - b) * steep;
    a *= 1 - steep;
  } else {
    // chasm: snow tops, turquoise ice walls, dark rock ledges with moss
    r = 0.85;
    g = 0.9;
    b = 0.97;
    a = 1;
    const steep = 1 - smoothstep(0.55, 0.8, ny);
    const rocky = smoothstep(0.1, 0.45, n2) * 0.85;
    const ir = 0.14 + 0.06 * n1;
    const ig = 0.48 + 0.1 * n1;
    const ib = 0.58 + 0.06 * n1;
    const wr = ir + (0.05 - ir) * rocky;
    const wg = ig + (0.055 - ig) * rocky;
    const wb = ib + (0.06 - ib) * rocky;
    r += (wr - r) * steep;
    g += (wg - g) * steep;
    b += (wb - b) * steep;
    a *= 1 - steep;
    // moss / dark rock showing through near the ledges
    const moss = smoothstep(0.35, 0.6, n1) * smoothstep(2, 6, d) * (1 - smoothstep(14, 24, d)) * 0.7;
    r += (0.06 - r) * moss;
    g += (0.085 - g) * moss;
    b += (0.04 - b) * moss;
    a *= 1 - moss;
  }
  out[0] = r;
  out[1] = g;
  out[2] = b;
  out[3] = a;
  void y;
  void ridged;
}

function occTerm(dh, dist) {
  if (dh <= 0 || dist < 1e-6) return 0;
  return dh / Math.hypot(dh, dist);
}

const C4 = new Float32Array(4);
const WB = new Float32Array(4);
const ACC = new Float32Array(4);

export { MARCH_TRACK };

export class ChunkBuilder {
  /**
   * cols: { u: number[], skirt?: number[] }, rows per chunk = chunkLen/ds + 1.
   * margin rows above and below are computed for grid normals / AO but not emitted.
   */
  constructor({ cols, chunkLen, ds, margin = 2, trackMaskOn = true, skirtDrop = 0.8, macroAO = true, march = MARCH }) {
    this.macroAO = macroAO;
    this.march = march;
    this.u = Float64Array.from(cols.u);
    this.skirt = cols.skirt ? Uint8Array.from(cols.skirt) : null;
    this.nc = this.u.length;
    this.chunkLen = chunkLen;
    this.ds = ds;
    this.nr = Math.round(chunkLen / ds) + 1;
    this.M = margin;
    this.trackMaskOn = trackMaskOn;
    this.skirtDrop = skirtDrop;
    const gridRows = this.nr + 2 * margin;
    this.H = new Float64Array(gridRows * this.nc);
    this.EDGE = new Float64Array(gridRows * 2); // lip edge heights per row (left, right)
    const nv = this.nr * this.nc;
    this.nv = nv;
    this.pos = new Float32Array(nv * 3);
    this.nrm = new Float32Array(nv * 3);
    this.su = new Float32Array(nv * 2);
    this.col = new Uint8Array(nv * 4);
    this.mat = new Uint8Array(nv * 4);
    this.hm = null;
    this.c = -1;
    this.phase = 2;
    this.row = 0;
  }

  /** Index template for one chunk (quads between neighbouring columns, optional hole). */
  indexTemplate(holeAfter = -1) {
    const idx = [];
    const nc = this.nc;
    for (let i = 0; i < this.nr - 1; i++) {
      for (let j = 0; j < nc - 1; j++) {
        if (j === holeAfter) continue;
        const a = i * nc + j;
        const b = a + 1;
        const c = a + nc;
        const d = c + 1;
        // rows go toward -z (forward); keep CCW from above
        idx.push(a, b, d, a, d, c);
      }
    }
    return idx;
  }

  start(hm, c) {
    this.hm = hm;
    this.c = c;
    this.s0 = c * this.chunkLen;
    this.phase = 0;
    this.row = -this.M;
  }

  get busy() {
    return this.phase < 2;
  }

  /** Do one unit of work. Returns true when the chunk is finished. */
  step() {
    if (this.phase === 0) {
      this._heightsRow(this.row);
      this.row++;
      if (this.row >= this.nr + this.M) {
        this.phase = 1;
        this.row = 0;
      }
      return false;
    }
    if (this.phase === 1) {
      this._finishRow(this.row);
      this.row++;
      if (this.row >= this.nr) {
        this.phase = 2;
        return true;
      }
      return false;
    }
    return true;
  }

  _heightsRow(r) {
    const hm = this.hm;
    const s = this.s0 + r * this.ds;
    const base = (r + this.M) * this.nc;
    for (let j = 0; j < this.nc; j++) this.H[base + j] = hm.heightAt(s, this.u[j]);
    this.EDGE[(r + this.M) * 2] = hm.groundY(s, -LIP_U);
    this.EDGE[(r + this.M) * 2 + 1] = hm.groundY(s, LIP_U);
  }

  _finishRow(r) {
    const hm = this.hm;
    const t = hm.t;
    const nc = this.nc;
    const M = this.M;
    const ds = this.ds;
    const s = this.s0 + r * ds;
    const cx = t.centerX(s);
    const gr = r + M;
    const H = this.H;
    const w = WB;
    w.set(hm.weights(s));
    const w0 = w[0];
    const w1 = w[1];
    const w2 = w[2];
    const w3 = w[3];
    const deckY = t.baseY(s);
    const chasmW = w2;
    for (let j = 0; j < nc; j++) {
      const v = r * nc + j;
      const u = this.u[j];
      const isSkirt = this.skirt && this.skirt[j];
      const h = H[gr * nc + j];
      // grid normal (central differences; one-sided at the ends)
      const jl = j > 0 ? j - 1 : j;
      const jr = j < nc - 1 ? j + 1 : j;
      let du = this.u[jr] - this.u[jl];
      let dhdu = du > 1e-6 ? (H[gr * nc + jr] - H[gr * nc + jl]) / du : 0;
      if (isSkirt) dhdu = 0;
      const dhds = (H[(gr + 1) * nc + j] - H[(gr - 1) * nc + j]) / (2 * ds);
      // world: x = u (+cx), z = -s  -> dy/dx = dhdu, dy/dz = -dhds
      let nx = -dhdu;
      let ny = 1;
      let nz = dhds;
      const il = 1 / Math.hypot(nx, ny, nz);
      nx *= il;
      ny *= il;
      nz *= il;
      const o3 = v * 3;
      this.pos[o3] = cx + u;
      this.pos[o3 + 1] = isSkirt ? h - this.skirtDrop : h;
      this.pos[o3 + 2] = -s;
      this.nrm[o3] = nx;
      this.nrm[o3 + 1] = ny;
      this.nrm[o3 + 2] = nz;
      this.su[v * 2] = s;
      this.su[v * 2 + 1] = u;

      // --- ambient occlusion: grid concavity + macro horizon at ~24 m
      let occ = 0;
      occ += occTerm(H[(gr - M) * nc + j] - h, M * ds);
      occ += occTerm(H[(gr + M) * nc + j] - h, M * ds);
      const j2l = Math.max(0, j - 2);
      const j2r = Math.min(nc - 1, j + 2);
      occ += occTerm(H[gr * nc + j2l] - h, Math.abs(u - this.u[j2l]));
      occ += occTerm(H[gr * nc + j2r] - h, Math.abs(u - this.u[j2r]));
      const R = 26;
      let nOcc = 4;
      if (this.macroAO) {
        occ += occTerm(hm.heightAt(s, u - R, false) - h, R);
        occ += occTerm(hm.heightAt(s, u + R, false) - h, R);
        nOcc += 2;
      }
      const ao = clamp(1 - (occ / nOcc) * 1.35, 0.25, 1);

      // --- baked sun visibility: march toward the sun over the macro height field
      const k = w0 >= w1 && w0 >= w2 && w0 >= w3 ? 0 : w1 >= w2 && w1 >= w3 ? 1 : w2 >= w3 ? 2 : 3;
      const sun = SUN_BY_KIND[k];
      let vis = 1;
      const march = this.march;
      for (let m = 0; m < march.length; m++) {
        const dist = march[m];
        const ray = h + 0.4 + sun[2] * dist;
        const th = hm.heightAt(s + sun[0] * dist, u + sun[1] * dist, false);
        const pen = (th - ray) / (0.6 + dist * 0.06);
        const vv = clamp(1 - pen, 0, 1);
        if (vv < vis) vis = vv;
        if (vis <= 0) break;
      }

      // --- albedo + coverage, blended by biome weight
      const a = Math.abs(u);
      const d = a - LIP_U;
      const edge = this.EDGE[gr * 2 + (u < 0 ? 0 : 1)];
      const rel = h - edge;
      ACC[0] = ACC[1] = ACC[2] = ACC[3] = 0;
      for (let kk = 0; kk < 4; kk++) {
        const wk = w[kk];
        if (wk <= 0) continue;
        classify(hm, kk, s, u, d, rel, ny, h, C4);
        ACC[0] += C4[0] * wk;
        ACC[1] += C4[1] * wk;
        ACC[2] += C4[2] * wk;
        ACC[3] += C4[3] * wk;
      }
      const o4 = v * 4;
      this.col[o4] = Math.round(clamp(ACC[0], 0, 1) * 255);
      this.col[o4 + 1] = Math.round(clamp(ACC[1], 0, 1) * 255);
      this.col[o4 + 2] = Math.round(clamp(ACC[2], 0, 1) * 255);
      this.col[o4 + 3] = Math.round(clamp(ACC[3], 0, 1) * 255);
      const trackMask = this.trackMaskOn ? 1 - smoothstep(16.5, 19.6, a) : 0;
      const depth = deckY - h;
      let abyss = smoothstep(10, 60, depth) * (0.55 + 0.45 * smoothstep(40, 120, depth));
      // the sim's 42 m gap floor under the track reads as fog, not as ground
      if (a < 22 && depth > 20) abyss = Math.max(abyss, 0.96 * (1 - smoothstep(19, 22, a)) * smoothstep(20, 40, depth));
      abyss *= chasmW;
      this.mat[o4] = Math.round(trackMask * 255);
      this.mat[o4 + 1] = Math.round(ao * 255);
      this.mat[o4 + 2] = Math.round(vis * 255);
      this.mat[o4 + 3] = Math.round(abyss * 255);
    }
  }
}
