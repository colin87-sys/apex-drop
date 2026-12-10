// PEAK PARK AAA spray (PLAN.md 2.9, WP4): stills of the spray while riding, before and after, and the spray's numbers, in headless Chromium (SwiftShader).
//   node tools/peakpark/spray-shots.mjs --out <dir> [--port 5330] [--before "look=old"] [--tier medium] [--only after,before,puffs]
// One autopilot ride down the Peak line (no freeze, a virtual clock and seeded Math.random), stepped frame by frame without drawing. The "after" ride
// picks four moments by the rider's state: a groomed carve, powder straight, a powder carve, and 0.3 s after the hardest landing in powder; the
// "before" ride (default ?look=old) shoots the same sim times (the sim is the same, the bot ride is byte-identical). Writes <name>.png and
// spray.json: per shot the live particles, the overdraw estimate (summed on-screen quad area of the live sprites / the screen), and over the ride the
// most particles, the most upload bytes in a frame, the spray draw calls, the most live clouds.
// "puffs" (PLAN_REV2 R2.6): with ?aaa=-spray (the legacy points carry the snow), 20 big puffs 0.3-1.5 m in front of the camera, each drawn alone;
// the share of the screen each changes; "puffsOld" the same with ?look=old (no clamp), for comparison.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const root = path.resolve(path.join(here, '../..')), out = path.resolve(arg('out', 'spray-shots'));
const port = Number(arg('port', 5330)), before = arg('before', 'look=old'), tier = arg('tier', 'medium'), only = arg('only', 'after,before,puffs').split(',');
process.env.JJ_MAP = 'peakpark';
const { startServer, launch, SEED, VCLOCK, blobShim } = await import(path.join(here, 'lib.mjs'));
import { execFileSync } from 'node:child_process';
fs.mkdirSync(out, { recursive: true });
const server = await startServer(root, port);
const browser = await launch();
const base = `http://127.0.0.1:${port}/?map=peakpark&hud=0&adapt=0&drive=1&tricks=0&tier=${tier}&line=peak&t=0.01`;
const result = { tier, shots: {} };

async function open(q) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await blobShim(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|AudioContext/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  await page.addInitScript(SEED);
  await page.addInitScript(VCLOCK);
  await page.goto(`${base}${q ? '&' + q : ''}`);
  await page.waitForFunction(() => window.__shotReady && window.__tick, null, { timeout: 300000, polling: 250 });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(async () => {
    const { powderAt } = await import('/src/render/peak/powder.js');
    window.__powderAt = powderAt;
    const m = window.__scene.getObjectByName('fx:spray') || window.__scene.getObjectByName('fx:particles');
    m.onBeforeRender = (r, s, cam) => { window.__cam = cam; };
  });
  await page.addStyleTag({ content: 'body > *:not(#game) { display: none !important; }' });
  return { ctx, page, errors };
}

// one frame of the ride (not drawn) and the rider's state; the spray's numbers when the pool is on
const STEP = () => {
  window.__tick(1, { render: false });
  const g = window.__game, r = g.rider, p = window.__powderAt(r.x, r.z), S = g.fx.peakSpray;
  return { t: r.time, mode: r.mode, v: r.speedNow, steer: Math.abs(r.steer ?? (r.lean || 0) / 0.56), d: p.powder, rock: p.rock,
    live: S ? S.count() : g.fx.count(), up: S ? S.stats.uploadBytes : 0, clouds: S ? S.liveClouds() : 0 };
};

async function ride(name, q, targets) {
  const { ctx, page, errors } = await open(q);
  const hist = [], picks = targets ? [...targets] : [], want = targets ? null : { groomedCarve: null, powderStraight: null, powderCarve: null, powderLanding: null };
  let maxLive = 0, maxUp = 0, landAt = null, bestImpact = 0;
  const shoot = async (label, st) => {
    const s = await page.evaluate(() => {
      window.__tick(1, { dt: 1e-4, render: true });
      const g = window.__game, S = g.fx.peakSpray, cam = window.__cam;
      let draws = 0; window.__scene.traverse((o) => { if (o.name === 'fx:spray' && o.visible) draws++; });
      let bins = null;
      if (S && cam) { // live sprites by depth from the camera: behind it, faded (near), in view; and those off the side of the view
        bins = { behind: 0, near: 0, view: 0, offside: 0 }; const d = S.mesh.geometry.attributes.a0.data.array, e = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements, now = S.mesh.material.uniforms.uTime.value;
        for (let i = 0; i < d.length / 16; i++) { const o = i * 16, age = now - d[o + 3]; if (age < 0 || age >= d[o + 7]) continue; const k = d[o + 10], m = (1 - Math.exp(-k * age)) / k;
          const X = d[o] + d[o + 4] * m, Y = d[o + 1] + d[o + 5] * m + d[o + 11] * (m - age) / k, Z = d[o + 2] + d[o + 6] * m, vz = -(e[2] * X + e[6] * Y + e[10] * Z + e[14]), vx = e[0] * X + e[4] * Y + e[8] * Z + e[12];
          if (vz < 0) bins.behind++; else if (vz < 0.77) bins.near++; else if (Math.abs(vx * P[0] / vz) > 1.2) bins.offside++; else bins.view++; }
      }
      return { bins, live: S ? S.count() : g.fx.count(), overdraw: S && cam ? +S.overdraw(cam).toFixed(3) : null, sprayDraws: draws, calls: window.__jj.calls };
    });
    await page.locator('#game').screenshot({ path: path.join(out, `${label}-${name}.png`) });
    // the overdraw, measured (PLAN.md 3.7.5): every fragment the pool keeps multiplies the frame by 0.97 (no saturation on bright snow); per pixel
    // layers = ln(with / without) / ln(0.97), averaged over the screen. Fragments hidden by the depth test are not counted (early-z makes them cheap)
    const odOn = await page.evaluate(() => {
      const m = window.__scene.getObjectByName('fx:spray');
      if (!m) return false;
      const mat = m.material, od = mat.clone();
      od.fragmentShader = mat.fragmentShader.replace('gl_FragColor.rgb *= gl_FragColor.a; // premultiplied "over"', 'gl_FragColor = vec4(vec3(0.97), 1.0);').replace('#include <colorspace_fragment>', '');
      od.blending = 5; od.blendEquation = 100; od.blendSrc = 200; od.blendDst = 202; od.blendSrcAlpha = 200; od.blendDstAlpha = 201; // dst x src
      od.uniforms = mat.uniforms;
      window.__odPrev = mat; m.material = od; m.visible = false;
      window.__tick(1, { dt: 1e-6, render: true });
      return true;
    });
    if (odOn) {
      fs.writeFileSync('/tmp/spray-od0.png', await page.locator('#game').screenshot());
      await page.evaluate(() => { window.__scene.getObjectByName('fx:spray').visible = true; window.__tick(1, { dt: 1e-6, render: true }); });
      fs.writeFileSync('/tmp/spray-od.png', await page.locator('#game').screenshot());
      const mean = Number(execFileSync('python3', ['-c', 'import sys,numpy as np\nfrom PIL import Image\nr=lambda f: np.asarray(Image.open(f).convert("RGB")).astype(float).max(-1)\na,b=r(sys.argv[1]),r(sys.argv[2])\nok=b>40\nL=np.where(ok,np.log(np.maximum(a,1)/np.maximum(b,1))/np.log(0.97),0)\nL=np.where(np.abs(a-b)<1.5,0,L)\nprint(np.clip(L,0,None)[ok].mean())', '/tmp/spray-od.png', '/tmp/spray-od0.png']).toString());
      await page.evaluate(() => { const m = window.__scene.getObjectByName('fx:spray'); m.material.dispose(); m.material = window.__odPrev; });
      s.overdrawMeasured = +mean.toFixed(3);
    }
    if (process.argv.includes('--off')) { // the same frame without the pool (to see what it adds)
      await page.evaluate((nd) => { const m = window.__scene.getObjectByName('fx:spray'); if (m) { if (nd) m.material.depthTest = false; else m.visible = false; } window.__tick(1, { dt: 1e-6, render: true }); if (m) { m.visible = true; m.material.depthTest = true; } }, process.argv.includes('--nodepth'));
      await page.locator('#game').screenshot({ path: path.join(out, `${label}-${name}-off.png`) });
    }
    result.shots[`${label}-${name}`] = { ...st, ...s };
    console.log(label, name, JSON.stringify({ t: +st.t.toFixed(2), d: +st.d.toFixed(2), steer: +st.steer.toFixed(2), v: +st.v.toFixed(1), ...s }));
  };
  for (let f = 0; f < 4200; f++) {
    const st = await page.evaluate(STEP);
    hist.push(st); if (hist.length > 90) hist.shift();
    maxLive = Math.max(maxLive, st.live); maxUp = Math.max(maxUp, st.up);
    if (targets) {
      if (picks.length && st.t >= picks[0].t) { const p = picks.shift(); await shoot(p.label, st); }
      if (!picks.length) break;
      continue;
    }
    if (st.t < 1.2) continue;
    const last = (n) => hist.slice(-n), all = (n, fn) => hist.length >= n && last(n).every(fn);
    const ride1 = all(60, (h) => h.mode === 'RIDE');
    if (!want.groomedCarve && ride1 && all(60, (h) => h.d < 0.4 && h.rock < 0.1) && st.v > 15 && st.steer > 0.4 && last(30).reduce((a, h) => a + h.steer, 0) / 30 > 0.3) { want.groomedCarve = st.t; await shoot('groomedCarve', st); }
    if (!want.powderStraight && ride1 && all(60, (h) => h.d > 0.9 && h.steer < 0.25) && st.v > 15) { want.powderStraight = st.t; await shoot('powderStraight', st); }
    if (!want.powderCarve && all(60, (h) => h.mode === 'RIDE' && h.d > 0.8) && st.v > 12 && st.steer > 0.25 && last(20).reduce((a, h) => a + h.steer, 0) / 20 > 0.2) { want.powderCarve = st.t; await shoot('powderCarve', st); }
    // a landing in powder: AIR then RIDE; the hardest one after 1 s of air, shot 0.3 s (18 frames) later
    if (hist.length > 2 && hist[hist.length - 2].mode === 'AIR' && st.mode === 'RIDE' && st.d > 0.9) {
      const imp = await page.evaluate(() => window.__game.fx.peakSpray?.stats.lastImpact ?? 0);
      if (imp > bestImpact && !want.powderLanding) { bestImpact = imp; landAt = { t: st.t, f, imp }; }
    }
    if (landAt && f === landAt.f + 18 && !want.powderLanding && landAt.imp > 5) { want.powderLanding = st.t; await shoot('powderLanding', { ...st, impact: landAt.imp }); }
    if (Object.values(want).every((v) => v !== null)) break;
  }
  result[name] = { maxLive, maxUploadBytes: maxUp, errors: errors.slice(0, 5), picks: want };
  await ctx.close();
  return want;
}

let picks = null;
if (only.includes('after')) picks = await ride('after', '', null);
if (only.includes('before') && picks) await ride('before', before, Object.entries(picks).filter(([, t]) => t !== null).map(([label, t]) => ({ label, t })).sort((a, b) => a.t - b.t));

// R2.6: 20 legacy puffs in front of the camera, each alone
for (const [key, pq] of [['puffs', 'aaa=-spray'], ['puffsOld', 'look=old']]) if (only.includes('puffs')) {
  const { ctx, page, errors } = await open(pq);
  await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__tick(1, { render: i === 59 }); });
  const shot = async () => { const b = await page.locator('#game').screenshot(); return b; };
  const setPuff = (i) => page.evaluate((i) => {
    const g = window.__game, cam = window.__cam, fx = g.fx;
    fx.parts.length = 0; // (the records' pool is not needed for a still)
    if (i >= 0) {
      fx.mist(0, 0, 0, ['#ffffff'], 1);
      const p = fx.parts[fx.parts.length - 1], dist = 0.3 + (i / 19) * 1.2;
      // in front of the camera, spread over the view (x, y within the frustum at that depth)
      const fwd = [0, 0, -1], e = cam.matrixWorld.elements, ox = ((i * 7) % 5 - 2) * 0.1 * dist, oy = ((i * 3) % 5 - 2) * 0.15 * dist;
      const lx = ox, ly = oy, lz = -dist; void fwd;
      p.x = e[12] + e[0] * lx + e[4] * ly + e[8] * lz; p.y = e[13] + e[1] * lx + e[5] * ly + e[9] * lz; p.z = e[14] + e[2] * lx + e[6] * ly + e[10] * lz;
      p.vx = p.vy = p.vz = 0; p.size = 0.6; p.life = 100; p.age = 0; p.colour.setRGB(1, 1, 1);
    }
    window.__tick(1, { dt: 1e-5, render: true });
    return fx.parts.length;
  }, i);
  await setPuff(-1);
  const pdir = path.join(out, key);
  fs.mkdirSync(pdir, { recursive: true });
  fs.writeFileSync(path.join(pdir, 'bg.png'), await shot());
  const cover = [];
  for (let i = 0; i < 20; i++) {
    await setPuff(i);
    fs.writeFileSync(path.join(pdir, `puff${String(i).padStart(2, '0')}.png`), await shot());
  }
  // the share of the screen each puff changed (summed |difference| over the three channels > 6), PIL
  const py = `import sys,glob,numpy as np\nfrom PIL import Image\nd=sys.argv[1];bg=np.asarray(Image.open(d+'/bg.png').convert('RGB')).astype(int)\nfor f in sorted(glob.glob(d+'/puff*.png')):\n  a=np.asarray(Image.open(f).convert('RGB')).astype(int);print(round(100*float((np.abs(a-bg).sum(-1)>6).mean()),3))`;
  cover.push(...execFileSync('python3', ['-c', py, pdir]).toString().trim().split('\n').map(Number));
  result[key] = { query: pq, distances: Array.from({ length: 20 }, (_, i) => +(0.3 + (i / 19) * 1.2).toFixed(2)), coverPct: cover, maxPct: Math.max(...cover.filter((c) => c !== null)), errors: errors.slice(0, 5) };
  console.log(key, JSON.stringify(result[key]));
  await ctx.close();
}
fs.writeFileSync(path.join(out, 'spray.json'), JSON.stringify(result, null, 1));
await browser.close();
await server.close();
