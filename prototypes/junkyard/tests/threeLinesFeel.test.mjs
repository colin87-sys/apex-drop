// THREE LINES feel pass (coin's phone ride, 9 Dec): the sharp carve against Shredders' turn law, a pop short of a kicker's ramp kept for its lip, a tap beside
// or across a rail hopping onto it, the deep snow sink, and the air's own clock. Numbers: tools/threelines/feel.mjs and tools/threelines/railsnap.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'threelines';
const TL = await import('../src/park/layout/threelines/index.js');
const L = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const { SIM, RIDE, worldRate, airClockOn, GESTURE } = await import('../src/config.js');
const { turnRate, shredRate, flyKicker } = await import('../tools/threelines/feel.mjs');
const DT = 1 / 120, base = (id) => String(id).split('.')[0];

test('FE1: at full steer the carve is the engine\'s own up to 16 m/s and Shredders\' 45 degree lean above it (within 3%)', () => {
  for (const v of [8, 12, 16]) assert.ok(Math.abs(turnRate(v) - RIDE.TURN_RATE * Math.min(RIDE.TURN_SCALE_MAX, RIDE.TURN_SPEED_REF / v)) < 0.02, `v ${v}: ${turnRate(v)}`);
  for (const v of [20, 28]) assert.ok(Math.abs(turnRate(v) / shredRate(v) - 1) < 0.03, `v ${v}: ${turnRate(v)} against ${shredRate(v)}`);
  assert.ok(20 / turnRate(20) < 12 && 28 / turnRate(28) < 17, 'radius 11.5 m at 20 m/s and 16.3 at 28 (was 13.9 and 27.2)');
});

test('FE2: a small steer turns as before (the extra comes in with steer squared)', () => {
  const v = 24, old = RIDE.TURN_RATE * Math.max(RIDE.TURN_SCALE_MIN, RIDE.TURN_SPEED_REF / v);
  assert.ok(Math.abs(turnRate(v, 0.2) - 0.2 * old) < 0.03 * old, `steer 0.2: ${turnRate(v, 0.2)} against ${0.2 * old}`);
  assert.ok(turnRate(v, -1) < -1.2 * old, 'and it is the same to the left');
});

test('FE3: a tap 0.4 to 1.0 s before a Peak Park line kicker\'s lip is kept for the lip (it was an ollie on the flat and no pop at the lip)', () => {
  for (const k of L.KICKERS.filter((q) => q.line === 'peak' && q.role === 'line')) for (const lead of [0.4, 0.6, 0.8, 1.0]) {
    const f = flyKicker(k, lead);
    assert.ok(f && (f.kind === 'pop' || f.kind === 'perfect-pop'), `${k.id} at ${lead} s: ${f ? f.kind : 'no flight'}`);
  }
});

test('FE4: with no tap a kicker\'s flight is unchanged by the pass (Jump Takeoff 06: 28.7 m)', () => {
  const f = flyKicker(L.KICKERS.find((q) => q.id === 'PEAK-go3331'), 'none');
  // (29.6 m since the movement port's ground law runs on the speed along the snow (PARAMS.slopeTravel): the run-in arrives 0.3 m/s faster; the pack flies 30.0)
  assert.ok(f && f.kind === 'lip' && Math.abs(f.dist - 29.6) < 0.5, `${f && f.dist}`);
});

/** Riding along rail q, `off` m to its side, one tap beside the point `frac` along it: does it grind q (or its twin)? */
function besideHop(q, off, frac = 0.25) {
  const p = q.pts, a = p[0], b = p[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
  const len = Math.hypot(p[p.length - 1][0] - a[0], p[p.length - 1][1] - a[1]), ax = a[0] + tx * len * frac, az = a[1] + tz * len * frac;
  const px = ax + tz * off, pz = az - tx * off, x0 = px - tx * 8.4, z0 = pz - tz * 8.4;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: Math.atan2(tx, tz) } }); r.speed = 12;
  let tapped = false, seen = 0;
  for (let t = 0; t < 3; t += DT) {
    const inp = {};
    if (!tapped && (px - r.x) * tx + (pz - r.z) * tz < 0.2) { tapped = true; inp.pop = true; }
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) if (r.events[seen].type === 'grind' && tapped) return base(r.events[seen].rail);
  }
  return null;
}
test('FE5: a tap 1.5 m beside Maple\'s first street rail and Peak\'s flat pipe go9655 hops onto them', () => {
  for (const id of ['MAPLE-cat138', 'PEAK-go9655']) for (const off of [-1.5, 1.5]) {
    const q = L.RAILS.find((r) => r.id === id);
    assert.equal(besideHop(q, off), id, `${id} from ${off} m`);
  }
});

test('FE6: no tap, no snap: riding 1.5 m beside a neighbour rail with no input never grinds it', () => {
  const q = L.RAILS.find((r) => r.id === 'PEAK-go8397'), p = q.pts, a = p[0], b = p[p.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
  const x0 = a[0] + tz * 1.5 - tx * 6, z0 = a[1] - tx * 1.5 - tz * 6;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: Math.atan2(tx, tz) } }); r.speed = 12;
  for (let t = 0; t < 2.5; t += DT) r.step(DT, {});
  assert.ok(!r.events.some((e) => e.type === 'grind'));
});

test('FE7: the parameters are this map\'s only, deep snow sinks Shredders\' 0.1 m, and the air runs on the snow\'s clock (Shredders\' gravity 10 for the player: movement port, coin 11 Dec)', () => {
  assert.equal(TL.PARAMS.surfaces.deep.sink, 0.1);
  assert.ok(TL.PARAMS.turn && TL.PARAMS.popApproach && TL.PARAMS.railSnap);
  assert.ok(!airClockOn());
  assert.ok(Math.abs(worldRate(0) - SIM.WORLD_RATE) < 1e-12 && Math.abs(worldRate(1) - Math.sqrt(SIM.AIR_G / 15)) < 1e-12);
  assert.ok(Math.abs(15 * worldRate(1) ** 2 - 10) < 1e-9 && Math.abs(15 * worldRate(0) ** 2 - 10) < 1e-9);
  assert.equal(GESTURE.FLICK_MS_AIR, 280);
});
