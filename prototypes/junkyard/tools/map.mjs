// Park v2 maps of the height function (docs-plan/PLAN-v2.md section 2), drawn in plain Node with no browser:
//   map-top.png      top-down: shaded relief of groundAt, downhill to the right, the rider's left at the top,
//                    the rideable limits, feature footprints, zone names and the profile knots
//   map-profile.png  side profile of the main line (heights stretched 2x as in the plan's diagram) with the
//                    ridge and trough lanes and every knot
//   node tools/map.mjs [--out <folder>] [--scale <px per m, top-down>]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { groundAt, baseAt, laneY, LANE, limitsAt, insideLimits, surfaceAt } from '../src/park/terrain.js';
import { MAIN_KNOTS, RIDGE_KNOTS, TROUGH_KNOTS, ZONES, LIMIT_KEYS, TERRAFORM, GARDEN, PARK } from '../src/park/layout.js';
import { FOOTPRINTS, distanceTo, footprintBounds } from '../src/park/footprints.js';

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const OUT = arg('--out', 'shots/map');
const SCALE = Number(arg('--scale', 1));
fs.mkdirSync(OUT, { recursive: true });

// ---- a tiny RGB image with a PNG writer ----
function image(w, h, bg = [255, 255, 255]) {
  const d = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) d.set(bg, i * 3);
  const set = (x, y, c, a = 1) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 3;
    for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] * (1 - a) + c[k] * a);
  };
  const line = (x0, y0, x1, y1, c, width = 1, a = 1) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    const r = (width - 1) / 2;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) if (dx * dx + dy * dy <= r * r + 0.25) set(x + dx, y + dy, c, a);
    }
  };
  const dot = (x, y, r, c) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) set(x + dx, y + dy, c); };
  return { w, h, d, set, line, dot };
}
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function writePng(file, img) {
  const raw = Buffer.alloc((img.w * 3 + 1) * img.h);
  for (let y = 0; y < img.h; y++) { raw[y * (img.w * 3 + 1)] = 0; Buffer.from(img.d.buffer, y * img.w * 3, img.w * 3).copy(raw, y * (img.w * 3 + 1) + 1); }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.w, 0); ihdr.writeUInt32BE(img.h, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}

// ---- a 5x7 bitmap font for labels (capitals, digits, a few signs) ----
const GLYPHS = {
  A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', D: '1e11111111111e', E: '1f10101e10101f', F: '1f10101e101010',
  G: '0e1110171111 0f', H: '1111111f111111', I: '0e04040404040e', J: '07020202021 20c', K: '11121418141211', L: '1010101010101f',
  M: '111b1515111111', N: '1111191513111 1', O: '0e11111111110e', P: '1e11111e101010', Q: '0e111111151209', R: '1e11111e141211',
  S: '0f10100e01011e', T: '1f040404040404', U: '1111111111110e', V: '11111111110a04', W: '11111115151b11', X: '11110a040a1111',
  Y: '11110a04040404', Z: '1f01020408101f', 0: '0e11131519110e', 1: '040c040404040e', 2: '0e1101020408 1f', 3: '1f02040201110e',
  4: '02060a121f0202', 5: '1f101e0101110e', 6: '0608101e11110e', 7: '1f010204080808', 8: '0e11110e11110e', 9: '0e11110f01020c',
  '-': '0000001f000000', '.': '0000000000000c', ':': '000c0c000c0c00', ' ': '00000000000000', '/': '01010204081010', '(': '02040808080402', ')': '08040202020408',
};
function text(img, s, x, y, c, size = 2) {
  let cx = x;
  for (const ch of String(s).toUpperCase()) {
    const g = (GLYPHS[ch] || GLYPHS[' ']).replace(/ /g, '');
    for (let row = 0; row < 7; row++) {
      const bits = parseInt(g.slice(row * 2, row * 2 + 2), 16);
      for (let col = 0; col < 5; col++) if (bits & (16 >> col)) for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) img.set(cx + col * size + a, y + row * size + b, c);
    }
    cx += 6 * size;
  }
  return cx - x;
}
const textWidth = (s, size = 2) => String(s).length * 6 * size;

// ---- top-down ----
const PX0 = -180, PX1 = 180, PZ0 = -60, PZ1 = 2380;
const MARGIN = 46;
{
  const W = Math.round((PZ1 - PZ0) * SCALE), H = Math.round((PX1 - PX0) * SCALE);
  const img = image(W, H + 2 * MARGIN, [246, 246, 243]);
  const toX = (pz) => (pz - PZ0) * SCALE, toY = (px) => MARGIN + (px - PX0) * SCALE;
  const sun = [-0.45, 0.75, -0.48]; // from up-left of the map
  const sl = Math.hypot(...sun); sun.forEach((v, i) => { sun[i] = v / sl; });
  const yMin = -640, yMax = 20;
  const lim = [0, 0];
  for (let j = 0; j < H; j++) {
    const px = PX0 + (j + 0.5) / SCALE;
    for (let i = 0; i < W; i++) {
      const pz = PZ0 + (i + 0.5) / SCALE;
      const e = 0.5 / SCALE;
      const y = groundAt(px, pz);
      const gx = (groundAt(px + e, pz) - groundAt(px - e, pz)) / (2 * e), gz = (groundAt(px, pz + e) - groundAt(px, pz - e)) / (2 * e);
      // normal in (px, y, pz) with the sun over the map's top-left (rider's left, uphill)
      const n = [-gx, 1, -gz], nl = Math.hypot(...n);
      const lit = Math.max(0, (n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]) / nl);
      const t = Math.min(1, Math.max(0, (y - yMin) / (yMax - yMin)));
      const inside = insideLimits(px, pz);
      // inside: snow white to ice blue by height; outside: blue-grey flanks
      let c = inside ? [236 - 40 * (1 - t), 242 - 26 * (1 - t), 250] : [176, 186, 204];
      const surf = inside ? surfaceAt(px, pz) : null;
      if (surf === 'powder') c = [c[0] + 12, c[1] + 6, c[2]];
      if (surf === 'fast') c = [c[0] - 18, c[1] - 6, c[2] - 6];
      const shade = 0.55 + 0.6 * lit;
      img.set(i, MARGIN + j, c.map((v) => Math.min(255, v * shade)));
    }
  }
  // feature footprints
  for (const f of FOOTPRINTS) {
    const [x0, x1, z0, z1] = footprintBounds(f, 0.5);
    const col = f.terrain ? [120, 150, 110] : [40, 44, 56];
    for (let px = x0; px <= x1; px += 0.5 / SCALE) for (let pz = z0; pz <= z1; pz += 0.5 / SCALE) {
      if (distanceTo(f, px, pz) <= 0) img.set(toX(pz), toY(px), col, f.terrain ? 0.25 : 0.55);
    }
  }
  // limits, drawn on the rounded outline
  let prev = null;
  for (let pz = LIMIT_KEYS.pz[0]; pz <= LIMIT_KEYS.pz[LIMIT_KEYS.pz.length - 1]; pz += 1) {
    const [l, r] = limitsAt(pz, lim);
    if (prev) { img.line(toX(pz - 1), toY(prev[0]), toX(pz), toY(l), [214, 40, 40], 2); img.line(toX(pz - 1), toY(prev[1]), toX(pz), toY(r), [214, 40, 40], 2); }
    prev = [l, r];
  }
  // the Garden rectangle
  for (const [a, b, c, d] of [[GARDEN.pz0, GARDEN.px0, GARDEN.pz1, GARDEN.px0], [GARDEN.pz0, GARDEN.px1, GARDEN.pz1, GARDEN.px1], [GARDEN.pz0, GARDEN.px0, GARDEN.pz0, GARDEN.px1], [GARDEN.pz1, GARDEN.px0, GARDEN.pz1, GARDEN.px1]]) img.line(toX(a), toY(b), toX(c), toY(d), [235, 120, 20], 1);
  // the main lane's knots on the centre line, pz ticks and zone names
  for (const [pz] of MAIN_KNOTS) img.dot(toX(pz), toY(0), 2, [20, 90, 200]);
  for (let pz = 0; pz <= 2339; pz += 100) {
    img.line(toX(pz), MARGIN + H, toX(pz), MARGIN + H + 8, [60, 60, 60]);
    if (pz % 300 === 0 || pz === 2339) text(img, pz, toX(pz) - textWidth(pz) / 2, MARGIN + H + 12, [60, 60, 60]);
  }
  for (const t of [-30, 150, 480, 530, 790, 900, 1620, 1829, 2339]) img.line(toX(t), MARGIN - 8, toX(t), MARGIN, [60, 60, 60]);
  ZONES.forEach((z, k) => {
    const pz = (Math.max(z.pz[0], PZ0) + Math.min(z.pz[1], PZ1)) / 2;
    const top = z.px[0] < -1e8, bottom = z.px[1] > 1e8;
    const y = top && bottom ? 8 : top ? 8 : bottom ? MARGIN + H + 28 : MARGIN + H + 28;
    const label = z.name;
    const w = textWidth(label, 1);
    if (z.px[0] > -1e8 && z.px[1] < 1e8) { text(img, label, toX(pz) - w / 2, toY((z.px[0] + z.px[1]) / 2), [30, 30, 30], 1); return; }
    text(img, label, toX(pz) - w / 2, y + (k % 2) * 12, [30, 30, 30], 1);
  });
  text(img, 'PX -180', 4, MARGIN + 4, [60, 60, 60], 1);
  text(img, 'PX 180', 4, MARGIN + H - 12, [60, 60, 60], 1);
  writePng(path.join(OUT, 'map-top.png'), img);
}

// ---- side profile ----
{
  const XS = 0.5, YS = 1; // px per m along, px per m up: heights stretched 2x
  const L = 70, R = 30, T = 30, B = 40;
  const W = Math.round((2380 - PZ0) * XS) + L + R, H = Math.round(660 * YS) + T + B;
  const img = image(W, H, [250, 250, 248]);
  const toX = (pz) => L + (pz - PZ0) * XS, toY = (y) => T + (20 - y) * YS;
  for (let y = 0; y >= -600; y -= 100) { img.line(L, toY(y), W - R, toY(y), [225, 225, 225]); text(img, y, 4, toY(y) - 7, [90, 90, 90], 2); }
  for (let pz = 0; pz <= 2339; pz += 300) { img.line(toX(pz), T, toX(pz), H - B, [225, 225, 225]); text(img, pz, toX(pz) - textWidth(pz) / 2, H - B + 10, [90, 90, 90], 2); }
  const curve = (f, colour, width, from = PZ0, to = 2369) => {
    let p = null;
    for (let pz = from; pz <= to; pz += 0.5) { const q = [toX(pz), toY(f(pz))]; if (p) img.line(p[0], p[1], q[0], q[1], colour, width); p = q; }
  };
  // the side slopes either side of the crest, the trough lane, then the centre line on top
  curve((pz) => laneY(LANE.main, pz), [170, 180, 200], 1);
  curve((pz) => laneY(LANE.trough, pz), [60, 150, 90], 2, 880, 1640);
  curve((pz) => laneY(LANE.ridge, pz), [200, 120, 40], 2, PZ0, 170);
  curve((pz) => baseAt(0, pz), [30, 60, 140], 2);
  for (const [pz, y] of MAIN_KNOTS) img.dot(toX(pz), toY(y), 3, [20, 90, 200]);
  for (const [pz, y] of RIDGE_KNOTS) img.dot(toX(pz), toY(y), 3, [200, 120, 40]);
  for (const [pz, y] of TROUGH_KNOTS) img.dot(toX(pz), toY(y), 3, [60, 150, 90]);
  const notes = [[126, 'CORNICE'], [300, 'THREE SISTERS'], [505, 'CROSSROADS'], [660, 'BLOCKTOWN'], [845, 'FORK'], [1300, 'THREE KINGS'], [1530, 'STEP-UP'], [1725, 'SCRAP GARDEN'], [1920, 'PLUNGE'], [2060, 'LAST SEND'], [2310, 'FINISH']];
  for (const [pz, s] of notes) text(img, s, toX(pz) + 6, toY(baseAt(0, pz)) - 22, [40, 40, 40], 1);
  text(img, 'MAIN (CENTRE)', W - R - 260, T + 10, [30, 60, 140], 2);
  text(img, 'RIDGE LANE', W - R - 260, T + 30, [200, 120, 40], 2);
  text(img, 'TROUGH LANE', W - R - 260, T + 50, [60, 150, 90], 2);
  text(img, 'HEIGHTS X2', W - R - 260, T + 70, [90, 90, 90], 2);
  writePng(path.join(OUT, 'map-profile.png'), img);
}
console.log(`wrote ${path.join(OUT, 'map-top.png')} and ${path.join(OUT, 'map-profile.png')} (park pz ${PARK.PZ_MIN} to ${PARK.PZ_MAX}, ${TERRAFORM.length} terraform shapes)`);
