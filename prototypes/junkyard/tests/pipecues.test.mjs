// Pipe plan P3 (v2-pipe2/FABLE-PIPE-CONTROLS-PLAN.md 2.2, 2.10 to 2.12): the cues. The lip marker (its ring is gone
// since the active-reload plan's A4) from
// the lock to the lip, the events the HUD names (MORE ANGLE, MORE SPEED, the height over the lip, the pop taken),
// the pipe hints, the crouch on a locked wall and the autopilot's showcase (a swiped pop every second wall).
// (A9, the HUD text at every take-off on real touch, is tools/touch-check.mjs --only pipe-.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { buildLipMarker } from '../src/render/fx.js';
import { riderState } from '../src/render/riderAnim.js';
import { HINTS } from '../src/ui/hints.js';

const DT = 1 / 120, DEG = Math.PI / 180;

/** A line held at `deg` from the pipe's axis at `kmh` into the right wall: its events, and `each(r)` every step. */
function line(kmh, deg, { input = () => ({}), each = () => {}, maxT = 5 } = {}) {
  const r = createRider({ spawn: { x: -85, z: 1000, heading: -deg * DEG } });
  r.speed = kmh / 3.6;
  let t = 0, done = false;
  while (t < maxT && !done) {
    if (!r.wallRide && r.mode === MODE.RIDE && r.time < 2) r.heading = -deg * DEG;
    r.step(DT, input(r) || {}); t += DT;
    each(r);
    done = r.events.some((e) => e.type === 'land' || (e.type === 'wall' && e.kind));
  }
  return r;
}

test('pipe P3: a line too shallow to lock says MORE ANGLE; a locked wall too slow for its lip says MORE SPEED', () => {
  const shallow = line(58, 15);
  const lk = shallow.events.find((e) => e.type === 'wall-lock');
  assert.ok(lk && !lk.lock && lk.why === 'angle', JSON.stringify(lk));
  const slow = line(40, 45);
  const sl = slow.events.find((e) => e.type === 'wall-lock'), carve = slow.events.find((e) => e.type === 'wall' && e.kind);
  assert.ok(sl && sl.lock && !sl.why, 'locked');
  assert.ok(carve && carve.kind === 'carve' && carve.short, `a short carve: ${JSON.stringify(carve)}`);
  // fast enough: the lip, nothing to say
  const ok = line(58, 45);
  assert.ok(!ok.events.some((e) => e.type === 'wall' && e.short), 'no MORE SPEED at 58 km/h');
});

test('pipe P3: the take-off names the height over the lip (a perfect pop about 2.3 m); the pop taken is an event', () => {
  let tapped = false;
  const r = line(58, 45, { input: (rr) => (rr.wallZone && !tapped ? ((tapped = true), { pop: true }) : {}), maxT: 6 });
  const held = r.events.find((e) => e.type === 'pop-held'), tk = r.events.find((e) => e.type === 'takeoff' && e.kind === 'quarter');
  assert.ok(held && held.zone, 'pop-held in the band');
  assert.ok(tk && tk.pop && tk.over >= 2 && tk.over <= 2.8, `over ${tk && tk.over}`);
});

test('pipe P3: the lip marker is drawn from the lock to the lip (no ring), gold in the band, then fades', () => {
  const m = buildLipMarker();
  const seen = [];
  let tapped = false, after = null;
  line(58, 45, {
    maxT: 6,
    input: (r) => (r.wallZone && !tapped ? ((tapped = true), { pop: true }) : {}),
    each: (r) => {
      m.update(r, DT);
      const lock = !!(r.wallRide && r.wallRide.lock && r.wallRide.ws > 0);
      seen.push({ lock, ...m.state, zone: !!r.wallZone, vis: m.mesh.visible });
      if (r.mode === MODE.AIR && after === null) after = seen.length;
    },
  });
  const on = seen.filter((s) => s.on);
  assert.ok(on.length > 20, `${on.length} frames drawn`);
  for (const s of seen) assert.equal(s.on, s.lock, 'drawn exactly while riding up a locked wall');
  for (let i = 1; i < on.length; i++) assert.ok(on[i].close <= on[i - 1].close + 1e-9, 'the rider only nears the lip');
  assert.ok(on[0].close > 0.8 && on[on.length - 1].close < 0.2, `close ${on[0].close.toFixed(2)} to ${on[on.length - 1].close.toFixed(2)}`);
  assert.equal(m.mesh.children.length, 1, 'the bar on the lip only: no ring (active-reload plan A4)');
  assert.ok(on.some((s) => s.zone && s.color === 'gold') && on.every((s) => s.zone || s.color === 'white'), 'white, gold in the band');
  assert.ok(on.some((s) => s.flash), 'a flash when the pop is taken');
  assert.ok(after !== null && seen[after - 1].vis && !seen[after - 1].on, 'still fading just after the take-off');
  for (let k = 0; k < 60; k++) m.update({ wallRide: null }, DT);
  assert.ok(!m.mesh.visible, 'gone after the fade');
});

test('pipe P3: the crouch on a locked wall is in the animator\'s view; the pipe hints exist', () => {
  let locked = false;
  line(58, 45, { each: (r) => { if (riderState(r).wallLock) locked = true; } });
  assert.ok(locked, 'wallLock seen');
  assert.equal(HINTS.pipe, 'SWIPE UP AT THE GOLD LIP');
  assert.equal(HINTS.pipeSpin, 'SWIPE UP AT AN ANGLE TO SPIN');
});

test('pipe P3: the showcase autopilot pops with popDir every second pipe wall, alternating sides, no respawn', () => {
  const r = createRider({ spawn: { x: -93, z: 925, heading: 0 } });
  r.speed = 10;
  const ap = createAutopilot({ line: 'yard', tricks: true });
  let t = 0;
  while (r.z < 1160 && t < 30) { r.step(DT, ap.input(r)); t += DT; }
  const walls = r.events.filter((e) => (e.type === 'takeoff' && e.kind === 'quarter') || (e.type === 'wall' && e.kind === 'lip'));
  const dirs = walls.filter((e) => e.type === 'takeoff' && e.set && e.set.dir).map((e) => e.set.dir);
  assert.ok(dirs.length >= 2, `swiped pops: ${dirs.join(' ')}`);
  for (let i = 1; i < dirs.length; i++) assert.notEqual(dirs[i], dirs[i - 1], `alternating: ${dirs.join(' ')}`);
  assert.equal(r.stats.respawns, 0);
});
