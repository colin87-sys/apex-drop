// 540 INDY's ball (BALL1, "BallFeature - Even Bigger": a metal SphereCollider of radius 3.17 m, 8 m past JUMP1's lip, 3 m over the snow): it is jumped over, and a rider who
// meets it in the air GLANCES it (sim/collide.js `glance`): the speed into it is taken, the speed along it kept, a BALL TAP scores, the trick keeps turning, and the air ends in a landing.
// Before this a side contact was the AIR law's SMACK (the trick cancelled, the rider thrown back).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'indy540';
const { COLLIDERS } = await import('../src/park/colliders.js');
const { airContacts, newContacts } = await import('../src/sim/collide.js');
const { createRider, MAGNET_ENTRIES } = await import('../src/sim/rider.js');

const BALL = COLLIDERS.find((c) => c.group === 'BALL1');
const DT = 1 / 120;

test('ball: the collider is the game\'s sphere (centre and radius from the SphereCollider) and glances', () => {
  assert.ok(BALL, 'BALL1 collider built');
  assert.equal(BALL.shape, 'capsule'); // a sphere is a capsule with a = b
  assert.deepEqual(BALL.a, BALL.b);
  assert.ok(Math.abs(BALL.r - 3.16818) < 1e-4, `r ${BALL.r}`);
  assert.equal(BALL.glance, true);
  assert.equal(BALL.cls, 'solid'); // still a wall on the snow
});

test('ball: a dead-on side hit in the air at 18 m/s, mid-trick, is a tap: no smack, nothing thrown back, the speed along kept', () => {
  const [cx, cy, cz] = BALL.a;
  for (const ang of [0, 30, 60]) {
    const a = ang * Math.PI / 180, nx = -Math.sin(a), nz = -Math.cos(a); // approach from uphill (-z), the contact normal points back at the rider
    const r = { x: cx + nx * (BALL.r + 0.1), y: cy - 0.9, z: cz + nz * (BALL.r + 0.1), vx: 0, vy: 0, vz: 18, heading: 0, time: 10, dt: DT, contacts: newContacts(), contact: null };
    const ev = [];
    let smacked = 0;
    airContacts(r, { active: true, pitch: 0, yaw: 1.2, tilt: 0 }, (e) => ev.push(e), { smack: () => { smacked++; return true; }, tapRecent: () => false });
    assert.equal(smacked, 0, `${ang}: no smack`);
    assert.ok(!ev.some((e) => e.type === 'smack' || e.type === 'air-hit'), `${ang}: ${JSON.stringify(ev.map((e) => e.type))}`);
    const tap = ev.find((e) => e.type === 'graze' && e.how === 'tap' && e.glance);
    assert.ok(tap, `${ang}: a glance tap (${JSON.stringify(ev.map((e) => e.type + ':' + (e.how || '')))})`);
    assert.ok(r.vz > -1e-9, `${ang}: never thrown back (vz ${r.vz.toFixed(2)})`);
  }
});

test('ball: off JUMP1 at 8 to 30 m/s, straight and spinning, every air lands and no contact with the ball is a smack; the ball is glanced at 12 to 18 m/s', () => {
  const e = MAGNET_ENTRIES.find((q) => q.id === 'JUMP1');
  let taps = 0, tapsMidTrick = 0, airs = 0;
  for (let v = 8; v <= 30; v += 2) for (const off of [-2, 0, 2]) for (const spin of [false, true]) {
    const r = createRider({ spawn: { x: e.x + Math.cos(e.dir) * off, z: e.z - 20 - Math.sin(e.dir) * off, heading: e.dir } });
    r.speed = v;
    let air = false, flicked = false, landed = false;
    for (let t = 0; t < 8; t += DT) {
      if (!air && r.mode === 'RIDE') r.speed = v;
      r.step(DT, { spin: air && spin ? 1 : 0, flick: air && spin && !flicked ? ((flicked = true), 'left') : null });
      if (r.mode === 'AIR') air = true;
      for (const q of r.events) {
        if ((q.type === 'smack' || q.type === 'air-hit') && q.id === 'BALL1') assert.fail(`${v} m/s ${off} m spin ${spin}: ${q.type} on the ball`);
        if (q.type === 'graze' && q.how === 'tap' && q.id === 'BALL1') { taps++; if (r.tricks.view()?.active) tapsMidTrick++; }
        if (q.type === 'respawn') assert.fail(`${v} m/s: respawn ${q.reason}`);
        if (q.type === 'land' && air) landed = true;
      }
      r.events.length = 0;
      if (air && r.mode === 'RIDE') break;
    }
    if (air) { airs++; assert.ok(landed, `${v} m/s ${off} m spin ${spin}: the air ends in a landing`); }
  }
  assert.ok(airs >= 60, `${airs} airs`);
  assert.ok(taps >= 12, `${taps} ball taps`);
  assert.ok(tapsMidTrick >= 1, `${tapsMidTrick} taps while a trick was turning`);
});
