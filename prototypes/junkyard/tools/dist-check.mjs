// Checks the BUILT page (dist/), the way Test link 1 will be served: from a nested sub-path on a plain static
// server, in a touch-enabled landscape phone viewport, top-level and inside an iframe. Fails on any console
// error, page error, failed request or request to another origin, then drives the game with real touch events:
// tap to start, tap in a gold zone (PERFECT POP), drag to steer, flick up (pop). Writes a screenshot and a
// JSON report.
//
//   npm run build && node tools/dist-check.mjs --out /path/to/folder
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');
const SUB = '/some/sub/path/';
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
// --map glacier: every page of the check loads ?map=glacier (src/park/map.js) and the glacier's own checks D1 to D3 run too
const MAP = arg('map', 'junkyard');
const MAPQ = MAP === 'junkyard' ? '' : `?map=${MAP}`;
const out = path.resolve(arg('out', path.join(root, 'shots', MAP === 'junkyard' ? 'dist-check' : `dist-check-${MAP}`)));
fs.mkdirSync(out, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.ttf': 'font/ttf', '.txt': 'text/plain', '.png': 'image/png', '.svg': 'image/svg+xml' };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (u === '/frame.html') {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#222}iframe{border:0;width:100%;height:100%}</style><iframe src="${SUB}${MAPQ}" allow="fullscreen"></iframe>`);
        return;
      }
      if (!u.startsWith(SUB)) { res.writeHead(404); res.end('not here'); return; }
      let file = path.join(dist, u.slice(SUB.length) || 'index.html');
      if (!file.startsWith(dist)) { res.writeHead(403); res.end(); return; }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file)) { res.writeHead(404); res.end('missing'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

function watch(page, origin, report) {
  page.on('console', (m) => { if (/GL Driver Message/.test(m.text())) return; if (m.type() === 'error') report.consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => report.pageErrors.push(e.message));
  page.on('requestfailed', (r) => report.failedRequests.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) report.failedRequests.push(`${r.url()} ${r.status()}`); });
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) report.otherOrigin.push(u); });
}

async function main() {
  const srv = await serve();
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const report = { url: origin + SUB, consoleErrors: [], pageErrors: [], failedRequests: [], otherOrigin: [], checks: {} };
  try {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    watch(page, origin, report);
    // D2 setup: a spy on the tile worker (its name, and the vertices it returns within 2 m of pz 700 on the centre line)
    await page.addInitScript(() => {
      const W = window.Worker; window.__tileProbe = { names: [], best: null, count: 0 };
      window.Worker = function (url, opts) {
        const w = new W(url, opts);
        window.__tileProbe.names.push(opts && opts.name);
        w.addEventListener('message', (e) => {
          const a = e.data && e.data.arrays; if (!a || !a.position) return;
          window.__tileProbe.count++;
          const p = a.position;
          for (let k = 0; k < p.length; k += 3) {
            const d = Math.hypot(p[k], -p[k + 2] - 700);
            if (d < 2 && (!window.__tileProbe.best || d < window.__tileProbe.best.d)) window.__tileProbe.best = { y: p[k + 1], d };
          }
        });
        return w;
      };
      window.Worker.prototype = W.prototype;
    });
    await page.goto(origin + SUB + MAPQ, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 250 });
    const cdp = await ctx.newCDPSession(page);
    // Each touch carries the time the finger moved, as in a recorded trace: under software rendering a frame
    // takes ~300 ms and the protocol waits for each event to be handled, so wall-clock times would stretch
    // every tap past 200 ms. `clock` advances by the gesture's own timing.
    let clock = Date.now() / 1000;
    const touch = (type, x, y, dtMs = 16) => {
      clock = type === 'touchStart' ? Math.max(clock, Date.now() / 1000) : clock + dtMs / 1000;
      return cdp.send('Input.dispatchTouchEvent', { type, timestamp: clock, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    };
    const game = (fn) => page.evaluate(fn);
    report.checks.promptShown = await game(() => window.__game.hud.promptVisible && !window.__game.playing);
    // a first-time visitor (no save) lands on the title
    report.checks.titleOnLoad = await game(() => window.__game.shell.titleVisible && !localStorage.getItem('junkyard-jam-save-v1'));

    // D1 (every map): the page reports the map it loaded; on the glacier the summit pad is at height 0
    report.checks.map = await game(() => ({ id: window.__game.mapId, summitY: window.__game.rider.y, riderTime: window.__game.rider.time, storage: localStorage.getItem('junkyard-jam-map') }));
    // (the faithful glacier starts on a 45 to 54 degree drop and the title ride is already moving: the summit height is read against the time elapsed, at most 40 m/s of fall)

    // 1. tap to start
    await touch('touchStart', 422, 200); await touch('touchEnd', 0, 0, 70);
    await page.waitForFunction(() => window.__game.playing, null, { timeout: 10000 });
    report.checks.tapStarts = true;
    // the prompt goes with the first touch (screenshots that never touch keep it: they show the attract ride)
    report.checks.promptGoneAfterStart = await game(() => !window.__game.hud.promptVisible);
    // one tap: the title is gone and the rider is riding
    report.checks.oneTapRiding = await game(() => !window.__game.shell.titleVisible && window.__game.playing && !window.__game.paused);
    // every touch shows at once: the ring under the finger is drawn in the touch's own event handler
    // (the touches above carry recorded timestamps, so the latency is measured on a touch made here)
    report.checks.touchRing = await game(() => {
      const shownByTap = !!document.querySelector('#hud .touch.on');
      const c = document.getElementById('game');
      const t0 = performance.now();
      c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, clientX: 300, clientY: 200, bubbles: true, cancelable: true, pointerType: 'touch' }));
      const latencyMs = window.__game.hud.lastTouchAt - t0;
      c.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 77, bubbles: true, pointerType: 'touch' }));
      return { shown: shownByTap, latencyMs };
    });
    // no joystick or buttons during play, apart from pause (and, on the glacier only, the snowmobile button): every element that takes a touch is listed
    report.checks.playControls = await game(() => [...document.querySelectorAll('#hud *')].filter((el) => {
      const cs = getComputedStyle(el), rect = el.getBoundingClientRect();
      return cs.pointerEvents !== 'none' && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && rect.width > 0
        && !el.closest('.paused') && !(el.parentElement && el.parentElement.closest('.pause'));
    }).map((el) => String(el.className).replace(/^sled\b.*/, 'sled')));

    // 2. tap in a gold zone (straight after the start, while the rider is on the centre line): wait for the rider to be in one, tap, expect a PERFECT POP
    // the world runs at a twelfth of real time for this one check, so the tap is not a frame late (software GL
    // renders about 4 frames a second with the step 10 effects)
    await game(() => { window.__game.timeScale = 1 / 12; });
    let perfect = null;
    for (let attempt = 0; attempt < 6 && !perfect; attempt++) {
      // glacier: an unsteered rider runs the fall line past every kicker, so each attempt starts 30 m up the approach of MK4 (an exact kicker, heading -6.26)
      if (MAP === 'glacier') await game(() => { window.__game.rider.respawn('check', { x: -199.78, z: 460.56, heading: -6.2555 * Math.PI / 180 }); });
      // 540 INDY: the centre line has no kicker near the start, so each attempt starts 30 m up the approach of JUMP1 (an exact big jump, lip at px 1.12, pz 474.3, heading 0.3 degrees)
      if (MAP === 'indy540') await game(() => { window.__game.rider.respawn('check', { x: 1.0, z: 421.5, heading: 0.3 * Math.PI / 180 }); });
      await page.waitForFunction(() => {
        const g = window.__game, r = g.rider;
        const z = g.popZoneAt(r.x, r.z);
        // (a turned kicker's zone is written in its own frame: `fr`, zones.js)
        const lz = z && z.fr ? z.fr.cz + (r.x - z.fr.cx) * z.fr.sin + (r.z - z.fr.cz) * z.fr.cos : r.z;
        return r.mode === 'RIDE' && z && lz > z.pz0 + 0.3 && lz < z.pz1 - 0.8;
      }, null, { timeout: 150000, polling: 'raf' });
      const before = await game(() => window.__events.length);
      await touch('touchStart', 600, 160); await touch('touchEnd', 0, 0, 60);
      await page.waitForFunction((n) => window.__events.slice(n).some((e) => e.type === 'pop'), before, { timeout: 5000 }).catch(() => {});
      perfect = await game((n) => window.__events.slice(n).find((e) => e.type === 'pop') || null, before);
      if (perfect && perfect.perfect) {
        report.checks.perfectWord = await game(() => { const w = document.querySelector('#hud .word'); return w.classList.contains('show') ? w.textContent : null; });
        await page.waitForTimeout(250); // let the word's 0.12 s pop-in finish
        await page.screenshot({ path: path.join(out, 'dist-check.png') });
      }
      if (perfect && !perfect.perfect) perfect = null;
    }
    report.checks.perfectPop = perfect;
    await game(() => { window.__game.timeScale = 1; });

    // 3. drag right to steer: the heading must turn right
    const h0 = await game(() => window.__game.rider.heading);
    await touch('touchStart', 380, 220);
    // a steady 40 px drag (slower than a flick), then held
    for (let i = 1; i <= 10; i++) { await touch('touchMove', 380 + i * 4, 220, 30); }
    await page.waitForTimeout(450);
    const steer = await game(() => window.__game.gestures.steer());
    const h1 = await game(() => window.__game.rider.heading);
    await touch('touchEnd');
    report.checks.drag = { steer, headingBefore: h0, headingAfter: h1, turnedRight: h1 > h0 + 0.05 };

    // 4. flick up on the snow: a pop
    await page.waitForFunction(() => window.__game.rider.mode === 'RIDE' && !window.__game.popZoneAt(window.__game.rider.x, window.__game.rider.z), null, { timeout: 30000, polling: 'raf' });
    const n0 = await game(() => window.__events.length);
    await touch('touchStart', 420, 300);
    for (let i = 1; i <= 6; i++) await touch('touchMove', 420, 300 - i * 12, 12);
    await touch('touchEnd', 0, 0, 12);
    await page.waitForFunction((n) => window.__events.slice(n).some((e) => e.type === 'pop'), n0, { timeout: 5000 }).catch(() => {});
    report.checks.flickUpPops = await game((n) => window.__events.slice(n).some((e) => e.type === 'pop'), n0);

    // 5. no scroll, no zoom; a touch at the left edge is cancelled (iOS back swipe guard)
    report.checks.page = await page.evaluate(() => {
      const t = new Touch({ identifier: 9, target: document.body, clientX: 5, clientY: 200 });
      const ev = new TouchEvent('touchstart', { touches: [t], changedTouches: [t], cancelable: true, bubbles: true });
      document.body.dispatchEvent(ev);
      return { scrollX: window.scrollX, scrollY: window.scrollY, scale: window.visualViewport ? window.visualViewport.scale : 1, edgeTouchCancelled: ev.defaultPrevented };
    });
    report.checks.stats = await game(() => ({ ...window.__shotStats, rider: window.__jj.rider }));
    // D2 (glacier): the snow tile under the rider at pz 700 (the icefall) is glacier snow built by the worker. The rider is put
    // there with respawn(); the page then builds the tile (in the tile worker); its vertex nearest (0, 700) is read from
    // the tile cache and compared with the rider's own ground height there (the sim's groundAt).
    if (MAP === 'glacier') {
      report.checks.tiles = await page.evaluate(async () => {
        const g = window.__game, T = g.terrain, P = window.__tileProbe;
        g.rider.respawn('test', { x: 0, z: 700, heading: 0 });
        for (let i = 0; i < 480 && !(P.best && P.best.d < 2); i++) await new Promise((r) => setTimeout(r, 250));
        return { worker: T.worker, names: P.names, tilesFromWorker: P.count, vertex: P.best, riderY: g.rider.y, riderZ: g.rider.z };
      });
    }
    await ctx.close();

    // 6. inside an iframe
    const ctx2 = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p2 = await ctx2.newPage();
    const frameReport = { consoleErrors: [], pageErrors: [], failedRequests: [], otherOrigin: [] };
    watch(p2, origin, frameReport);
    await p2.goto(origin + '/frame.html', { waitUntil: 'load' });
    const frame = await (await p2.waitForSelector('iframe')).contentFrame();
    await frame.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 250 });
    await p2.touchscreen.tap(422, 200);
    await frame.waitForFunction(() => window.__game.playing, null, { timeout: 10000 });
    report.checks.iframe = { ok: true, ...frameReport };
    await ctx2.close();

    // 7. performance protection: the tier for a phone, adaptive resolution on real frame times (forced on with
    // ?adapt=1, since it is off under automation), and the pause menu's frame counter
    const ctx3 = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p3 = await ctx3.newPage();
    const adaptReport = { consoleErrors: [], pageErrors: [], failedRequests: [], otherOrigin: [] };
    watch(p3, origin, adaptReport);
    await p3.goto(origin + SUB + '?adapt=1' + (MAPQ ? `&map=${MAP}` : ''), { waitUntil: 'load' });
    await p3.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 250 });
    await p3.touchscreen.tap(422, 200);
    const t0 = Date.now();
    await p3.waitForFunction(() => window.__jj.renderScale < 1, null, { timeout: 30000, polling: 500 }).catch(() => {});
    const a = await p3.evaluate(() => ({ tier: window.__jj.tier, reason: window.__jj.tierReason, adaptive: window.__jj.adaptive, renderScale: window.__jj.renderScale, pixelRatio: window.__jj.pixelRatio, missShare: window.__adaptive && window.__adaptive.miss, level: window.__adaptive && window.__adaptive.level }));
    a.secondsToFirstStep = (Date.now() - t0) / 1000;
    await p3.touchscreen.tap(40, 32);
    await p3.waitForFunction(() => window.__game.paused && /FPS/.test(document.querySelector('#hud .paused .perf').textContent), null, { timeout: 15000 }).catch(() => {});
    a.pauseCounter = await p3.evaluate(() => document.querySelector('#hud .paused .perf').textContent);
    report.checks.performance = { ...a, ...adaptReport };
    await ctx3.close();

    // D3: the pause menu's EXIT TO MAPS opens the map menu; RIDE on another map stores it and the reload lands on it
    const ctx4 = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p4 = await ctx4.newPage();
    const mapReport = { consoleErrors: [], pageErrors: [], failedRequests: [], otherOrigin: [] };
    watch(p4, origin, mapReport);
    await p4.goto(origin + SUB + MAPQ, { waitUntil: 'load' });
    await p4.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 250 });
    const before = await p4.evaluate(() => {
      const down = (el) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      down(document.querySelector('#hud .paused .exit'));
      const cards = [...document.querySelectorAll('#mapmenu .card')], other = cards.find((c) => !c.classList.contains('sel'));
      const r = { id: window.__game.mapId, chip: document.querySelector('#hud .mapchip').textContent, cards: cards.map((c) => c.dataset.map), spawns: document.querySelectorAll('#mapmenu .sp[data-sp]').length };
      down(other); down(document.querySelector('#mapmenu .go'));
      return r;
    });
    await p4.waitForFunction((id) => window.__game && window.__game.mapId && window.__game.mapId !== id, before.id, { timeout: 180000, polling: 250 });
    const after = await p4.evaluate(() => ({ id: window.__game.mapId, storage: localStorage.getItem('junkyard-jam-map') }));
    report.checks.mapSwitch = { before, after, ...mapReport };
    await ctx4.close();
  } finally {
    await browser.close();
    srv.close();
  }
  fs.writeFileSync(path.join(out, 'dist-check.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  const bad = report.consoleErrors.length + report.pageErrors.length + report.failedRequests.length + report.otherOrigin.length
    + report.checks.mapSwitch.consoleErrors.length + report.checks.mapSwitch.pageErrors.length + report.checks.mapSwitch.failedRequests.length
    + report.checks.iframe.consoleErrors.length + report.checks.iframe.pageErrors.length + report.checks.iframe.failedRequests.length + report.checks.iframe.otherOrigin.length;
  const glacierOk = MAP !== 'glacier' || (Math.abs(report.checks.map.summitY) <= 0.5 + 40 * report.checks.map.riderTime && report.checks.tiles.worker && report.checks.tiles.names.every((n) => n === 'jj-map:glacier') && report.checks.tiles.vertex
    && Math.abs(report.checks.tiles.vertex.y - report.checks.tiles.riderY) <= 1.0 && Math.abs(report.checks.tiles.riderZ - 700) < 5);
  const ok = !bad && report.checks.map.id === MAP && glacierOk && report.checks.mapSwitch.after.id !== MAP && report.checks.mapSwitch.after.storage === report.checks.mapSwitch.after.id && report.checks.tapStarts && report.checks.promptGoneAfterStart && report.checks.titleOnLoad && report.checks.oneTapRiding && report.checks.touchRing.shown && report.checks.touchRing.latencyMs >= 0 && report.checks.touchRing.latencyMs < 100
    && report.checks.playControls.join() === (MAP === 'glacier' ? 'pause,sled' : 'pause') && report.checks.drag.turnedRight && report.checks.perfectPop && report.checks.flickUpPops
    && report.checks.performance.tier === 'medium' && report.checks.performance.adaptive && /FPS/.test(report.checks.performance.pauseCounter)
    && !report.checks.performance.pageErrors.length && !report.checks.performance.consoleErrors.length
    && report.checks.page.edgeTouchCancelled && report.checks.page.scrollY === 0 && report.checks.page.scale === 1;
  console.log(ok ? 'DIST CHECK PASSED' : 'DIST CHECK FAILED');
  process.exit(ok ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
