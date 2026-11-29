#!/usr/bin/env node
// APEX DROP — far-vista generator (WS3). Builds one eroded mountain heightfield per biome and
// samples it onto a camera-centred polar mesh (dense toward the forward view), writing
//   public/assets/env/<biome>/vista.bin       polar mesh (heights, normals, masks)
//   public/assets/env/<biome>/vista-detail.png 1024^2 RGB over the whole grid (12.5 m texels):
//       R,G = world normal x,z (*0.5+0.5), B = baked sun visibility (cast shadows for that biome's
//       fixed sun, soft). The runtime shades with it per pixel, so ridges, gullies, rock ribs and
//       long low-sun shadows read far below the mesh resolution.
// Usage: node tools/envgen/terrain-vista.mjs [--biomes alpine,canyon,chasm,sunset] [--preview dir]
//
// Coordinates: x = right, f = forward (world -Z), metres, camera at the origin. Heights are metres
// above the vista base plane (the runtime places that plane VISTA_BASE m below the camera).
// Deterministic: fixed seeds, no Math.random.
//
// File layout (little endian):
//   'VST2', u32 A, u32 R, f32 r0, f32 r1, f32 warp, f32 hMin, f32 hStep
//   u16  height[A*R]            h = hMin + v * hStep
//   i8   normal[A*R*4]          xyz (w unused), normalised * 127
//   u8   maskA[A*R*4]          snow, rock, forest/vegetation, ao
//   u8   maskB[A*R*4]          glacier, flow, strata phase, spare
// Vertex (a, r): theta = warpTheta(a / A), radius = r0 * (r1 / r0) ^ (r / (R - 1)).

import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fbm, ridged, gnoise, smoothstep, terrace, lerp, clamp } from '../../src/render/next/terrain/noise.js';

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf('--' + k);
  return i >= 0 ? args[i + 1] : d;
};
const BIOMES = arg('biomes', 'alpine,canyon,chasm,sunset').split(',');
const PREVIEW = arg('preview', '');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

const N = 1024; // grid cells per side
const L = 12800; // metres covered by the grid (camera at the centre)
const CELL = L / N;
const A = 480; // angular samples
const R = 60; // radial samples
const R0 = 900;
const R1 = 5600;
const WARP = 0.62;
const H_MIN = -200;
const H_STEP = 0.06;

const rad = (d) => (d * Math.PI) / 180;
function dirTo(azDeg, r) {
  return [Math.sin(rad(azDeg)) * r, Math.cos(rad(azDeg)) * r];
}

export function warpTheta(t) {
  const th = Math.PI * (2 * t - 1); // -pi..pi, 0 = forward
  return th - WARP * Math.sin(th);
}

// ------------------------------------------------------------------------- base shapes

function warpXY(x, f, s, amp, seed) {
  return [x + amp * fbm(x / s + seed, f / s - seed, 3), f + amp * fbm(x / s - 3.1 + seed, f / s + 7.7, 3)];
}

/**
 * A horn peak: a pyramidal summit with nR aretes radiating from it and cirque bowls between them.
 * (wx, wf): warped position; (cx, cf): summit; R: base radius; H: summit height.
 */
function horn(wx, wf, cx, cf, R, H, nR, rot, seed) {
  const dx = wx - cx;
  const df = wf - cf;
  const d = Math.hypot(dx, df);
  if (d >= R) return 0;
  const t = 1 - d / R;
  const phi = Math.atan2(dx, df);
  const ph = (phi * nR) / 2 + rot + 0.55 * fbm(d / 700 + seed, phi * 0.9 + seed, 3);
  const arete = 1 - Math.abs(Math.sin(ph)); // 1 on a ridge line, 0 in the bowl between
  const prof = Math.pow(t, 1.35);
  // bowls are carved away from the summit; near the top the horn stays a sharp pyramid
  const bowl = 0.5 + 0.5 * Math.pow(arete, 0.55);
  const shape = prof * lerp(bowl, 1, Math.pow(t, 4));
  const rough = 0.84 + 0.26 * ridged(wx / 380 + seed, wf / 380 - seed, 5);
  return H * shape * rough;
}

/** Jagged crest detail on high ground: ridged noise whose amplitude grows with height. */
function crest(h, wx, wf, amp, scale, seed) {
  const k = smoothstep(250, 1100, h);
  if (k <= 0) return h;
  const r = ridged(wx / scale + seed, wf / scale - seed, 5);
  return h + (r * r - 0.25) * amp * k;
}

const SHAPES = {
  alpine(x, f) {
    const r = Math.hypot(x, f);
    const [wx, wf] = warpXY(x, f, 2200, 420, 1.3);
    const ring = smoothstep(1500, 3000, r) * (1 - smoothstep(5800, 6300, r));
    let h = ring * (240 + 200 * fbm(wx / 2600, wf / 2600, 3));
    h += ring * Math.pow(ridged(wx / 1300, wf / 1300, 6), 1.6) * 820;
    // dominant horn right of centre with a long serrated ridge falling away to the right
    const [mx, mf] = dirTo(19, 3800);
    const peak = horn(wx, wf, mx, mf, 2500, 1500, 4, 0.4, 2.1);
    const [sx, sf] = dirTo(31, 4500);
    const peak2 = horn(wx, wf, sx, sf, 1900, 1050, 3, 1.3, 5.7);
    const [tx, tf] = dirTo(41, 5000);
    const peak3 = horn(wx, wf, tx, tf, 1700, 900, 3, 2.2, 8.3);
    const [lx, lf] = dirTo(-26, 4900);
    const peak4 = horn(wx, wf, lx, lf, 2000, 950, 4, 0.9, 3.9);
    const [kx, kf] = dirTo(-5, 5400);
    const peak5 = horn(wx, wf, kx, kf, 1700, 780, 3, 2.7, 6.1);
    const pk = Math.max(peak, peak2, peak3, peak4, peak5);
    h = Math.max(h, pk) + 0.18 * Math.min(h, pk);
    h = crest(h, wx, wf, 160, 330, 4.4);
    // rolling forested foothills in the valley in front
    const near = 1 - smoothstep(1600, 2700, r);
    h = lerp(h, 90 + 110 * fbm(x / 900, f / 900, 4) + 70 * ridged(x / 500, f / 500, 3), near * 0.85);
    return h;
  },
  canyon(x, f) {
    const r = Math.hypot(x, f);
    const [wx, wf] = warpXY(x, f, 2600, 380, 4.2);
    let plateau = 420 + 90 * fbm(wx / 3200, wf / 3200, 2);
    // canyon network
    const c = Math.abs(fbm(wx / 2100, wf / 2100, 4));
    const cut = 1 - smoothstep(0.035, 0.17, c);
    const c2 = Math.abs(fbm(wx / 900 + 9, wf / 900 - 4, 3));
    const cut2 = (1 - smoothstep(0.03, 0.12, c2)) * 0.6;
    let h = plateau * (1 - 0.82 * Math.max(cut, cut2));
    // buttes and spires standing on the floor and plateau
    const b = ridged(wx / 700, wf / 700, 3);
    h += Math.max(0, b - 0.72) * 700 * (0.5 + 0.5 * smoothstep(0.2, 0.6, cut + 0.3));
    // far rim higher, receding layers
    h += 140 * smoothstep(3500, 5500, r) * (0.6 + 0.4 * fbm(wx / 1500, wf / 1500, 2));
    // the near ground is the real canyon (shell); keep the vista low there
    h *= 0.3 + 0.7 * smoothstep(1100, 2600, r);
    return h;
  },
  chasm(x, f) {
    const r = Math.hypot(x, f);
    const [wx, wf] = warpXY(x, f, 1800, 450, 7.9);
    const ring = smoothstep(1200, 2600, r);
    let h = 60 + 90 * fbm(wx / 1400, wf / 1400, 3);
    const sp = Math.pow(ridged(wx / 1100, wf / 1100, 6), 2.0);
    h += ring * sp * 1000;
    const [mx, mf] = dirTo(-14, 3300);
    h = Math.max(h, horn(wx, wf, mx, mf, 1700, 1250, 4, 0.6, 1.7));
    const [nx, nf] = dirTo(48, 3900);
    h = Math.max(h, horn(wx, wf, nx, nf, 1900, 1150, 3, 1.9, 4.2));
    const [ox, of] = dirTo(14, 4700);
    h = Math.max(h, horn(wx, wf, ox, of, 1500, 980, 4, 2.4, 6.6));
    const [px, pf] = dirTo(-40, 4200);
    h = Math.max(h, horn(wx, wf, px, pf, 1500, 900, 3, 0.2, 9.1));
    return crest(h, wx, wf, 140, 300, 2.2);
  },
  sunset(x, f) {
    const r = Math.hypot(x, f);
    const az = (Math.atan2(x, f) * 180) / Math.PI;
    const [wx, wf] = warpXY(x, f, 2000, 400, 2.6);
    const ring = smoothstep(1500, 3000, r) * (1 - smoothstep(5800, 6300, r));
    let h = ring * (220 + 180 * fbm(wx / 2400, wf / 2400, 3));
    h += ring * Math.pow(ridged(wx / 1200, wf / 1200, 6), 1.6) * 650;
    // the alpenglow range on the right: a serrated wall of horns behind the glacier
    const right = smoothstep(-5, 15, az) * (1 - smoothstep(85, 110, az)) * smoothstep(2300, 3400, r);
    h += right * (700 + 650 * Math.pow(ridged(wx / 800, wf / 800, 6), 1.4));
    const horns = [
      [24, 4300, 2000, 1850, 4, 0.3, 1.1],
      [38, 4700, 1700, 1700, 3, 1.4, 2.9],
      [52, 4500, 1600, 1500, 4, 2.2, 4.4],
      [12, 5000, 1500, 1350, 3, 0.8, 6.3],
      [66, 4200, 1500, 1250, 3, 1.9, 7.7],
    ];
    let pk = 0;
    for (const [paz, pr, R, H, n, rot, sd] of horns) {
      const [px, pf] = dirTo(paz, pr);
      pk = Math.max(pk, horn(wx, wf, px, pf, R, H, n, rot, sd));
    }
    h = Math.max(h, pk) + 0.2 * Math.min(h, pk);
    h = crest(h, wx, wf, 190, 300, 5.5);
    // lower hills toward the sun (left)
    const left = smoothstep(-20, -60, az);
    h *= 1 - 0.35 * left;
    const near = 1 - smoothstep(1500, 2500, r);
    h = lerp(h, 80 + 120 * fbm(x / 800, f / 800, 4), near * 0.85);
    return h;
  },
};

// glacier path for sunset (in grid metres): from high in the range down toward the valley
const GLACIER = (() => {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const az = lerp(40, 16, t) + 7 * Math.sin(t * 5.0);
    const r = lerp(4600, 2100, t);
    const [x, f] = dirTo(az, r);
    pts.push([x, f, lerp(1500, 420, Math.pow(t, 0.8))]);
  }
  return pts;
})();

const RIVER = (() => {
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const az = lerp(14, 52, t) + 7 * Math.sin(t * 9.0) + 3 * Math.sin(t * 23.0);
    const r = lerp(1000, 5600, Math.pow(t, 0.85));
    const [x, f] = dirTo(az, r);
    pts.push([x, f, lerp(30, 70, t)]);
  }
  return pts;
})();

function glacierDist(x, f, P = GLACIER) {
  let best = 1e9;
  let bh = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, af, ah] = P[i];
    const [bx, bf, bhh] = P[i + 1];
    const vx = bx - ax;
    const vf = bf - af;
    const t = clamp(((x - ax) * vx + (f - af) * vf) / (vx * vx + vf * vf), 0, 1);
    const d = Math.hypot(x - ax - vx * t, f - af - vf * t);
    if (d < best) {
      best = d;
      bh = lerp(ah, bhh, t);
    }
  }
  return [best, bh];
}

// ------------------------------------------------------------------------- erosion

function erode(H, n, droplets, seed) {
  // Droplet hydraulic erosion (after Hans Beyer / S. Lague). Heights normalised to ~0..1.
  let st = seed >>> 0;
  const rnd = () => ((st = (st * 1664525 + 1013904223) >>> 0) / 4294967296);
  const radius = 3;
  const brushI = [];
  const brushW = [];
  let wsum = 0;
  for (let y = -radius; y <= radius; y++)
    for (let x = -radius; x <= radius; x++) {
      const d = Math.hypot(x, y);
      if (d <= radius) {
        brushI.push([x, y]);
        const w = 1 - d / radius;
        brushW.push(w);
        wsum += w;
      }
    }
  for (let i = 0; i < brushW.length; i++) brushW[i] /= wsum;
  const flux = new Float32Array(n * n);
  const inertia = 0.06;
  const capF = 4;
  const minCap = 0.01;
  const depS = 0.3;
  const eroS = 0.3;
  const evap = 0.02;
  const grav = 4;
  const life = 48;
  const hg = (px, py) => {
    const ix = px | 0;
    const iy = py | 0;
    const fx = px - ix;
    const fy = py - iy;
    const i = iy * n + ix;
    const a = H[i];
    const b = H[i + 1];
    const c = H[i + n];
    const d = H[i + n + 1];
    return [a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy, (b - a) * (1 - fy) + (d - c) * fy, (c - a) * (1 - fx) + (d - b) * fx];
  };
  for (let k = 0; k < droplets; k++) {
    let px = 2 + rnd() * (n - 5);
    let py = 2 + rnd() * (n - 5);
    let dx = 0;
    let dy = 0;
    let speed = 1;
    let water = 1;
    let sed = 0;
    for (let l = 0; l < life; l++) {
      const ix = px | 0;
      const iy = py | 0;
      const fx = px - ix;
      const fy = py - iy;
      const [h, gx, gy] = hg(px, py);
      dx = dx * inertia - gx * (1 - inertia);
      dy = dy * inertia - gy * (1 - inertia);
      const len = Math.hypot(dx, dy);
      if (len < 1e-9) break;
      dx /= len;
      dy /= len;
      px += dx;
      py += dy;
      if (px < 2 || py < 2 || px > n - 3 || py > n - 3) break;
      const [nh] = hg(px, py);
      const dh = nh - h;
      flux[iy * n + ix] += water;
      const cap = Math.max(-dh * speed * water * capF, minCap);
      if (sed > cap || dh > 0) {
        const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * depS;
        sed -= dep;
        const i = iy * n + ix;
        H[i] += dep * (1 - fx) * (1 - fy);
        H[i + 1] += dep * fx * (1 - fy);
        H[i + n] += dep * (1 - fx) * fy;
        H[i + n + 1] += dep * fx * fy;
      } else {
        const amt = Math.min((cap - sed) * eroS, -dh);
        for (let b = 0; b < brushI.length; b++) {
          const xx = ix + brushI[b][0];
          const yy = iy + brushI[b][1];
          if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
          const i = yy * n + xx;
          const we = amt * brushW[b];
          const de = H[i] < we ? H[i] : we;
          H[i] -= de;
          sed += de;
        }
      }
      speed = Math.sqrt(Math.max(0, speed * speed + dh * grav));
      water *= 1 - evap;
    }
  }
  return flux;
}

function blur(src, n, rads) {
  const tmp = new Float32Array(n * n);
  const out = new Float32Array(n * n);
  const k = rads;
  for (let y = 0; y < n; y++) {
    let acc = 0;
    for (let x = -k; x <= k; x++) acc += src[y * n + clamp(x, 0, n - 1)];
    for (let x = 0; x < n; x++) {
      tmp[y * n + x] = acc / (2 * k + 1);
      acc += src[y * n + clamp(x + k + 1, 0, n - 1)] - src[y * n + clamp(x - k, 0, n - 1)];
    }
  }
  for (let x = 0; x < n; x++) {
    let acc = 0;
    for (let y = -k; y <= k; y++) acc += tmp[clamp(y, 0, n - 1) * n + x];
    for (let y = 0; y < n; y++) {
      out[y * n + x] = acc / (2 * k + 1);
      acc += tmp[clamp(y + k + 1, 0, n - 1) * n + x] - tmp[clamp(y - k, 0, n - 1) * n + x];
    }
  }
  return out;
}


// ------------------------------------------------------------------------- detail texture

/** Sun (azimuth from forward, + right; elevation) per biome: must match sky/params.js. */
const SUN = {
  // [azimuth, elevation, longest shadow march in m: a low sun only self-shadows the range so the
  // sun-facing walls keep their alpenglow instead of sinking under far foothills]
  alpine: [52, 33, 3000],
  canyon: [-45, 57, 2000],
  chasm: [33, 18, 1600],
  sunset: [-47, 15, 1300], // (baked a few degrees higher than the 10.5 deg sun: softer, fewer cast shadows)
};

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** Minimal PNG writer (8-bit, ch = 1 grey or 3 RGB), 'Up' filter on every row. */
export function encodePNG(w, h, ch, px) {
  const stride = w * ch;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 2;
    for (let x = 0; x < stride; x++) {
      const v = px[y * stride + x];
      const up = y > 0 ? px[(y - 1) * stride + x] : 0;
      raw[y * (stride + 1) + 1 + x] = (v - up) & 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = ch === 3 ? 2 : 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Per-texel world normal (x, z) and soft sun visibility for the biome's fixed sun, at grid
 * resolution. PNG row 0 = the farthest-forward grid row, so with three's default flipY the
 * texture's v runs with grid j (forward).
 */
function bakeDetail(H, sun) {
  const az = rad(sun[0]);
  const el = rad(sun[1]);
  const sx = Math.sin(az);
  const sf = Math.cos(az);
  const tanE = Math.tan(el);
  const px = new Uint8Array(N * N * 3);
  const shade = new Uint8Array(N * N);
  const hb = (gx, gy) => {
    if (gx < 0 || gy < 0 || gx >= N - 1 || gy >= N - 1) return -1e9;
    const ix = gx | 0;
    const iy = gy | 0;
    const fx = gx - ix;
    const fy = gy - iy;
    const i = iy * N + ix;
    return H[i] * (1 - fx) * (1 - fy) + H[i + 1] * fx * (1 - fy) + H[i + N] * (1 - fx) * fy + H[i + N + 1] * fx * fy;
  };
  const L = [sx * Math.cos(el), Math.sin(el), -sf * Math.cos(el)];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(N - 1, i + 1);
      const j0 = Math.max(0, j - 1);
      const j1 = Math.min(N - 1, j + 1);
      const hx = (H[j * N + i1] - H[j * N + i0]) / ((i1 - i0) * CELL);
      const hf = (H[j1 * N + i] - H[j0 * N + i]) / ((j1 - j0) * CELL);
      let nx = -hx;
      let ny = 1;
      let nz = hf;
      const il = 1 / Math.hypot(nx, ny, nz);
      nx *= il;
      ny *= il;
      nz *= il;
      // soft cast shadow: march toward the sun, penumbra grows with distance
      const h0 = H[k] + 2;
      let occ = 0;
      let t = CELL;
      while (t < sun[2]) {
        const hh = hb(i + (sx * t) / CELL, j + (sf * t) / CELL);
        if (hh < -1e8) break;
        const o = (hh - (h0 + t * tanE)) / (6 + t * 0.045);
        if (o > occ) occ = o;
        if (occ >= 1) break;
        t += Math.max(CELL, t * 0.07);
      }
      const vis = 1 - smoothstep(0, 1, occ);
      const row = (N - 1 - j) * N + i;
      px[row * 3] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255);
      px[row * 3 + 1] = clamp(Math.round((nz * 0.5 + 0.5) * 255), 0, 255);
      px[row * 3 + 2] = Math.round(vis * 255);
      const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * vis;
      shade[row] = clamp(Math.round(40 + 215 * lam), 0, 255);
    }
  }
  return { png: encodePNG(N, N, 3, px), shade: encodePNG(N, N, 1, shade) };
}

// ------------------------------------------------------------------------- per-biome build

function build(biome) {
  const t0 = Date.now();
  const shape = SHAPES[biome];
  const H = new Float32Array(N * N);
  const SCALE = 2200;
  for (let j = 0; j < N; j++) {
    const f = (j + 0.5) * CELL - L / 2;
    for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * CELL - L / 2;
      H[j * N + i] = shape(x, f) / SCALE;
    }
  }
  const flux = erode(H, N, biome === 'canyon' ? 420000 : 900000, 1234 + biome.length * 77);
  for (let i = 0; i < H.length; i++) H[i] *= SCALE;
  if (biome !== 'canyon') {
    // unsharp mask on high ground: crisp aretes and deeper couloirs after the erosion
    const Hb = blur(H, N, 2);
    for (let i = 0; i < H.length; i++) {
      const k = smoothstep(180, 700, H[i]);
      H[i] += (H[i] - Hb[i]) * 1.1 * k;
    }
  }
  // post shaping
  let W = null;
  if (biome === 'canyon') {
    W = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        const x = (i + 0.5) * CELL - L / 2;
        const f = (j + 0.5) * CELL - L / 2;
        // the big river canyon: stepped walls down to a green floor and a blue-white river
        const [d, rh] = glacierDist(x, f, RIVER);
        if (d < 900) {
          const wall = rh + Math.max(0, d - 70) * 0.9 + 25 * gnoise(x / 260, f / 260);
          H[k] = Math.min(H[k], lerp(H[k], wall, 1 - smoothstep(600, 900, d)));
          W[k] = 1 - smoothstep(16, 30, d);
        }
        const tw = terrace(H[k] + 14 * gnoise(x / 400, f / 400), 46, 0.86);
        const floor = 1 - smoothstep(60, 130, d);
        H[k] = lerp(H[k], tw, 0.8 * (1 - floor));
      }
  }
  let G = null;
  if (biome === 'sunset') {
    G = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        const x = (i + 0.5) * CELL - L / 2;
        const f = (j + 0.5) * CELL - L / 2;
        if (Math.hypot(x, f) < 1500) continue;
        const [d, gh] = glacierDist(x, f);
        if (d > 700) continue;
        const valley = gh + Math.pow(d / 330, 2) * 520;
        const m = 1 - smoothstep(150, 240, d);
        H[k] = Math.min(H[k], lerp(H[k], valley, smoothstep(700, 250, d)));
        if (m > 0) H[k] = lerp(H[k], gh + 18 * Math.pow(d / 240, 2) + 6 * gnoise(x / 120, f / 120), m);
        G[k] = m;
      }
  }
  const Hs = blur(H, N, 1);
  const fluxB = blur(flux, N, 2);

  const sample = (arr, x, f) => {
    const gx = clamp((x + L / 2) / CELL - 0.5, 0, N - 1.001);
    const gy = clamp((f + L / 2) / CELL - 0.5, 0, N - 1.001);
    const ix = gx | 0;
    const iy = gy | 0;
    const fx = gx - ix;
    const fy = gy - iy;
    const i = iy * N + ix;
    return arr[i] * (1 - fx) * (1 - fy) + arr[i + 1] * fx * (1 - fy) + arr[i + N] * (1 - fx) * fy + arr[i + N + 1] * fx * fy;
  };

  const nv = A * R;
  const hU16 = new Uint16Array(nv);
  const nrm = new Int8Array(nv * 4);
  const mA = new Uint8Array(nv * 4);
  const mB = new Uint8Array(nv * 4);
  const dirs = 8;
  for (let a = 0; a < A; a++) {
    const th = warpTheta(a / A);
    const th2 = warpTheta((a + 1) / A);
    const sx = Math.sin(th);
    const cf = Math.cos(th);
    for (let rr = 0; rr < R; rr++) {
      const r = R0 * Math.pow(R1 / R0, rr / (R - 1));
      const rNext = R0 * Math.pow(R1 / R0, (rr + 1) / (R - 1));
      const x = sx * r;
      const f = cf * r;
      // conservative height over the vertex footprint keeps ridges and silhouettes
      const fr = (rNext - r) * 0.5;
      const fa = Math.abs(th2 - th) * r * 0.5;
      let hmax = -1e9;
      let hsum = 0;
      let cnt = 0;
      for (let q = -2; q <= 2; q++)
        for (let p = -1; p <= 1; p++) {
          const xx = x + sx * (q / 2) * fr + cf * (p * fa);
          const ff = f + cf * (q / 2) * fr - sx * (p * fa);
          const hh = sample(H, xx, ff);
          hmax = Math.max(hmax, hh);
          hsum += hh;
          cnt++;
        }
      const h = lerp(hsum / cnt, hmax, 0.7);
      const v = a * R + rr;
      hU16[v] = clamp(Math.round((h - H_MIN) / H_STEP), 0, 65535);
      // normal from the lightly blurred grid at ~2 cells
      const e = CELL * 1.5;
      const hx = (sample(Hs, x + e, f) - sample(Hs, x - e, f)) / (2 * e);
      const hf = (sample(Hs, x, f + e) - sample(Hs, x, f - e)) / (2 * e);
      // world: x right, -Z forward => dy/dz = -hf
      let nx = -hx;
      let ny = 1;
      let nz = hf;
      const il = 1 / Math.hypot(nx, ny, nz);
      nx *= il;
      ny *= il;
      nz *= il;
      nrm[v * 4] = Math.round(nx * 127);
      nrm[v * 4 + 1] = Math.round(ny * 127);
      nrm[v * 4 + 2] = Math.round(nz * 127);
      // horizon AO
      let occ = 0;
      for (let d = 0; d < dirs; d++) {
        const ang = (d / dirs) * Math.PI * 2;
        const ux = Math.cos(ang);
        const uf = Math.sin(ang);
        let m = 0;
        for (const dist of [40, 110, 260, 520]) {
          const dh = sample(Hs, x + ux * dist, f + uf * dist) - h;
          if (dh > 0) m = Math.max(m, dh / Math.hypot(dh, dist));
        }
        occ += m;
      }
      const ao = clamp(1 - (occ / dirs) * 1.3, 0.2, 1);
      const fl = Math.log1p(sample(fluxB, x, f)) / 4.5;
      const noiseA = fbm(x / 300, f / 300, 3);
      const noiseB = fbm(x / 90 + 5, f / 90 - 2, 2);
      let snow = 0;
      let rock = 0;
      let veg = 0;
      let glacier = 0;
      if (biome === 'alpine' || biome === 'sunset') {
        const steep = 1 - smoothstep(0.42, 0.68 + 0.08 * noiseB, ny);
        rock = steep;
        const treeline = (biome === 'alpine' ? 720 : 620) + 160 * noiseA;
        veg = (1 - smoothstep(treeline - 60, treeline + 40, h)) * smoothstep(0.55, 0.72, ny) * smoothstep(-0.3, 0.1, noiseA + 0.3 * noiseB);
        veg *= 1 - smoothstep(0.55, 1.0, fl) * 0.6; // avalanche paths / streams stay white
        snow = (1 - rock) * (1 - veg);
        if (G) glacier = sample(G, x, f);
      } else if (biome === 'canyon') {
        rock = 1 - smoothstep(0.5, 0.78, ny);
        veg = smoothstep(0.85, 0.95, ny) * smoothstep(0.1, 0.5, noiseB) * 0.7;
        const [rd] = glacierDist(x, f, RIVER);
        veg = Math.max(veg, (1 - smoothstep(30, 140, rd)) * smoothstep(0.7, 0.85, ny) * (0.6 + 0.4 * noiseB));
        glacier = sample(W, x, f); // canyon: river water mask
      } else {
        rock = 1 - smoothstep(0.38, 0.62 + 0.08 * noiseB, ny);
        snow = 1 - rock;
      }
      mA[v * 4] = Math.round(clamp(snow, 0, 1) * 255);
      mA[v * 4 + 1] = Math.round(clamp(rock, 0, 1) * 255);
      mA[v * 4 + 2] = Math.round(clamp(veg, 0, 1) * 255);
      mA[v * 4 + 3] = Math.round(ao * 255);
      mB[v * 4] = Math.round(clamp(glacier, 0, 1) * 255);
      mB[v * 4 + 1] = Math.round(clamp(fl, 0, 1) * 255);
      mB[v * 4 + 2] = Math.round((0.5 + 0.5 * noiseA) * 255);
      mB[v * 4 + 3] = 0;
    }
  }
  const head = Buffer.alloc(4 + 4 * 7);
  head.write('VST2', 0, 'ascii');
  head.writeUInt32LE(A, 4);
  head.writeUInt32LE(R, 8);
  head.writeFloatLE(R0, 12);
  head.writeFloatLE(R1, 16);
  head.writeFloatLE(WARP, 20);
  head.writeFloatLE(H_MIN, 24);
  head.writeFloatLE(H_STEP, 28);
  const buf = Buffer.concat([head, Buffer.from(hU16.buffer), Buffer.from(nrm.buffer), Buffer.from(mA.buffer), Buffer.from(mB.buffer)]);
  const dir = path.join(ROOT, 'public/assets/env', biome);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'vista.bin'), buf);
  const det = bakeDetail(H, SUN[biome]);
  fs.writeFileSync(path.join(dir, 'vista-detail.png'), det.png);
  if (PREVIEW) {
    fs.mkdirSync(PREVIEW, { recursive: true });
    fs.writeFileSync(path.join(PREVIEW, `${biome}-shade.png`), det.shade);
    fs.mkdirSync(PREVIEW, { recursive: true });
    const pgm = Buffer.alloc(N * N);
    let hi = 0;
    for (let i = 0; i < H.length; i++) hi = Math.max(hi, H[i]);
    for (let i = 0; i < H.length; i++) pgm[i] = clamp(Math.round((H[i] / hi) * 255), 0, 255);
    fs.writeFileSync(path.join(PREVIEW, `${biome}.pgm`), Buffer.concat([Buffer.from(`P5 ${N} ${N} 255\n`), pgm]));
  }
  console.log(`${biome}: ${(buf.length / 1024).toFixed(0)} KB + detail ${(det.png.length / 1024).toFixed(0)} KB, ${A}x${R} verts, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

for (const b of BIOMES) build(b);
