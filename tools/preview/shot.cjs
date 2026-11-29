// Screenshot any preview page once it sets window.__previewDone.
//   node tools/preview/shot.cjs OUT.png "/tools/preview/rider-poses.html?anim=2&..." [width height port]
// Needs the static dev server: npx vite --config tools/preview/vite.static.config.js (port 4174)
const { chromium } = require('playwright');
const [, , out, pagePath, w, h, port] = process.argv;
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: +(w || 1440), height: +(h || 720) } });
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port || 4174}${pagePath}`);
  const r = await page.waitForFunction(() => window.__previewDone, null, { timeout: 180000 });
  console.log(JSON.stringify(await r.jsonValue()).slice(0, 2000));
  await page.screenshot({ path: out });
  await browser.close();
})();
