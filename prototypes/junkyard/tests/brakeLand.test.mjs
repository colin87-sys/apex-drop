// The speed check after a landing, the landing settle and riding straight onto a low rail (coin, 10 Dec: "if I try to speed check, it doesn't
// register ... it just makes me fly over", "if I ride straight ... it just rides right past it"). Peak Park. tools/brake-land.mjs,
// tools/threelines/freeride-bumps.mjs and tools/threelines/rail-straight.mjs measure the same over whole rides.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'peakpark';
const { createRecognizer } = await import('../src/input/gestures.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');
const L = await import('../src/park/layout.js');
const { CROUCH, RIDE } = await import('../src/config.js');
const TL = await import('../src/park/layout/threelines/index.js');

/** A recogniser on the snow that landed at `landT` ms; a thumb strokes up 60 px over `ms` ms, then is kept (`keep` ms) or lifted at once. */
function strokeUp({ landT = 0, start = 100, ms = 150, keep = 600, kickerRun = false } = {}) {
  let air = true;
  const rec = createRecognizer({ inAir: () => air, mode: () => (air ? 'AIR' : 'RIDE'), kickerRun: () => kickerRun, crouchZone: () => kickerRun, wallNear: () => false, screen: () => ({ w: 844, h: 390 }) });
  const ev = [];
  let pressUp = false;
  const tick = (t) => { if (t >= landT) air = false; rec.tick(t); for (const e of rec.drain()) ev.push(e); if (rec.pressDir === 'up') pressUp = true; };
  for (let t = landT - 50; t < start; t += 8) tick(t);
  rec.down(1, 640, 255, start); tick(start);
  for (let k = 8; k <= ms; k += 8) { const s = k / ms, e = s * s * (3 - 2 * s); rec.move(1, 640, 255 - 60 * e, start + k); tick(start + k); }
  for (let k = ms + 8; k <= ms + keep; k += 8) { rec.move(1, 640 + (k % 16 ? 0.4 : -0.4), 195, start + k); tick(start + k); }
  rec.up(1, 640, 195, start + ms + keep + 8); tick(start + ms + keep + 8);
  return { popped: ev.some((e) => e.type === 'flick' && e.dir === 'up'), pressUp };
}

test('right after a landing a quick swipe up kept down is the brake, not a pop', () => {
  for (const ms of [100, 150, 250]) {
    const o = strokeUp({ ms });
    assert.ok(o.pressUp && !o.popped, `${ms} ms stroke: brake ${o.pressUp}, pop ${o.popped}`);
  }
});

test('right after a landing a flick up lifted at once still pops', () => {
  const o = strokeUp({ ms: 90, keep: 0 });
  assert.ok(o.popped, 'the flick pops at the lift');
});

test('on a kicker\'s own run, and long after a landing, a quick swipe up still pops as before', () => {
  assert.ok(strokeUp({ ms: 100, kickerRun: true }).popped, 'kicker run');
  assert.ok(strokeUp({ ms: 100, start: CROUCH.UP_HOLD_MS + 400 }).popped, 'plain snow, long after the landing');
});

test('Peak Park: a kept speed check slows the rider well below the old 12 m/s floor, at no more than 15 m/s^2', () => {
  // ride the main line on the autopilot until fast on plain snow, then brake (or not) for 2.5 s, steering as the autopilot does
  const go = (brake) => {
    const r = createRider({ spawn: L.SPAWNS[0] }), ap = createAutopilot({ line: 'main', railPops: false, tricks: false });
    let t = 0;
    while (t < 60 && !(t > 8 && r.mode === 'RIDE' && r.speed > 18 && !r.kickerRun)) { r.step(1 / 120, ap.input(r)); t += 1 / 120; }
    const v0 = r.speed; let last = v0, worst = 0;
    for (let i = 0; i < 300; i++) { r.step(1 / 120, { ...ap.input(r), pop: false, ...(brake ? { pressDir: 'up' } : {}) }); if (r.mode === 'RIDE') worst = Math.max(worst, (last - r.speed) * 120); last = r.speed; }
    return { v0, v: r.speed, worst };
  };
  const a = go(false), b = go(true);
  if (process.env.BL_PRINT) console.log(JSON.stringify({ a, b }));
  assert.ok(b.v0 > 18, `fast enough: ${b.v0.toFixed(1)}`);
  assert.ok(b.v < 9 && b.v < a.v - 8, `braked ${b.v.toFixed(1)} against ${a.v.toFixed(1)} m/s`);
  // (Shredders' brake has no floor but its push from a near stop, 3 m/s real: PARAMS.skid.floor; the parity row G6 checks the crawl)
  assert.ok(b.v >= (TL.PARAMS.skid ? TL.PARAMS.skid.floor : RIDE.SPEED_MIN) - 1e-9, `${b.v}`);
  assert.ok(b.worst <= 15 + 0.5, `bite ${b.worst.toFixed(1)} m/s^2`);
});

test('Peak Park: riding straight into the end of a low neighbour rail (no tap) gets on it', () => {
  const q = L.RAILS.find((o) => o.id === 'PEAK-go8384'); // a thin bar whose far end sits at the snow
  const p = q.pts, n = p.length, a = p[n - 1], b = p[n - 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
  const x0 = a[0] - tx * 20, z0 = a[1] - tz * 20;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: Math.atan2(tx, tz) } });
  r.speed = 12;
  for (let t = 0; t < 3 && !r.events.some((e) => e.type === 'grind'); t += 1 / 120) r.step(1 / 120, { steer: 0 });
  assert.ok(r.events.some((e) => e.type === 'grind' && e.rail === q.id), 'grinds it');
});
