// Course 2 screenshots (plans/terrain-course 9.2): phone-landscape shots of the prototype course
// and the classic course on the same seed.
//   node tools/course2/shots.mjs [--out dir] [--seed 1337] [--w 844 --h 390]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arg, launch, startServer } from '../visual/lib/harness.mjs';

const out = path.resolve(arg('out', '/tmp/course2-shots'));
const seed = Number(arg('seed', 1337));
const W = Number(arg('w', 844));
const H = Number(arg('h', 390));
mkdirSync(out, { recursive: true });

const { server, url } = await startServer();
const browser = await launch();
const errors = [];
const log = [];

async function open(course) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_|fonts\./.test(m.text())) errors.push(m.text().slice(0, 300));
  });
  await page.goto(`${url}?course=${course}&gfx=legacy`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.game, null, { timeout: 120000 });
  await page.waitForTimeout(800);
  await page.click('[data-mode="solo"]').catch(() => {});
  await page.evaluate((seed) => {
    const A = window.__apexDrop;
    A.startRun('board');
    A.game.reset('board', seed);
    A.gfx.setTerrain?.(A.game);
    A.gfx.resetForRun(A.game, 0);
    A.setFixedDt(1 / 60);
  }, seed);
  await page.waitForTimeout(500);
  return page;
}

/** Teleport to s (on the ground, centre u) and ride frames until `until(game)` or maxFrames. */
async function ride(page, { s, u = 0, vehicle = 'board', speed = null, until = null, frames = 30 }) {
  await page.evaluate(([s, u, vehicle, speed]) => {
    const A = window.__apexDrop;
    const g = A.game;
    if (vehicle) g.vehicle = vehicle;
    g.s = s;
    g.u = u;
    g.h = 0;
    g.vy = 0;
    g.mode = 'ground';
    g.arcAir = null;
    if (speed) g.speed = speed;
    g.course.update(g.s);
    A.snapCamera();
  }, [s, u, vehicle, speed]);
  for (let i = 0; i < 900; i++) {
    const done = await page.evaluate((src) => {
      const g = window.__apexDrop.game;
      return src ? new Function('g', `return (${src})`)(g) : false;
    }, until);
    if (done || (!until && i >= frames)) break;
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(60);
}

async function shot(page, name, meta) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file });
  const st = await page.evaluate(() => {
    const g = window.__apexDrop.game;
    return { s: Math.round(g.s), u: +g.u.toFixed(1), h: +g.h.toFixed(1), mode: g.mode, speed: +g.speed.toFixed(1), biome: g.terrain.getBiomeInfo(g.s).biome.id };
  });
  log.push({ name, ...st, ...meta });
  console.log(name, JSON.stringify(st));
}

try {
  const c2 = await open(2);
  const plan = await c2.evaluate(() => {
    const p = window.__apexDrop.game.terrain.planner.plan(0);
    return { jumps: p.jumps.map((j) => ({ size: j.size, rampS: j.rampS, lipS: j.lipS, targetS: j.targetS, biome: j.biomeId, u: j.u })), stunts: p.stunts.map((s) => ({ kind: s.kind, skin: s.skin, sc: s.sc, jumpId: s.jumpId })), funnels: p.funnels, splits: p.segments.filter((x) => x.kind === 'split').map((x) => [x.s0, x.s1]), b: [0, 1, 2, 3].map((i) => window.__apexDrop.game.terrain.layout.biomeStart(0, i)) };
  });
  const J = (biome, size) => plan.jumps.find((j) => j.biome === biome && (!size || j.size === size));
  // 1 the opening bench, kicker, tyre stack and hoop readable ahead
  await ride(c2, { s: 95, frames: 20, speed: 45 });
  await shot(c2, 'c2-01-opening-bench', {});
  // 2 mid-air at the hoop
  const hoop = plan.stunts.find((x) => x.kind === 'hoop');
  await ride(c2, { s: 120, speed: 47, until: `g.s >= ${hoop.sc - 4}` });
  await shot(c2, 'c2-02-through-the-hoop', {});
  // 3 top of the first face: the deck and the bus
  const L = J('alpine', 'L');
  await ride(c2, { s: L.rampS - 85, speed: 55, frames: 12 });
  await shot(c2, 'c2-03-face-to-bus-gap', {});
  // 4 mid-air over the bus
  await ride(c2, { s: L.rampS - 30, speed: 52, until: `g.s >= ${L.lipS + 22}` });
  await shot(c2, 'c2-04-over-the-bus', {});
  // 5 the alpine split
  if (plan.splits[0]) {
    await ride(c2, { s: plan.splits[0][0] - 30, speed: 45, frames: 10 });
    await shot(c2, 'c2-05-alpine-split', {});
  }
  // 6 canyon: funnel and truck gap (bike)
  const cf = plan.funnels.find((f) => f.biomeId === 'canyon');
  const cL = J('canyon', 'L') || J('canyon');
  if (cf) {
    await ride(c2, { s: cf.s - 20, vehicle: 'bike', speed: 70, frames: 10 });
    await shot(c2, 'c2-06-canyon-funnel', {});
  }
  if (cL) {
    await ride(c2, { s: cL.rampS - 20, vehicle: 'bike', speed: 72, until: `g.s >= ${cL.lipS + (cL.targetS - cL.lipS) * 0.4}` });
    await shot(c2, 'c2-07-canyon-gap', {});
  }
  // 8 sunset: gate lines, then the stadium booter and LED ring
  const sX = J('sunset', 'XL') || J('sunset', 'L');
  await ride(c2, { s: plan.b[3] + 120, vehicle: 'ski', speed: 75, frames: 25 });
  await shot(c2, 'c2-08-sunset-gates', {});
  if (sX) {
    await ride(c2, { s: sX.rampS - 40, vehicle: 'ski', speed: 75, until: `g.s >= ${sX.lipS + (sX.targetS - sX.lipS) * 0.33}` });
    await shot(c2, 'c2-09-sunset-ring', {});
  }
  const perf = await c2.evaluate(() => window.__apexDrop.gfx.renderer.info.render);
  log.push({ name: 'render-info', ...perf });
  await c2.close();

  // Classic course at the same moments of the opening
  const c1 = await open(1);
  await ride(c1, { s: 95, frames: 20, speed: 45 });
  await shot(c1, 'c1-01-opening', {});
  await ride(c1, { s: 100, speed: 47, until: 'g.mode === "air" && g.airT > 0.7' });
  await shot(c1, 'c1-02-first-air', {});
  await c1.close();
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(path.join(out, 'shots.json'), JSON.stringify({ seed, W, H, log, errors }, null, 2));
if (errors.length) console.error(`${errors.length} errors:\n${errors.slice(0, 8).join('\n')}`);
console.log(`wrote shots to ${out}`);
