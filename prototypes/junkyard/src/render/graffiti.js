// Graffiti pieces drawn on a canvas at load: no image files. Each piece is a word with a two-colour gradient
// fill, an ink outline, an offset shadow, white highlight ticks, drips and a sprayed halo, over bubbles,
// arrows, crowns or stars. Step 3 draws JAM; step 9 packs all fourteen words into one 2048 px atlas.
import * as THREE from 'three';
import { PALETTE } from '../config.js';

const FONTS = [
  { family: 'JJ Spray', file: 'RubikSprayPaint-Regular.ttf' },
  { family: 'JJ Marker', file: 'PermanentMarker-Regular.ttf' },
  { family: 'JJ Sedgwick', file: 'SedgwickAveDisplay-Regular.ttf' },
];
let _fonts = null;

/** Load the bundled display fonts (resolves even if one fails; the piece then falls back to a system font). */
export function loadGraffitiFonts(base = './assets/fonts/') {
  if (_fonts) return _fonts;
  _fonts = Promise.all(FONTS.map(async (f) => {
    try {
      const face = new FontFace(f.family, `url(${base}${f.file})`);
      await face.load();
      document.fonts.add(face);
      return true;
    } catch (e) {
      console.warn(`graffiti font ${f.file} failed`, e);
      return false;
    }
  }));
  return _fonts;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function sprayDot(ctx, x, y, r, colour, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function star(ctx, x, y, rOut, rIn, n, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? rIn : rOut, a = rot + (i * Math.PI) / n;
    i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

/**
 * Draw one piece into ctx within the box (x, y, w, h).
 * style: { font, colours: [top, bottom], halo, deco: 'stars'|'bubbles'|'arrows'|'crown', seed, tilt }
 */
export function drawPiece(ctx, word, x, y, w, h, style = {}) {
  const r = rng(style.seed || 7);
  const ink = PALETTE.ink;
  const [cTop, cBot] = style.colours || [PALETTE.pink, PALETTE.orange];
  const halo = style.halo || PALETTE.cyan;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(style.tilt ?? -0.06);
  // sprayed halo
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    sprayDot(ctx, Math.cos(a) * d * w * 0.46, Math.sin(a) * d * h * 0.38, h * (0.12 + r() * 0.16), halo, 0.10);
  }
  // decoration behind the letters
  ctx.lineJoin = 'round';
  if (style.deco === 'stars' || !style.deco) {
    for (let i = 0; i < 5; i++) {
      const sx = (r() - 0.5) * w * 0.9, sy = (r() - 0.5) * h * 0.85, s = h * (0.07 + r() * 0.09);
      star(ctx, sx, sy, s, s * 0.45, 5, r() * 3);
      ctx.fillStyle = r() < 0.5 ? PALETTE.lime : '#ffffff';
      ctx.fill(); ctx.lineWidth = h * 0.018; ctx.strokeStyle = ink; ctx.stroke();
    }
  }
  if (style.deco === 'bubbles') {
    for (let i = 0; i < 7; i++) {
      const bx = (r() - 0.5) * w * 0.95, by = (r() - 0.5) * h * 0.8, br = h * (0.05 + r() * 0.08);
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.cyan; ctx.fill(); ctx.lineWidth = h * 0.016; ctx.strokeStyle = ink; ctx.stroke();
      ctx.beginPath(); ctx.arc(bx - br * 0.35, by - br * 0.35, br * 0.25, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    }
  }
  // the word
  const fam = style.font || 'JJ Sedgwick';
  let size = h * 0.72;
  ctx.font = `${size}px "${fam}", "Impact", sans-serif`;
  const tw = ctx.measureText(word).width;
  if (tw > w * 0.9) { size *= (w * 0.9) / tw; ctx.font = `${size}px "${fam}", "Impact", sans-serif`; }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ty = size * 0.06;
  // offset 3D shadow
  ctx.fillStyle = ink;
  for (let i = 1; i <= 8; i++) ctx.fillText(word, i * size * 0.012, ty + i * size * 0.012);
  // outline
  ctx.lineWidth = size * 0.11;
  ctx.strokeStyle = ink;
  ctx.strokeText(word, 0, ty);
  // drips from the bottom of the letters
  ctx.strokeStyle = cBot;
  ctx.lineCap = 'round';
  const m = ctx.measureText(word);
  for (let i = 0; i < 7; i++) {
    const dx = (r() - 0.5) * m.width * 0.85, len = size * (0.12 + r() * 0.3);
    const dy = ty + size * 0.3;
    ctx.lineWidth = size * (0.025 + r() * 0.02);
    ctx.strokeStyle = ink; ctx.lineWidth += size * 0.03;
    ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx, dy + len); ctx.stroke();
    ctx.strokeStyle = cBot; ctx.lineWidth -= size * 0.03;
    ctx.beginPath(); ctx.moveTo(dx, dy - size * 0.05); ctx.lineTo(dx, dy + len); ctx.stroke();
  }
  // gradient fill
  const grad = ctx.createLinearGradient(0, ty - size * 0.45, 0, ty + size * 0.4);
  grad.addColorStop(0, cTop);
  grad.addColorStop(0.55, cTop);
  grad.addColorStop(0.6, cBot);
  grad.addColorStop(1, cBot);
  ctx.fillStyle = grad;
  ctx.fillText(word, 0, ty);
  // white highlight ticks
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = size * 0.03;
  for (let i = 0; i < 6; i++) {
    const hx = (r() - 0.5) * m.width * 0.8, hy = ty - size * (0.12 + r() * 0.2);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + size * 0.06, hy - size * 0.05); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx + size * 0.1, hy - size * 0.08, size * 0.012, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  }
  ctx.restore();
}

/** A texture holding one piece. */
export async function makePieceTexture(word, style, { width = 1024, height = 384 } = {}) {
  await loadGraffitiFonts();
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');
  drawPiece(ctx, word, 0, 0, width, height, style);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}
