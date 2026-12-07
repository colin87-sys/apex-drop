// CROUCH ANYWHERE (coin, 7 Dec): a kept swipe down is a tuck that builds speed, in a kicker's run-in too (Frozen Wood's riding is mostly
// governed run-ins: before this, the tuck gave 0 km/h there). From 20 m before each ramp's foot at its design speed, 1 s of tuck against 1 s of coasting.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'frozenwood';
const { createRider } = await import('../src/sim/rider.js');
const { KICKERS } = await import('../src/park/layout/index.js');
const { rotFrame, toWorldFrame } = await import('../src/park/footprints.js');
const { groundAt } = await import('../src/park/terrain.js');
const { CROUCH } = await import('../src/config.js');
const DT = 1 / 120, gains = [];
for (const k of KICKERS.filter((k) => k.v)) {
  const h = (k.rot || 0) * Math.PI / 180, foot = toWorldFrame(rotFrame(k), k.c[0], k.c[1] - k.L);
  const sx = foot[0] - Math.sin(h) * 20, sz = foot[1] - Math.cos(h) * 20, v = [];
  for (const down of [false, true]) {
    const r = createRider({ spawn: { x: sx, z: sz, y: groundAt(sx, sz), heading: h } }); r.heading = h; r.speed = k.v;
    let ok = true;
    for (let t = 0; t < 1; t += DT) { r.step(DT, { steer: 0, pressDir: down ? 'down' : null }); if (r.mode !== 'RIDE' || r.kickerRun) { ok = false; break; } }
    v.push(ok ? r.speed : NaN);
  }
  if (v.every(Number.isFinite)) gains.push({ id: k.id, g: (v[1] - v[0]) * 3.6, v1: v[1], cap: k.v * CROUCH.GOV_CAP });
}
test('T1: in Frozen Wood\'s run-ins the tuck is faster than coasting (median at least 3 km/h after 1 s, none slower)', () => {
  assert.ok(gains.length >= 80, `${gains.length} run-ins`);
  const s = gains.map((x) => x.g).sort((a, b) => a - b);
  assert.ok(s[s.length >> 1] >= 3, `median ${s[s.length >> 1].toFixed(1)} km/h`);
  assert.ok(s[0] > 0, `slowest ${s[0].toFixed(1)} km/h`);
});
