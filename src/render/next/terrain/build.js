// APEX DROP next — chunk builder for the track surface and mid-ground shell rings (WS3).
//
// A chunk is a grid of rows along s and a fixed column COUNT across u. Building is an
// allocation-free state machine: step() computes one row of heights (plus margin rows), then one
// row of finished vertices (grid normals, baked AO, baked sun visibility, material weights),
// so the caller can time-slice it to ~1.5 ms per frame. The finished vertex data stays in the
// builder's scratch arrays until the ring copies it into a slot.
//
// Rift walls (PR #7 course redesign, feature-detected through HeightModel.rift): the topology is
// fixed (one index template per ring, one draw per layer), but each row may move its columns.
// Over the Rift the columns inside the builder's warp segments are redistributed toward equal
// arc length of the height profile across u (only rows and segments the void reaches), so the steep walls and the rim crease get
// dense samples and the flat deck / floor sparse ones. Outside the Rift rows use the base list.

import { SKY_PARAMS } from '../sky/params.js';
import { BIOME_IDS, LIP_U, B_ALPINE, B_CANYON, B_CHASM, B_SUNSET } from './heights.js';
import { fbm, smoothstep, clamp } from './noise.js';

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
 * Toy-world surface classification for biome kind k into out[0..3]: material weights the shader
 * resolves against its per-biome palette (rock, vegetation, ice; the remainder is the biome's
 * ground: snow, sand or snow-on-ice) plus one large soft tone patch value. No colours are baked:
 * every colour is a flat palette block chosen in the shader (material.js).
 * d = lateral distance beyond the lip (negative inside the track), rel = height above the lip edge.
 */
function classify(hm, k, s, u, d, rel, ny, out) {
  const side = u < 0 ? -1 : 1;
  const n1 = fbm(s / 110 + side * 31, u / 110, 1);
  const n2 = fbm(s / 48 - 7, u / 48 + side * 5, 1);
  let rock = 0;
  let veg = 0;
  let ice = 0;
  if (k === B_ALPINE || k === B_SUNSET) {
    const sunset = k === B_SUNSET;
    // (graffiti restyle: snow holds on steeper faces; rock only on the cliffs of the crests)
    rock = 1 - smoothstep(0.36, 0.5 + 0.06 * n2, ny);
    if (d > 30) {
      // painted forest blocks on the valley walls below a wavy tree line
      const lim = (sunset ? 200 : 250) + 70 * n1;
      veg =
        smoothstep(30, 52, d) *
        (1 - smoothstep(lim - 25, lim + 5, rel)) *
        smoothstep(0.64, 0.72, ny) *
        smoothstep(-0.35, -0.2, n1 + 0.35 * n2);
    }
    if (sunset && side > 0 && d > 180 && d < 450) ice = hm.glacierMask(s, d);
  } else if (k === B_CANYON) {
    // sand/dirt ground; banded rock on every wall (bands by world height in the shader)
    rock = 1 - smoothstep(0.6, 0.78, ny);
    // big soft sage patches on the bench and mesa tops, a green band along the river
    veg = smoothstep(0.1, 0.35, n2 + 0.25 * n1) * smoothstep(2, 8, d) * 0.85;
    if (side > 0) {
      const rd = hm.riverD(s);
      veg = Math.max(veg, (1 - smoothstep(12, 30, Math.abs(d - rd))) * smoothstep(0.75, 0.9, ny));
    }
    veg *= 1 - rock;
  } else {
    // chasm: snow tops, pale ice walls, a few big dark rock patches on the walls
    const steep = 1 - smoothstep(0.58, 0.78, ny);
    const rocky = smoothstep(0.15, 0.35, n2) * 0.9;
    ice = steep * (1 - rocky);
    rock = steep * rocky;
  }
  out[0] = rock;
  out[1] = veg;
  out[2] = ice;
  out[3] = 0.5 + 0.5 * n1; // big soft tone patches (+-4% in the shader)
  void rel;
}

function occTerm(dh, dist) {
  if (dh <= 0 || dist < 1e-6) return 0;
  return dh / Math.hypot(dh, dist);
}

const C4 = new Float32Array(4);
/** Rift column warp: fine-grid step (m), share of columns that follow the walls, slope cap. */
const WARP_STEP = 0.2;
const WARP_MAX = 0.72;
const WARP_CAP = 30;
const WB = new Float32Array(4);
const ACC = new Float32Array(4);

export { MARCH_TRACK };

export class ChunkBuilder {
  /**
   * cols: { u: number[], skirt?: number[] }, rows per chunk = chunkLen/ds + 1.
   * margin rows above and below are computed for grid normals / AO but not emitted.
   * warp: [[uLo, uHi], ...] column ranges (end columns fixed) that may move toward Rift walls.
   */
  constructor({ cols, chunkLen, ds, margin = 2, trackMaskOn = true, skirtDrop = 0.8, macroAO = true, march = MARCH, warp = [] }) {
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
    this.U = new Float64Array(gridRows * this.nc); // per-row column positions
    this.warped = new Uint8Array(gridRows);
    this.EDGE = new Float64Array(gridRows * 2); // lip edge heights per row (left, right)
    // warp segments as column index ranges [j0, j1] (inclusive ends stay put)
    this.segs = [];
    let fine = 0;
    for (const [lo, hi] of warp) {
      let j0 = -1;
      let j1 = -1;
      for (let j = 0; j < this.nc; j++) {
        if (this.skirt && this.skirt[j]) continue;
        if (j0 < 0 && Math.abs(this.u[j] - lo) < 1e-6) j0 = j;
        if (Math.abs(this.u[j] - hi) < 1e-6) j1 = j;
      }
      if (j0 >= 0 && j1 > j0 + 1) {
        this.segs.push([j0, j1]);
        fine = Math.max(fine, Math.ceil((this.u[j1] - this.u[j0]) / WARP_STEP));
      }
    }
    this.wV = new Float64Array(fine + 1); // height profile on the fine grid
    this.wC = new Float64Array(fine + 1); // cumulative density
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

  /** Column positions of grid row g at s: the base list, or warped toward the Rift walls. */
  _columns(g, s) {
    const hm = this.hm;
    const nc = this.nc;
    const U = this.U;
    const base = g * nc;
    for (let j = 0; j < nc; j++) U[base + j] = this.u[j];
    this.warped[g] = 0;
    if (!hm.rift || this.segs.length === 0) return;
    const D = hm.riftFloor(s);
    if (!(D > 0.5)) return;
    const lam = WARP_MAX * smoothstep(0.5, 12, D);
    const V = this.wV;
    const C = this.wC;
    for (let q = 0; q < this.segs.length; q++) {
      const j0 = this.segs[q][0];
      const j1 = this.segs[q][1];
      const u0 = this.u[j0];
      const u1 = this.u[j1];
      const K = Math.max(1, Math.ceil((u1 - u0) / WARP_STEP));
      const du = (u1 - u0) / K;
      let any = false;
      for (let i = 0; i <= K; i++) {
        const uu = u0 + i * du;
        if (hm.voidDepth(s, uu) > 0) any = true;
        V[i] = hm.heightAt(s, uu, false);
      }
      if (!any) continue;
      // two normalised densities: the base list's own spacing, and arc length of the void profile
      let P = 0;
      for (let i = 0; i < K; i++) {
        const sl = (V[i + 1] - V[i]) / du;
        P += Math.min(WARP_CAP, Math.sqrt(1 + sl * sl));
      }
      const N = j1 - j0;
      let jb = j0;
      C[0] = 0;
      for (let i = 0; i < K; i++) {
        const um = u0 + (i + 0.5) * du;
        while (jb < j1 - 1 && this.u[jb + 1] <= um) jb++;
        const b = 1 / (N * (this.u[jb + 1] - this.u[jb])); // integrates to 1 over the segment
        const sl = (V[i + 1] - V[i]) / du;
        const p = Math.min(WARP_CAP, Math.sqrt(1 + sl * sl)) / P;
        C[i + 1] = C[i] + ((1 - lam) * b + (lam * p) / du) * du;
      }
      const tot = C[K];
      // invert the cumulative density at the base list's own fractions
      let i = 0;
      for (let j = j0 + 1; j < j1; j++) {
        // base CDF of this column (exact for the base density): (j - j0) / N, mixed with lam
        const target = ((j - j0) / N) * tot;
        while (i < K - 1 && C[i + 1] < target) i++;
        const span = C[i + 1] - C[i];
        const f = span > 1e-12 ? (target - C[i]) / span : 0;
        U[base + j] = u0 + (i + clamp(f, 0, 1)) * du;
      }
      this.warped[g] = 1;
    }
    if (this.warped[g] && this.skirt) {
      // skirt columns duplicate their neighbours
      for (let j = 0; j < nc; j++) {
        if (!this.skirt[j]) continue;
        U[base + j] = U[base + (j === 0 ? 1 : j - 1)];
      }
    }
  }

  _heightsRow(r) {
    const hm = this.hm;
    const s = this.s0 + r * this.ds;
    const g = r + this.M;
    this._columns(g, s);
    const base = g * this.nc;
    for (let j = 0; j < this.nc; j++) this.H[base + j] = hm.heightAt(s, this.U[base + j]);
    this.EDGE[g * 2] = hm.edgeY(s, -1);
    this.EDGE[g * 2 + 1] = hm.edgeY(s, 1);
  }

  /** Height of grid row g at column j's u in row gr (interpolated when either row is warped). */
  _rowH(g, gr, j) {
    const nc = this.nc;
    if (!this.warped[g] && !this.warped[gr]) return this.H[g * nc + j];
    const u = this.U[gr * nc + j];
    const U = this.U;
    const b = g * nc;
    if (u <= U[b]) return this.H[b];
    if (u >= U[b + nc - 1]) return this.H[b + nc - 1];
    let lo = 0;
    let hi = nc - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (U[b + m] <= u) lo = m;
      else hi = m;
    }
    const w = U[b + hi] - U[b + lo];
    const f = w > 1e-9 ? (u - U[b + lo]) / w : 0;
    return this.H[b + lo] + (this.H[b + hi] - this.H[b + lo]) * f;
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
    const U = this.U;
    const ub = gr * nc;
    const w = WB;
    w.set(hm.weights(s));
    const w0 = w[0];
    const w1 = w[1];
    const w2 = w[2];
    const w3 = w[3];
    const deckY = t.baseY(s);
    const chasmW = w2;
    const legacyGap = hm.chasmDepth(s) > 0;
    for (let j = 0; j < nc; j++) {
      const v = r * nc + j;
      const u = U[ub + j];
      const isSkirt = this.skirt && this.skirt[j];
      const h = H[gr * nc + j];
      // grid normal (central differences; one-sided at the ends)
      const jl = j > 0 ? j - 1 : j;
      const jr = j < nc - 1 ? j + 1 : j;
      let du = U[ub + jr] - U[ub + jl];
      let dhdu = du > 1e-6 ? (H[gr * nc + jr] - H[gr * nc + jl]) / du : 0;
      if (isSkirt) dhdu = 0;
      const dhds = (this._rowH(gr + 1, gr, j) - this._rowH(gr - 1, gr, j)) / (2 * ds);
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

      // --- ambient occlusion: grid concavity + macro horizon at ~24 m (soft: toy look)
      let occ = 0;
      occ += occTerm(this._rowH(gr - M, gr, j) - h, M * ds);
      occ += occTerm(this._rowH(gr + M, gr, j) - h, M * ds);
      const j2l = Math.max(0, j - 2);
      const j2r = Math.min(nc - 1, j + 2);
      occ += occTerm(H[gr * nc + j2l] - h, Math.abs(u - U[ub + j2l]));
      occ += occTerm(H[gr * nc + j2r] - h, Math.abs(u - U[ub + j2r]));
      const R = 26;
      let nOcc = 4;
      if (this.macroAO) {
        occ += occTerm(hm.heightAt(s, u - R, false) - h, R);
        occ += occTerm(hm.heightAt(s, u + R, false) - h, R);
        nOcc += 2;
      }
      const ao = clamp(1 - (occ / nOcc) * 1.1, 0.4, 1);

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

      // --- material weights + tone, blended by biome weight. On the snow biomes slope classes use
      // the flatter of the grid normal and a normal smoothed over ~24 m, so rock / forest come in
      // big clean patches instead of per-vertex blotches (canyon / chasm walls keep the grid one).
      const SR = 12;
      const sx = hm.heightAt(s, u + SR, false) - hm.heightAt(s, u - SR, false);
      const sz = hm.heightAt(s + SR, u, false) - hm.heightAt(s - SR, u, false);
      const nyS = Math.max(ny, (2 * SR) / Math.hypot(sx, sz, 2 * SR));
      const a = Math.abs(u);
      const d = a - LIP_U;
      const edge = this.EDGE[gr * 2 + (u < 0 ? 0 : 1)];
      const rel = h - edge;
      ACC[0] = ACC[1] = ACC[2] = ACC[3] = 0;
      for (let kk = 0; kk < 4; kk++) {
        const wk = w[kk];
        if (wk <= 0) continue;
        classify(hm, kk, s, u, d, rel, kk === B_ALPINE || kk === B_SUNSET ? nyS : ny, C4);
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
      let abyss;
      if (hm.rift) {
        // the Rift is flown rim to floor: depth reads as soft violet haze layers, never a fog wall
        abyss = smoothstep(20, 115, depth) * 0.6;
      } else {
        abyss = smoothstep(10, 60, depth) * (0.55 + 0.45 * smoothstep(40, 120, depth));
        // the sim's 42 m gap floor under the track reads as fog, not as ground
        if (legacyGap && a < 22 && depth > 20) abyss = Math.max(abyss, 0.96 * (1 - smoothstep(19, 22, a)) * smoothstep(20, 40, depth));
      }
      abyss *= chasmW;
      this.mat[o4] = Math.round(trackMask * 255);
      this.mat[o4 + 1] = Math.round(ao * 255);
      this.mat[o4 + 2] = Math.round(vis * 255);
      this.mat[o4 + 3] = Math.round(abyss * 255);
    }
  }
}
