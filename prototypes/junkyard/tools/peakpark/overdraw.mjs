// PEAK PARK AAA overhaul (PLAN.md 3.7 step 5; owner WP5a): overdraw of a named object set. The set is drawn alone, every fragment adding 1/255 into
// an 8-bit target (additive, no depth test, the materials' own vertex shaders and discards kept, so a sprite's cut-out corners do not count), then
// the target is read back: mean (in screens: 0.6 = 60% of the screen's pixels shaded once), p95 and max layers per pixel, covered share.
//
//   node tools/peakpark/overdraw.mjs [--set spray|fx|transparent|all|/regex/] [--only P01,P12] [--q "aaa=-spray"] [--port 5342] [--out file.json]
//       [--tick 0]   advance the game N frames before measuring (e.g. a landing's spray: --only P12 --tick 20)
//
// Sets: spray = objects named /spray|fx:particles|particles/i (WP4's pool and the legacy points); fx = names starting fx; transparent = every
// visible object with a transparent material; all = everything visible (the frame's total overdraw without depth test); /regex/ = by name.
// Views: the fixed stills of cams.mjs (shots.mjs's poses and query), medium tier unless the still says otherwise; frames settled as shots.mjs does.
// Budget lines (perf-budget.json): sprayOverdraw (mean screens) per tier.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

/** Opens a still's page and settles it as shots.mjs does (seeded random, virtual clock, panorama, streaming at rest). */
export async function openShot(browser, port, s, extra = '') {
  const { SEED, VCLOCK, blobShim } = await import(path.join(here, 'lib.mjs'));
  const VIEW = { portrait: { width: 390, height: 844 }, landscape: { width: 844, height: 390 } };
  const url = `http://127.0.0.1:${port}/?map=peakpark&hud=0&adapt=0&drive=1&freeze=1&tricks=0&tier=${s.tier}&${s.q}${extra ? '&' + extra : ''}`;
  const ctx = await browser.newContext({ viewport: VIEW[s.view], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await blobShim(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|AudioContext/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.addInitScript(SEED); await page.addInitScript(VCLOCK);
  await page.goto(url);
  await page.waitForFunction(() => window.__shotReady && window.__tick, null, { timeout: 300000, polling: 250 });
  if (s.tp) await page.evaluate(async ([x, z, h]) => {
    const { snowAt } = await import('/src/park/terrain.js');
    const g = window.__game, r = g.rider;
    r.x = x; r.z = z; r.y = snowAt(x, z); r.heading = h; r.vx = r.vy = r.vz = 0; r.speedNow = 0; r.mode = 'RIDE'; r.lean = 0; r.steer = 0;
    g.prev = null; g.chase.reset(r); window.__scene.userData.arrive?.(x, z, h);
  }, s.tp);
  await page.waitForFunction(() => { let n = 0, v = 0; window.__scene.traverse((o) => { if (/^imageBackdrop\d/.test(o.name)) { n++; if (o.visible) v++; } }); return n === v; }, null, { timeout: 30000, polling: 250 }).catch(() => errors.push('panorama not loaded'));
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(() => { let quiet = 0; for (let i = 0; i < 900 && quiet < 3; i += 10) { const j = window.__tick(10, { render: false }); const ps = window.__scene.userData.propStream?.stats; quiet = !j.snow?.queued && !(ps && ps.building) && i >= 50 ? quiet + 1 : 0; } });
  // the renderer (main.js does not expose it): the scene's onBeforeRender hook receives it on the next frame (stills with or without a game)
  await exposeThree(page);
  await page.evaluate(() => { const sc = window.__scene, ob = sc.onBeforeRender; sc.onBeforeRender = function (r, ...a) { window.__R ||= r; return ob.call(this, r, ...a); }; });
  await page.evaluate(() => window.__tick(1, { render: true }));
  return { ctx, page, errors, url };
}

/** In the page: installs window.__peakMeasure = { overdraw(spec), select(spec) }. spec: 'spray' | 'fx' | 'transparent' | 'all' | '/regex/'. */
export function pageHelpers() {
  const M = window.__peakMeasure = {};
  const visibleChain = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  M.select = (spec) => {
    const out = [], re = spec.startsWith('/') ? new RegExp(spec.slice(1, spec.lastIndexOf('/')), spec.slice(spec.lastIndexOf('/') + 1)) : null;
    window.__scene.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material || !visibleChain(o)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const ok = spec === 'all' ? true : spec === 'transparent' ? mats.some((m) => m.transparent) : spec === 'spray' ? /spray|particles/i.test(o.name + ' ' + (o.parent?.name || ''))
        : spec === 'fx' ? /^fx/i.test(o.name) : re ? re.test(o.name) : false;
      if (ok) out.push(o);
    });
    return out;
  };
  // the fragment shader's last statement becomes `gl_FragColor = <c>` (after colour space, grade, fog), keeping discards; one program per tag
  M.inject = (m, glsl, tag) => {
    m.onBeforeCompile = (sh) => { const i = sh.fragmentShader.lastIndexOf('}'); sh.fragmentShader = sh.fragmentShader.slice(0, i) + `\n${glsl}\n}`; };
    m.customProgramCacheKey = () => tag; m.needsUpdate = true;
  };
  /** Draws `objs` alone, each fragment +1/255, into a target the drawing buffer's size; returns layer statistics. */
  M.overdraw = (objs) => {
    const R = window.__R, THREE_ = window.__THREE, scene = window.__scene, cam = window.__camera;
    const size = R.getDrawingBufferSize(new THREE_.Vector2()), W = size.x, H = size.y;
    const rt = new THREE_.WebGLRenderTarget(W, H, { depthBuffer: false });
    const set = new Set(objs), hidden = [];
    scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !set.has(o) && o.visible) { o.visible = false; hidden.push(o); } });
    const saved = [];
    for (const o of objs) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (saved.some((s) => s.m === m)) continue;
      saved.push({ m, blending: m.blending, bs: m.blendSrc, bd: m.blendDst, be: m.blendEquation, dt: m.depthTest, dw: m.depthWrite, tr: m.transparent, obc: m.onBeforeCompile, ck: m.customProgramCacheKey });
      m.blending = THREE_.CustomBlending; m.blendSrc = THREE_.OneFactor; m.blendDst = THREE_.OneFactor; m.blendEquation = THREE_.AddEquation;
      m.depthTest = false; m.depthWrite = false; m.transparent = true;
      M.inject(m, 'gl_FragColor = vec4(1.0 / 255.0, 0.0, 0.0, 1.0);', 'overdraw');
    }
    const bg = scene.background, fog = scene.fog; scene.background = null;
    const clear = R.getClearColor(new THREE_.Color()), ca = R.getClearAlpha();
    R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam); R.setRenderTarget(null); R.setClearColor(clear, ca);
    const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px);
    scene.background = bg; scene.fog = fog;
    for (const o of hidden) o.visible = true;
    for (const s of saved) { Object.assign(s.m, { blending: s.blending, blendSrc: s.bs, blendDst: s.bd, blendEquation: s.be, depthTest: s.dt, depthWrite: s.dw, transparent: s.tr, onBeforeCompile: s.obc, customProgramCacheKey: s.ck }); s.m.needsUpdate = true; }
    rt.dispose();
    const hist = new Uint32Array(256); let sum = 0, covered = 0;
    for (let i = 0; i < W * H; i++) { const v = px[i * 4]; hist[v]++; sum += v; if (v) covered++; }
    let acc = 0, p95 = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= 0.95 * W * H) { p95 = v; break; } }
    let max = 0; for (let v = 255; v >= 0; v--) if (hist[v]) { max = v; break; }
    return { objects: objs.length, w: W, h: H, mean: +(sum / (W * H)).toFixed(3), coveredShare: +(covered / (W * H)).toFixed(3), meanWhereCovered: covered ? +(sum / covered).toFixed(2) : 0, p95, max, saturated: hist[255] };
  };
}

/** The page's three.js module (the optimised dep URL main.js loads), as window.__THREE. */
export async function exposeThree(page) {
  await page.evaluate(async () => {
    if (window.__THREE) return;
    const src = await (await fetch('/src/render/shaderLib.js')).text();
    const u = /from\s+["']([^"']*\/three(?:\.js)?(?:\?[^"']*)?)["']/.exec(src);
    window.__THREE = await import(u ? u[1] : '/node_modules/.vite/deps/three.js');
  });
}

async function main() {
  const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
  const port = Number(arg('port', 5342)), spec = arg('set', 'spray'), only = arg('only', 'P01,P05,P07,P12').split(','), tick = Number(arg('tick', 0));
  process.env.JJ_MAP = 'peakpark';
  const L = await import(path.join(root, 'src/park/layout.js'));
  const { peakShots } = await import(path.join(here, 'cams.mjs'));
  const { startServer, launch } = await import(path.join(here, 'lib.mjs'));
  let { shots } = peakShots(L);
  shots = shots.filter((s) => only.some((o) => s.name.startsWith(o)) && !s.q.includes('t=LAND'));
  const server = await startServer(root, port), browser = await launch();
  const rows = [];
  try {
    for (const s of shots) {
      const { ctx, page, errors } = await openShot(browser, port, s, arg('q', ''));
      await exposeThree(page); await page.evaluate(pageHelpers);
      if (tick) await page.evaluate((n) => window.__tick(n, { render: true }), tick);
      const r = await page.evaluate((spec) => { const objs = window.__peakMeasure.select(spec); return { names: [...new Set(objs.map((o) => o.name || o.type))].slice(0, 12), ...window.__peakMeasure.overdraw(objs) }; }, spec);
      rows.push({ shot: s.name, view: s.view, set: spec, ...r, errors });
      console.error(s.name, JSON.stringify(r));
      await ctx.close();
    }
  } finally { await browser.close(); await server.close(); }
  const outFile = arg('out', null);
  if (outFile) { fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true }); fs.writeFileSync(outFile, JSON.stringify({ set: spec, rows }, null, 1)); }
  console.log('shot'.padEnd(26) + 'objects'.padStart(8) + 'mean'.padStart(8) + 'covered'.padStart(9) + 'p95'.padStart(5) + 'max'.padStart(5));
  for (const r of rows) console.log(r.shot.padEnd(26) + String(r.objects).padStart(8) + r.mean.toFixed(3).padStart(8) + r.coveredShare.toFixed(3).padStart(9) + String(r.p95).padStart(5) + String(r.max).padStart(5));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
