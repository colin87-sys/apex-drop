// Triangles per scene object for one or more URLs (query strings), in headless Chromium:
//   cd tools && node tri-breakdown.mjs "?t=8.42&freeze=1" "?view=look&cam=start"
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const server = await createServer({ configFile: '../vite.config.js', root: '..', server: { port: 5191, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const q of process.argv.slice(2)) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:5191/${q}`);
  await page.waitForFunction(() => window.__shotReady, null, { timeout: 240000 });
  const r = await page.evaluate(() => {
    const out = {};
    const scene = window.__scene;
    const cam = window.__camera;
    const info = { calls: window.__shotStats.calls, tri: window.__shotStats.triangles };
    // only what the camera draws: on its layers and inside its frustum (as three.js culls)
    const THREE = { Frustum: null };
    const m = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse);
    const planes = [];
    const e = m.elements;
    const rows = [[e[3] + e[0], e[7] + e[4], e[11] + e[8], e[15] + e[12]], [e[3] - e[0], e[7] - e[4], e[11] - e[8], e[15] - e[12]],
      [e[3] + e[1], e[7] + e[5], e[11] + e[9], e[15] + e[13]], [e[3] - e[1], e[7] - e[5], e[11] - e[9], e[15] - e[13]],
      [e[3] + e[2], e[7] + e[6], e[11] + e[10], e[15] + e[14]], [e[3] - e[2], e[7] - e[6], e[11] - e[10], e[15] - e[14]]];
    for (const [a, b, c, d] of rows) { const l = Math.hypot(a, b, c); planes.push([a / l, b / l, c / l, d / l]); }
    const visible = (o) => {
      let p = o; while (p) { if (!p.visible) return false; p = p.parent; }
      if (!o.layers.test(cam.layers)) return false;
      if (!o.frustumCulled) return true;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
      const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
      return planes.every(([a, b, cc, d]) => a * c.x + b * c.y + cc * c.z + d > -r);
    };
    scene.traverse((o) => {
      if (!o.isMesh || !visible(o)) return;
      const g = o.geometry;
      const t = (g.index ? g.index.count : g.getAttribute('position').count) / 3 * (o.isInstancedMesh ? o.count : 1);
      const k = o.name || o.type;
      out[k] = (out[k] || 0) + t;
    });
    return { info, out };
  });
  console.log(q, JSON.stringify(r.info));
  console.log(Object.entries(r.out).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `  ${k} ${Math.round(v)}`).join('\n'));
  await page.close();
}
await browser.close();
await server.close();
