// Air contacts with the park's objects (physics audit C.4, FABLE-PHYSICS-AUDIT.md): the collider list, the lines ride
// clear of every solid object with no gesture, the Plumb's upside-down tap, a smack into the dump truck, and a fuzz
// of random airs that never leaves the body inside a solid or overhead object.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, popZoneAt, MAGNET_ENTRIES } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { COLLIDERS } from '../src/park/colliders.js';
import { bodyInside, bodyUp } from '../src/sim/collide.js';
import { groundAt } from '../src/park/terrain.js';
import * as L from '../src/park/layout.js';
import { RIDE } from '../src/config.js';

const DT = 1 / 120;
const LINES = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingMiddle'];

test('colliders: every scenery box and cable has one, in a known class', () => {
  const ids = new Set(COLLIDERS.map((c) => c.id));
  const miss = [...L.SCENERY_BOXES, ...L.SCENERY_CABLES].filter((b) => !ids.has(b.id)).map((b) => b.id);
  assert.deepEqual(miss, []);
  for (const c of COLLIDERS) assert.ok(['solid', 'overhead', 'thin', 'soft'].includes(c.cls), `${c.id}: ${c.cls}`);
  const plumb = COLLIDERS.find((c) => c.id === 'YDH1');
  assert.equal(plumb.cls, 'overhead');
  assert.equal(plumb.setPiece, 'YDK5');
});

test('lines with no gesture: no smack, no respawn, on all eight lines', () => {
  const bad = [];
  for (const line of LINES) {
    const r = createRider(), ap = createAutopilot({ line });
    for (let t = 0; t < 300 && r.z < 2290; t += DT) {
      r.step(DT, ap.input(r));
      for (const e of r.events) {
        if (e.type === 'smack') bad.push(`${line}: smack ${e.id} (${e.part}) at (${e.x.toFixed(0)}, ${e.z.toFixed(0)})`);
        if (e.type === 'respawn') bad.push(`${line}: respawn (${e.reason})`);
      }
      r.events.length = 0;
    }
  }
  assert.deepEqual(bad, []);
});

/** The Plumb: a rider up YDK5's run at its design speed, a PERFECT POP in its gold zone, and a backflip flicked
 *  `flick` s after the take-off (null: none). Returns the events and the score. */
function plumb({ pop = true, flick = null, v = 11.5 } = {}) {
  const r = createRider({ spawn: { x: -115, z: 520, heading: 0 } });
  r.speed = v;
  const s = createScore();
  const ev = [];
  let popped = false, tko = -1;
  for (let t = 0; t < 6; t += DT) {
    const inp = { steer: 0 };
    if (pop && !popped && r.mode === 'RIDE' && popZoneAt(r.x, r.z)) { inp.pop = true; popped = true; }
    if (tko >= 0 && flick !== null && Math.abs(t - tko - flick) < DT / 2) inp.flick = 'up';
    r.step(DT, inp);
    s.step(DT, r);
    for (const e of r.events) { s.event(e); ev.push(e); if (e.type === 'takeoff' && tko < 0) tko = t; }
    r.events.length = 0;
    if (tko > 0 && r.mode === 'RIDE' && t > tko + 0.5) break;
  }
  return { ev, s, r };
}

test('the Plumb: no gesture and an upright PERFECT POP both pass under the block, the pop as a CLOSE CALL', () => {
  const a = plumb({ pop: false });
  assert.ok(!a.ev.some((e) => e.type === 'smack' || (e.type === 'graze' && e.how === 'tap')), 'no gesture: nothing');
  for (const v of [10.5, 11.5, 12.5]) {
    const b = plumb({ pop: true, v });
    assert.ok(!b.ev.some((e) => e.type === 'smack'), `v ${v}: no smack`);
    assert.ok(b.ev.some((e) => e.type === 'graze' && e.how === 'close' && e.id === 'YDH1'), `v ${v}: a close call`);
    assert.equal(b.r.stats.respawns, 0);
  }
});

test('the Plumb: a PERFECT POP and a backflip timed under the block is an UPSIDE-DOWN TAP and a ceiling slide', () => {
  for (const v of [10.5, 11.5, 12.5]) for (const flick of [0.6, 0.7, 0.8]) {
    const { ev, s, r } = plumb({ flick, v });
    const tap = ev.find((e) => e.type === 'graze' && e.how === 'tap');
    assert.ok(tap && tap.id === 'YDH1' && tap.inverted && tap.underside, `v ${v} flick ${flick}: tap ${JSON.stringify(tap)}`);
    const end = ev.find((e) => e.type === 'graze-end');
    assert.ok(end && end.time >= 0.3, `v ${v} flick ${flick}: slide ${end && end.time}`);
    assert.ok(!ev.some((e) => e.type === 'smack'), `v ${v} flick ${flick}: no smack`);
    const land = ev.find((e) => e.type === 'land');
    assert.ok(land && land.grade !== 'SKETCHY', `v ${v} flick ${flick}: lands ${land && land.grade}`);
    assert.equal(r.stats.respawns, 0);
    const names = [...(s.line ? s.line.names.keys() : [])];
    assert.ok(names.includes('UPSIDE-DOWN TAP') && names.includes('CEILING SLIDE'), names.join(', '));
  }
});

test('a smack: into the dump truck\'s side at 20 m/s, pushed out, slower, the trick cancelled, no respawn', () => {
  const c = COLLIDERS.find((q) => q.id === 'BF-TRUCK2').box;
  const z = (c.z0 + c.z1) / 2 - 3, x = c.x0 - 3;
  const r = createRider({ spawn: { x, z, heading: Math.PI / 4 } });
  r.mode = 'AIR';
  r.y = groundAt(x, z) + 1.2;
  r.vx = 20 * Math.SQRT1_2; r.vz = 20 * Math.SQRT1_2; r.vy = 1;
  r.landing = { time: 1, x, z }; r.landingAt = 0;
  r.step(DT, { flick: 'left' }); // a spin turning when it hits
  const ev = [];
  let inside = 0;
  for (let t = 0; t < 3 && r.mode === 'AIR'; t += DT) {
    r.step(DT, {});
    ev.push(...r.events); r.events.length = 0;
    if (bodyInside(r.x, r.y, r.z, 0.05, bodyUp(r.heading, r.tricks.view()))) inside++;
  }
  const sm = ev.filter((e) => e.type === 'smack');
  assert.equal(sm.length, 1, JSON.stringify(sm));
  assert.equal(sm[0].id, 'BF-TRUCK2');
  assert.ok(sm[0].cancelled, 'the spin is cancelled');
  assert.ok(inside <= 1, `inside the truck for ${inside} steps`);
  const land = ev.find((e) => e.type === 'land');
  assert.ok(land, 'lands');
  assert.ok(!land.tricks.some((t) => /180|360/.test(t.name)), `no spin scored: ${land.tricks.map((t) => t.name)}`);
  assert.ok(land.speed >= RIDE.SPEED_MIN && land.speed < 16, `speed after ${land.speed}`);
  assert.equal(r.stats.respawns, 0);
});

test('fuzz: 300 random airs off random kickers never leave the body inside a solid or overhead object', () => {
  const rnd = L.mulberry32(4242);
  const ks = L.KICKERS.filter((k) => k.zone && k.zone !== 'garden');
  let bad = 0, nan = 0, resp = 0, contacts = 0;
  for (let i = 0; i < 300; i++) {
    const k = ks[Math.floor(rnd() * ks.length)], e = MAGNET_ENTRIES.find((q) => q.id === k.id);
    const r = createRider({ spawn: { x: e.x - Math.sin(e.dir) * 8, z: e.z - Math.cos(e.dir) * 8, heading: e.dir + (rnd() - 0.5) * 0.6 } });
    const v = 8 + rnd() * 30, steer = (rnd() - 0.5) * 2;
    r.speed = v;
    let air = false;
    for (let t = 0; t < 6; t += DT) {
      if (r.mode === 'RIDE' && !air) r.speed = v;
      r.step(DT, { steer: air ? steer : 0, pop: !air && rnd() < 0.02, flick: air && rnd() < 0.01 ? 'up' : null });
      if (r.mode === 'AIR') air = true;
      for (const ev of r.events) { if (ev.type === 'smack' || ev.type === 'graze') contacts++; if (ev.type === 'respawn') resp++; }
      r.events.length = 0;
      if (!Number.isFinite(r.x + r.y + r.z)) nan++;
      if (r.mode === 'AIR' && bodyInside(r.x, r.y, r.z, 0.05, bodyUp(r.heading, r.tricks.view()))) bad++;
      if (air && r.mode === 'RIDE') break;
    }
  }
  assert.equal(nan, 0);
  assert.equal(bad, 0, `${bad} steps inside an object (${contacts} contacts)`);
  assert.equal(resp, 0);
});

test('the body turns with the trick: upside down at half a flip', () => {
  assert.ok(bodyUp(0, { pitch: 0, yaw: 0, tilt: 0 })[1] > 0.99);
  assert.ok(bodyUp(0, { pitch: Math.PI, yaw: 0, tilt: 0 })[1] < -0.99);
  assert.ok(Math.abs(bodyUp(1, { pitch: Math.PI / 2, yaw: 0, tilt: 0 })[1]) < 1e-9);
});

// ---- physics audit C3: objects on the snow, the predictor, the autopilot ----
import { wallAt, GROUND_WALLS } from '../src/park/colliders.js';

test('C3 lines with a PERFECT POP in every gold zone: no smack and no object hit except a set piece, 8 lines x 3 seeds', () => {
  const bad = [];
  for (const line of LINES) for (const seed of [0, 1, 2]) {
    const r = createRider(), ap = createAutopilot({ line, pops: (q) => q.mode === 'RIDE' && !!popZoneAt(q.x, q.z), railPops: true });
    const rnd = L.mulberry32(seed * 31 + 7);
    let wob = 0, tgt = 0;
    for (let t = 0; t < 300 && r.z < 2290; t += DT) {
      if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) tgt = (rnd() * 2 - 1) * 0.04;
      wob += (tgt - wob) * 0.05;
      const inp = ap.input(r);
      r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wob : 0))) });
      for (const e of r.events) {
        if (e.type === 'smack' && !COLLIDERS.find((c) => c.id === e.id)?.setPiece) bad.push(`${line}/${seed}: smack ${e.id} at pz ${r.z.toFixed(0)}`);
        if (e.type === 'wall' && e.object) bad.push(`${line}/${seed}: ran into ${e.solid} at pz ${r.z.toFixed(0)}`);
        if (e.type === 'respawn') bad.push(`${line}/${seed}: respawn`);
      }
      r.events.length = 0;
    }
  }
  assert.deepEqual(bad, []);
});

test('C3 on the snow: riding into the dump truck is a wall (slide along, a smack when hard), never inside it', () => {
  const w = GROUND_WALLS.find((q) => q.id === 'BF-TRUCK2');
  assert.ok(w, 'the truck is a ground wall');
  // the look-ahead turns a rider who sees it coming; with that turn spent (`wallCooldown`, a rider just off another
  // wall) the hit itself is met: a smack at 20 m/s
  for (const [v, hard] of [[8, false], [20, false], [20, true]]) {
    const z = (w.pz0 + w.pz1) / 2, x = w.px0 - 6;
    const r = createRider({ spawn: { x, z: z - 6, heading: Math.PI / 4 } });
    r.speed = v;
    if (hard) r.wallCooldown = 5;
    const ev = [];
    let inside = 0;
    for (let t = 0; t < 2.5; t += DT) {
      r.speed = Math.max(r.speed, 0); // ride on whatever the snow gives
      r.step(DT, {});
      ev.push(...r.events); r.events.length = 0;
      if (r.mode === 'RIDE' && wallAt(r.x, r.z, r.y)) inside++;
    }
    assert.equal(inside, 0, `${v} m/s: inside for ${inside} steps`);
    assert.ok(ev.some((e) => e.type === 'wall' && e.solid === 'BF-TRUCK2'), `${v} m/s: a wall event`);
    if (hard) assert.ok(r.stagger > 0 || ev.some((e) => e.type === 'land'), 'staggered or already landed on');
    assert.equal(ev.some((e) => e.type === 'smack' && e.ground && e.id === 'BF-TRUCK2'), hard, `${v} m/s: smack ${hard}`);
    assert.equal(r.stats.respawns, 0);
  }
});

test('C3 the predictor: at the take-off, r.landing.hit names the object the air then touches, or none (300 airs)', () => {
  const rnd = L.mulberry32(77);
  const ks = L.KICKERS.filter((k) => k.zone && k.zone !== 'garden');
  const bad = [];
  let hits = 0;
  for (let i = 0; i < 300; i++) {
    const k = ks[Math.floor(rnd() * ks.length)], e = MAGNET_ENTRIES.find((q) => q.id === k.id);
    const r = createRider({ spawn: { x: e.x - Math.sin(e.dir) * 6, z: e.z - Math.cos(e.dir) * 6, heading: e.dir + (rnd() - 0.5) * 0.8 } });
    const v = 8 + rnd() * 30;
    r.speed = v;
    let pred, touched = null, air = false;
    for (let t = 0; t < 7; t += DT) {
      if (!air) r.speed = v;
      r.step(DT, {});
      if (r.mode === 'AIR' && !air) { air = true; pred = r.landing.hit; }
      for (const q of r.events) if (air && !touched && (q.type === 'smack' || (q.type === 'graze' && (q.how === 'tap' || q.how === 'roof')))) touched = q.id;
      r.events.length = 0;
      if (air && r.mode !== 'AIR') break;
    }
    if (!air || (r.mode === 'AIR' && !touched)) continue; // no air, or one still flying when the 7 s run ends
    const p = pred && (pred.cls === 'solid' || pred.cls === 'overhead') ? pred.id : null;
    if (p) hits++;
    if (p !== touched) bad.push(`${k.id} at ${v.toFixed(1)}: predicted ${p}, touched ${touched}`);
  }
  assert.deepEqual(bad, []);
  assert.ok(hits > 0, 'some airs meet an object');
});

test('C3 the autopilot: in the air it steers away from a predicted hit (not from a set piece)', () => {
  const ap = createAutopilot({ line: 'main' });
  const r = createRider();
  r.mode = 'AIR';
  r.heading = 0;
  r.landing = { time: 1, x: r.x, z: r.z + 10, hit: { id: 'BF-TRUCK2', cls: 'solid', time: 0.5, x: r.x + 2, y: r.y, z: r.z + 5 } };
  assert.equal(ap.input(r).steer, -1, 'object to the +x side: steer the other way');
  r.landing.hit = { ...r.landing.hit, x: r.x - 2 };
  assert.equal(ap.input(r).steer, 1);
  const free = (r.landing.hit = null, ap.input(r).steer);
  r.landing.hit = { id: 'YDH1', cls: 'overhead', time: 0.5, x: r.x - 2, y: r.y, z: r.z + 5 };
  assert.equal(ap.input(r).steer, free, 'a set piece is aimed at, not avoided');
});
