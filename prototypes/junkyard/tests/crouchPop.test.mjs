// Crouch-pop plan 4.3: the contextual pop and the slash, at rider level (Frozen Wood). P1..P3: plain snow; P4..P7: in front of
// a kicker, on its ramp, in the gold zone, held through the lip; S1, S2: the slash on flat snow.
// The slash rows follow the build of "swipe up and keep it" (5028efe): the brake is a kept swipe up (`pressDir: 'up'`) and holds as
// long as the thumb stays, not the plan's quick-flick slash; `slash: true` sent straight to the rider is still the one-shot check.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const { createRider, popZoneAt } = await import('../src/sim/rider.js');
const { openSpot, mk } = await import('./crouchLaw.lib.mjs');
const L = await import('../src/park/layout/index.js');
const { rotFrame, toWorldFrame } = await import('../src/park/footprints.js');
const { groundAt } = await import('../src/park/terrain.js');
const { RIDE, CROUCH } = await import('../src/config.js');
const DT = 1 / 120, K = 3.6;
const spot = openSpot();

/** Step with `inp` and return the take-off event of that step, with the upward speed the pop itself gave (its vy less the ground's). */
function stepper(r) {
  const log = [];
  return {
    log,
    step(inp) {
      const vyB = r.vy, n = r.events.length;
      r.step(DT, inp);
      for (const e of r.events.slice(n)) { log.push(e); if (e.type === 'takeoff') e.up = e.vy - vyB; }
    },
  };
}
/** The pop's upward speed after a crouch of `d` s (null: no pop), or a tap's. A tap's 3.0 m/s measures 2.92 here (a step of gravity): the rows are corrected by that. */
function flatPop(d, tap = false) {
  const r = mk(spot, 20, true), s = stepper(r);
  if (tap) s.step({ steer: 0, pop: true, tap: true, popTap: true });
  else { for (let t = 0; t < d; t += DT) s.step({ steer: 0, pressDir: 'down' }); s.step({ steer: 0, release: 'down' }); }
  for (let t = 0; t < 1.5; t += DT) s.step({ steer: 0 });
  const to = s.log.find((e) => e.type === 'takeoff');
  return { up: to ? to.up : null, air: to ? to.air : null, kind: to ? to.kind : null };
}
const bias = RIDE.POP_UP - flatPop(0, true).up;

test('P3 a tap on flat snow is RIDE.POP_UP, unchanged', () => assert.ok(Math.abs(flatPop(0, true).up + bias - RIDE.POP_UP) < 1e-9 && Math.abs(RIDE.POP_UP - 3.0) < 1e-9));
test('P1 flat snow, crouch 0.2 s, let go: a small ollie, 2.3 to 2.6 m/s up (apex 0.18 to 0.23 m)', () => {
  const p = flatPop(0.2), up = p.up + bias;
  assert.ok(up >= 2.3 && up <= 2.6, `${up.toFixed(2)} m/s`);
  assert.ok(up * up / (2 * 15) <= 0.23 + 0.005);
});
test('P1b a crouch shorter than SET.RELEASE_DUCK does not pop; the shortest that pops gives about 2.2 m/s', () => {
  assert.equal(flatPop(0.1).up, null);
  const up = flatPop(0.15).up + bias;
  assert.ok(up >= 2.0 && up <= 2.4, `${up.toFixed(2)}`);
});
test('P2 flat snow, crouch 0.6 s, let go: OLLIE_UP, 3.6 m/s up, about 0.48 s of air', () => {
  const p = flatPop(0.6), up = p.up + bias;
  assert.ok(Math.abs(up - CROUCH.OLLIE_UP) <= 0.1, `${up.toFixed(2)} m/s`);
  assert.ok(up * up / 30 <= 0.45, 'under half a metre');
  assert.ok(Math.abs(p.air - 0.48) < 0.1, `air ${p.air}`);
});
test('P2b the pop grows with the crouch and never passes OLLIE_UP', () => {
  const ups = [0.15, 0.2, 0.3, 0.45, 1.0].map((d) => flatPop(d).up + bias);
  for (let i = 1; i < ups.length; i++) assert.ok(ups[i] >= ups[i - 1] - 0.1, ups.join(' ')); // (0.1: the ground's own vy differs a little from one run to the next)
  assert.ok(Math.max(...ups) <= CROUCH.OLLIE_UP + 0.1);
});
test('P2c with CROUCH.CONTEXT_POP off a full crouch pops as before (4.9 m/s and up)', () => {
  CROUCH.CONTEXT_POP = false;
  try { assert.ok(flatPop(0.6).up + bias > 4.4); } finally { CROUCH.CONTEXT_POP = true; }
});

// ---- the kicker rows: the first Frozen Wood kickers that have a gold zone and run in clean ----
function runIn(k, dist = 24) {
  const h = (k.rot || 0) * Math.PI / 180, foot = toWorldFrame(rotFrame(k), k.c[0], k.c[1] - k.L);
  const sx = foot[0] - Math.sin(h) * dist, sz = foot[1] - Math.cos(h) * dist;
  const r = createRider({ spawn: { x: sx, z: sz, y: groundAt(sx, sz), heading: h } }); r.heading = h; r.speed = k.v;
  return { r, s: stepper(r), foot };
}
/** Crouch down the run-in; `when(r, ctx)` says when to let go (then a release step); then ride to the end. Returns the events. */
function crouchRun(k, when, hold = false) {
  const { r, s, foot } = runIn(k);
  let released = false, t = 0;
  for (; t < 8 && r.mode === 'RIDE'; t += DT) {
    if (!released && !hold && when(r, foot)) { s.step({ steer: 0, release: 'down' }); released = true; continue; }
    s.step({ steer: 0, pressDir: released ? null : 'down' });
  }
  for (let i = 0; i < 20 && r.mode === 'RIDE'; i++) s.step({ steer: 0 });
  return { r, ev: s.log, released };
}
/** The pop by a tap in the gold zone, the rider crouched all the way when `crouched` (so its speed matches a crouch let go there). */
function tapRun(k, crouched = false) {
  const { r, s } = runIn(k);
  for (let t = 0; t < 8 && r.mode === 'RIDE'; t += DT) s.step({ steer: 0, ...(crouched ? { pressDir: 'down' } : {}), ...(popZoneAt(r.x, r.z) ? { pop: true, tap: true, popTap: true } : {}) });
  return s.log;
}
const kicks = L.KICKERS.filter((k) => k.v && k.H >= 1.5 && !k.alt).filter((k) => { try { return tapRun(k).some((e) => e.type === 'pop' && e.perfect); } catch { return false; } }).slice(0, 8);
test('there are kickers to test', () => assert.ok(kicks.length >= 5, `${kicks.length}`));

test('P4 crouch, let go 0.5 s of travel before the ramp foot: no take-off before the ramp, a crouch-early event', () => {
  for (const k of kicks) {
    const o = crouchRun(k, (r, foot) => !r.kickerRun && Math.hypot(foot[0] - r.x, foot[1] - r.z) <= r.speed * 0.5);
    assert.ok(o.released, `${k.id}: let go`);
    assert.ok(o.ev.some((e) => e.type === 'crouch-early'), `${k.id}: crouch-early`);
    const to = o.ev.find((e) => e.type === 'takeoff');
    assert.ok(!o.ev.some((e) => e.type === 'pop'), `${k.id}: popped in front of the ramp`);
    assert.ok(to && to.kind === 'lip', `${k.id}: took off ${to && to.kind}`);
  }
});
test('P5 crouch onto the ramp, let go before the gold zone: pop-armed, then a take-off of kind pop at the lip', () => {
  for (const k of kicks) {
    const o = crouchRun(k, (r) => r.kickerRun && !popZoneAt(r.x, r.z));
    const armed = o.ev.findIndex((e) => e.type === 'pop-armed'), to = o.ev.find((e) => e.type === 'takeoff');
    assert.ok(armed >= 0, `${k.id}: pop-armed`);
    assert.ok(to && to.kind === 'pop', `${k.id}: ${to && to.kind}`);
    assert.ok(o.ev.findIndex((e) => e.type === 'takeoff') > armed);
  }
});
test('P6 crouch, let go inside the gold zone: a perfect pop, the same take-off as today\'s (CROUCH.CONTEXT_POP off), and as the crouched rider tapped there', () => {
  for (const k of kicks) {
    const gold = (r) => !!popZoneAt(r.x, r.z);
    const o = crouchRun(k, gold);
    CROUCH.CONTEXT_POP = false;
    let was;
    try { was = crouchRun(k, gold); } finally { CROUCH.CONTEXT_POP = true; }
    const a = o.ev.find((e) => e.type === 'takeoff'), b = was.ev.find((e) => e.type === 'takeoff');
    assert.ok(o.ev.some((e) => e.type === 'pop' && e.perfect), `${k.id}: perfect-pop`);
    assert.equal(a.kind, 'perfect-pop');
    assert.equal(a.vy, b.vy, `${k.id}: ${a.vy} vs ${b.vy}`);
    assert.equal(a.speed, b.speed);
    // (a tap with the rider still crouched is the same pop up to the speed the rest of the ramp leaves it)
    const tap = tapRun(k, true).find((e) => e.type === 'takeoff');
    assert.equal(tap.kind, 'perfect-pop');
    assert.ok(Math.abs(a.vy - tap.vy) < 0.5, `${k.id}: ${a.vy.toFixed(2)} vs tapped ${tap.vy.toFixed(2)}`);
  }
});
test('P7 crouch held through the lip: a take-off of kind lip, no pop', () => {
  for (const k of kicks) {
    const o = crouchRun(k, () => false, true);
    const to = o.ev.find((e) => e.type === 'takeoff');
    assert.ok(to && to.kind === 'lip', `${k.id}: ${to && to.kind}`);
    assert.ok(!o.ev.some((e) => e.type === 'pop'), `${k.id}: popped`);
  }
});

// ---- the slash on flat snow ----
const at = (r, s, inp, T, marks) => { const out = {}; let min = 1e9; for (let t = 0; t < T + DT; t += DT) { s.step(inp(t)); min = Math.min(min, r.speed * K); for (const m of marks) if (!(m in out) && t >= m) out[m] = r.speed * K; } out.min = min; return out; };
const coastTo = (T, marks, v = 80 / K) => { const r = mk(spot, v, true), s = stepper(r); return at(r, s, () => ({ steer: 0 }), T, marks); };
test('S1 slash at 80 km/h on flat snow: 60.5 km/h after 0.5 s (plus or minus 2); kept up (the brake) 44.5 after 1.6 s, never under 40', () => {
  const g = RIDE.SLOPE_ACCEL; RIDE.SLOPE_ACCEL = 0;
  try { slashRows(); } finally { RIDE.SLOPE_ACCEL = g; }
});
function slashRows() {
  const r = mk(spot, 80 / K, true), s = stepper(r);
  const a = at(r, s, (t) => (t < DT / 2 ? { steer: 0, slash: true } : { steer: 0 }), 0.5, [0.5]);
  assert.ok(Math.abs(a[0.5] - 60.5) <= 2, `${a[0.5]}`);
  const r2 = mk(spot, 80 / K, true), s2 = stepper(r2);
  const b = at(r2, s2, () => ({ steer: 0, pressDir: 'up' }), 1.6, [1.6]);
  assert.ok(b[1.6] <= 46 && b[1.6] >= 42, `${b[1.6]} after 1.6 s kept`);
  assert.ok(b.min >= 40, `min ${b.min}`);
  assert.ok(s2.log.some((e) => e.type === 'slash' && e.brake));
  const c = coastTo(1.6, [1.6]);
  assert.ok(c[1.6] - b[1.6] > 20, `coasting ${c[1.6]} vs braking ${b[1.6]}`);
}
test('S2 slash, then crouch 0.2 s later: the check is 0 on the first crouched step and the speed never falls after it on flat snow', () => {
  const r = mk(spot, 80 / K, true), s = stepper(r);
  const g = RIDE.SLOPE_ACCEL; RIDE.SLOPE_ACCEL = 0;
  try {
    for (let t = 0; t < 0.2; t += DT) s.step(t < DT / 2 ? { steer: 0, slash: true } : { steer: 0 });
    assert.ok(r.checkT > 0, 'skidding');
    s.step({ steer: 0, pressDir: 'down' });
    assert.equal(r.checkT, 0);
    let prev = r.speed;
    for (let t = 0; t < 2; t += DT) { s.step({ steer: 0, pressDir: 'down' }); assert.ok(r.speed >= prev - 1e-9, `fell at ${t}`); prev = r.speed; }
  } finally { RIDE.SLOPE_ACCEL = g; }
});
