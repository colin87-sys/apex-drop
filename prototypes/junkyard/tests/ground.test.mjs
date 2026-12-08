// Trick-depth stage 2 in the real rider: manuals, presses and butters on the ground, the charged pop (OLLIE,
// NOLLIE, the release pop), the wall tap, and the line rules in score.js (the manual freeze). The autopilot never
// presses, so its runs are unchanged (tests/flow.test.mjs, lines.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { createScore } from '../src/sim/score.js';
import { JIB, CROUCH } from '../src/config.js';
import { gardenRider } from './garden.mjs';

const DT = 1 / 120;
const at = (t, x) => Math.abs(t - x) < DT / 2;
const PICK = ['press', 'ollie', 'takeoff', 'pop', 'wall', 'wall-tap'];

/** From the Garden deck, straight down to the first kicker's run; `f(t)` adds to the input each step. */
function deck(f, T = 2.6) {
  const r = gardenRider();
  // (controls plan v3: these presses are on the way to the kicker; the crouch zone is switched off to test the manuals)
  const was = CROUCH.ON; CROUCH.ON = false;
  try { for (let i = 0; i < T / DT; i++) r.step(DT, { steer: 0, ...(f(i * DT) || {}) }); } finally { CROUCH.ON = was; }
  return { r, ev: r.events.filter((e) => PICK.includes(e.type) && e.t > 1.3) };
}

test('a held press on the snow is a MANUAL scored by its time; a short one scores nothing', () => {
  const { ev } = deck((t) => (t > 1.4 && t < 2.1 ? { pressDir: 'down' } : null));
  const p = ev.find((e) => e.type === 'press');
  assert.equal(p.name, 'TAIL MANUAL');
  assert.ok(Math.abs(p.points - JIB.PRESS_PER_S * p.time) < 1e-6);
  const short = deck((t) => (t > 1.4 && t < 1.4 + JIB.PRESS_MIN - 0.05 ? { pressDir: 'up' } : null));
  assert.equal(short.ev.filter((e) => e.type === 'press').length, 0);
});

test('a charged pop from a press is an OLLIE or NOLLIE and goes higher; lifting the finger pops only with RELEASE_POPS', () => {
  const plain = deck((t) => (at(t, 2.1) ? { pop: true } : null)).ev.find((e) => e.type === 'takeoff');
  const nose = deck((t) => (t > 1.4 && t < 2.1 ? { pressDir: 'up' } : at(t, 2.1) ? { pop: true } : null)).ev;
  assert.equal(nose.find((e) => e.type === 'ollie').name, 'NOLLIE');
  assert.equal(nose.find((e) => e.type === 'press').why, 'pop');
  const hi = nose.find((e) => e.type === 'takeoff');
  assert.ok(hi.vy > plain.vy + 1, `${hi.vy} vs ${plain.vy}`);
  // air plan A1 (owner decision 2): by default lifting off a press ends it quietly
  const quiet = deck((t) => (t > 1.4 && t < 2.1 ? { pressDir: 'down' } : at(t, 2.1) ? { release: true } : null)).ev;
  assert.equal(quiet.filter((e) => e.type === 'ollie').length, 0);
  assert.equal(quiet.find((e) => e.type === 'press').why, 'released');
  // the flagged case: with RELEASE_POPS the lift pops as a flick up would
  JIB.RELEASE_POPS = true;
  let rel;
  try { rel = deck((t) => (t > 1.4 && t < 2.1 ? { pressDir: 'down' } : at(t, 2.1) ? { release: true } : null)).ev; } finally { JIB.RELEASE_POPS = false; }
  assert.equal(rel.find((e) => e.type === 'ollie').name, 'OLLIE');
  assert.ok(Math.abs(rel.find((e) => e.type === 'takeoff').vy - hi.vy) < 1e-9);
  // an uncharged lift is just the end of the press
  const early = deck((t) => (t > 1.4 && t < 1.6 ? { pressDir: 'down' } : at(t, 1.6) ? { release: true } : null)).ev;
  assert.equal(early.filter((e) => e.type === 'takeoff' && e.t < 2.2).length, 0);
});

test('a butter from a press spins 180 on the snow, names it and lands the rider switch', () => {
  const { r, ev } = deck((t) => (t > 1.4 && t < 1.6 ? { pressDir: 'down', butter: at(t, 1.5) ? 'left' : null } : null));
  const p = ev.find((e) => e.type === 'press');
  assert.equal(p.name, 'TAIL BUTTER 180');
  assert.equal(p.halves, 1);
  assert.equal(r.switch, true);
});

// (collisions stage C9: the box's side answers with the law, so the run meets it at 45 degrees: a dead-on hit is a
// KNOCKBACK, which a tap never saves)
test('wall tap: a pop just after meeting a tall box side keeps the speed and scores; late, it is a plain pop', () => {
  const wallRun = (tapAfter) => {
    const h = Math.PI / 4;
    const r = createRider({ spawn: { x: -Math.sin(h) * 8, z: 1669.78 - Math.cos(h) * 8, heading: h } }); // D1's front side, past K1's lip
    r.speed = 10;
    let wallAt = null;
    for (let i = 0; i < 2 / DT; i++) {
      const inp = { steer: 0 };
      if (wallAt !== null && tapAfter !== null && at(r.time - wallAt, tapAfter)) inp.pop = true;
      r.step(DT, inp);
      const w = r.events.find((e) => e.type === 'wall');
      if (w && wallAt === null) wallAt = w.t;
    }
    assert.ok(wallAt !== null, 'met the wall');
    return r.events;
  };
  const tapped = wallRun(0.1), late = wallRun(JIB.WALL_TAP_AFTER + 0.15);
  const wt = tapped.find((e) => e.type === 'wall-tap');
  assert.equal(wt.points, JIB.WALL_TAP);
  assert.equal(late.filter((e) => e.type === 'wall-tap').length, 0);
  const sp = (ev) => ev.find((e) => e.type === 'takeoff' && e.kind === 'pop').speed;
  assert.ok(sp(tapped) > sp(late) + 0.5, `${sp(tapped)} vs ${sp(late)}`);
});

test('score: a manual stops the line clock once between features; only two ground entries refresh it', () => {
  // a stand-in rider: RIDE, no position (no lane), with or without a press held
  const rider = (held) => ({ mode: 'RIDE', x: NaN, z: NaN, jib: { ground: held ? { t: 1 } : null } });
  const open = () => { const sc = createScore(); sc.event({ type: 'bonk' }, rider(false)); return sc; }; // a bonk: not a ground entry
  const ride = (sc, held, T) => { for (let i = 0; i < T / DT; i++) sc.step(DT, rider(held)); };
  const plain = open(), man = open();
  const t0 = plain.line.timer;
  ride(plain, false, 1); ride(man, true, 1);
  assert.ok(Math.abs(plain.line.timer - (t0 - 1)) < 1e-6);
  assert.ok(Math.abs(man.line.timer - t0) < 1e-6, 'frozen while held');
  // past MANUAL_FREEZE the clock runs again
  ride(man, true, JIB.MANUAL_FREEZE);
  assert.ok(man.line.timer < t0 - 0.9 && man.line.timer > t0 - 1.1, `${man.line.timer}`);
  // a press that used the freeze spends it until the next feature
  const sp = open();
  ride(sp, true, 0.5);
  sp.event({ type: 'press', name: 'TAIL MANUAL', points: 100 }, rider(false));
  const t1 = sp.line.timer;
  ride(sp, true, 0.5);
  assert.ok(Math.abs(sp.line.timer - (t1 - 0.5)) < 1e-6, 'spent');
  // the ground refresh: the first GROUND_REFRESH_MAX ground entries after a feature reset the clock, later ones not
  const gr = open();
  for (let k = 0; k < JIB.GROUND_REFRESH_MAX + 1; k++) {
    ride(gr, false, 1);
    const before = gr.line.timer;
    gr.event({ type: 'press', name: k % 2 ? 'NOSE MANUAL' : 'TAIL MANUAL', points: 100 }, rider(false));
    if (k < JIB.GROUND_REFRESH_MAX) assert.ok(gr.line.timer > before + 0.9, `refresh ${k}`);
    else assert.equal(gr.line.timer, before, 'no refresh past the limit');
  }
  assert.ok(gr.line.entries.some((e) => e.name === 'NOSE MANUAL'));
});
