// Trick depth stage 0 (FABLE-TRICK-DEPTH-PLAN section 6.2): the plan's touch table rows that stage 0 can answer, as
// simulated thumbs (tests/thumb.mjs: touch-check's bowed, imprecise strokes) played into the recogniser, control.js
// and src/sim/jib.js on a fake rider. Each row runs 20 times with a random angle error up to touch-check's (22 degrees
// on diagonals, 10 to 12 on the straight ones), a 4 px bow to either side, +-10% length and +-15% duration, and must
// pass at least 19 times (the two "no accidental trick" rows 20 of 20). The rows that need the air director or the
// real rider (spin on, wall tap in the park, lip stall) wait for stages 1, 2 and 5.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createThumb, mulberry32, ERR, IDEAL, PROFILE } from './thumb.mjs';
import { createJib, spinName, createLineGuard } from '../src/sim/jib.js';
import { JIB, RIDE, SET } from '../src/config.js';

const DT = 1 / 60;

/** A run with a jib on a fake rider: rails while mode is GRIND, the ground while RIDE. */
function rig(seed, mode, { lockAt = 0 } = {}) {
  const rnd = mulberry32(seed);
  const log = [];
  const jib = createJib((e) => log.push(e));
  const st = { pops: [], switched: 0, butters: [], prewinds: [], flicks: [] };
  const h = createThumb({
    mode, rnd,
    onFrame(input, hh) {
      if (input.flick) st.flicks.push(input.flick);
      if (hh.mode === 'GRIND') {
        if (hh.t < lockAt) return; // the finger already in place when the rider locks
        if (!jib.rail) jib.railStart({ steer: input.steer, pressDir: input.pressDir });
        if (input.pop || input.flick) { st.pops.push({ press: input.popPress, flick: input.flick }); st.grind = jib.railEnd(); hh.mode = 'AIR'; return; }
        const a = jib.railStep(DT, input, { left: 5 });
        if (a && a.switched) st.switched++;
      } else if (hh.mode === 'RIDE') {
        if (input.preFlick) jib.noteFlick(input.preFlick, hh.t / 1000);
        else if (input.butter || input.slash || (input.pop && input.popPress)) jib.noteFlick('x', hh.t / 1000, { arm: false });
        const out = jib.groundStep(DT, input, { speed: 15, surface: 'snow' });
        if (input.butter) st.butters.push(input.butter);
        if (out.pop || input.pop) {
          const pw = jib.takePrewind('pop', hh.t / 1000);
          st.pops.push({ ...(out.pop || {}), vy: RIDE.POP_UP * (1 + (out.pop ? out.pop.gain : 0)), prewind: pw });
          if (!out.pop) jib.groundEnd('takeoff');
          hh.mode = 'AIR';
        }
      }
    },
  });
  const R = (a, b) => a + (b - a) * rnd();
  const jit = { deg: (dir) => IDEAL[dir] + R(-ERR[dir], ERR[dir]), len: (l) => l * R(0.9, 1.1), ms: (m) => m * R(0.85, 1.15), bow: () => (rnd() < 0.5 ? -4 : 4) };
  return { h, jib, st, log, jit, rnd };
}

function row(name, runs, fn, need = 19) {
  test(`touch row ${name}: ${need} of ${runs} or better`, (tc) => {
    let ok = 0; const bad = [];
    for (let i = 0; i < runs; i++) {
      const res = fn(1000 + i * 7919 + name.length);
      if (res === true) ok++; else bad.push(`${i}: ${res}`);
    }
    tc.diagnostic(`${name}: ${ok}/${runs}${bad.length ? `; failed ${bad.slice(0, 3).join(' | ')}` : ''}`);
    assert.ok(ok >= need, `${name}: ${ok}/${runs}: ${bad.join(' | ')}`);
  });
}

const stance = (dir, len, ms) => (seed) => {
  const { h, jib, st, jit } = rig(seed, 'GRIND');
  h.slide(jit.deg(dir), { len: jit.len(len), ms: jit.ms(ms), keep: 500, bow: jit.bow() });
  if (st.pops.length) return `popped (${st.pops.map((p) => p.flick || 'up').join()})`;
  return jib.rail ? jib.rail.stance : 'off the rail';
};
const want = (fn, expect) => (seed) => { const got = fn(seed); return got === expect ? true : `${got}`; };

row('rail-stance-left', 20, want(stance('left', 40, 220), 'boardslide'));
row('rail-stance-up', 20, want(stance('up', 42, 240), 'nosepress'));
row('rail-stance-down-left', 20, want(stance('down-left', 55, 260), 'tailslide'));
row('rail-stance-up-left', 20, want(stance('up-left', 55, 260), 'noseslide'));
row('rail-stance-down-right', 20, want(stance('down-right', 55, 260), 'bluntslide'));
row('rail-stance-up-right', 20, want(stance('up-right', 55, 260), 'noseblunt'));
row('rail-stance-right', 20, want(stance('right', 40, 220), 'lipslide'));
row('rail-stance-down', 20, want(stance('down', 40, 220), 'tailpress'));

row('rail-stance-sweep', 20, (seed) => {
  const { h, jib, st, jit } = rig(seed, 'GRIND', { lockAt: 300 });
  // left (already held at the lock), then on down to down-left, then across and up to the nose press: 400 ms each (a slide and a keep)
  const f = h.slide(jit.deg('left'), { len: jit.len(42), ms: 220, keep: 180, bow: jit.bow() });
  h.slide(jit.deg('down'), { f, len: jit.len(44), ms: 220, keep: 180, bow: jit.bow() });
  const tx = 560, ty = 230 - 46; // to the nose press cell, from where the finger is
  h.stroke(f, tx - f.x, ty - f.y, 400, { profile: PROFILE.minjerk, bow: jit.bow() });
  h.run(600); // a press counts 0.25 s after it takes (PRESS_DWELL_MS, then SETTLE)
  if (st.pops.length) return 'popped';
  const sum = jib.railEnd();
  const c = sum.counted.filter((s) => s !== '5050').sort().join();
  return c === 'boardslide,nosepress,tailslide' && sum.multiplier === 1.5 ? true : `${c} x${sum.multiplier}`;
});

row('rail-switch-up', 20, (seed) => {
  const { h, jib, st, jit } = rig(seed, 'GRIND');
  h.run(100);
  h.flick(jit.deg('down'), { len: jit.len(60), ms: jit.ms(95), bow: jit.bow() });
  h.run(480); // (the pivot takes JIB.SWITCH_UP_TIME, 0.36 s)
  if (st.pops.length) return 'popped';
  return st.switched === 1 && jib.rail.switchUps === 1 ? true : `switch-ups ${st.switched}`;
});

row('rail-switch-up-finger-kept', 20, (seed) => {
  // a fast flick down that keeps the finger on the glass is still a switch-up (the fast path needs no lift)
  const { h, st, jit } = rig(seed, 'GRIND');
  h.run(100);
  h.flick(jit.deg('down'), { len: jit.len(60), ms: jit.ms(95), bow: jit.bow(), keep: 400, lift: false });
  return st.switched === 1 && !st.pops.length ? true : `switch-ups ${st.switched}, pops ${st.pops.length}`;
});

row('rail-pop-from-stance', 20, (seed) => {
  const { h, st, jit } = rig(seed, 'GRIND');
  const f = h.slide(jit.deg('down'), { len: jit.len(40), ms: 220, keep: 700, bow: jit.bow() });
  h.flick(jit.deg('up'), { f, len: jit.len(72), ms: jit.ms(95), bow: jit.bow() });
  h.run(50);
  if (st.pops.length !== 1) return `pops ${st.pops.length}`;
  return st.grind && st.grind.name === 'TAIL PRESS' ? true : `grind ${st.grind && st.grind.name}`;
});

row('rail-spin-out-270', 20, (seed) => {
  const { h, st, jit } = rig(seed, 'GRIND');
  const f = h.slide(jit.deg('left'), { len: jit.len(40), ms: 220, keep: 400, bow: jit.bow() });
  h.flick(jit.deg('left'), { f, len: jit.len(72), ms: jit.ms(95), bow: jit.bow() });
  h.run(50);
  if (st.pops.length !== 1 || st.pops[0].flick !== 'left') return `pops ${JSON.stringify(st.pops)}`;
  const n = spinName('FS 180', { out: true, side: 'left', stance: st.grind.last });
  return n.name === 'FS 270 OUT' ? true : n.name;
});

// the return here is slow (700 ms): from a press, a slow slide back to the anchor stands the rider up, no flick and no pop (a quick
// stroke up out of the press pops: popReliable.test.mjs, rule D)
row('manual', 20, (seed) => {
  const { h, jib, st, log, jit } = rig(seed, 'RIDE');
  const guard = createLineGuard();
  let frozen = 0;
  const f = h.slide(jit.deg('down'), { len: jit.len(40), ms: jit.ms(200), keep: 0, bow: jit.bow() });
  for (let i = 0; i < 90; i++) { h.run(1000 / 60); if (guard.frozen(DT, !!jib.ground)) frozen += DT; }
  h.stroke(f, 560 - f.x, 230 - f.y, 700);
  h.run(100);
  const e = log.find((x) => x.type === 'press');
  if (st.pops.length) return 'popped';
  if (!e) return 'no press event';
  return e.name === 'TAIL MANUAL' && e.time > 1.3 && frozen > 1.3 ? true : `${e.name} ${e.time.toFixed(2)} frozen ${frozen.toFixed(2)}`;
});

row('nose-manual-not-pop', 20, (seed) => {
  const { h, log, st, jit } = rig(seed, 'RIDE');
  const f = h.slide(jit.deg('up'), { len: jit.len(42), ms: jit.ms(240), keep: 1000, bow: jit.bow() });
  h.stroke(f, 560 - f.x, 230 - f.y, 150);
  h.run(100);
  if (st.pops.length) return 'popped';
  const e = log.find((x) => x.type === 'press');
  return e && e.name === 'NOSE MANUAL' ? true : `${e && e.name}`;
});

row('butter-180', 20, (seed) => {
  const { h, log, st, jit } = rig(seed, 'RIDE');
  const f = h.slide(jit.deg('down'), { len: jit.len(40), ms: 200, keep: 400, bow: jit.bow() });
  h.flick(jit.deg('right'), { f, len: jit.len(72), ms: jit.ms(95), bow: jit.bow() });
  h.run(500);
  const e = log.find((x) => x.type === 'press');
  if (st.pops.length) return 'popped';
  return e && e.name === 'TAIL BUTTER 180' && e.switch ? true : `${e && e.name}`;
});

row('butter-360-hold', 20, (seed) => {
  const { h, log, jit } = rig(seed, 'RIDE');
  const f = h.slide(jit.deg('down'), { len: jit.len(40), ms: 200, keep: 400, bow: jit.bow() });
  h.flick(jit.deg('right'), { f, len: jit.len(72), ms: jit.ms(95), bow: jit.bow(), keep: 450, lift: false });
  h.up(f);
  h.run(500);
  const e = log.find((x) => x.type === 'press');
  return e && e.name === 'TAIL BUTTER 360' && !e.switch ? true : `${e && e.name}`;
});

row('steer-is-not-butter', 20, (seed) => {
  const { h, jib, st, log, rnd } = rig(seed, 'RIDE');
  const f = h.down(560, 230);
  h.run(60);
  let armed = 0, first = null;
  for (let i = 0; i < 6; i++) {
    const dx = (i % 2 ? -80 : 80) * (0.9 + 0.2 * rnd()), dy = (rnd() * 2 - 1) * 14; // a hard swipe, a little off level
    h.stroke(f, dx, dy, 140 * (0.85 + 0.3 * rnd()), { profile: PROFILE.easeout, bow: 4 });
    h.run(30);
    // the first swipe after a quiet spell is a side flick like any pre-wind (it times out unused after PREWIND,
    // 0.5 s since active-reload A2); none after it may arm one
    if (i === 0) first = jib.prewind;
    else if (jib.hasPrewind(h.t / 1000) && jib.prewind !== first) armed++;
  }
  h.up(f); h.run(50);
  if (h.seen('pressDir').length) return 'pressed';
  if (st.butters.length) return 'buttered';
  if (st.pops.length) return 'popped';
  if (log.some((e) => e.type === 'press')) return 'press scored';
  return armed ? `pre-wind armed ${armed} times` : true;
}, 20);

row('pump-then-kicker', 20, (seed) => {
  const { h, jib, st, rnd } = rig(seed, 'RIDE');
  const f = h.down(560, 230);
  h.run(60);
  for (let i = 0; i < 4; i++) { h.stroke(f, (i % 2 ? -76 : 76) * (0.9 + 0.2 * rnd()), 0, 300, { profile: PROFILE.minjerk, bow: 4 }); }
  h.run(200);
  // the rider rolls off the lip with no pop: a roll-off never takes the pre-wind
  const pw = jib.takePrewind('air', h.t / 1000);
  return !pw && !st.pops.length ? true : `prewind ${pw}, pops ${st.pops.length}`;
}, 20);

// "press 600 ms" in the plan's rows: the press is on 600 ms (it comes on PRESS_DWELL_MS after the drag passes 30 px,
// so the thumb is down about 700 ms after the drag)
row('charged-ollie', 20, (seed) => {
  const { h, st, jit } = rig(seed, 'RIDE');
  const f = h.slide(jit.deg('down'), { len: jit.len(40), ms: 200, keep: 700, bow: jit.bow() });
  h.flick(jit.deg('up'), { f, len: jit.len(72), ms: jit.ms(95), bow: jit.bow() });
  h.run(50);
  const p = st.pops[0];
  if (!p) return 'no pop';
  return p.name === 'OLLIE' && p.vy >= 4.3 && p.vy <= 4.5 ? true : `${p.name} vy ${p.vy}`;
});

row('charged-nollie', 20, (seed) => {
  const { h, st, jit } = rig(seed, 'RIDE');
  const f = h.slide(jit.deg('up'), { len: jit.len(42), ms: 240, keep: 700, bow: jit.bow() });
  h.flick(jit.deg('up'), { f, len: jit.len(72), ms: jit.ms(95), bow: jit.bow() });
  h.run(50);
  const p = st.pops[0];
  return p && p.name === 'NOLLIE' && p.vy >= 4.3 ? true : `${p && p.name} vy ${p && p.vy}`;
});

row('release-ollie (RELEASE_POPS on)', 20, (seed) => {
  JIB.RELEASE_POPS = true;
  try {
    const { h, st, jit } = rig(seed, 'RIDE');
    h.slide(jit.deg('down'), { len: jit.len(40), ms: 200, keep: 700, bow: jit.bow(), lift: true });
    h.run(50);
    const p = st.pops[0];
    return p && p.name === 'OLLIE' && p.release && p.vy >= 4.3 ? true : `${JSON.stringify(p)}`;
  } finally { JIB.RELEASE_POPS = false; }
});

// ---- air plan A1 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN 1.4, 9.1): plain snow

row('snow-press-lift-no-pop', 20, (seed) => {
  const { h, st, log, jit } = rig(seed, 'RIDE');
  h.slide(jit.deg('down'), { len: jit.len(48), ms: 260, keep: 1000, bow: jit.bow(), lift: true });
  h.run(500);
  const p = log.find((e) => e.type === 'press');
  return !st.pops.length && p && p.name === 'TAIL MANUAL' ? true : `pops ${st.pops.length}, press ${p && p.name}`;
});

row('snow-slide-down-keep', 20, (seed) => {
  // a relaxed thumb slide (70 px in 140 ms, faster than the old 0.43 px/ms gate) kept down: a tail press within 0.15 s, no slash
  const { h, jib, jit } = rig(seed, 'RIDE');
  h.zone = true; // controls plan v3: near a jump (the crouch zone) the stroke down is the crouch at once
  const f = h.down(620, 200); h.run(14);
  const t0 = h.t, from = h.frames.length;
  const deg = jit.deg('down') * Math.PI / 180, len = jit.len(70);
  h.stroke(f, Math.cos(deg) * len, Math.sin(deg) * len, jit.ms(140), { profile: PROFILE.flick, bow: jit.bow() });
  const kick = h.events.find((e) => e.type === 'press-kick');
  const pressAt = kick ? kick.t - t0 : -1;
  h.run(1000);
  const slashes = h.seen('slash', from).length, held = !!jib.ground && jib.ground.t > 0.9;
  return pressAt >= 0 && pressAt <= 150 && !slashes && held ? true : `press at ${pressAt} ms, slashes ${slashes}, held ${held}`;
});

row('snow-slide-down-turning-is-the-crouch', 20, (seed) => {
  // steering hard (0.7) and then sliding down: the crouch (make duck and pop never miss, rule E: the steering thumb had turned into
  // a 'hold' 200 ms after its side flick, which made this stroke the SLASH; with CROUCH.ANYWHERE a stroke down is the crouch)
  const { h, jit } = rig(seed, 'RIDE');
  const f = h.down(560, 200); h.run(14);
  h.stroke(f, 55, 0, 160, { profile: PROFILE.minjerk });
  h.run(300);
  const from = h.frames.length;
  h.stroke(f, Math.cos(jit.deg('down') * Math.PI / 180) * 70, Math.sin(jit.deg('down') * Math.PI / 180) * 70, 140, { profile: PROFILE.flick, bow: jit.bow() });
  h.run(200);
  return h.seen('slash', from).length === 0 && h.seen('pressKick', from).length === 1 ? true : `slash ${h.seen('slash', from).length}, press-kick ${h.seen('pressKick', from).length}`;
});

row('snow-fast-down-off-zone-is-slash', 20, (seed) => {
  // coin (7 Dec, CROUCH.ANYWHERE): a stroke down is the crouch at once (a press-kick); a quick flick down that lifts straight
  // off releases it within SET.RELEASE_DUCK, which the rider reads as the SLASH (sim/rider.js stepRide). (Before: a flick
  // down away from a jump was the slash in control.js, and kept down it braked: the crouch must never brake)
  const { h, jit } = rig(seed, 'RIDE');
  h.flick(jit.deg('down'), { len: jit.len(90), ms: 70, bow: jit.bow() });
  h.run(200);
  const kick = h.events.find((e) => e.type === 'press-kick'), rel = h.events.find((e) => e.type === 'release' && e.dir === 'down');
  return h.seen('slash').length + (kick && rel && rel.t - kick.t < SET.RELEASE_DUCK * 1000 ? 1 : 0) === 1 ? true : `slashes ${h.seen('slash').length}, press-kick ${!!kick}, release ${rel ? (rel.t - (kick ? kick.t : 0)).toFixed(0) + ' ms' : 'none'}`;
});

row('snow-quick-slide-lift-scores', 20, (seed) => {
  // a slide down and an immediate lift is a short tail press that still scores (PRESS_MIN)
  const { h, log, jit } = rig(seed, 'RIDE');
  h.zone = true; // (the crouch zone: a stroke down is a press-kick)
  h.flick(jit.deg('down'), { len: jit.len(70), ms: 120, bow: jit.bow(), lift: true });
  h.run(200);
  const p = log.find((e) => e.type === 'press');
  return p && p.name === 'TAIL MANUAL' && p.time >= JIB.PRESS_MIN - 1e-9 && !h.seen('slash').length ? true : `${p && p.name} ${p && p.time}`;
});

row('snow-steer-low-thumb', 20, (seed) => {
  // a steering thumb resting 46 px below where it went down, three sweeps: no press, no pop
  const { h, st, log, jib, rnd } = rig(seed, 'RIDE');
  const f = h.down(600, 180); h.run(14);
  h.stroke(f, -30, 46, 300, { profile: PROFILE.minjerk });
  let pressed = false;
  for (let k = 0; k < 3; k++) {
    h.stroke(f, 80 + rnd() * 10, 0, 380 + rnd() * 60, { profile: PROFILE.minjerk }); pressed ||= !!jib.ground;
    h.run(60 + rnd() * 40); pressed ||= !!jib.ground;
    h.stroke(f, -80 - rnd() * 10, 0, 380 + rnd() * 60, { profile: PROFILE.minjerk }); pressed ||= !!jib.ground;
    h.run(60 + rnd() * 40); pressed ||= !!jib.ground;
  }
  h.up(f); h.run(200);
  return !pressed && !st.pops.length && !log.some((e) => e.type === 'press') ? true : `pressed ${pressed}, pops ${st.pops.length}`;
});

row('short-press-lift-is-not-a-pop', 20, (seed) => {
  // decision 3 only pops from a charged press (k >= 0.5, about 0.38 s): a quick drag down and lift does nothing
  const { h, st, jit } = rig(seed, 'RIDE');
  h.slide(jit.deg('down'), { len: jit.len(40), ms: 200, keep: 150, bow: jit.bow(), lift: true });
  h.run(50);
  return st.pops.length ? 'popped' : true;
}, 20);

row('prewind-pop', 20, (seed) => {
  const { h, st, jit } = rig(seed, 'RIDE');
  h.run(700);
  h.flick(jit.deg('right'), { len: jit.len(72), ms: jit.ms(95), bow: jit.bow() });
  h.run(150 - 95);
  h.tap();
  h.run(50);
  const p = st.pops[0];
  return p && p.prewind === 'right' ? true : `${JSON.stringify(p)}`;
});

const grab = (dir, expect, err) => (seed) => {
  const { h, rnd } = rig(seed, 'AIR');
  const f = h.down(560, 230);
  h.run(400);
  const deg = IDEAL[dir] + (rnd() * 2 - 1) * err;
  h.stroke(f, Math.cos(deg * Math.PI / 180) * 45, Math.sin(deg * Math.PI / 180) * 45, 220, { bow: rnd() < 0.5 ? -4 : 4 });
  h.run(200);
  const fl = h.frames.some((fr) => fr.input.flick);
  return h.rec.grabCell === expect && !fl ? true : `${h.rec.grabCell}${fl ? ' (flicked)' : ''}`;
};
// the grab drag is slow and the hint shows the cell, so the error here is touch-check's holdDrag error (8 degrees)
// widened to 15; the diagonal sectors are 40 degrees wide (20 either side)
for (const [dir, g] of [['up-left', 'nose'], ['up-right', 'crail'], ['down-left', 'seatbelt'], ['down-right', 'roastbeef']]) row(`grab-diagonal-${g}`, 20, grab(dir, g, 15));
for (const [dir, g] of [['up', 'method'], ['down', 'tail'], ['left', 'mute'], ['right', 'stalefish']]) row(`grab-straight-${g}`, 20, grab(dir, g, 15));

// ---- the plan's main risk, measured: how fast can a stance drag be before it pops the rider off a rail?

/** The fastest duration (ms) a `len` px drag along `profile` can take on a rail and still read as no flick, in 5 ms steps. */
function fastestSafe(len, profile, gate) {
  let best = null;
  for (let ms = 400; ms >= 60; ms -= 5) {
    let safe = true;
    for (const deg of [-90, 180, 135, -45]) {
      const h = createThumb({ mode: 'GRIND', rnd: mulberry32(ms + deg), jitter: 0, wobble: 0 });
      const saved = JIB.FLICK_GATE; JIB.FLICK_GATE = gate;
      try { h.slide(deg, { len, ms, keep: 300, bow: 4, profile }); } finally { JIB.FLICK_GATE = saved; }
      if (h.events.some((e) => e.type === 'flick')) { safe = false; break; }
    }
    if (!safe) break;
    best = ms;
  }
  return best;
}

test('main risk: a stance drag reads as a stance down to these speeds; the confirm gate widens the margin', (tc) => {
  const rows = [];
  for (const [pn, prof, lens] of [['min-jerk', PROFILE.minjerk, [42, 57]], ['ease-out', PROFILE.easeout, [57]]]) {
    for (const len of lens) {
      const g = fastestSafe(len, prof, true), ng = fastestSafe(len, prof, false);
      rows.push(`${len} px ${pn}: safe down to ${g} ms with the gate, ${ng} ms with the speed gate alone`);
      // the plan's stance drags are 200 ms or slower: both must be safe there with the gate
      assert.ok(g !== null && g <= 200, `${len} px ${pn}: only safe from ${g} ms`);
      assert.ok(ng === null || g <= ng, 'the gate never makes it worse');
    }
  }
  for (const r of rows) tc.diagnostic(r);
});

test('main risk, the other side: real flicks off a rail still fire, lifted or kept, and within 100 ms of the stroke', () => {
  for (const [len, ms, lift] of [[60, 95, true], [72, 95, true], [60, 95, false], [45, 110, true], [50, 130, true]]) {
    for (const dir of Object.keys(IDEAL)) {
      const h = createThumb({ mode: 'GRIND', rnd: mulberry32(len + ms), jitter: 0, wobble: 0 });
      h.run(50);
      const t0 = h.t + 14;
      h.flick(IDEAL[dir], { len, ms, lift, keep: lift ? 0 : 300 });
      h.run(100);
      const fl = h.events.filter((e) => e.type === 'flick');
      assert.equal(fl.length, 1, `${len} px ${ms} ms ${lift ? 'lifted' : 'kept'} ${dir}: ${fl.length} flicks ${h.events.map((e) => e.type).join()}`);
      assert.equal(fl[0].dir, dir, `${len} px ${ms} ms ${dir}`);
      // within 100 ms of the stroke beginning, or at the lift for a slow one (a slow stroke is told by the lift)
      assert.ok(fl[0].t - t0 <= Math.max(100, ms + 1), `${len}/${ms} ${dir}: ${fl[0].t - t0} ms after the stroke began`);
    }
  }
});
