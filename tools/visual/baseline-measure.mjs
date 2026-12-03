// APEX DROP — baseline capture + GL-level draw-call / triangle counter.
//
// Starting point for the visual harness described in plans/aaa-visual-overhaul/PLAN.md (WS0).
// Counts draw calls at the WebGL layer (every pass: shadow, main, post), so the number is what
// the GPU driver really sees, not what one renderer.render() call reports.
//
// Usage:
//   npm run dev            # in another shell (serves http://localhost:4173)
//   node tools/visual/baseline-measure.mjs --out /tmp/baseline [--url http://localhost:4173/]
//
// Note: the cloud container has no GPU (Chromium runs on SwiftShader), so frame TIME measured here
// is meaningless. Draw calls, triangles, materials and textures are exact and are what we gate on.

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { TRACK } from '../../src/sim/constants.js';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = createRequire('/usr/lib/node_modules/')('playwright'));
}

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const OUT = arg('out', './baseline-out');
const URL = arg('url', 'http://localhost:4173/');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });

await page.addInitScript(() => {
  const S = (window.__gl = { calls: 0, tris: 0, multiDrawSubs: 0, frame: { calls: 0, tris: 0, multiDrawSubs: 0 } });
  const P = WebGL2RenderingContext.prototype;
  const wrap = (name, fn) => {
    const orig = P[name];
    P[name] = function (...a) {
      fn(a);
      return orig.apply(this, a);
    };
  };
  wrap('drawElements', (a) => { S.calls++; S.tris += a[1] / 3; });
  wrap('drawArrays', (a) => { S.calls++; S.tris += a[2] / 3; });
  wrap('drawElementsInstanced', (a) => { S.calls++; S.tris += (a[1] / 3) * a[4]; });
  wrap('drawArraysInstanced', (a) => { S.calls++; S.tris += (a[2] / 3) * a[3]; });
  // BatchedMesh goes through WEBGL_multi_draw: one GL call, many sub-draws. Count both.
  const getExt = P.getExtension;
  P.getExtension = function (name) {
    const ext = getExt.call(this, name);
    if (ext && name === 'WEBGL_multi_draw' && !ext.__wrapped) {
      ext.__wrapped = true;
      const md = ext.multiDrawElementsWEBGL;
      ext.multiDrawElementsWEBGL = function (mode, counts, co, type, offsets, oo, n) {
        S.calls++;
        S.multiDrawSubs += n;
        for (let i = 0; i < n; i++) S.tris += counts[co + i] / 3;
        return md.call(this, mode, counts, co, type, offsets, oo, n);
      };
    }
    return ext;
  };
  const tick = () => {
    S.frame = { calls: S.calls, tris: Math.round(S.tris), multiDrawSubs: S.multiDrawSubs };
    S.calls = 0; S.tris = 0; S.multiDrawSubs = 0;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));

await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__apexDrop, null, { timeout: 60000 });
await page.waitForTimeout(2500);

const results = { viewport: [1672, 941], url: URL, capturedAt: new Date().toISOString(), shots: {} };
results.shots.title = await page.evaluate(() => window.__gl.frame);
await page.screenshot({ path: `${OUT}/title.png` });

// 64-rider mode (63 remote riders) so rider cost is the worst case.
await page.evaluate(() => document.querySelector('[data-mode="mass64"]')?.click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__apexDrop.startRun('board'));
await page.waitForTimeout(1500);

const BIOMES = [
  ['alpine', 'board'],
  ['canyon', 'bike'],
  ['chasm', 'wing'],
  ['sunset', 'ski'],
];
for (let i = 0; i < BIOMES.length; i++) {
  const [name, vehicle] = BIOMES[i];
  for (const off of [18, 300]) {
    const sceneStats = await page.evaluate(([i, off, v, BL]) => {
      const A = window.__apexDrop;
      const g = A.game;
      A.swapVehicle(v);
      g.vehicle = v;
      A.jumpToBiome(i);
      g.s = i * BL + off;
      g.course.update(g.s);
      // Pull the whole pack into view so the 63 remote riders are all on screen.
      (g.rivals || []).forEach((r, k) => {
        r.s = g.s + 6 + (k % 16) * 5 + Math.floor(k / 16) * 3;
        r.u = ((k * 7) % 25) - 12;
        r.h = 0;
      });
      A.snapCamera();
      let scene = A.rider.root;
      while (scene.parent) scene = scene.parent;
      let meshes = 0, casters = 0;
      const mats = new Set(), geos = new Set(), texs = new Set();
      scene.traverseVisible((o) => {
        if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
        meshes++;
        if (o.castShadow) casters++;
        if (o.geometry) geos.add(o.geometry.uuid);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (!m) continue;
          mats.add(m.uuid);
          for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'emissiveMap']) if (m[key]) texs.add(m[key].uuid);
        }
      });
      return { sceneMeshes: meshes, shadowCasters: casters, materials: mats.size, geometries: geos.size, textures: texs.size };
    }, [i, off, vehicle, TRACK.biomeLength]);
    await page.waitForTimeout(1200);
    const frame = await page.evaluate(() => ({
      ...window.__gl.frame,
      s: Math.round(window.__apexDrop.game.s),
      remoteRiders: window.__apexDrop.game.rivals.length,
    }));
    results.shots[`${name}_${off}`] = { ...frame, ...sceneStats };
    await page.screenshot({ path: `${OUT}/${name}_${off}.png` });
  }
}

writeFileSync(`${OUT}/metrics.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results.shots, null, 1));
await browser.close();
