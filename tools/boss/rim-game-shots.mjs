// The Rim boss jumps in the real game (?boss=1): ride a jump on a vehicle at a fixed speed ratio
// (with a pop for LEGEND) and grab frames at given x past the lip, with the game's own chase camera.
// Run: node tools/boss/rim-game-shots.mjs --out dir [--jumps 2,6,10] [--vehicle bike]
//      [--runs '[["LEGEND",1.12,true],["PRO",1.04,false]]'] [--xs '{"2":[-150,30,170,200]}']
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, openGame, startServer, arg } from '../visual/lib/harness.mjs';

const out = path.resolve(arg('out', '/tmp/rim-game'));
const jumps = String(arg('jumps', '2,6,10')).split(',').map(Number);
const vehicle = arg('vehicle', 'bike');
const runs = JSON.parse(arg('runs', '[["LEGEND",1.12,true],["PRO",1.04,false]]'));
const xs = JSON.parse(arg('xs', '{"2":[-150,30,170,200],"6":[-150,30,214,300],"10":[-150,22,60,275]}'));
mkdirSync(out, { recursive: true });

const { server, url } = await startServer();
const browser = await launch();
const log = [];
try {
  for (const n of jumps) {
    for (const [label, ratio, pop] of runs) {
      // a fresh game per run: a second ride in the same page inherits the last landing's state
      const { page, errors } = await openGame(browser, { url, gfx: arg('gfx', 'legacy'), extra: 'boss=1' });
      await page.evaluate((v) => {
        const A = window.__apexDrop;
        A.setVehicle(v);
        A.startRun(v);
      }, vehicle);
      await page.waitForTimeout(2000);
      const lip = await page.evaluate(([n, ratio, pop]) => {
        const A = window.__apexDrop;
        const g = A.game;
        let b = null;
        for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
        A.setFixedDt(1 / 60);
        g.s = b.lipS - 200;
        g.u = 0;
        g.h = 0;
        g.vy = 0;
        g.mode = 'ground';
        g.airJump = null;
        g.lastBoss = null;
        window.__rimRide = { ratio, pop, events: [] };
        if (!window.__rimHook) {
          window.__rimHook = true;
          const tick = () => {
            const r = window.__rimRide;
            if (r && g.mode === 'ground' && g.bossGauge) g.speed = g.bossGauge.cruise * r.ratio;
            if (r && r.pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
            g.u = 0;
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
        A.snapCamera();
        return b.lipS;
      }, [n, ratio, pop]);
      for (const x of xs[n] || []) {
        await page.waitForFunction((s) => window.__apexDrop.game.s >= s, lip + x, { timeout: 600000, polling: 50 });
        await page.evaluate(() => window.__apexDrop.setFixedDt(1e-6));
        await page.waitForTimeout(400);
        const file = path.join(out, `${n}-${vehicle}-${label}-x${x}.png`);
        await page.screenshot({ path: file });
        const st = await page.evaluate(() => {
          const g = window.__apexDrop.game;
          return { mode: g.mode, perched: !!g.bossAir?.perched, h: g.h, last: g.lastBoss };
        });
        log.push({ n, label, x, ...st });
        console.log(file, JSON.stringify(st));
        await page.evaluate(() => window.__apexDrop.setFixedDt(1 / 60));
      }
      await page.waitForFunction(() => window.__apexDrop.game.lastBoss, null, { timeout: 600000, polling: 100 });
      const last = await page.evaluate(() => window.__apexDrop.game.lastBoss);
      log.push({ n, label, last });
      console.log(n, label, JSON.stringify(last));
      if (errors.length) console.error(errors.slice(0, 5).join('\n'));
      await page.close();
    }
  }
} finally {
  writeFileSync(path.join(out, 'log.json'), JSON.stringify(log, null, 2));
  await browser.close();
  await server.close();
}
