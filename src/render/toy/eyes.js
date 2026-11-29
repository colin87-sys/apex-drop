// APEX DROP — visor screen eye expressions, drawn once into a canvas atlas (browser only).
// Each rider's screen material points its UV window at one cell, so changing mood is free.
import * as THREE from 'three';

export const EXPRESSIONS = [
  'dot', 'happy', 'angry', 'sleepy',
  'heart', 'cross', 'star', 'wink',
  'ring', 'sad', 'line', 'laugh',
  'bars', 'shard', 'hypno', 'blank',
  'pill', 'pixel', 'slant', 'tall',
];

let _atlas = null;
const COLS = 4, ROWS = 5, CELL = 256;

/** Lazily build the shared atlas texture: white eyes on the dark screen colour. */
export function getEyeAtlas() {
  if (_atlas) return _atlas;
  const cv = document.createElement('canvas');
  cv.width = COLS * CELL;
  cv.height = ROWS * CELL;
  const g = cv.getContext('2d');
  EXPRESSIONS.forEach((name, i) => {
    const ox = (i % COLS) * CELL, oy = Math.floor(i / COLS) * CELL;
    g.save();
    g.translate(ox, oy);
    g.fillStyle = '#05070b';
    g.fillRect(0, 0, CELL, CELL);
    g.strokeStyle = g.fillStyle = '#ffffff';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const side of [-1, 1]) drawEye(g, name, CELL / 2 + side * CELL * 0.2, CELL * 0.5, CELL * 0.1, side);
    g.restore();
  });
  const texture = new THREE.CanvasTexture(cv);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  _atlas = { texture, cols: COLS, rows: ROWS, canvas: cv };
  return _atlas;
}

function drawEye(g, name, x, y, r, side) {
  g.lineWidth = r * 0.55;
  switch (name) {
    case 'dot':
      g.beginPath(); g.ellipse(x, y, r * 0.7, r * 1.05, 0, 0, Math.PI * 2); g.fill(); break;
    case 'happy':
      g.beginPath(); g.arc(x, y + r * 0.5, r, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); break;
    case 'laugh':
      g.beginPath(); g.moveTo(x - r, y - r * 0.4); g.lineTo(x + r * 0.2 * side, y + r * 0.1); g.lineTo(x - r, y + r * 0.6); g.stroke(); break;
    case 'angry':
      g.beginPath(); g.moveTo(x - r, y - r * 0.6 * side); g.lineTo(x + r, y + r * 0.2 * side); g.lineTo(x + r * 0.2, y + r * 0.8); g.lineTo(x - r * 0.8, y + r * 0.3); g.closePath(); g.fill(); break;
    case 'sleepy':
      g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y + r * 0.7, x + r, y); g.stroke(); break;
    case 'sad':
      g.beginPath(); g.ellipse(x, y + r * 0.2, r * 0.6, r * 0.8, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(x - r * side, y - r * 1.1); g.lineTo(x + r * 0.6 * side, y - r * 1.5); g.stroke(); break;
    case 'heart': {
      const s = r * 1.1;
      g.beginPath(); g.moveTo(x, y + s * 0.9);
      g.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.45);
      g.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9); g.fill(); break;
    }
    case 'cross':
      g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); break;
    case 'star': {
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.5 : r * 1.25;
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath(); g.fill(); break;
    }
    case 'wink':
      if (side < 0) { g.beginPath(); g.ellipse(x, y, r * 0.7, r * 1.05, 0, 0, Math.PI * 2); g.fill(); }
      else { g.beginPath(); g.arc(x, y + r * 0.5, r, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      break;
    case 'ring':
      g.beginPath(); g.arc(x, y, r * 0.9, 0, Math.PI * 2); g.stroke(); break;
    case 'line':
      g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke(); break;
    case 'bars':
      for (let k = -1; k <= 1; k++) { g.fillRect(x + k * r * 0.7 - r * 0.2, y - r * (0.4 + 0.5 * (k + 1)), r * 0.4, r * (0.8 + (k + 1))); }
      break;
    case 'shard':
      g.beginPath(); g.moveTo(x - r * side, y - r); g.lineTo(x + r * side, y); g.lineTo(x - r * 0.4 * side, y + r); g.closePath(); g.fill(); break;
    case 'pill': // the toy-sheet default: soft vertical capsules
      g.beginPath(); g.roundRect(x - r * 0.72, y - r * 2.3, r * 1.44, r * 4.6, r * 0.72); g.fill(); break;
    case 'tall':
      g.beginPath(); g.roundRect(x - r * 0.5, y - r * 1.25, r * 1.0, r * 2.5, r * 0.5); g.fill(); break;
    case 'slant': // narrowed, inner corners down
      g.save(); g.translate(x, y); g.rotate(side * -0.35);
      g.beginPath(); g.roundRect(-r * 0.45, -r * 0.8, r * 0.9, r * 1.6, r * 0.4); g.fill(); g.restore(); break;
    case 'pixel': { // chunky pixel plus
      const q = r * 0.42;
      g.fillRect(x - q * 0.5, y - q * 1.5, q, q * 3); g.fillRect(x - q * 1.5, y - q * 0.5, q * 3, q);
      break;
    }
    case 'hypno':
      g.lineWidth = r * 0.25;
      for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(x, y, r * 0.38 * k, 0, Math.PI * 2); g.stroke(); }
      break;
    default:
      break;
  }
}
