// Glacier look plan PR 0: the six numbers of glacier-visual-research/REPORT.md, computed by one piece of code for the real frames and for ours,
// plus a side-by-side sheet. Decoding and drawing run in headless Chromium (canvas), so there are no dependencies.
//
//   node tools/glacier/look-metrics.mjs --shots <dir with G*-landscape.png ...> --out <round dir> [--real <dir with real_a/b/c.png>] [--label text]
//   node tools/glacier/look-metrics.mjs --files a.png,b.png --out <dir>          (metrics only for those files)
//
// Black letterbox bars (rows whose mean is under 8/255 at the top and bottom, as in real_a/b/c) are cropped first. Every image is then scaled to 640 px wide. Definitions (luminance L = (0.299 R + 0.587 G + 0.114 B) / 255, in 0..1):
//   meanLum    mean of L over the whole frame
//   dark       share of pixels with L < 0.35
//   p5         5th percentile of L
//   edgeTop40  mean gradient magnitude sqrt(dL/dx^2 + dL/dy^2) (forward differences) over the top 40% of the rows
//   plainSky   share of the upper half that is "plain sky": a 3 x 3 neighbourhood whose L range is under 0.03 and that is blue (B - R > 0.03). Calibrated on the
//              research frames: real_a/b/c give 0.57/0.39/0.53 (report: 0.57), the prototype's stills 0.81 to 0.91 (report: 0.80)
//   meanSat    mean HSV saturation
// The frames are software-rendered and the real ones are compressed video: read the numbers as a guide, the sheet decides.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (n, d = null) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const shots = arg('shots'), out = arg('out'), real = arg('real', '/mnt/project-files/glacier-visual-research'), label = arg('label', '');
if (!out || (!shots && !arg('files'))) { console.error('usage: look-metrics.mjs --shots dir --out dir [--real dir]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const ours = arg('files') ? arg('files').split(',') : fs.readdirSync(shots).filter((f) => /^[GI].*\.png$/.test(f)).sort().map((f) => path.join(shots, f));
const reals = ['real_a.png', 'real_b.png', 'real_c.png'].map((f) => path.join(real, f)).filter((f) => fs.existsSync(f));
const b64 = (f) => fs.readFileSync(f).toString('base64');

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id=c></canvas>');
const measure = (src, tile = null, isReal = false) => page.evaluate(async ([src, tile, isReal]) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode();
  const tw = tile ? img.width / 4 : img.width, th = tile ? img.height / 4 : img.height;
  const c0 = document.createElement('canvas'); c0.width = tw; c0.height = th;
  const g0 = c0.getContext('2d', { willReadFrequently: true }); if (tile) g0.drawImage(img, tile[0] * tw, tile[1] * th, tw, th, 0, 0, tw, th); else g0.drawImage(img, 0, 0);
  img.width = tw; img.height = th;
  const rowMean = (y) => { const q = g0.getImageData(0, y, img.width, 1).data; let t = 0; for (let i = 0; i < q.length; i += 4) t += 0.299 * q[i] + 0.587 * q[i + 1] + 0.114 * q[i + 2]; return t / img.width; };
  let y0 = 0, y1 = img.height; while (y0 < y1 - 1 && rowMean(y0) < 8) y0++; while (y1 > y0 + 1 && rowMean(y1 - 1) < 8) y1--;
  const W = 640, H = Math.round((y1 - y0) * W / img.width);
  const cv = document.getElementById('c'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c0, 0, y0, img.width, y1 - y0, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, L = new Float32Array(W * H);
  let sum = 0, dark = 0, sat = 0; const hist = new Uint32Array(256);
  // the engine's fps/draw-call pill (bottom centre of every shot) is not scene: its pixels are left out of the luminance numbers
  const inPill = (i) => { const x = i % W, y = (i / W) | 0; return !isReal && y > H * 0.9 && x > W * 0.38 && x < W * 0.62; };
  let counted = 0;
  for (let i = 0; i < W * H; i++) {
    if (inPill(i)) { L[i] = L[i - 1] || 0.7; continue; }
    counted++;
    const r = d[i * 4] / 255, gg = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255, l = 0.299 * r + 0.587 * gg + 0.114 * b;
    L[i] = l; sum += l; if (l < 0.35) dark++; hist[Math.min(255, Math.round(l * 255))]++;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); sat += mx > 0 ? (mx - mn) / mx : 0;
  }
  const n = counted; let acc = 0, p5 = 0; for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= 0.05 * n) { p5 = k / 255; break; } }
  const top = Math.floor(H * 0.4); let e = 0, ec = 0;
  for (let y = 0; y < top; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x, dx = L[i + 1] - L[i], dy = L[i + W] - L[i]; e += Math.hypot(dx, dy); ec++; }
  const half = Math.floor(H / 2); let plain = 0, pc = 0;
  for (let y = 1; y < half; y++) for (let x = 1; x < W - 1; x++) {
    let lo = 9, hi = -9; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const v = L[(y + j) * W + x + k]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const i = (y * W + x) * 4, r = d[i] / 255, b = d[i + 2] / 255;
    pc++; if (hi - lo < 0.03 && b - r > 0.03) plain++;
  }
  return { w: W, h: H, meanLum: sum / n, dark: dark / n, p5, edgeTop40: e / ec, plainSky: plain / pc, meanSat: sat / n };
}, [src, tile, isReal]);
const r4 = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(4) : v]));

const result = { label, files: {}, real: {}, realClip: {} };
const sheetFile = path.join(real, 'real_glacier_contact_sheet.png');
if (fs.existsSync(sheetFile)) for (let k = 0; k < 15; k++) result.realClip[`tile${k}`] = r4(await measure(b64(sheetFile), [k % 4, Math.floor(k / 4)], true));
for (const f of reals) result.real[path.basename(f)] = r4(await measure(b64(f), null, true));
for (const f of ours) result.files[path.basename(f)] = r4(await measure(b64(f)));
const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const KEYS = ['meanLum', 'dark', 'p5', 'edgeTop40', 'plainSky', 'meanSat'];
const pick = (re) => Object.entries(result.files).filter(([k]) => re.test(k)).map(([, v]) => v);
const summary = (rows) => Object.fromEntries(KEYS.map((k) => [k, rows.length ? +med(rows.map((r) => r[k])).toFixed(4) : null]));
result.medianG1toG6Landscape = summary(pick(/^[GI][1-6]-.*landscape/));
result.medianPlainSkyG1G2G4 = +(med(pick(/^[GI][124]-.*landscape/).map((r) => r.plainSky)) ?? 0).toFixed(4);
result.medianG1toG6Portrait = summary(pick(/^[GI][1-6]-.*portrait/));
result.realMean = summary(Object.values(result.real));
result.realClipMedian = summary(Object.values(result.realClip));
const TARGETS = { // PLAN.md section 3
  meanLum: { target: 0.66, band: [0.62, 0.72] }, dark: { target: 0.048, band: [0.035, 0.08] }, p5: { target: 0.37, band: [0.32, 0.42] },
  edgeTop40: { target: 0.041, band: [0.035, 9] }, plainSky: { target: 0.57, band: [0.50, 0.65] }, meanSat: { target: 0.20, band: [0.17, 0.24] },
};
result.targets = TARGETS;
const m = result.medianG1toG6Landscape;
result.inBand = Object.fromEntries(KEYS.map((k) => { const v = k === 'plainSky' ? result.medianPlainSkyG1G2G4 : m[k]; return [k, v == null ? null : v >= TARGETS[k].band[0] && v <= TARGETS[k].band[1]]; }));
fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(result, null, 2));

// the sheet: real_a/b/c on the left, ours (G2, G3, G4 landscape) on the right; then the other views as a strip
const pairs = [['real_a.png', 'G2-sun-landscape.png'], ['real_b.png', 'G3-pipe-landscape.png'], ['real_c.png', 'G4-park-landscape.png']];
const strip = ['G1-vista-landscape.png', 'G5-back-landscape.png', 'G6-side-landscape.png'];
const find = (n) => ours.find((f) => path.basename(f) === n);
const sheet = {
  rows: pairs.map(([a, b]) => [reals.find((f) => path.basename(f) === a), find(b)]).map(([a, b]) => [a && b64(a), b && b64(b)]),
  strip: strip.map(find).map((f) => f && b64(f)),
};
await page.evaluate(async ({ rows, strip, label }) => {
  const load = async (s) => { if (!s) return null; const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); return i; };
  const W = 640, H = 300, cv = document.getElementById('c'), g = cv.getContext('2d');
  cv.width = W * 2 + 30; cv.height = 28 + rows.length * (H + 10) + (H + 10) / 2 + 40; g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#ddd'; g.font = '16px sans-serif'; g.fillText('REAL (video frames)', 10, 20); g.fillText('OURS ' + label, W + 30, 20);
  const fit = (i, x, y, w, h) => { if (!i) return; const s = Math.min(w / i.width, h / i.height); g.drawImage(i, x, y, i.width * s, i.height * s); };
  let y = 28;
  for (const [a, b] of rows) { fit(await load(a), 10, y, W, H); fit(await load(b), W + 20, y, W, H); y += H + 10; }
  const sh = (H + 10) / 2, sw = (W * 2 + 10) / 3 - 6;
  for (let k = 0; k < strip.length; k++) fit(await load(strip[k]), 10 + k * (sw + 8), y, sw, sh);
}, { ...sheet, label });
const png = await page.locator('#c').screenshot({ type: 'png' });
fs.writeFileSync(path.join(out, 'sheet.png'), png);
await browser.close();
console.log(JSON.stringify({ real: result.realMean, ours: m, plainSkyG1G2G4: result.medianPlainSkyG1G2G4, inBand: result.inBand }, null, 1));
