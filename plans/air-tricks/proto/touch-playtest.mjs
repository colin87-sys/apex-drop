// Touch playtest (run: node plans/air-tricks/proto/touch-playtest.mjs . [all|swipe|acc|boost|hold|gest]).
// Node playtest: the real touch controller + the real sim on real course kickers, driven like main.js's loop,
// with a fake clock so timing is exact. Usage: node nodeplay.mjs <repo dir>
const REPO = process.argv[2] && process.argv[2] !== '.' ? process.argv[2] : new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
let NOW = 0;
globalThis.performance = { now: () => NOW };
const listeners = {};
globalThis.window = { addEventListener: (t, f) => ((listeners[t] ||= []).push(f)), location: { search: '' } };
globalThis.document = { addEventListener: () => {}, hidden: false };
const { InputController } = await import(REPO + '/src/input/controls.js');
const { ApexGame } = await import(REPO + '/src/sim/game.js');
const { TICK } = await import(REPO + '/src/sim/constants.js');
const target = { closest: () => null };
const fire = (type, x, y, id) => (listeners[type] || []).forEach((f) => f({ type, pointerId: id, clientX: x, clientY: y, pointerType: 'touch', button: 0, target }));

function trial({ vehicle, held, offset, dx, dy, dur, seed = 1, boost = null, relax = 0, wiggle = 0 }, lipAt = null) {
  const controls = new InputController(null);
  controls.airV2 = true;
  const g = new ApexGame({ seed, vehicle, massDrop: false, packSize: 5, air: 2, handling: process.env.HANDLING === '2' ? 2 : 1 });
  controls.handling = g.handling;
  // ride a little so the course builds, then find a kicker ahead
  for (let i = 0; i < 60; i++) g.step(TICK, {});
  let feat = null;
  for (let k = 0; k < 40 && !feat; k++) {
    feat = g.course.features.filter((f) => f.type === 'kicker' && !f.triggered && f.s > g.s + 20).sort((a, b) => a.s - b.s)[0];
    if (!feat) { g.s += 40; for (let i = 0; i < 10; i++) g.step(TICK, {}); }
  }
  if (!feat) return { err: 'no kicker' };
  g.s = feat.s - 16; g.u = feat.u; g.h = 0; g.mode = 'ground'; g.speed = 34;
  g.consumeEvents();
  const lipS = feat.s + feat.length;
  const X = 195, Y = 470, id = 7;
  let fx = X, fy = Y;
  // boost: 'second' = 2nd finger held anywhere (after the stick); 'first' = boost finger went down first, so the
  // steering thumb is the 2nd pointer; 'button' = NITRO button held
  if (boost === 'first') fire('pointerdown', 320, 500, 99);
  if (boost === 'button') controls.setTouchBoost(true);
  if (held) { fire('pointerdown', X, Y, id); fire('pointermove', X + 12, Y, id); fx = X + 12; }
  if (boost === 'second') fire('pointerdown', 320, 500, 99);
  let acc = 0, takeoff = -1, swipeAt = null, moves = [], done = false, landedAt = -1, airLogLen = g.airLog.length;
  const frameMs = 1000 / 60;
  let nextFrame = NOW;
  const t0 = NOW;
  for (let step = 0; step < 6000 && !done; step++) {
    NOW += 4; // 4 ms resolution: touch events land between frames
    // schedule the swipe relative to the predicted takeoff
    if (swipeAt === null) {
      const eta = lipAt != null ? (t0 + lipAt - NOW) / 1000 : takeoff >= 0 ? -(NOW - takeoff) / 1000 : (lipS - g.s) / Math.max(1, g.speed);
      if (-eta >= offset) {
        swipeAt = NOW;
        if (!held) fire('pointerdown', fx, fy, id);
        const n = Math.max(1, Math.round(dur / 8));
        for (let i = 1; i <= n; i++) moves.push([NOW + i * 8, fx + (dx * i) / n, fy + (dy * i) / n]);
        fx += dx; fy += dy;
        // hold scenarios: the thumb relaxes back toward where it started while still on the glass
        if (relax) for (let i = 1; i <= 10; i++) moves.push([NOW + dur + 200 + i * 15, fx - (Math.sign(dx) * relax * i) / 10, fy, id]);
        // the resting boost finger shifts a little mid-spin
        if (wiggle) for (let i = 1; i <= 5; i++) moves.push([NOW + dur + 250 + i * 15, 320 - (wiggle * i) / 5, 500, 99]);
        moves.sort((a, b) => a[0] - b[0]);
        if (relax) fx -= Math.sign(dx) * relax;
      }
    }
    while (moves.length && moves[0][0] <= NOW) { const [, x, y, pid = id] = moves.shift(); fire('pointermove', x, y, pid); }
    if (NOW >= nextFrame) {
      nextFrame += frameMs;
      acc += frameMs / 1000;
      while (acc >= TICK) {
        const input = controls.sample();
        g.step(TICK, input);
        if (globalThis.DBG && takeoff >= 0 && g.mode === 'air' && g.airT < 0.8) console.log('  t', ((NOW - takeoff) / 1000).toFixed(3), 'airT', g.airT.toFixed(3), 'steer', input.steer.toFixed(2), g.airTrick.phase, g.airTrick.neutralSeen, g.airTrick.pushReject, 'rem', g.airTrick.remaining.toFixed(2));
        for (const ev of g.consumeEvents()) {
          if (ev.type === 'airStart') { controls.reanchorStick(); if (ev.source === 'MEGA KICKER' || ev.source === 'THERMAL LAUNCH') takeoff = NOW; }
          if ((ev.type === 'vehicleSwap' || ev.type === 'perfectSwap') && g.mode === 'air') controls.reanchorStick(false);
        }
        acc -= TICK;
        if (takeoff >= 0 && g.mode !== 'air' && landedAt < 0) landedAt = NOW;
      }
    }
    if (landedAt >= 0 && NOW - landedAt > 100) done = true;
  }
  fire('pointerup', fx, fy, id);
  if (boost === 'first' || boost === 'second') fire('pointerup', 320, 500, 99);
  const log = g.airLog.find((a) => a.source === 'MEGA KICKER' || a.source === 'THERMAL LAUNCH');
  return {
    takeoffRel: takeoff - t0,
    real: swipeAt === null || takeoff < 0 ? null : +((swipeAt - takeoff) / 1000).toFixed(3),
    tk: controls.dbg.lastTakeoff,
    air: log && +log.air.toFixed(2),
    trick: log ? (log.commitT >= 0 ? `${log.offAxis ? log.offAxis + ' ' : ''}${log.axis} x${log.units}${log.prewind ? ' (flick at lip)' : ''} @${log.commitT.toFixed(2)}` : `NONE ${log.pushReject || ''}${log.latePushT >= 0 ? ' late' : ''}`) : 'no kicker air logged',
    result: log && log.result,
  };
}

const specs = [];
for (const vehicle of ['board', 'ski', 'bike'])
  for (const held of [true, false])
    for (const offset of [-0.3, -0.2, -0.12, -0.06, 0, 0.04, 0.1, 0.2, 0.4, 0.6])
      specs.push({ vehicle, held, offset, dx: 60, dy: 0, dur: 100 });
const acc = [];
for (const offset of [-0.2, -0.1, -0.03, 0.02]) {
  acc.push({ vehicle: 'board', held: true, offset, dx: 0, dy: -60, dur: 100, kind: 'jump swipe up' });
  acc.push({ vehicle: 'board', held: true, offset, dx: 25, dy: 0, dur: 300, kind: 'slow carve' });
  acc.push({ vehicle: 'ski', held: true, offset, dx: -18, dy: 0, dur: 120, kind: 'small carve flick' });
}
const which = process.argv[3] || 'all';
if (which === 'boost') {
  for (const boost of [null, 'second', 'first', 'button'])
    for (const held of [true, false])
      for (const offset of [-0.1, 0.05, 0.2]) {
        const s = { vehicle: 'board', held, offset, dx: 60, dy: 0, dur: 100, boost };
        const dry = trial({ ...s, offset: 99 });
        const r = trial(s, dry.takeoffRel);
        console.log(`boost ${String(boost).padEnd(6)} ${held ? 'held ' : 'fresh'} start ${offset}s | air ${r.air} | ${r.trick} -> ${r.result} | ${r.tk}`);
      }
  process.exit(0);
}
if (which === 'hold') {
  // swipe right and keep the finger down: the spin should keep counting to the airtime cap whatever the thumb does
  for (const vehicle of ['board', 'ski', 'bike'])
    for (const [relax, wiggle, boost] of [[0, 0, null], [30, 0, null], [50, 0, null], [70, 0, null], [0, 18, 'second'], [0, -18, 'second'], [50, 18, 'second']]) {
      const s = { vehicle, held: false, offset: 0.1, dx: 70, dy: 0, dur: 100, relax, wiggle, boost };
      const dry = trial({ ...s, offset: 99 });
      const r = trial(s, dry.takeoffRel);
      console.log(`hold ${vehicle.padEnd(5)} thumb back ${String(relax).padStart(2)}px | boost finger shift ${String(wiggle).padStart(3)}px | air ${r.air} | ${r.trick} -> ${r.result}`);
    }
  process.exit(0);
}
if (which === 'gest') {
  // flick-and-drag gestures in the air: sideways = spin, diagonal = corkscrew (down: cork, up: rodeo / misty; bike flat)
  for (const vehicle of ['board', 'ski', 'bike'])
    for (const [kind, dx, dy] of [['side', 60, 0], ['diag down', 50, 45], ['diag up', 50, -45], ['up flick', 0, -60]])
      for (const offset of [0.1, 0.25]) {
        const s = { vehicle, held: false, offset, dx, dy, dur: 90 };
        const dry = trial({ ...s, offset: 99 });
        const r = trial(s, dry.takeoffRel);
        console.log(`${kind.padEnd(9)} ${vehicle.padEnd(5)} start +${offset}s | ${r.trick} -> ${r.result}`);
      }
  process.exit(0);
}
if (which === 'two') { for (const o of [0.6, 0.1]) { globalThis.DBG = o === 0.1; console.log(JSON.stringify(trial({ vehicle: 'board', held: false, offset: o, dx: 60, dy: 0, dur: 100 }))); } process.exit(0); }
if (which === 'one') { globalThis.DBG = 1; console.log(JSON.stringify(trial({ vehicle: 'board', held: false, offset: 0.1, dx: 60, dy: 0, dur: 100 }))); process.exit(0); }
for (const s of which === 'acc' ? acc : which === 'swipe' ? specs : [...specs, ...acc]) {
  const dry = trial({ ...s, offset: 99 });
  const r = trial(s, dry.takeoffRel);
  console.log(`${s.kind || 'swipe right'} ${s.vehicle.padEnd(5)} ${s.held ? 'held ' : 'fresh'} start ${s.offset >= 0 ? '+' : ''}${s.offset.toFixed(2)}s (real ${r.real}) | ${r.trick} -> ${r.result} | takeoff: ${r.tk} ${r.err || ''}`);
}
