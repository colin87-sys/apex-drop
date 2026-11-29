const { chromium } = require('playwright');
const [,, out, query, w, h, port] = process.argv;
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: +(w||1400), height: +(h||800) } });
  page.on('pageerror', e => console.log('PAGEERR', e.message));
  page.on('console', m => { if (m.type()==='error' || m.type()==='warning') console.log('CONSOLE', m.text().slice(0,300)); });
  await page.goto(`http://127.0.0.1:${port||4173}/tools/preview/toy.html?` + query);
  const r = await page.waitForFunction(() => window.__previewDone, null, { timeout: 90000 });
  console.log(JSON.stringify(await r.jsonValue()));
  await page.screenshot({ path: out });
  await browser.close();
})();
