// APEX DROP next — tileable cloud noise texture for the sky shaders (owned by WS1).
//
// One 256x256 RGBA8 texture built once at load (about 10 ms), mipmapped, REPEAT-wrapped.
// Each channel is one octave of seamless gradient noise, periods 4 / 8 / 16 / 32 cells per tile,
// so a single tap returns a four-octave fBm (dot with weights), and mip filtering anti-aliases
// clouds near the horizon for free. Texture taps are much cheaper than hash noise on phones.

import * as THREE from 'three';

const SIZE = 256;
let cached = null;

function makeHash(seed) {
  return (x, y) => {
    let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

function octave(period, seed, out, ch) {
  const hash = makeHash(seed);
  const gx = new Float32Array(period * period);
  const gy = new Float32Array(period * period);
  for (let j = 0; j < period; j++) {
    for (let i = 0; i < period; i++) {
      const a = hash(i, j) * Math.PI * 2;
      gx[j * period + i] = Math.cos(a);
      gy[j * period + i] = Math.sin(a);
    }
  }
  const cell = SIZE / period;
  const vals = new Float32Array(SIZE * SIZE);
  let lo = Infinity;
  let hi = -Infinity;
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < SIZE; y++) {
    const fy = y / cell;
    const j0 = Math.floor(fy);
    const ty = fy - j0;
    const j1 = (j0 + 1) % period;
    const v = fade(ty);
    for (let x = 0; x < SIZE; x++) {
      const fx = x / cell;
      const i0 = Math.floor(fx);
      const tx = fx - i0;
      const i1 = (i0 + 1) % period;
      const g = (i, j, dx, dy) => gx[j * period + i] * dx + gy[j * period + i] * dy;
      const n00 = g(i0, j0, tx, ty);
      const n10 = g(i1, j0, tx - 1, ty);
      const n01 = g(i0, j1, tx, ty - 1);
      const n11 = g(i1, j1, tx - 1, ty - 1);
      const u = fade(tx);
      const a = n00 + (n10 - n00) * u;
      const b = n01 + (n11 - n01) * u;
      const n = a + (b - a) * v;
      vals[y * SIZE + x] = n;
      if (n < lo) lo = n;
      if (n > hi) hi = n;
    }
  }
  const s = 1 / Math.max(1e-6, hi - lo);
  for (let k = 0; k < SIZE * SIZE; k++) out[k * 4 + ch] = Math.round((vals[k] - lo) * s * 255);
}

/** The shared sky noise texture (created on first use). */
export function getSkyNoise() {
  if (cached) return cached;
  const data = new Uint8Array(SIZE * SIZE * 4);
  octave(4, 11, data, 0);
  octave(8, 23, data, 1);
  octave(16, 37, data, 2);
  octave(32, 53, data, 3);
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  tex.name = 'sky:noise';
  tex.needsUpdate = true;
  cached = tex;
  return tex;
}

/** GLSL: four-octave fBm from one tap (expects `uniform sampler2D uNoise`). */
export const NOISE_GLSL = /* glsl */ `
float skyFbm(vec2 p) { return dot(texture2D(uNoise, p), vec4(0.5333, 0.2667, 0.1333, 0.0667)); }
float skyFbmLo(vec2 p) { return dot(texture2D(uNoise, p).rg, vec2(0.6667, 0.3333)); }
`;
