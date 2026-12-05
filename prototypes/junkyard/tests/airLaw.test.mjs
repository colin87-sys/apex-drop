// Stage C4 (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 2.4): in the air a solid object's side answers
// with the law. Dead-on: a SMACK (the trick cancelled) that comes back at most DEFLECT.AIR_BACK m/s, and the landing
// leaves along the face; 45 degrees: deflected by the AIR numbers; a graze: a CLIP that keeps the trick; a thin post:
// the pole's nudge, still a WIRE TAP for the points.
import test from 'node:test';
import assert from 'node:assert/strict';
import { airContacts, newContacts } from '../src/sim/collide.js';
import { COLLIDERS } from '../src/park/colliders.js';
import { groundAt } from '../src/park/terrain.js';
import { DEFLECT, COLLIDE } from '../src/config.js';
import { createRider } from '../src/sim/rider.js';

const DEG = Math.PI / 180;
const CH = COLLIDERS.find((c) => c.id === 'CT-CHALET1').box; // a 7 m wide chalet: its uphill face is z = z0

/** One air step against the chalet's uphill face: the body just touching it, flying at v m/s, `a` degrees off square. */
function airHit(v, a) {
  const x = (CH.x0 + CH.x1) / 2, z = CH.z0 - COLLIDE.BODY_R + 0.02, y = groundAt(x, z) + 1.0;
  const vx = v * Math.sin(a * DEG), vz = v * Math.cos(a * DEG);
  const r = { x, y, z, vx, vy: 0, vz, heading: Math.atan2(vx, vz), time: 10, dt: 1 / 120, contacts: newContacts(), contact: null };
  const ev = [];
  let smacked = 0;
  airContacts(r, null, (e) => ev.push(e), { smack: () => { smacked++; return true; }, tapRecent: () => false });
  return { r, ev, smacked, hs: Math.hypot(r.vx, r.vz), turned: Math.acos((vx * r.vx + vz * r.vz) / (v * Math.hypot(r.vx, r.vy, r.vz))) / DEG };
}

test('C4: dead-on in the air: a SMACK, the trick cancelled, back at most AIR_BACK m/s, and the landing will leave along the face', () => {
  const o = airHit(18, 0);
  assert.equal(o.smacked, 1);
  const s = o.ev.find((e) => e.type === 'smack');
  assert.ok(s && s.sev === 'smack');
  assert.ok(o.r.vz < 0 && o.hs <= DEFLECT.AIR_BACK + 1e-9, `back at ${o.hs.toFixed(2)} m/s`);
  assert.ok(o.r.airKnock && Math.abs(o.r.airKnock.nz + 1) < 1e-6, JSON.stringify(o.r.airKnock));
});

test('C4: 45 degrees in the air at 18 m/s: deflected by the law (out about 9.4 m/s, turned about 69), a SMACK', () => {
  const o = airHit(18, 45);
  assert.equal(o.smacked, 1);
  const sp = Math.hypot(o.r.vx, o.r.vy, o.r.vz);
  assert.ok(Math.abs(sp - 9.4) < 0.2, `out at ${sp.toFixed(2)}`);
  assert.ok(Math.abs(o.turned - 69) < 2, `turned ${o.turned.toFixed(1)}`);
  assert.ok(o.r.vz < 0 && o.r.vx > 0, 'away from the face, on along it');
  assert.ok(!o.r.airKnock);
});

test('C4: a graze in the air (80 degrees) is a CLIP: no smack, the trick keeps turning, a few percent lost', () => {
  const o = airHit(18, 80);
  assert.equal(o.smacked, 0);
  const h = o.ev.find((e) => e.type === 'air-hit');
  assert.ok(h && h.sev === 'clip', JSON.stringify(o.ev));
  assert.ok(o.hs > 16, `speed ${o.hs.toFixed(1)}`);
  // a BUMP between: the trick keeps turning too
  const b = airHit(18, 65);
  assert.equal(b.smacked, 0);
  assert.equal(b.ev.find((e) => e.type === 'air-hit').sev, 'bump');
  assert.equal(b.r.airBump, true);
});

test('C4: leaving a face is a push out only (no event, the velocity kept)', () => {
  const x = (CH.x0 + CH.x1) / 2, z = CH.z0 - COLLIDE.BODY_R + 0.02, y = groundAt(x, z) + 1.0;
  const r = { x, y, z, vx: 3, vy: 0, vz: -10, heading: 0, time: 10, dt: 1 / 120, contacts: newContacts(), contact: null };
  const ev = [];
  airContacts(r, null, (e) => ev.push(e), { smack: () => true, tapRecent: () => false });
  assert.deepEqual(ev.filter((e) => e.type === 'smack' || e.type === 'air-hit'), []);
  assert.deepEqual([r.vx, r.vz], [3, -10]);
});

test('C4: a thin sign post in the air is a pole: a nudge, still a WIRE TAP', () => {
  const p = COLLIDERS.find((c) => c.cls === 'thin' && c.thick === 'pole' && /Trail sign: post/.test(c.name));
  const x = p.a[0] - p.r - COLLIDE.BODY_R + 0.02, z = p.a[2], y = p.a[1] + 0.5;
  // flying past it, 80 degrees off square to its side (a shoulder clip)
  const r = { x, y, z, vx: 18 * Math.sin(10 * DEG), vy: 0, vz: 18 * Math.cos(10 * DEG), heading: 0, time: 10, dt: 1 / 120, contacts: newContacts(), contact: null };
  const ev = [];
  airContacts(r, null, (e) => ev.push(e), { smack: () => true, tapRecent: () => false });
  assert.ok(ev.some((e) => e.type === 'graze' && e.how === 'wire'), JSON.stringify(ev));
  const turned = Math.acos((r.vx * Math.sin(10 * DEG) + r.vz * Math.cos(10 * DEG)) / Math.hypot(r.vx, r.vy, r.vz)) / DEG;
  assert.ok(turned < 5 && Math.hypot(r.vx, r.vz) > 17, `turned ${turned.toFixed(1)}, ${Math.hypot(r.vx, r.vz).toFixed(1)} m/s`);
});

test('C4: the rider: a dead-on air hit lands riding along the face, never back up the hill', () => {
  const x = (CH.x0 + CH.x1) / 2, z = CH.z0 - 3;
  const r = createRider({ spawn: { x, z, heading: 0 } });
  // fly square at the chalet's face from 3 m, 1.2 m up
  r.step(1 / 120, {});
  r.mode = 'AIR'; r.y = groundAt(x, z) + 1.2; r.vx = 0; r.vy = 2; r.vz = 16; r.airTime = 0;
  let landed = null;
  for (let t = 0; t < 3 && !landed; t += 1 / 120) {
    r.step(1 / 120, {});
    for (const e of r.events) if (e.type === 'land') landed = { heading: r.heading, speed: r.speed };
    r.events.length = 0;
  }
  assert.ok(landed, 'landed');
  assert.ok(Math.abs(Math.sin(landed.heading)) > 0.9, `landing heading ${(landed.heading / DEG).toFixed(0)} (along the face)`);
  // (the landing's own grade then takes its share: a sketchy landing)
  assert.ok(landed.speed >= 6 - 1e-9 && landed.speed <= DEFLECT.KNOCK_EXIT, `speed ${landed.speed}`);
});
