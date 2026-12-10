// Air plan G1 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN 3.3, 9.2): the tap-latched grab, PEAKED, the scaled grace.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTricks, peakWindow, graceOf } from '../src/sim/tricks.js';
import { createControl } from '../src/input/control.js';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { AIRFLOW, SET, LAUNCH } from '../src/config.js';
import { oldDirector } from './fill.mjs';

const DT = 1 / 120;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

/** An air of `air` s on a stub rider: `at` [[t, fn(tricks)]] run at their times. */
function fly(air, at = [], { sw = false } = {}) {
  const ev = [];
  const r = { time: 0, switch: sw, airTime: 0 };
  const tr = createTricks(r, (e) => ev.push({ ...e, at: r.time }));
  tr.takeoff(); tr.setAir(air);
  const q = [...at];
  let blendMax = 0;
  while (r.time < air - 1e-9) {
    while (q.length && q[0][0] <= r.time + 1e-9) q.shift()[1](tr, air - r.time);
    r.time += DT; r.airTime = r.time;
    tr.step(DT, { left: Math.max(0, air - r.time) });
    blendMax = Math.max(blendMax, tr.state.grabBlend);
  }
  return { ev, res: tr.land(), tr, blendMax };
}

test('G1: a tap latches the quarter\'s grab (MUTE, MELON, INDY, STALEFISH), mirrored riding switch, held with no finger', () => {
  const want = [[{ row: 'top', col: 'right' }, 'MUTE', 'MELON'], [{ row: 'top', col: 'left' }, 'MELON', 'MUTE'], [{ row: 'bottom', col: 'right' }, 'INDY', 'STALEFISH'], [{ row: 'bottom', col: 'left' }, 'STALEFISH', 'INDY']];
  for (const [place, reg, sw] of want) {
    for (const [s, name] of [[false, reg], [true, sw]]) {
      const { res } = fly(1.6, [[0.4, (tr) => tr.grabLatch(place)]], { sw: s });
      const g = res.tricks.filter((t) => t.family === 'grab');
      assert.equal(g.length, 1, `${name}`);
      assert.match(g[0].name, new RegExp(`${name === 'MELON' ? '(MELON|METHOD)' : name === 'MUTE' ? '(MUTE|JAPAN)' : name}$`)); // (a tweaked MELON is a METHOD, a tweaked MUTE a JAPAN)
      // held from 0.4 s to AUTO_LEVEL before the landing: over a second
      assert.ok(g[0].time > 0.9, `${name} held ${g[0].time}`);
    }
  }
});

test('G1: the latch is the hold for going bigger (no 0.3 s deadline): a flick then a late tap grows the spin (TRICK.FILL off)', oldDirector(() => {
  const plain = fly(2.4, [[0.2, (tr, l) => tr.flick('left', l)]]);
  const tapped = fly(2.4, [[0.2, (tr, l) => tr.flick('left', l)], [0.9, (tr) => tr.grabLatch({ row: 'bottom', col: 'right' })]]);
  const deg = (x) => x.res.tricks.filter((t) => t.family === 'spin').map((t) => t.name).join();
  const halves = (x) => Math.max(...x.res.tricks.filter((t) => t.family === 'spin').map((t) => Number(t.name.match(/(\d+)$/)[1])));
  assert.ok(halves(tapped) > halves(plain), `${deg(plain)} -> ${deg(tapped)}`);
}));

test('G1: released by the landing touch (release()), by the AUTO_LEVEL and by the landing; two grabs an air (slice 2)', () => {
  // release(): the grab closes as it blends out, long before the landing
  const rel = fly(2.0, [[0.3, (tr) => tr.grabLatch({ row: 'top', col: 'right' })], [1.0, (tr) => tr.release()]]);
  const g = rel.res.tricks.find((t) => t.family === 'grab');
  assert.ok(g && g.time < 0.75, `released after ${g && g.time}`);
  // slice 2 (MAX_GRABS 2, the owner's decision of 2026-12-09, reversing active-reload R2): a second tap in another
  // quarter is a second grab (the first closes and scores), a third changes nothing
  const two = fly(2.4, [[0.3, (tr) => tr.grabLatch({ row: 'top', col: 'right' })], [0.8, (tr) => tr.grabLatch({ row: 'bottom', col: 'left' })], [1.3, (tr) => tr.grabLatch({ row: 'top', col: 'left' })]]);
  const gs = two.res.tricks.filter((t) => t.family === 'grab').map((t) => t.name);
  assert.equal(AIRFLOW.MAX_GRABS, 2);
  assert.equal(gs.length, 2, gs.join());
  assert.match(gs[0], /MUTE|JAPAN/);
  assert.match(gs[1], /STALEFISH/);
  assert.equal(two.tr.state.latches, 2, 'the third tap latched nothing');
  // the same quarter again does nothing
  const same = fly(1.6, [[0.3, (tr) => tr.grabLatch({ row: 'top', col: 'right' })], [0.6, (tr) => tr.grabLatch({ row: 'top', col: 'right' })]]);
  assert.equal(same.res.tricks.filter((t) => t.family === 'grab').length, 1);
  assert.equal(same.tr.state.latched, null, 'the landing clears the latch');
});

test('G1: PEAKED window and the scaled grace at T = 1.2, 2.0, 2.6, 4.0 and for a step-down', () => {
  // the plan's table: top 0.5 T, PEAKED from top - w to top + w (the timing bar clamps it further: timingBar.test)
  const rows = [[1.2, 0.42, 0.78], [2.0, 0.76, 1.24], [2.6, 1.02, 1.58], [4.0, 1.65, 2.35]];
  for (const [T, a, b] of rows) {
    const { top, w } = peakWindow(T, T / 2);
    assert.ok(near(top - w, a, 0.011) && near(top + w, b, 0.011), `T ${T}: ${(top - w).toFixed(2)}..${(top + w).toFixed(2)}`);
  }
  assert.ok(near(peakWindow(2.0, 0).top, 2.0 * AIRFLOW.TOP_MIN), 'a step-down: the top clamped to TOP_MIN T (0.40, R2)');
  assert.ok(near(peakWindow(2.0, 1.9).top, 1.1), 'and never past 0.55 T');
  assert.equal(graceOf(0.8), 0.5); // (two-thumb bot test: GRACE_MIN 0.5, was 0.35) assert.ok(near(graceOf(2.0), 0.6)); assert.ok(near(graceOf(2.6), 0.78)); assert.equal(graceOf(4.0), 0.8);
});

test('G1: a PEAKED grab scores x1.25 and the style mark; a tap outside the window scores as before', () => {
  const pk = fly(2.0, [[0.9, (tr) => tr.grabLatch({ row: 'top', col: 'right' }, { peaked: true })]]);
  const pl = fly(2.0, [[0.9, (tr) => tr.grabLatch({ row: 'top', col: 'right' })]]);
  const gp = pk.res.tricks.find((t) => t.family === 'grab'), gn = pl.res.tricks.find((t) => t.family === 'grab');
  assert.ok(gp.peaked && !gn.peaked);
  assert.ok(near(gp.base, gn.base * AIRFLOW.PEAK_MUL, 1e-6));
  const s = createScore();
  s.event({ type: 'land', grade: 'CLEAN', airTime: 2, tricks: [gp] }, { x: NaN, z: NaN });
  assert.ok(s.out.some((o) => o.type === 'style' && o.mark === 'PEAKED'));
});

test('G1: control turns an air tap with a place into grabTap (not a shifty); without a screen it stays a tap', () => {
  const q = [];
  const withScreen = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => false, screen: () => ({ w: 844, h: 390 }) });
  q.push({ type: 'tap', x: 700, y: 90, t: 0 });
  let i = withScreen.input({ mode: 'AIR', time: 1, meter: 0 });
  assert.deepEqual(i.grabTap, { row: 'top', col: 'right' }); assert.equal(i.tap, false);
  q.push({ type: 'tap', x: 100, y: 350, t: 500 });
  i = withScreen.input({ mode: 'AIR', time: 1.5, meter: 0 });
  assert.deepEqual(i.grabTap, { row: 'bottom', col: 'left' });
  const plain = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => false });
  q.push({ type: 'tap', x: 700, y: 90, t: 2000 });
  i = plain.input({ mode: 'AIR', time: 2, meter: 0 });
  assert.equal(i.tap, true); assert.equal(i.grabTap, null);
  // on the snow a tap still pops
  q.push({ type: 'tap', x: 700, y: 90, t: 3000 });
  i = withScreen.input({ mode: 'RIDE', time: 3, meter: 0 });
  assert.equal(i.pop, true); assert.equal(i.grabTap, null);
});

test('G1: on the mountain, a tap mid-air latches a grab held to the landing; a landing tap lets it go and STOMPS', () => {
  const r = createRider();
  const ap = createAutopilot({ line: 'main' });
  let latched = 0, stomps = 0, grabs = 0, phase = 0, airs = 0;
  for (let t = 0; t < 90; t += DT) {
    const inp = ap.input(r);
    if (r.mode === 'AIR' && r.landing) {
      const lv = r.landView();
      if (phase === 0 && lv && lv.T > 1.2 && r.airTime > 0.4) { inp.grabTap = { row: 'top', col: 'right' }; phase = 1; airs++; }
      else if (phase === 1 && lv && lv.left <= lv.W * 0.5) { inp.land = true; phase = 2; }
    } else phase = 0;
    r.step(DT, inp);
    for (const e of r.events) {
      if (e.type === 'grab-latch') latched++;
      if (e.type === 'stomp' && e.kind === 'STOMPED') stomps++;
      if (e.type === 'land') for (const tr of e.tricks || []) if (tr.family === 'grab') grabs++;
      assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), 'no NaN');
    }
    r.events.length = 0;
  }
  assert.ok(airs >= 5, `${airs} airs`);
  assert.equal(latched, airs);
  assert.ok(grabs >= airs - 1, `${grabs} grabs scored of ${airs}`);
  assert.ok(stomps >= airs - 1, `${stomps} STOMPED of ${airs}`);
});

test('G1: the showcase autopilot taps a grab on every other held grab, and every grab ends', () => {
  const r = createRider();
  const ap = createAutopilot({ line: 'main', tricks: true });
  let latches = 0, grabs = 0;
  for (let t = 0; t < 150; t += DT) {
    r.step(DT, ap.input(r));
    for (const e of r.events) { if (e.type === 'grab-latch') latches++; if (e.type === 'grab') grabs++; }
    r.events.length = 0;
    if (r.mode !== 'AIR') assert.equal(r.tricks.state.latched, null);
  }
  assert.ok(latches >= 2, `${latches} latches`);
  assert.ok(grabs >= latches, `${grabs} grabs`);
  assert.ok(SET.GRACE_K > 0);
});

test('G1: a grab asked for in the first GRAB_FROM s of the air waits for it, it is not dropped (coin, 8 Dec)', () => {
  const r = createRider();
  const ap = createAutopilot({ line: 'main' });
  let asked = 0, latched = 0, phase = 0;
  for (let t = 0; t < 60; t += DT) {
    const inp = ap.input(r);
    if (r.mode === 'AIR') {
      // (after LATE_POP: inside it a touch off an unpopped lip is the late pop)
      if (phase === 0 && r.airTime > LAUNCH.LATE_POP + 0.005 && r.airTime < AIRFLOW.GRAB_FROM - 0.005 && r.landView && r.landView() && r.landView().T > 1.0) { inp.grabTap = { stick: 'left' }; phase = 1; asked++; }
    } else phase = 0;
    r.step(DT, inp);
    for (const e of r.events) if (e.type === 'grab-latch') latched++;
    r.events.length = 0;
  }
  assert.ok(AIRFLOW.GRAB_FROM > LAUNCH.LATE_POP + 0.02);
  assert.ok(asked >= 3, `${asked} airs`);
  assert.equal(latched, asked, 'every early grab latched once its time came');
});
