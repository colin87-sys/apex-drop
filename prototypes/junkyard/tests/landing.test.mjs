// Control review stage L1 (FABLE-CONTROL-SCHEME-REVIEW section 5, 6.1): the landing ring and the STOMP tap, on the
// real rider off WRC (a mountain kicker, about 2.3 s of air) and the autopilot. The tap only adds: with no touch the
// landing is the same event as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MAGNET_ENTRIES, popZoneAt, landWindow } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { createThumb, mulberry32 } from './thumb.mjs';
import { LANDING, SCORE, BAR } from '../src/config.js';
import { oldDirector } from './fill.mjs';

const DT = 1 / 120;
const K = MAGNET_ENTRIES.find((q) => q.id === 'WRC');

/**
 * Ride WRC with a PERFECT POP. `touches`: times (s, relative to the take-off) of a finger going down; `taps`: of a tap
 * (pop on the snow, tap in the air); `hold`: [from, to] relative to the take-off; `flick`: [dir, at]; `spoil`: twist
 * the body this much (rad) just before the touchdown (a SKETCHY rotation). Records until 0.5 s after the landing.
 */
function ride({ touches = [], taps = [], hold = null, flick = null, spoil = 0, landAt = null, grabTaps = [] } = {}) {
  const r = createRider({ spawn: { x: K.x - Math.sin(K.dir) * 14, z: K.z - Math.cos(K.dir) * 14, heading: K.dir } });
  r.speed = 15;
  const ev = [];
  let popped = false, t0 = null, tl = null, spoiled = false, vyDown = 0;
  const tq = [...touches], pq = [...taps], gq = [...grabTaps];
  for (let i = 0; i < 1200; i++) {
    const inp = { steer: 0 };
    if (!popped && r.mode === 'RIDE' && popZoneAt(r.x, r.z)) { inp.pop = true; popped = true; }
    if (t0 !== null) {
      const ta = r.time + DT - t0; // the step about to run
      if (tq.length && tq[0] <= ta + 1e-9) { tq.shift(); inp.land = true; }
      // a quarter tap in the air (active-reload R2): the finger's down and the grab tap in one step
      if (gq.length && gq[0] <= ta + 1e-9) { gq.shift(); inp.land = true; inp.grabTap = { row: 'top', col: 'right' }; }
      if (pq.length && pq[0] <= ta + 1e-9) { pq.shift(); if (r.mode === 'AIR') inp.tap = true; else { inp.pop = true; inp.popTap = true; } }
      if (hold && ta >= hold[0] && ta < hold[1]) { inp.hold = true; inp.grab = 'indy'; }
      if (flick && Math.abs(ta - flick[1]) < DT / 2) inp.flick = flick[0];
      if (spoil && !spoiled && landAt !== null && ta >= landAt - 0.02 && r.mode === 'AIR') { r.tricks.state.yaw += spoil; spoiled = true; }
    }
    if (r.mode === 'AIR') vyDown = -r.vy;
    r.step(DT, inp);
    for (const e of r.events) { ev.push({ ...e, rel: t0 === null ? null : e.t - t0, meter: r.meter }); if (e.type === 'takeoff' && t0 === null) t0 = e.t; if (e.type === 'land' && tl === null && t0 !== null) tl = e.t; }
    r.events.length = 0;
    if (tl !== null && r.time - tl > 0.5) break;
  }
  const land = ev.find((e) => e.type === 'land');
  return { r, ev, land, vyDown, landAt: tl - t0, stomp: ev.find((e) => e.type === 'stomp'), takeoffs: ev.filter((e) => e.type === 'takeoff').length };
}
const base = ride();
const T = base.landAt; // the touchdown, s after the take-off (the sim is deterministic)
const { W, arm } = landWindow(base.land.airTime, base.vyDown); // (the judge's own: with the fall speed)

test('the window: W and ARM by air time', () => {
  const at = (t) => Math.round(landWindow(t).W * 1000);
  assert.deepEqual([0.6, 1, 2, 3, 4].map(at), [110, 120, 145, 170, 180]);
  assert.equal(Math.round(landWindow(2, 16).W * 1000), 165, 'a fast fall gets FAST_ADD');
  assert.ok(Math.abs(landWindow(2).arm - LANDING.ARM_K * landWindow(2).W) < 1e-12); // ARM_K 3 since active-reload R2
  assert.ok(base.land.airTime > 1.5, `WRC gives ${base.land.airTime.toFixed(2)} s of air`);
});

test('no touch: the land event is the same as with the landing touch switched off, field for field', () => {
  LANDING.ON = false;
  try {
    const off = ride();
    const strip = ({ t, rel, ...e }) => e;
    assert.deepEqual(strip(base.land), strip(off.land));
    assert.equal(base.land.stomp, undefined);
    assert.equal(base.stomp, undefined);
  } finally { LANDING.ON = true; }
});

test('a touch W - 10 ms before the touchdown is STOMPED; W + 10 ms is GOOD; ARM + 10 ms is nothing', () => {
  const s = ride({ touches: [T - (W - 0.01)] });
  assert.equal(s.land.stomp, 'STOMPED');
  assert.equal(s.stomp.kind, 'STOMPED');
  const g = ride({ touches: [T - (W + 0.01)] });
  assert.equal(g.land.stomp, 'GOOD');
  const n = ride({ touches: [T - (arm + 0.02)] });
  assert.equal(n.land.stomp, undefined);
});

test('a tap outside ARM is still a shifty; a tap inside ARM starts no shifty and no grab (TRICK.FILL off)', oldDirector(() => {
  const far = ride({ taps: [T - 0.9], touches: [T - 0.95] });
  assert.ok(far.land.tricks.some((t) => t.name === 'SHIFTY'), far.land.tricks.map((t) => t.name).join());
  const near = ride({ touches: [T - 0.09], taps: [T - 0.03], hold: [T - 0.09, T + 0.1] });
  assert.equal(near.land.stomp, 'STOMPED');
  assert.ok(!near.land.tricks.some((t) => t.name === 'SHIFTY' || t.family === 'grab'), near.land.tricks.map((t) => t.name).join());
}));

test('50 ms after the touchdown: STOMPED; 100 ms after: nothing, and the tap does not pop', () => {
  const late = ride({ touches: [T + 0.05], taps: [T + 0.09] });
  assert.equal(late.land.stomp, undefined, 'the land event is already out');
  assert.equal(late.stomp && late.stomp.kind, 'STOMPED');
  assert.equal(late.stomp.late, true);
  assert.equal(late.takeoffs, 1, 'no pop');
  const after = ride({ touches: [T + 0.1], taps: [T + 0.12] });
  assert.equal(after.stomp, undefined);
  assert.equal(after.takeoffs, 1, 'a tap 120 ms after the touchdown does not pop');
  // past the guard a tap pops again
  const pop = ride({ taps: [T + 0.4] });
  assert.equal(pop.takeoffs, 2, 'a tap 400 ms after the landing pops');
});

test('only the first touch inside ARM counts: tapping through the approach is GOOD', () => {
  const n = Math.floor((arm - 0.01) / 0.06);
  const touches = []; for (let i = n; i >= 0; i--) touches.push(T - 0.01 - 0.06 * i);
  const s = ride({ touches });
  assert.equal(s.land.stomp, 'GOOD', `${touches.length} touches`);
});

test('letting go of a grab in the window is a STOMP, and the grab still scores', () => {
  const s = ride({ hold: [0.3, T - 0.08] });
  assert.equal(s.land.stomp, 'STOMPED');
  assert.ok(s.land.tricks.some((t) => t.family === 'grab'), s.land.tricks.map((t) => t.name).join());
  // a grab let go long before is no landing touch
  const early = ride({ hold: [0.3, 0.9] });
  assert.equal(early.land.stomp, undefined);
});

test('a SKETCHY rotation with a STOMP grades CLEAN, keeps the chain and the speed; without, SKETCHY as before', () => {
  const sk = ride({ flick: ['right', 0.05], spoil: 1.0, landAt: T });
  assert.equal(sk.land.grade, 'SKETCHY');
  const sv = ride({ flick: ['right', 0.05], spoil: 1.0, landAt: T, touches: [T - 0.06] });
  assert.equal(sv.land.grade, 'CLEAN');
  assert.equal(sv.land.saved, true);
  assert.equal(sv.stomp.saved, true);
  assert.ok(sv.land.speed > sk.land.speed * 1.05, `${sv.land.speed.toFixed(2)} vs ${sk.land.speed.toFixed(2)}`);
  assert.ok(sv.r.tricks.state.chain > sk.r.tricks.state.chain, 'the chain kept and raised');
  // a late STOMP saves it too
  const lt = ride({ flick: ['right', 0.05], spoil: 1.0, landAt: T, touches: [T + 0.04] });
  assert.equal(lt.land.grade, 'SKETCHY');
  assert.equal(lt.stomp.grade, 'CLEAN');
  assert.equal(lt.stomp.saved, true);
});

test('scoring: STOMPED multiplies the grade, GOOD a little; a late STOMP adds the difference as its own entry', () => {
  const total = (run) => {
    const sc = createScore();
    for (const e of run.ev) sc.event(e, run.r);
    return sc.out.filter((o) => o.type === 'entry').reduce((a, o) => a + o.pts, 0);
  };
  const plain = ride({ flick: ['left', 0.05] });
  const st = ride({ flick: ['left', 0.05], touches: [T - 0.06] });
  const gd = ride({ flick: ['left', 0.05], touches: [T - (W + 0.02)] });
  const lt = ride({ flick: ['left', 0.05], touches: [T + 0.03] });
  const trickPts = (run) => run.land.tricks.reduce((a, t) => a + t.base * (t.mult || 1), 0);
  const g = { PERFECT: SCORE.GRADE_PERFECT, CLEAN: 1, SKETCHY: SCORE.GRADE_SKETCHY }[plain.land.grade];
  const pp = total(plain);
  assert.ok(Math.abs(total(st) - pp - trickPts(st) * g * (LANDING.STOMP_MUL - 1)) < 1, `stomped ${total(st)} vs ${pp}`);
  assert.ok(Math.abs(total(gd) - pp - trickPts(gd) * g * (LANDING.GOOD_MUL - 1)) < 1, `good ${total(gd)} vs ${pp}`);
  assert.ok(Math.abs(total(lt) - total(st)) < 1, `late ${total(lt)} vs ${total(st)}`);
});

test('the landing view: the window seen before the touchdown, nothing under MIN_AIR', () => {
  const r = createRider({ spawn: { x: K.x - Math.sin(K.dir) * 14, z: K.z - Math.cos(K.dir) * 14, heading: K.dir } });
  r.speed = 15;
  let popped = false, seen = null, minLeft = Infinity;
  for (let i = 0; i < 1000 && !r.events.some((e) => e.type === 'land'); i++) {
    const inp = { steer: 0 };
    if (!popped && r.mode === 'RIDE' && popZoneAt(r.x, r.z)) { inp.pop = true; popped = true; }
    r.step(DT, inp);
    const v = r.landView();
    if (v) { seen = v; minLeft = Math.min(minLeft, v.left); }
  }
  assert.ok(seen, 'a landing view in the air');
  assert.ok(seen.W > 0 && seen.arm === LANDING.ARM_K * seen.W && seen.Wd <= seen.W);
  assert.ok(minLeft < 0.02, `the per-step prediction gets to the touchdown (${minLeft.toFixed(3)} s)`);
  assert.equal(r.landView(), null, 'none on the snow');
});

test('simulated thumbs: a finger going down in the air is a landing touch; a tap on the snow is a tap pop', () => {
  for (let i = 0; i < 20; i++) {
    const h = createThumb({ mode: 'AIR', rnd: mulberry32(50 + i) });
    h.tap();
    h.run(30);
    assert.equal(h.seen('land').length, 1, 'one landing touch for one tap');
    h.mode = 'RIDE';
    const from = h.frames.length;
    h.tap();
    h.run(30);
    assert.ok(h.frames.slice(from).some((f) => f.input.pop && f.input.popTap), 'tap pop');
  }
});

test('the autopilot with `lands` stomps nearly every air of 0.5 s or more; without it never touches', () => {
  for (const lands of [true, false]) {
    const r = createRider();
    const ap = createAutopilot({ line: 'main', lands });
    let airs = 0, stomped = 0, good = 0;
    for (let t = 0; t < 180; t += DT) {
      r.step(DT, ap.input(r));
      for (const e of r.events) {
        if (e.type === 'land' && e.airTime >= LANDING.MIN_AIR) airs++;
        if (e.type === 'stomp') { if (e.kind === 'STOMPED') stomped++; else good++; }
      }
      r.events.length = 0;
    }
    if (!lands) { assert.equal(stomped + good, 0); continue; }
    assert.ok(airs >= 10, `${airs} airs`);
    assert.ok(stomped >= airs * 0.95, `STOMPED ${stomped} of ${airs} airs (GOOD ${good})`);
  }
});

// ---- active-reload plan R2: the timing bar's rules (jams are never a bail and cost only the bonus)
const CUT = T - BAR.GRAB_LAST;
test('R2: a grab tap after the cut-off with no grab on is a grab jam; the landing tap still STOMPS', () => {
  const at = T - arm - 0.03;
  assert.ok(at > CUT, `the tap (${at.toFixed(2)}) is after the cut-off (${CUT.toFixed(2)})`);
  const o = ride({ grabTaps: [at], touches: [T - 0.05] });
  assert.ok(o.ev.some((e) => e.type === 'grab-jam'), 'a grab-jam event');
  assert.ok(!o.ev.some((e) => e.type === 'grab-latch'), 'no grab');
  assert.equal(o.stomp && o.stomp.kind, 'STOMPED');
  assert.equal(o.land.grade, base.land.grade);
});

test('R2: with a grab on, a tap before the pale block is an early landing jam: the no-touch grade and speed, no STOMP after it', () => {
  const grab = ride({ grabTaps: [0.4] });
  const o = ride({ grabTaps: [0.4], touches: [T - arm - 0.03, T - 0.05] });
  assert.ok(o.ev.some((e) => e.type === 'land-jam' && e.when === 'EARLY'));
  assert.ok(!o.stomp, 'the landing tap was spent');
  assert.equal(o.land.grade, grab.land.grade);
  assert.ok(Math.abs(o.land.speed - grab.land.speed) < 1e-9, 'no speed lost');
  assert.equal(o.land.tricks.filter((t) => t.family === 'grab').length, 1, 'the grab still scores');
});

test('R2: a tap shortly after the touchdown (after the STOMP window) is a late jam; nothing else changes', () => {
  const o = ride({ touches: [T + 0.1] });
  assert.ok(o.ev.some((e) => e.type === 'land-jam' && e.when === 'LATE'));
  assert.ok(!o.stomp);
  assert.equal(o.land.grade, base.land.grade);
  assert.ok(Math.abs(o.r.speed - base.r.speed) < 1e-9, 'no speed lost');
  assert.equal(o.takeoffs, 1, 'and no pop');
});

test('R2: a tap in the lime block is PERFECT GRAB (PEAKED) and fills the meter BAR.PERFECT_GRAB_METER more', () => {
  // the lime block on this air, from the rider's own layout at the top
  const probe = ride({ grabTaps: [0.3] });
  const peaked = [];
  for (let at = 0.3; at < CUT; at += 0.05) { const o = ride({ grabTaps: [at] }); const l = o.ev.find((e) => e.type === 'grab-latch'); peaked.push([at, !!(l && l.peaked), l ? l.meter : NaN]); }
  const hit = peaked.find((x) => x[1]), miss = peaked.find((x) => !x[1]);
  assert.ok(hit && miss, peaked.map((x) => `${x[0].toFixed(2)}${x[1] ? '*' : ''}`).join(' '));
  assert.ok(Math.abs(hit[2] - miss[2] - BAR.PERFECT_GRAB_METER) < 1e-9, `meter ${hit[2].toFixed(3)} against ${miss[2].toFixed(3)}`);
  assert.ok(probe.land);
});

test('R2: the gold block shrinks with the tricks (d), never under W_FLOOR; ARM does not', () => {
  const w = landWindow(2, 0), w8 = landWindow(2, 0, 0.8), w1 = landWindow(0.8, 0, 0.8);
  assert.ok(Math.abs(w8.Wd - 0.8 * w.W) < 1e-12 && w8.arm === w.arm);
  assert.equal(w1.Wd, BAR.W_FLOOR);
});
