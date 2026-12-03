// Probe: what fogs the rider's feet on the flight kicker? Ride to lip-15, freeze, toggle scene parts.
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, startServer } from '../../../tools/visual/lib/harness.mjs';
const out = process.argv[2];
const stops = (process.argv[3] || '-15').split(',').map(Number);
mkdirSync(out, { recursive: true });
const { server, url } = await startServer();
const browser = await launch();
const log = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', hasTouch: true, isMobile: true });
  page.on('pageerror', (e) => log.push(`pageerror: ${e.message}`));
  await page.goto(`${url}?gfx=legacy&hud=1&flight=1&bots=2`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.startRun, null, { timeout: 120000 });
  await page.evaluate(() => window.__apexDrop.startRun('board'));
  await page.evaluate(() => {
    const A = window.__apexDrop, g = A.game;
    const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(1, 2) + 10);
    window.__ride = { lip: rift.s0, touch: rift.s1 };
    g.s = rift.s0 - 260; g.u = 0; g.h = 0; g.speed = 46; g.mode = 'ground'; g.vehicle = 'board';
    g.rivals.forEach((r, i) => { r.s = g.s - 200 - i * 5; });
    A.setFixedDt(1 / 30);
    A.snapCamera();
  });
  const lip = (await page.evaluate(() => window.__ride)).lip;
  for (const stop of stops) {
    await page.waitForFunction((t) => window.__apexDrop.game.s >= t, lip + stop, { timeout: 1500000, polling: 'raf' });
    await page.evaluate(() => window.__apexDrop.setFixedDt(1e-6));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `at${stop}-all.png`) });
    const info = await page.evaluate(() => {
      const A = window.__apexDrop; let sc = A.rider.root; while (sc.parent) sc = sc.parent;
      window.__scene = sc;
      const g = A.game; const names = [];
      sc.traverse((o) => { if (o.name && /flight|kicker|spray|track|shadow|fog|dust|blob/i.test(o.name)) names.push(`${o.name}:${o.type}:${o.visible}`); });
      const top = sc.children.map((c, i) => `${i}:${c.name || c.type}:${c.visible}:${c.children.length}`);
      const cam = A.camera; const rp = A.rider.root.position;
      return { s: g.s, h: g.h, mode: g.mode, fl: !!g.fl, names: names.slice(0, 80), top, cam: cam.position.toArray(), rider: rp.toArray(), fogType: sc.fog ? [sc.fog.constructor.name, sc.fog.density, sc.fog.near, sc.fog.far] : null };
    });
    log.push(JSON.stringify(info));
    // toggles
    const toggles = { kicker: (o) => o.name === 'flightKicker', flightTerrain: (o) => o.name === 'flightTerrain', points: (o) => o.isPoints, sprites: (o) => o.isSprite, transparent: (o) => o.isMesh && o.material && !Array.isArray(o.material) && o.material.transparent && !o.isSkinnedMesh };
    for (const [k, fnSrc] of Object.entries(toggles)) {
      const n = await page.evaluate((src) => { const fn = eval(src); const hid = []; window.__scene.traverse((o) => { if (fn(o) && o.visible) { o.visible = false; hid.push(o); } }); window.__hid = hid; return hid.map((o) => o.name || o.type).slice(0, 40); }, `(${fnSrc.toString()})`);
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(out, `at${stop}-no-${k}.png`) });
      log.push(`${stop} hide ${k}: ${n.length} ${JSON.stringify(n)}`);
      await page.evaluate(() => { for (const o of window.__hid) o.visible = true; });
    }
    // fog off
    await page.evaluate(() => { window.__fog = window.__scene.fog; window.__scene.fog = null; });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(out, `at${stop}-no-fog.png`) });
    await page.evaluate(() => { window.__scene.fog = window.__fog; });
    await page.evaluate(() => window.__apexDrop.setFixedDt(1 / 30));
  }
  await page.close();
} finally { await browser.close(); await server.close(); }
writeFileSync(path.join(out, 'log.txt'), log.join('\n'));
console.log(log.join('\n'));
