// APEX DROP next — the course graffiti decal atlas (WS4).
//
// ONE 1024 x 1024 RGBA texture, 4 x 4 cells of 256 px, drawn once in code at start (seeded, so
// every run paints the same tags). Every course surface samples it through the shared course
// materials (map + alphaTest 0.5), so decoration costs no extra draws or programs:
//   - plain geometry points its uvs at the centre of the SOLID cell (texel = white, opaque),
//   - decals are small conforming grids a few cm off a surface whose uvs span one cell; the
//     alpha test cuts the shape out, the vertex colour tints it (white cells take any tint,
//     pre-coloured cells such as stickers and the hazard band use a white vertex colour).
// Shapes are abstract (crown tags, X marks, bolts, chevrons, stars, drips, splats, stickers,
// a wildstyle-like scribble): no readable words. Outlines in the cells are the ink of the decal.
// No document (node tests): a 1 x 1 white texture stands in so the program is the same.

import * as THREE from 'three';

export const CELLS = 4; // per side
export const CELL = {
  SOLID: 0,
  CHEVRON: 1, // one chevron pointing +v with drips toward -v (tint)
  CHEVRON2: 2, // two chevrons pointing +u, drips toward -v (tint)
  CROWN: 3, // sprayed crown tag with drips (tint)
  XMARK: 4, // sticker: cream square, ink border, plum X (pre-coloured)
  BOLT: 5, // lightning bolt, ink outline (tint)
  STAR: 6, // star, ink outline, drips (tint)
  DRIPS: 7, // paint band along +v edge with drips hanging toward -v (tint)
  SPLAT: 8, // paint splat with spray dots (tint)
  SMILEY: 9, // sticker: yellow smiley, ink outline (pre-coloured)
  ZIGZAG: 10, // white zig-zag tag stroke with ink edge (tint)
  HAZARD: 11, // yellow / ink diagonal hazard stripes, opaque (pre-coloured)
  ARROW: 12, // stencil arrow pointing +u with drips (tint)
  WILD: 13, // abstract wildstyle scribble: pink with cyan drop, ink outline (pre-coloured)
  STARSTICKER: 14, // sticker: cream disc, ink border, hot pink star (pre-coloured)
  BURST: 15, // starburst, ink outline (tint)
};

const PAD = 1 / 256; // keep uvs off the cell border (mip bleed)

/** uv rectangle [u0, v0, u1, v1] of a cell (v up, row 0 at the top of the canvas). */
export function cellRect(cell, out = [0, 0, 0, 0]) {
  const cx = cell % CELLS;
  const cy = Math.floor(cell / CELLS);
  const s = 1 / CELLS;
  out[0] = cx * s + PAD;
  out[1] = 1 - (cy + 1) * s + PAD;
  out[2] = (cx + 1) * s - PAD;
  out[3] = 1 - cy * s - PAD;
  return out;
}

/** uv inside a cell from local (a, b) in [0, 1]. */
export function cellUv(cell, a, b, out) {
  const r = cellRect(cell, _r);
  out[0] = r[0] + (r[2] - r[0]) * a;
  out[1] = r[1] + (r[3] - r[1]) * b;
  return out;
}
const _r = [0, 0, 0, 0];

/** The uv every plain (undecorated) vertex uses: the middle of the SOLID cell. */
export const SOLID_UV = (() => {
  const o = [0, 0];
  cellUv(CELL.SOLID, 0.5, 0.5, o);
  return o;
})();

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INK = '#07080c';
const W = '#ffffff';

let _tex = null;

/** The shared atlas texture (built on first use). */
export function courseAtlas() {
  if (_tex) return _tex;
  if (typeof document === 'undefined') {
    _tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    _tex.needsUpdate = true;
    return _tex;
  }
  const c = document.createElement('canvas');
  c.width = c.height = 256 * CELLS;
  const g = c.getContext('2d');
  const R = rng(229);
  for (let cell = 0; cell < CELLS * CELLS; cell++) {
    g.save();
    g.translate((cell % CELLS) * 256, Math.floor(cell / CELLS) * 256);
    g.beginPath();
    g.rect(0, 0, 256, 256);
    g.clip();
    PAINT[cell](g, R);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.name = 'course:graffitiAtlas';
  _tex = t;
  return t;
}

// ---------------------------------------------------------------------------------------------
// Painting helpers (canvas y grows down: "down" in the cell is -v on the surface)
// ---------------------------------------------------------------------------------------------

function poly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let k = 2; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]);
  g.closePath();
}

function drip(g, x, y, len, w, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.lineTo(x - w * 0.32, y + len);
  g.arc(x, y + len, w * 0.42, Math.PI, 0, true);
  g.lineTo(x + w / 2, y);
  g.closePath();
  g.fill();
}

function drips(g, R, x0, x1, y, n, maxLen, w, col) {
  for (let k = 0; k < n; k++) {
    const x = x0 + ((x1 - x0) * (k + 0.2 + R() * 0.6)) / n;
    if (R() < 0.25) continue;
    drip(g, x, y - 2, 10 + R() * maxLen, w * (0.6 + R() * 0.6), col);
  }
}

/** Overspray: solid dots scattered around a box (they survive the alpha test, read as spray). */
function spray(g, R, cx, cy, rx, ry, n, col, rMax = 3.2) {
  g.fillStyle = col;
  for (let k = 0; k < n; k++) {
    const a = R() * Math.PI * 2;
    const d = 0.75 + Math.pow(R(), 0.6) * 0.5;
    const x = cx + Math.cos(a) * rx * d;
    const y = cy + Math.sin(a) * ry * d;
    g.beginPath();
    g.arc(x, y, 1 + R() * rMax, 0, Math.PI * 2);
    g.fill();
  }
}

function starPath(g, cx, cy, ro, ri, rot = -Math.PI / 2) {
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? ri : ro;
    const a = rot + (k * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Speckle the painted area slightly (sprayed paint, not vector-flat). Keeps alpha. */
function grain(g, R, n, col = 'rgba(0,0,0,0.10)') {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = col;
  for (let k = 0; k < n; k++) {
    g.beginPath();
    g.arc(R() * 256, R() * 256, 0.8 + R() * 2.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

const PAINT = [
  // 0 SOLID
  (g) => {
    g.fillStyle = W;
    g.fillRect(0, 0, 256, 256);
  },
  // 1 CHEVRON (points up = +v), drips below
  (g, R) => {
    g.fillStyle = W;
    // fat stencil stroke (reads at a grazing angle on a kicker deck or the snow)
    poly(g, [14, 132, 128, 22, 242, 132, 242, 214, 128, 104, 14, 214]);
    g.fill();
    drips(g, R, 26, 230, 206, 10, 38, 13, W);
    spray(g, R, 128, 130, 120, 90, 40, W, 2.6);
    grain(g, R, 220);
  },
  // 2 CHEVRON2 (points right = +u)
  (g, R) => {
    g.fillStyle = W;
    for (const x0 of [22, 118]) {
      poly(g, [x0, 40, x0 + 46, 40, x0 + 116, 128, x0 + 46, 216, x0, 216, x0 + 70, 128]);
      g.fill();
    }
    drips(g, R, 24, 230, 210, 8, 30, 10, W);
    spray(g, R, 128, 128, 124, 100, 40, W, 2.4);
    grain(g, R, 200);
  },
  // 3 CROWN tag
  (g, R) => {
    g.strokeStyle = W;
    g.lineWidth = 20;
    g.lineJoin = 'miter';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(44, 176);
    g.lineTo(34, 66);
    g.lineTo(88, 124);
    g.lineTo(128, 48);
    g.lineTo(168, 124);
    g.lineTo(222, 66);
    g.lineTo(212, 176);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(40, 204);
    g.lineTo(218, 198);
    g.stroke();
    drips(g, R, 40, 216, 206, 6, 34, 9, W);
    for (const [x, y] of [
      [34, 52],
      [128, 32],
      [222, 52],
    ]) {
      g.fillStyle = W;
      g.beginPath();
      g.arc(x, y, 11, 0, Math.PI * 2);
      g.fill();
    }
    spray(g, R, 128, 130, 116, 100, 60, W, 2.4);
  },
  // 4 XMARK sticker (pre-coloured)
  (g, R) => {
    g.save();
    g.translate(128, 128);
    g.rotate(-0.12);
    roundRect(g, -100, -100, 200, 200, 26);
    g.fillStyle = INK;
    g.fill();
    roundRect(g, -88, -88, 176, 176, 18);
    g.fillStyle = '#f3ead8';
    g.fill();
    g.strokeStyle = '#7a2a8c';
    g.lineWidth = 34;
    g.lineCap = 'butt';
    g.beginPath();
    g.moveTo(-58, -58);
    g.lineTo(58, 58);
    g.moveTo(58, -58);
    g.lineTo(-58, 58);
    g.stroke();
    g.restore();
    grain(g, R, 160, 'rgba(60,30,60,0.12)');
  },
  // 5 BOLT
  (g, R) => {
    const pts = [150, 18, 58, 140, 116, 140, 84, 238, 200, 100, 140, 100, 186, 18];
    poly(g, pts);
    g.lineJoin = 'miter';
    g.strokeStyle = INK;
    g.lineWidth = 16;
    g.stroke();
    g.fillStyle = W;
    g.fill();
    spray(g, R, 128, 128, 100, 112, 30, W, 2.2);
    grain(g, R, 160);
  },
  // 6 STAR with drips
  (g, R) => {
    starPath(g, 128, 116, 104, 44);
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 15;
    g.stroke();
    g.fillStyle = W;
    g.fill();
    drips(g, R, 62, 194, 180, 6, 48, 11, W);
    grain(g, R, 200);
  },
  // 7 DRIPS band (top edge = +v)
  (g, R) => {
    g.fillStyle = W;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(256, 0);
    g.lineTo(256, 30);
    for (let x = 256; x >= 0; x -= 16) g.lineTo(x, 26 + R() * 18);
    g.lineTo(0, 30);
    g.closePath();
    g.fill();
    for (let k = 0; k < 13; k++) {
      const x = 8 + k * 19.5 + R() * 8;
      drip(g, x, 30, 20 + Math.pow(R(), 1.6) * 190, 9 + R() * 8, W);
    }
  },
  // 8 SPLAT
  (g, R) => {
    g.fillStyle = W;
    g.beginPath();
    const n = 26;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const r = 62 + R() * 26 + (k % 3 === 0 ? R() * 46 : 0);
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r * 0.9;
      if (k) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.fill();
    for (let k = 0; k < 16; k++) {
      const a = R() * Math.PI * 2;
      const d = 96 + R() * 26;
      g.beginPath();
      g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.9, 4 + R() * 9, 0, Math.PI * 2);
      g.fill();
    }
    spray(g, R, 128, 128, 118, 108, 80, W, 2.6);
  },
  // 9 SMILEY sticker (pre-coloured)
  (g, R) => {
    g.fillStyle = INK;
    g.beginPath();
    g.arc(128, 124, 102, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd21f';
    g.beginPath();
    g.arc(128, 124, 90, 0, Math.PI * 2);
    g.fill();
    drip(g, 170, 200, 40, 14, '#ffd21f');
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(96, 100, 11, 20, 0, 0, Math.PI * 2);
    g.ellipse(160, 100, 11, 20, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 13;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(128, 128, 54, 0.25 * Math.PI, 0.75 * Math.PI);
    g.stroke();
    grain(g, R, 140, 'rgba(120,60,0,0.12)');
  },
  // 10 ZIGZAG tag
  (g, R) => {
    const pts = [14, 168, 58, 84, 92, 160, 132, 72, 166, 150, 204, 64, 244, 124];
    g.lineJoin = 'miter';
    g.lineCap = 'butt';
    g.miterLimit = 6;
    g.strokeStyle = INK;
    g.lineWidth = 44;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let k = 2; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]);
    g.stroke();
    g.strokeStyle = W;
    g.lineWidth = 28;
    g.stroke();
    drips(g, R, 30, 230, 176, 6, 40, 9, W);
    spray(g, R, 128, 120, 120, 70, 30, W, 2.2);
  },
  // 11 HAZARD stripes (opaque)
  (g) => {
    g.fillStyle = '#ffc61a';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = INK;
    for (let k = -4; k < 6; k++) {
      const x = k * 64;
      poly(g, [x, 256, x + 32, 256, x + 32 + 256, 0, x + 256, 0]);
      g.fill();
    }
  },
  // 12 ARROW (points +u) with drips
  (g, R) => {
    g.fillStyle = W;
    poly(g, [20, 98, 136, 98, 136, 44, 236, 128, 136, 212, 136, 158, 20, 158]);
    g.fill();
    drips(g, R, 24, 136, 156, 6, 56, 10, W);
    drips(g, R, 140, 200, 190, 2, 30, 9, W);
    spray(g, R, 128, 128, 120, 96, 40, W, 2.4);
    grain(g, R, 200);
  },
  // 13 WILD: abstract angular scribble (pink, cyan drop shadow, ink outline)
  (g, R) => {
    const shapes = [];
    let x = 20;
    for (let k = 0; k < 4; k++) {
      const w = 40 + R() * 20;
      const top = 50 + R() * 40;
      const bot = 190 + R() * 30;
      shapes.push([x, bot, x + w * 0.2, top, x + w * 0.65, top + 30 + R() * 30, x + w, top - 10, x + w * 0.9, bot - 20, x + w * 0.55, bot - 50, x + w * 0.35, bot]);
      x += w + 6;
    }
    const draw = (dx, dy, fill, stroke) => {
      for (const s of shapes) {
        const p = s.map((v, i) => v + (i % 2 ? dy : dx));
        poly(g, p);
        if (stroke) {
          g.lineJoin = 'round';
          g.strokeStyle = INK;
          g.lineWidth = 14;
          g.stroke();
        }
        g.fillStyle = fill;
        g.fill();
      }
    };
    draw(9, 9, '#22e6ff', true);
    draw(0, 0, '#ff2e88', true);
    // highlight slashes
    g.strokeStyle = W;
    g.lineWidth = 6;
    g.lineCap = 'round';
    for (const s of shapes) {
      g.beginPath();
      g.moveTo(s[2] + 6, s[3] + 14);
      g.lineTo(s[2] + 10, s[3] + 44);
      g.stroke();
    }
    drips(g, R, 30, 230, 206, 7, 34, 9, '#ff2e88');
  },
  // 14 STARSTICKER (pre-coloured)
  (g, R) => {
    g.fillStyle = INK;
    g.beginPath();
    g.arc(128, 128, 108, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f3ead8';
    g.beginPath();
    g.arc(128, 128, 96, 0, Math.PI * 2);
    g.fill();
    starPath(g, 128, 134, 76, 32);
    g.fillStyle = '#ff2e88';
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 9;
    g.stroke();
    grain(g, R, 120, 'rgba(80,0,40,0.12)');
  },
  // 15 BURST
  (g, R) => {
    g.beginPath();
    const n = 22;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const r = k % 2 ? 46 + R() * 10 : 92 + R() * 26;
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r * 0.86;
      if (k) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.lineJoin = 'miter';
    g.strokeStyle = INK;
    g.lineWidth = 14;
    g.stroke();
    g.fillStyle = W;
    g.fill();
    grain(g, R, 160);
  },
];
