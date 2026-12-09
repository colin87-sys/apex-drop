// PEAK PARK AAA overhaul (PLAN_REV2 R2.4.1): the scenery census. Every VISUALS record group (Peak Park's built, drawn-only meshes: houses, eagles,
// flags, rails) rendered alone, largest first, each part in its own hue (left) and lit by its class from tables/props.js PROPS.classes (right), so the
// tags can be checked by eye.
//   node tools/peakpark/prop-census.mjs --out <dir> [--top 16] [--port 5362] [--root <game dir>]
// Writes <out>/census.json (record, name, triangles, share, parts, box, class per part) and <out>/<rank>-<record>.png, <out>/sheet.png.
//   node tools/peakpark/prop-census.mjs --look <shots dir> --dbg <shots dir with --q propdbg=1> [--json out.json]
// The R2.4 acceptance on stills (shots.mjs twice, the second with &propdbg=1: junk.js's JJ_AAA program then writes R = class x 32, G = the sun on it (shadows x facing), B = 255):
// per still the lavender rule on the scenery's own pixels (the junk program's, warm / teal / ink masked as lookcheck does), the rock class in shade
// (median sRGB, against (50,55,85)), the firs' (foliage class) luminance spread (p90 - p10 and sd), and how many pixels each class covers.
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const root = path.resolve(arg('root', path.join(here, '../..'))), out = path.resolve(arg('out', 'prop-census'));
const port = Number(arg('port', 5362)), top = Number(arg('top', 16));
process.env.JJ_MAP = 'peakpark';
const { startServer, launch, SEED, VCLOCK, blobShim } = await import(path.join(here, 'lib.mjs'));
fs.mkdirSync(out, { recursive: true });

if (arg('look')) {
  const PY = String.raw`
import sys, os, json
import numpy as np
from PIL import Image
nd, dd = sys.argv[1], sys.argv[2]; res = {}; pool = []
lum = lambda c: 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
for f in sorted(os.listdir(dd)):
    if not (f.endswith('.png') and f[0] == 'P' and os.path.exists(os.path.join(nd, f))): continue
    a = np.asarray(Image.open(os.path.join(nd, f)).convert('RGB')).astype(np.int32); d = np.asarray(Image.open(os.path.join(dd, f)).convert('RGB')).astype(np.int32)
    ours = (d[..., 2] >= 250) & (np.abs(d[..., 0] - np.round(d[..., 0] / 32) * 32) <= 1)
    cls = np.round(d[..., 0] / 32).astype(int); lit = d[..., 1] / 255
    R, G, B = a[..., 0], a[..., 1], a[..., 2]; mx = a.max(-1)
    keep = ours & ~((R - B > 6) | (G - R > 40) | (mx < 45)) & (mx < 200)
    r = { 'sceneryPx': int(ours.sum()), 'lavenderN': int(keep.sum()), 'lavender': round(float(((B - R) >= 28)[keep].mean()), 4) if keep.sum() else None,
          'classPx': { str(k): int((ours & (cls == k)).sum()) for k in range(9) if (ours & (cls == k)).sum() } }
    fl = keep & ((B - R) < 28); r['failByClass'] = { str(k): int((fl & (cls == k)).sum()) for k in range(9) if (fl & (cls == k)).sum() }
    rk = ours & (cls == 1) & (lit < 0.3)
    pool.append(a[rk])
    if rk.sum() > 15: r['rockShade'] = np.median(a[rk], 0).astype(int).tolist(); r['rockShadeN'] = int(rk.sum())
    rl = ours & (cls == 1) & (lit > 0.7)
    if rl.sum() > 30: r['rockLit'] = np.median(a[rl], 0).astype(int).tolist()
    fo = ours & (cls == 6)
    if fo.sum() > 50: L = lum(a[fo].astype(float)); r['fir'] = { 'px': int(fo.sum()), 'p10': round(float(np.percentile(L, 10)), 1), 'p90': round(float(np.percentile(L, 90)), 1), 'spread': round(float(np.percentile(L, 90) - np.percentile(L, 10)), 1), 'sd': round(float(L.std()), 1) }
    sn = ours & (cls == 8)
    if sn.sum() > 50: r['lane'] = np.median(a[sn], 0).astype(int).tolist()
    fail = keep & ((B - R) < 28); o = (a * 0.4).astype(np.uint8); o[keep & ~fail] = [80, 200, 80]; o[fail] = [255, 40, 40]
    Image.fromarray(np.concatenate([a.astype(np.uint8), o], 1)).save(os.path.join(dd, 'lav-' + f))
    res[f[:-4]] = r
pool = np.concatenate(pool) if pool else np.zeros((0, 3))
if len(pool): res['ALL'] = { 'rockShade': np.median(pool, 0).astype(int).tolist(), 'rockShadeN': int(len(pool)), 'rockShadeP25': np.percentile(pool, 25, 0).astype(int).tolist(), 'rockShadeP75': np.percentile(pool, 75, 0).astype(int).tolist() }
print(json.dumps(res))
`;
  const res = JSON.parse(execFileSync('python3', ['-I', '-c', PY, path.resolve(arg('look')), path.resolve(arg('dbg'))]).toString());
  for (const [k, v] of Object.entries(res)) console.log(k.padEnd(24), JSON.stringify(v));
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(res, null, 1));
  process.exit(0);
}
const server = await startServer(root, port), browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await blobShim(ctx);
const page = await ctx.newPage();
await page.addInitScript(SEED); await page.addInitScript(VCLOCK);
await page.goto(`http://127.0.0.1:${port}/?map=peakpark&hud=0&adapt=0&drive=1&freeze=1&tricks=0&tier=medium`);
await page.waitForFunction(() => window.__shotReady && window.__tick, null, { timeout: 300000, polling: 250 });
const res = await page.evaluate(async (top) => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const { VISUALS, MANIFEST } = await import('/src/park/layout/threelines/index.js');
  const { PROPS } = await import('/src/render/peak/tables/props.js');
  const { classOfPart, CLASS_IDS } = await import('/src/render/peak/propsShading.js');
  const { classify } = await import('/src/render/props/threelines.js');
  const total = VISUALS.reduce((s, v) => s + v.tri.length / 9, 0);
  const groups = new Map();
  for (const v of VISUALS) { let g = groups.get(v.rec); if (!g) groups.set(v.rec, g = { rec: v.rec, parts: [], tris: 0 }); g.parts.push(v); g.tris += v.tri.length / 9; }
  const list = [...groups.values()].sort((a, b) => b.tris - a.tris);
  const W = 420, H = 320, canvas = document.createElement('canvas'); canvas.width = W * 2; canvas.height = H;
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setClearColor(0xdfe3ee);
  const CLS = { rock: '#3a4466', wood: '#8a6a4a', roof: '#4a6aaa', metal: '#9ca4b4', painted: '#d0484c', snow: '#f4f4fa', other: '#ff00ff' };
  const out = []; let acc = 0;
  for (const [rank, g] of list.slice(0, top).entries()) {
    acc += g.tris;
    const mk = (colOf) => {
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xeef0ff, 0x556070, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(0.5, 0.8, 0.4); sc.add(d);
      const box = new THREE.Box3();
      const name = MANIFEST.find((x) => x.id === g.rec)?.name || '';
      const items = colOf ? g.parts.map((p, i) => [p.tri, colOf(p, i)]) : g.parts.flatMap((p) => classify(PROPS, p, name).map(([t, , cls]) => [t, new THREE.Color(CLS[cls] || CLS.other)]));
      items.forEach(([t, col]) => {
        const pos = new Float32Array(t.length);
        for (let k = 0; k < t.length; k += 9) for (let j = 0; j < 9; j += 3) { const s = j === 3 ? 6 : j === 6 ? 3 : 0; pos[k + j] = t[k + s]; pos[k + j + 1] = t[k + s + 1]; pos[k + j + 2] = -t[k + s + 2]; }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); sc.add(m); box.expandByObject(m);
      });
      return { sc, box };
    };
    const a = mk((p, i) => new THREE.Color().setHSL((i * 0.618) % 1, 0.65, 0.55));
    const b = mk(null); // the classes as props/threelines.js classify cuts them (the house and the flag strings per triangle)
    const c = a.box.getCenter(new THREE.Vector3()), sz = a.box.getSize(new THREE.Vector3()), rad = Math.max(sz.x, sz.y, sz.z) * 0.62;
    const cam = new THREE.PerspectiveCamera(35, W / H, 0.1, 5000); cam.position.copy(c).add(new THREE.Vector3(1.1, 0.75, 1.3).normalize().multiplyScalar(rad / Math.tan(17.5 * Math.PI / 180))); cam.lookAt(c);
    r.setScissorTest(true);
    r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.render(a.sc, cam);
    r.setViewport(W, 0, W, H); r.setScissor(W, 0, W, H); r.render(b.sc, cam);
    const m = MANIFEST.find((x) => x.id === g.rec);
    out.push({ rank, rec: g.rec, name: m?.name, kind: m?.kind, tris: g.tris, share: +(g.tris / total).toFixed(4), cum: +(acc / total).toFixed(4), parts: g.parts.map((p) => [p.id, p.tri.length / 9, classOfPart(PROPS, p.id, MANIFEST.find((x) => x.id === g.rec)?.name)]), size: sz.toArray().map((x) => +x.toFixed(1)), png: canvas.toDataURL('image/png') });
  }
  return { total, records: groups.size, list: out, classIds: CLASS_IDS };
}, top);
for (const g of res.list) { fs.writeFileSync(path.join(out, `${String(g.rank).padStart(2, '0')}-${g.rec}.png`), Buffer.from(g.png.split(',')[1], 'base64')); delete g.png; }
fs.writeFileSync(path.join(out, 'census.json'), JSON.stringify(res, null, 1));
for (const g of res.list) console.log(String(g.rank).padStart(2), g.rec.padEnd(14), String(g.tris).padStart(6), (g.cum * 100).toFixed(1).padStart(5) + '%', g.name, g.size.join('x'), [...new Set(g.parts.map((p) => p[2]))].join(','));
const py = String.raw`
import sys, os
from PIL import Image, ImageDraw
d = sys.argv[1]; fs = sorted(f for f in os.listdir(d) if f[:2].isdigit() and f.endswith('.png'))
ims = [Image.open(os.path.join(d, f)) for f in fs]; w, h = ims[0].size; cols = 2; rows = (len(ims) + cols - 1) // cols
s = Image.new('RGB', (w * cols, (h + 18) * rows), (255, 255, 255)); dr = ImageDraw.Draw(s)
for i, (f, im) in enumerate(zip(fs, ims)):
    x, y = (i % cols) * w, (i // cols) * (h + 18); s.paste(im, (x, y + 18)); dr.text((x + 4, y + 3), f[:-4], fill=(0, 0, 0))
s.save(os.path.join(d, 'sheet.png'))
`;
execFileSync('python3', ['-I', '-c', py, out]);
console.log(`${res.records} records, ${res.total} triangles; sheet ${path.join(out, 'sheet.png')}`);
await browser.close(); await server.close();
