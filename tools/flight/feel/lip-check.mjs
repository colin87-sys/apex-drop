// FEEL 2.3 browser checks for the run-in kicker: ride the real game (legacy renderer, phone user
// agent) to 40, 20 and 8 m before the lip, both orientations, and save each frame twice (with
// and without the rider) plus the lip line and the rider's shins on screen. lip-check.py scores them.
//   node tools/flight/feel/lip-check.mjs [--out dir] [--lap 1] && python3 tools/flight/feel/lip-check.py dir
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arg, launch, startServer } from '../../visual/lib/harness.mjs';

const out = path.resolve(arg('out', '/tmp/flight-lip'));
const lap = Number(arg('lap', 1));
const stops = String(arg('at', '-40,-20,-8')).split(',').map(Number);
const sizes = String(arg('sizes', '390x844,844x390')).split(',').map((x) => x.split('x').map(Number));
mkdirSync(out, { recursive: true });
const { server, url } = await startServer();
const browser = await launch();
const meta = [];
const errors = [];
try {
  for (const [w, h] of sizes) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', hasTouch: true, isMobile: true });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    await page.goto(`${url}?gfx=legacy&hud=0&flight=1&bots=2`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.startRun, null, { timeout: 120000 });
    await page.evaluate(() => window.__apexDrop.startRun('board'));
    await page.evaluate((lap) => {
      const A = window.__apexDrop, g = A.game;
      const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(lap, 2) + 10);
      window.__ride = { lip: rift.s0 };
      g.s = rift.s0 - 260; g.u = 0; g.h = 0; g.speed = 46; g.mode = 'ground'; g.vehicle = 'board';
      g.rivals.forEach((r, i) => { r.s = g.s - 200 - i * 5; }); // keep the frame clear of the pack
      A.setFixedDt(1 / 30);
      A.snapCamera();
    }, lap);
    // HUD off for the pixel checks: only the 3D canvas shows
    await page.addStyleTag({ content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }' });
    const lip = (await page.evaluate(() => window.__ride)).lip;
    for (const stop of stops) {
      await page.waitForFunction((t) => window.__apexDrop.game.s >= t, lip + stop, { timeout: 1500000, polling: 'raf' });
      await page.evaluate(() => window.__apexDrop.setFixedDt(1e-6));
      await page.waitForTimeout(400);
      const tag = `${stop}-${w > h ? 'land' : 'port'}`;
      await page.screenshot({ path: path.join(out, `${tag}.png`) });
      const info = await page.evaluate(() => {
        const A = window.__apexDrop, g = A.game, cam = A.camera;
        const V = cam.position.constructor;
        const lipS = window.__ride.lip;
        const W = innerWidth, H = innerHeight;
        const toPx = (p) => { const v = new V(p.x, p.y, p.z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
        const lipLine = [];
        for (let u = -16; u <= 16; u += 2) lipLine.push(toPx(g.terrain.toDeckWorld(lipS, g.u + u, 6)));
        const rp = A.rider.root.position;
        const shin = [toPx({ x: rp.x, y: rp.y + 0.25, z: rp.z }), toPx({ x: rp.x, y: rp.y + 0.55, z: rp.z })];
        return { s: g.s - lipS, lipLine, shin, W, H };
      });
      // the same frame without the rider: what is behind the legs
      await page.evaluate(() => { window.__apexDrop.rider.root.visible = false; });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(out, `${tag}-norider.png`) });
      await page.evaluate(() => { window.__apexDrop.rider.root.visible = true; });
      meta.push({ tag, ...info });
      await page.evaluate(() => window.__apexDrop.setFixedDt(1 / 30));
    }
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(path.join(out, 'lip.json'), JSON.stringify({ meta, errors }, null, 2));
console.log(errors.length ? errors.slice(0, 5).join('\n') : 'captured', meta.length);
