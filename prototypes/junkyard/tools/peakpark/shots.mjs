// PEAK PARK AAA overhaul (PLAN.md 3.7): the fixed stills, in headless Chromium (SwiftShader), 390 x 844 portrait / 844 x 390 landscape at scale 1.
//   node tools/peakpark/shots.mjs --out <dir> [--root <game dir>] [--q "look=old&aaa=-snow"] [--only P01,P05] [--port 5207] [--jobs 2]
// --root runs the stills against another checkout (a git worktree of the baseline commit, node_modules symlinked); its own Vite server is started.
// Every shot: ?map=peakpark&hud=0&adapt=0&drive=1&freeze=1&tricks=0&tier=<tier>, Math.random seeded (the effects' spawns), the painted panorama waited
// for, the snow and scenery streamed to rest, then one frame rendered and the canvas saved. Writes <out>/<name>.png, <out>/shots.json (stats, the
// cameras, console errors) and <out>/contact.png.
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
const root = path.resolve(arg('root', path.join(here, '../..'))), out = path.resolve(arg('out', 'peak-shots'));
const port = Number(arg('port', 5207)), extra = arg('q', ''), only = arg('only', '') ? arg('only').split(',') : null, jobs = Number(arg('jobs', 2));
process.env.JJ_MAP = 'peakpark';
const L = await import(path.join(root, 'src/park/layout.js'));
const { peakShots } = await import(path.join(here, 'cams.mjs'));
const { startServer, launch, SEED, VCLOCK, blobShim } = await import(path.join(here, 'lib.mjs'));
fs.mkdirSync(out, { recursive: true });
const VIEW = { portrait: { width: 390, height: 844 }, landscape: { width: 844, height: 390 }, desktop: { width: 1452, height: 847 } };
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);

const server = await startServer(root, port);
const browser = await launch();
const base = `http://127.0.0.1:${port}/?map=${arg('map', 'peakpark')}&hud=0&adapt=0&drive=1&freeze=1&tricks=0`; // (--map glacier with --probe: the other maps, for regression stills)

async function open(url, view) {
  const ctx = await browser.newContext({ viewport: VIEW[arg('force-view', view)], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await blobShim(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|AudioContext/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  await page.addInitScript(SEED);
  await page.addInitScript(VCLOCK);
  await page.goto(url);
  await page.waitForFunction(() => window.__shotReady && window.__tick, null, { timeout: 300000, polling: 250 });
  return { ctx, page, errors };
}

// the first landing after 20 s of the Peak line's autopilot ride (P12): a probe ride, its events read back
async function findLanding() {
  const { ctx, page } = await open(`${base.replace('&freeze=1', '')}&tier=medium&line=peak&t=45`, 'portrait');
  const lands = await page.evaluate(() => window.__game.rider.events.filter((e) => e.type === 'land' && !e.rail).map((e) => ({ time: e.t, drop: e.drop || 0, surface: e.surface })));
  await ctx.close();
  // a landing in deep snow if the ride has one, else the first big one after 20 s
  const l = lands.find((e) => e.surface === 'deep' && e.drop > 1) || lands.find((e) => e.time > 20 && e.drop > 2) || lands.find((e) => e.time > 20) || lands[lands.length - 1];
  log('landings', JSON.stringify(lands.map((e) => [+e.time.toFixed(2), +e.drop.toFixed(1), e.surface])));
  return l ? +(l.time + 0.3).toFixed(2) : 30;
}

async function shoot(s) {
  const url = `${base}&tier=${s.tier}&${s.q}${extra ? '&' + extra : ''}`;
  const { ctx, page, errors } = await open(url, s.view);
  if (s.tp) await page.evaluate(async ([x, z, h]) => {
    // a dev teleport from outside the game: the rider stood still on the snow at (x, z) facing h, the camera and streaming reset there
    const { snowAt } = await import('/src/park/terrain.js');
    const g = window.__game, r = g.rider;
    r.x = x; r.z = z; r.y = snowAt(x, z); r.heading = h; r.vx = r.vy = r.vz = 0; r.speedNow = 0; r.mode = 'RIDE'; r.lean = 0; r.steer = 0;
    g.prev = null; g.chase.reset(r); window.__scene.userData.arrive?.(x, z, h);
  }, s.tp);
  // the panorama's tiles load after the first frame: wait for them (up to 30 s)
  await page.waitForFunction(() => { let n = 0, v = 0; window.__scene.traverse((o) => { if (/^imageBackdrop\d/.test(o.name)) { n++; if (o.visible) v++; } }); return n === v; }, null, { timeout: 30000, polling: 250 }).catch(() => errors.push('panorama not loaded'));
  // every lazily loaded image (textures fetched after the first frame) in before the frames below
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
  // stream to rest: frames without drawing until the snow queue and the scenery stream are idle (at most 600)
  // (idle: no snow tile queued and no scenery cell building, three checks in a row, at least 60 frames: the time-sliced builders then have all landed)
  const settle = await page.evaluate(() => {
    let i = 0, quiet = 0;
    for (; i < 900 && quiet < 3; i += 10) { const j = window.__tick(10, { render: false }); const ps = window.__scene.userData.propStream?.stats; quiet = !j.snow?.queued && !(ps && ps.building) && i >= 50 ? quiet + 1 : 0; }
    return i;
  });
  const stats = await page.evaluate(() => { const j = window.__tick(1, { render: true }); return { calls: j.calls, triangles: j.triangles, tier: j.tier, pixelRatio: j.pixelRatio, rider: j.rider ? { x: +j.rider.x.toFixed(2), z: +j.rider.z.toFixed(2), mode: j.rider.mode } : null }; });
  await page.addStyleTag({ content: 'body > *:not(#game) { display: none !important; }' }); // the pause button, the frame counter
  await page.locator('#game').screenshot({ path: path.join(out, `${s.name}.png`) });
  await ctx.close();
  log(s.name, `${stats.calls} dc ${(stats.triangles / 1000).toFixed(0)}k tri`, errors.length ? `ERR ${errors[0]}` : '');
  return { ...s, url: url.replace(/^http:\/\/[^/]+/, ''), settleFrames: settle, ...stats, errors };
}

let { shots } = peakShots(L);
// --probe 'line=peak&t=' --values 5,8,11: extra shots for choosing a pose (not part of the fixed set)
if (arg('probe')) shots = arg('values').split(',').map((v) => ({ name: `probe-${v}`, view: arg('view', 'portrait'), tier: 'medium', q: arg('probe') + v }));
if (only) shots = shots.filter((s) => only.some((o) => s.name.startsWith(o)));
if (shots.some((s) => s.q.includes('t=LAND'))) { const t = await findLanding(); log('landing at t', t); for (const s of shots) s.q = s.q.replace('t=LAND', `t=${t}`); }
const results = [];
const queue = [...shots];
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) { const s = queue.shift(); try { results.push(await shoot(s)); } catch (e) { log(s.name, 'FAILED', e.message.slice(0, 200)); results.push({ ...s, failed: e.message }); } } }));
results.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(out, 'shots.json'), JSON.stringify({ root, extra, results }, null, 1));
await browser.close(); await server.close();
// the contact sheet (Pillow): portraits in a row of up to 8, landscapes below, each labelled
const py = `
import sys, json, os
from PIL import Image, ImageDraw
d = sys.argv[1]; R = json.load(open(os.path.join(d, 'shots.json')))['results']
ims = [(r['name'], Image.open(os.path.join(d, r['name'] + '.png')).convert('RGB')) for r in R if os.path.exists(os.path.join(d, r['name'] + '.png'))]
por = [x for x in ims if x[1].height > x[1].width]; lan = [x for x in ims if x[1].height <= x[1].width]
s = 0.5; pw, ph = int(390 * s), int(844 * s); lw, lh = int(844 * s), int(390 * s); cols = 8
rows = (len(por) + cols - 1) // cols
W = cols * pw; H = rows * (ph + 16) + ((len(lan) + 3) // 4) * (lh + 16)
sheet = Image.new('RGB', (W, max(H, 1)), (20, 20, 24)); dr = ImageDraw.Draw(sheet)
for i, (n, im) in enumerate(por):
    x, y = (i % cols) * pw, (i // cols) * (ph + 16); sheet.paste(im.resize((pw, ph)), (x, y + 16)); dr.text((x + 3, y + 2), n, fill=(255, 255, 255))
y0 = rows * (ph + 16)
for i, (n, im) in enumerate(lan):
    x, y = (i % 4) * lw, y0 + (i // 4) * (lh + 16); sheet.paste(im.resize((lw, lh)), (x, y + 16)); dr.text((x + 3, y + 2), n, fill=(255, 255, 255))
sheet.save(os.path.join(d, 'contact.png'))
`;
try { execFileSync('python3', ['-I', '-c', py, out]); log('contact sheet', path.join(out, 'contact.png')); } catch (e) { log('contact sheet failed', String(e).slice(0, 200)); }
const errs = results.filter((r) => r.failed || r.errors?.length);
if (errs.length) { log('errors in', errs.map((r) => r.name).join(', ')); process.exitCode = 1; }
