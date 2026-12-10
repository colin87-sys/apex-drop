// PEAK PARK's target layer (src/park/targets/peakpark.js): ring chains on five big jumps, limbo banners on four run-outs, and wire taps on the prayer-flag
// strings. The bot rides that fitted and checked it are tools/peakpark/targets-ride.mjs; these are the quick checks that it stays wired in.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'peakpark';
const T = await import('../src/park/targets/index.js');
const { OBJECTS } = await import('../src/park/objects.js');
const { COLLIDERS } = await import('../src/park/colliders.js');
const { KICKERS } = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { createScore } = await import('../src/sim/score.js');
const { buildObjectProps } = await import('../src/render/props/objects.js');

test('Peak Park has its target layer: 5 ring chains on its own jumps, 4 limbo banners, 23 flag strings', () => {
  assert.equal(T.DIAMOND_RUNS.length, 5);
  for (const d of T.DIAMOND_RUNS) assert.ok(KICKERS.some((k) => k.id === d.via), `${d.id} via ${d.via}`);
  const banners = OBJECTS.filter((o) => o.verb === 'under');
  assert.equal(banners.length, 4);
  for (const o of banners) assert.ok(o.bar && o.solid === false, `${o.id} is a soft banner`);
  assert.equal(T.WIRES.length, 23);
  assert.equal(T.WIRES.filter((w) => w.own).length, 4);
});

test('every flag string is a thin collider (a WIRE TAP, never a crash), one group a string', () => {
  for (const w of T.WIRES) {
    const cs = COLLIDERS.filter((c) => c.group === w.id);
    assert.ok(cs.length >= w.pts.length - 1, `${w.id}: ${cs.length} colliders`);
    assert.ok(cs.every((c) => c.cls === 'thin'), `${w.id} thin`);
  }
});

test('a flight through each flag string taps it and scores WIRE TAP', () => {
  const DT = 1 / 120;
  for (const w of T.WIRES) {
    const m = w.pts[Math.floor(w.pts.length / 2)], a = w.pts[0], b = w.pts[w.pts.length - 1];
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
    const back = w.own ? 1 : 5; // (the low strings hang 1.95 m over the snow: start the hop close so the rider is still rising)
    const r = createRider({ spawn: { x: m[0] - nx * back, z: m[2] - nz * back, heading: Math.atan2(nx, nz) } });
    r.mode = 'AIR'; r.y = m[1] - 0.9; r.vx = nx * 12; r.vz = nz * 12; r.vy = 4; r.speed = 12;
    const sc = createScore(); let tap = false, seen = 0;
    for (let t = 0; t < 1 && !tap; t += DT) {
      r.step(DT, {});
      for (; seen < r.events.length; seen++) { const n0 = sc.out.length; try { sc.event(r.events[seen]); } catch (e) { /* a bare ride */ } if (sc.out.slice(n0).some((o) => o.name === 'WIRE TAP')) tap = true; }
    }
    assert.ok(tap, `${w.id}: no WIRE TAP`);
  }
});

test('the banners are drawn on a map with no Scrap Garden (buildObjectProps)', () => {
  const n = buildObjectProps(() => ({ box() {}, rod() {}, add() {} }), 'mountain');
  assert.equal(n, 4);
});
