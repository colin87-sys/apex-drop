// Spin and grab response off a kicker, the owner's way of playing (coin, 8 Dec): a swipe down to crouch on the run-in,
// a swipe up to pop, then swipes left or right to spin (and the left thumb to grab). Drives the built game on the
// driven clock with CDP touches, like tools/throw-check.mjs, and reports what each gesture became.
//   npm run build && node tools/spin-check.mjs [--only id,id] [--spot BFS2]
import { chromium, serve, hands, collect } from './kit/twoThumbs.mjs';

const args = process.argv.slice(2);
const flag = (n, d = null) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const only = flag('only') ? flag('only').split(',') : null;
const W = 844, HH = 390;
const L = [200, 280], R = [640, 250];
// kickers on the main line: the run-in starts at `t`; the take-off is found by a probe ride
const SPOTS = { BFS2: { t: 19.6 }, BTK2: { t: 49.6 }, PLU1: { t: 104.3 }, LSK1: { t: 139.2 } };
const spotIds = flag('spot') ? flag('spot').split(',') : Object.keys(SPOTS);

const DEG = Math.PI / 180;
const tick = (p, cond, max = 900) => p.evaluate(({ cond, max }) => { const g = window.__game, r = g.rider; const f = new Function('r', 'g', `return ${cond}`); for (let n = 0; n < max; n++) { if (f(r, g)) return true; window.__tick(1, { dt: 1 / 120, render: false }); } return false; }, { cond, max });
const at = (p, t) => p.evaluate((t) => { const r = window.__game.rider; let n = 0; while (r.time < t - 1e-4 && n++ < 2000) window.__tick(1, { dt: 1 / 120, render: false }); return r.time; }, t);
const now = (p) => p.evaluate(() => window.__game.rider.time);
const swipe = async (f, h, deg, len = 72, ms = 95, moves = 5) => { await f.flick(deg, len, ms, moves); };

const S = [];
const add = (id, name, play) => S.push({ id, name, play });
// T: the take-off time of this kicker (probe). Each play gets (h, p, T).
const crouchPop = async (h, p, T, at0, { popAt = -0.08, keep = true, popDeg = -90 } = {}) => {
  await at(p, T - 0.7); const f = await h.down(...at0); await h.run(14); await swipe(f, h, 90, 60, 110); // swipe down: crouch, kept
  await at(p, T + popAt); await swipe(f, h, popDeg, 90, 95); // swipe up: pop (finger kept down)
  if (!keep) await f.up();
  return f;
};
const afterTO = async (p, T, s) => { await tick(p, 'r.mode==="AIR"', 600); await at(p, Math.max(T, (await now(p))) + s); };

for (const [sd, deg] of [['right', -6], ['left', 186]]) {
  add(`1${sd[0]}`, `R thumb: down, up (kept down), then the SAME finger swipes ${sd}`, async (h, p, T) => { const f = await crouchPop(h, p, T, R); await afterTO(p, T, 0.15); await swipe(f, h, deg, 80, 95); await h.run(200); await f.up(); });
  add(`2${sd[0]}`, `R thumb: down, up, lift; R flick ${sd} 0.15 s into the air`, async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.15); await h.flick(deg, { at: R, len: 80 }); });
  add(`3${sd[0]}`, `R thumb: down, up, lift; R flick ${sd} 0.03 s after the up-swipe (still on the lip)`, async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false, popAt: -0.12 }); await h.run(30); await h.flick(deg, { at: R, len: 80 }); });
  add(`4${sd[0]}`, `L thumb: down, up (kept down), then the SAME finger swipes ${sd}`, async (h, p, T) => { const f = await crouchPop(h, p, T, L); await afterTO(p, T, 0.15); await swipe(f, h, deg, 80, 95); await h.run(200); await f.up(); });
  add(`5${sd[0]}`, `L thumb: down, up, kept down; R flick ${sd} 0.15 s into the air`, async (h, p, T) => { const f = await crouchPop(h, p, T, L); await afterTO(p, T, 0.15); await h.flick(deg, { at: R, len: 80 }); await h.run(300); await f.up(); });
  add(`6${sd[0]}`, `R thumb: down, up (kept), then keeps swiping ${sd} (back and forth, not lifting) 4 times`, async (h, p, T) => { const f = await crouchPop(h, p, T, R); await afterTO(p, T, 0.12); for (let i = 0; i < 4; i++) { await swipe(f, h, deg, 80, 95); await h.run(40); await f.glide(f.x - Math.cos(deg * DEG) * 80, f.y, 120, 4); } await f.up(); });
  add(`7${sd[0]}`, `R thumb: down, up, lift; then R flicks ${sd} 4 times (lifting between)`, async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.12); for (let i = 0; i < 4; i++) { await h.flick(deg, { at: R, len: 80 }); await h.run(60); } });
  add(`9${sd[0]}`, `R crouch-pop (lift); R flick ${sd} kept down, then rubs ${sd} 3 more times (back and forth, not lifting)`, async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.12); const f = await h.down(...R); await h.run(14); await swipe(f, h, deg, 80, 95); for (let i = 0; i < 3; i++) { await h.run(40); await f.glide(f.x - Math.cos(deg * DEG) * 80, f.y, 160, 4); await swipe(f, h, deg, 80, 95); } await h.run(100); await f.up(); });
  add(`10${sd[0]}`, `R thumb: down, up 0.12 s before the lip, and straight on (same finger, no lift) ${sd}`, async (h, p, T) => { const f = await crouchPop(h, p, T, R, { popAt: -0.12 }); await h.run(30); await swipe(f, h, deg, 80, 95); await h.run(200); await f.up(); });
  add(`11${sd[0]}`, `R thumb: down, up 0.4 s before the lip (early), lift; R flick ${sd} 0.15 s into the air`, async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false, popAt: -0.4 }); await afterTO(p, T, 0.15); await h.flick(deg, { at: R, len: 80 }); });
  add(`12${sd[0]}`, `R crouch-pop (lift); R flick ${sd} late (0.6 s before landing)`, async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await tick(p, 'r.mode==="AIR" && r.landView && r.landView().left <= 0.6', 900); await h.flick(deg, { at: R, len: 80 }); });
  add(`8${sd[0]}`, `no crouch: R flick up at the lip (lift), R flick ${sd} 0.15 s into the air`, async (h, p, T) => { await at(p, T - 0.1); await h.flick(-90, { at: R, len: 90 }); await afterTO(p, T, 0.15); await h.flick(deg, { at: R, len: 80 }); });
}
// grabs, after a crouch-pop with the right thumb
const grabSw = { up: -90, down: 90, left: 180, right: 0 };
for (const [g, deg] of Object.entries(grabSw)) add(`g-${g}`, `R crouch-pop (lift); L swipe ${g}, keep 0.5 s`, async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.2); const f = await h.down(...L); await h.run(14); await swipe(f, h, deg, 40, 100); await h.run(500); await f.up(); });
add('g-tap', 'R crouch-pop (lift); L tap', async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.2); await h.tap(...L); await h.run(500); });
add('g-hold', 'R crouch-pop (lift); L press still 0.6 s', async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.2); const f = await h.down(...L); await h.run(600); await f.up(); });
add('g-spin', 'R crouch-pop (lift); R flick right; L swipe left keep', async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.12); await h.flick(-6, { at: R, len: 80 }); await h.run(60); const f = await h.down(...L); await h.run(14); await swipe(f, h, 180, 40, 100); await h.run(500); await f.up(); });
add('g-second', 'R crouch-pop (lift); L tap (indy), then 0.6 s later L swipe up (a second grab)', async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.2); await h.tap(...L); await h.run(600); const f = await h.down(...L); await h.run(14); await swipe(f, h, -90, 40, 100); await h.run(500); await f.up(); });
add('g-early', 'R crouch-pop (lift); L swipe left 0.03 s into the air', async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.03); const f = await h.down(...L); await h.run(14); await swipe(f, h, 180, 40, 100); await h.run(500); await f.up(); });
add('g-slow', 'L crouch-pop kept down; then L slides left 40 px over 0.35 s (a slow drag)', async (h, p, T) => { const f = await crouchPop(h, p, T, L); await afterTO(p, T, 0.3); await f.glide(f.x - 40, f.y, 350, 7); await h.run(500); await f.up(); });
add('g-short', 'R crouch-pop (lift); L swipe right, short (18 px)', async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.2); const f = await h.down(...L); await h.run(14); await swipe(f, h, 0, 18, 80); await h.run(500); await f.up(); });
add('g-mid', 'R crouch-pop (lift); L swipe left from the screen middle-left (x 330)', async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await afterTO(p, T, 0.2); const f = await h.down(330, 260); await h.run(14); await swipe(f, h, 180, 40, 100); await h.run(500); await f.up(); });
add('g-late', 'R crouch-pop (lift); L swipe down 0.7 s before landing', async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false }); await tick(p, 'r.mode==="AIR" && r.landView && r.landView().left <= 0.7', 900); const f = await h.down(...L); await h.run(14); await swipe(f, h, 90, 40, 100); await h.run(400); await f.up(); });
// stance (coin, 8 Dec: the stance flips at the pop): a crouch, then a swipe up off the vertical by `off` degrees, nothing else
for (const off of [0, 12, 20, 28, -20]) add(`s-up${off}`, `R crouch, swipe up ${off} deg off vertical, lift; no other input`, async (h, p, T) => { await crouchPop(h, p, T, R, { keep: false, popDeg: -90 + off }); });
add('s-steer', 'R crouch, then a sideways steering stroke while crouched, then swipe up', async (h, p, T) => { await at(p, T - 0.7); const f = await h.down(...R); await h.run(14); await swipe(f, h, 90, 60, 110); await at(p, T - 0.35); await f.glide(f.x + 40, f.y, 120, 3); await at(p, T - 0.08); await swipe(f, h, -90, 90, 95); await f.up(); });
add('s-flick', 'R crouch, a quick sideways flick while crouched, then swipe up', async (h, p, T) => { await at(p, T - 0.7); const f = await h.down(...R); await h.run(14); await swipe(f, h, 90, 60, 110); await at(p, T - 0.35); await swipe(f, h, 0, 60, 80); await at(p, T - 0.08); await swipe(f, h, -90, 90, 95); await f.up(); });
add('s-Lsteer', 'L thumb steers on the run-in (slides), R crouch-pop', async (h, p, T) => { await at(p, T - 1.0); const l = await h.down(...L); await l.glide(L[0] + 50, L[1], 250, 5); await l.glide(L[0] - 30, L[1], 250, 5); await crouchPop(h, p, T, R, { keep: false }); await l.up(); });
add('g-Lcrouch', 'L crouch-pop, L kept down, then the same L finger swipes left (grab?)', async (h, p, T) => { const f = await crouchPop(h, p, T, L); await afterTO(p, T, 0.2); await swipe(f, h, 180, 40, 100); await h.run(500); await f.up(); });

const srv = await serve(); const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch();
async function open(t) {
  const ctx = await browser.newContext({ viewport: { width: W, height: HH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch { /* */ } });
  await page.goto(`${origin}/?line=main&t=${t}&tricks=0&drive=1${flag('url') || ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
  await page.evaluate(() => { const g = window.__game; g.hud.hidePrompt(); g.start(); window.__ev0 = window.__events.length; window.__gest = []; window.__trace = [];
    const d = g.gestures.drain.bind(g.gestures);
    g.gestures.drain = () => { const ev = d(); for (const e of ev) window.__gest.push({ type: e.type, dir: e.dir, side: e.side, n: e.n, axis: e.axis, t: +g.rider.time.toFixed(3), mode: g.rider.mode }); return ev; }; });
  const cdp = await ctx.newCDPSession(page);
  return { ctx, page, h: hands(page, cdp), errs };
}
const out = [];
for (const sid of spotIds) {
  // probe: ride with no input to the take-off
  const pr = await open(SPOTS[sid].t);
  await tick(pr.page, 'r.mode==="AIR"', 3000);
  const T = await now(pr.page); const from = await pr.page.evaluate(() => window.__game.rider.takeoffFrom);
  await pr.ctx.close();
  console.log(`\n== ${sid}: take-off ${from} at ${T.toFixed(2)} s`);
  for (const sc of S) {
    if (only && !only.includes(sc.id)) continue;
    const { ctx, page, h, errs } = await open(SPOTS[sid].t);
    const sw0 = await page.evaluate(() => window.__game.rider.switch);
    await page.evaluate(() => { const g = window.__game, r = g.rider; window.__sw = []; const fr = g.frame; let last = r.switch; g.frame = (dt, pt) => { fr(dt, pt); if (r.switch !== last) { window.__sw.push(`${last ? 'SW' : 'REG'}->${r.switch ? 'SW' : 'REG'}@${r.mode[0]}${r.time.toFixed(2)}`); last = r.switch; } }; });
    try { await sc.play(h, page, T); } catch (e) { errs.push('script: ' + e.message); }
    await h.liftAll(); await tick(page, 'r.mode!=="AIR"', 1500); await h.run(300);
    const r = await collect(page);
    const sw = await page.evaluate(() => window.__sw);
    const ev = r.events.filter((e) => ['takeoff', 'pop', 'trick-start', 'trick-extend', 'trick-refused', 'trick-queued', 'trick-check', 'trick-counter', 'grab', 'grab-latch', 'land', 'bail', 'carve', 'prewind', 'trick-flourish'].includes(e.type));
    const land = ev.find((e) => e.type === 'land');
    const gs = r.gestures.filter((x) => !['down', 'up'].includes(x.type)).map((x) => `${x.type}${x.dir ? ':' + x.dir : ''}${x.n ? '#' + x.n : ''}@${x.side || ''}/${x.mode[0]}${x.t}`);
    const row = { spot: sid, sw: sw.join(' '), id: sc.id, name: sc.name, tricks: land ? land.tricks : null, grade: land && land.grade, gestures: gs, events: ev.map((e) => `${e.type}${e.name ? ':' + e.name : ''}${e.why ? ':' + e.why : ''}${e.kind ? '/' + e.kind : ''}${e.from ? '<' + e.from : ''}@${e.t ?? ''}`), errs };
    out.push(row);
    console.log(`${sc.id.padEnd(9)} ${(land ? land.tricks.join(', ') || '(none)' : 'NO LAND').padEnd(28)} ${sc.name}  [stance: ${sw.join(' ') || 'unchanged'}]\n          gestures: ${gs.join(' ')}\n          events: ${row.events.join(' ')}${errs.length ? '\n          ERR ' + errs.join(' | ') : ''}`);
    await ctx.close();
  }
}
import('node:fs').then((fs) => fs.writeFileSync('/tmp/sc/spin-check.json', JSON.stringify(out, null, 1)));
await browser.close(); srv.close();
