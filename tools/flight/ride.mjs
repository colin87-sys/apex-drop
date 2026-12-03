// Ride the flight in the real game (legacy renderer, real chase camera) and capture frames.
//   node tools/flight/ride.mjs [--out dir] [--at lip+30,lip+120,...] [--extra "a=1"] [--pilot dive]
// Steps the game at a fixed 1/60 per frame so captures land on the same spots every run.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arg, launch, startServer } from '../visual/lib/harness.mjs';

const out = path.resolve(arg('out', '/tmp/flight-ride'));
const extra = arg('extra', '');
const pilot = arg('pilot', 'none');
const shelf = arg('shelf', '');
const deep = arg('deep', '');
const boostAt = String(arg('boost', '')); // --boost 680,760: hold boost from lip+680 to lip+760 (topping the tank up)
const fxdiag = arg('fxdiag', ''); // --fxdiag 1: also shoot each frame with the streaks, then the sparks, hidden // --deep 1: hold the deep skim on the floor, lifting over the snow drifts // --shelf line|dive|climb: on lap 3, fly the overhang's side that way
const lap = Number(arg('lap', 0)); // --lap 1: the second lap's flight (world coordinates twice as far out)
const tier = arg('tier', 'high');
const sizes = String(arg('sizes', '844x390,390x844')).split(',').map((x) => x.split('x').map(Number));
// capture points: local distance from the lip (negative: on the ridge), or 'touch+N'
const stepDt = Number(arg('dt', 1 / 60)); // --dt 0.05: three sim ticks per rendered frame (faster captures)
const at = String(arg('at', '-150,-20,12,30,60,110,250,450,620,800,1000,1300,1580,touch+40')).split(',');
mkdirSync(out, { recursive: true });
const { server, url } = await startServer();
const browser = await launch();
const errors = [];
const meta = [];
try {
  for (const [w, h] of sizes) {
    // --mobile 1: an iPhone user agent with touch (the game's mobile path: its shadow box, quality)
    const mob = arg('mobile', '') ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', hasTouch: true, isMobile: true } : {};
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(arg('dsf', 1)), ...mob });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 300)}`); });
    await page.goto(`${url}?gfx=legacy${tier === 'none' ? '' : `&tier=${tier}`}&hud=1&flight=1&bots=2${extra ? `&${extra}` : ''}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.startRun, null, { timeout: 120000 });
    await page.evaluate(() => window.__apexDrop.startRun('board'));
    await page.evaluate(([pilot, dt, lap, shelf, deep, boostAt]) => {
      const A = window.__apexDrop;
      const g = A.game;
      const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(lap, 2) + 10);
      window.__ride = { lip: rift.s0, touch: rift.s1 };
      g.s = rift.s0 - 420;
      g.u = 0; g.h = 0; g.speed = 46; g.mode = 'ground'; g.vehicle = 'board';
      // keep the pack around you
      g.rivals.forEach((r, i) => { r.s = g.s + 15 + (i % 8) * 9; r.u = ((i % 5) - 2) * 7; r.h = 0; });
      A.setFixedDt(dt);
      // optional pilot: hold dive on the face
      if (pilot === 'canyon') {
        // fly the canyon's centre 0.35 s ahead (a person looking down the canyon)
        const sample = A.controls.sample.bind(A.controls);
        const cor = { uc: 0, w: 0 };
        A.controls.sample = () => {
          const i = sample();
          const fl = g.fl;
          if (fl && fl.phase === 'wing') {
            const x = g.s - fl.b0;
            let tu = A.flightCorridor(x + g.speed * 0.35, fl.lap, cor).uc;
            // the next arch within a second: dive under it
            let p = null;
            for (let k = fl.pkNext; k < fl.pk.length; k++) if (!fl.got[k] && fl.pk[k].kind !== 'shard') { p = fl.pk[k]; break; }
            if (p && (p.kind === 'arch' || p.kind === 'bridge') && p.x - x < g.speed * 1.0) i.pitch = -1;
            if (x > fl.F.sJoin - 40 && x < fl.F.sPull) i.pitch = -1; // (the face: hold a skim)
            // a balloon bunch within 1.6 s: where it will be on the race clock (sim/flight.js balloonU)
            if (p && p.kind === 'balloon' && p.x - x < g.speed * 1.6) tu = p.u + 4 * Math.sin((2 * Math.PI * (g.time + (p.x - x) / g.speed)) / 4 + (p.ph || 0));
            // a spire within 1.6 s: weave past it on the centre's side, close enough to kiss
            const sq = fl.pk.find((q) => q.kind === 'spire' && q.x - x > -2 && q.x - x < g.speed * 1.6);
            if (sq) tu = sq.u - sq.sd * (sq.r + 1.2 + 2);
            const oh = shelf && fl.pk.find((q) => q.kind === 'overhang');
            if (oh && x > oh.x - 150 && x < oh.x + oh.len) {
              tu = A.flightCorridor(x + g.speed * 0.35, fl.lap, cor).uc + oh.side * 8;
              i.pitch = shelf === 'dive' ? -1 : shelf === 'climb' ? 1 : Math.max(-1, Math.min(1, -fl.off * 0.5));
            }
            if (deep && x > fl.F.sPull && !(p && (p.kind === 'arch' || p.kind === 'bridge') && p.x - x < g.speed * 1.0)) {
              // hold the floor; over a drift ahead, ease up to clear its crest (as a person reads the snow)
              const lineN = A.flightLine(x, fl.lap, { h: 0, slope: 0 }).h / A.flightSec(x, fl.lap);
              let dr = 0;
              for (const a of [0.15, 0.3, 0.45, 0.6]) dr = Math.max(dr, A.flightDrift(x + g.speed * a, fl.lap, g.u + g.vu * a - A.flightCorridor(x + g.speed * a, fl.lap, cor).uc));
              i.pitch = dr > 0 ? Math.max(-1, Math.min(1, (dr + 1.3 - lineN - fl.off) * 0.6)) : -1;
            }
            if (boostAt) {
              const [b0, b1] = boostAt.split(',').map(Number);
              const L = g.s - window.__ride.lip;
              if (L > b0 - 60 && L < b0) g.boost = 1;
              if (L >= b0 && L < b1) i.boost = true;
            }
            i.steer = Math.max(-1, Math.min(1, (tu - g.u) * 0.35));
            if (fl.flarePrompt && fl.flared == null && ((fl.landS ?? fl.touchS) - g.s) / g.speed < 0.35) i.deployPressed = true;
          }
          return i;
        };
      }
      if (pilot === 'dive') {
        const sample = A.controls.sample.bind(A.controls);
        A.controls.sample = () => { const i = sample(); if (g.fl && g.fl.phase === 'wing') i.pitch = -1; return i; };
      }
      A.snapCamera();
    }, [pilot, stepDt, lap, shelf, deep, boostAt]);
    const ride = await page.evaluate(() => window.__ride);
    for (const a of at) {
      const target = a.startsWith('touch') ? ride.touch + Number(a.slice(5)) : ride.lip + Number(a);
      await page.waitForFunction((t) => window.__apexDrop.game.s >= t, target, { timeout: 1500000, polling: 'raf' });
      await page.evaluate(() => window.__apexDrop.setFixedDt(1e-6)); // hold (near) still for the shot
      const st = await page.evaluate(() => {
        const g = window.__apexDrop.game;
        const c = window.__apexDrop.camera;
        return { s: g.s, phase: g.fl ? g.fl.phase : null, vehicle: g.vehicle, mode: g.mode, speed: g.speed, real: g.fl ? g.fl.real : null, fov: c.fov, pitch: Math.asin(-c.getWorldDirection(c.position.clone()).y) * 57.3 };
      });
      const file = path.join(out, `${a.replace('+', 'p')}-${w > h ? 'land' : 'port'}.png`);
      await page.screenshot({ path: file });
      if (fxdiag) {
        for (const k of ['streakGroup', 'sparkMesh', 'airLines']) {
          await page.evaluate((k) => window.__apexDrop.particles[k].traverse((o) => o.layers.set(31)), k);
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          await page.screenshot({ path: file.replace('.png', `-no-${k}.png`) });
          await page.evaluate((k) => window.__apexDrop.particles[k].traverse((o) => o.layers.set(0)), k);
        }
      }
      meta.push({ at: a, size: `${w}x${h}`, ...st, local: st.s - ride.lip });
      console.log(file, JSON.stringify({ phase: st.phase, real: st.real && st.real.toFixed(0), pitch: st.pitch.toFixed(0), fov: st.fov.toFixed(0) }));
      await page.evaluate((d) => window.__apexDrop.setFixedDt(d), stepDt);
    }
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ meta, errors }, null, 2));
if (errors.length) console.log(errors.slice(0, 10).join('\n'));
