// Trick-depth stage 1 in the real rider: the stance pad on a rail, switch-ups, spin OUT with the quarter credit,
// spin ON from a pre-wind hop-on, and stances never changing rail speed. The autopilot (steer 0, no press on rails)
// rides every rail 50-50 as before; tests/flow.test.mjs and lines.test.mjs check its runs are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutopilot } from '../src/sim/autopilot.js';
import { LAP, gardenRider } from './garden.mjs';

const DT = 1 / 120;

/**
 * Ride the left Garden line with the autopilot; on the first rail of `rail` (or the first grind) hand over to
 * `onRail(r, t, input)` for each step until the rail ends. Returns the rider and the events.
 */
function ride({ onRail = null, before = null, rail = null } = {}) {
  const r = gardenRider();
  const ap = createAutopilot({ line: LAP.left, railPops: false });
  let t = 0, railT = -1, done = false;
  while (t < 40 && !done) {
    let input = ap.input(r);
    if (r.mode === 'GRIND' && r.grind.kind === 'rail' && (!rail || r.grind.q.id === rail) && onRail && railT !== null) {
      if (railT < 0) railT = 0;
      input = onRail(r, railT, input) || input;
      railT += DT;
    } else if (railT >= 0 && r.mode !== 'GRIND') { railT = null; }
    if (before && r.mode === 'RIDE' && railT === -1) input = before(r, t, input) || input;
    r.step(DT, input);
    t += DT;
    if (railT === null && r.mode === 'RIDE') done = true;
  }
  return { r, ev: r.events };
}
const firstGrindEnd = (ev) => ev.find((e) => e.type === 'grind-end');

test('a no-input grind is 50-50 with the old points, and a stance held scores by its name', () => {
  const plain = firstGrindEnd(ride({ onRail: () => ({ steer: 0 }) }).ev);
  assert.equal(plain.sum.name, '50-50');
  assert.ok(Math.abs(plain.sum.points - (100 + 300 * plain.sum.time)) < 1e-6);
  const tail = firstGrindEnd(ride({ onRail: (r, t) => ({ steer: t > 0.05 ? -0.6 : 0, pressDir: t > 0.05 ? 'down' : null }) }).ev);
  assert.equal(tail.sum.name, 'TAIL SLIDE');
  assert.ok(tail.sum.points > plain.sum.points);
});

test('stances do not change rail speed', () => {
  const speeds = [];
  for (const f of [() => ({ steer: 0 }), () => ({ steer: -0.7, pressDir: 'up' }), (r, t) => ({ steer: 0.7, pressDir: t % 0.4 < 0.2 ? 'down' : null })]) {
    const { ev } = ride({ onRail: f });
    const end = ev.findIndex((e) => e.type === 'grind-end');
    speeds.push(ev.slice(end).find((e) => e.type === 'takeoff').speed);
  }
  assert.ok(Math.abs(speeds[0] - speeds[1]) < 1e-9 && Math.abs(speeds[0] - speeds[2]) < 1e-9, speeds.join());
});

test('switch-up: a flick down mid-rail flips switch once, stays on the rail and counts', () => {
  const { r, ev } = ride({ onRail: (rr, t) => ({ steer: 0, switchUp: Math.abs(t - 0.2) < DT / 2, flipPress: Math.abs(t - 0.2) < DT / 2 }) });
  const su = ev.filter((e) => e.type === 'switch-up');
  assert.equal(su.length, 1);
  const end = firstGrindEnd(ev);
  assert.equal(end.sum.switchUps, 1);
  assert.ok(end.sum.multiplier >= 1.25);
  assert.equal(end.how, 'end', 'still rode it to the end');
});

test('spin OUT: hold a boardslide, flick left: a 270 OUT; flick right from it: no quarter', () => {
  const out = (dir) => {
    const { ev } = ride({ onRail: (rr, t) => ({ steer: -0.6, flick: Math.abs(t - 0.3) < DT / 2 ? dir : null }) });
    const end = firstGrindEnd(ev);
    const land = ev.slice(ev.indexOf(end)).find((e) => e.type === 'land');
    return { end, land };
  };
  const l = out('left');
  assert.equal(l.end.sum.last, 'boardslide');
  const spin = l.land.tricks.find((t) => / OUT$/.test(t.name));
  assert.ok(spin, l.land.tricks.map((t) => t.name).join());
  assert.match(spin.name, /270 OUT$/);
  const rr = out('right');
  const s2 = rr.land.tricks.find((t) => / OUT$/.test(t.name));
  assert.ok(s2 && /180 OUT$/.test(s2.name), rr.land.tricks.map((t) => t.name).join());
});

test('spin ON: a quiet side flick just before the hop-on spins onto the rail, named ON', () => {
  // when the first hop-on happens in a plain run; then a flick 0.15 s before it
  const plain = ride({ onRail: () => null });
  assert.ok(plain.ev.some((e) => e.type === 'hop'), 'the line hops onto a rail');
  let tHop = null;
  { const r = gardenRider(); const ap = createAutopilot({ line: LAP.left, railPops: false }); let t = 0; while (t < 40 && tHop === null) { const n = r.events.length; r.step(DT, ap.input(r)); t += DT; if (r.events.slice(n).some((e) => e.type === 'hop')) tHop = t; } }
  assert.ok(tHop !== null);
  const { ev } = ride({ before: (r, t, inp) => (Math.abs(t - (tHop - 0.15)) < DT / 2 ? { ...inp, preFlick: 'left' } : inp), onRail: (rr, t) => ({ steer: -0.6 }) });
  const land = ev.find((e) => e.type === 'land' && e.rail);
  assert.ok(land, 'locked on');
  const on = land.tricks.find((t) => / ON$/.test(t.name));
  assert.ok(on, land.tricks.map((t) => t.name).join() || 'no tricks');
  assert.ok(['PERFECT', 'CLEAN'].includes(land.grade), land.grade);
});
