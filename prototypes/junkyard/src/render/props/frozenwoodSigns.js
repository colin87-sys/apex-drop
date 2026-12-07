// FROZEN WOOD's lettering (DRESS r2): every sign, flag, banner, net, gate panel, tent valance, cube, blimp side, helipad and tag of the real scene carries the words of the original, drawn by us at run time
// on canvases with Anton (SIL OFL; ships as assets/fonts/Anton-Regular.woff2), PermanentMarker (brush lines) and SedgwickAveDisplay (the BMB tag): no texture or image of the game. One atlas, one material, one mesh.
// The faces are quads (and the feather-flag strips) placed in each record's own frame; the atlas layout is static (pure data), so the geometry builds in node for the tests and only the painting needs a canvas.
import * as THREE from 'three';
import { visualRows, frameOf, placedRow, boardOf, tentOf, blimpOf } from './frozenwoodDress.js';
import { letterWords } from './frozenwoodLetters.js';
import { createJunkMaterial } from '../junk.js';
import { loadGraffitiFonts } from '../graffiti.js';

const FA = 'Anton, Impact, "Arial Narrow", sans-serif', FM = '"JJ Marker", "Marker Felt", cursive', FS = '"JJ Sedgwick", cursive';
const RED = '#E0382B', ORANGE = '#FF7A1A', BLUE = '#2F6FD0', YELLOW = '#FFD21E', INK = '#15171C';

// ------------------------------------------------------------------------------------------------------------ what each panel says (the test checks this table against the spec)
export const PANEL_TEXT = {
  check: ['CHECK YOURSELF', 'BEFORE YOU WRECK YOURSELF'],
  s2x4: ['Start Small', 'Make a Plan', 'Always Look', 'Respect', 'Take it Easy', 'Work your way up.', 'Build your skills.', 'Every feature.', 'Every time.', 'Before you drop.', 'The features and', 'other users.', 'Know your limits.', 'Land on your feet.'],
  plate: ['FREESTYLE TERRAIN'],
  gap: ['GAP'],
  cube: ['540', 'INDY'],
  featherRed: ['540 INDY', 'SUNNY PARK VILLAGE'], featherRedB: ['540 INDY', 'SUNNY PARK VILLAGE'],
  kings: ['KINGS'], kingsB: ['KINGS'],
  gateRed: ['540', 'INDY'], gateBlue: ['540', 'INDY'],
  netAdv: ['540 INDY', 'Sunny Park Valley'],
  netDir: [],
  netClosed: ['CLOSED', 'FERME', 'GESPERRT', 'CHIUSO'],
  banner: ['540 INDY'],
  valance: ['SHRED GARDEN'],
  blimp: ['540 INDY'],
  helipad: ['H'],
  bmb: ['BMB'],
  trex: [],
  warn: ['!'],
};

// ------------------------------------------------------------------------------------------------------------ painting helpers
/** draw `s` centred in the box (x, y, w, h) filling it as far as its aspect allows */
function fit(ctx, s, x, y, w, h, o = {}) {
  const font = o.font || FA; ctx.font = `100px ${font}`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const m = ctx.measureText(s), asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, tw = l + m.actualBoundingBoxRight;
  const k = Math.min(w / tw, h / (asc + desc)), px = 100 * k; ctx.font = `${px}px ${font}`;
  const x0 = o.align === 'left' ? x : o.align === 'right' ? x + w - tw * k : x + (w - tw * k) / 2;
  const by = y + (h - (asc + desc) * k) / 2 + asc * k;
  if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.strokeW || px * 0.08; ctx.strokeStyle = o.stroke; ctx.strokeText(s, x0 + l * k, by); }
  ctx.fillStyle = o.fill || '#fff'; ctx.fillText(s, x0 + l * k, by);
  return { k, tw: tw * k, th: (asc + desc) * k, x0, by, asc: asc * k };
}
/** run fn(x, y, w, h) in a frame rotated so the text reads upward (bottom to top) inside the box (cx, cy, L along the text, T across it) */
function up(ctx, cx, cy, L, T, fn) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 2); fn(-L / 2, -T / 2, L, T); ctx.restore(); }
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function tri(ctx, cx, cy, s, fill, stroke, lw) { ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.58); ctx.lineTo(cx + s * 0.62, cy + s * 0.46); ctx.lineTo(cx - s * 0.62, cy + s * 0.46); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.stroke(); } }
/** a black warning triangle with a "!" */
function warnTri(ctx, cx, cy, s) { tri(ctx, cx, cy, s, INK); tri(ctx, cx, cy + s * 0.04, s * 0.7, ORANGE); ctx.fillStyle = INK; fit(ctx, '!', cx - s * 0.12, cy - s * 0.2, s * 0.24, s * 0.5, { fill: INK }); }
function arrowL(ctx, cx, cy, s) { ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(cx - s * 0.6, cy); ctx.lineTo(cx - s * 0.05, cy - s * 0.5); ctx.lineTo(cx - s * 0.05, cy - s * 0.2); ctx.lineTo(cx + s * 0.6, cy - s * 0.2); ctx.lineTo(cx + s * 0.6, cy + s * 0.2); ctx.lineTo(cx - s * 0.05, cy + s * 0.2); ctx.lineTo(cx - s * 0.05, cy + s * 0.5); ctx.closePath(); ctx.fill(); }
function mountain(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w * 0.3, y + h * 0.1); ctx.lineTo(x + w * 0.5, y + h * 0.55); ctx.lineTo(x + w * 0.68, y); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill(); }
function crown(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.2); ctx.lineTo(x + w * 0.25, y + h * 0.6); ctx.lineTo(x + w * 0.5, y); ctx.lineTo(x + w * 0.75, y + h * 0.6); ctx.lineTo(x + w, y + h * 0.2); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill(); }
/** the feather flag's outline: x (0 at the pole .. 1) of the free edge at height v (0 bottom .. 1 top) */
export function featherX(v) { const t = (v - 0.3) / (v < 0.3 ? 0.55 : 0.7); return 0.98 * Math.sqrt(Math.max(0, 1 - t * t)); }

function paintFeather(ctx, W, H, flip, kings) {
  const X = (u) => (flip ? 1 - u : u) * W, V = (v) => (1 - v) * H;
  ctx.fillStyle = kings ? YELLOW : RED; ctx.fillRect(0, 0, W, H);
  if (kings) {
    up(ctx, X(0.46), V(0.52), H * 0.62, W * 0.46, (x, y, w, h) => fit(ctx, 'KINGS', x, y, w, h, { fill: INK }));
    crown(ctx, X(flip ? 0.74 : 0.2), V(0.13), W * 0.2, W * 0.16, INK);
    return;
  }
  up(ctx, X(0.44), V(0.55), H * 0.66, W * 0.4, (x, y, w, h) => fit(ctx, '540 INDY', x, y, w, h));
  up(ctx, X(0.80), V(0.36), H * 0.44, W * 0.17, (x, y, w, h) => fit(ctx, 'SUNNY PARK VILLAGE', x, y, w, h, { font: FM }));
  mountain(ctx, X(flip ? 0.55 : 0.1), V(0.215), W * 0.34, W * 0.25, '#fff');
}
function paintGate(ctx, W, H, col) {
  ctx.fillStyle = col; ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = W * 0.035; ctx.strokeStyle = '#fff'; ctx.strokeRect(W * 0.05, W * 0.05, W * 0.9, H - W * 0.1);
  fit(ctx, '540', W * 0.12, H * 0.1, W * 0.76, H * 0.36); fit(ctx, 'INDY', W * 0.12, H * 0.52, W * 0.76, H * 0.36);
}
function paintNetBottom(ctx, x, y, w, h) {
  ctx.fillStyle = ORANGE; ctx.fillRect(x, y, w, h);
  const s = h * 0.78, step = s * 1.25; let i = 0;
  for (let cx = x + step * 0.7; cx < x + w - s * 0.5; cx += step, i++) { if (i % 2 === 0) warnTri(ctx, cx, y + h / 2, s); else arrowL(ctx, cx, y + h / 2, s * 0.75); }
}
function paintPictogram(ctx, cx, cy, s) { // a rider falling on a slope (our own strokes)
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const L = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
  ctx.lineWidth = 0.045; L([[-0.5, 0.05], [0.5, 0.45]]);                           // the slope
  ctx.lineWidth = 0.075; L([[-0.04, -0.18], [0.1, 0.1]]);                         // torso
  L([[0.0, -0.12], [-0.2, -0.26]]); L([[0.02, -0.1], [0.24, -0.26]]);              // arms flung out
  L([[0.1, 0.1], [0.3, 0.0], [0.4, 0.16]]); L([[0.1, 0.1], [0.22, 0.2], [0.14, 0.32]]); // legs
  ctx.beginPath(); ctx.arc(-0.08, -0.3, 0.085, 0, Math.PI * 2); ctx.fill();         // head
  ctx.save(); ctx.translate(0.46, 0.0); ctx.rotate(-1.0); rrect(ctx, -0.3, -0.035, 0.6, 0.07, 0.035); ctx.fill(); ctx.restore(); // the board, tumbling
  ctx.lineWidth = 0.035; L([[-0.46, -0.28], [-0.36, -0.22]]); L([[-0.5, -0.12], [-0.38, -0.08]]); L([[-0.2, -0.42], [-0.12, -0.38]]); // speed lines
  ctx.restore();
}

// The panels: key -> { w, h (atlas pixels), paint(ctx, W, H) }. Sizes keep each face's real aspect and a density that stays crisp up close.
export const PANELS = {
  check: { w: 832, h: 600, paint(c, W, H) {
    c.fillStyle = '#15171C'; c.fillRect(0, 0, W, H); c.strokeStyle = '#fff'; c.lineWidth = 8; rrect(c, 14, 14, W - 28, H - 28, 26); c.stroke();
    up(c, W * 0.17, H * 0.5, H * 0.86, W * 0.2, (x, y, w, h) => fit(c, 'CHECK YOURSELF', x, y, w, h, { fill: '#fff' }));
    up(c, W * 0.355, H * 0.5, H * 0.86, W * 0.1, (x, y, w, h) => fit(c, 'BEFORE YOU WRECK YOURSELF', x, y, w, h, { fill: '#fff' }));
    c.fillStyle = ORANGE; rrect(c, W * 0.47, H * 0.08, W * 0.49, H * 0.84, 40); c.fill(); paintPictogram(c, W * 0.715, H * 0.5, W * 0.4);
  } },
  s2x4: { w: 384, h: 768, paint(c, W, H) {
    c.fillStyle = ORANGE; c.fillRect(0, 0, W, H); const rh = H / 5, T = PANEL_TEXT.s2x4;
    const sub = [['Work your way up.', 'Build your skills.'], ['Every feature.', 'Every time.'], ['Before you drop.'], ['The features and', 'other users.'], ['Know your limits.', 'Land on your feet.']];
    for (let i = 0; i < 5; i++) {
      const y = i * rh, t = T[i];
      if (i) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(W * 0.05, y, W * 0.9, 3); }
      const big = fit(c, t[0], W * 0.05, y + rh * 0.06, W * 0.2, rh * 0.62, { fill: '#fff', align: 'left' });
      c.font = `${big.k * 100 * 0.55}px ${FA}`; c.fillStyle = INK; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      let k = 0.55; while (k > 0.2 && c.measureText(t.slice(1)).width > W * 0.68) { k -= 0.02; c.font = `${big.k * 100 * k}px ${FA}`; }
      c.fillText(t.slice(1), big.x0 + big.tw + W * 0.015, big.by);
      sub[i].forEach((s, j) => fit(c, s, W * 0.06, y + rh * (0.74 + j * 0.13 - (sub[i].length === 1 ? 0.0 : 0.0)), W * 0.8, rh * 0.12, { fill: INK, align: 'left' }));
    }
  } },
  plate: { w: 384, h: 144, paint(c, W, H) {
    c.fillStyle = '#F4F6FA'; c.fillRect(0, 0, W, H); c.strokeStyle = INK; c.lineWidth = 6; c.strokeRect(5, 5, W - 10, H - 10);
    fit(c, 'FREESTYLE TERRAIN', W * 0.06, H * 0.1, W * 0.88, H * 0.46, { fill: INK });
    c.fillStyle = ORANGE; c.beginPath(); c.ellipse(W / 2, H * 0.77, W * 0.3, H * 0.13, 0, 0, Math.PI * 2); c.fill();
  } },
  gap: { w: 320, h: 320, paint(c, W, H) {
    c.fillStyle = YELLOW; c.fillRect(0, 0, W, H); c.strokeStyle = INK; c.lineWidth = W * 0.045; rrect(c, W * 0.03, W * 0.03, W * 0.94, H - W * 0.06, W * 0.05); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.moveTo(W * 0.1, H * 0.62); c.lineTo(W * 0.1, H * 0.5); c.quadraticCurveTo(W * 0.28, H * 0.5, W * 0.36, H * 0.4); c.lineTo(W * 0.36, H * 0.62); c.closePath(); c.fill(); // take-off
    c.beginPath(); c.moveTo(W * 0.64, H * 0.62); c.lineTo(W * 0.64, H * 0.38); c.lineTo(W * 0.9, H * 0.5); c.lineTo(W * 0.9, H * 0.62); c.closePath(); c.fill();                                    // landing
    c.lineWidth = W * 0.02; c.setLineDash([W * 0.03, W * 0.03]); c.beginPath(); c.moveTo(W * 0.36, H * 0.4); c.quadraticCurveTo(W * 0.5, H * 0.12, W * 0.64, H * 0.38); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(W * 0.5, H * 0.2, W * 0.035, 0, Math.PI * 2); c.fill(); c.lineWidth = W * 0.03; c.lineCap = 'round'; c.beginPath(); c.moveTo(W * 0.47, H * 0.27); c.lineTo(W * 0.53, H * 0.27); c.moveTo(W * 0.5, H * 0.24); c.lineTo(W * 0.5, H * 0.3); c.stroke();
    fit(c, 'GAP', W * 0.12, H * 0.68, W * 0.76, H * 0.24, { fill: INK });
  } },
  cube: { w: 320, h: 320, paint(c, W, H) { fit(c, '540', W * 0.1, H * 0.08, W * 0.8, H * 0.38, { fill: INK }); fit(c, 'INDY', W * 0.1, H * 0.54, W * 0.8, H * 0.38, { fill: INK }); } },
  featherRed: { w: 192, h: 640, paint: (c, W, H) => paintFeather(c, W, H, false, false) },
  featherRedB: { w: 192, h: 640, paint: (c, W, H) => paintFeather(c, W, H, true, false) },
  kings: { w: 192, h: 640, paint: (c, W, H) => paintFeather(c, W, H, false, true) },
  kingsB: { w: 192, h: 640, paint: (c, W, H) => paintFeather(c, W, H, true, true) },
  gateRed: { w: 224, h: 299, paint: (c, W, H) => paintGate(c, W, H, RED) },
  gateBlue: { w: 224, h: 299, paint: (c, W, H) => paintGate(c, W, H, BLUE) },
  netAdv: { w: 1280, h: 340, paint(c, W, H) {
    const b1 = H * 0.22, b2 = H * 0.42;
    c.fillStyle = RED; c.fillRect(0, 0, W, b1 + b2);
    for (let i = 0; i < 4; i++) fit(c, 'Sunny Park Valley', W * (0.02 + i * 0.245), H * 0.02, W * 0.22, b1 - H * 0.03, { font: FM });
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(0, b1, W, 4);
    fit(c, '540 INDY', W * 0.08, b1 + H * 0.04, W * 0.84, b2 - H * 0.08);
    paintNetBottom(c, 0, b1 + b2, W, H - b1 - b2);
  } },
  netDir: { w: 640, h: 206, paint: (c, W, H) => paintNetBottom(c, 0, 0, W, H) },
  netClosed: { w: 896, h: 275, paint(c, W, H) {
    c.fillStyle = ORANGE; c.fillRect(0, 0, W, H);
    fit(c, 'CLOSED', W * 0.03, H * 0.08, W * 0.3, H * 0.38, { fill: INK }); fit(c, 'FERME', W * 0.03, H * 0.54, W * 0.3, H * 0.38, { fill: INK });
    fit(c, 'GESPERRT', W * 0.67, H * 0.08, W * 0.3, H * 0.38, { fill: INK }); fit(c, 'CHIUSO', W * 0.67, H * 0.54, W * 0.3, H * 0.38, { fill: INK });
    const r = H * 0.44; c.fillStyle = '#fff'; c.beginPath(); c.arc(W / 2, H / 2, r, 0, Math.PI * 2); c.fill(); c.fillStyle = '#D9302C'; c.beginPath(); c.arc(W / 2, H / 2, r * 0.88, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; rrect(c, W / 2 - r * 0.62, H / 2 - r * 0.16, r * 1.24, r * 0.32, r * 0.05); c.fill();
  } },
  banner: { w: 768, h: 192, paint(c, W, H) { c.fillStyle = RED; c.fillRect(0, 0, W, H); fit(c, '540 INDY', W * 0.06, H * 0.12, W * 0.88, H * 0.76); } },
  valance: { w: 1280, h: 94, paint(c, W, H) { fit(c, 'SHRED GARDEN', W * 0.2, H * 0.1, W * 0.6, H * 0.8, { font: FM }); } },
  blimp: { w: 768, h: 204, paint(c, W, H) { fit(c, '540 INDY', W * 0.05, H * 0.1, W * 0.9, H * 0.8, { stroke: 'rgba(255,255,255,0)' }); } },
  helipad: { w: 384, h: 384, paint(c, W, H) {
    c.strokeStyle = YELLOW; c.lineWidth = W * 0.035; c.beginPath(); c.arc(W / 2, H / 2, W * 0.465, 0, Math.PI * 2); c.stroke();
    fit(c, 'H', W * 0.3, H * 0.2, W * 0.4, H * 0.6, { fill: '#fff' });
  } },
  bmb: { w: 256, h: 408, paint(c, W, H) { up(c, W * 0.5, H * 0.5, H * 0.86, W * 0.62, (x, y, w, h) => fit(c, 'BMB', x, y, w, h, { font: FS, fill: INK })); } },
  trex: { w: 384, h: 384, paint(c, W, H) { // a black line-drawing of a T-rex in our own simple strokes
    c.save(); c.scale(W / 100, H / 100); c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 3.2; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(14, 70); c.lineTo(40, 58); c.lineTo(44, 40); c.lineTo(52, 26); c.lineTo(52, 17); c.lineTo(72, 15); c.lineTo(86, 22); c.lineTo(84, 30); c.lineTo(66, 31); c.lineTo(62, 38); c.lineTo(62, 56); c.stroke(); // tail, back, neck, head
    c.beginPath(); c.moveTo(62, 56); c.lineTo(66, 72); c.lineTo(66, 88); c.lineTo(76, 88); c.moveTo(44, 66); c.lineTo(46, 88); c.lineTo(56, 88); c.moveTo(40, 58); c.lineTo(44, 66); c.lineTo(62, 62); c.stroke(); // legs
    c.beginPath(); c.moveTo(60, 42); c.lineTo(68, 46); c.moveTo(60, 46); c.lineTo(68, 50); c.stroke(); c.beginPath(); c.arc(70, 20, 1.6, 0, Math.PI * 2); c.fill(); // arms, eye
    c.lineWidth = 2; c.beginPath(); c.moveTo(66, 31); c.lineTo(74, 34); c.lineTo(82, 31); c.stroke(); c.restore();
  } },
  warn: { w: 192, h: 192, paint(c, W, H) {
    tri(c, W / 2, H * 0.52, W * 0.78, YELLOW, INK, W * 0.04); fit(c, '!', W * 0.43, H * 0.38, W * 0.14, H * 0.34, { fill: INK });
  } },
};

// ------------------------------------------------------------------------------------------------------------ the atlas layout (static)
const ATLAS_W = 2048, PAD = 4;
export const ATLAS = (() => {
  const keys = Object.keys(PANELS).sort((a, b) => PANELS[b].h - PANELS[a].h || PANELS[b].w - PANELS[a].w);
  const rects = {}; let x = 0, y = 0, rowH = 0;
  for (const k of keys) {
    const p = PANELS[k];
    if (x + p.w + PAD > ATLAS_W) { x = 0; y += rowH + PAD; rowH = 0; }
    rects[k] = { x, y, w: p.w, h: p.h }; x += p.w + PAD; rowH = Math.max(rowH, p.h);
  }
  return { W: ATLAS_W, H: Math.ceil((y + rowH + PAD) / 64) * 64, rects };
})();

/** Paint the atlas into a canvas (browser). Fonts must be loaded. */
export function paintAtlas(canvas) {
  canvas.width = ATLAS.W; canvas.height = ATLAS.H;
  const c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height);
  for (const [k, p] of Object.entries(PANELS)) {
    const r = ATLAS.rects[k]; c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip(); c.translate(r.x, r.y);
    p.paint(c, r.w, r.h); c.restore();
  }
  return canvas;
}

// ------------------------------------------------------------------------------------------------------------ faces
class Faces {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.sway = []; this.n = 0; this.byKey = {}; }
  uvOf(key, u, v) { const r = ATLAS.rects[key], hp = 0.5; return [(r.x + hp + u * (r.w - 2 * hp)) / ATLAS.W, 1 - (r.y + hp + v * (r.h - 2 * hp)) / ATLAS.H]; } // u 0..1 left to right, v 0..1 top to bottom of the panel
  vert(key, p, n, u, v, sway) { this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); this.uv.push(...this.uvOf(key, u, v)); this.sway.push(sway, 0); }
  tri(key, a, b, c, n, uvs, sway) { this.vert(key, a, n, uvs[0][0], uvs[0][1], sway); this.vert(key, b, n, uvs[1][0], uvs[1][1], sway); this.vert(key, c, n, uvs[2][0], uvs[2][1], sway); this.n++; this.byKey[key] = (this.byKey[key] || 0) + 1; }
  triOut(key, a, b, c, n, uvs, sway) { const cr = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)); if (cr.dot(n) < 0) this.tri(key, a, c, b, n, [uvs[0], uvs[2], uvs[1]], sway); else this.tri(key, a, b, c, n, uvs, sway); }
  /** a w x h quad centred at c, facing n, upright along `upv`; (u0..u1, v0..v1) the part of the panel shown (u reading left to right as the viewer sees it) */
  quad(key, c, n, upv, w, h, { u0 = 0, u1 = 1, v0 = 0, v1 = 1, sway = 0 } = {}) {
    const R = new THREE.Vector3().crossVectors(upv, n).normalize(), U = upv.clone().normalize();
    const p = (sx, sy) => c.clone().addScaledVector(R, sx * w / 2).addScaledVector(U, sy * h / 2);
    const bl = p(-1, -1), br = p(1, -1), tr = p(1, 1), tl = p(-1, 1);
    this.tri(key, bl, br, tr, n, [[u0, v1], [u1, v1], [u1, v0]], sway); this.tri(key, bl, tr, tl, n, [[u0, v1], [u1, v0], [u0, v0]], sway);
  }
  /** both sides, each reading correctly (the back shows the part [u0, u1] of the panel mirrored in position, never in lettering) */
  quad2(key, c, n, upv, w, h, o = {}) {
    const { u0 = 0, u1 = 1 } = o; this.quad(key, c.clone().addScaledVector(n, o.off || 0), n, upv, w, h, o);
    this.quad(key, c.clone().addScaledVector(n, -(o.off || 0)), n.clone().negate(), upv, w, h, { ...o, u0: 1 - u1, u1: 1 - u0 });
  }
  disc(key, c, n, upv, rad, seg = 20, sway = 0) {
    const R = new THREE.Vector3().crossVectors(upv, n).normalize(), U = upv.clone().normalize(), P = (a) => c.clone().addScaledVector(R, Math.cos(a) * rad).addScaledVector(U, Math.sin(a) * rad), UV = (a) => [0.5 + Math.cos(a) / 2, 0.5 - Math.sin(a) / 2];
    for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2; this.tri(key, c, P(a0), P(a1), n, [[0.5, 0.5], UV(a0), UV(a1)], sway); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('junk', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('move', new THREE.Float32BufferAttribute(this.sway, 2));
    return g;
  }
}

const UPV = new THREE.Vector3(0, 1, 0);
const at = (F, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(F.m);
/** the readable side of a record's thin axis: the sign toward the uphill side (render +z) */
const faceSign = (v) => (v.z >= 0 ? 1 : -1);

/** A feather flag strip: pole edge at `base`, cloth extending along `right` for W metres, Hc metres high, the slice v0..v1 of it. `flip`: the other side (same positions, the panel with the pole on its right, wound the other way, facing n). */
function feather(f, key, base, right, n, W, Hc, v0, v1, flip, sway) {
  const N = Math.max(2, Math.round((v1 - v0) * 14));
  const P = (x, v) => base.clone().addScaledVector(right, x * W).addScaledVector(UPV, v * Hc), UV = (x, v) => [flip ? 1 - x : x, 1 - v];
  const T = (a, b, c) => (flip ? f.tri(key, a[0], c[0], b[0], n, [a[1], c[1], b[1]], sway) : f.tri(key, a[0], b[0], c[0], n, [a[1], b[1], c[1]], sway));
  const V = (x, v) => [P(x, v), UV(x, v)];
  for (let i = 0; i < N; i++) {
    const va = v0 + (v1 - v0) * i / N, vb = v0 + (v1 - v0) * (i + 1) / N, xa = featherX(va), xb = featherX(vb);
    T(V(0, va), V(xa, va), V(xb, vb)); T(V(0, va), V(xb, vb), V(0, vb));
  }
}

/** Every textured face of the scene. Returns { geo (BufferGeometry), counts: { panelKey: triangles }, rowFaces: Map(row index -> [panel keys]) } */
export function buildSignFaces(groundAt) {
  const f = new Faces(), rows = visualRows(), seen = new Map();
  const note = (r, key) => { (seen.get(r.i) || seen.set(r.i, []).get(r.i)).push(key); };
  const poles = rows.filter((r) => r.kind === 'flag' && /PoleShape$/.test(r.name)), letters = letterWords(rows);
  const Lm = (r) => new THREE.Vector3(r.px, r.py, -r.pz);
  for (const r0 of rows) {
    const r = placedRow(r0, groundAt), F = frameOf(r), g = groundAt(r.px, r.pz), n0 = r.name, loc = (x, y, z) => at(F, x, y, z);
    const thinX = r.hx <= r.hz, nA = thinX ? F.a0 : F.z, wA = thinX ? F.z : F.a0, th = Math.min(r.hx, r.hz), wid = Math.max(r.hx, r.hz) * 2;
    const nFront = nA.clone().multiplyScalar(faceSign(nA)), done = (key) => note(r0, key);
    if (r.kind === 'sign') {
      if (/^Sign_Round/.test(n0)) { if (/Signs_Damaged/.test(r.mats)) { const rad = Math.min(r.hz, 0.6) * 1.05, c = loc(0, r.hy - rad, 0), off = Math.max(r.hx, 0.025) + 0.012; f.disc('warn', c.clone().addScaledVector(F.a0, off), F.a0, UPV, rad * 0.98); f.disc('warn', c.clone().addScaledVector(F.a0, -off), F.a0.clone().negate(), UPV, rad * 0.98); done('warn'); } }
      else if (/^Sign_Large/.test(n0)) { const b = boardOf(r); f.quad('check', loc(0, b.cy, 0).addScaledVector(F.a0, faceSign(F.a0) * (b.t / 2 + 0.012)), F.a0.clone().multiplyScalar(faceSign(F.a0)), UPV, b.w, b.h); done('check'); }
      else if (/^Sign_2x4/.test(n0)) { const b = boardOf(r), s = faceSign(F.a0), n = F.a0.clone().multiplyScalar(s), o = s * (b.t / 2 + 0.012); f.quad('s2x4', loc(0, b.cy, 0).addScaledVector(F.a0, o), n, UPV, b.w, b.h); f.quad('plate', loc(0, b.py, 0).addScaledVector(F.a0, o), n, UPV, b.w, b.ph); done('s2x4'); done('plate'); }
      else if (/^Sign_Square/.test(n0)) { const b = boardOf(r), s = faceSign(F.a0); f.quad('gap', loc(0, b.cy, 0).addScaledVector(F.a0, s * (b.t / 2 + 0.012)), F.a0.clone().multiplyScalar(s), UPV, b.w, b.h); done('gap'); }
      else if (/^AdvertCube/.test(n0)) { for (const [a, e] of [[F.a0, r.hx], [F.a0.clone().negate(), r.hx], [F.z, r.hz], [F.z.clone().negate(), r.hz]]) f.quad('cube', loc(0, 0, 0).addScaledVector(a, e + 0.012), a, UPV, r.hz * 2 * 0.98, r.hy * 2 * 0.98); done('cube'); }
      else if (/^Tag_3[12]/.test(n0)) { // the spray tags sit on the letters' faces: laid on the front plane of the nearest letter, facing the reader
        const key = /^Tag_31/.test(n0) ? 'trex' : 'bmb', c0 = loc(0, 0, 0), L = letters.filter((l) => Math.hypot(l.row.px - r.px, l.row.pz - r.pz) < 9).sort((a, b) => Math.hypot(a.row.px - r.px, a.row.pz - r.pz) - Math.hypot(b.row.px - r.px, b.row.pz - r.pz))[0];
        if (L) { const lc = new THREE.Vector3(L.row.px, L.row.py, -L.row.pz), d = c0.clone().sub(lc).dot(L.n), c = c0.clone().addScaledVector(L.n, L.row.hz + 0.03 - d); f.quad(key, c, L.n, UPV, r.hx * 2, r.hy * 2); }
        else f.quad2(key, c0, F.z, F.av, r.hx * 2, r.hy * 2, { off: 0.03 });
        done(key); }
    } else if (r.kind === 'flag') {
      if (/^AdvertFlag/.test(n0)) {
        const kings = /Kings/i.test(r.mats), key = kings ? 'kings' : 'featherRed', keyB = key + 'B', Wd = wid - 0.1, Hc = Math.min(4.4, r.hy * 2 - 1.0), right = new THREE.Vector3().crossVectors(UPV, nFront).normalize();
        const base = loc(0, 0, 0).addScaledVector(right, -wid / 2 + 0.05).setY(r.py + r.hy - 0.1 - Hc);
        feather(f, key, base.clone().addScaledVector(nFront, th + 0.012), right, nFront, Wd, Hc, 0, 1, false, 0.5);
        feather(f, keyB, base.clone().addScaledVector(nFront, -th - 0.012), right, nFront.clone().negate(), Wd, Hc, 0, 1, true, 0.5); done(key); done(keyB); // (from behind the pole is on the viewer's right: the flipped panel)
      } else if (/^Flag(top|mid|low)Shape$/.test(n0)) {
        const nF = F.z.clone().multiplyScalar(faceSign(F.z)), right = new THREE.Vector3().crossVectors(UPV, nF).normalize(), idx = /top/.test(n0) ? 2 : /mid/.test(n0) ? 1 : 0, Hc = 4.4, W = 1.3;
        const base = new THREE.Vector3(r.px, g + 1.3, -r.pz).addScaledVector(right, 0.05);
        feather(f, 'featherRed', base.clone().addScaledVector(nF, 0.03), right, nF, W, Hc, idx / 3, (idx + 1) / 3, false, 0.5);
        feather(f, 'featherRedB', base.clone().addScaledVector(nF, -0.03), right, nF.clone().negate(), W, Hc, idx / 3, (idx + 1) / 3, true, 0.5); done('featherRed');
      } else if (/^Flag_[LR]Shape$/.test(n0)) {
        const isL = /^Flag_L/.test(n0), want = isL ? /^Left/ : /^Right/, pl = poles.filter((p) => /^Left/.test(p.name)).sort((a, b) => Math.hypot(a.px - r.px, a.pz - r.pz) - Math.hypot(b.px - r.px, b.pz - r.pz))[0], pr = poles.filter((p) => /^Right/.test(p.name)).sort((a, b) => Math.hypot(a.px - r.px, a.pz - r.pz) - Math.hypot(b.px - r.px, b.pz - r.pz))[0];
        if (pl && pr) {
          const A = Lm(pl), B = Lm(pr), span = B.clone().sub(A).setY(0), len = span.length(), along = span.clone().normalize();
          let n = new THREE.Vector3().crossVectors(along, UPV).normalize(); // right = up x n must point from the left pole to the right pole: n = along x up
          const y0 = g + 3.7, mid = A.clone().add(B).multiplyScalar(0.5);
          const c = (isL ? A.clone().add(mid) : mid.clone().add(B)).multiplyScalar(0.5).setY(y0 + 0.75);
          f.quad('banner', c.clone().addScaledVector(n, 0.03), n, UPV, len / 2, 1.5, { u0: isL ? 0 : 0.5, u1: isL ? 0.5 : 1, sway: 0.4 });
          f.quad('banner', c.clone().addScaledVector(n, -0.03), n.clone().negate(), UPV, len / 2, 1.5, { u0: isL ? 0.5 : 0, u1: isL ? 1 : 0.5, sway: 0.4 }); done('banner');
        }
      }
    } else if (r.kind === 'gate') {
      const key = r.hint === 'blue' || /Blue/.test(n0) ? 'gateBlue' : 'gateRed', H = Math.min(r.hy * 2, 5), by = -r.hy, ax = r.hx >= r.hz;
      if (/^Flagport/.test(n0)) { const c = loc(0.05, by + H - 0.85, 0); f.quad2(key, c, F.z, UPV, r.hx * 2 - 0.1, 1.4, { off: 0.03, sway: 0.4 }); }
      else { const nn = ax ? F.z : F.a0, c = loc(0, by + H - 1.05, 0); f.quad2(key, c, nn, UPV, 1.2, 1.6, { off: 0.03, sway: 0.4 }); }
      done(key);
    } else if (r.kind === 'net') {
      const key = /Warning/.test(n0) ? 'netClosed' : /Safety/.test(n0) ? 'netDir' : 'netAdv', w = wid - 0.3, h = r.hy * 2 - 0.1;
      f.quad2(key, loc(0, 0, 0), nA, F.av, w, h, { off: th + 0.02, sway: 0.3 }); done(key);
    } else if (r.kind === 'tent') {
      const t = tentOf(r);
      for (const [a, d, w] of [[F.a0, t.bw / 2, t.bl], [F.a0.clone().negate(), t.bw / 2, t.bl], [F.z, t.bl / 2, t.bw], [F.z.clone().negate(), t.bl / 2, t.bw]]) f.quad('valance', loc(0, t.vy, 0).addScaledVector(a, d + 0.045), a, UPV, w, t.vh * 0.92);
      done('valance');
    } else if (r.kind === 'misc') {
      if (/^Blimp/.test(n0)) {
        const B = blimpOf(r), uA = 0.42, ph = 0.75, SX = 14, SY = 6;
        for (const side of [1, -1]) {
          const nrm = F.z.clone().multiplyScalar(side), axisV = F.a0, C = loc(0, 0, 0);
          const P = (s, a) => { const k = Math.sqrt(1 - s * s), dir = nrm.clone().multiplyScalar(Math.cos(a)).addScaledVector(UPV, Math.sin(a)); return C.clone().addScaledVector(axisV, s * B.len).addScaledVector(dir, B.rad * k + 0.1 * k); };
          // viewed from the side the nose points to a0: reading runs along -axis for side +1 (right = up x n), so u grows from the tail to the nose on the other side: the mapping follows the viewer's right
          const R = new THREE.Vector3().crossVectors(UPV, nrm);
          const sgn = R.dot(axisV) >= 0 ? 1 : -1;
          for (let i = 0; i < SX; i++) for (let j = 0; j < SY; j++) {
            const s0 = -uA + 2 * uA * i / SX, s1 = -uA + 2 * uA * (i + 1) / SX, a0 = -ph + 2 * ph * j / SY, a1 = -ph + 2 * ph * (j + 1) / SY;
            const U = (s) => (sgn > 0 ? (s + uA) / (2 * uA) : 1 - (s + uA) / (2 * uA)), V = (a) => 1 - (a + ph) / (2 * ph);
            const pa = P(s0, a0), pb = P(s1, a0), pc = P(s1, a1), pd = P(s0, a1), nn = nrm;
            f.triOut('blimp', pa, pb, pc, nn, [[U(s0), V(a0)], [U(s1), V(a0)], [U(s1), V(a1)]], 0); f.triOut('blimp', pa, pc, pd, nn, [[U(s0), V(a0)], [U(s1), V(a1)], [U(s0), V(a1)]], 0);
          }
        }
        done('blimp');
      } else if (/^Helipad/.test(n0)) { f.disc('helipad', loc(0, r.hy + 0.02, 0), F.av, F.a0, Math.max(r.hx, r.hz) * 0.99, 40); done('helipad'); }
    }
  }
  return { geo: f.geometry(), counts: f.byKey, rowFaces: seen, triangles: f.n };
}

// ------------------------------------------------------------------------------------------------------------ the layer
let _fontsReady = null;
/** Anton (shipped woff2) + the graffiti fonts; resolves with true when Anton loaded (the panels fall back to a bold system face otherwise). */
export function loadSignFonts(base = './assets/fonts/') {
  if (_fontsReady) return _fontsReady;
  _fontsReady = (async () => {
    let ok = false;
    try { const face = new FontFace('Anton', `url(${base}Anton-Regular.woff2)`); await face.load(); document.fonts.add(face); ok = true; } catch (e) { console.warn('sign font Anton failed', e); }
    await loadGraffitiFonts(base);
    await Promise.all(['100px Anton', '100px "JJ Marker"', '100px "JJ Sedgwick"'].map((s) => document.fonts.load(s, 'AB540').catch(() => null)));
    return ok;
  })();
  return _fontsReady;
}

/** The sign layer: one mesh, one material (the atlas). `renderer` for the anisotropy; `groundAt` the terrain's height function. */
export async function buildSignLayer(renderer, groundAt) {
  await loadSignFonts();
  const canvas = document.createElement('canvas'); paintAtlas(canvas);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 8); tex.needsUpdate = true;
  const { geo } = buildSignFaces(groundAt);
  const mat = createJunkMaterial({ map: tex, name: 'SignFaces' });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'signs:frozenwood'; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.userData.atlas = tex;
  return mesh;
}
