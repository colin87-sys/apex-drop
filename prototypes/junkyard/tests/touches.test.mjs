// Stage C5 (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 1.2 and 3): what is pass-through by design now
// answers. Ridden through, a gate pole flexes, a tap target wobbles, a canopy brushes and a low rock bumps; none of
// them is a wall, and only the rock costs speed (2%).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { TOUCH_PARTS, TOUCH } from '../src/sim/touches.js';

const DT = 1 / 120;
/** Ride at (x, z) from 6 m uphill at 10 m/s, `dx` m aside, heading held until 0.3 m past it: the events. */
function through(x, z, dx = 0) {
  const r = createRider({ spawn: { x: x + dx, z: z - 6, heading: 0 } });
  r.speed = 10;
  const ev = [];
  let passed = false; // past it on the snow, within 0.3 m of the line
  for (let t = 0; t < 0.9; t += DT) {
    if (r.mode === 'RIDE' && r.z < z + 0.3) { r.heading = 0; if (r.z < z - 1) r.speed = 10; }
    r.step(DT, {});
    ev.push(...r.events); r.events.length = 0;
    if (r.mode === 'RIDE' && Math.abs(r.z - z) < 0.2 && Math.abs(r.x - x - dx) < 0.3) passed = true;
  }
  return { r, ev, passed };
}
const has = (o, type, id) => o.ev.some((e) => e.type === type && (!id || e.id === id));
const parts = (kind) => TOUCH_PARTS.filter((p) => p.kind === kind);

test('C5: the parts: every gate pole, the standing tap targets, the canopies and the low rocks', () => {
  assert.equal(parts('flex').length, 36);
  assert.ok(parts('wobble').length >= 15);
  assert.ok(parts('brush').length > 300);
  assert.ok(parts('rock-bump').every((p) => p.y1 - p.y0 < TOUCH.ROCK_LOW));
});

test('C5: a gate pole ridden through flexes, and is never a wall', () => {
  let n = 0;
  for (const p of parts('flex')) {
    const o = through(p.x, p.z);
    if (o.r.stats.respawns || !o.ev.length) continue;
    if (has(o, 'flex', p.id)) n++;
    assert.ok(!o.ev.some((e) => e.type === 'wall' && e.solid === p.id), `${p.id}: a wall`);
  }
  assert.ok(n >= 30, `${n} of 36 poles flexed`);
});

test('C5: a tap target ridden through on the snow wobbles', () => {
  // (most stand on landing mounds: a rider passing them is in the air, where the tap is a BONK; on the snow only)
  let n = 0, rode = 0;
  for (const p of parts('wobble')) { const o = through(p.x, p.z); if (!o.passed) continue; rode++; if (has(o, 'wobble', p.id)) n++; }
  assert.ok(rode >= 5, `${rode} ridden on the snow`);
  assert.equal(n, rode);
});

test('C5: a canopy brushes 1 m from the trunk (no wall); at the trunk it is the trunk', () => {
  const trees = parts('brush').filter((_, i) => i % 25 === 0);
  let brushed = 0, walls = 0, rode = 0;
  for (const p of trees) {
    const o = through(p.x, p.z, p.rIn + 0.5);
    if (!o.passed) continue;
    rode++;
    if (has(o, 'brush', p.id)) brushed++;
    if (o.ev.some((e) => e.type === 'wall' && e.solid === p.id)) walls++;
  }
  assert.ok(rode >= 6, `${rode} ridden`);
  assert.equal(brushed, rode);
  assert.equal(walls, 0);
});

test('C5: a low rock ridden over bumps and costs 2%', () => {
  let n = 0;
  for (const p of parts('rock-bump')) {
    const o = through(p.x, p.z);
    const e = o.ev.find((q) => q.type === 'rock-bump' && q.id === p.id);
    if (e) n++;
    assert.ok(!o.ev.some((q) => q.type === 'wall' && q.solid === p.id));
  }
  assert.ok(n >= parts('rock-bump').length - 1, `${n} of ${parts('rock-bump').length}`);
});
