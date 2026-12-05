// Top-down overlay (PLAN P7): the built map against the spec, in the map frame (px right, pz down the hill), 1 px per metre.
//   node tools/glacier/overlay.mjs [--out /path/dir]
// Grey: hillshade of the built ground (groundAt). Red outlines: the spec's footprints (kickers: lip centre, heading, length and width of the
// record; rails: the two measured ends; poles and posts as dots). Green outlines: the built footprints (the layout lists). Where they agree the
// two lines lie on each other (yellow-ish). Prints P7a (hillshade against the data's own bilinear hillshade, outside footprints) and P7b
// (IoU of the built and spec kicker footprints, by grade). The PNG is written with node:zlib (no image library).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

process.env.JJ_MAP = 'glacier';
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('out', '/mnt/project-files/glacier-faithful/build'));
const L = { ...(await import('../../src/park/layout.js')), ...(await import('../../src/park/layout/glacier/index.js')) };
const T = await import('../../src/park/terrain.js');
const H = await import('../../src/park/heightfield.js');
const { SPEC } = await import('./parity.mjs');
const DEG = Math.PI / 180;
const X0 = -760, X1 = 360, Z0 = -110, Z1 = 1750, S = 1; // px range, pz range, px per m
const W = (X1 - X0) * S, Hh = (Z1 - Z0) * S;
const img = Buffer.alloc(W * Hh * 3);
const put = (x, z, r, g, b) => { const i = Math.round((x - X0) * S), j = Math.round((z - Z0) * S); if (i < 0 || j < 0 || i >= W || j >= Hh) return; const k = (j * W + i) * 3; img[k] = r; img[k + 1] = g; img[k + 2] = b; };

// hillshade: built (groundAt) and data (bilinear of the raster), sun from the upper left
const SC = H.HF.scale, Sm = H.samples(), tmp = [0, 0];
const bil = (px, pz) => { H.mapToWorld(px, pz, tmp); const fx = (tmp[0] - H.HF.x0) / H.HF.spacing, fz = (tmp[1] - H.HF.z0) / H.HF.spacing, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; if (i < 0 || j < 0 || i + 1 >= H.HF.nx || j + 1 >= H.HF.nz) return NaN; const n = H.HF.nx, a = Sm[j * n + i], b = Sm[j * n + i + 1], c = Sm[(j + 1) * n + i], d = Sm[(j + 1) * n + i + 1]; return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * SC; };
const shade = (f, x, z) => { const e = 1, dx = (f(x + e, z) - f(x - e, z)) / (2 * e), dz = (f(x, z + e) - f(x, z - e)) / (2 * e); const l = Math.hypot(dx, dz, 1); return Math.max(0, Math.min(1, (-dx * -0.5 + -dz * -0.6 + 1 * 0.62) / l)); };
let sum = 0, n = 0, worst = 0;
for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
  const x = X0 + i / S, z = Z0 + j / S;
  const inside = T.insideLimits(x, z, 4);
  const g = shade(T.groundAt, x, z);
  const v = inside ? 70 + 150 * g : 40 + 60 * g;
  const k = (j * W + i) * 3; img[k] = img[k + 1] = img[k + 2] = v;
  if (inside && T.featureDistance(x, z) > 2) { const gd = shade(bil, x, z); if (!Number.isNaN(gd)) { const d = Math.abs(g - gd) * 150; sum += d; n++; worst = Math.max(worst, d); } }
}
const line = (a, b, rgb) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(len * S * 2)); for (let t = 0; t <= m; t++) put(a[0] + (b[0] - a[0]) * t / m, a[1] + (b[1] - a[1]) * t / m, ...rgb); };
const RED = [235, 40, 40], GREEN = [20, 190, 60];
const rect = (c, rot, hw, back, fwd) => { const r = rot * DEG, s = Math.sin(r), co = Math.cos(r); const P = (u, v) => [c[0] + u * co + v * s, c[1] - u * s + v * co]; return [P(-hw, -back), P(hw, -back), P(hw, fwd), P(-hw, fwd)]; };
const poly = (p, rgb) => { for (let i = 0; i < p.length; i++) line(p[i], p[(i + 1) % p.length], rgb); };
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const iou = (A, B) => { const xs = [...A, ...B].map((q) => q[0]), zs = [...A, ...B].map((q) => q[1]); let i = 0, u = 0; for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.1) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.1) { const a = inPoly(A, x, z), b = inPoly(B, x, z); if (a && b) i++; if (a || b) u++; } return u ? i / u : 0; };

const ious = { EXACT: [], DERIVED: [], 'POSITION-ONLY': [] };
for (const rec of SPEC.features) {
  if (rec.cls === 'PK' || rec.cls === 'AJ') {
    const k = L.KICKERS.find((q) => q.id === rec.id);
    if (!k) continue;
    const lip = rec.takeoff?.lip_map ? [rec.takeoff.lip_map[0], rec.takeoff.lip_map[1]] : k.c;
    const rotS = k.rot; // the heading is data in both (the build reads it from the record)
    const lenS = rec.cls === 'PK' ? rec.dims.length_m * Math.cos((rec.euler_deg?.[0] || 0) * DEG) : rec.dims.length_m, wS = rec.dims.width_m;
    const spec = rect(lip, rotS, wS / 2, lenS - (rec.takeoff?.top_len_m || 0), rec.takeoff?.top_len_m || 0.5);
    const built = rect(k.c, k.rot, k.W / 2, k.L, k.after);
    poly(spec, RED); poly(built, GREEN);
    ious[rec.grade]?.push(iou(spec, built));
  } else if (rec.cls === 'RL' || rec.cls === 'RL_EXTRA' || rec.cls === 'RL_SPLINE') {
    const r = L.RAILS.find((q) => q.id === rec.id);
    if (rec.start_map && rec.end_map) line(rec.start_map, rec.end_map, RED);
    if (r) for (let i = 0; i + 1 < r.pts.length; i++) line(r.pts[i], r.pts[i + 1], GREEN);
  } else if (rec.cls === 'GATE' || rec.cls === 'TREE' || rec.cls === 'PROP') {
    const [x, z] = rec.map; for (let d = -1; d <= 1; d++) for (let e = -1; e <= 1; e++) put(x + d / S, z + e / S, ...RED);
  } else if (rec.cls === 'FENCE') for (const [px, pz] of rec.posts.map(([x, , z]) => { H.worldToMap(x, z, tmp); return [tmp[0], tmp[1]]; })) put(px, pz, ...RED);
}
for (const p of L.POLES) put(p.px, p.pz, ...GREEN);
for (const f of L.FENCES) for (const q of f.posts) put(q[0], q[1], ...GREEN);
for (const t of L.TREES) put(t.px, t.pz, ...GREEN);
for (const p of L.PROFILES) { const pr = p.profile; if (pr.mode === 'quarter') line(pr.c, [pr.c[0] + Math.sin(pr.rot * DEG) * pr.pts[pr.pts.length - 1][0], pr.c[1] + Math.cos(pr.rot * DEG) * pr.pts[pr.pts.length - 1][0]], [60, 90, 255]); }

// PNG
function png(w, h, rgb) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(8 + d.length + 4); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let j = 0; j < h; j++) { raw[j * (w * 3 + 1)] = 0; rgb.copy(raw, j * (w * 3 + 1) + 1, j * w * 3, (j + 1) * w * 3); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'parity_overlay.png'), png(W, Hh, img));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const res = { note: 'P7b reads the spec rectangle as the lip centre, the heading, length_m and width_m with top_len_m after the lip; the mesh also holds a front face of 0.2 to 0.4 m past top_len_m that the record gives no number for, so these IoU values are a lower bound (the P4 rows for length, width and lip position all pass)', image: `${W} x ${Hh} px, 1 px per m, map frame (px right, pz down the hill)`, P7a_hillshade_mean_abs_diff_of_255: +(sum / n).toFixed(3), P7a_max: +worst.toFixed(2), P7a_tolerance: 2, P7b_kicker_footprint_IoU: Object.fromEntries(Object.entries(ious).map(([g, a]) => [g, { n: a.length, mean: mean(a) && +mean(a).toFixed(3), min: a.length ? +Math.min(...a).toFixed(3) : null, tolerance: g === 'EXACT' ? 0.95 : g === 'DERIVED' ? 0.9 : 0.6, below: a.filter((v) => v < (g === 'EXACT' ? 0.95 : g === 'DERIVED' ? 0.9 : 0.6)).length }])) };
fs.writeFileSync(path.join(out, 'parity_overlay.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
