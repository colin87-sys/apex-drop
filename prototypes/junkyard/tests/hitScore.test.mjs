// Stage C6 (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 2.2, 2.4): what a hit costs. A SMACK drops the
// LINE a step, a KNOCKBACK DEFLECT.KNOCK_LINE steps and the trick chain one; every hit counts on the finish card's
// HITS; a tap around a BUMP or SMACK on a wall or trunk saves it (a WALL TAP or WALL BONK, no cost); a BUMP in the air
// caps the landing at CLEAN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../src/sim/score.js';
import { createRider } from '../src/sim/rider.js';
import { airContacts, newContacts } from '../src/sim/collide.js';
import { COLLIDERS, GROUND_WALLS } from '../src/park/colliders.js';
import { groundAt } from '../src/park/terrain.js';
import { DEFLECT, COLLIDE, JIB } from '../src/config.js';

const DT = 1 / 120, DEG = Math.PI / 180;

test('C6: a SMACK drops the LINE a step, a KNOCKBACK four; both count as HITS on the finish card', () => {
  const s = createScore();
  s.link.steps = 6;
  s.event({ type: 'smack', id: 'A' });
  assert.equal(s.link.steps, 5);
  s.event({ type: 'smack', id: 'B', knockback: true });
  assert.equal(s.link.steps, 5 - DEFLECT.KNOCK_LINE);
  s.event({ type: 'smack', id: 'C', knockback: true });
  assert.equal(s.link.steps, 0, 'never below zero');
  assert.equal(s.finishCard().hits, 3);
  assert.ok(s.out.some((o) => o.type === 'smack' && o.knockback));
  // no points are ever taken
  assert.equal(s.finishCard().total, 0);
});

test('C6: a WALL TAP that saves a SMACK on the snow gives the LINE step back and the hit is not counted', () => {
  const s = createScore();
  s.link.steps = 3;
  s.event({ type: 'smack', id: 'W' });
  assert.equal(s.link.steps, 2);
  s.event({ type: 'wall-tap', solid: 'W', points: JIB.WALL_TAP, saved: 'smack' });
  assert.ok(s.link.steps >= 3, `steps ${s.link.steps}`);
  assert.equal(s.finishCard().hits, 0);
  assert.ok(s.lineTotal() > 0, 'the WALL TAP scores');
});

// ---- on the snow, through the rider
const CHALET = GROUND_WALLS.find((w) => w.id === 'CT-CHALET1');
const FACE = [(CHALET.px0 + CHALET.px1) / 2, CHALET.pz0];
function ride(v, ang, { popAfter = null, chain = 0 } = {}) {
  const [x, z] = FACE;
  const r = createRider({ spawn: { x: x - Math.sin(ang) * 6, z: z - Math.cos(ang) * 6, heading: ang } });
  r.speed = v;
  r.tricks.state.chain = chain;
  let held = true, hitAt = null, popped = false;
  const ev = [];
  for (let t = 0; t < 1.4; t += DT) {
    const along = (r.x - x) * Math.sin(ang) + (r.z - z) * Math.cos(ang);
    if (held && r.mode === 'RIDE' && along < -1.5) { r.speed = v; r.heading = ang; } else held = false;
    const pop = popAfter !== null && hitAt !== null && !popped && r.time - hitAt >= popAfter;
    if (pop) popped = true;
    r.step(DT, { pop });
    for (const e of r.events) { ev.push(e); if (e.type === 'wall' && e.sev && hitAt === null) hitAt = r.time; }
    r.events.length = 0;
  }
  return { r, ev };
}

test('C6: a pop within WALL_TAP_AFTER of a SMACK on a wall saves it: a WALL TAP, no hit, 92% of the speed', () => {
  const plain = ride(20, 45 * DEG);
  assert.equal(plain.ev.find((e) => e.type === 'wall' && e.sev).sev, 'smack');
  assert.equal(plain.r.stats.smacks, 1);
  const saved = ride(20, 45 * DEG, { popAfter: 0.1 });
  const wt = saved.ev.find((e) => e.type === 'wall-tap');
  assert.ok(wt && wt.saved === 'smack', JSON.stringify(saved.ev.filter((e) => e.type.startsWith('wall'))));
  assert.equal(saved.r.stats.smacks, 0);
  const tk = saved.ev.find((e) => e.type === 'takeoff');
  assert.ok(Math.max(saved.r.speedNow, tk ? tk.speed ?? 0 : 0) >= 20 * DEFLECT.TAP_SAVE_KEEP - 1.5, `speed ${saved.r.speedNow.toFixed(1)}`);
  // too late: no save
  const late = ride(20, 45 * DEG, { popAfter: JIB.WALL_TAP_AFTER + 0.1 });
  assert.ok(!late.ev.some((e) => e.type === 'wall-tap'));
  assert.equal(late.r.stats.smacks, 1);
});

test('C6: a KNOCKBACK drops the trick chain a step, and a tap does not save it', () => {
  const o = ride(20, 0, { chain: 2, popAfter: 0.05 });
  assert.ok(o.ev.some((e) => e.type === 'smack' && e.knockback));
  assert.equal(o.r.tricks.state.chain, 1);
  assert.ok(!o.ev.some((e) => e.type === 'wall-tap'));
});

// ---- in the air, one contact step (as airLaw.test.mjs)
const CH = COLLIDERS.find((c) => c.id === 'CT-CHALET1').box;
function airHit(v, a, bonk) {
  const x = (CH.x0 + CH.x1) / 2, z = CH.z0 - COLLIDE.BODY_R + 0.02, y = groundAt(x, z) + 1.0;
  const vx = v * Math.sin(a * DEG), vz = v * Math.cos(a * DEG);
  const r = { x, y, z, vx, vy: 0, vz, heading: Math.atan2(vx, vz), time: 10, dt: DT, contacts: newContacts(), contact: null };
  const ev = [];
  let smacked = 0;
  airContacts(r, null, (e) => ev.push(e), { smack: () => { smacked++; return true; }, tapRecent: () => false, wallBonk: () => (bonk ? { vy: JIB.WALL_BONK_UP, points: JIB.WALL_BONK } : null) });
  return { r, ev, smacked, hs: Math.hypot(r.vx, r.vz) };
}

test('C6: a tap just before a SMACK or BUMP on a wall in the air is a WALL BONK: no smack, 92% of the speed', () => {
  for (const a of [45, 65]) {
    const o = airHit(18, a, true);
    assert.equal(o.smacked, 0);
    const wt = o.ev.find((e) => e.type === 'wall-tap');
    assert.ok(wt && wt.air && (wt.saved === 'smack' || wt.saved === 'bump'), JSON.stringify(o.ev));
    assert.ok(Math.abs(o.hs - 18 * DEFLECT.TAP_SAVE_KEEP) < 1e-6, `speed ${o.hs.toFixed(2)}`);
    assert.ok(o.r.vz < 0, 'off the face');
    assert.ok(!o.r.airBump);
  }
  // dead-on is never saved
  const d = airHit(18, 0, true);
  assert.equal(d.smacked, 1);
  assert.ok(!d.ev.some((e) => e.type === 'wall-tap'));
});

test('C6: a BUMP in the air caps the landing at CLEAN', () => {
  const land = (bump) => {
    const r = createRider({ spawn: { x: FACE[0], z: FACE[1] - 40, heading: 0 } });
    r.speed = 12;
    r.step(DT, { pop: true });
    assert.equal(r.mode, 'AIR');
    if (bump) r.airBump = true;
    // a landing the trick director grades clean through (no error, a trick finished early): PERFECT unless capped
    const land0 = r.tricks.land;
    r.tricks.land = (o) => ({ ...land0(o), e: 0, endedEarly: 9 });
    for (let t = 0; t < 3 && r.mode === 'AIR'; t += DT) { r.events.length = 0; r.step(DT, {}); }
    return r.events.find((e) => e.type === 'land');
  };
  const free = land(false), bumped = land(true);
  assert.ok(free && bumped);
  assert.equal(free.grade, 'PERFECT', 'an error-free landing is PERFECT');
  assert.equal(bumped.grade, 'CLEAN');
  assert.notEqual(bumped.grade, 'PERFECT');
});
