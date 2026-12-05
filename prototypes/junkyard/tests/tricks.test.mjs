// Step 7: the trick director, landings and scoring.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { RIDE, STYLE } from '../src/config.js';
import { LAP, gardenRider } from './garden.mjs';
import { oldDirector } from './fill.mjs';

// Park v2: today's park is the Scrap Garden (pz + G); its lines end in a tow gate as today's did via the berm.

const DT = 1 / 120;
const DIRS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('30 simulated minutes of random flicks and holds: every flick makes a trick, every trick ends, three states only', () => {
  const rnd = mulberry32(2026);
  const r = gardenRider();
  const score = createScore();
  const lines = [LAP.centre, LAP.left, LAP.right];
  let lap = 0, laps = 0, ap = createAutopilot({ line: lines[0] });
  let holdLeft = 0, t = 0, seen = 0;
  let airFlicks = 0, railFlicks = 0, answered = 0, landings = 0, finished = 0, absorbed = 0, smacked = 0, started = 0, grabsClosed = 0;
  const modes = new Set();
  const grades = { PERFECT: 0, CLEAN: 0, SKETCHY: 0 };
  // run 30 minutes, then on to the end of the air in progress, so every trick started has had its landing
  while (t < 1800 || r.mode === MODE.AIR) {
    if (r.stats.laps !== laps) { laps = r.stats.laps; lap++; ap = createAutopilot({ line: lines[lap % 3], railPops: lap % 2 === 0 }); }
    const inp = ap.input(r);
    // random gestures on top of the autopilot: flicks (more often in the air), taps and holds of random length
    let flick = null, tap = false;
    const p = r.mode === MODE.AIR ? 0.03 : 0.004;
    if (rnd() < p) flick = DIRS[Math.floor(rnd() * 8)];
    else if (rnd() < 0.004) tap = true;
    if (holdLeft <= 0 && rnd() < (r.mode === MODE.AIR ? 0.02 : 0.002)) holdLeft = rnd() * 1.2;
    holdLeft -= DT;
    const hold = holdLeft > 0;
    const grab = ['indy', 'method', 'tail', 'mute', 'stalefish'][Math.floor(rnd() * 5)];
    const modeBefore = r.mode;
    const before = r.events.length;
    const input = { steer: inp.steer, pop: inp.pop || (tap && r.mode !== MODE.AIR), tap: tap && r.mode === MODE.AIR, flick: null, hold, grab };
    if (flick) {
      if (modeBefore === MODE.AIR) { input.flick = flick; airFlicks++; } else if (modeBefore === MODE.GRIND && r.grind.kind === 'rail' && flick !== 'down' && flick !== 'up') { input.flick = flick; railFlicks++; }
    }
    r.step(DT, input);
    const fresh = r.events.slice(before);
    // (controls fix: a flick while a trick turns is buffered, trick-queued, and starts the next trick when that one ends)
    if (input.flick && fresh.some((e) => e.type === 'trick-start' || e.type === 'trick-extend' || e.type === 'trick-flourish' || e.type === 'trick-queued' || e.type === 'trick-check' || e.type === 'trick-refused')) answered++; // A2: refused in the descent, with a tick // C0: an opposite flick checks the spin
    else if (input.flick) assert.fail(`flick ${flick} in ${modeBefore} at ${t.toFixed(2)} produced nothing: ${fresh.map((e) => e.type)}`);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      score.event(e, r);
      if (e.type === 'trick-start') started++;
      if (e.type === 'smack' && e.cancelled) smacked++; // physics audit C.4: a smack cancels the trick turning
      if (e.type === 'grab') grabsClosed++;
      if (e.type === 'land') {
        landings++;
        finished += e.finished; absorbed += e.absorbed;
        grades[e.grade]++;
        assert.ok(e.e >= 0 && e.e <= 1, 'e in 0..1');
        assert.ok(r.mode === MODE.RIDE || r.mode === MODE.GRIND, `rides away from the landing: ${r.mode}`);
      }
    }
    score.step(DT, r);
    modes.add(r.mode);
    assert.ok(r.mode === MODE.RIDE || r.mode === MODE.AIR || r.mode === MODE.GRIND, `state ${r.mode}`);
    // (stage C3: a knockback slides back under the floor for at most 0.45 s; stage C4: a dead-on air hit comes back
    // at 4 m/s until it lands; both are exempt)
    if (!(r.mode === MODE.GRIND && r.grind.kind === 'tow') && !(r.knockT > 0) && !r.airKnock) assert.ok(r.speedNow >= RIDE.SPEED_MIN - 1e-6, `speed ${r.speedNow.toFixed(2)} at ${t.toFixed(2)}`);
    t += DT;
  }
  // every trick either finished before its landing, was absorbed by the landing snap, or was cancelled by a smack
  assert.equal(finished + absorbed + smacked, started, `finished ${finished} + absorbed ${absorbed} + smacked ${smacked} vs started ${started}`);
  assert.equal(answered, airFlicks + railFlicks);
  assert.deepEqual([...modes].sort(), ['AIR', 'GRIND', 'RIDE']);
  assert.equal(r.stats.respawns, 0, 'no stuck respawn');
  assert.equal(r.stats.invalid, 0);
  assert.ok(airFlicks > 1000, `air flicks ${airFlicks}`);
  assert.ok(landings > 500, `landings ${landings}`);
  assert.ok(grabsClosed > 50, `grabs ${grabsClosed}`);
  assert.ok(grades.PERFECT > 0 && grades.CLEAN > 0, JSON.stringify(grades));
  // (controls fix: a line now survives 4 s of plain riding and a 1 s fade, so the Garden's back-to-back laps bank a
  // handful of long lines in 30 minutes instead of 20 or more short ones)
  assert.ok(score.banked > 0 && score.lines >= 3, `banked ${score.banked} in ${score.lines} lines`);
  console.log(`  30 min: ${airFlicks} air flicks, ${railFlicks} rail flicks, ${started} tricks (${finished} finished, ${absorbed} absorbed), ${landings} landings ${JSON.stringify(grades)}, ${score.lines} lines banked ${score.banked}, best ${score.best}, laps ${r.stats.laps}`);
});

/** Ride the centre line to K6's takeoff and return the rider in the air. */
function offK6() {
  const r = gardenRider();
  const ap = createAutopilot({ line: 'gardenCentre' });
  while (!(r.mode === MODE.AIR && r.takeoffFrom === 'K6')) r.step(DT, ap.input(r));
  for (let i = 0; i < 6; i++) r.step(DT, {});
  return r;
}

test('a spin flick is sized to the air and finishes before the landing (TRICK.FILL off)', oldDirector(() => {
  const r = offK6();
  r.step(DT, { flick: 'left' });
  const st = r.events.find((e) => e.type === 'trick-start');
  assert.equal(st.kind, 'spin');
  let done = null;
  while (r.mode === MODE.AIR) { r.step(DT, {}); done = done || r.events.find((e) => e.type === 'trick-done'); }
  const land = r.events.filter((e) => e.type === 'land').pop();
  assert.ok(done, 'finished in the air');
  assert.ok(land.tricks[0].name.match(/^FS (360|540|720)$/), land.tricks[0].name);
  assert.equal(land.e, 0);
  assert.equal(land.grade, 'PERFECT');
}));

test('flick and hold goes bigger and adds a grab; a backflip needs room (TRICK.FILL off)', oldDirector(() => {
  const r = offK6();
  r.step(DT, { flick: 'right', hold: true, grab: 'method' });
  while (r.mode === MODE.AIR) r.step(DT, { hold: true, grab: 'method' });
  const land = r.events.filter((e) => e.type === 'land').pop();
  const names = land.tricks.map((t) => t.name);
  const spin = names.find((n) => n.startsWith('BS'));
  assert.ok(spin, names.join());
  assert.ok(parseInt(spin.split(' ')[1], 10) >= 720, `held spin ${spin}`);
  assert.ok(names.some((n) => n.includes('METHOD')), names.join());
  // a backflip off a small hop is too short: it becomes a 180 or a shifty, never an unfinished flip
  const h = gardenRider();
  h.step(DT, { pop: true });
  h.step(DT, { flick: 'up' });
  const s2 = h.events.find((e) => e.type === 'trick-start');
  assert.notEqual(s2.kind, 'flip');
}));

test('a late flick is absorbed by the landing snap and costs only speed', () => {
  const r = offK6();
  while (r.mode === MODE.AIR && r.landing.time - (r.time - r.landingAt) > 0.45) r.step(DT, {});
  r.step(DT, { flick: 'down-right' }); // a rodeo needs 0.7 s: becomes a plain spin sized to what is left
  const speedBefore = Math.hypot(r.vx, r.vz);
  while (r.mode === MODE.AIR) r.step(DT, {});
  const land = r.events.filter((e) => e.type === 'land').pop();
  assert.equal(r.mode, MODE.RIDE);
  assert.ok(land.e < 0.35, `e ${land.e}`);
  assert.ok(land.speed >= speedBefore * 0.75 - 1, 'only a little speed lost');
});

test('lines: repeats score less, the multiplier counts different names, a line banks after 4 s of riding and a 1 s fade', () => {
  const s = createScore();
  const r = { mode: 'RIDE', boost: 0 };
  const land = (names, grade = 'CLEAN') => s.event({ type: 'land', grade, tricks: names.map((n) => ({ name: n, family: 'spin', base: 300 })) });
  land(['FS 360']);
  land(['FS 360']);
  land(['FS 360']);
  assert.deepEqual(s.line.entries.map((e) => e.pts), [300, 180, 105]); // (air plan S2: x0.6, then x0.35)
  assert.equal(s.multiplier(), 1);
  land(['BS 360', 'METHOD'], 'PERFECT');
  assert.equal(s.multiplier(), 2);
  assert.equal(s.line.entries[3].pts, 450);
  const total = s.lineTotal();
  // controls fix (owner decision): 4 s of plain riding keep it whole, the next 1 s fades it, then it banks (was 2 s)
  for (let i = 0; i < 3.9 / DT; i++) s.step(DT, r);
  assert.ok(s.line, 'still open');
  assert.equal(s.lineFade(), 0, 'not fading yet');
  for (let i = 0; i < 1.0 / DT; i++) s.step(DT, r);
  assert.ok(s.line, 'still open while it fades');
  assert.ok(s.lineFade() > 0.8, 'fading');
  for (let i = 0; i < 0.2 / DT; i++) s.step(DT, r);
  assert.equal(s.line, null);
  // trick depth 3.4: the PERFECT landing with tricks is a STOMPED style mark, +5% at the bank
  assert.equal(s.banked, total + Math.round(total * STYLE.PER_MARK));
});

test('Flow fills by 1% per 80 points, then lasts 10 s with a cruise boost', () => {
  const s = createScore();
  const r = { mode: 'AIR', boost: 0 };
  s.event({ type: 'gap', id: 'THREADED', label: 'THREADED', points: 1500 });
  assert.ok(Math.abs(s.flow - 1500 / 80) < 1e-9);
  for (let i = 0; i < 6; i++) s.event({ type: 'gap', id: `G${i}`, label: `G${i}`, points: 1500 });
  assert.equal(s.flowOn, true);
  s.step(DT, r);
  assert.equal(r.boost, 2);
  for (let i = 0; i < 10 / DT; i++) s.step(DT, r);
  assert.equal(s.flowOn, false);
  assert.equal(r.boost, 0);
});
