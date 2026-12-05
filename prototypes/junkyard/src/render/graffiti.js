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

// ---------------------------------------------------------------------------------------------------------
// The atlas: every word in one 2048 px canvas (512 x 256 slots), the title piece, a chain-link tile and the
// grey tag-spot outline. One texture, one material, one draw call for all the decals in the park.
export const ATLAS_SIZE = 2048;
const SLOT_W = 512, SLOT_H = 256, COLS = 4;
export const WORD_STYLES = {
  'JAM': { font: 'JJ Sedgwick', colours: [PALETTE.pink, PALETTE.orange], halo: PALETTE.cyan, deco: 'stars', seed: 3, tilt: -0.05 },
  'SEND IT': { font: 'JJ Spray', colours: [PALETTE.cyan, '#2F6DB5'], halo: PALETTE.pink, deco: 'stars', seed: 11, tilt: -0.04 },
  'NO BAIL': { font: 'JJ Marker', colours: [PALETTE.lime, '#1FA6A0'], halo: '#ffffff', deco: 'bubbles', seed: 5, tilt: 0.05 },
  'YARD DOGS': { font: 'JJ Sedgwick', colours: ['#FFE14A', PALETTE.orange], halo: PALETTE.pink, deco: 'stars', seed: 21, tilt: -0.07 },
  'POW': { font: 'JJ Spray', colours: ['#ffffff', PALETTE.cyan], halo: PALETTE.orange, deco: 'bubbles', seed: 8, tilt: 0.06 },
  'FROST': { font: 'JJ Marker', colours: ['#E8F7FF', PALETTE.cyan], halo: '#2F6DB5', deco: 'stars', seed: 13, tilt: -0.03 },
  'SCRAP': { font: 'JJ Sedgwick', colours: [PALETTE.orange, '#B5432F'], halo: PALETTE.lime, deco: 'stars', seed: 31, tilt: -0.06 },
  'BONK': { font: 'JJ Spray', colours: [PALETTE.pink, '#8E4F9E'], halo: '#FFE14A', deco: 'bubbles', seed: 17, tilt: 0.05 },
  'SLUSH': { font: 'JJ Marker', colours: [PALETTE.lime, PALETTE.cyan], halo: PALETTE.pink, deco: 'bubbles', seed: 41, tilt: -0.04 },
  '404': { font: 'JJ Spray', colours: ['#FFE14A', PALETTE.pink], halo: PALETTE.cyan, deco: 'stars', seed: 4, tilt: 0.04 },
  'RUST': { font: 'JJ Sedgwick', colours: [PALETTE.orange, '#FFE14A'], halo: PALETTE.cyan, deco: 'stars', seed: 23, tilt: -0.05 },
  'TWEAK': { font: 'JJ Spray', colours: [PALETTE.lime, '#FFE14A'], halo: PALETTE.pink, deco: 'bubbles', seed: 29, tilt: 0.05 },
  'MAG': { font: 'JJ Marker', colours: [PALETTE.pink, '#FFE14A'], halo: '#ffffff', deco: 'stars', seed: 37, tilt: -0.06 },
  'ICE': { font: 'JJ Sedgwick', colours: [PALETTE.cyan, '#ffffff'], halo: PALETTE.pink, deco: 'bubbles', seed: 43, tilt: 0.04 },
};
export const ATLAS_WORDS = Object.keys(WORD_STYLES);

/** UV rectangle [u0, v0, u1, v1] of a slot (v up, as three.js samples a flipped canvas). */
function rect(x, y, w, h) {
  return [x / ATLAS_SIZE, 1 - (y + h) / ATLAS_SIZE, (x + w) / ATLAS_SIZE, 1 - y / ATLAS_SIZE];
}
export function atlasRect(key) {
  const i = ATLAS_WORDS.indexOf(key);
  if (i >= 0) return rect((i % COLS) * SLOT_W, Math.floor(i / COLS) * SLOT_H, SLOT_W, SLOT_H);
  if (key === 'TITLE') return rect(0, 1024, 1024, 512);
  if (key === 'FENCE') return rect(1024, 1024, 512, 512);
  if (key === 'TAG') return rect(1536, 1024, 512, 256);
  // lane themes L4: the lane signs' faces, an icon and a word, in the bottom row
  const si = SIGN_FACES.indexOf(key);
  if (si >= 0) return rect(si * SLOT_W, 1536, SLOT_W, SLOT_H);
  // round 2 N5: the trail signs' faces and the split sign's sub-line, in the free slots
  if (TRAIL_SLOTS[key]) return rect(...TRAIL_SLOTS[key], SLOT_W, SLOT_H);
  throw new Error(`no atlas slot ${key}`);
}

// Lane themes L4 (FABLE-LANE-THEMES-PLAN 3.4): a lane sign's face, drawn in ink on a transparent slot over the
// panel's colour: the theme's icon (FLOW a quarter-circle arc, AIR a wedge with an arrow over it, STREET a bar on
// two posts) and its word.
export const SIGN_FACES = ['SIGN FLOW', 'SIGN AIR', 'SIGN STREET'];
function drawSignFace(ctx, key, x, y, w, h) {
  const ink = PALETTE.ink || '#1b1f3b';
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the icon in the left third
  const ix = w * 0.04, iy = h * 0.24, s = h * 0.52;
  ctx.lineWidth = s * 0.12;
  ctx.beginPath();
  if (key === 'SIGN FLOW') {
    ctx.moveTo(ix, iy); ctx.lineTo(ix, iy + s * 0.15); ctx.arc(ix + s * 0.85, iy + s * 0.15, s * 0.85, Math.PI, Math.PI / 2, true);
    ctx.lineTo(ix + s, iy + s);
    ctx.stroke();
  } else if (key === 'SIGN AIR') {
    ctx.moveTo(ix, iy + s); ctx.lineTo(ix + s, iy + s); ctx.lineTo(ix + s, iy + s * 0.55); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ix + s * 0.05, iy + s * 0.45); ctx.quadraticCurveTo(ix + s * 0.55, iy - s * 0.05, ix + s * 0.95, iy + s * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix + s * 1.05, iy + s * 0.27); ctx.lineTo(ix + s * 0.72, iy + s * 0.05); ctx.lineTo(ix + s * 0.8, iy + s * 0.38); ctx.closePath(); ctx.fill();
  } else {
    ctx.moveTo(ix, iy + s * 0.3); ctx.lineTo(ix + s, iy + s * 0.3); ctx.stroke();
    ctx.lineWidth = s * 0.09;
    ctx.beginPath(); ctx.moveTo(ix + s * 0.2, iy + s * 0.3); ctx.lineTo(ix + s * 0.2, iy + s); ctx.moveTo(ix + s * 0.8, iy + s * 0.3); ctx.lineTo(ix + s * 0.8, iy + s); ctx.stroke();
  }
  // the word
  const word = key.slice(5);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  let size = h * 0.66;
  ctx.font = `900 ${size}px "JJ Spray", "Impact", system-ui, sans-serif`;
  const room = w - (ix + s * 1.2) - w * 0.03;
  const tw = ctx.measureText(word).width;
  if (tw > room) { size *= room / tw; ctx.font = `900 ${size}px "JJ Spray", "Impact", system-ui, sans-serif`; }
  ctx.fillText(word, ix + s * 1.2, h * 0.52);
  ctx.restore();
}

// Round 2 N5 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 6.4): the wooden trail signs' faces (an icon and the route's
// name, burnt-in ink over the board's wood) and the split sign's second line under STREET. [x, y] of each slot.
export const TRAIL_FACES = {
  'TRAIL GLADE': { word: 'THE GLADE', icon: 'fir' },
  'TRAIL PASS': { word: 'THE PASS', icon: 'cliff' },
  'TRAIL GUT': { word: 'THE GUT', icon: 'gate' },
  'TRAIL SPINE': { word: 'THE SPINE', icon: 'arrow' },
  'TRAIL CLIFF': { word: 'CLIFF 6 m', icon: 'drop' },
  'SUB BACKCOUNTRY': { word: 'via BACKCOUNTRY', icon: 'fir', small: true },
};
const TRAIL_SLOTS = {
  'TRAIL GLADE': [0, 1792], 'TRAIL PASS': [512, 1792], 'TRAIL GUT': [1024, 1792], 'TRAIL SPINE': [1536, 1792],
  'TRAIL CLIFF': [1536, 1536], 'SUB BACKCOUNTRY': [1536, 1280],
};
function trailIcon(ctx, icon, ix, iy, s) {
  ctx.beginPath();
  if (icon === 'fir') {
    ctx.moveTo(ix + s * 0.5, iy); ctx.lineTo(ix + s * 0.95, iy + s * 0.8); ctx.lineTo(ix + s * 0.05, iy + s * 0.8); ctx.closePath(); ctx.fill();
    ctx.fillRect(ix + s * 0.42, iy + s * 0.8, s * 0.16, s * 0.2);
  } else if (icon === 'cliff' || icon === 'drop') {
    // a ledge and the face under it; the warning adds an arrow down the face
    ctx.moveTo(ix, iy + s * 0.25); ctx.lineTo(ix + s * 0.55, iy + s * 0.25); ctx.lineTo(ix + s * 0.6, iy + s); ctx.lineTo(ix, iy + s); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ix + s * 0.6, iy + s); ctx.lineTo(ix + s, iy + s); ctx.stroke();
    if (icon === 'drop') {
      ctx.beginPath(); ctx.moveTo(ix + s * 0.82, iy + s * 0.1); ctx.lineTo(ix + s * 0.82, iy + s * 0.62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ix + s * 0.68, iy + s * 0.55); ctx.lineTo(ix + s * 0.96, iy + s * 0.55); ctx.lineTo(ix + s * 0.82, iy + s * 0.8); ctx.closePath(); ctx.fill();
    }
  } else if (icon === 'gate') {
    // two slalom poles with a panel between them
    ctx.moveTo(ix + s * 0.15, iy); ctx.lineTo(ix + s * 0.15, iy + s); ctx.moveTo(ix + s * 0.85, iy); ctx.lineTo(ix + s * 0.85, iy + s); ctx.stroke();
    ctx.fillRect(ix + s * 0.15, iy + s * 0.08, s * 0.7, s * 0.4);
  } else {
    ctx.moveTo(ix, iy + s * 0.5); ctx.lineTo(ix + s * 0.7, iy + s * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix + s * 0.55, iy + s * 0.2); ctx.lineTo(ix + s, iy + s * 0.5); ctx.lineTo(ix + s * 0.55, iy + s * 0.8); ctx.closePath(); ctx.fill();
  }
}
function drawTrailFace(ctx, key, x, y, w, h) {
  const { word, icon, small } = TRAIL_FACES[key];
  const ink = small ? (PALETTE.ink || '#1b1f3b') : '#2a1a0c';
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x, y);
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const s = h * (small ? 0.46 : 0.56), ix = w * 0.03, iy = (h - s) / 2;
  ctx.lineWidth = s * 0.11;
  trailIcon(ctx, icon, ix, iy, s);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  // a plain heavy face: a trail sign is read at speed from 30 m
  const font = '"Impact", "Arial Black", system-ui, sans-serif';
  let size = h * (small ? 0.52 : 0.56);
  ctx.font = `900 ${size}px ${font}`;
  const room = w - (ix + s * 1.15) - w * 0.02, tw = ctx.measureText(word).width;
  if (tw > room) { size *= room / tw; ctx.font = `900 ${size}px ${font}`; }
  ctx.fillText(word, ix + s * 1.15, h * 0.53);
  ctx.restore();
}

function drawTitle(ctx, x, y, w, h) {
  // a sprayed backdrop, then JUNKYARD over JAM
  const r = rng(77);
  ctx.save();
  ctx.fillStyle = '#ebe6da';
  ctx.fillRect(x, y, w, h);
  for (let i = 0; i < 140; i++) sprayDot(ctx, x + r() * w, y + r() * h, 30 + r() * 60, [PALETTE.cyan, PALETTE.pink, '#FFE14A'][i % 3], 0.07);
  ctx.restore();
  drawPiece(ctx, 'JUNKYARD', x + 20, y + 10, w - 40, h * 0.46, { font: 'JJ Spray', colours: ['#FFE14A', PALETTE.orange], halo: PALETTE.cyan, deco: 'stars', seed: 61, tilt: -0.04 });
  drawPiece(ctx, 'JAM', x + w * 0.18, y + h * 0.4, w * 0.64, h * 0.58, { font: 'JJ Sedgwick', colours: [PALETTE.pink, PALETTE.orange], halo: PALETTE.lime, deco: 'bubbles', seed: 3, tilt: -0.05 });
}

function drawFence(ctx, x, y, w, h) {
  // diamond chain link, 8 cells across, galvanised grey with a darker underside; frost on the top wires
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const n = 8, cell = w / n;
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? '#c9ced6' : '#5d626c';
    ctx.lineWidth = pass ? 3 : 6;
    for (let i = -n; i <= 2 * n; i++) {
      ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell + h, y + h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell - h, y + h); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTagOutline(ctx, x, y, w, h) {
  // a faint grey outline of a piece not yet sprayed (step 11 fills it in)
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-0.05);
  ctx.setLineDash([14, 10]);
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(70,76,92,0.75)';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.44, h * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `${h * 0.42}px "JJ Spray", "Impact", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeText('TAG', 0, h * 0.03);
  ctx.restore();
}

let _atlas = null;
/** The decal atlas texture (built once). */
export async function getGraffitiAtlas() {
  if (_atlas) return _atlas;
  await loadGraffitiFonts();
  const c = document.createElement('canvas');
  c.width = c.height = ATLAS_SIZE;
  const ctx = c.getContext('2d');
  ATLAS_WORDS.forEach((wd, i) => {
    const x = (i % COLS) * SLOT_W, y = Math.floor(i / COLS) * SLOT_H;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, SLOT_W, SLOT_H); ctx.clip();
    drawPiece(ctx, wd, x + 8, y + 8, SLOT_W - 16, SLOT_H - 16, WORD_STYLES[wd]);
    ctx.restore();
  });
  ctx.save(); ctx.beginPath(); ctx.rect(0, 1024, 1024, 512); ctx.clip(); drawTitle(ctx, 0, 1024, 1024, 512); ctx.restore();
  drawFence(ctx, 1024, 1024, 512, 512);
  drawTagOutline(ctx, 1536, 1024, 512, 256);
  SIGN_FACES.forEach((k, i) => drawSignFace(ctx, k, i * SLOT_W, 1536, SLOT_W, SLOT_H));
  for (const [k, [x, y]] of Object.entries(TRAIL_SLOTS)) drawTrailFace(ctx, k, x, y, SLOT_W, SLOT_H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  _atlas = { texture: tex, canvas: c };
  return _atlas;
}
