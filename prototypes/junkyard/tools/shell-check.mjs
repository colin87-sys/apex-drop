// Step 11 check in headless Chromium (touch, phone viewport): a first-time visitor reaches riding in one tap;
// the pause menu resumes, lists the spots and restarts; riding past a tag spot sprays it in; the save survives
// a reload. Screenshots go to --out.
//   cd tools && node shell-check.mjs --out <folder>
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'shots/shell-check';
fs.mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: '../vite.config.js', root: '..', server: { port: 5194, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const base = 'http://127.0.0.1:5194/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const r = { errors };
const ready = () => page.waitForFunction(() => window.__shotReady && window.__game, null, { timeout: 240000 });
const g = (fn, arg) => page.evaluate(fn, arg);
try {
  await page.goto(base);
  await ready();
  await page.waitForTimeout(1500);
  r.firstVisit = await g(() => ({ title: window.__game.shell.titleVisible, prompt: window.__game.hud.promptVisible, playing: window.__game.playing, save: localStorage.getItem('junkyard-jam-save-v1') }));
  await page.screenshot({ path: path.join(out, 'title.png') });
  // one tap
  await page.touchscreen.tap(422, 220);
  await page.waitForFunction(() => window.__game.playing, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  r.afterOneTap = await g(() => ({ playing: window.__game.playing, title: window.__game.shell.titleVisible, prompt: window.__game.hud.promptVisible, mode: window.__game.rider.mode }));
  await page.screenshot({ path: path.join(out, 'one-tap-riding.png') });
  // pause, then restart
  await page.touchscreen.tap(40, 32);
  await page.waitForFunction(() => window.__game.paused, null, { timeout: 10000 });
  r.pause = await g(() => ({ zBefore: window.__game.rider.z, buttons: [...document.querySelectorAll('#hud .paused button')].map((b) => b.textContent), spots: document.querySelectorAll('#hud .paused li').length }));
  await page.screenshot({ path: path.join(out, 'pause.png') });
  const box = await page.locator('#hud .paused .restart').boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  // RESTART opens the map menu; the start pad (the first spawn) restarts there
  await page.waitForSelector('#mapmenu .sp[data-sp]', { timeout: 10000 });
  r.restartMenu = await g(() => ({ paused: window.__game.paused, spawns: document.querySelectorAll('#mapmenu .sp[data-sp]').length }));
  const sp = await page.locator('#mapmenu .sp[data-sp]').first().boundingBox();
  await page.touchscreen.tap(sp.x + sp.width / 2, sp.y + sp.height / 2);
  await page.waitForFunction(() => !window.__game.paused, null, { timeout: 10000 });
  r.restart = await g(() => ({ x: window.__game.rider.x, z: window.__game.rider.z, paused: window.__game.paused }));
  // the grey outline of TAG3 (D1's west end), seen from a fixed camera
  const hold = () => g(() => {
    const t = window.__game.tags.tags.find((o) => o.id === 'TAG3');
    const c = t.centre, n = t.normal;
    window.__game.camHold = { pos: [c.x + n.x * 7 + 2, c.y + 1.2, c.z + n.z * 7 - 3], at: [c.x, c.y, c.z] };
  });
  await hold();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(out, 'tag-grey.png') });
  await g(() => { window.__game.camHold = null; });
  // a tag spot: put the rider beside D1's west end (TAG3) and let it ride past
  await g(() => { const rr = window.__game.rider; rr.x = -7.6; rr.z = 34.5; rr.heading = 0.2; window.__game.timeScale = 0.25; window.__game.chase.reset(rr); });
  await page.waitForFunction(() => window.__events.some((e) => e.type === 'tag'), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(150);
  r.tag = await g(() => ({ events: window.__events.filter((e) => e.type === 'tag'), save: JSON.parse(localStorage.getItem('junkyard-jam-save-v1') || 'null') }));
  await page.waitForTimeout(1500);
  await hold();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(out, 'tag-sprayed.png') });
  await g(() => { window.__game.camHold = null; });
  r.tagFade = await g(() => window.__game.tags.tags.filter((t) => t.done).map((t) => ({ id: t.id, t: t.t })));
  // reload: the save is read back
  await page.reload();
  await ready();
  r.reload = await g(() => ({ tags: window.__game.tags.doneIds(), title: window.__game.shell.titleVisible, hints: window.__game.shell.save.hints }));
} catch (e) {
  r.failure = String(e);
}
r.ok = !r.failure && !errors.length && r.firstVisit?.title && r.firstVisit?.prompt && !r.firstVisit?.playing
  && r.afterOneTap?.playing && !r.afterOneTap?.title && !r.afterOneTap?.prompt
  && r.pause?.buttons?.length === 3 && r.pause?.spots === 8 && r.restartMenu?.paused && r.restartMenu.spawns >= 1 && !r.restart?.paused && r.restart.z < 0 && r.pause.zBefore > r.restart.z + 3 && Math.abs(r.restart.x) < 1
  && r.tag?.events?.length >= 1 && r.reload?.tags?.length >= 1;
fs.writeFileSync(path.join(out, 'shell-check.json'), JSON.stringify(r, null, 2));
console.log(JSON.stringify(r, null, 1));
await browser.close();
await server.close();
process.exit(r.ok ? 0 : 1);
