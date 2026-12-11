// Controls fix (docs-plan/V2-CHANGES.md, "Controls fix"): the air gestures as a thumb really makes them, and the
// trick chain that gives each flick its own trick. tools/touch-check.mjs checks the same in the built game with
// real touch events.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer, flickDirection } from '../src/input/gestures.js';
import { createTricks } from '../src/sim/tricks.js';
import { MODE } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { GESTURE, TRICK, CHAIN, SCORE, LINK, simTime as S } from '../src/config.js';
import { createScore } from '../src/sim/score.js';
import { FLICKS, GRAB_PLACES, GRAB_DRAGS, STANCE_PAD, PAGES, guideFirstRun } from '../src/ui/guide.js';
import { grabOf, grabLabel } from '../src/sim/tricks.js';
import { STANCE_NAMES, stanceCell } from '../src/sim/jib.js';
import { gardenRider } from './garden.mjs';
import { oldDirector } from './fill.mjs';
// (Shredders rebuild) these rows name flips nose over tail; the somersault pick (TRICK.FLIP_ROLL) has its own rows in tests/corkFlips.test.mjs
TRICK.FLIP_ROLL = false;

const DT = 1 / 120;
const IDEAL = { right: 0, 'down-right': 45, down: 90, 'down-left': 135, left: 180, 'up-left': 225, up: 270, 'up-right': 315 };
const at = (deg, len = 60) => [Math.cos((deg * Math.PI) / 180) * len, Math.sin((deg * Math.PI) / 180) * len];

test('eight sectors: a diagonal 25 degrees off still reads as that diagonal, a straight one 15 off as straight', () => {
  for (const [dir, deg] of Object.entries(IDEAL)) {
    const diag = dir.includes('-');
    const tol = diag ? 25 : 15;
    for (const off of [-tol, -tol / 2, 0, tol / 2, tol]) assert.equal(flickDirection(...at(deg + off)), dir, `${dir} ${off > 0 ? '+' : ''}${off}`);
  }
  // the borders: diagonals are DIAG_SECTOR wide, the straight ones what is left of the quarter
  const half = GESTURE.DIAG_SECTOR / 2;
  assert.equal(flickDirection(...at(45 - half + 0.5)), 'down-right');
  assert.equal(flickDirection(...at(45 - half - 0.5)), 'right');
  assert.equal(flickDirection(...at(-90 + (90 - GESTURE.DIAG_SECTOR) / 2 - 0.5)), 'up');
});

// a thumb's stroke: an eased path along `deg` bowed `bow` px to one side, sampled every 8 ms
function thumb(rec, deg, { len = 72, ms = 96, bow = 4, t0 = 0, x = 400, y = 200 } = {}) {
  const ux = Math.cos((deg * Math.PI) / 180), uy = Math.sin((deg * Math.PI) / 180);
  rec.down(1, x, y, t0);
  for (let t = 8; t <= ms; t += 8) {
    const s = t / ms, e = 1 - (1 - s) * (1 - s), b = bow * Math.sin(Math.PI * s);
    rec.move(1, x + ux * len * e - uy * b, y + uy * len * e + ux * b, t0 + t);
    rec.tick(t0 + t);
  }
  rec.up(1, x + ux * len, y + uy * len, t0 + ms + 10);
  return rec.drain().filter((e) => e.type === 'flick');
}

test('in the air, a bowed diagonal thumb stroke 22 degrees off reads as the diagonal (both bow sides)', () => {
  for (const [dir, deg] of Object.entries(IDEAL)) {
    if (!dir.includes('-')) continue;
    for (const off of [-22, 22]) for (const bow of [-4, 4]) {
      const fl = thumb(createRecognizer({ inAir: () => true }), deg + off, { bow });
      assert.deepEqual(fl.map((e) => e.dir), [dir], `${dir} ${off} bow ${bow}`);
    }
  }
  // a short, slower stroke is still a flick in the air (FLICK_PX_AIR in FLICK_MS_AIR), not on the snow
  const short = (inAir) => thumb(createRecognizer({ inAir: () => inAir }), -45, { len: 30, ms: 140, bow: 0 }).length;
  assert.equal(short(true), 1);
  assert.equal(short(false), 0);
});

test('a finger down in the air holds after AIR_HOLD_MS; the drag picks each grab and no flick fires', () => {
  const DRAG = { method: [0, -1], tail: [0, 1], mute: [-1, 0], stalefish: [1, 0] };
  for (const [grab, [ux, uy]] of Object.entries(DRAG)) {
    const rec = createRecognizer({ inAir: () => true });
    rec.down(1, 500, 220, 0);
    let started = null;
    for (let t = 8; t <= 400; t += 8) { rec.tick(t); if (started === null && rec.holding) started = t; }
    assert.ok(started !== null && started <= GESTURE.AIR_HOLD_MS + 8, `held from ${started} ms`);
    assert.equal(rec.grab, 'indy');
    assert.deepEqual(rec.holdAt, { x: 500, y: 220 });
    // drag 56 px over 220 ms (a grab drag, not a flick)
    for (let t = 408; t <= 620; t += 8) { const k = (t - 400) / 220; rec.move(1, 500 + ux * 56 * Math.min(1, k), 220 + uy * 56 * Math.min(1, k), t); rec.tick(t); }
    assert.equal(rec.grab, grab);
    const ev = rec.drain().map((e) => e.type);
    assert.ok(!ev.includes('flick'), ev.join());
    // and the director turns that hold into that grab, named on the landing
    const r = { time: 0, switch: false };
    const tr = createTricks(r, () => {});
    tr.takeoff(); tr.setAir(2.5);
    let left = 2.4;
    for (let i = 0; i < 60; i++) { r.time += DT; left -= DT; tr.step(DT, { hold: true, grab: 'indy', left }); }
    for (let i = 0; i < 60; i++) { r.time += DT; left -= DT; tr.step(DT, { hold: true, grab, left }); }
    const res = tr.land();
    assert.deepEqual(res.tricks.map((t) => t.name), [{ method: 'TWEAKED METHOD', tail: 'TWEAKED TAIL GRAB', mute: 'JAPAN', stalefish: 'TWEAKED STALEFISH' }[grab]]); // (a tweaked MUTE is a JAPAN)
  }
});

test('a finger still down from the ride grabs once the rider is in the air; a fast flick ends a hold', () => {
  let air = false;
  const rec = createRecognizer({ inAir: () => air });
  rec.down(1, 500, 220, 0);
  for (let t = 8; t <= 300; t += 8) rec.tick(t);
  assert.equal(rec.holding, false, 'no hold on the snow');
  air = true;
  let started = null;
  for (let t = 308; t <= 600; t += 8) { rec.tick(t); if (started === null && rec.holding) started = t; }
  assert.ok(started !== null && started - 300 <= GESTURE.AIR_HOLD_MS + 16, `held ${started - 300} ms after the take-off`);
  rec.drain();
  // a flick while holding: 60 px in 48 ms
  for (let t = 608; t <= 648; t += 8) rec.move(1, 500 + (t - 600) * 1.25, 220, t);
  for (let t = 656; t <= 700; t += 8) rec.tick(t); // the finger stays down: the direction is read FLICK_DIR_MS_AIR on
  const ev = rec.drain().map((e) => e.type + (e.dir ? `:${e.dir}` : ''));
  assert.deepEqual(ev, ['flick:right', 'hold-end']);
});

test('a quick tap in the air is still a tap, even past the in-air hold delay (its grab never counts) (TRICK.FILL off)', oldDirector(() => {
  const rec = createRecognizer({ inAir: () => true });
  rec.down(1, 300, 200, 0);
  for (let t = 8; t <= 160; t += 8) rec.tick(t);
  rec.up(1, 301, 200, 165);
  assert.ok(rec.drain().some((e) => e.type === 'tap'));
  const r = { time: 0, switch: false };
  const tr = createTricks(r, () => {});
  tr.takeoff(); tr.setAir(2);
  let left = 1.9;
  for (let i = 0; i < 3; i++) { r.time += DT; left -= DT; tr.step(DT, { hold: true, left }); }
  tr.tap(left);
  for (let i = 0; i < 30; i++) { r.time += DT; left -= DT; tr.step(DT, { hold: false, left }); }
  assert.deepEqual(tr.land().tricks.map((t) => t.name), ['SHIFTY'], 'a shifty and no grab');
}));

/** Run a director through an air of `air` s with flicks at the given times (s after the take-off). */
function fly(air, flicks, { hold = null } = {}) {
  const ev = [];
  const r = { time: 0, switch: false, airTime: 0 };
  const tr = createTricks(r, (e) => ev.push({ ...e, at: r.time }));
  tr.takeoff(); tr.setAir(air);
  const queue = [...flicks];
  while (r.time < air - 1e-9) {
    const left = air - r.time;
    while (queue.length && queue[0][0] <= r.time + 1e-9) tr.flick(queue.shift()[1], left);
    const h = hold && r.time >= hold[0] && r.time < hold[1];
    r.time += DT; r.airTime = r.time;
    tr.step(DT, { hold: h, grab: h ? 'indy' : null, left: Math.max(0, air - r.time) });
  }
  return { ev, res: tr.land(), tr };
}

test('the chain: three flicks on a big air (2.65 s) are three distinct tricks plus a grab, all finished, chain rising (TRICK.FILL off)', oldDirector(() => {
  const { ev, res } = fly(2.65, [[0.15, 'left'], [0.5, 'up'], [0.85, 'up-left']], { hold: [2.0, 2.45] }); // C0: the cork goes the way the spin committed
  const turned = res.tricks.filter((t) => t.family !== 'grab' && t.family !== 'other');
  assert.equal(turned.length, 3, res.tricks.map((t) => t.name).join());
  assert.equal(new Set(turned.map((t) => t.name)).size, 3);
  assert.match(turned[1].name, /BACKFLIP/);
  assert.match(turned[2].name, /CORK/);
  assert.deepEqual(turned.map((t) => t.mult), [1, 1 + CHAIN.STEP, 1 + 2 * CHAIN.STEP]);
  assert.ok(res.tricks.some((t) => t.family === 'grab'), 'a grab as well');
  assert.equal(res.absorbed, 0, 'every trick finished before the landing');
  assert.ok(res.e < 0.01);
  // each trick takes at most a share of the air
  const starts = ev.filter((e) => e.type === 'trick-start'), dones = ev.filter((e) => e.type === 'trick-done');
  for (let i = 0; i < 3; i++) assert.ok(dones[i].at - starts[i].at <= Math.max(TRICK.CHAIN_MIN, 2.65 * TRICK.CHAIN_SHARE) + 0.1, `trick ${i} took ${(dones[i].at - starts[i].at).toFixed(2)} s`);
}));

test('the chain: a medium air (1.9 s) fits two tricks, a short one (0.9 s) one trick and then a shifty (TRICK.FILL off)', oldDirector(() => {
  const med = fly(1.9, [[0.15, 'right'], [0.4, 'down']]).res;
  assert.equal(med.tricks.filter((t) => t.family !== 'other').length, 2, med.tricks.map((t) => t.name).join());
  assert.equal(med.absorbed, 0);
  const short = fly(0.9, [[0.1, 'left'], [0.3, 'up'], [0.5, 'right']]).res;
  const turned = short.tricks.filter((t) => t.family !== 'other' && t.family !== 'grab');
  assert.equal(turned.length, 1, short.tricks.map((t) => t.name).join());
  assert.ok(short.e < 0.35, 'landed clean');
}));

test('a flick while a trick turns is buffered: it starts the next trick the moment the first ends (hurried past 70%) (TRICK.FILL off)', oldDirector(() => {
  // (feel pass G2: the trick pace is set in real seconds, so the air and the flicks are too: S = simTime)
  const { ev } = fly(S(2.6), [[S(0.1), 'left'], [S(0.2), 'down']]);
  const q = ev.find((e) => e.type === 'trick-queued');
  assert.ok(q && q.dir === 'down', 'queued');
  const done1 = ev.find((e) => e.type === 'trick-done'), start2 = ev.filter((e) => e.type === 'trick-start')[1];
  assert.ok(start2 && start2.kind === 'flip', 'the second trick started');
  assert.ok(start2.at - done1.at <= DT + 1e-9, `started ${(start2.at - done1.at).toFixed(3)} s after the first ended`);
  // a flick late in the first trick's turn makes it hurry to finish
  const late = fly(S(2.6), [[S(0.1), 'left']]);
  const end1 = late.ev.find((e) => e.type === 'trick-done').at - S(0.1);
  const hurried = fly(S(2.6), [[S(0.1), 'left'], [S(0.1) + end1 * 0.75, 'left']]); // C0: 'right' here would check the spin
  const d1 = hurried.ev.find((e) => e.type === 'trick-done').at - S(0.1);
  assert.ok(d1 < end1 - 0.03 && d1 <= end1 * 0.75 + TRICK.HURRY_TIME + DT, `hurried: ${d1.toFixed(2)} s vs ${end1.toFixed(2)} s`);
}));

test('the shifty shows: the board kicks out over 50 degrees and is named; a tap while a trick turns twists too (TRICK.FILL off)', oldDirector(() => {
  // a shifty on its own
  const r = { time: 0, switch: false };
  const evs = [];
  const t2 = createTricks(r, (e) => evs.push(e));
  t2.takeoff(); t2.setAir(1.5);
  t2.tap(1.4);
  let peak = 0, left = 1.4;
  for (let i = 0; i < 80; i++) { r.time += DT; left -= DT; t2.step(DT, { left }); peak = Math.max(peak, Math.abs(t2.view().shifty)); }
  assert.ok(evs.some((e) => e.type === 'trick-start' && e.name === 'SHIFTY'), 'named SHIFTY');
  assert.ok(peak * 0.9 > (50 * Math.PI) / 180, `board twist ${((peak * 0.9 * 180) / Math.PI).toFixed(0)} degrees`); // riderAnim turns the board by 0.9 x shifty
  // held out, not a blink: over 60% of the peak for at least 0.15 s
  t2.tap(left);
  let held = 0;
  for (let i = 0; i < 80; i++) { r.time += DT; left -= DT; t2.step(DT, { left }); if (Math.abs(t2.view().shifty) > 0.6 * TRICK.SHIFTY_AMP) held += DT; }
  assert.ok(held >= 0.15, `held ${held.toFixed(2)} s`);
  // a tap during a spin: the same twist (a flourish)
  t2.flick('left', left);
  t2.step(DT, { left: left - DT });
  t2.tap(left - DT);
  let fl = 0;
  for (let i = 0; i < 30; i++) { t2.step(DT, { left: left - 0.1 }); fl = Math.max(fl, Math.abs(t2.view().shifty)); }
  assert.ok(evs.some((e) => e.type === 'trick-flourish'));
  assert.ok(fl > 0.8 * TRICK.SHIFTY_AMP);
}));

test('in the rider: two flicks off K6 (1.5 s) land as two tricks, finished, a PERFECT or CLEAN landing', () => {
  const r = gardenRider();
  const ap = createAutopilot({ line: 'gardenCentre' });
  while (!(r.mode === MODE.AIR && r.takeoffFrom === 'K6')) r.step(DT, ap.input(r));
  for (let i = 0; i < 6; i++) r.step(DT, {});
  r.step(DT, { flick: 'left' });
  for (let i = 0; i < 30; i++) r.step(DT, {});
  r.step(DT, { flick: 'up-left' });
  while (r.mode === MODE.AIR) r.step(DT, {});
  const land = r.events.filter((e) => e.type === 'land').pop();
  const names = land.tricks.map((t) => t.name);
  assert.equal(names.length, 2, names.join());
  assert.notEqual(land.grade, 'SKETCHY', names.join());
  assert.equal(land.absorbed, 0);
});

test('the combo window: the line, its multiplier, the chain and Flow survive 4 s of plain riding, fade over 1 s, a hit restores', () => {
  assert.equal(SCORE.LINE_OPEN, 4);
  assert.equal(SCORE.LINE_FADE, 1);
  assert.equal(LINK.WINDOW, SCORE.LINE_OPEN + SCORE.LINE_FADE, 'the LINE link keeps the same window');
  const r = { time: 0, switch: false };
  const tr = createTricks(r, () => {});
  tr.takeoff(); tr.setAir(3);
  tr.flick('left', 2.9);
  const s = createScore();
  const rr = { mode: 'RIDE', boost: 0, tricks: tr, x: 0, z: 300, speedNow: 14 };
  const ride = (secs) => { for (let i = 0; i < Math.round(secs / DT); i++) s.step(DT, rr); };
  const land = (name) => s.event({ type: 'land', grade: 'CLEAN', tricks: [{ name, family: 'spin', base: 300, mult: tr.chainMul() }] });
  land('FS 360');
  land('BS 360');
  s.flow = 50;
  const mult = s.multiplier(), chain = tr.chainMul();
  assert.ok(mult > 1 && chain > 1);
  ride(3.9);
  assert.ok(s.line && s.multiplier() === mult && tr.chainMul() === chain && s.flow === 50, 'whole after 3.9 s');
  assert.equal(s.lineFade(), 0);
  ride(0.5);
  assert.ok(s.line, 'open while it fades');
  assert.ok(s.lineFade() > 0.3 && s.lineFade() < 0.7, `half faded: ${s.lineFade()}`);
  // a hit while it fades restores it
  land('FS 540');
  assert.equal(s.lineFade(), 0);
  ride(4.9);
  assert.ok(s.line, 'a second full window');
  ride(0.2);
  assert.equal(s.line, null, 'banked after 4 s + 1 s');
  assert.equal(tr.chainMul(), 1, 'the chain clears with it');
  // the LINE bar: full while the link holds, down over its last LINK.FADE seconds
  const k = createScore();
  const kr = { mode: 'RIDE', boost: 0, x: 0, z: 300, speedNow: 14 };
  k.step(DT, kr);
  k.event({ type: 'takeoff', from: 'A', kind: 'lip' }); k.event({ type: 'takeoff', from: 'B', kind: 'lip' });
  for (let i = 0; i < Math.round(3.9 / DT); i++) k.step(DT, kr);
  assert.equal(k.linkTimer(), 1);
  for (let i = 0; i < Math.round(0.6 / DT); i++) k.step(DT, kr);
  assert.ok(k.linkTimer() > 0.3 && k.linkTimer() < 0.6, `${k.linkTimer()}`);
});

test('the "How to trick" guide says what the gestures do, and shows itself once per device', () => {
  // every arrow on the guide gives the trick it is labelled with
  for (const [deg, label] of FLICKS) {
    const dir = flickDirection(...at(deg));
    const ev = [];
    const tr = createTricks({ time: 0, switch: false }, (e) => ev.push(e));
    tr.takeoff(); tr.setAir(2.6);
    tr.flick(dir, 2.5);
    const name = ev.find((e) => e.type === 'trick-start').name;
    const want = { 'BS SPIN': /^BS \d+$/, 'FS SPIN': /^FS \d+$/, BACKFLIP: /BACKFLIP/, FRONTFLIP: /FRONTFLIP/, CORK: /CORK/, RODEO: /RODEO/ }[label];
    assert.match(name, want, `${deg} degrees (${dir}): ${name}`);
  }
  // control review C2: each place and drag on page 1 names the grab the director gives (riding forward)
  const GN = { MELON: 'melon', MUTE: 'mute', STALEFISH: 'stalefish', INDY: 'indy', 'NOSE GRAB': 'nose', 'TAIL GRAB': 'tail' };
  for (const [row, col, label] of GRAB_PLACES) assert.equal(grabOf(null, { row, col }, true), GN[label], `${row} ${col}`);
  for (const [dir, label] of GRAB_DRAGS) assert.equal(grabOf(dir, null, true), GN[label], dir);
  assert.equal(grabLabel('melon', true), 'METHOD');
  // page 2: the stance pad drawn is the one jib.js reads (rows press up / none / down, columns lean -1 / 0 / 1)
  STANCE_PAD.forEach((row, i) => row.forEach((label, j) => assert.equal(STANCE_NAMES[stanceCell(j - 1, [ 'up', null, 'down' ][i])], label, `${i},${j}`)));
  // the rail page covers the new rail gestures, the snow page the ground ones
  const txt = (p) => p.list.map(([k, v]) => `${k} ${v}`).join(' | ');
  assert.deepEqual(PAGES.map((p) => p.tag), ['IN THE AIR', 'MORE IN THE AIR', 'ON A RAIL', 'ON THE SNOW']);
  for (const w of [/POP, TRICK, GRAB, LAND/, /TAP A CORNER/, /CIRCLE FILLS THE RING/]) assert.match(txt(PAGES[0]), w); // air plan H1: page 1 is the four beats
  for (const w of [/SLIDE YOUR THUMB/, /switch-up/, /SPIN ON/, /SPIN OUT/, /270/, /RAIL x1.25/]) assert.match(txt(PAGES[2]), w);
  for (const w of [/CROUCH/, /LET GO to pop/, /SWIPE UP, KEEP/, /SLASH/, /wall tap/, /TAPPED BONK/, /STYLE/]) assert.match(txt(PAGES[3]), w);
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(guideFirstRun(storage), true);
  assert.equal(guideFirstRun(storage), false);
  assert.equal(guideFirstRun({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }), true, 'blocked storage still shows it');
  assert.equal(guideFirstRun(null), true);
});
