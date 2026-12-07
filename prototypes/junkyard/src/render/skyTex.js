// Glacier look plan PR 2: the high-cloud texture and the cloud-bank atlas, painted once at load from a seed (no image files).
//   cirrusTexture(): 512 x 256 RGBA, tiling (the plan said 1024 x 512; that costs 230 ms of load on a laptop CPU, this about 55 ms, and the texture is smooth). R = thin streaky cirrus (stretched noise, coverage about 0.43), G = soft low-frequency cloud mass
//   (coverage about 0.3). One texture read in the sky shader. 
import * as THREE from 'three';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A tileable value-noise lattice of `n x m` cells, sampled with smooth interpolation (x wraps over `n`, y over `m`). */
function lattice(n, m, r) {
  const v = new Float32Array(n * m); for (let i = 0; i < v.length; i++) v[i] = r();
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
    const x0 = ((xi % n) + n) % n, x1 = (x0 + 1) % n, y0 = ((yi % m) + m) % m, y1 = (y0 + 1) % m;
    const a = v[y0 * n + x0], b = v[y0 * n + x1], c = v[y1 * n + x0], d = v[y1 * n + x1];
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
  };
}

export function cirrusPixels(W = 512, H = 256, seed = 20261207) {
  const r = rng(seed), out = new Uint8Array(W * H * 4);
  // streaks: cells stretched 8:1 along x; mass: a few big cells
  const octs = [[8, 32, 0.5], [16, 64, 0.3], [32, 128, 0.2]].map(([n, m, w]) => ({ f: lattice(n, m, r), n, m, w }));
  const mass = [[4, 4, 0.6], [8, 8, 0.4]].map(([n, m, w]) => ({ f: lattice(n, m, r), n, m, w }));
  const cov = (v, c, soft) => Math.min(1, Math.max(0, (v - (1 - c)) / soft + 0.0)); // keeps the top `c` of the noise, ramped
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0; for (const o of octs) s += o.f(x / W * o.n, y / H * o.m) * o.w;
    let g = 0; for (const o of mass) g += o.f(x / W * o.n, y / H * o.m) * o.w;
    const i = (y * W + x) * 4;
    out[i] = Math.round(255 * cov(s, 0.43, 0.22));
    out[i + 1] = Math.round(255 * cov(g, 0.30, 0.25));
    out[i + 2] = 0; out[i + 3] = 255;
  }
  return out;
}

export function cirrusTexture() {
  const t = new THREE.DataTexture(cirrusPixels(), 512, 256, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** The cloud-bank atlas: 2 x 2 cells of 512 x 256. Each cell is a wide layered bank: a flat hazy base, a soft irregular top, lit white above and in `shade` below. */
export function cloudBankCanvas(shade = '#9AA7CC') {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), r = rng(77);
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * 512, oy = Math.floor(v / 2) * 256;
    ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, 512, 256); ctx.clip(); ctx.filter = 'blur(4px)';
    const rows = 3 + (v % 2);
    for (let row = 0; row < rows; row++) {
      const t = row / (rows - 1), span = 440 - t * 230 + r() * 30, cx = ox + 256 + (r() - 0.5) * 50, base = oy + 226 - row * 46;
      const n = Math.round(span / 34);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), x = cx - span / 2 + u * span + (r() - 0.5) * 16, hump = Math.sin(u * Math.PI);
        const rad = 22 + hump * (34 - row * 4) + r() * 12, y = base - rad * 0.5 - hump * 8;
        ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(x, y + rad * 0.12, rad, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(x - rad * 0.15, y - rad * 0.4, rad * 0.1, x, y - rad * 0.1, rad * 0.95);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#f7f8ff'); g.addColorStop(1, 'rgba(247,248,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - rad * 0.2, rad * 0.92, 0, Math.PI * 2); ctx.fill();
      }
    }
    // a flat hazy base: fade the bottom of the cell out
    ctx.filter = 'none'; ctx.globalCompositeOperation = 'destination-out';
    const gb = ctx.createLinearGradient(0, oy + 190, 0, oy + 250); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = gb; ctx.fillRect(ox, oy + 190, 512, 66);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
