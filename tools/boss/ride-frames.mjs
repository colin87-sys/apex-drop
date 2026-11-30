// Ride a boss jump in the real game (?boss=1) and grab a frame every --step metres, so pop-in
// and blocking walls show up as a flip-book. The rider holds a fixed speed ratio on the run-in.
// Run: node tools/boss/ride-frames.mjs --out dir --n 1 [--from -700] [--to 400] [--step 25]
//      [--ratio 1.04] [--pop 0] [--vehicle board] [--u 0] [--w 960 --h 540] [--gfx legacy]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, openGame, startServer, arg } from '../visual/lib/harness.mjs';

const out = path.resolve(arg('out', '/tmp/ride'));
const n = Number(arg('n', 1));
const from = Number(arg('from', -700));
const to = Number(arg('to', 400));
const step = Number(arg('step', 25));
const ratio = Number(arg('ratio', 1.04));
const pop = arg('pop', '0') !== '0';
const vehicle = arg('vehicle', 'board');
const lane = Number(arg('u', 0));
const W = Number(arg('w', 960));
const H = Number(arg('h', 540));
mkdirSync(out, { recursive: true });

const { server, url } = await startServer();
const browser = await launch();
const log = [];
try {
  const { page, errors } = await openGame(browser, { url, gfx: arg('gfx', 'legacy'), extra: `boss=1${arg('extra', '') ? '&' + arg('extra') : ''}` });
  await page.setViewportSize({ width: W, height: H });
  await page.evaluate((v) => { const A = window.__apexDrop; A.setVehicle(v); A.startRun(v); }, vehicle);
  await page.waitForTimeout(1500);
  const lip = await page.evaluate(([n, ratio, pop, from, lane]) => {
    const A = window.__apexDrop;
    const g = A.game;
    let b = null;
    for (let lap = 0; lap < 4 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
    A.setFixedDt(1 / 60);
    g.s = b.lipS + from; g.u = lane; g.h = 0; g.vy = 0; g.mode = 'ground'; g.airJump = null; g.lastBoss = null;
    window.__ride = { ratio, pop, lane, cruise: 0 };
    const tick = () => {
      const r = window.__ride;
      if (g.mode === 'ground' && g.bossGauge) { r.cruise = g.bossGauge.cruise; g.speed = g.bossGauge.cruise * r.ratio; }
      else if (g.mode === 'ground' && r.cruise && g.s < b.lipS) g.speed = Math.max(g.speed, r.cruise * r.ratio);
      if (r.pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
      if (g.mode === 'ground' && g.s < b.lipS) g.u = r.lane;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    A.snapCamera();
    return b.lipS;
  }, [n, ratio, pop, from, lane]);
  for (let x = from + step; x <= to; x += step) {
    await page.waitForFunction((s) => window.__apexDrop.game.s >= s, lip + x, { timeout: 900000, polling: 30 });
    await page.evaluate(() => window.__apexDrop.setFixedDt(1e-6));
    await page.waitForTimeout(250);
    const file = path.join(out, `${String(n).padStart(2, '0')}_x${String(Math.round(x)).padStart(5, '+')}.png`);
    await page.screenshot({ path: file });
    const st = await page.evaluate((probe) => {
      const A = window.__apexDrop;
      const g = A.game;
      const out = { s: g.s, mode: g.mode, h: +g.h.toFixed(1), speed: +g.speed.toFixed(1) };
      if (probe) {
        // meshes the camera is inside of or right against (what a "wall" in front of the lens is)
        const cam = A.camera;
        cam.updateMatrixWorld();
        const cp = cam.getWorldPosition(cam.position.clone());
        const near = [];
        A.gfx.scene.traverse((o) => {
          if (!o.isMesh || !o.visible || !o.geometry) return;
          let vis = true;
          for (let p = o; p; p = p.parent) if (!p.visible) vis = false;
          if (!vis) return;
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const bs = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
          const d = bs.center.distanceTo(cp) - bs.radius;
          if (d < 2) {
            const chain = [];
            for (let p = o; p; p = p.parent) chain.push(p.name || p.type);
            near.push({ d: +d.toFixed(1), r: +bs.radius.toFixed(1), mat: o.material && (o.material.name || o.material.type), color: o.material && o.material.color && o.material.color.getHexString(), chain: chain.slice(0, 5).join('<') });
          }
        });
        out.cam = [cp.x, cp.y, cp.z].map((v) => +v.toFixed(1));
        out.near = near.sort((a, b) => a.r - b.r).slice(0, 12);
      }
      return out;
    }, !!arg('probe', false));
    log.push({ x, file, ...st });
    await page.evaluate(() => window.__apexDrop.setFixedDt(1 / 60));
  }
  if (errors.length) console.error(errors.slice(0, 5).join('\n'));
} finally {
  writeFileSync(path.join(out, 'log.json'), JSON.stringify(log, null, 2));
  await browser.close();
  await server.close();
}
