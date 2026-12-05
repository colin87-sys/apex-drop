// The object collision law (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 2.1 to 2.3, stage C1):
// sim/deflect.js against the plan's table at 20 m/s, its worked examples, and the invariants (speed never rises, a
// WALL or TRUNK never sends the rider into its face, no NaN at the edges).
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflect, severity, knockOf, thickOf, roundAngle, freeGraze } from '../src/sim/deflect.js';

const RAD = Math.PI / 180;
// a rider at speed v hitting a face whose normal is +z (the rider comes from +z, travelling -z), th degrees off dead-on
// (the law writes into a module scratch object: each call here gets its own)
const hit = (v, th, cls, opts) => deflect(v * Math.sin(th * RAD), 0, -v * Math.cos(th * RAD), 0, 0, 1, cls, opts, {});

// plan 2.1, results at 20 m/s: [angle, WALL kept %, WALL turned, TRUNK kept, TRUNK turned, POLE kept, POLE turned]
const TABLE = [
  [0, 50, 180, 35, 180, 70, 0],
  [20, 47, 160, 34, 145, 72, 4.5],
  [30, 47, 128, 40, 109, 76, 7.3],
  [45, 57, 84, 57, 71, 84, 8.8],
  [60, 72, 50, 75, 44, 91, 7.5],
  [70, 83, 32, 86, 28, 96, 5.5],
  [80, 92, 15, 94, 14, 98.5, 2.9],
  [85, 96, 8, 97, 7, 99.4, 1.5],
];

test('deflect: the plan table at 20 m/s, by angle and class (to 1% and 1 degree)', () => {
  const bad = [];
  for (const [th, ...cols] of TABLE) {
    ['wall', 'trunk', 'pole'].forEach((cls, i) => {
      const o = hit(20, th, cls), kept = cols[i * 2], turned = cols[i * 2 + 1];
      // the plan's table rounds its kept % to whole numbers below 98%
      if (Math.abs(o.kept * 100 - kept) > 1 || Math.abs(o.turned - turned) > 1) bad.push(`${cls} ${th}: kept ${(o.kept * 100).toFixed(1)} (${kept}), turned ${o.turned.toFixed(1)} (${turned})`);
    });
  }
  assert.deepEqual(bad, []);
});

test('deflect: severity by impact speed and travel turned (plan 2.2)', () => {
  assert.equal(severity(0, 0), 'none');
  assert.equal(severity(3.9, 180), 'clip');
  assert.equal(severity(4, 180), 'bump');
  assert.equal(severity(9.9, 180), 'bump');
  assert.equal(severity(10, 119), 'smack');
  assert.equal(severity(10, 120), 'knockback');
  assert.equal(severity(10, 180, false), 'smack', 'never a knockback in the air');
  // dead-on into a WALL above 10 m/s is a knockback, at 8 m/s a bump; WALL under about 32 degrees, TRUNK under 26
  assert.equal(hit(20, 0, 'wall').sev, 'knockback');
  assert.equal(hit(8, 0, 'wall').sev, 'bump');
  assert.equal(hit(20, 30, 'wall').sev, 'knockback');
  assert.equal(hit(20, 34, 'wall').sev, 'smack');
  assert.equal(hit(20, 25, 'trunk').sev, 'knockback');
  assert.equal(hit(20, 28, 'trunk').sev, 'smack');
  assert.equal(hit(3, 0, 'wall').sev, 'clip');
});

test('deflect: the worked examples (plan 2.3)', () => {
  // 1. dead-on into a dump truck at 20 m/s: bounce 10 m/s straight back, a KNOCKBACK; the knock is capped at 9
  const a = hit(20, 0, 'wall');
  assert.ok(Math.abs(a.speed - 10) < 1e-9 && Math.abs(a.turned - 180) < 1e-6 && a.sev === 'knockback');
  const k = knockOf(a.speed);
  assert.equal(k.vb, 9);
  assert.ok(Math.abs(k.T - 0.45) < 1e-9);
  assert.ok(k.dist > 1.4 && k.dist <= 1.5, `knock slide ${k.dist.toFixed(2)} m`);
  // 2. 45 degrees into the truck: out at 11.3 m/s, turned 84, impact 14.1: a SMACK; into a fir trunk 11.5, 71
  const b = hit(20, 45, 'wall');
  assert.ok(Math.abs(b.speed - 11.3) < 0.05 && Math.abs(b.turned - 84) < 1 && Math.abs(b.I - 14.1) < 0.05 && b.sev === 'smack');
  const t = hit(20, 45, 'trunk');
  assert.ok(Math.abs(t.speed - 11.5) < 0.1 && Math.abs(t.turned - 71) < 1);
  // 3. a shoulder clips a sign post (r 0.08) 0.28 m off-centre: about 70 degrees, a CLIP, under 5% lost
  const th = roundAngle(0.28, 0.08);
  assert.ok(Math.abs(th - 69.9) < 1, `off-centre angle ${th.toFixed(1)}`);
  const c = hit(20, th, 'pole');
  assert.equal(c.sev, 'clip');
  assert.ok(c.kept > 0.95 && c.turned < 6);
  // a tree trunk clipped at 80 degrees: 6% lost, turned 14 degrees, a CLIP
  const d = hit(20, 80, 'trunk');
  assert.equal(d.sev, 'clip');
  assert.ok(Math.abs(d.kept - 0.94) < 0.01 && Math.abs(d.turned - 14) < 1);
  // in the air, 18 m/s at 45 degrees into a container on end: out at 9.4 m/s, turned 69, a SMACK
  const e = hit(18, 45, 'wall', { air: true });
  assert.ok(Math.abs(e.speed - 9.4) < 0.1 && Math.abs(e.turned - 69) < 1 && e.sev === 'smack', `${e.speed} ${e.turned} ${e.sev}`);
});

test('deflect: speed never rises, a wall or trunk never sends the rider into it, no NaN', () => {
  for (const cls of ['wall', 'net', 'trunk', 'pole']) for (const air of [false, true]) for (const away of [false, true]) {
    for (let th = 0; th <= 180; th += 2.5) for (const v of [0, 0.5, 4, 8, 20, 38, 60]) {
      const o = hit(v, th, cls, { air, away });
      for (const k of ['vx', 'vy', 'vz', 'speed', 'kept', 'turned', 'th', 'I']) assert.ok(Number.isFinite(o[k]), `${cls} ${th} ${v}: ${k} ${o[k]}`);
      assert.ok(o.speed <= v + 1e-9, `${cls} ${th} ${v}: speed rose to ${o.speed}`);
      if (cls !== 'pole' && !o.leaving) assert.ok(o.vz >= -1e-9, `${cls} ${th} ${v}: still into the face (${o.vz})`);
      if (th >= 90) assert.ok(o.leaving && o.sev === 'none', 'leaving or parallel: push out only');
    }
  }
  // a zero normal or zero speed is no contact
  assert.equal(deflect(0, 0, 0, 0, 0, 1, 'wall').sev, 'none');
  assert.equal(deflect(0, 0, -5, 0, 0, 0, 'wall').sev, 'none');
  // the law does not care about axes: a slanted 3D normal (unnormalised) gives the same answer as the flat one
  const n = [1, 2, -2], l = 3, a = hit(20, 45, 'wall');
  // the travel: 45 degrees into the face along n, with its tangent in the plane of n and y
  const t = [-n[0] * n[1] / l / l, 1 - n[1] * n[1] / l / l, -n[2] * n[1] / l / l], tl = Math.hypot(...t);
  const c = Math.cos(45 * RAD), s = Math.sin(45 * RAD);
  const v = [0, 1, 2].map((i) => 20 * (-c * n[i] / l + s * t[i] / tl));
  const b = deflect(v[0], v[1], v[2], n[0], n[1], n[2], 'wall', { air: false }, {});
  assert.ok(Math.abs(b.kept - a.kept) < 1e-9 && Math.abs(b.turned - a.turned) < 1e-6 && b.sev === a.sev);
});

test('deflect: steering away reads the hit 10 degrees more glancing', () => {
  const plain = hit(20, 30, 'wall'), away = hit(20, 30, 'wall', { away: true }), ref = hit(20, 40, 'wall');
  assert.ok(Math.abs(away.kept - ref.kept) < 1e-9 && Math.abs(away.th - 40) < 1e-9);
  assert.equal(plain.sev, 'knockback');
  assert.equal(away.sev, 'smack');
});

test('deflect: the pole only nudges; the class by width; the free graze', () => {
  const p = hit(20, 0, 'pole');
  assert.ok(Math.abs(p.kept - 0.7) < 1e-9 && p.turned < 1e-6 && p.sev === 'bump', 'dead-on at 20 m/s costs 30% and a BUMP');
  assert.deepEqual([0.08, 0.4, 0.5, 0.6, 1.0, 1.5, 1.6, 4].map(thickOf), ['pole', 'pole', 'pole', 'trunk', 'trunk', 'trunk', 'wall', 'wall']);
  assert.equal(freeGraze(0.05, 80), true);
  assert.equal(freeGraze(0.1, 80), false);
  assert.equal(freeGraze(0.05, 60), false);
  // knock duration and slide grow with the back speed, capped
  const lo = knockOf(1, {}), hi = knockOf(30, {});
  assert.ok(lo.vb === 3 && Math.abs(lo.T - 0.25) < 1e-9);
  assert.ok(hi.vb === 9 && Math.abs(hi.T - 0.45) < 1e-9 && hi.dist <= 1.5);
});
