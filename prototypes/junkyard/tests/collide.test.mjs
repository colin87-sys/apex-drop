// Air contacts with the park's objects (physics audit C.4, FABLE-PHYSICS-AUDIT.md): the collider list, the lines ride
// clear of every solid object with no gesture, the Plumb's upside-down tap, a smack into the dump truck, and a fuzz
// of random airs that never leaves the body inside a solid or overhead object.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, popZoneAt, MAGNET_ENTRIES } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { COLLIDERS } from '../src/park/colliders.js';
import { bodyInside, bodyUp, airContacts, newContacts } from '../src/sim/collide.js';
import { groundAt } from '../src/park/terrain.js';
import * as L from '../src/park/layout.js';
import { RIDE, LAUNCH, AIR, COLLIDE } from '../src/config.js';
import { overheadTable, OVERHEAD_MARGIN } from '../tools/physics/overhead-audit.mjs';
import { straightPop } from '../tools/physics/pop-audit.mjs';
import { designSpeed, sizeOf } from '../src/sim/launch.js';

const DT = 1 / 120;
const LINES = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingRight'];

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

// (Shredders parity, TRICK.SHRED_FLIP_AIR: a flip needs 1.45 s of turn, which the Plumb's short pop does not give, so the flick
// is a 180 and never goes upside down under the block; the owner chose Shredders' flip time on 11 Dec, so the tap needs a taller pop)
test('the Plumb: a PERFECT POP and a backflip timed under the block is an UPSIDE-DOWN TAP and a ceiling slide', { todo: 'needs a pop with Shredders flip time (owner chose to match Shredders)' }, () => {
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

test('C3 on the snow: riding into the dump truck at 45 degrees is a BUMP at 8 m/s and a SMACK at 20 (stage C3: the law, no look-ahead turn), never inside it', () => {
  const w = GROUND_WALLS.find((q) => q.id === 'BF-TRUCK2');
  assert.ok(w, 'the truck is a ground wall');
  for (const [v, sev] of [[8, 'bump'], [20, 'smack']]) for (const spent of [false, true]) {
    const z = (w.pz0 + w.pz1) / 2, x = w.px0 - 6;
    const r = createRider({ spawn: { x, z: z - 6, heading: Math.PI / 4 } });
    r.speed = v;
    if (spent) r.wallCooldown = 5; // the old look-ahead spent: the same answer (it no longer turns the rider at objects)
    const ev = [];
    let inside = 0;
    for (let t = 0; t < 2.5; t += DT) {
      r.step(DT, {});
      ev.push(...r.events); r.events.length = 0;
      if (r.mode === 'RIDE' && wallAt(r.x, r.z, r.y)) inside++;
    }
    assert.equal(inside, 0, `${v} m/s: inside for ${inside} steps`);
    const hit = ev.find((e) => e.type === 'wall' && e.solid === 'BF-TRUCK2');
    assert.ok(hit, `${v} m/s: a wall event`);
    assert.equal(hit.sev, sev, `${v} m/s: ${hit.sev}`);
    assert.equal(ev.some((e) => e.type === 'smack' && e.ground && e.id === 'BF-TRUCK2'), sev === 'smack', `${v} m/s: smack`);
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
    let pred, touched = null, air = false, bounced = false;
    for (let t = 0; t < 7; t += DT) {
      if (!air) r.speed = v;
      r.step(DT, {});
      if (r.mode === 'AIR' && !air) { air = true; pred = r.landing.hit; }
      // (stage C3: a run-up that meets an object on the snow, such as G-GL3's trunk beside the Pillow, takes off
      // off the bounce: not a predictor case)
      for (const q of r.events) if (q.type === 'wall' && q.sev && q.sev !== 'none') bounced = true;
      for (const q of r.events) if (air && !touched && !q.ground && (q.type === 'smack' || (q.type === 'graze' && (q.how === 'tap' || q.how === 'roof')))) touched = q.id;
      r.events.length = 0;
      if (air && r.mode !== 'AIR') break;
    }
    if (!air || bounced || (r.mode === 'AIR' && !touched)) continue; // no air, or one still flying when the 7 s run ends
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

// ---- Phone test fixes (owner feedback on the physics build) ----

/** One air-contact step under a collider's underside: the body's top end `gap` m under it, moving forward `vz`. */
function underBeam(id, { inverted = true, vy = 3, vz = 15, dz = 0, gap = -0.05 } = {}) {
  const c = COLLIDERS.find((q) => q.id === id), b = c.box;
  const rot = inverted ? { pitch: Math.PI, yaw: 0, tilt: 0, active: true } : { pitch: 0, yaw: 0, tilt: 0 };
  const x = (b.x0 + b.x1) / 2, z = (dz ? b.z0 + dz : (b.z0 + b.z1) / 2);
  const r = { x, y: b.y0 - gap * -1 - COLLIDE.BODY_R - COLLIDE.BODY_LEN, z, vx: 0, vy, vz, heading: 0, time: 1, dt: 1 / 120, contacts: newContacts(), contact: null };
  r.y = b.y0 + (-gap) - COLLIDE.BODY_R - COLLIDE.BODY_LEN; // the top end `-gap` m into the underside
  const ev = [];
  airContacts(r, rot, (e) => ev.push(e), { smack: () => true, tapRecent: () => false });
  return { r, ev };
}

test('phone test 1: an inverted board on a beam\'s underside is a tap: no smack, the rider keeps going forward', () => {
  for (const id of ['YDH1', 'TR-BILLBOARD', 'FIN-beam', 'BT-LINTEL']) for (const vy of [1, 4, 9]) for (const dz of [0, -0.15, 0.1]) {
    const { r, ev } = underBeam(id, { vy, dz });
    const tag = `${id} vy ${vy} dz ${dz}`;
    assert.ok(!ev.some((e) => e.type === 'smack'), `${tag}: ${JSON.stringify(ev)}`);
    const tap = ev.find((e) => e.type === 'graze' && e.how === 'tap');
    assert.ok(tap && tap.inverted, `${tag}: ${JSON.stringify(ev)}`);
    assert.ok(r.vz >= 15 * COLLIDE.TAP_SPEED * COLLIDE.SLIDE_SPEED - 1e-9, `${tag}: forward ${r.vz.toFixed(2)}`);
    assert.ok(r.vy <= 0 && Math.abs(r.vx) < 1e-9, `${tag}`);
  }
});

test('phone test 1: the head driven up into an overhead object fast is a smack that keeps the travel; slow, a bump', () => {
  const slow = underBeam('FIN-beam', { inverted: false, vy: 3 });
  assert.ok(!slow.ev.some((e) => e.type === 'smack') && slow.r.vz > 13, JSON.stringify(slow.ev));
  const fast = underBeam('FIN-beam', { inverted: false, vy: 9 });
  const sm = fast.ev.find((e) => e.type === 'smack');
  assert.ok(sm && sm.part === 'head', JSON.stringify(fast.ev));
  assert.ok(fast.r.vz > 0 && fast.r.vy < 0, `vz ${fast.r.vz} vy ${fast.r.vy}`);
});

test('phone test 1: no air contact with an overhead object ever turns the travel back (500 random touches)', () => {
  const rnd = L.mulberry32(91);
  const ids = COLLIDERS.filter((c) => c.cls === 'overhead' && c.shape === 'box').map((c) => c.id);
  for (let i = 0; i < 500; i++) {
    const id = ids[Math.floor(rnd() * ids.length)];
    const o = underBeam(id, { inverted: rnd() < 0.5, vy: rnd() * 10, vz: 6 + rnd() * 25, dz: (rnd() - 0.6) * 0.8, gap: -rnd() * 0.15 });
    if (o.ev.some((e) => e.kind === 'solid')) continue; // (BF-CABIN2 sits on BF-CABIN1: that is a face of a solid)
    assert.ok(o.r.vz > 0, `${id}: ${JSON.stringify(o.ev)} vz ${o.r.vz}`);
  }
});

test('phone test 2: every overhead object over a kicker: an upright air clears it, a PERFECT POP can reach its tap', () => {
  const rows = overheadTable(), bad = [];
  const reach = (id) => (COLLIDERS.find((c) => (c.group || c.id) === id)?.setPiece ? COLLIDE.SET_PIECE_REACH : COLLIDE.TAP_REACH);
  for (const w of rows) {
    for (const k of ['plain', 'plain12', 'pop']) if (w[k] !== undefined && w[k] < OVERHEAD_MARGIN) bad.push(`${w.id} over ${w.kicker}: ${k} clears by ${w[k].toFixed(2)} m`);
    // (a PERFECT POP may brush it upright: met from below at the top of the air, that is a tap, never a smack)
    if (w.perfect !== undefined && w.perfect > reach(w.id)) bad.push(`${w.id} over ${w.kicker}: an upright PERFECT POP clears by ${w.perfect.toFixed(2)} m, out of a flip's reach (${reach(w.id)} m)`);
  }
  assert.deepEqual(bad, []);
  assert.ok(rows.some((w) => w.id === 'YDH1') && rows.some((w) => w.id === 'TR-BILLBOARD'), JSON.stringify(rows));
});

test('phone test 3: a pop adds apex by the kicker\'s size; the Last Send never sends to the sky', () => {
  const G = AIR.GRAVITY, bad = [];
  for (const id of ['LSK1', 'LSA10', 'LSA12', 'BFS2', 'WRK1', 'CRK0']) {
    const k = L.KICKERS.find((q) => q.id === id), v = designSpeed(k);
    const cls = k.H >= LAUNCH.GIANT_H ? 'GIANT' : sizeOf(k);
    for (const s of [1, 1.2]) {
      const plain = straightPop(k, v * s, null), perf = straightPop(k, v * s, 'perfect');
      if (!plain || !perf) { bad.push(`${id} at ${s}x: not measured`); continue; }
      // the PERFECT POP's speed bonus (x1.1) adds a little height of its own: 0.6 m of slack
      if (perf.apexUp > plain.apexUp + LAUNCH.POP_GAIN[cls] + 0.6) bad.push(`${id} at ${s}x: +${(perf.apexUp - plain.apexUp).toFixed(1)} m`);
      if (perf.apexUp > Math.max(plain.apexUp, LAUNCH.POP_APEX_MAX[cls]) + 0.2) bad.push(`${id} at ${s}x: ${perf.apexUp.toFixed(1)} m apex`);
      if (perf.apexUp < Math.min(plain.apexUp + 0.3, LAUNCH.POP_APEX_MAX[cls] - 0.2)) bad.push(`${id} at ${s}x: the PERFECT POP adds only ${(perf.apexUp - plain.apexUp).toFixed(1)} m`);
    }
  }
  assert.deepEqual(bad, []);
  const k = L.KICKERS.find((q) => q.id === 'LSK1');
  const p = straightPop(k, designSpeed(k), 'perfect');
  assert.ok(p.apexUp <= LAUNCH.POP_APEX_MAX.GIANT, `the Last Send: ${p.apexUp.toFixed(1)} m`);
});
