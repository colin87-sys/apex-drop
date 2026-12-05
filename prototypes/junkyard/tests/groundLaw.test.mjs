// Stage C3 (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 2 and 4): objects on the snow answer with the
// law. The owner's three cases on flat ground (a dead-on hit is a KNOCKBACK and the ride goes on along the face, 45
// degrees deflects, a clip barely moves the rider), a pole only nudges, the step is swept (no tunnelling at any speed or
// phase), and random riding beside objects never ends inside one or stuck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { GROUND_WALLS, wallAt, wallsNear } from '../src/park/colliders.js';
import { DEFLECT, RIDE } from '../src/config.js';
import { mulberry32 } from '../src/park/layout.js';

const DT = 1 / 120, DEG = Math.PI / 180;
const W = (id) => GROUND_WALLS.find((w) => w.id === id);
/** Inside an object on the snow: in its circle (a trunk, a mast) or its box or fence footprint. */
// (a wall whose top is within RIDE.BOX_HOP_MIN of the feet is ridden over, as a box's edge is: a low rock's corner on a
// slope, stage C5)
const isInside = (r) => { const w = wallAt(r.x, r.z, r.y); return !!w && w.y1 - r.y > RIDE.BOX_HOP_MIN && (!w.round || Math.hypot(r.x - w.round.x, r.z - w.round.z) < w.round.r); };
/** Its centre, and the heading across its thin side. */
const centre = (w) => (w.round ? [w.round.x, w.round.z] : w.kind === 'seg' ? [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2] : [(w.px0 + w.px1) / 2, (w.pz0 + w.pz1) / 2]);
const across = (w) => (w.kind === 'seg' ? Math.atan2(-(w.b[1] - w.a[1]), w.b[0] - w.a[0]) : !w.round && w.px1 - w.px0 < w.pz1 - w.pz0 ? Math.PI / 2 : 0);

/** Ride at (x, z) on heading `ang` from 6 m, speed and heading held until 1.5 m short; the first object hit and after. */
function hitRun(x, z, v, ang, { steer = 0, T = 1.6, hold = 1.5 } = {}) {
  const r = createRider({ spawn: { x: x - Math.sin(ang) * 6, z: z - Math.cos(ang) * 6, heading: ang } });
  r.speed = v;
  let held = true, hit = null, inside = 0, knock = false, exit = null, minV = Infinity;
  const ev = [];
  for (let t = 0; t < T; t += DT) {
    const along = (r.x - x) * Math.sin(ang) + (r.z - z) * Math.cos(ang);
    if (held && r.mode === 'RIDE' && along < -hold) { r.speed = v; r.heading = ang; } else held = false;
    r.step(DT, { steer });
    for (const e of r.events) {
      ev.push(e);
      if (e.type === 'wall' && e.sev && !hit) hit = { ...e, heading: r.heading, speed: r.speed };
      if (e.type === 'knock-exit') exit = { heading: r.heading, speed: r.speed, x: r.x, z: r.z };
    }
    r.events.length = 0;
    if (r.knockT > 0) knock = true;
    if (r.mode === 'RIDE' && isInside(r)) inside++;
    if (hit) minV = Math.min(minV, r.speed);
  }
  return { r, hit, inside, knock, exit, ev, minV };
}

const CHALET = W('CT-CHALET1'); // a 7 m wide chalet on even snow: its uphill face is z = pz0
const FACE = [(CHALET.px0 + CHALET.px1) / 2, CHALET.pz0];

test('C3: dead-on into a wall at 20 m/s is a KNOCKBACK: a slide back, then out along the face at 7 m/s', () => {
  const o = hitRun(FACE[0], FACE[1], 20, 0);
  assert.equal(o.hit.sev, 'knockback');
  assert.ok(o.knock && o.exit, 'the knock state ran and ended');
  // out along the face (the face runs along x), 20 degrees outward (uphill, -z)
  const ex = Math.sin(o.exit.heading), ez = Math.cos(o.exit.heading);
  assert.ok(Math.abs(ex) > 0.9 && ez < 0, `exit heading ${(o.exit.heading / DEG).toFixed(0)}`);
  assert.equal(o.exit.speed, DEFLECT.KNOCK_EXIT);
  assert.equal(o.inside, 0);
  assert.ok(o.ev.some((e) => e.type === 'smack' && e.knockback), 'a smack event marked knockback (the LINE rule of today)');
  assert.equal(o.r.stats.respawns, 0);
  // the steer held during the knock picks the exit side
  const L = hitRun(FACE[0], FACE[1], 20, 0, { steer: -1 }), R = hitRun(FACE[0], FACE[1], 20, 0, { steer: 1 });
  assert.ok(Math.sign(Math.sin(L.exit.heading)) !== Math.sign(Math.sin(R.exit.heading)), 'left and right steers exit to opposite sides');
});

test('C3: 45 degrees into a wall at 20 m/s deflects (a SMACK, travel turned by the law, not along the face)', () => {
  const o = hitRun(FACE[0], FACE[1], 20, 45 * DEG);
  assert.equal(o.hit.sev, 'smack');
  assert.ok(o.hit.turned > 70 && o.hit.turned < 95, `turned ${o.hit.turned.toFixed(0)}`);
  assert.ok(!o.knock);
  assert.equal(o.inside, 0);
  // heading after: away from the face (uphill) and on along it in the travel's direction (+x)
  assert.ok(Math.cos(o.hit.heading) < 0 && Math.sin(o.hit.heading) > 0, `heading ${(o.hit.heading / DEG).toFixed(0)}`);
  assert.ok(Math.abs(o.hit.speed - 20 * 0.57) < 1, `speed ${o.hit.speed.toFixed(1)}`);
});

test('C3: a graze along a wall (70 degrees, 8 m/s) is a CLIP: no stagger, a few percent lost', () => {
  const o = hitRun(FACE[0], FACE[1], 8, 70 * DEG);
  assert.ok(!o.hit || o.hit.sev === 'clip', o.hit && o.hit.sev);
  assert.ok(!o.knock);
  assert.ok(o.r.stagger === 0);
  assert.equal(o.inside, 0);
});

test('C3: slow is safe: under 10 m/s of impact nothing smacks or knocks back', () => {
  for (const a of [0, 20, 45, 70]) {
    const o = hitRun(FACE[0], FACE[1], 8, a * DEG);
    assert.ok(!o.ev.some((e) => e.type === 'smack'), `${a} degrees: no smack at 8 m/s`);
    assert.ok(!o.knock, `${a} degrees: no knock`);
    // never left riding up the hill after a square bump: out along the face
    assert.ok(Math.cos(o.r.heading) > -0.95, `${a} degrees: heading ${(o.r.heading / DEG).toFixed(0)}`);
  }
});

test('C3: a trunk clipped at its edge deflects a little (the law\'s TRUNK numbers); dead-on at 20 m/s a knockback', () => {
  const t = W('TREE@147,297'), R = t.round.r + DEFLECT.RIDER_R;
  const clip = hitRun(t.round.x + R * 0.95, t.round.z - t.round.r, 20, 0, { hold: 0.3 });
  assert.ok(clip.hit && ['clip', 'bump'].includes(clip.hit.sev), clip.hit && clip.hit.sev);
  assert.ok(clip.hit.turned < 35, `turned ${clip.hit.turned.toFixed(1)} degrees`);
  assert.ok(clip.hit.speed > 15, `speed ${clip.hit.speed.toFixed(1)}`);
  assert.ok(!clip.knock && clip.inside === 0);
  const dead = hitRun(t.round.x, t.round.z - t.round.r, 20, 0);
  assert.equal(dead.hit.sev, 'knockback');
  assert.equal(dead.inside, 0);
});

test('C3: a pole (the power poles) only nudges: a CLIP, a few degrees, and the rider rides on past it', () => {
  for (const id of ['BF-POLE-L', 'BF-POLE-R']) for (const k of [0, 0.5]) {
    const p = W(id), R = p.round.r + DEFLECT.RIDER_R;
    const o = hitRun(p.round.x + R * k, p.round.z - p.round.r, 8, 0, { hold: 0.3, T: 1.0 });
    assert.equal(o.hit && o.hit.sev, 'clip', `${id} ${k}`);
    assert.ok(Math.abs(o.hit.heading) < 10 * DEG, `${id} ${k}: heading ${(o.hit.heading / DEG).toFixed(1)}`);
    assert.ok(!o.knock);
    assert.ok(o.r.z > p.round.z + 0.5, `${id} ${k}: rode on past it`);
    assert.equal(o.inside, 0);
  }
});

test('C3: no tunnelling: walls thin and thick, 6 to 38 m/s, head-on, 30 and 60 degrees, five step phases', () => {
  const rnd = mulberry32(5);
  const picks = [W('TR-FENCE'), W('PL-PANEL'), ...GROUND_WALLS.filter(() => rnd() < 0.1)].filter(Boolean);
  const bad = [];
  let met = 0;
  for (const w of picks) {
    const [x, z] = centre(w), base = across(w);
    for (const v of [6, 20, 38]) for (const a of [0, 30, 60]) for (const ph of [0, 0.07, 0.13, 0.19, 0.26]) {
      const ang = base + a * DEG, sx = x - Math.sin(ang) * (5 + ph), sz = z - Math.cos(ang) * (5 + ph);
      if (wallAt(sx, sz, -1e9) || GROUND_WALLS.some((q) => sx > q.px0 - 0.4 && sx < q.px1 + 0.4 && sz > q.pz0 - 0.4 && sz < q.pz1 + 0.4)) continue;
      const r = createRider({ spawn: { x: sx, z: sz, heading: ang } });
      r.speed = v;
      let inside = 0, air = false, hit = false, was = 'RIDE';
      for (let t = 0; t < 0.6; t += DT) {
        if (!hit && r.mode === 'RIDE') { r.speed = v; r.heading = ang; }
        r.step(DT, {});
        for (const e of r.events) if (e.type === 'wall' || e.type === 'hop') hit = true;
        r.events.length = 0;
        if (r.mode !== 'RIDE') air = true;
        // (a landing inside is the air's: stage C4; on the snow the step itself must never enter)
        if (r.mode === 'RIDE' && was === 'RIDE' && isInside(r)) inside++;
        was = r.mode;
      }
      if (!air && hit) met++;
      if (inside) bad.push(`${w.id} ${v} m/s ${a} deg phase ${ph}: inside ${inside} steps`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(met > 100, `only ${met} rides met a wall on the snow`);
});

test('C3: random riding beside objects: never inside, never stuck, never more than a boxed respawn', () => {
  const rnd = mulberry32(11);
  const walls = GROUND_WALLS.filter((w) => w.y1 - w.y0 > RIDE.BOX_HOP_MAX + 0.5);
  const bad = [];
  let knocks = 0;
  for (let i = 0; i < 160; i++) {
    const w = walls[Math.floor(rnd() * walls.length)];
    const [x, z] = centre(w);
    const a = rnd() * 2 * Math.PI, d = 4 + rnd() * 4, sx = x - Math.sin(a) * d, sz = z - Math.cos(a) * d;
    if (wallsNear(sz).some((q) => sx > q.px0 - 0.5 && sx < q.px1 + 0.5 && sz > q.pz0 - 0.5 && sz < q.pz1 + 0.5)) continue;
    const r = createRider({ spawn: { x: sx, z: sz, heading: a } });
    r.speed = 8 + rnd() * 22;
    let steer = 0, inside = 0, was = 'RIDE';
    for (let t = 0; t < 6; t += DT) {
      if (rnd() < 0.02) steer = rnd() < 0.3 ? 0 : rnd() * 2 - 1;
      r.step(DT, { steer });
      for (const e of r.events) { if (e.type === 'respawn' && e.reason !== 'boxed' && t > 0) bad.push(`${w.id}#${i}: respawn ${e.reason}`); if (e.type === 'knock-exit') knocks++; }
      r.events.length = 0;
      if (r.mode === 'RIDE' && was === 'RIDE' && isInside(r)) inside++;
      was = r.mode;
    }
    if (inside) bad.push(`${w.id}#${i}: inside ${inside} steps`);
  }
  assert.deepEqual(bad, []);
  assert.ok(knocks > 0, 'some rides knocked back');
});
