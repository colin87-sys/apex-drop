// Pipe plan P2 (v2-pipe2/FABLE-PIPE-CONTROLS-PLAN.md 2.3, 2.4 and the acceptance rows A6, A7, A8): the standard
// take-off rules on a wall, through the game's own input path (tests/pipethumb.mjs). A flick up-left or up-right on
// the way up pops and throws that spin at the lip; the duck's lift is a charged pop; a pop is the pop point of the
// set (no pop LATE, a pop POPPED or better); a spin that turns up the pipe first is an ALLEY-OOP.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { SET } from '../src/config.js';
import { createControl } from '../src/input/control.js';
import { run, wallVisit, outcome, sweep, GESTURES } from './pipethumb.mjs';

const DT = 1 / 120, DEG = Math.PI / 180;
const LINE = { v: 16, h: 45, x: -88, z: 1000, hold: true }; // the first wall at 58 km/h, a hand-held 45-degree line

/** The ring of the first wall on LINE: the frames where the perfect band is on, as times after the wall's foot. */
function ring() {
  const base = run({ ...LINE, maxT: 12 });
  const vis = wallVisit(base, 0);
  const on = base.frames.filter((f) => f.zone && f.t >= vis.t0 && f.t <= vis.upEnd + 1e-9);
  return { base, vis, a: on[0].t - vis.t0, b: on[on.length - 1].t - vis.t0 };
}

/** Play `gesture` so that its read lands at `tau` s after the wall's foot (`lead`: the gesture's own length). */
function tryAt(vis, gesture, tau, lead) {
  let fired = false;
  const tEnd = vis.upEnd + 2.5;
  const o = run({ ...LINE, maxT: tEnd + 0.5, plan: (r, t, api) => { if (!fired && t >= vis.t0 + tau - lead - 1e-6) { fired = true; api.play(gesture()); } } });
  return { o, ...outcome(o, vis, tEnd) };
}

test('pipe P2 (A6): a flick up-left or up-right in the ring pops and starts that spin at the take-off, 20 of 20 each', () => {
  const { vis, a, b } = ring();
  assert.ok(b - a >= 0.3, `the ring is ${(b - a).toFixed(2)} s wide`);
  // (the flick is read 14 + 95 ms after the thumb goes down; its angle is the harness's thumb error, 23 degrees off)
  for (const [name, dir] of [['flickUpLeft', 'up-left'], ['flickUpRight', 'up-right']]) {
    for (let k = 0; k < 20; k++) {
      const tau = a + (b - a) * k / 19;
      const res = tryAt(vis, GESTURES[name], tau, 0.11);
      const tag = `${name} at ${tau.toFixed(3)} s`;
      assert.ok(res.kind === 'air' && res.pop && res.perfect, `${tag}: ${res.kind}${res.pop ? ' popped' : ''}${res.perfect ? ' perfect' : ''}`);
      assert.equal(res.set && res.set.dir, dir, `${tag}: set dir`);
      assert.ok(res.trick && res.trick.dt <= 0.05 + 1e-9, `${tag}: trick-start ${res.trick ? res.trick.dt.toFixed(3) + ' s' : 'none'} after the take-off`);
      assert.ok(res.land && res.land.wall && res.land.grade !== 'BAIL', `${tag}: landed ${res.land ? res.land.grade : 'never'}`);
    }
  }
});

test('pipe P2 (A6): the swiped pop is kept from before the foot to the lip, and a flick down still never pops', () => {
  const s = sweep({ ...LINE, gesture: GESTURES.flickUpRight, step: 1 / 10, from: 0.5 });
  const lip = s.rows.filter((r) => r.kind === 'air');
  assert.ok(lip.length >= 14, `${lip.length} airs`);
  for (const r of lip) assert.ok(r.pop && r.set && r.set.dir === 'up-right' && r.trick, `at ${r.tau.toFixed(2)} s: ${r.trick ? r.trick.name : 'no trick'}`);
  const down = sweep({ ...LINE, gesture: GESTURES.flickDown, step: 1 / 10 });
  for (const r of down.rows) assert.ok(!r.pop, `flick down at ${r.tau.toFixed(2)} s: no pop (${r.read.join(',')})`);
});

test('pipe P2 (A7): a duck kept 0.6 s then lifted is a charged pop: loaded, more air; lifted in the ring 1.5 s or more', () => {
  const { vis, a, b } = ring();
  // (GESTURES.duckLift: a drag down of 45 px in 300 ms, kept 450 ms: the lift comes 0.76 s after the thumb goes down)
  const lead = 0.764;
  const plain = tryAt(vis, GESTURES.tap, a - 0.2, 0.07);
  for (const tau of [0.1, 0.3, 0.5, a - 0.05]) {
    const res = tryAt(vis, GESTURES.duckLift, tau, lead);
    assert.ok(res.kind === 'air' && res.pop && res.set && res.set.loaded, `lifted at ${tau.toFixed(2)} s: ${res.kind}, loaded ${res.set && res.set.loaded}`);
    assert.ok(res.air >= plain.air + 0.15, `lifted at ${tau.toFixed(2)} s: air ${res.air.toFixed(2)} s against a tap's ${plain.air.toFixed(2)} s`);
  }
  for (const tau of [a + 0.02, (a + b) / 2, b - 0.02]) {
    const res = tryAt(vis, GESTURES.duckLift, tau, lead);
    assert.ok(res.pop && res.perfect && res.set.loaded, `lifted in the ring at ${tau.toFixed(2)} s: perfect ${res.perfect}, loaded ${res.set && res.set.loaded}`);
    assert.ok(res.air >= 1.5 - 1e-6, `lifted in the ring at ${tau.toFixed(2)} s: air ${res.air.toFixed(2)} s`);
  }
  // kept through the lip: no pop (the handplant is stage P4)
  const kept = tryAt(vis, GESTURES.duckLift, b + 0.3, lead);
  assert.ok(!kept.pop, 'a duck kept through the lip does not pop');
});

/** A fast line up the right wall (no lock needed to reach the lip): `input(r)` per step. The first wall air's events. */
function fastAir(input) {
  const r = createRider({ spawn: { x: -84, z: 1040, heading: 52 * DEG } });
  r.speed = 20;
  let t = 0;
  while (t < 4 && r.z < 1090) { if (!r.wallRide && r.mode === MODE.RIDE && t < 0.5) r.heading = 52 * DEG; r.step(DT, input(r) || {}); t += DT; }
  const k = r.events.findIndex((e) => e.type === 'takeoff' && e.kind === 'quarter');
  const land = r.events.findIndex((e, i) => i > k && e.type === 'land');
  return { r, k, tk: r.events[k], ev: r.events.slice(k, land + 1) };
}

test('pipe P2 (A8): tiers on a wall: with no pop a late flick is LATE; with a pop POPPED or better', () => {
  const late = (popped) => {
    let tapped = false;
    return fastAir((r) => {
      if (popped && r.wallZone && !tapped) { tapped = true; return { pop: true }; }
      if (r.mode === MODE.AIR && r.airTime > 0.62 && r.airTime < 0.62 + DT) return { flick: 'left' }; // (past SET.GRACE_MIN 0.5)
      return {};
    });
  };
  const none = late(false), pop = late(true);
  assert.ok(none.tk && !none.tk.pop && pop.tk && pop.tk.pop, 'one plain air, one popped');
  const s0 = none.ev.find((e) => e.type === 'trick-start'), s1 = pop.ev.find((e) => e.type === 'trick-start');
  assert.equal(s0 && s0.tier, 'LATE', `no pop: ${s0 && s0.name} ${s0 && s0.tier}`);
  assert.ok(s1 && SET.TIERS.findIndex((x) => x.name === s1.tier) >= 1, `pop: ${s1 && s1.name} ${s1 && s1.tier}`);
  // a pop and a spin thrown from the lip: SET (thrown +1, the pop +1); the take-off reads the set off the wall
  let done = false;
  const th = fastAir((r) => (r.wallZone && !done ? ((done = true), { pop: true, popDir: 'up-left' }) : {}));
  assert.ok(th.tk.set && th.tk.set.dir === 'up-left' && ['SET', 'WOUND'].includes(th.tk.tier), `thrown: tier ${th.tk.tier}`);
  const st = th.ev.find((e) => e.type === 'trick-start');
  assert.equal(st && st.tier, 'SET', `thrown: ${st && st.name} ${st && st.tier}`);
});

test('pipe P2: a spin whose first half turn goes up the pipe is an ALLEY-OOP and scores x1.25', () => {
  const air = (popDir) => { let done = false; return fastAir((r) => (r.wallZone && !done ? ((done = true), { pop: true, popDir }) : {})); };
  // the right wall going down the pipe (+z): a right (BS) spin turns from the lip's normal toward -z first
  const alley = air('right'), plain = air('left');
  const a = alley.ev.find((e) => e.type === 'trick-start'), p = plain.ev.find((e) => e.type === 'trick-start');
  assert.ok(a && /^ALLEY-OOP BS /.test(a.name), `right: ${a && a.name}`);
  assert.ok(p && /^FS /.test(p.name), `left: ${p && p.name}`);
  const la = alley.ev.find((e) => e.type === 'land'), lp = plain.ev.find((e) => e.type === 'land');
  const ta = la.tricks.find((x) => x.alley), tp = lp.tricks.find((x) => /FS/.test(x.name));
  assert.ok(ta && tp, `landed ${la.tricks.map((x) => x.name)} / ${lp.tricks.map((x) => x.name)}`);
  const halves = (x) => Number(/(\d+)$/.exec(x.name)[1]) / 180;
  assert.ok(Math.abs(ta.base / halves(ta) - SET.ALLEY_MUL * tp.base / halves(tp)) < 1e-6, `base ${ta.base} (${ta.name}) against ${tp.base} (${tp.name})`);
});

test('pipe P2: control.js on a wall: a diagonal flick pops with popDir, the slow swipe kept down pops on its press edge', () => {
  const q = []; let pd = null;
  const c = createControl({ drain: () => q.splice(0), steer: () => 0, holding: () => false, pressDir: () => pd });
  const up = { mode: 'RIDE', time: 0, wallRide: { ws: 3 } }, down = { mode: 'RIDE', time: 0, wallRide: { ws: -3 } };
  const ahead = { mode: 'RIDE', time: 0, wallRide: null, wallAhead: true }, snow = { mode: 'RIDE', time: 0, wallRide: null };
  const flick = (r, dir) => { q.push({ type: 'flick', dir, t: 0 }); return c.input(r); };
  for (const r of [up, ahead]) {
    const o = flick(r, 'up-left');
    assert.ok(o.pop && o.popDir === 'up-left' && !o.preFlick, 'up the wall or before its foot: a swiped pop');
  }
  for (const r of [down, snow]) {
    const o = flick(r, 'up-right');
    assert.ok(!o.pop && !o.popDir && o.preFlick === 'up-right', 'on the way down or on plain snow: a pre-wind, as before');
  }
  // the press edge: once, on the step the press turns 'up'
  pd = null; c.input(up);
  pd = 'up';
  assert.ok(c.input(up).pop, 'the edge pops');
  assert.ok(!c.input(up).pop, 'kept: no second pop');
  pd = null; c.input(snow); pd = 'up';
  assert.ok(!c.input(snow).pop, 'on plain snow a press up is the nose press, no pop');
});
