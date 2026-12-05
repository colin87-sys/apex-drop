// Stage C2 (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 1.2 and 5.3): the world objects flagged solid (the
// fir gates, the pass firs, the Lone Birch, the pass rocks, the cairns) are no longer ghosts. Ridden straight at, the
// rider meets each one (today's rules: a wall turn, or a hop over the low ones) and never comes out the far side on
// the same line; the same ride 4 m to the side passes (so the test can see a pass). In the air the body meets it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { COLLIDERS, GROUND_WALLS, collidersNear } from '../src/park/colliders.js';
import { contact, bodySegment } from '../src/sim/collide.js';
import { OBJECTS } from '../src/park/objects.js';

const DT = 1 / 120;
const PARTS = COLLIDERS.filter((c) => c.obj);

/** Ride at a point (x, z) from 6 m uphill at v m/s, heading held until 1.5 m short: what happened. */
function rideAt(x, z, rad, v) {
  const r = createRider({ spawn: { x, z: z - 6, heading: 0 } });
  r.speed = v;
  let far = false, inside = 0, air = false;
  const ev = new Set();
  for (let t = 0; t < 1.0; t += DT) {
    if (r.mode === 'RIDE' && r.z - z < -1.5 && !r.wall) { r.speed = v; r.heading = 0; }
    r.step(DT, {});
    for (const e of r.events) ev.add(e.type);
    r.events.length = 0;
    if (r.mode !== 'RIDE') air = true;
    const al = r.z - z, lat = Math.abs(r.x - x);
    if (r.mode === 'RIDE' && lat < rad && Math.abs(al) < rad) inside++;
    if (!air && al > rad + 0.3 && al < 3 && lat < 0.2) far = true;
  }
  return { far, inside, ev };
}

test('C2: every world object flagged solid has a collider, a ground wall and its class', () => {
  const want = OBJECTS.filter((o) => o.solid && !o.existing && ['pass', 'gate'].includes(o.verb));
  const parts = want.reduce((n, o) => n + (o.verb === 'gate' ? 2 : 1), 0);
  assert.equal(PARTS.length, parts);
  assert.equal(PARTS.length, 24);
  const walls = new Set(GROUND_WALLS.map((w) => w.id));
  for (const c of PARTS) {
    assert.equal(c.cls, 'solid');
    assert.ok(walls.has(c.id), `${c.id}: no ground wall`);
    assert.ok(c.r < (OBJECTS.find((o) => o.id === c.obj).r), `${c.id}: forgiving (under the drawn radius)`);
    const kind = c.name.split(': ').pop();
    assert.equal(c.mat, kind === 'rock' || kind === 'cairn' ? 'rock' : 'wood', c.id);
  }
});

test('C2: ridden straight at on the snow, no solid object is passed through (and 4 m to one side, the same ride passes)', () => {
  const bad = [];
  for (const c of PARTS) {
    const o = rideAt(c.a[0], c.a[2], c.r, 10), ctl = [4, -4].map((d) => rideAt(c.a[0] + d, c.a[2], c.r, 10)).find((q) => q.far) || { far: false };
    if (o.far || o.inside || !(o.ev.has('wall') || o.ev.has('hop'))) bad.push(`${c.id}: far ${o.far} inside ${o.inside} events ${[...o.ev].join(',')}`);
    if (!ctl.far) bad.push(`${c.id}: neither control ride 4 m aside passed`);
  }
  assert.deepEqual(bad, []);
});

test('C2: in the air an upright body at a trunk meets it', () => {
  for (const c of PARTS) {
    const near = collidersNear(c.a[0], c.a[2]);
    assert.ok(near.includes(c), `${c.id}: not in its strip`);
    const s = bodySegment(c.a[0] + c.r + 0.1, c.a[1] + 0.3, c.a[2], [0, 1, 0]);
    assert.ok(contact(c, s.B, s.H).clear < 0, `${c.id}: the body beside its axis does not touch it`);
  }
});
