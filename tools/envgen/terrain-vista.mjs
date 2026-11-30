#!/usr/bin/env node
// APEX DROP — far-vista generator (WS3), toy-world restyle.
//
// Builds one camera-centred panorama per biome out of a FEW BIG FORMS (no erosion, no noise
// detail): faceted pyramid peaks with 3-6 big planar faces and softly bevelled aretes, rounded
// clay domes, flat-topped stepped mesas and tall faceted ice spires, fused with a smooth union.
// The forms sit in 2-3 clear depth rings (low rounded hills, a middle range, the hero range at
// the back) so the aerial haze separates them into layers. Written to
//   public/assets/env/<biome>/vista.bin       polar mesh (heights, normals, masks)
// No textures: everything the shader needs is per vertex.
// Usage: node tools/envgen/terrain-vista.mjs [--biomes alpine,canyon,chasm,sunset]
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
//   u8   maskB[A*R*4]          glacier (sunset) / river (canyon), depth layer, facet tone, sun vis
// Vertex (a, r): theta = warpTheta(a / A), radius = r0 * (r1 / r0) ^ (r / (R - 1)).

import fs from 'node:fs';
import path from 'node:path';
import { fbm, smoothstep, lerp, clamp } from '../../src/render/next/terrain/noise.js';

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf('--' + k);
  return i >= 0 ? args[i + 1] : d;
};
const BIOMES = arg('biomes', 'alpine,canyon,chasm,sunset').split(',');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

const A = 352; // angular samples
const R = 64; // radial samples (steep forms at 2-3 km need ~70 m rings or silhouettes step)
const R0 = 900;
const R1 = 5600;
const WARP = 0.62;
const H_MIN = -200;
const H_STEP = 0.06;

// [azimuth, elevation] of each biome's sun (must match src/render/next/sky/params.js)
const SUN = { alpine: [52, 33], canyon: [-45, 57], chasm: [33, 18], sunset: [-47, 15] };

const rad = (d) => (d * Math.PI) / 180;
function at(azDeg, r) {
  return [Math.sin(rad(azDeg)) * r, Math.cos(rad(azDeg)) * r];
}

export function warpTheta(t) {
  const th = Math.PI * (2 * t - 1); // -pi..pi, 0 = forward
  return th - WARP * Math.sin(th);
}

function hash(i) {
  let h = Math.imul(i | 0, 374761393) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ------------------------------------------------------------------------- forms
// Each form returns its height at (x, f) and writes the facet id it is on into FACET.
let FACET = 0;

/** Smooth max (soft union with a fillet of about k metres). */
function smax(a, b, k) {
  const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1);
  return lerp(b, a, h) + k * h * (1 - h);
}

/**
 * Faceted peak: an irregular n-sided pyramid. Each face has its own slope; the aretes between
 * faces are softly bevelled (log-sum-exp over the faces, bevel ~ metres).
 */
function peak(x, f, P) {
  const { c, R: rr, H, n, rot, id, bevel = 70 } = P;
  const dx = x - c[0];
  const df = f - c[1];
  // early out only where every face is surely below 0 (n >= 3 faces, slopes >= 0.75):
  // max_i dot(p, dir_i) >= |p| cos(pi / n) >= |p| / 2
  if (dx * dx + df * df > rr * rr * 7.2) return -1e9;
  let best = -1e9;
  let bi = 0;
  let sum = 0;
  const k = bevel;
  // first pass: max for numerical stability
  const D = PEAK_D;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2 + (hash(id * 31 + i) - 0.5) * 0.5;
    const sl = 0.75 + 0.5 * hash(id * 17 + i); // per-face steepness
    const d = ((dx * Math.sin(a) + df * Math.cos(a)) / rr) * sl;
    D[i] = d;
    if (d > best) {
      best = d;
      bi = i;
    }
  }
  for (let i = 0; i < n; i++) sum += Math.exp(((D[i] - best) * rr) / k);
  const sm = best + (k / rr) * Math.log(sum);
  if (sm > 1.2) return -1e9;
  FACET = id * 8 + bi;
  return H * (1 - sm);
}
const PEAK_D = new Float64Array(8);

/** Rounded clay dome (squashed, optionally stretched along an angle). */
function dome(x, f, P) {
  const { c, R: rr, H, stretch = 1, rot = 0, id } = P;
  const dx = x - c[0];
  const df = f - c[1];
  const ca = Math.cos(rot);
  const sa = Math.sin(rot);
  const px = (dx * ca - df * sa) / stretch;
  const pf = dx * sa + df * ca;
  const q = (px * px + pf * pf) / (rr * rr);
  if (q >= 1) return -1e9 + 0 * id;
  FACET = id * 8;
  const t = 1 - q;
  return H * t * t * (1.5 - 0.5 * t);
}

/** Flat-topped mesa with rounded shoulders, in `tiers` stacked steps. */
function mesa(x, f, P) {
  const { c, R: rr, H, tiers = 2, stretch = 1.3, rot = 0, id } = P;
  const dx = x - c[0];
  const df = f - c[1];
  const ca = Math.cos(rot);
  const sa = Math.sin(rot);
  const px = (dx * ca - df * sa) / stretch;
  const pf = dx * sa + df * ca;
  // superellipse distance: boxy plan with round corners
  const e = 3.2;
  const d = Math.pow(Math.pow(Math.abs(px) / rr, e) + Math.pow(Math.abs(pf) / rr, e), 1 / e);
  if (d > 1.15) return -1e9;
  let h = 0;
  for (let t = 0; t < tiers; t++) {
    const r1 = 1 - t * (0.62 / tiers);
    h += (H / tiers) * smoothstep(r1, r1 - 0.09, d);
  }
  FACET = id * 8 + Math.min(7, Math.floor(h / (H / tiers)));
  return h - 25 * smoothstep(1.0, 1.15, d);
}

const FORMS = { peak, dome, mesa };

function ring(list, type, az0, az1, r0, r1, count, hLo, hHi, extra, seed) {
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const az = lerp(az0, az1, t) + (hash(seed + i * 7) - 0.5) * ((az1 - az0) / Math.max(1, count)) * 0.8;
    const r = lerp(r0, r1, hash(seed + i * 13));
    const H = lerp(hLo, hHi, hash(seed + i * 19));
    list.push({ type, c: at(az, r), H, R: H * (extra.aspect || 1.6) * (0.85 + 0.3 * hash(seed + i * 23)), n: extra.n ? extra.n + Math.floor(hash(seed + i * 29) * 2.99) : 0, rot: hash(seed + i * 37) * 6.283, stretch: extra.stretch || 1, tiers: extra.tiers || 2, bevel: extra.bevel, id: seed + i });
  }
}

function hero(list, type, az, r, H, Rr, n, rot, id, extra = {}) {
  list.push({ type, c: at(az, r), H, R: Rr, n, rot, id, ...extra });
}

// ------------------------------------------------------------------------- biome layouts
const LAYOUT = {
  alpine() {
    const L = [];
    // layer 3: the hero range at the back (faceted peaks, crisp aretes: lit gold / shadow blue faces)
    hero(L, 'peak', 19, 3900, 1550, 1800, 4, 0.4, 1, { bevel: 40 });
    hero(L, 'peak', 32, 4600, 1150, 1500, 3, 1.3, 2, { bevel: 40 });
    hero(L, 'peak', 44, 5100, 1000, 1400, 4, 2.2, 3, { bevel: 40 });
    hero(L, 'peak', -24, 4900, 1050, 1600, 4, 0.9, 4, { bevel: 40 });
    hero(L, 'peak', -6, 5300, 850, 1300, 3, 2.7, 5, { bevel: 40 });
    ring(L, 'peak', -170, 170, 4600, 5300, 24, 650, 1000, { n: 3, aspect: 1.5, bevel: 40 }, 100);
    // shoulder peaks in front of the heroes: a jagged saw-tooth skyline
    ring(L, 'peak', -70, 80, 3500, 4300, 18, 480, 820, { n: 3, aspect: 1.25, bevel: 32 }, 150);
    // layer 2: jagged middle range
    ring(L, 'peak', -175, 175, 2600, 3300, 30, 300, 560, { n: 3, aspect: 1.5, bevel: 30 }, 200);
    // layer 1: low chunky forested peaks
    ring(L, 'peak', -175, 175, 1350, 1900, 26, 150, 260, { n: 3, aspect: 2.1, bevel: 26 }, 300);
    return L;
  },
  canyon() {
    const L = [];
    // back rim: a wall of big stepped mesas
    ring(L, 'mesa', -175, 175, 4500, 5300, 18, 380, 480, { aspect: 2.0, tiers: 3, stretch: 1.6 }, 400);
    // middle mesas and buttes
    ring(L, 'mesa', -175, 175, 2600, 3400, 16, 230, 340, { aspect: 1.2, tiers: 2, stretch: 1.4 }, 500);
    hero(L, 'mesa', 28, 2900, 380, 520, 0, 0.3, 600, { tiers: 3, stretch: 1.7 });
    hero(L, 'mesa', -18, 3300, 330, 420, 0, 1.1, 601, { tiers: 2, stretch: 1.3 });
    // near buttes (low, chunky)
    ring(L, 'mesa', -175, 175, 1400, 2000, 14, 110, 180, { aspect: 0.9, tiers: 2, stretch: 1.2 }, 700);
    return L;
  },
  chasm() {
    const L = [];
    // tall faceted ice spires at the back
    hero(L, 'peak', -14, 3300, 1300, 1300, 4, 0.6, 1, { bevel: 45 });
    hero(L, 'peak', 48, 3900, 1200, 1250, 3, 1.9, 2, { bevel: 45 });
    hero(L, 'peak', 14, 4700, 1050, 1100, 4, 2.4, 3, { bevel: 45 });
    hero(L, 'peak', -40, 4200, 950, 1000, 3, 0.2, 4, { bevel: 45 });
    ring(L, 'peak', -170, 170, 4000, 5200, 26, 600, 1000, { n: 3, aspect: 0.95, bevel: 45 }, 800);
    // middle: shorter spires standing in the cloud sea
    ring(L, 'peak', -170, 170, 2200, 3000, 20, 260, 520, { n: 3, aspect: 0.9, bevel: 40 }, 900);
    return L;
  },
  sunset() {
    const L = [];
    // the alpenglow range on the right, behind the glacier
    for (const [az, r, H, Rr, n, rot, id] of [
      [24, 4300, 1850, 2000, 4, 0.3, 1],
      [38, 4700, 1700, 1800, 3, 1.4, 2],
      [52, 4500, 1500, 1700, 4, 2.2, 3],
      [12, 5000, 1350, 1600, 3, 0.8, 4],
      [66, 4200, 1250, 1500, 3, 1.9, 5],
    ])
      hero(L, 'peak', az, r, H, Rr, n, rot, id);
    ring(L, 'peak', 80, 330, 4500, 5300, 16, 600, 900, { n: 3, aspect: 1.8 }, 1000);
    // jagged middle range, lower toward the sun (left)
    ring(L, 'peak', -175, 175, 2500, 3200, 26, 260, 460, { n: 3, aspect: 1.6, bevel: 30 }, 1100);
    ring(L, 'peak', -175, 175, 1300, 1900, 22, 120, 220, { n: 3, aspect: 2.2, bevel: 26 }, 1200);
    return L;
  },
};

// sunset glacier and canyon river paths (grid metres)
const GLACIER = (() => {
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const [x, f] = at(lerp(38, 16, t) + 5 * Math.sin(t * 4.0), lerp(4400, 2000, t));
    pts.push([x, f, lerp(1250, 330, Math.pow(t, 0.8))]);
  }
  return pts;
})();
const RIVER = (() => {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const [x, f] = at(lerp(14, 52, t) + 6 * Math.sin(t * 7.0), lerp(1000, 5600, Math.pow(t, 0.85)));
    pts.push([x, f, 30]);
  }
  return pts;
})();

function pathDist(x, f, P) {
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

const BASE = { alpine: 40, canyon: 60, chasm: 30, sunset: 40 };

function makeShape(biome) {
  const forms = LAYOUT[biome]();
  // depth layer of each form from its distance: 0 near hills, 0.5 middle range, 1 back range
  for (const P of forms) {
    const rc = Math.hypot(P.c[0], P.c[1]);
    P.layer = rc < 2200 ? 0 : rc < 3800 ? 0.5 : 1;
  }
  return (x, f) => {
    let h = BASE[biome] + 25 * fbm(x / 2600, f / 2600, 1); // gentle valley floor
    let fac = 0;
    let fh = -1e9;
    let lay = 0;
    for (const P of forms) {
      const v = FORMS[P.type](x, f, P);
      if (v <= -1e8) continue;
      if (v > fh) {
        fh = v;
        fac = FACET;
        lay = P.layer;
      }
      h = smax(h, v, P.type === 'mesa' ? 18 : 60);
    }
    if (biome === 'sunset') {
      // glacier valley: a smooth trough down from the range
      const [d, gh] = pathDist(x, f, GLACIER);
      // (wide and gentle: steep trench walls cross the polar grid diagonally and read as teeth)
      if (d < 1100) {
        const valley = gh + Math.pow(d / 700, 2) * 420;
        h = lerp(h, Math.min(h, valley), smoothstep(1100, 500, d));
        if (d < 320) h = lerp(h, gh + 12 * Math.pow(d / 320, 2), smoothstep(320, 160, d));
      }
    }
    if (biome === 'canyon') {
      const [d] = pathDist(x, f, RIVER);
      if (d < 520) h = lerp(h, BASE.canyon - 25, smoothstep(520, 200, d));
    }
    FACET = fac;
    LAYER = fh > 0 ? lay : 0;
    return h;
  };
}
let LAYER = 0;

// ------------------------------------------------------------------------- bake
function build(biome) {
  const t0 = Date.now();
  const shape = makeShape(biome);
  const [sAz, sEl] = SUN[biome];
  const sunX = Math.sin(rad(sAz));
  const sunF = Math.cos(rad(sAz));
  const sunT = Math.tan(rad(Math.max(12, sEl)));
  const nv = A * R;
  const hU16 = new Uint16Array(nv);
  const nrm = new Int8Array(nv * 4);
  const mA = new Uint8Array(nv * 4);
  const mB = new Uint8Array(nv * 4);
  for (let a = 0; a < A; a++) {
    const th = warpTheta(a / A);
    const sx = Math.sin(th);
    const cf = Math.cos(th);
    for (let rr = 0; rr < R; rr++) {
      const r = R0 * Math.pow(R1 / R0, rr / (R - 1));
      const x = sx * r;
      const f = cf * r;
      const h = shape(x, f);
      const facet = FACET;
      const layer = LAYER;
      const v = a * R + rr;
      hU16[v] = clamp(Math.round((h - H_MIN) / H_STEP), 0, 65535);
      // normals over a stencil about one ring wide: creases then turn over 2-3 vertices, so the
      // shader's toon band draws a clean edge instead of a staircase along the triangle diagonals
      const e = clamp(r * 0.02, 22, 100);
      const hx = (shape(x + e, f) - shape(x - e, f)) / (2 * e);
      const hf = (shape(x, f + e) - shape(x, f - e)) / (2 * e);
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
      // soft horizon AO (6 directions, 3 distances)
      let occ = 0;
      for (let d = 0; d < 6; d++) {
        const ang = (d / 6) * Math.PI * 2;
        let m = 0;
        for (const dist of [120, 320, 700]) {
          const dh = shape(x + Math.cos(ang) * dist, f + Math.sin(ang) * dist) - h;
          if (dh > 0) m = Math.max(m, dh / Math.hypot(dh, dist));
        }
        occ += m;
      }
      const ao = clamp(1 - (occ / 6) * 0.9, 0.45, 1);
      // soft cast shadow from the big forms toward the biome sun
      let vis = 1;
      for (const dist of [90, 220, 450, 800, 1300]) {
        const th2 = shape(x + sunX * dist, f + sunF * dist);
        const ray = h + 4 + sunT * dist;
        // very soft penumbra: the edge must span several polar-grid vertices or the shader's toon
        // band turns it into grid teeth
        vis = Math.min(vis, clamp(1 - (th2 - ray) / (40 + dist * 0.2), 0, 1));
      }
      // masks: crisp, per big form
      const n2 = fbm(x / 900 + 5, f / 900 - 2, 1);
      let snow = 0;
      let rock = 0;
      let veg = 0;
      let water = 0;
      if (biome === 'alpine' || biome === 'sunset') {
        const line = (biome === 'alpine' ? 440 : 480) + 90 * n2;
        // wide transitions (2-3 vertices): the shader thresholds them into clean edges without
        // the polar grid's staircase
        const high = smoothstep(line - 90, line + 90, h);
        const steep = 1 - smoothstep(0.45, 0.7, ny);
        snow = high * (1 - steep * 0.85);
        rock = (1 - snow) * smoothstep(line - 340, line - 120, h);
        veg = (1 - snow) * (1 - rock);
        if (biome === 'sunset') {
          const [gd] = pathDist(x, f, GLACIER);
          water = 1 - smoothstep(120, 380, gd); // glacier
        }
      } else if (biome === 'canyon') {
        rock = 1 - smoothstep(0.6, 0.85, ny);
        veg = (1 - rock) * smoothstep(-0.1, 0.3, n2) * 0.9;
        const [rd] = pathDist(x, f, RIVER);
        water = 1 - smoothstep(10, 170, rd); // river (a soft mask: the shader thresholds it)
      } else {
        rock = 1 - smoothstep(0.35, 0.6, ny); // the steepest faces: darker ice
        snow = 1;
      }
      mA[v * 4] = Math.round(clamp(snow, 0, 1) * 255);
      mA[v * 4 + 1] = Math.round(clamp(rock, 0, 1) * 255);
      mA[v * 4 + 2] = Math.round(clamp(veg, 0, 1) * 255);
      mA[v * 4 + 3] = Math.round(ao * 255);
      mB[v * 4] = Math.round(clamp(water, 0, 1) * 255);
      mB[v * 4 + 1] = Math.round(layer * 255);
      mB[v * 4 + 2] = Math.round(hash(facet + 977) * 255);
      mB[v * 4 + 3] = Math.round(vis * 255);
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
  console.log(`${biome}: ${(buf.length / 1024).toFixed(0)} KB, ${A}x${R} verts, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

for (const b of BIOMES) build(b);
