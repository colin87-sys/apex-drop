// Spins and grabs off a kicker, the owner's way (coin, 8 Dec): a swipe down, a swipe up, then swipes to spin. The browser
// version is tools/spin-check.mjs; these are the sim's halves of its three fixes (the recogniser's is in
// tests/throwGestures.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { LAUNCH } from '../src/config.js';

const DT = 1 / 120;

test('out of a crouch, a swipe up just off an unpopped kicker lip is the late pop, not a backflip; a diagonal one pops into the spin', () => {
  for (const dir of ['up', 'up-right']) {
    const r = createRider();
    const ap = createAutopilot({ line: 'main' });
    let tried = 0, pops = 0, flips = 0, spins = 0, phase = 0;
    for (let t = 0; t < 40; t += DT) {
      const inp = { ...ap.input(r), pop: false, popDir: null, tap: false }; // (no pop of its own: every lip is left unpopped)
      if (r.mode === 'RIDE' && r.kickerRun) inp.pressDir = 'down'; // the crouch on the run-in
      if (r.mode === 'AIR') {
        if (phase === 0 && r.latePop && r.latePop.duck && r.airTime > 0.02 && r.airTime < LAUNCH.LATE_POP - 0.02) { inp.flick = dir; phase = 1; tried++; }
      } else phase = 0;
      r.step(DT, inp);
      for (const e of r.events) {
        if (e.type === 'pop' && e.late) pops++;
        if (e.type === 'trick-start' && e.kind === 'flip') flips++;
        if (e.type === 'trick-start' && e.kind === 'spin') spins++;
      }
      r.events.length = 0;
    }
    assert.ok(tried >= 4, `${dir}: ${tried} unpopped lips left crouched`);
    assert.equal(pops, tried, `${dir}: every late swipe pops`);
    assert.equal(flips, 0, `${dir}: no backflip`);
    if (dir === 'up-right') assert.equal(spins, tried, 'the diagonal starts its spin');
  }
});

test('with no crouch, a swipe up just off the lip is still the backflip it was (the trick tests throw them so)', () => {
  const r = createRider();
  const ap = createAutopilot({ line: 'main' });
  let tried = 0, pops = 0, flips = 0, phase = 0;
  for (let t = 0; t < 40; t += DT) {
    const inp = { ...ap.input(r), pop: false, popDir: null, tap: false, pressDir: null };
    if (r.mode === 'AIR') {
      if (phase === 0 && r.latePop && r.airTime > 0.02 && r.airTime < LAUNCH.LATE_POP - 0.02 && r.landView && r.landView() && r.landView().T > 1.2) { inp.flick = 'up'; phase = 1; tried++; }
    } else phase = 0;
    r.step(DT, inp);
    for (const e of r.events) { if (e.type === 'pop' && e.late) pops++; if (e.type === 'trick-start' && e.kind === 'flip') flips++; }
    r.events.length = 0;
  }
  assert.ok(tried >= 1, `${tried} unpopped lips`);
  assert.equal(pops, 0);
  assert.equal(flips, tried);
});

test('Throw and Hold: a swipe up with no room for a flip is nothing, not a 180 that lands the rider switch (the old scheme keeps its 180)', async () => {
  const { createTricks } = await import('../src/sim/tricks.js');
  const { TRICK } = await import('../src/config.js');
  for (const thr of [true, false]) {
    const ev = [], r = { time: 0 }, t = createTricks(r, (e) => ev.push(e));
    t.takeoff(null, {}); t.state.throw = thr; t.state.air0 = 0.6;
    t.flick('up', TRICK.FLIP_MIN * 0.8);
    const starts = ev.filter((e) => e.type === 'trick-start');
    if (thr) assert.equal(starts.length, 0, 'throw: no trick');
    else assert.equal(starts[0] && starts[0].name, 'FS 180', 'classic: the 180');
  }
});
