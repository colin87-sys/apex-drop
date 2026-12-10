// PEAK PARK AAA overhaul (PLAN_REV2 R2.1, R2.2 acceptance): measures stills against the target look.
//   node tools/peakpark/lookcheck.mjs --dir <shots dir> [--pano <shots dir rendered with --q pano=0>] [--json out.json]   image checks on shots.mjs output
//     (--pano: 'lavenderScene', the lavender rule without the painted panorama's own pixels)
//   node tools/peakpark/lookcheck.mjs --seams --out <dir> [--only P01,P16] [--q ...] [--port 5301]   browser checks (renders the shots itself)
// Image checks, per still: clipped share (every channel >= 250), the lavender rule (scenery pixels with max channel < 200: share with B - R >= 28; the
// rider, paint, signs and wood masked as warm (R - B > 6) or teal (G - R > 40) or ink (max < 45)), over the whole frame and over the top 45% (the
// backdrop and sky), and automatic colour boxes: lit snow (median of the brightest third of snow-like pixels in the lower 60%), shadow core (median of
// the darkest fifth of bluish snow-like pixels there), their luminance ratio, sky top (row 4) and low sky.
// Browser checks (--seams): for each shot, two frames: as is, and with the procedural backdrop (skirt, cloud sea) hidden; the lavender rule on the pixels
// the backdrop drew. Where the backdrop covers the
// panorama, the seam is the mask's top edge: the mean colour 3-8 px under it (the backdrop) against 3-8 px over it (the panorama), per column;
// and the play tiles' border: 20 points along the rect edge in view, the mean colour 4 m inside against 4 m outside (projected, 3 x 3 px boxes).
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);

const PY = String.raw`
import sys, json, os
import numpy as np
from PIL import Image
def lum(c): return 0.2126*c[...,0] + 0.7152*c[...,1] + 0.0722*c[...,2]
def check(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.int32); H, W, _ = a.shape
    R, G, B = a[...,0], a[...,1], a[...,2]; mx = a.max(-1)
    clip = float(((a >= 250).all(-1)).mean())
    mask = ~((R - B > 6) | (G - R > 40) | (mx < 45))
    def lav(sub, m):
        s = m & (sub.max(-1) < 200)
        n = int(s.sum());
        return (float(((sub[...,2] - sub[...,0]) >= 28)[s].mean()) if n else None, n)
    full, nf = lav(a, mask); top, nt = lav(a[:int(H*0.45)], mask[:int(H*0.45)])
    # --pano <dir>: the same stills rendered with ?pano=0 (the painted panorama hidden): the pixels that differ are the painting's, left out of 'lavenderScene'
    scene = None
    if PANO and os.path.exists(os.path.join(PANO, os.path.basename(p))):
        b = np.asarray(Image.open(os.path.join(PANO, os.path.basename(p))).convert('RGB')).astype(np.int32)
        if b.shape == a.shape: scene = lav(a, mask & (np.abs(a - b).max(-1) <= 3))
    # 'lavenderRel': the same rule with a relative clause for dark pixels (max < 110): B >= 1.35 x R also passes. A blue-black (36,40,58) is not a grey,
    # but can never reach B - R >= 28; the panorama's pixels are left out when --pano is given
    sm = mask & (mx < 200) & ((np.abs(a - b).max(-1) <= 3) if scene is not None else True)
    rel = float((((B - R) >= 28) | ((mx < 110) & (B >= 1.35 * R)))[sm].mean()) if sm.sum() else None
    low = a[int(H*0.4):]; lm = mask[int(H*0.4):]
    snow = lm & ((low[...,2] - low[...,0]) >= 0) & (low.max(-1) - low.min(-1) < 70) & (low.max(-1) > 110)
    out = { 'clip': round(clip, 4), 'lavender': None if full is None else round(full, 4), 'lavenderN': nf, 'lavenderTop': None if top is None else round(top, 4), 'lavenderTopN': nt }
    if scene and scene[0] is not None: out['lavenderScene'] = round(scene[0], 4); out['lavenderSceneN'] = scene[1]
    if rel is not None: out['lavenderRel'] = round(rel, 4)
    if snow.sum() > 500:
        px = low[snow]; L = lum(px.astype(float))
        lit = px[L >= np.percentile(L, 67)]; litc = np.median(lit, 0)
        blu = px[(px[:,2] - px[:,0]) >= 15]
        if len(blu) > 200:
            Lb = lum(blu.astype(float)); core = blu[Lb <= np.percentile(Lb, 20)]; corec = np.median(core, 0)
            out['shadow'] = corec.astype(int).tolist()
            lin = lambda c: np.where(c/255 <= 0.04045, c/255/12.92, ((c/255 + 0.055)/1.055) ** 2.4)
            out['ratio'] = round(float(lum(lin(litc)) / max(lum(lin(corec)), 1e-4)), 2)
        out['lit'] = litc.astype(int).tolist()
    sky = a[4]; sk = sky[(sky[:,2] - sky[:,0]) > 40]
    if len(sk) > 20: out['skyTop'] = np.median(sk, 0).astype(int).tolist()
    return out
d = sys.argv[1]
PANO = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None
res = {}
for f in sorted(os.listdir(d)):
    if f.endswith('.png') and f[0] == 'P': res[f[:-4]] = check(os.path.join(d, f))
print(json.dumps(res))
`;

if (process.argv.includes('--seams')) {
  const root = path.resolve(arg('root', path.join(here, '../..'))), out = path.resolve(arg('out', 'lookcheck'));
  const port = Number(arg('port', 5301)), extra = arg('q', ''), only = arg('only', 'P01,P02,P03,P04,P16,P17').split(',');
  process.env.JJ_MAP = 'peakpark';
  const L = await import(path.join(root, 'src/park/layout.js'));
  const { peakShots } = await import(path.join(here, 'cams.mjs'));
  const { startServer, launch, SEED, VCLOCK, blobShim } = await import(path.join(here, 'lib.mjs'));
  fs.mkdirSync(out, { recursive: true });
  const VIEW = { portrait: { width: 390, height: 844 }, landscape: { width: 844, height: 390 } };
  const server = await startServer(root, port), browser = await launch();
  const base = `http://127.0.0.1:${port}/?map=peakpark&hud=0&adapt=0&drive=1&freeze=1&tricks=0`;
  const shots = peakShots(L).shots.filter((s) => only.some((o) => s.name.startsWith(o)) && !s.q.includes('LAND') && !s.tp);
  // --border: six cameras of its own looking across the play tiles' side and bottom edges from 60 m up, 150 m inside (for the border pairs)
  if (process.argv.includes('--border')) {
    const T = await import(path.join(root, 'src/park/terrain.js'));
    const R = L.TILE_RANGE, x0 = R.X0, x1 = R.X0 + R.COLS * 256, z0 = R.Z0;
    const cs = (e, l) => `cam=${encodeURIComponent(`at:${e[0]},${e[1]},${e[2]},${l[0]},${l[1]},${l[2]},60`)}`;
    const mk = (name, ex, ez, lx, lz) => shots.push({ name, view: 'portrait', tier: 'medium', q: cs([ex, 60, ez], [lx, 0, lz]) });
    for (const pz of [-400, -900, -1300]) { mk(`B-east${pz}`, x1 - 150, pz, x1 + 250, pz - 120); mk(`B-west${pz}`, x0 + 150, pz, x0 - 250, pz - 120); }
    void T; void z0;
  }
  const report = {};
  for (const s of shots) {
    const ctx = await browser.newContext({ viewport: VIEW[s.view], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await blobShim(ctx);
    const page = await ctx.newPage();
    await page.addInitScript(SEED); await page.addInitScript(VCLOCK);
    await page.goto(`${base}&tier=${s.tier}&${s.q}${extra ? '&' + extra : ''}`);
    await page.waitForFunction(() => window.__shotReady && window.__tick, null, { timeout: 300000, polling: 250 });
    await page.waitForFunction(() => { let n = 0, v = 0; window.__scene.traverse((o) => { if (/^imageBackdrop\d/.test(o.name)) { n++; if (o.visible) v++; } }); return n === v; }, null, { timeout: 30000, polling: 250 }).catch(() => {});
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);
    await page.evaluate(() => { let quiet = 0; for (let i = 0; i < 900 && quiet < 3; i += 10) { const j = window.__tick(10, { render: false }); quiet = !j.snow?.queued && i >= 50 ? quiet + 1 : 0; } });
    await page.addStyleTag({ content: 'body > *:not(#game) { display: none !important; }' });
    const shoot = async (name) => { await page.evaluate(() => window.__tick(1, { render: true })); const f = path.join(out, `${s.name}${name}.png`); await page.locator('#game').screenshot({ path: f }); return f; };
    const fa = await shoot('');
    // the play tiles' border points in view: 4 m inside and outside, projected to CSS pixels
    const pts = await page.evaluate(async () => {
      const { TILE_RANGE } = await import('/src/park/layout.js');
      const { groundAt } = await import('/src/park/terrain.js');
      const R = TILE_RANGE, x0 = R.X0, x1 = R.X0 + R.COLS * 256, z0 = R.Z0, z1 = R.Z0 + R.ROWS * 256;
      const cam = window.__camera, W = innerWidth, H = innerHeight, THREE = cam.position.constructor;
      // a point hidden behind the play ground (a ray march against groundAt inside the rect) is skipped
      const B = window.__scene.getObjectByName('backdrop')?.userData.backdrop;
      const inRect = (x, pz) => x > x0 && x < x1 && pz > z0 && pz < z1;
      const hAt = (x, pz) => (inRect(x, pz) ? groundAt(x, pz) : B ? B.heightAt(x, pz) - 0.5 : -1e9);
      const hidden = (P) => { const c = cam.position; for (let i = 1; i < 120; i++) { const t = i / 120 * 0.98, x = c.x + (P.x - c.x) * t, y = c.y + (P.y - c.y) * t, pz = -(c.z + (P.z - c.z) * t); if (y < hAt(x, pz) - 0.3) return true; } return false; };
      const proj = (px, pz) => { const P = new THREE(px, inRect(px, pz) ? groundAt(px, pz) : hAt(px, pz), -pz); if (hidden(P)) return null; const v = P.clone().project(cam); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 ? [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] : null; };
      const out = [];
      const edges = [[(t) => [x0 + t * (x1 - x0), z0], [0, 1]], [(t) => [x0 + t * (x1 - x0), z1], [0, -1]], [(t) => [x0, z0 + t * (z1 - z0)], [1, 0]], [(t) => [x1, z0 + t * (z1 - z0)], [-1, 0]]];
      for (const [f, n] of edges) for (let k = 1; k < 200; k++) { const [px, pz] = f(k / 200); const a = proj(px + n[0] * 4, pz + n[1] * 4), b = proj(px - n[0] * 4, pz - n[1] * 4); if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) >= 2) out.push([a, b]); }
      return out;
    });
    await page.evaluate(() => { const b = window.__scene.getObjectByName('backdrop'); if (b) for (const c of b.children) if (!/forest/.test(c.name)) c.visible = false; });
    const fb = await shoot('-nobackdrop');
    await ctx.close();
    const py = String.raw`
import sys, json
import numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); b = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(float)
pts = json.loads(sys.argv[3]); H, W, _ = a.shape
m = np.abs(a - b).sum(-1) > 6   # where the backdrop drew something
seam = []
for x in range(2, W - 2, 3):
    col = m[:, x]; ys = np.nonzero(col[1:] & ~col[:-1])[0]
    for y in ys[:1]:
        y = y + 1
        if y < 10 or y > H - 10 or not col[y:y + 8].all() or col[y - 9:y - 1].any(): continue
        seam.append((a[y + 3:y + 9, x].mean(0) - a[y - 8:y - 2, x].mean(0)).tolist())
box = lambda p: a[max(0, int(p[1]) - 1):int(p[1]) + 2, max(0, int(p[0]) - 1):int(p[0]) + 2].reshape(-1, 3).mean(0)
step = max(1, len(pts) // 20); pick = pts[::step][:20]
bd = [np.abs(box(p) - box(q)).tolist() for p, q in pick]
r = { 'backdropShare': round(float(m.mean()), 4) }
# the lavender rule on the procedural backdrop's own pixels (skirt, cloud sea): those with max channel < 200, share with B - R >= 28 (warm, teal and
# pixels within 2 of a dark one masked, as in the image check: the rider moves a frame between the two renders, the fir cards' edges)
mn = a.max(-1); near_dark = np.zeros_like(m)
for dy in (-2, -1, 0, 1, 2):
    for dx in (-2, -1, 0, 1, 2): near_dark |= np.roll(np.roll(mn < 110, dy, 0), dx, 1)   # (anti-aliased edges of the dark fir cards)
dk = m & (mn < 200) & ~(a[..., 0] - a[..., 2] > 6) & ~(a[..., 1] - a[..., 0] > 40) & ~near_dark
r['backdropLavender'] = round(float(((a[..., 2] - a[..., 0]) >= 28)[dk].mean()), 4) if dk.sum() else None; r['backdropLavenderN'] = int(dk.sum())
if seam: s = np.array(seam); r['seamN'] = len(seam); r['seamMeanDiff'] = s.mean(0).round(1).tolist(); r['seamMeanAbs'] = np.abs(s).mean(0).round(1).tolist()
if bd: d = np.array(bd); r['pairs'] = [[list(map(int, p)), list(map(int, q))] for p, q in pick]; r['borderPairs'] = len(bd); r['borderMeanAbs'] = d.mean(0).round(1).tolist(); r['borderMax'] = d.max(0).round(1).tolist()
print(json.dumps(r))
`;
    report[s.name] = JSON.parse(execFileSync('python3', ['-I', '-c', py, fa, fb, JSON.stringify(pts)]).toString());
    console.log(s.name, JSON.stringify(report[s.name]));
  }
  fs.writeFileSync(path.join(out, 'seams.json'), JSON.stringify(report, null, 1));
  await browser.close(); await server.close();
} else {
  const dir = path.resolve(arg('dir', '.'));
  const res = JSON.parse(execFileSync('python3', ['-I', '-c', PY, dir, arg('pano', '') ? path.resolve(arg('pano')) : '']).toString());
  for (const [k, v] of Object.entries(res)) console.log(k.padEnd(26), JSON.stringify(v));
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(res, null, 1));
}
