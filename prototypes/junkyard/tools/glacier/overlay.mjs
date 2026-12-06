// Top-down overlay and the P7 checks (PLAN 10.3), in the map frame (px right, pz down the hill), 1 px per metre.
//   P7a  hillshade of the built ground (groundAt) against a hillshade of max(native raster, the spec's meshes) rendered here from the sidecar
//        (the spec's collider meshes through their matrices, rasterised by this file's own triangle scan, not by the engine): mean absolute
//        difference <= 1 of 255, over the band.
//   P7b  per mesh feature, the built footprint (the feature's own surface more than 0.05 m above the terrain) against the spec footprint (its
//        mesh more than 0.05 m above the terrain), on a 0.5 m grid: intersection over union >= 0.98.
//   P7c  writes parity_overlay.png: the built hillshade, the spec footprints in red, the built ones in green (where they agree: yellow), rails
//        (spec chain red, built path green) and poles as dots.
//   node tools/glacier/overlay.mjs [--out /path/dir]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const X0 = -760, X1 = 360, Z0 = -140, Z1 = 1760;

/** Rasterise world-frame triangles (map frame, Float64) into `grid` (cell size cs, origin gx0, gz0, width gw) by scanning each triangle's cells at their centres: the highest y wins. */
function scan(tri, grid, gx0, gz0, gw, gh, cs) {
  for (let t = 0; t < tri.length; t += 9) {
    const ax = tri[t], ay = tri[t + 1], az = tri[t + 2], bx = tri[t + 3], by = tri[t + 4], bz = tri[t + 5], cx = tri[t + 6], cy = tri[t + 7], cz = tri[t + 8];
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(den) < 1e-12) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - gx0) / cs - 0.5)), i1 = Math.min(gw - 1, Math.ceil((Math.max(ax, bx, cx) - gx0) / cs - 0.5));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - gz0) / cs - 0.5)), j1 = Math.min(gh - 1, Math.ceil((Math.max(az, bz, cz) - gz0) / cs - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = gx0 + (i + 0.5) * cs, z = gz0 + (j + 0.5) * cs;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den, l3 = 1 - l1 - l2;
      if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
      const y = l1 * ay + l2 * by + l3 * cy;
      if (y > grid[j * gw + i]) grid[j * gw + i] = y;
    }
  }
}

/** The spec's mesh parts of one record as map-frame Float64 triangles, from the sidecar (independent of src/park/layout/glacier/meshes.js). */
function specTriangles(rec, geom, H, roles = ['collider']) {
  const out = [], tmp = [0, 0];
  for (const p of rec.mesh_parts || []) {
    if (!roles.includes(p.role)) continue;
    const v = geom.get(`mesh/${p.mesh}/v`).data, f = geom.get(`mesh/${p.mesh}/f`).data, M = p.matrix, nv = v.length / 3;
    const X = new Float64Array(nv), Yv = new Float64Array(nv), Zv = new Float64Array(nv);
    for (let i = 0; i < nv; i++) {
      const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2];
      const wx = M[0] * x + M[1] * y + M[2] * z + M[3], wy = M[4] * x + M[5] * y + M[6] * z + M[7], wz = M[8] * x + M[9] * y + M[10] * z + M[11];
      H.worldToMap(wx, wz, tmp); X[i] = tmp[0]; Yv[i] = wy - H.HF.y0; Zv[i] = tmp[1];
    }
    for (let t = 0; t < f.length; t += 3) for (let k = 0; k < 3; k++) out.push(X[f[t + k]], Yv[f[t + k]], Zv[f[t + k]]);
  }
  return Float64Array.from(out);
}

export async function runOverlay(C, { png = null } = {}) {
  const { T, H, SPEC, L, geom } = C;
  const rows = [];
  const add = (r) => rows.push({ gated: true, approx: false, note: '', ...r, diff: r.diff ?? Math.abs(r.built - r.spec), pass: r.pass ?? (Math.abs(r.built - r.spec) <= r.tol + 1e-9) });
  if (!geom) return { rows, mad: null, ious: [] };
  const S = H.samples(), NX = H.HF.nx, SC = H.HF.scale, tmp = [0, 0];
  const raster = (px, pz) => { // the data's own bilinear reading, y in the map frame
    H.mapToWorld(px, pz, tmp);
    const fx = (tmp[0] - H.HF.x0) / H.HF.spacing, fz = (tmp[1] - H.HF.z0) / H.HF.spacing, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    if (i < 0 || j < 0 || i + 1 >= NX || j + 1 >= H.HF.nz) return NaN;
    const a = S[j * NX + i], b = S[j * NX + i + 1], c = S[(j + 1) * NX + i], d = S[(j + 1) * NX + i + 1];
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * SC - H.HF.y0;
  };
  // ---- P7a: the band at 1 m: built ground against max(raster, every spec snow mesh)
  const W = X1 - X0, Hh = Z1 - Z0;
  const spec = new Float32Array(W * Hh), built = new Float32Array(W * Hh), inBand = new Uint8Array(W * Hh);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
    const x = X0 + i + 0.5, z = Z0 + j + 0.5, k = j * W + i;
    inBand[k] = T.insideLimits(x, z, -2) ? 1 : 0;
    spec[k] = raster(x, z); built[k] = inBand[k] ? T.groundAt(x, z) : NaN;
  }
  const SNOW = ['PK', 'AJ', 'PIPE', 'HIP', 'COMBO', 'WALL', 'PAD', 'EXTRA', 'SNOW'];
  const meshRecs = SPEC.features.filter((r) => SNOW.includes(r.cls) && (r.mesh_parts || []).some((p) => p.role === 'collider'));
  const specTri = new Map();
  for (const r of meshRecs) { const t = specTriangles(r, geom, H); specTri.set(r.id, t); scan(t, spec, X0, Z0, W, Hh, 1); }
  const shade = (g, i, j) => {
    const k = j * W + i, dx = (g[k + 1] - g[k - 1]) / 2, dz = (g[k + W] - g[k - W]) / 2, l = Math.hypot(dx, dz, 1);
    return Math.max(0, Math.min(1, (dx * 0.5 + dz * 0.6 + 1.2) / l / 1.7));
  };
  let sum = 0, n = 0;
  for (let j = 1; j < Hh - 1; j++) for (let i = 1; i < W - 1; i++) {
    const k = j * W + i;
    if (!inBand[k] || !inBand[k - 1] || !inBand[k + 1] || !inBand[k - W] || !inBand[k + W]) continue;
    if (!Number.isFinite(spec[k]) || !Number.isFinite(spec[k - 1] + spec[k + 1] + spec[k - W] + spec[k + W])) continue;
    sum += Math.abs(shade(built, i, j) - shade(spec, i, j)) * 255; n++;
  }
  const mad = sum / n;
  add({ id: 'overlay', cls: 'OVERLAY', check: 'P7', quantity: `hillshade of groundAt against the hillshade of max(raster, spec meshes), ${n} cells: mean absolute difference (of 255)`, spec: 0, built: mad, tol: 1 });

  // ---- P7b: per mesh feature at 0.5 m
  const ious = [], CS = 0.5, foot = new Map();
  for (const r of meshRecs) {
    const t = specTri.get(r.id);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < t.length; i += 3) { x0 = Math.min(x0, t[i]); x1 = Math.max(x1, t[i]); z0 = Math.min(z0, t[i + 2]); z1 = Math.max(z1, t[i + 2]); }
    const gx0 = Math.floor(x0) - 1, gz0 = Math.floor(z0) - 1, gw = Math.ceil((x1 - gx0 + 1) / CS), gh = Math.ceil((z1 - gz0 + 1) / CS);
    const g = new Float32Array(gw * gh).fill(-Infinity);
    scan(t, g, gx0, gz0, gw, gh, CS);
    let inter = 0, uni = 0;
    const sF = new Uint8Array(gw * gh), bF = new Uint8Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const x = gx0 + (i + 0.5) * CS, z = gz0 + (j + 0.5) * CS, base = raster(x, z);
      const s = g[j * gw + i] - base > 0.05;
      const bt = T.meshTopOf(r.id, x, z), b = Number.isFinite(bt) && bt - T.baseAt(x, z) > 0.05;
      sF[j * gw + i] = s ? 1 : 0; bF[j * gw + i] = b ? 1 : 0;
      if (s && b) inter++; if (s || b) uni++;
    }
    const iou = uni ? inter / uni : 1;
    ious.push({ id: r.id, cls: r.cls, grade: r.grade, iou, cells: uni });
    foot.set(r.id, { gx0, gz0, gw, gh, sF, bF });
    add({ id: r.id, cls: r.cls, check: 'P7', quantity: `footprint IoU, built against spec (${uni} cells of 0.5 m)`, spec: 1, built: iou, tol: 0.02, approx: r.grade !== 'EXACT' });
  }

  if (png) {
    const img = Buffer.alloc(W * Hh * 3);
    for (let j = 1; j < Hh - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i, v = inBand[k] ? 70 + 150 * shade(built, i, j) : 40;
      img[k * 3] = img[k * 3 + 1] = img[k * 3 + 2] = Number.isFinite(v) ? v : 40;
    }
    const put = (x, z, r, g, b) => { const i = Math.round(x - X0 - 0.5), j = Math.round(z - Z0 - 0.5); if (i < 0 || j < 0 || i >= W || j >= Hh) return; const k = (j * W + i) * 3; img[k] = r; img[k + 1] = g; img[k + 2] = b; };
    const edge = (F, which, rgb) => {
      const a = F[which];
      for (let j = 0; j < F.gh; j++) for (let i = 0; i < F.gw; i++) {
        if (!a[j * F.gw + i]) continue;
        if ((i > 0 && a[j * F.gw + i - 1]) && (i + 1 < F.gw && a[j * F.gw + i + 1]) && (j > 0 && a[(j - 1) * F.gw + i]) && (j + 1 < F.gh && a[(j + 1) * F.gw + i])) continue;
        put(F.gx0 + (i + 0.5) * CS, F.gz0 + (j + 0.5) * CS, ...rgb);
      }
    };
    for (const F of foot.values()) { edge(F, 'sF', [235, 40, 40]); edge(F, 'bF', [20, 190, 60]); }
    const line = (a, b, rgb) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(len * 2)); for (let t = 0; t <= m; t++) put(a[0] + (b[0] - a[0]) * t / m, a[1] + (b[1] - a[1]) * t / m, ...rgb); };
    for (const r of SPEC.features.filter((q) => q.chains)) { const m = r.chains.find((c) => c.role === 'main'); if (m) for (let i = 0; i + 1 < m.polyline_map.length; i++) line(m.polyline_map[i], m.polyline_map[i + 1], [235, 40, 40]); }
    for (const q of L.RAILS) for (let i = 0; i + 1 < q.pts.length; i++) line(q.pts[i], q.pts[i + 1], [20, 190, 60]);
    for (const p of L.POLES) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) put(p.px + a, p.pz + b, 60, 140, 255);
    fs.mkdirSync(path.dirname(png), { recursive: true });
    fs.writeFileSync(png, encodePng(W, Hh, img));
    fs.writeFileSync(png.replace(/\.png$/, '.json'), JSON.stringify({ extent: { X0, X1, Z0, Z1 }, mad, iou: ious }));
  }
  return { rows, mad, ious };
}

function encodePng(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let j = 0; j < h; j++) { raw[j * (w * 3 + 1)] = 0; rgb.copy(raw, j * (w * 3 + 1) + 1, j * w * 3, (j + 1) * w * 3); }
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1] && process.argv[1].endsWith('overlay.mjs')) {
  const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
  const out = path.resolve(arg('out', '/mnt/project-files/glacier-faithful/build'));
  const { runParity } = await import('./parity.mjs');
  const r = await runParity({ noOverlay: false, png: path.join(out, 'parity_overlay.png') });
  console.log(`P7a mean abs difference ${r.overlay.mad.toFixed(3)} of 255; ${r.overlay.ious.length} footprints, worst IoU ${Math.min(...r.overlay.ious.map((q) => q.iou)).toFixed(4)}`);
}
