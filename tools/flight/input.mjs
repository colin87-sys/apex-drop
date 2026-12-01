// T18 (plans/flight-paths PLAN 12): flight input with real touch events, legacy renderer.
//   node tools/flight/input.mjs
// At 844x390 and 390x844, on default flags and with air=2&handling=2:
//  - a second-finger tap in the float gives a wingDeploy with auto: false
//  - a 60 px up-drag in the float does not deploy (the suit opens itself, auto: true)
//  - a 60 px down-drag (float and wing) does not stomp
//  - holding a second finger from the lip to the pull-out drains no boost
import { launch, startServer } from '../visual/lib/harness.mjs';

const CONFIGS = [
  { name: 'default', extra: '' },
  { name: 'air2-handling2', extra: '&air=2&handling=2' },
];
const VIEWPORTS = [{ width: 844, height: 390 }, { width: 390, height: 844 }];

const { server, url } = await startServer();
const browser = await launch();
const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); };

/** Stage the rider before the lip on a board and record game events. */
async function stage(page, { before = 40, boost = 0 } = {}) {
  await page.evaluate(([before, boost]) => {
    const A = window.__apexDrop;
    const g = A.game;
    const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(0, 2) + 10);
    window.__fl = { lip: rift.s0, ev: [] };
    g.fl = null;
    g.s = rift.s0 - before;
    g.u = 0; g.h = 0; g.vy = 0; g.vu = 0;
    g.speed = 50;
    g.mode = 'ground';
    g.vehicle = 'board';
    g.boost = boost;
    g.shields = 3;
    for (const r of g.rivals) r.s = g.s - 300 - r.id * 5;
    if (!g.__flHook) {
      const emit = g.emit.bind(g);
      g.emit = (type, p = {}) => {
        window.__fl.ev.push({ type, auto: p.auto, s: g.s, phase: g.fl ? g.fl.phase : null, boost: g.boost });
        return emit(type, p);
      };
      g.__flHook = true;
    }
    A.snapCamera();
  }, [before, boost]);
}

const waitFor = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout, polling: 16 });
const state = (page) => page.evaluate(() => {
  const g = window.__apexDrop.game;
  return { s: g.s - window.__fl.lip, phase: g.fl ? g.fl.phase : null, boost: g.boost, ev: window.__fl.ev, mode: g.mode };
});

try {
  for (const cfg of CONFIGS) {
    for (const vp of VIEWPORTS) {
      const tag = `${cfg.name} ${vp.width}x${vp.height}`;
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: true });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`${url}?gfx=legacy&tier=low&hud=1&flight=1&bots=2${cfg.extra}`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.startRun, null, { timeout: 120000 });
      await page.evaluate(() => window.__apexDrop.startRun('board'));
      await page.waitForTimeout(500);
      const cdp = await ctx.newCDPSession(page);
      const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 4, radiusY: 4, force: 1 })) });
      const A = [vp.width * 0.42, vp.height * 0.62, 1];
      const B = [vp.width * 0.78, vp.height * 0.45, 2];
      const inFloat = () => { const g = window.__apexDrop.game; return g.fl && g.fl.phase === 'float' && g.airT > 0.25; };

      // 1. a second-finger tap in the float deploys (auto: false)
      await stage(page);
      await waitFor(page, inFloat);
      await touch('touchStart', [A]);
      await page.waitForTimeout(60);
      await touch('touchStart', [A, B]);
      await page.waitForTimeout(70);
      await touch('touchEnd', [A]);
      await waitFor(page, () => window.__fl.ev.some((e) => e.type === 'wingDeploy'));
      await touch('touchEnd', []);
      let st = await state(page);
      const dep = st.ev.find((e) => e.type === 'wingDeploy');
      ok(dep && dep.auto === false, `${tag}: second-finger tap in the float -> wingDeploy auto:false (at ${dep && (dep.s - st.ev[0].s).toFixed(0)})`);

      // 2. a 60 px up-drag in the float does not deploy
      await stage(page);
      await waitFor(page, inFloat);
      await touch('touchStart', [A]);
      for (let i = 1; i <= 6; i++) { await touch('touchMove', [[A[0], A[1] - i * 10, 1]]); await page.waitForTimeout(16); }
      await page.waitForTimeout(60);
      await touch('touchEnd', []);
      await waitFor(page, () => window.__fl.ev.some((e) => e.type === 'wingDeploy'));
      st = await state(page);
      const dep2 = st.ev.find((e) => e.type === 'wingDeploy');
      ok(dep2 && dep2.auto === true, `${tag}: 60 px up-drag does not deploy (the suit opened itself: auto ${dep2 && dep2.auto})`);

      // 3. a 60 px down-drag does not stomp (in the float, and on the wing)
      await stage(page);
      await waitFor(page, inFloat);
      for (const when of ['float', 'wing']) {
        if (when === 'wing') await waitFor(page, () => window.__apexDrop.game.fl && window.__apexDrop.game.fl.phase === 'wing');
        await touch('touchStart', [A]);
        for (let i = 1; i <= 6; i++) { await touch('touchMove', [[A[0], A[1] + i * 10, 1]]); await page.waitForTimeout(16); }
        await page.waitForTimeout(150);
        await touch('touchEnd', []);
      }
      st = await state(page);
      const stomps = st.ev.filter((e) => /^stomp/.test(e.type));
      ok(stomps.length === 0, `${tag}: 60 px down-drags do not stomp (${stomps.map((e) => e.type).join(',') || 'none'})`);

      // 4. a second finger held from the lip to the pull-out drains no boost
      await stage(page, { before: 25, boost: 0.6 });
      await touch('touchStart', [A]);
      await page.waitForTimeout(40);
      await touch('touchStart', [A, B]);
      await waitFor(page, () => { const g = window.__apexDrop.game; return g.s >= window.__fl.lip; });
      const b0 = await page.evaluate(() => window.__apexDrop.game.boost);
      let minB = b0;
      await waitFor(page, () => { const g = window.__apexDrop.game; window.__minB = Math.min(window.__minB ?? 9, g.boost); return !g.fl || g.s >= g.fl.slipS; }, null, 240000);
      minB = await page.evaluate(() => window.__minB);
      await touch('touchEnd', []);
      st = await state(page);
      ok(minB >= b0 - 1e-6 && st.phase !== null, `${tag}: second finger held lip to pull-out drains no boost (${b0.toFixed(3)} -> min ${minB.toFixed(3)}, reached ${st.s.toFixed(0)} m)`);
      ok(errors.length === 0, `${tag}: no page errors ${errors.slice(0, 2).join(' | ')}`);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(fails.length ? `${fails.length} FAILED` : 'T18 all passed');
process.exit(fails.length ? 1 : 0);
