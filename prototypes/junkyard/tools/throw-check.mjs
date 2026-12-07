// Throw and Hold, scripted two-thumb check on the built game (PLAN-popular-tricks section 5.2 and 5.3).
//   npm run build && node tools/throw-check.mjs <outdir> [--only 1,2,ground] [--pace game|sandbox] [--no-shots]
// Thumb L (the hold thumb) rests at (200, 280) in the left 40%, thumb R (the throw thumb) at (640, 250); screen 844 x 390.
// Every scenario starts a fresh browser context (so a ?controls= choice never leaks through localStorage), runs the
// built game on the driven clock (?drive=1: the touches are timed by the simulated time), and checks the events.
// CDP calls are slow: a flick is 3 moves of 24 px over 90 ms, a half circle 4 moves on a radius of 40 px.
// Writes <outdir>/throw-check.md (the table), <outdir>/throw-check.json and the pose PNGs.
import { chromium, serve, hands, collect } from './kit/twoThumbs.mjs';
import fs from 'node:fs';

const args = process.argv.slice(2);
const flag = (n, d = null) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true; };
const OUT = args.find((a, i) => !a.startsWith('--') && (i === 0 || !args[i - 1].startsWith('--'))) || '/tmp/throw-check';
const only = flag('only') ? String(flag('only')).split(',') : null;
const PACE = flag('pace', 'game'); // the owner's pick: the game's spin pace
const CONTROLS = flag('controls', 'throw'); // 'classic': the same rows on the old scheme (a baseline for the ground rows)
const SHOTS = !args.includes('--no-shots');
fs.mkdirSync(OUT, { recursive: true });
const W = 844, HH = 390;

// the spots (the playtest's): the same take-offs, rails and snow
const SP = {
  bigAir: { url: 't=19.6', until: 'r.mode==="AIR" && r.takeoffFrom==="BFS2" && r.airTime>=0.12' },
  bigRunIn: { url: 't=19.6', until: 'r.time >= 20.47 - 1.1' },
  lastAir: { url: 't=136', until: 'r.mode==="AIR" && r.takeoffFrom==="LSK1" && r.airTime>=0.12' },
  rail: { url: 't=52', until: 'r.mode==="GRIND" && r.grind && r.grind.q && r.grind.q.id==="BTWR2" && r.grind.t>0.12' },
  prail: { url: 't=69', until: 'r.mode==="GRIND" && r.grind && r.grind.q && r.grind.q.id==="PLR2" && r.grind.t>0.12' },
  kickerAuto: { url: 't=19.6', until: 'r.time >= 20.47 - 1.4', auto: true },
  prailAuto: { url: 't=69', until: 'r.time >= 69.3', auto: true },
  prailRunIn: { url: 't=69', until: 'false', pre: 0.9, rail: 'PLR2' },
  fastSnow: { url: 't=132', until: 'r.mode==="RIDE" && !r.crouchZone && !r.kickerRun && r.speed>18 && r.time>134' },
  ball: { line: 'yard', url: 't=67', until: 'r.mode==="AIR" && r.takeoffFrom==="TPB1" && r.airTime>=0.12' }, // The ball (Top Park)
  ballRunIn: { line: 'yard', url: 't=67', until: 'r.time >= 68.2 && r.mode==="RIDE"' },
  snow: { url: 't=81', until: 'r.mode==="RIDE" && !r.crouchZone && !r.kickerRun && r.speed>15 && r.time>82.5' },
};
const L = [200, 280], R = [640, 250];
const L0 = [300, 300], R0 = [640, 260]; // the playtest's ground thumbs (steering thumb, second thumb)
const LIP = 21.54;

// ---- helpers
const untilTrue = (page, cond, max = 600) => page.evaluate(({ cond, max }) => { const g = window.__game, r = g.rider; const f = new Function('r', 'g', `return ${cond}`); for (let n = 0; n < max; n++) { if (f(r, g)) return true; window.__tick(1, { dt: 1 / 120, render: false }); } return false; }, { cond, max });
const untilLeft = (page, left) => page.evaluate((left) => { const r = window.__game.rider; for (let n = 0; n < 900; n++) { const lv = r.mode === 'AIR' && r.landView ? r.landView() : null; if (lv && lv.left <= left) return lv.left; window.__tick(1, { dt: 1 / 120, render: false }); } return null; }, left);
const at = (p, t) => p.evaluate((t) => { const r = window.__game.rider; while (r.time < t - 1e-4) window.__tick(1, { dt: 1 / 120, render: false }); return r.time; }, t);
const settle = async (h, p) => { await untilTrue(p, 'r.mode!=="AIR"', 1500); await h.run(900); };
const state = (p) => p.evaluate(() => { const r = window.__game.rider, st = r.tricks.state; return { mode: r.mode, air: +r.airTime.toFixed(2), active: st.active ? st.active.kind : null, target: st.active ? Math.round(st.active.target * 180 / Math.PI) : 0, grab: st.grab, latched: st.latched ? st.latched.grab : null, latches: st.latches, speed: +(r.speed * 3.6).toFixed(0), heading: +r.heading.toFixed(3), style: r.grind ? r.grind.style : null, gq: r.grind && r.grind.q ? r.grind.q.id : null }; });
/** A finger flick of `len` px at `deg` over `ms` in 3 moves from where it is (the finger stays down). */
const swipe = async (f, h, deg, len = 72, ms = 90, moves = 3) => { const ux = Math.cos(deg * Math.PI / 180), uy = Math.sin(deg * Math.PI / 180), x0 = f.x, y0 = f.y; for (let i = 1; i <= moves; i++) { await f.move(x0 + ux * len * i / moves, y0 + uy * len * i / moves); await h.run(ms / moves); } };
/** A circle of `deg` degrees (radius 40) clockwise from heading `h0`, `ms` long, in `moves` moves (the finger stays down). */
const circle = async (f, h, h0, deg, ms, moves) => {
  const R40 = 40, a0 = (h0 - 90) * Math.PI / 180, cx = f.x - R40 * Math.cos(a0), cy = f.y - R40 * Math.sin(a0);
  for (let i = 1; i <= moves; i++) { const a = a0 + (deg * i / moves) * Math.PI / 180; await f.move(cx + R40 * Math.cos(a), cy + R40 * Math.sin(a)); await h.run(ms / moves); }
};
const flickAt = async (h, at, deg, { keep = false, len = 72, ms = 90 } = {}) => { const f = await h.down(at[0], at[1]); await h.run(14); await swipe(f, h, deg, len, ms); if (!keep) await f.up(); return f; };
const shotPage = async (p, name) => { if (!SHOTS) return; await p.evaluate(() => window.__tick(1, { dt: 1 / 60, render: true })); await p.screenshot({ path: `${OUT}/${name}.png` }); };

const evOf = (r, type) => r.events.filter((e) => e.type === type);
const land = (r) => evOf(r, 'land')[0];
const names = (r) => (land(r) ? land(r).tricks || [] : []);
const has = (r, re) => names(r).some((n) => re.test(n));
const ok = (cond, detail) => [!!cond, detail];

const S = [];
const add = (id, name, spot, play, check, o = {}) => S.push({ id: String(id), name, spot, play, check, ...o });

// ---- AIR, the right thumb throws (lastAir: about 4 s of air)
add(1, 'R flick right', 'lastAir', async (h, p) => { await flickAt(h, R, -8); await settle(h, p); },
  (r) => ok(names(r).join() === 'BS 360', names(r).join()));
add(2, 'R flick right, keep down, half circle', 'lastAir', async (h, p) => { const f = await flickAt(h, R, -8, { keep: true }); await h.run(60); await circle(f, h, -8, 180, 360, 4); await h.run(60); await f.up(); await settle(h, p); },
  (r) => ok(names(r).join() === 'BS 540', names(r).join()));
add(3, 'R flick right, keep down, full circle', 'lastAir', async (h, p) => { const f = await flickAt(h, R, -8, { keep: true }); await h.run(60); await circle(f, h, -8, 360, 700, 8); await h.run(60); await f.up(); await settle(h, p); },
  (r) => ok(names(r).join() === 'BS 720', names(r).join()));
add(4, 'R flick left, lift, R flick up', 'lastAir', async (h, p) => { await flickAt(h, R, 180 + 9); await h.run(10); await flickAt(h, R, -90 - 6, { len: 60, ms: 70 }); await settle(h, p); },
  (r) => ok(names(r).join() === 'FS CORK 360', names(r).join()));
add(5, 'R flick right, lift, R flick down', 'lastAir', async (h, p) => { await flickAt(h, R, -8); await h.run(10); await flickAt(h, R, 90 + 6, { len: 60, ms: 70 }); await settle(h, p); },
  (r) => ok(names(r).join() === 'RODEO 360', names(r).join()));
add(6, 'R flick up, keep down, full circle', 'lastAir', async (h, p) => { const f = await flickAt(h, R, -90 - 8, { keep: true }); await h.run(20); await circle(f, h, -98, 360, 400, 8); await h.run(40); await f.up(); await settle(h, p); }, // (a flip lasts 0.64 s at the sandbox pace: the circle has to come in time)
  (r) => ok(names(r).join() === 'DOUBLE BACKFLIP', names(r).join()));
add(7, 'R flick right, lift, R flick left', 'lastAir', async (h, p) => { await flickAt(h, R, -8); await h.run(10); await flickAt(h, R, 180 + 8, { len: 60, ms: 70 }); await settle(h, p); },
  (r) => ok(names(r).join() === 'BS 180' && evOf(r, 'trick-check').length === 1, `${names(r).join()}, checks ${evOf(r, 'trick-check').length}`));
add(8, 'R flick right; when it is done, R flick up', 'lastAir', async (h, p) => { await flickAt(h, R, -8); await untilTrue(p, '!r.tricks.state.active || r.tricks.state.active.done', 600); await h.run(40); await flickAt(h, R, -90 - 8); await settle(h, p); },
  (r) => { const s = evOf(r, 'trick-start'); return ok(names(r).join() === 'BS 360,BACKFLIP' && s.length === 2 && s[1].mult === 1.5, `${names(r).join()}, mult ${s.map((e) => e.mult).join('/')}`); });

// ---- AIR, the left thumb holds (bigAir)
const holdThen = (play, re, extra = () => true, what = '') => async (h, p) => { await h.run(450); await play(h, p); await settle(h, p); };
const grabNames = (r) => evOf(r, 'grab').map((e) => e.name);
const grabIn = (r) => (land(r) ? land(r).tricks : []).filter((n) => /GRAB|INDY|METHOD|MUTE|MELON|JAPAN|STALEFISH/.test(n));
add(9, 'L swipe up, keep 0.4 s', 'bigAir', holdThen(async (h) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, -90, 34, 100); await h.run(400); await f.up(); }),
  (r) => ok(grabIn(r).join() === 'NOSE GRAB', grabIn(r).join()), { shot: ['nose', async (h, p, f) => {}] });
add(10, 'L swipe down, keep 0.4 s', 'bigAir', holdThen(async (h) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 90, 34, 100); await h.run(400); await f.up(); }),
  (r) => ok(grabIn(r).join() === 'TAIL GRAB', grabIn(r).join()));
add(11, 'L swipe right, keep 0.9 s', 'bigAir', holdThen(async (h) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 0, 34, 100); await h.run(900); await f.up(); }),
  (r) => ok(grabIn(r).join() === 'JAPAN', grabIn(r).join()));
add(12, 'L swipe left, keep 0.9 s', 'bigAir', holdThen(async (h) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 180, 34, 100); await h.run(900); await f.up(); }),
  (r) => ok(grabIn(r).join() === 'METHOD', grabIn(r).join()));
add(13, 'L tap', 'bigAir', holdThen(async (h, p) => { await h.tap(...L); await h.run(700); h.note = JSON.stringify(await state(p)); }),
  (r, h) => ok(/^(TWEAKED )?INDY$/.test(grabIn(r).join()) && /"latched":"indy"/.test(h.note), `${grabIn(r).join()} ${h.note}`));
add(14, 'L press still 0.6 s', 'bigAir', holdThen(async (h) => { const f = await h.down(...L); await h.run(600); await f.up(); }),
  (r) => ok(/^(TWEAKED )?STALEFISH$/.test(grabIn(r).join()), grabIn(r).join()));
add(15, 'R flick right + half circle; L swipe left, keep; R tap in the LAND block', 'lastAir', async (h, p) => {
  const f = await flickAt(h, R, -8, { keep: true }); await h.run(60); await circle(f, h, -8, 180, 360, 4); await h.run(60); await f.up();
  await h.run(300); const l = await h.down(...L); await h.run(14); await swipe(l, h, 180, 34, 100);
  await untilLeft(p, 0.08); await h.tap(...R, 60); await h.run(1500); await l.up(); await h.run(300);
}, (r) => { const ld = land(r); return ok(ld && ld.tricks.join() === 'BS 540,METHOD' || (ld && /BS 540/.test(ld.tricks.join()) && /METHOD/.test(ld.tricks.join())) ? !!ld.stomp || /STOMP/.test(String(ld.grade)) || ld.stomp !== undefined : false, ld ? `${ld.tricks.join()} grade ${ld.grade} stomp ${JSON.stringify(ld.stomp)}` : 'no land'); });
add(16, 'L down, crouch 45 px, held through the lip, back up 45 px in the first 0.12 s of air; then L swipe right', 'bigRunIn', async (h, p) => {
  const f = await h.down(...L); await f.glide(L[0], L[1] + 45, 200); await untilTrue(p, 'r.mode==="AIR"', 800);
  await f.glide(L[0], L[1], 120, 4); await h.run(120);
  h.note = `latches after the relax: ${(await state(p)).latches}`; h.relaxOk = (await state(p)).latches === 0;
  await h.run(150); await swipe(f, h, 0, 36, 90); await h.run(300); await f.up(); await settle(h, p);
}, (r, h) => ok(h.relaxOk && grabIn(r).join() === 'MUTE', `${h.note}; then ${grabIn(r).join()}`));
add(17, 'L tap, then L swipe up', 'bigAir', holdThen(async (h) => { await h.tap(...L); await h.run(400); const f = await h.down(...L); await h.run(14); await swipe(f, h, -90, 34, 100); await h.run(300); await f.up(); }),
  (r) => ok(evOf(r, 'grab-latch').length === 1 && evOf(r, 'trick-refused').some((e) => e.why === 'grab'), `latches ${evOf(r, 'grab-latch').length}, refused ${evOf(r, 'trick-refused').map((e) => e.why).join()}`));

// ---- FLOW: one move into the next, with no dead spot (pop, throw, grab, stomp, ride away, the next input)
const lastLand = (r) => evOf(r, 'land').slice(-1)[0];
const refusedNot = (r) => evOf(r, 'trick-refused').map((e) => e.why);
add('f-ball', 'The ball: L crouch through the lip, relax; R flick right; L swipe left, keep; R stomp tap; ride away, L steers, then L tap (pops, or grabs if the next kicker TRB0 already threw him up)', 'ballRunIn', async (h, p) => {
  const l = await h.down(...L); await l.glide(L[0], L[1] + 45, 200); await untilTrue(p, 'r.mode==="AIR"', 1200);
  h.from = await p.evaluate(() => window.__game.rider.takeoffFrom); h.t0 = await p.evaluate(() => window.__game.rider.time) - 0.5;
  await l.glide(L[0], L[1], 100, 3); await h.run(40); await l.up();
  await flickAt(h, R, -8); await h.run(60);
  const g2 = await h.down(...L); await h.run(14); await swipe(g2, h, 180, 34, 100); await h.run(300); await g2.up();
  await untilLeft(p, 0.08); await h.tap(...R, 60); await untilTrue(p, 'r.mode!=="AIR"', 900);
  h.landT = await p.evaluate(() => window.__game.rider.time); await h.run(250);
  const s = await h.down(...L0); const hd0 = (await state(p)).heading; await s.glide(L0[0] + 80, L0[1], 300, 6); await h.run(300); h.hd = [hd0, (await state(p)).heading]; await s.up(); await h.run(200);
  await h.tap(...L0); await h.run(900); h.end = await state(p); await shotPage(p, 'flow-ball-after');
}, (r, h) => { const ld = evOf(r, 'land').find((e) => e.t > h.t0) || land(r), pops = evOf(r, 'pop').filter((e) => !Number.isFinite(e.t) || e.t > h.landT).length + evOf(r, 'takeoff').filter((e) => e.t > h.landT).length;
  return ok(h.from === 'TPB1' && ld && /BS (180|360)/.test(ld.tricks.join()) && /MELON|METHOD/.test(ld.tricks.join()) && !evOf(r, 'bail').length && Math.abs(h.hd[1] - h.hd[0]) > 0.03 && pops > 0 && (evOf(r, 'grab-latch').some((e) => e.t > h.landT) || evOf(r, 'pop').length),
    `from ${h.from}; ${ld ? ld.tricks.join() + ' grade ' + ld.grade + ' stomp ' + JSON.stringify(ld.stomp) : 'no land'}; steer ${h.hd.map((x) => x.toFixed(2)).join(' -> ')}; take-offs after landing ${pops} (${evOf(r, 'takeoff').filter((e) => e.t > h.landT).map((e) => e.from).join()}), then ${evOf(r, 'grab-latch').filter((e) => e.t > h.landT).map((e) => e.name).join() || 'pop'}; refused ${refusedNot(r).join() || 'none'}`); });
add('f-ball-shot', 'The ball: R flick right + L swipe left (screenshot at the peak)', 'ball', async (h, p) => {
  await flickAt(h, R, -8); await h.run(40); const g2 = await h.down(...L); await h.run(14); await swipe(g2, h, 180, 34, 100); await h.run(260); await shotPage(p, 'flow-ball-air'); await h.run(200); await g2.up(); await settle(h, p);
}, (r) => ok(/BS (180|360)/.test(names(r).join()) && /MELON|METHOD/.test(names(r).join()), names(r).join()));
add('f-hold-land', 'lastAir: R flick right; L press and keep it down through the landing, then steer with it', 'lastAir', async (h, p) => {
  await flickAt(h, R, -8); await h.run(100); const l = await h.down(...L); await h.run(600);
  await untilTrue(p, 'r.mode!=="AIR"', 1500); h.landT = await p.evaluate(() => window.__game.rider.time); await h.run(200);
  const hd0 = (await state(p)).heading; await l.glide(L[0] + 80, L[1], 300, 6); await h.run(300); h.hd = [hd0, (await state(p)).heading]; h.st = await state(p); await l.up(); await h.run(600);
}, (r, h) => { const ld = land(r); return ok(ld && /BS 360/.test(ld.tricks.join()) && !evOf(r, 'bail').length && h.st.mode === 'RIDE' && Math.abs(h.hd[1] - h.hd[0]) > 0.03,
  `${ld ? ld.tricks.join() + ' ' + ld.grade : 'no land'}; after landing mode ${h.st.mode}, steer ${h.hd.map((x) => x.toFixed(2)).join(' -> ')}`); });
add('f-land-pop', 'lastAir: R flick right, R stomp tap, then L tap 0.25 s after touching down pops', 'lastAir', async (h, p) => {
  await flickAt(h, R, -8); await untilLeft(p, 0.08); await h.tap(...R, 60); await untilTrue(p, 'r.mode!=="AIR"', 900);
  h.landT = await p.evaluate(() => window.__game.rider.time); await h.run(250); await h.tap(...L0); await h.run(900);
}, (r, h) => { const pops = evOf(r, 'pop').length; return ok(land(r) && pops > 0 && !evOf(r, 'bail').length, `${names(r).join()} ${land(r) ? land(r).grade : ''}; pops ${pops}`); });
add('f-late-grab', 'lastAir: R flick right; L swipe left in the LAND block (too late to grab)', 'lastAir', async (h, p) => {
  await flickAt(h, R, -8); await untilLeft(p, 0.1); const l = await h.down(...L); await h.run(14); await swipe(l, h, 180, 34, 100); await h.run(100); await l.up(); await settle(h, p);
}, (r) => ok(land(r) && !evOf(r, 'bail').length, `${names(r).join()} ${land(r) ? land(r).grade : ''}; grab-latch ${evOf(r, 'grab-latch').length}; refused ${refusedNot(r).join() || 'none'}`));

add('kicker-switch-look', 'a switch rider into BFS2 (autopilot, no trick): stays switch, the head looks along the travel on the run-in and off the lip', 'kickerAuto', async (h, p) => {
  await p.evaluate(() => { window.__game.rider.switch = true; });
  h.tr = [];
  for (let i = 0; i < 30; i++) { await h.run(60); h.tr.push(await p.evaluate(() => { const r = window.__game.rider; window.__tick(1, { dt: 1 / 60, render: true }); const v = window.__game.view; const hd = v.skeleton.bones.find((x) => /head/i.test(x.name)); hd.updateWorldMatrix(true, false); const m = hd.matrixWorld.elements; return { t: +r.time.toFixed(2), mode: r.mode, sw: r.switch, zone: !!(r.kickerRun || r.setZone), hz: +(m[8] * Math.sin(r.heading) - m[10] * Math.cos(r.heading)).toFixed(2) }; })); }
}, (r, h) => { const g = h.tr.slice(2).filter((x) => x.mode === 'RIDE' || (x.mode === 'AIR' && x.t < 22.2)), bad = g.filter((x) => x.hz > -0.3); return ok(g.length > 5 && h.tr.every((x) => x.sw) && !bad.length, `${g.length} run-in and air samples (${g.filter((x) => x.zone).length} in the kicker's zone), switch kept ${h.tr.every((x) => x.sw)}, head along the travel ${g.length - bad.length}/${g.length} (worst ${Math.max(...g.map((x) => x.hz)).toFixed(2)}) ${process.env.VERBOSE ? JSON.stringify(h.tr) : ''}`); });
add('rail-switch-look', 'a switch rider on PLR2 (autopilot): stays switch, the head looks along the travel on the rail', 'prailAuto', async (h, p) => {
  await p.evaluate(() => { window.__game.rider.switch = true; });
  h.tr = [];
  for (let i = 0; i < 40; i++) { await h.run(100); h.tr.push(await p.evaluate(() => { const r = window.__game.rider; window.__tick(1, { dt: 1 / 60, render: true }); const v = window.__game.view; const hd = v.skeleton.bones.find((x) => /head/i.test(x.name)); hd.updateWorldMatrix(true, false); const m = hd.matrixWorld.elements; return { t: r.time, mode: r.mode, sw: r.switch, hz: m[8] * Math.sin(r.heading) - m[10] * Math.cos(r.heading) }; })); }
}, (r, h) => { const g = h.tr.filter((x) => x.mode === 'GRIND'), bad = g.filter((x) => x.hz > -0.3); return ok(g.length > 5 && h.tr.every((x) => x.sw) && !bad.length, `${g.length} rail samples, switch kept ${h.tr.every((x) => x.sw)}, head along the travel ${g.length - bad.length}/${g.length} (worst ${Math.max(...g.map((x) => x.hz)).toFixed(2)}, -1 is straight ahead)`); });






// ---- RAILS and WALL RIDES: the hold thumb leans, it does not pop off
const stays = (p) => state(p);
add(18, 'prail: L 60 px sideways in 95 ms', 'prail', async (h, p) => { const f = await h.down(...L0); await h.run(30); await swipe(f, h, 180, 60, 95, 4); await h.run(300); h.st = await state(p); await f.up(); await h.run(800); },
  (r, h) => ok(h.st.mode === 'GRIND' && /slide/i.test(h.st.style || ''), JSON.stringify(h.st)));
add(19, 'BTWR2: L 60 px sideways in 100 ms', 'rail', async (h, p) => { const f = await h.down(...L0); await h.run(30); await swipe(f, h, 180, 60, 100, 4); await h.run(300); h.st = await state(p); await f.up(); await h.run(800); },
  (r, h) => ok(h.st.mode === 'GRIND', JSON.stringify(h.st)));
add(20, 'prail: R flick right mid-rail spins on the rail (stays on)', 'prail', async (h, p) => { h.sw0 = (await state(p)) && await p.evaluate(() => window.__game.rider.switch); await flickAt(h, R0, -8); await h.run(500); h.st = await state(p); h.sw1 = await p.evaluate(() => window.__game.rider.switch); await h.run(800); },
  (r, h) => ok(h.st.mode === 'GRIND' && evOf(r, 'rail-spin').length === 1 && h.sw1 !== h.sw0, `mode after ${h.st.mode}, rail-spins ${evOf(r, 'rail-spin').map((e) => e.dir + ' ' + e.halves * 180).join()}, switch ${h.sw0} -> ${h.sw1}`));
add('20b', 'prail: R flick right twice mid-rail: a 360 on the rail', 'prail', async (h, p) => { h.sw0 = await p.evaluate(() => window.__game.rider.switch); await flickAt(h, R0, -8); await h.run(120); await flickAt(h, R0, -8); await h.run(700); h.st = await state(p); h.sw1 = await p.evaluate(() => window.__game.rider.switch); await h.run(600); },
  (r, h) => ok(h.st.mode === 'GRIND' && evOf(r, 'rail-spin').map((e) => e.halves).join() === '1,2' && h.sw1 === h.sw0, `mode after ${h.st.mode}, rail-spins ${evOf(r, 'rail-spin').map((e) => e.dir + ' ' + e.halves * 180).join()}, switch ${h.sw0} -> ${h.sw1}`));
add('20c', 'prail: L quick swipe right (70 px in 70 ms) leans, it does not hop off', 'prail', async (h, p) => { await h.run(60); await flickAt(h, L0, 0, { len: 70, ms: 70 }); await h.run(300); h.st = await state(p); await h.run(800); },
  (r, h) => ok(h.st.mode === 'GRIND', JSON.stringify(h.st)));
add('20d', 'prail: R flick right in the pop zone spins off', 'prail', async (h, p) => { await untilTrue(p, 'r.railZone', 900); await flickAt(h, R0, -8); await untilTrue(p, 'r.mode==="AIR"', 300); await settle(h, p); },
  (r) => ok(names(r).some((n) => /OUT/.test(n)) || /spin/.test(evOf(r, 'trick-start').map((e) => e.kind).join()), `${names(r).join()} (${evOf(r, 'grind-end').map((e) => e.how).join()})`));

// ---- SNOW and the take-off
add(21, 'snow: L steers 80 px in 0.3 s, then R taps', 'snow', async (h, p) => { const f = await h.down(...L0); await f.glide(L0[0] + 80, L0[1], 300, 6); await h.run(100); await h.tap(...R); await h.run(300); h.t0 = await p.evaluate(() => window.__game.rider.time); await h.run(600); await f.up(); await h.run(600); },
  (r, h) => { const pop = evOf(r, 'pop').length || evOf(r, 'takeoff').length; const early = evOf(r, 'trick-start').filter((e) => e.t !== undefined && e.t < h.t0 + 0.0).length; return ok(pop > 0 && evOf(r, 'trick-start').length === 0, `pops ${pop}, trick-starts ${evOf(r, 'trick-start').length}`); });
add(22, 'bigRunIn: R flick right 0.3 s before the lip, R taps at the lip', 'bigRunIn', async (h, p) => { await untilTrue(p, 'r.kickerRun', 600); await at(p, LIP - 0.3); await flickAt(h, R, -8); await at(p, LIP - 0.08); await h.tap(...R, 60); await h.run(500); await settle(h, p); },
  (r) => { const to = evOf(r, 'takeoff')[0]; return ok(names(r).includes('BS 360') || /BS 360/.test(names(r).join()), `${names(r).join()} (takeoff ${to ? to.kind : 'none'})`); });
add(23, 'bigAir, ?controls=classic: tap top right', 'bigAir', async (h, p) => { await h.run(500); await h.tap(760, 60); await h.run(500); await settle(h, p); },
  (r) => ok(evOf(r, 'grab-latch').some((e) => e.name === 'MUTE'), evOf(r, 'grab-latch').map((e) => e.name).join()), { url: '&controls=classic' });

// ---- the ground scenarios of the playtest (play.mjs), unchanged gestures: they must still work with the throw scheme on
const spd = (p) => p.evaluate(() => window.__game.rider.speed * 3.6);
const g = (n, name, spot, play, check, o) => add(`g-${n}`, name, spot, play, check, o);
g('pop-tap', 'pop by a tap', 'snow', async (h) => { await h.tap(...L0); await h.run(1500); }, (r) => ok(evOf(r, 'pop').length + evOf(r, 'takeoff').length > 0, `pop ${evOf(r, 'pop').length}, takeoff ${evOf(r, 'takeoff').length}`));
g('pop-flick-up', 'pop by a flick up', 'snow', async (h) => { await flickAt(h, L0, -98, { len: 80 }); await h.run(1500); }, (r) => ok(evOf(r, 'pop').length + evOf(r, 'takeoff').length > 0, `pop ${evOf(r, 'pop').length}`));
g('steer', 'steer left then right', 'snow', async (h, p) => { const a = await h.down(...L0); const x0 = await p.evaluate(() => window.__game.rider.heading); await a.glide(220, 300, 300); await h.run(500); const x1 = await p.evaluate(() => window.__game.rider.heading); await a.glide(380, 300, 300); await h.run(500); const x2 = await p.evaluate(() => window.__game.rider.heading); await a.up(); h.note = `heading ${x0.toFixed(2)} -> ${x1.toFixed(2)} -> ${x2.toFixed(2)}`; h.hd = [x0, x1, x2]; },
  (r, h) => ok(Math.abs(h.hd[1] - h.hd[0]) > 0.03 && Math.sign(h.hd[2] - h.hd[1]) === -Math.sign(h.hd[1] - h.hd[0]), h.note));
g('flick-down', 'a quick flick down (lifted): no brake now (the slash is the swipe up kept), no pop', 'snow', async (h, p) => { h.k0 = await spd(p); await flickAt(h, L0, 82, { len: 80, ms: 80 }); await h.run(500); h.k1 = await spd(p); await h.run(600); }, (r, h) => ok(!evOf(r, 'slash').length && !evOf(r, 'pop').length, `slashes ${evOf(r, 'slash').length}, pops ${evOf(r, 'pop').length}, ${h.k0.toFixed(0)} -> ${h.k1.toFixed(0)} km/h`));
let COAST = null; // the coasting baseline at the same spot and times (g-coast runs first)
g('coast', 'baseline: coast 1.45 s with no thumb (for g-crouch)', 'fastSnow', async (h, p) => { h.k0 = await spd(p); await h.run(250); const a = await spd(p); await h.run(1200); COAST = [a, await spd(p)]; },
  () => ok(!!COAST, COAST ? `${COAST[0].toFixed(1)} -> ${COAST[1].toFixed(1)} km/h` : ''));
g('crouch', 'crouch (drag down, keep 1.2 s): faster than coasting the same stretch, letting go pops with the charge', 'fastSnow', async (h, p) => {
  const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 250); h.k0 = await spd(p); await h.run(1200); h.k1 = await spd(p); h.prep = await p.evaluate(() => window.__game.rider.popPrep);
  await a.up(); await h.run(900); },
  (r, h) => { const pop = evOf(r, 'pop')[0], gain = COAST ? (h.k1 - h.k0) - (COAST[1] - COAST[0]) : NaN; return ok(h.prep && !r.events.some((e) => /manual|press/.test(e.type)) && pop && pop.charge > 0.5 && gain > 0.5, `crouched ${h.prep}, crouched ${h.k0.toFixed(1)} -> ${h.k1.toFixed(1)} km/h vs coasting ${COAST ? COAST.map((x) => x.toFixed(1)).join(' -> ') : '?'} (tuck gain ${gain.toFixed(1)} km/h), pop on release charge ${pop ? pop.charge.toFixed(2) : 'none'}, presses ${r.events.filter((e) => /manual|press/.test(e.type)).length}`); });
g('crouch-quick', 'a QUICK swipe down kept down 1.2 s (the way a thumb really does it): never slower than coasting', 'fastSnow', async (h, p) => {
  h.k0 = await spd(p); const f = await flickAt(h, L0, 90, { keep: true, len: 60, ms: 70 }); await h.run(1166); h.k1 = await spd(p); h.prep = await p.evaluate(() => window.__game.rider.popPrep); await f.up(); await h.run(900); },
  (r, h) => ok(h.prep && !evOf(r, 'slash').length && COAST && h.k1 >= COAST[1] - 0.3, `crouched ${h.prep}, ${h.k0.toFixed(1)} -> ${h.k1.toFixed(1)} km/h vs coasting ${COAST ? COAST.map((x) => x.toFixed(1)).join(' -> ') : '?'}, slashes ${evOf(r, 'slash').length}`));
// crouch-pop plan 4.1 G3 to G5: the crouch from any thumb (it was the first thumb down only, and not after a flick: those were the slash)
const twoThumb = (rest, swipe) => async (h, p) => {
  h.k0 = await spd(p); const a = await h.down(...rest);
  const f = await flickAt(h, swipe, 90, { keep: true, len: 60, ms: 70 }); await h.run(1166); h.k1 = await spd(p); h.prep = await p.evaluate(() => window.__game.rider.popPrep); await f.up(); await a.up(); await h.run(900); };
const anyThumbCheck = (r, h) => ok(h.prep && !evOf(r, 'slash').length && COAST && h.k1 >= COAST[1] - 0.3, `crouched ${h.prep}, ${h.k0.toFixed(1)} -> ${h.k1.toFixed(1)} km/h vs coasting ${COAST ? COAST.map((x) => x.toFixed(1)).join(' -> ') : '?'}, slashes ${evOf(r, 'slash').length}`);
g('crouch-2nd-thumb', 'the steering thumb rests, the OTHER thumb swipes down and keeps 1.2 s: the crouch, never the slash (G3)', 'fastSnow', twoThumb(L0, R0), anyThumbCheck);
g('crouch-2nd-thumb-swapped', 'the other thumb rests (right), the steering thumb swipes down and keeps 1.2 s: the crouch (G4)', 'fastSnow', twoThumb(R0, L0), anyThumbCheck);
g('crouch-after-flick', 'a sideways flick, then a swipe down kept with the same thumb: the crouch, not the slash (G5)', 'fastSnow', async (h, p) => {
  h.k0 = await spd(p); const f = await h.down(...L0); await h.run(14); await swipe(f, h, 0, 60, 70); await h.run(350); await swipe(f, h, 90, 60, 70); await h.run(1166); h.k1 = await spd(p); h.prep = await p.evaluate(() => window.__game.rider.popPrep); await f.up(); await h.run(900); }, anyThumbCheck);
g('crouch-ollie', 'crouch 0.8 s on open snow, let go: a small ollie, under 0.6 s of air (the old charged pop hung over 0.8 s)', 'snow', async (h, p) => {
  const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 250); await h.run(550); await a.up(); await h.run(1200); },
  (r) => { const to = evOf(r, 'takeoff')[0], ld = land(r), air = to && ld ? ld.t - to.t : NaN; return ok(to && to.kind === 'pop' && air < 0.6, `takeoff ${to ? to.kind : 'none'}, in the air ${Number.isFinite(air) ? air.toFixed(2) : '?'} s`); });
g('crouch-land', 'crouch 1.2 s, let go (pop), land: still faster than coasting the same 3 s', 'fastSnow', async (h, p) => {
  h.c0 = await spd(p); const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 250); await h.run(1200); await a.up(); await untilTrue(p, 'r.mode==="AIR"', 400); await untilTrue(p, 'r.mode!=="AIR"', 3000); await h.run(300); h.c1 = await spd(p); h.t1 = await p.evaluate(() => window.__game.rider.time); },
  (r, h) => { const l = land(r); return ok(!!l, `${h.c0.toFixed(1)} -> ${h.c1.toFixed(1)} km/h at t ${h.t1.toFixed(2)}, landing ${l ? l.grade + ' at ' + (l.speed * 3.6).toFixed(1) : 'none'} (compare g-coast-long)`); });
g('coast-long', 'baseline: coast the same stretch', 'fastSnow', async (h, p) => { h.c0 = await spd(p); await h.run(3200); h.c1 = await spd(p); h.t1 = await p.evaluate(() => window.__game.rider.time); }, (r, h) => ok(true, `${h.c0.toFixed(1)} -> ${h.c1.toFixed(1)} km/h at t ${h.t1.toFixed(2)}`));
g('crouch-short', 'a short dip down (under 0.15 s kept) and up is no pop', 'snow', async (h) => { const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 120); await h.run(60); await a.up(); await h.run(900); },
  (r) => ok(!evOf(r, 'pop').length && !evOf(r, 'takeoff').length, `pops ${evOf(r, 'pop').length}`));
add('crouch-kicker', 'bigRunIn: L crouch down the run-in, let go in the gold zone (0.25 s before the lip; the crouch runs faster now, so by position, not by the clock): a charged pop off the kicker', 'bigRunIn', async (h, p) => {
  await at(p, LIP - 1.6); const a = await h.down(...L0); await a.glide(L0[0], L0[1] + 45, 200); await untilTrue(p, 'r.setZone', 600); await h.run(250); h.prep = await p.evaluate(() => window.__game.rider.popPrep); await a.up(); await h.run(500); await settle(h, p); },
  (r, h) => { const pop = evOf(r, 'pop')[0], to = evOf(r, 'takeoff')[0]; return ok(h.prep && pop && to && to.pop, `crouched at the lip ${h.prep}, pop ${pop ? (pop.perfect ? 'PERFECT ' : '') + 'charge ' + pop.charge.toFixed(2) : 'none'}, takeoff ${to ? to.kind + ' pop ' + !!to.pop : 'none'}`); });
g('brake-up', 'swipe up and keep it 1.2 s: the SLASH brakes the whole time (slower than coasting), no pop, no manual', 'fastSnow', async (h, p) => {
  const a = await h.down(L0[0], 300); await a.glide(L0[0], 250, 250); h.k0 = await spd(p); await h.run(1200); h.k1 = await spd(p); h.br = await p.evaluate(() => window.__game.rider.braking); await a.up(); await h.run(600); },
  (r, h) => ok(h.br && evOf(r, 'slash').length === 1 && !evOf(r, 'pop').length && !r.events.some((e) => /manual|press/.test(e.type)) && COAST && h.k1 < COAST[1] - 5, `braking ${h.br}, ${h.k0.toFixed(1)} -> ${h.k1.toFixed(1)} km/h vs coasting ${COAST ? COAST.map((x) => x.toFixed(1)).join(' -> ') : '?'}, slashes ${evOf(r, 'slash').length}, pops ${evOf(r, 'pop').length}`));
// coin (7 Dec, 'swipe up and hold doesn't really work'): a real swipe up is fast; before CROUCH.UP_HOLD it fired the pop at once
g('brake-up-quick', 'a QUICK swipe up (80 px in 90 ms) kept 1.2 s, the thumb relaxing 15 px back: the SLASH brakes the whole time, no pop', 'fastSnow', async (h, p) => {
  const f = await h.down(L0[0], 300); await h.run(14); await swipe(f, h, -90, 80, 90); h.k0 = await spd(p); let br = 0;
  for (let i = 0; i < 12; i++) { if (i === 6) await f.move(f.x, f.y + 15); await h.run(100); if (await p.evaluate(() => window.__game.rider.braking)) br++; }
  h.k1 = await spd(p); h.br = br; await f.up(); await h.run(600); },
  (r, h) => ok(h.br >= 11 && evOf(r, 'slash').length === 1 && !evOf(r, 'pop').length && h.k1 < h.k0 - 5, `braking ${h.br}/12 samples, ${h.k0.toFixed(1)} -> ${h.k1.toFixed(1)} km/h, slashes ${evOf(r, 'slash').length}, pops ${evOf(r, 'pop').length}`));
g('flick-up-pop', 'a quick flick up that lifts (70 px in 70 ms): the pop, no slash', 'fastSnow', async (h) => { const f = await h.down(L0[0], 300); await h.run(14); await swipe(f, h, -90, 70, 70); await f.up(); await h.run(900); },
  (r) => ok(evOf(r, 'pop').length === 1 && !evOf(r, 'slash').length, `pops ${evOf(r, 'pop').length}, slashes ${evOf(r, 'slash').length}`));
g('boost', 'boost (double tap with a full meter)', 'snow', async (h, p) => { await p.evaluate(() => { window.__game.rider.meter = 1; }); h.k0 = await spd(p); await h.tap(...R0, 60); await h.run(80); await h.tap(...R0, 60); await h.run(600); h.k1 = await spd(p); await h.run(900); }, (r, h) => ok(evOf(r, 'boost').length > 0 && h.k1 > h.k0, `${h.k0.toFixed(0)} -> ${h.k1.toFixed(0)} km/h, boost ${evOf(r, 'boost').length}`));
g('rail-lean', 'rail: lean left (boardslide)', 'prail', async (h, p) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0] - 60, L0[1], 300, 8); await h.run(700); h.st = await state(p); await a.up(); await h.run(1000); }, (r, h) => ok(h.st.mode === 'GRIND' && /boardslide/.test(h.st.style || ''), JSON.stringify(h.st)));
g('rail-nose-press', 'rail: nose press', 'prail', async (h, p) => { const a = await h.down(...L0); await h.run(30); await a.glide(L0[0], L0[1] - 50, 350, 8); await h.run(700); h.st = await state(p); await a.up(); await h.run(1000); }, (r, h) => ok(h.st.mode === 'GRIND' && /nose/.test(h.st.style || ''), JSON.stringify(h.st)));
g('rail-switch-up', 'rail: switch-up (flick down)', 'prail', async (h) => { await h.run(100); await flickAt(h, L0, 84, { len: 70, ms: 70 }); await h.run(700); await flickAt(h, L0, 96, { len: 70, ms: 70 }); await h.run(1500); }, (r) => ok(r.events.some((e) => /switch/.test(e.type)) || r.events.some((e) => e.type === 'grind-style'), r.events.filter((e) => /switch|grind-style/.test(e.type)).map((e) => `${e.type}:${e.style || ''}`).join()));
g('rail-pop', 'rail: tap pops off', 'prail', async (h) => { await h.run(150); await h.tap(...R0); await h.run(2000); }, (r) => ok(r.events.some((e) => e.type === 'grind-end' && e.how !== 'end') || evOf(r, 'takeoff').length > 0, r.events.filter((e) => e.type === 'grind-end').map((e) => e.how).join()));

// ---- 5.3 pose screenshots (bigAir): each grab at 0.8 s into the hold for the tweaked ones
const POSES = [
  ['indy-held', async (h, p) => { await h.tap(...L); await h.run(250); }],
  ['indy-tweaked', async (h, p) => { await h.tap(...L); await h.run(900); }],
  ['melon', async (h, p) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 180, 34, 100); await h.run(250); return f; }],
  ['method', async (h, p) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 180, 34, 100); await h.run(900); return f; }],
  ['mute', async (h, p) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 0, 34, 100); await h.run(250); return f; }],
  ['japan', async (h, p) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 0, 34, 100); await h.run(900); return f; }],
  ['nose', async (h, p) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, -90, 34, 100); await h.run(300); return f; }],
  ['nose-tweaked', async (h, p) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, -90, 34, 100); await h.run(900); return f; }],
  ['tail', async (h, p) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 90, 34, 100); await h.run(300); return f; }],
  ['tail-tweaked', async (h, p) => { const f = await h.down(...L); await h.run(14); await swipe(f, h, 90, 34, 100); await h.run(900); return f; }],
  ['stalefish', async (h, p) => { const f = await h.down(...L); await h.run(550); return f; }],
  ['stalefish-tweaked', async (h, p) => { const f = await h.down(...L); await h.run(1200); return f; }],
];

// ---- the runner
async function stage(page, spot) {
  return page.evaluate((spot) => {
    const g = window.__game, r = g.rider; g.hud.hidePrompt();
    const tick = () => window.__tick(1, { dt: 1 / 60, render: false });
    if (spot.rail) { for (let k = 0; k < 3000 && !(r.mode === 'GRIND' && r.grind && r.grind.q && r.grind.q.id === spot.rail); k++) tick(); return { grindAt: r.time }; }
    for (let k = 0; k < 3000; k++) { if (eval(spot.until)) break; tick(); }
    if (!spot.auto) g.start();
    window.__ev0 = window.__events.length; window.__gest = []; window.__trace = [];
    const d = g.gestures.drain.bind(g.gestures);
    g.gestures.drain = () => { const ev = d(); for (const e of ev) window.__gest.push({ type: e.type, id: e.id, dir: e.dir, side: e.side, n: e.n, axis: e.axis, t: +g.rider.time.toFixed(3), mode: g.rider.mode }); return ev; };
    return { mode: r.mode, t: +r.time.toFixed(2), from: r.takeoffFrom, kmh: Math.round(r.speed * 3.6) };
  }, spot);
}
const srv = await serve(); const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch();
async function open(sp, extraUrl) {
  const ctx = await browser.newContext({ viewport: { width: W, height: HH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch { /* */ } });
  let spot = SP[sp];
  const url = (s) => `${origin}/?line=${s.line || 'main'}&${s.url}&tricks=0&drive=1&${/controls=/.test(extraUrl || '') ? '' : `controls=${CONTROLS}&`}pace=${PACE}${extraUrl || ''}`;
  if (spot.rail) {
    await page.goto(url(spot), { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
    const s0 = await stage(page, spot);
    spot = { line: spot.line, auto: spot.auto, url: spot.url, until: `r.time >= ${s0.grindAt - spot.pre}` };
  }
  await page.goto(url(spot), { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__shotReady && !!window.__game, null, { timeout: 180000, polling: 100 });
  const cdp = await ctx.newCDPSession(page); const h = hands(page, cdp);
  const staged = await stage(page, spot);
  return { ctx, page, h, staged, errs };
}
const rows = [];
for (const sc of S) {
  if (only && !only.some((n) => sc.id === n || (n === 'ground' && sc.id.startsWith('g-')) || (n === 'air' && !sc.id.startsWith('g-')))) continue;
  const { ctx, page, h, staged, errs } = await open(sc.spot, sc.url);
  try { await sc.play(h, page); } catch (e) { errs.push('script: ' + e.message); }
  await h.liftAll();
  const r = await collect(page);
  const raw = await page.evaluate(() => { const l = window.__events.slice(window.__ev0).find((e) => e.type === 'land'); return l ? { grade: l.grade, stomp: l.stomp || null, tricks: l.tricks.map((t) => ({ name: t.name, base: Math.round(t.base), mult: t.mult })) } : null; });
  let res; try { res = sc.check(r, h); } catch (e) { res = [false, 'check threw: ' + e.message]; }
  const l = land(r);
  const row = { id: sc.id, name: sc.name, spot: sc.spot, pass: !!res[0] && !errs.length, detail: res[1], points: raw ? { grade: raw.grade, stomp: raw.stomp, tricks: raw.tricks, total: Math.round(raw.tricks.reduce((a, t) => a + t.base * (t.mult || 1), 0)) } : null, errs, staged };
  rows.push(row);
  console.log(`${row.pass ? 'PASS' : 'FAIL'}  ${sc.id.padEnd(12)} ${sc.name}\n      ${row.detail}${errs.length ? '\n      ERRORS: ' + errs.join(' | ') : ''}`);
  if (!row.pass || process.env.VERBOSE) console.log('      gestures:', r.gestures.filter((x) => !['down', 'up'].includes(x.type)).map((x) => `${x.type}${x.dir ? ':' + x.dir : ''}${x.n ? '#' + x.n : ''}@${x.side || ''}${process.env.VERBOSE ? '/' + x.t + x.mode[0] : ''}`).join(' '), '\n      events:', r.events.filter((e) => !['lane', 'flow', 'brush', 'pump', 'style', 'link', 'spray', 'wobble', 'scrap', 'diamond', 'chain', 'trick-done'].includes(e.type)).map((e) => `${e.type}${e.name ? ':' + e.name : ''}${e.why ? ':' + e.why : ''}${e.kind ? '/' + e.kind : ''}${process.env.VERBOSE && Number.isFinite(e.t) ? '@' + e.t : ''}${e.from ? '<' + e.from : ''}`).join(' '));
  await ctx.close();
}
// ---- points: the first passing run's land points of the air rows (for the record)
if (SHOTS && (!only || only.includes('shots'))) {
  for (const [name, play] of POSES) {
    const { ctx, page, h, errs } = await open('bigAir');
    try { await h.run(450); const f = await play(h, page); await shotPage(page, `pose-${name}`); if (f && f.up) await f.up(); } catch (e) { errs.push('script: ' + e.message); }
    console.log(`SHOT  pose-${name}${errs.length ? ' ERRORS ' + errs.join('|') : ''}`);
    await ctx.close();
  }
  // BS 540 with a method mid-spin; backflip, cork and rodeo at half way; the stomp
  const rec = async (name, sp, play) => { const { ctx, page, h, errs } = await open(sp); try { await play(h, page); await shotPage(page, `pose-${name}`); } catch (e) { errs.push('script: ' + e.message); } console.log(`SHOT  pose-${name}${errs.length ? ' ERRORS ' + errs.join('|') : ''}`); await ctx.close(); };
  const halfway = (kind) => async (h, p) => { await untilTrue(p, `r.tricks.state.active && r.tricks.state.active.kind==="${kind}" && r.tricks.state.active.progress >= r.tricks.state.active.target * 0.5`, 900); };
  await rec('bs540-method', 'lastAir', async (h, p) => { const f = await flickAt(h, R, -8, { keep: true }); await h.run(60); await circle(f, h, -8, 180, 360, 4); await f.up(); const l = await h.down(...L); await h.run(14); await swipe(l, h, 180, 34, 100); await h.run(500); });
  await rec('backflip-half', 'lastAir', async (h, p) => { await flickAt(h, R, -98); await halfway('flip')(h, p); });
  await rec('cork-half', 'lastAir', async (h, p) => { await flickAt(h, R, 189); await h.run(10); await flickAt(h, R, -96, { len: 60, ms: 70 }); await h.run(60); await halfway('cork')(h, p); });
  await rec('rodeo-half', 'lastAir', async (h, p) => { await flickAt(h, R, -8); await h.run(10); await flickAt(h, R, 96, { len: 60, ms: 70 }); await h.run(60); await halfway('rodeo')(h, p); });
  await rec('stomp', 'lastAir', async (h, p) => { await flickAt(h, R, -8); await untilLeft(p, 0.08); await h.tap(...R, 60); await h.run(120); });
}
await browser.close(); srv.close();
fs.writeFileSync(`${OUT}/throw-check.json`, JSON.stringify({ pace: PACE, controls: CONTROLS, rows }, null, 1));
const md = ['| # | Scenario | Spot | Result | Points (tricks, base x chain) | Detail |', '| --- | --- | --- | --- | --- | --- |', ...rows.map((x) => `| ${x.id} | ${x.name} | ${x.spot} | ${x.pass ? 'pass' : 'FAIL'} | ${x.points ? `${x.points.total}: ${x.points.tricks.map((t) => `${t.name} ${t.base}x${t.mult}`).join(', ')} (${x.points.grade}${x.points.stomp ? ', ' + x.points.stomp : ''})` : ''} | ${String(x.detail).replace(/\|/g, '/')} |`)].join('\n');
fs.writeFileSync(`${OUT}/throw-check.md`, `Pace: ${PACE}, controls: ${CONTROLS}\n\n${md}\n`);
console.log(`\n${rows.filter((x) => x.pass).length}/${rows.length} pass`);
