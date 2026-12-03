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
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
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
