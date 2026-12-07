// Two-thumb playtest of Junkyard Jam: npm run build, then node tools/two-thumb/play.mjs <outdir> [name-prefix,...].
// Prints each scenario's gestures, game events and HUD words, writes results.json and a few screenshots.
// Thumb L = steering thumb (lower middle-left), Thumb R = second thumb.
import { chromium, serve, hands, INSTRUMENT, collect } from './lib.mjs';
import fs from 'node:fs';
const OUT = process.argv[2] || '/tmp/pt/out'; fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[3] ? process.argv[3].split(',') : null;
const W = 844, HH = 390;
const SP = {
  bigAir: { url: 't=19.6', until: 'r.mode==="AIR" && r.takeoffFrom==="BFS2" && r.airTime>=0.12' },
  bigRunIn: { url: 't=19.6', until: 'r.time >= 20.47 - 1.1' },
  medAir: { url: 't=15', until: 'r.mode==="AIR" && r.takeoffFrom==="BFS1" && r.airTime>=0.12' },
  lastAir: { url: 't=136', until: 'r.mode==="AIR" && r.takeoffFrom==="LSK1" && r.airTime>=0.12' },
  rail: { url: 't=52', until: 'r.mode==="GRIND" && r.grind && r.grind.q && r.grind.q.id==="BTWR2" && r.grind.t>0.12' },
  railRunIn: { url: 't=37', until: 'false', pre: 0.75, rail: 'BTWR1' },
  fastSnow: { url: 't=132', until: 'r.mode==="RIDE" && !r.crouchZone && !r.kickerRun && r.speed>18 && r.time>134' },
  prail: { url: 't=69', until: 'r.mode==="GRIND" && r.grind && r.grind.q && r.grind.q.id==="PLR2" && r.grind.t>0.12' },
  prailRunIn: { url: 't=69', until: 'false', pre: 0.9, rail: 'PLR2' },
  gAir: { url: 'map=glacier&t=238', until: 'r.mode==="AIR" && r.takeoffFrom==="LK22" && r.airTime>=0.12' },
  gRail: { url: 'map=glacier&t=250', until: 'r.mode==="GRIND" && r.grind && r.grind.q && r.grind.q.id==="LR50" && r.grind.t>0.12' },
  gSnow: { url: 'map=glacier&t=20', until: 'r.mode==="RIDE" && !r.crouchZone && r.time>21' },
  snow: { url: 't=81', until: 'r.mode==="RIDE" && !r.crouchZone && !r.kickerRun && r.speed>15 && r.time>82.5' },
};
const S = [];
const add = (name, spot, play, opts = {}) => S.push({ name, spot, play, ...opts });
const L0 = [300, 300], R0 = [640, 260];
const shot = async (h, page, name) => { await page.evaluate(() => window.__tick(1, { dt: 1 / 60, render: true })); await page.screenshot({ path: `${OUT}/${name}.png` }); };
const untilLeft = (page, left) => page.evaluate((left) => { const r = window.__game.rider; for (let n = 0; n < 600; n++) { const lv = r.mode === 'AIR' && r.landView ? r.landView() : null; if (lv && lv.left <= left) return lv.left; window.__tick(1, { dt: 1 / 120, render: false }); } return null; }, left);
const untilPeak = (page) => page.evaluate(() => { const g = window.__game; for (let n = 0; n < 600; n++) { const pk = g.bar && g.bar.circles && g.bar.circles.peak; if (pk && pk.in) return pk.u; window.__tick(1, { dt: 1 / 120, render: false }); } return null; });
const untilTrue = (page, cond, max = 600) => page.evaluate(({ cond, max }) => { const g = window.__game, r = g.rider; const f = new Function('r', 'g', `return ${cond}`); for (let n = 0; n < max; n++) { if (f(r, g)) return true; window.__tick(1, { dt: 1 / 120, render: false }); } return false; }, { cond, max });

// ---- SNOW
add('pop-tap', 'snow', async (h) => { await h.tap(...L0); await h.run(1500); });
add('pop-flick-up', 'snow', async (h) => { await h.flick(-90 - 8, { at: L0, len: 80, ms: 90 }); await h.run(1500); });
add('steer-left-right', 'snow', async (h, p) => { const a = await h.down(...L0); const x0 = await p.evaluate(() => window.__game.rider.heading); await a.glide(220, 300, 300); await h.run(500); const x1 = await p.evaluate(() => window.__game.rider.heading); await a.glide(380, 300, 300); await h.run(500); const x2 = await p.evaluate(() => window.__game.rider.heading); await a.up(); h.note = `heading ${x0.toFixed(2)} -> left ${x1.toFixed(2)} -> right ${x2.toFixed(2)}`; await h.run(300); });
add('slash', 'snow', async (h, p) => { const k0 = await p.evaluate(() => window.__game.rider.speed * 3.6); await h.flick(90 - 8, { at: L0, len: 80, ms: 80 }); await h.run(500); const k1 = await p.evaluate(() => window.__game.rider.speed * 3.6); h.note = `speed ${k0.toFixed(0)} -> ${k1.toFixed(0)} km/h`; await h.run(600); });
add('slash-brake-hold', 'snow', async (h, p) => { const k0 = await p.evaluate(() => window.__game.rider.speed * 3.6); const a = await h.down(...L0); await h.run(14); await a.flick(90 - 8, 80, 80); await h.run(1100); const k1 = await p.evaluate(() => window.__game.rider.speed * 3.6); await a.up(); h.note = `speed ${k0.toFixed(0)} -> ${k1.toFixed(0)} km/h after 1.1 s kept down`; await h.run(500); });
add('tail-manual', 'snow', async (h) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 250); await h.run(1200); await a.up(); await h.run(600); });
add('nose-manual', 'snow', async (h) => { const a = await h.down(L0[0], 230); await a.glide(L0[0], 230 - 45, 250); await h.run(1200); await a.up(); await h.run(600); });
add('butter-spin', 'snow', async (h, p) => { const a = await h.down(L0[0], 230); await a.glide(L0[0], 230 + 45, 250); await h.run(400); await a.flick(0, 80, 90); await h.run(900); await a.up(); await h.run(800); await shot(h, p, 'butter'); });
add('butter-spin-nose', 'snow', async (h) => { const a = await h.down(L0[0], 250); await a.glide(L0[0], 250 - 45, 250); await h.run(400); await a.flick(180, 80, 90); await h.run(900); await a.up(); await h.run(800); });
add('boost-double-tap', 'snow', async (h, p) => { await p.evaluate(() => { window.__game.rider.meter = 1; }); const k0 = await p.evaluate(() => window.__game.rider.speed * 3.6); await h.tap(...R0, 60); await h.run(80); await h.tap(...R0, 60); await h.run(600); const k1 = await p.evaluate(() => window.__game.rider.speed * 3.6); h.note = `speed ${k0.toFixed(0)} -> ${k1.toFixed(0)} km/h, meter ${(await p.evaluate(() => window.__game.rider.meter)).toFixed(2)}`; await h.run(900); });
add('boost-double-tap-while-steering', 'snow', async (h, p) => { await p.evaluate(() => { window.__game.rider.meter = 1; }); const a = await h.down(...L0); await a.glide(L0[0] - 30, L0[1], 150); const k0 = await p.evaluate(() => window.__game.rider.speed * 3.6); await h.tap(...R0, 60); await h.run(80); await h.tap(...R0, 60); await h.run(600); const k1 = await p.evaluate(() => window.__game.rider.speed * 3.6); await a.up(); h.note = `speed ${k0.toFixed(0)} -> ${k1.toFixed(0)} km/h, meter ${(await p.evaluate(() => window.__game.rider.meter)).toFixed(2)}`; await h.run(600); });
add('pop-second-thumb-while-steering', 'snow', async (h) => { const a = await h.down(...L0); await a.glide(L0[0] + 40, L0[1], 200); await h.run(200); await h.tap(...R0); await h.run(1200); await a.up(); await h.run(500); });
// ---- KICKER RUN
add('crouch-then-release', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 200); await h.run(500); await shot(h, p, 'crouch'); await untilTrue(p, 'r.mode==="AIR" || (r.kickerRun && r.setZone)', 400); await a.up(); await h.run(2600); });
add('crouch-held-through-lip', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 200); await untilTrue(p, 'r.mode==="AIR"', 600); await h.run(300); await a.up(); await h.run(2600); });
add('perfect-pop-gold', 'bigRunIn', async (h, p) => { const ok = await untilTrue(p, 'r.mode==="AIR" || (g.rider.popZone || r.goldZone || false)', 400); h.note = `gold flag seen: ${ok}`; await h.tap(...R0); await h.run(2600); });
add('diag-pop-spin-on-run', 'bigRunIn', async (h, p) => { await h.run(400); await h.flick(-90 + 45 - 10, { at: L0 }); await h.run(2800); });
// ---- AIR, one thumb
add('flick-then-hold-bigger', 'bigAir', async (h, p) => { const a = await h.down(...R0); await h.run(14); await a.flick(0 - 10, 72, 95); await h.run(900); await shot(h, p, 'held-spin'); await a.up(); await h.run(2600); });
add('flick-no-hold', 'bigAir', async (h) => { await h.flick(-10, { at: R0 }); await h.run(3000); });
// ---- AIR, two thumbs
add('thumb-held-from-ride-then-corner-tap', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await untilTrue(p, 'r.mode==="AIR" && r.airTime>0.45', 600); await shot(h, p, 'held-grab-before-tap'); await h.tap(780, 60); await h.run(500); await shot(h, p, 'held-grab-after-corner-tap'); await untilTrue(p, 'r.mode!=="AIR"', 800); await a.up(); await h.run(800); });
add('thumb-held-from-ride-only', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await untilTrue(p, 'r.mode!=="AIR" && r.time>21.5', 1200); await a.up(); await h.run(800); });
add('held-thumb-second-finger-flick', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await untilTrue(p, 'r.mode==="AIR" && r.airTime>0.25', 600); await h.flick(-10, { at: R0 }); await untilTrue(p, 'r.mode!=="AIR"', 1200); await a.up(); await h.run(800); });
for (const [nm, at] of [['tl', [100, 60]], ['tr', [760, 60]], ['bl', [100, 340]], ['br', [760, 340]]]) add(`corner-tap-${nm}`, 'bigAir', async (h, p) => { await h.run(500); await h.tap(...at); await h.run(400); if (nm === 'tr') await shot(h, p, 'corner-grab-mute'); await h.run(2600); });
add('corner-tap-switch-grab', 'bigAir', async (h) => { await h.run(400); await h.tap(760, 60); await h.run(500); await h.tap(100, 340); await h.run(2600); });
add('second-finger-drag-nose', 'bigAir', async (h, p) => { await h.run(400); const b = await h.down(200, 150); await h.run(200); await b.glide(200, 90, 200); await h.run(300); await shot(h, p, 'nose-grab'); await h.run(300); await b.up(); await h.run(2400); });
add('second-finger-drag-tail', 'bigAir', async (h) => { await h.run(400); const b = await h.down(640, 260); await h.run(200); await b.glide(640, 320, 200); await h.run(600); await b.up(); await h.run(2400); });
add('held-thumb-plus-drag-nose', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await untilTrue(p, 'r.mode==="AIR" && r.airTime>0.35', 600); const b = await h.down(600, 150); await h.run(200); await b.glide(600, 90, 200); await h.run(500); await b.up(); await untilTrue(p, 'r.mode!=="AIR"', 1200); await a.up(); await h.run(800); });
add('tweak-hold', 'bigAir', async (h) => { await h.run(300); const b = await h.down(640, 120); await h.run(1100); await b.up(); await h.run(2400); });
add('flick-then-corner-tap', 'bigAir', async (h) => { await h.run(250); await h.flick(180 + 9, { at: R0 }); await h.run(200); await h.tap(760, 340); await h.run(2600); });
add('held-spin-plus-corner-tap', 'bigAir', async (h) => { const a = await h.down(...R0); await h.run(14); await a.flick(180 + 9, 72, 95); await h.run(400); await h.tap(100, 60); await h.run(500); await a.up(); await h.run(2600); });
add('peak-grab-then-stomp', 'medAir', async (h, p) => { const u = await untilPeak(p); h.note = `peak window at u=${u}`; await h.tap(760, 60); await untilLeft(p, 0.08); await h.tap(420, 200, 60); await h.run(1500); await shot(h, p, 'stomp'); });
add('stomp-with-thumb-held', 'medAir', async (h, p) => { const a = await h.down(...L0); await untilLeft(p, 0.08); await h.tap(...R0, 60); await h.run(1500); await a.up(); await h.run(300); });
add('no-landing-tap', 'medAir', async (h) => { await h.run(3000); });
add('three-flick-chain', 'lastAir', async (h, p) => { await h.flick(180 + 9, { at: R0 }); await h.run(350); await h.flick(-90 - 12, { at: R0 }); await h.run(350); await h.flick(-45 - 20, { at: R0 }); await h.run(600); await shot(h, p, 'chain'); await h.run(3800); });
// ---- RAILS
add('rail-5050-then-end', 'rail', async (h) => { await h.run(3000); });
add('rail-lean-left-boardslide', 'rail', async (h, p) => { const a = await h.down(...L0); await a.glide(L0[0] - 60, L0[1], 150); await h.run(500); await shot(h, p, 'rail-boardslide'); await a.up(); await h.run(2500); });
add('rail-lean-right-lipslide', 'rail', async (h) => { const a = await h.down(...L0); await a.glide(L0[0] + 60, L0[1], 150); await h.run(600); await a.up(); await h.run(2500); });
add('rail-stance-slide-left-to-right', 'rail', async (h) => { const a = await h.down(...L0); await a.glide(L0[0] - 60, L0[1], 150); await h.run(400); await a.glide(L0[0] + 60, L0[1], 250); await h.run(400); await a.up(); await h.run(2400); });
add('rail-nose-press', 'rail', async (h, p) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] - 50, 250); await h.run(700); await shot(h, p, 'rail-nosepress'); await a.up(); await h.run(2400); });
add('rail-tail-press', 'rail', async (h) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 50, 250); await h.run(700); await a.up(); await h.run(2400); });
add('rail-switch-up', 'rail', async (h) => { await h.flick(90 - 6, { at: L0, len: 70, ms: 70 }); await h.run(500); await h.flick(90 + 6, { at: L0, len: 70, ms: 70 }); await h.run(2500); });
add('rail-pop-tap', 'rail', async (h) => { await h.run(150); await h.tap(...R0); await h.run(2600); });
add('rail-gold-perfect-pop', 'rail', async (h, p) => { const ok = await untilTrue(p, 'r.mode!=="GRIND" || !!r.railZone || !!(r.grind && r.grind.gold)', 1200); h.note = `gold seen: ${ok}`; await h.tap(...R0); await h.run(2800); });
add('rail-spin-off', 'rail', async (h) => { await h.run(150); await h.flick(-8, { at: R0 }); await h.run(2800); });
add('rail-boardslide-then-second-thumb-pop', 'rail', async (h) => { const a = await h.down(...L0); await a.glide(L0[0] - 60, L0[1], 150); await h.run(300); await h.tap(...R0); await h.run(400); await a.up(); await h.run(2400); });
add('spin-onto-rail', 'railRunIn', async (h) => { await h.flick(180 + 8, { at: R0 }); await h.run(3500); });
add('pause-resume', 'snow', async (h, p) => { await p.evaluate(() => window.__tick(1, { dt: 1 / 60, render: true })); const b = await p.$('#hud .pause'); const bb = b ? await b.boundingBox() : null; if (bb) { await h.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); } await h.run(300); await shot(h, p, 'pause-menu'); const paused = await p.evaluate(() => window.__game.paused); const t0 = await p.evaluate(() => window.__game.rider.time); await h.run(500); const t1 = await p.evaluate(() => window.__game.rider.time); const btns = await p.$$eval('#hud .paused button', (bs) => bs.map((b) => b.textContent.trim())); h.note = `pause button ${bb ? 'found' : 'missing'}; paused=${paused}; sim moved ${(t1 - t0).toFixed(2)} s while paused; buttons: ${btns.join(' / ')}`; const res = await p.$('#hud .paused button'); if (res) { const rb = await res.boundingBox(); await h.tap(rb.x + rb.width / 2, rb.y + rb.height / 2); } await h.run(300); h.note += `; after RESUME paused=${await p.evaluate(() => window.__game.paused)}`; });


const spd = (p) => p.evaluate(() => window.__game.rider.speed * 3.6);
const meas = async (h, p, fn) => { const a = await spd(p); await fn(); const b = await spd(p); await h.run(400); const c = await spd(p); await h.run(700); const d = await spd(p); return `speed ${a.toFixed(1)} -> ${b.toFixed(1)} -> +0.4s ${c.toFixed(1)} -> +1.1s ${d.toFixed(1)} km/h`; };
for (const sp of ['snow', 'fastSnow']) {
  add(`R2-coast-${sp}`, sp, async (h, p) => { h.note = await meas(h, p, async () => { await h.run(80); }); });
  add(`R2-slash-${sp}`, sp, async (h, p) => { h.note = await meas(h, p, async () => { await h.flick(90 - 8, { at: L0, len: 80, ms: 80 }); }); });
  add(`R2-brake-${sp}`, sp, async (h, p) => { let a; h.note = await meas(h, p, async () => { a = await h.down(...L0); await h.run(14); await a.flick(90 - 8, 80, 80); }); await a.up(); });
}
const LIP = 21.54;
const at = (p, t) => p.evaluate((t) => { const r = window.__game.rider; while (r.time < t - 1e-4) window.__tick(1, { dt: 1 / 120, render: false }); return r.time; }, t);
add('R2-tap-at-lip', 'bigRunIn', async (h, p) => { await at(p, LIP - 0.12); await h.tap(...R0); await h.run(2900); });
add('R2-crouch-plus-second-thumb-tap', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 150); await at(p, LIP - 0.5); await shot(h, p, 'crouch'); await at(p, LIP - 0.12); await h.tap(...R0); await h.run(400); await a.up(); await h.run(2500); });
add('R2-crouch-lift-then-tap', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 150); await at(p, LIP - 0.3); await a.up(); await at(p, LIP - 0.12); await h.tap(...R0); await h.run(2900); });
add('R2-diag-flick-on-kicker-run', 'bigRunIn', async (h, p) => { await untilTrue(p, 'r.kickerRun', 600); await at(p, LIP - 0.3); await h.flick(-90 + 45 - 10, { at: R0 }); await h.run(2900); });
add('R2-diag-flick-pop-early-run', 'bigRunIn', async (h, p) => { await untilTrue(p, 'r.kickerRun', 600); await h.flick(-90 - 45 + 10, { at: R0 }); await h.run(2900); });
add('R2-thumb-held-from-ride-only', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await untilTrue(p, 'r.time>24.4', 1200); await a.up(); await h.run(600); });
add('R2-three-same-axis-spins', 'lastAir', async (h, p) => { await h.flick(180 + 9, { at: R0 }); await h.run(350); await h.flick(180 - 9, { at: R0 }); await h.run(350); await h.flick(180 + 5, { at: R0 }); await h.run(4200); });
add('R2-three-flips', 'lastAir', async (h, p) => { await h.flick(-90 - 10, { at: R0 }); await h.run(350); await h.flick(-90 + 8, { at: R0 }); await h.run(350); await h.flick(-90 - 5, { at: R0 }); await h.run(4200); });
for (const [d, deg] of [['right', -12], ['down-right', 45 - 21], ['down', 90 + 12], ['down-left', 135 + 22], ['left', 180 + 10], ['up-left', -135 + 22], ['up', -90 - 12], ['up-right', -45 - 22]]) add(`R2-flick-${d}`, 'bigAir', async (h) => { await h.flick(deg, { at: R0 }); await h.run(2900); });
// rails: PLR2 (a real rail)
add('R3-rail-ride', 'prail', async (h) => { await h.run(2600); });
for (const [nm, dx, ms] of [['lean-left-150ms', -60, 150], ['lean-left-300ms', -60, 300], ['lean-right-300ms', 60, 300], ['lean-left-500ms', -55, 500]]) add(`R3-rail-${nm}`, 'prail', async (h, p) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0] + dx, L0[1], ms, 8); await h.run(700); if (nm === 'lean-left-300ms') await shot(h, p, 'rail-boardslide'); await h.run(200); await a.up(); await h.run(1800); });
add('R3-rail-stance-slide-L-to-R', 'prail', async (h) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0] - 55, L0[1], 400, 8); await h.run(500); await a.glide(L0[0] + 55, L0[1], 500, 10); await h.run(500); await a.up(); await h.run(1500); });
add('R3-rail-nose-press', 'prail', async (h, p) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0], L0[1] - 50, 350, 8); await h.run(700); await shot(h, p, 'rail-nosepress'); await a.up(); await h.run(1500); });
add('R3-rail-tail-press', 'prail', async (h) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0], L0[1] + 50, 350, 8); await h.run(800); await a.up(); await h.run(1500); });
add('R3-rail-diag-nose-boardslide', 'prail', async (h) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0] - 45, L0[1] - 35, 400, 8); await h.run(800); await a.up(); await h.run(1500); });
add('R3-rail-switch-up', 'prail', async (h) => { await h.run(100); await h.flick(90 - 6, { at: L0, len: 70, ms: 70 }); await h.run(700); await h.flick(90 + 6, { at: L0, len: 70, ms: 70 }); await h.run(1800); });
add('R3-rail-boardslide-then-switch-up', 'prail', async (h) => { const a = await h.down(...L0); await a.glide(L0[0] - 55, L0[1], 400, 8); await h.run(300); await h.flick(90 - 6, { at: R0, len: 70, ms: 70 }); await h.run(800); await a.up(); await h.run(1500); });
add('R3-rail-held-thumb-from-snow-lean', 'prailRunIn', async (h, p) => { const a = await h.down(...L0); await untilTrue(p, 'r.mode==="GRIND" && r.grind.t>0.15', 600); await a.glide(L0[0] - 55, L0[1], 350, 8); await h.run(800); await a.up(); await h.run(1500); });
add('R3-rail-boardslide-second-thumb-spin-off', 'prail', async (h) => { const a = await h.down(...L0); await a.glide(L0[0] - 55, L0[1], 400, 8); await h.run(400); await h.flick(-8, { at: R0 }); await h.run(400); await a.up(); await h.run(1500); });
add('R3-spin-onto-rail-right', 'prailRunIn', async (h) => { await h.flick(-8, { at: R0 }); await h.run(2500); });
// glacier
add('G-air-flick-hold', 'gAir', async (h, p) => { const a = await h.down(...R0); await h.run(14); await a.flick(-10, 72, 95); await h.run(700); await shot(h, p, 'glacier-spin'); await a.up(); await untilLeft(p, 0.08); await h.tap(420, 200, 60); await h.run(1200); });
add('G-air-corner-tap-stomp', 'gAir', async (h, p) => { await h.run(400); await h.tap(760, 60); await h.run(300); await shot(h, p, 'glacier-grab'); await untilLeft(p, 0.08); await h.tap(420, 200, 60); await h.run(1200); });
add('G-air-held-thumb-corner-tap', 'gAir', async (h, p) => { const a = await h.down(...L0); await h.run(400); await h.tap(100, 60); await untilLeft(p, 0.08); await h.tap(...R0, 60); await h.run(800); await a.up(); await h.run(400); });
add('G-rail-lean-and-gold-pop', 'gRail', async (h, p) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0] - 55, L0[1], 350, 8); await h.run(300); await shot(h, p, 'glacier-rail'); const ok = await untilTrue(p, 'r.mode!=="GRIND" || !!r.railZone', 1200); h.note = 'gold ' + ok; await h.tap(...R0); await a.up(); await h.run(2200); });
add('G-rail-nose-press', 'gRail', async (h) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0], L0[1] - 50, 350, 8); await h.run(900); await a.up(); await h.run(1500); });
add('G-snow-pop-manual-butter-slash', 'gSnow', async (h, p) => { await h.tap(...R0); await h.run(900); const a = await h.down(L0[0], 230); await a.glide(L0[0], 275, 250); await h.run(400); await a.flick(0, 80, 90); await h.run(900); await a.up(); await h.run(300); await h.flick(90 - 8, { at: L0, len: 80, ms: 80 }); await h.run(800); await shot(h, p, 'glacier-ride'); });


for (const sp of ['rail', 'prail']) {
  add(`W-${sp}-lean-fast`, sp, async (h) => { const a = await h.down(...L0); await a.glide(L0[0] - 60, L0[1], 150); await h.run(600); await a.up(); await h.run(1500); });
  add(`W-${sp}-lean-slow`, sp, async (h) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0] - 55, L0[1], 400, 8); await h.run(600); await a.up(); await h.run(1500); });
  add(`W-${sp}-tapdown`, sp, async (h) => { const a = await h.down(...L0); await h.run(600); await a.up(); await h.run(1500); });
}

add('V-crouch-hint', 'bigRunIn', async (h, p) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 150); await h.run(500); const s0 = await p.evaluate(() => ({ prep: window.__game.rider.popPrep, zone: window.__game.rider.crouchZone })); await a.up(); await h.run(300); await shot(h, p, 'crouch-hint'); h.note = JSON.stringify(s0) + ' ' + await p.evaluate(() => localStorage.getItem('junkyard-jam-hints')); await h.run(2500); });
async function stage(page, spot) {
  await page.evaluate(INSTRUMENT);
  return page.evaluate((spot) => {
    const g = window.__game, r = g.rider; g.hud.hidePrompt();
    const tick = () => window.__tick(1, { dt: 1 / 60, render: false });
    let ok = 0;
    if (spot.rail) {
      // find the moment the autopilot hops onto the rail, then rewind is impossible: record its time and reload is costly, so just stop `pre` s before (by running a copy? no): run until grind, note time
      for (let k = 0; k < 3000 && !(r.mode === 'GRIND' && r.grind && r.grind.q && r.grind.q.id === spot.rail); k++) tick();
      return { grindAt: r.time };
    }
    const f = new Function('r', 'ok', `return ${spot.until}`);
    for (let k = 0; k < 3000; k++) { if (eval(spot.until)) break; tick(); }
    g.start();
    window.__ev0 = window.__events.length; window.__trace.length = 0; window.__gest.length = 0;
    return { mode: r.mode, t: +r.time.toFixed(2), from: r.takeoffFrom, kmh: Math.round(r.speed * 3.6), kickerRun: r.kickerRun, crouchZone: r.crouchZone };
  }, spot);
}

const srv = await serve(); const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch();
const results = [];
for (const sc of S) {
  if (only && !only.some((n) => sc.name.startsWith(n))) continue;
  const ctx = await browser.newContext({ viewport: { width: W, height: HH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch {} });
  let spot = SP[sc.spot];
  if (spot.rail) {
    // find the grind time first, then reload and stop `pre` s before it
    await page.goto(`${origin}/?line=main&${spot.url}&tricks=0&drive=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
    const s0 = await stage(page, spot);
    spot = { url: spot.url, until: `r.time >= ${s0.grindAt - spot.pre}` };
  }
  await page.goto(`${origin}/?line=main&${spot.url}&tricks=0&drive=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
  const cdp = await ctx.newCDPSession(page); const h = hands(page, cdp);
  const staged = await stage(page, spot);
  try { await sc.play(h, page); } catch (e) { errs.push('script: ' + e.message); }
  await h.liftAll();
  const r = await collect(page);
  const ev = r.events.filter((e) => !['lane', 'flow', 'brush', 'pump', 'style', 'link', 'spray', 'wobble', 'scrap', 'diamond', 'graze', 'graze-end', 'mult-up', 'grade', 'walls', 'entry', 'under', 'over', 'trick-done'].includes(e.type));
  const huds = [...new Set(r.trace.flatMap((s) => s.hud))];
  const line = { name: sc.name, staged, note: h.note || '', gestures: r.gestures.filter((g) => g.type !== 'down' && g.type !== 'up').map((g) => `${g.type}${g.dir ? ':' + g.dir : ''}#${g.id}@${g.mode}`), events: ev, hud: huds, errs };
  results.push({ ...line, trace: r.trace });
  console.log(`\n=== ${sc.name}  staged ${JSON.stringify(staged)}\n note: ${line.note}\n gestures: ${line.gestures.join(' ')}\n events: ${ev.map((e) => JSON.stringify(e)).join('\n   ')}\n hud: ${huds.join(' | ')}${errs.length ? '\n ERRORS: ' + errs.join(' | ') : ''}`);
  await ctx.close();
}
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
await browser.close(); srv.close();
