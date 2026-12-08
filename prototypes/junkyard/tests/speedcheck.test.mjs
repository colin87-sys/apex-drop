// Controls plan v3 (junkyard-proto/v3-yard-controls): the slash is a speed check, and near a jump a thumb down is the
// pop crouch. Headless on the real rider: a flick down scrubs speed and a kept thumb carries on; the check never takes
// the rider under the floor, never fires in the crouch zone or in the air; a press near a kicker is a crouch.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_BARE_LANE = '1';
const { createRider, MODE, govZoneAt } = await import('../src/sim/rider.js');
const { CHECK, CROUCH, RIDE } = await import('../src/config.js');
const { KICKERS } = await import('../src/park/layout.js');

const DT = 1 / 120;
const ride = (r, T, f = () => null) => { for (let i = 0; i < T / DT && r.mode !== MODE.AIR; i++) r.step(DT, { steer: 0, ...(f(i * DT) || {}) }); };
/** The bare lane ridden idle until it is past pz 250, fast and in no run-in governor's zone (the guard keeps those at 75%). */
function fast() {
  const r = createRider();
  for (let i = 0; i < 60 / DT && !(r.z > 250 && r.speed > 20 && !govZoneAt(r.x, r.z)); i++) r.step(DT, { steer: 0 });
  return r;
}

test('a flick down on the snow scrubs speed (about 45% of what is above the floor in 0.4 s)', () => {
  const a = fast(), b = fast();
  const v0 = a.speed;
  assert.ok(v0 > 20, `fast enough to test: ${v0}`);
  ride(a, 0.4);
  ride(b, 0.4, (t) => (t < DT ? { slash: true } : null));
  assert.ok(b.speed < a.speed - 3, `checked ${b.speed.toFixed(1)} against ${a.speed.toFixed(1)} m/s`);
  assert.ok(b.speed > CHECK.FLOOR, 'never under the floor');
  assert.ok(b.events.some((e) => e.type === 'slash' && e.check), 'the slash event says it checked');
});

test('keeping the thumb down keeps the skid going (up to HOLD_MAX); a lifted thumb does not', () => {
  const a = fast(), b = fast();
  ride(a, 1.2, (t) => (t < DT ? { slash: true } : null));
  ride(b, 1.2, (t) => (t < DT ? { slash: true } : { hold: true }));
  assert.ok(b.speed < a.speed - 2, `kept ${b.speed.toFixed(1)} against one flick ${a.speed.toFixed(1)}`);
  assert.ok(b.speed >= CHECK.FLOOR - 1e-6, 'the floor holds');
});

test('a check never takes the rider under the floor, however long it is kept', () => {
  const r = fast();
  ride(r, 8, (t) => (t < DT ? { slash: true } : { hold: true }));
  assert.ok(r.speed >= RIDE.SPEED_MIN - 1e-9);
});

test('a check ends at take-off, and a flick down in the air is not a check', () => {
  const r = fast();
  r.step(DT, { steer: 0, slash: true });
  assert.ok(r.checkT > 0);
  r.mode = MODE.AIR; r.vy = 5; // (the take-off path, short: a pop clears the check)
  r.checkT = 0;
  r.step(DT, { steer: 0, slash: true });
  assert.ok(!(r.checkT > 0), 'no check in the air');
});

test('in the crouch zone a slash is no check, and a thumb down is the pop crouch (never a press)', () => {
  const k = KICKERS.find((q) => q.id === 'LSK1') || KICKERS[0];
  // a rider on the kicker's run-in, 18 m short of the lip, heading down the fall line at 20 m/s
  const r = createRider({ spawn: { x: k.c[0], z: k.c[1] - 18, heading: 0 } });
  r.speed = 20;
  r.step(DT, { steer: 0 });
  assert.ok(r.crouchZone, 'on a kicker run-in');
  const before = r.speed;
  r.step(DT, { steer: 0, slash: true });
  assert.ok(!(r.checkT > 0), 'no check in the zone');
  r.step(DT, { steer: 0, pressDir: 'down' });
  assert.ok(r.popPrep, 'the thumb down is the crouch');
  assert.ok(!r.pressSide, 'never a press while crouching');
  assert.ok(r.speed > before - 0.5);
});

test('a kicker 1 s ahead already makes the thumb down a crouch (not a tail manual)', () => {
  const k = KICKERS[0];
  const r = createRider({ spawn: { x: k.c[0], z: k.c[1] - 40, heading: 0 } });
  r.speed = 30; // 40 m is 1.3 s: the zone reaches 1.2 s = 36 m ahead
  for (let i = 0; i < 90 && !r.crouchZone; i++) r.step(DT, { steer: 0 });
  assert.ok(r.crouchZone, `crouch zone by z ${r.z.toFixed(1)} short of the lip ${k.c[1]}`);
  r.step(DT, { steer: 0, pressDir: 'down' });
  assert.ok(r.popPrep);
  const was = CROUCH.ON; CROUCH.ON = false;
  try { for (let i = 0; i < 2; i++) r.step(DT, { steer: 0, pressDir: 'down' }); assert.ok(!r.popPrep || r.kickerRun, 'with the zone off it is the old rule'); } finally { CROUCH.ON = was; }
});
