// The contour half pipe (FABLE-REVIEW 2a and 3.6): The Trough's walls are ridden with the rider's own energy up to
// the lip; under PIPE.AIR_MIN at the lip the rider rolls over and back, otherwise it leaves the lip and comes back
// down on the wall; a tap or flick in the gold zone before the lip pops it higher and a flick starts its trick there.
// Pipe plan P1: a wall entered at PIPE.LOCK_MIN or more locks on and carries the rider to the lip. The energy tests
// (a carve's top, the slow entry, the lip slash under AIR_MIN, the shallow line) run with the lock released
// (`unlocked`), as a rider steering away from the wall gets; tests/pipebase.test.mjs has the locked rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE, WALL_GEOM, wallLocal, isContour } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { PIPE, AIR } from '../src/config.js';
import { QUARTERS, mulberry32 } from '../src/park/layout.js';
import { groundAt } from '../src/park/terrain.js';

const DT = 1 / 120, KMH = 3.6, DEG = Math.PI / 180;
const L = WALL_GEOM.TRQL, R = WALL_GEOM.TRQR;
/** Run `fn` with no wall locking on (the lock released: today's energy ride). */
function unlocked(fn) {
  PIPE.LOCK = false;
  try { return fn(); } finally { PIPE.LOCK = true; }
}
const lipY = (g, x, z) => { const [, v] = wallLocal(g, x, z); const u = g.e.x0 + g.side * g.xr; return groundAt(u, v); };

/**
 * Ride the pipe from (x, z) at speed v and heading h (degrees). `input(r)` gives the input each step (default
 * none). Returns the wall hits in order ({ t, id, kind: 'carve' | 'lip' | 'air', top, air, apex, x }), the floor
 * speeds after the second wall, take-offs, landings, respawns, and the rider.
 */
function ride({ x = -85, z = 962, v = 17, h = 45, input = () => ({}), toZ = 1160, maxT = 40, onStep = null } = {}) {
  const r = createRider({ spawn: { x, z, heading: h * DEG } });
  r.speed = v;
  const hits = [], floor = [], takeoffs = [], lands = [], modes = new Set();
  let t = 0, seen = 0, air = null, respawns = 0;
  while (r.z < toZ && t < maxT) {
    r.step(DT, input(r, t));
    t += DT;
    modes.add(r.mode);
    if (onStep) onStep(r, t);
    if (hits.length >= 2 && !r.wallRide && r.mode === MODE.RIDE && r.z < 1145) floor.push(r.speed * KMH);
    if (air && r.mode === MODE.AIR) air.apex = Math.max(air.apex, r.y - lipY(WALL_GEOM[air.id], r.x, r.z));
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'wall' && e.kind && (e.id === 'TRQL' || e.id === 'TRQR')) hits.push({ t, id: e.id, kind: e.kind, top: e.top, height: e.height });
      if (e.type === 'takeoff') {
        takeoffs.push({ ...e, t, wallRide: null });
        if (e.kind === 'quarter' && (e.from === 'TRQL' || e.from === 'TRQR')) { air = { t, id: e.from, kind: 'air', air: e.air, apex: -9, x: e.x, z: e.z, pop: !!e.pop }; hits.push(air); }
      }
      if (e.type === 'land') { lands.push({ ...e, t, wall: e.wall }); if (air) { air.landT = t; air.land = e; } air = null; }
      if (e.type === 'respawn') respawns++;
    }
  }
  return { r, t, hits, floor, takeoffs, lands, respawns, modes };
}

test('pipe: the idle rider (17 m/s, 45 degrees, no input) weaves five to seven walls about 3 s apart, each a lip slash or an air, never popped', () => {
  const o = ride();
  const walls = o.hits.map((h) => `${h.id} ${h.kind}${h.kind === 'air' ? ` +${h.apex.toFixed(1)} m ${h.air.toFixed(2)} s` : ` ${h.top.toFixed(1)} m`} at ${h.t.toFixed(1)} s`);
  console.log(walls.join('\n'), `\nfloor ${Math.min(...o.floor).toFixed(0)} to ${Math.max(...o.floor).toFixed(0)} km/h`);
  assert.ok(o.hits.length >= 5 && o.hits.length <= 7, `${o.hits.length} wall hits`);
  // pipe plan P1 (A3): the lock carries every wall to the lip
  for (const h of o.hits) assert.ok(h.kind === 'lip' || h.kind === 'air', `${h.id} ${h.kind}`);
  for (let i = 1; i < o.hits.length; i++) assert.notEqual(o.hits[i].id, o.hits[i - 1].id, 'the walls alternate');
  const cad = (o.hits[o.hits.length - 1].t - o.hits[0].t) / (o.hits.length - 1);
  assert.ok(cad >= 2.8 && cad <= 3.6, `cadence ${cad.toFixed(2)} s`);
  // every take-off from a wall is at its lip (95% of the wall's height or more): no launch from part way up
  for (const k of o.takeoffs.filter((e) => e.kind === 'quarter')) {
    const g = WALL_GEOM[k.from], [d] = wallLocal(g, k.x, k.z);
    assert.ok(d >= g.xr - 0.1, `${k.from} take-off ${d.toFixed(2)} m from the foot (lip ${g.xr.toFixed(2)})`);
  }
  assert.ok(!o.takeoffs.some((e) => e.kind === 'pop' || e.kind === 'perfect-pop'), 'no pop without input');
  // the floor speed after the second wall (review 3.6: 55 to 72 km/h; the review's model 64 to 75; the video 60 to
  // 69): 58 to 76 km/h (measured 64 to 72; with the lock and VA_MAX 12, 62 to 65)
  assert.ok(Math.min(...o.floor) >= 58 && Math.max(...o.floor) <= 76, `floor ${Math.min(...o.floor).toFixed(0)} to ${Math.max(...o.floor).toFixed(0)} km/h`);
  // unpopped airs leave the lip by up to 2.0 m (with the lock, the idle rider's airs are small: 0.1 to 0.5 m)
  const airs = o.hits.filter((h) => h.kind === 'air' && h.z < 1140);
  for (const a of airs) assert.ok(a.apex >= 0 && a.apex <= 2.0, `air +${a.apex.toFixed(2)} m over the lip`);
  assert.equal(o.respawns, 0);
  assert.ok(o.r.z >= 1152 && o.r.mode !== MODE.GRIND, `exits riding (pz ${o.r.z.toFixed(0)}, ${o.r.mode})`);
});

test('pipe: energy on the wall (lock released): a carve tops out at the speed up the wall can carry it, less friction; the speed comes back', () => unlocked(() => {
  // ride into the right wall from the floor at 52 degrees at a range of speeds below the lip
  for (const v of [12, 14, 16]) {
    let entry = null, top = null, exitSpeed = null;
    ride({ x: -84, z: 1040, v, h: 52, toZ: 1080, maxT: 4, onStep: (r) => {
      if (r.wallRide && !entry) entry = { ws: r.wallRide.ws, a: r.wallRide.a, speed: Math.hypot(r.wallRide.ws, r.wallRide.va) };
      if (entry && !r.wallRide && exitSpeed === null && r.mode === MODE.RIDE) exitSpeed = r.speed;
      for (const e of r.events) if (e.type === 'wall' && e.kind === 'carve' && top === null) top = e.top;
    } });
    assert.ok(entry && top !== null && exitSpeed !== null, `${v} m/s: entry, carve and exit`);
    const ideal = (entry.ws * entry.ws) / (2 * AIR.GRAVITY * Math.cos(entry.a));
    assert.ok(top <= ideal + 0.05 && top >= ideal - 0.8, `${v} m/s: top ${top.toFixed(2)} m, energy height ${ideal.toFixed(2)} m`);
    // the speed comes back: down the pipe the speed along it grows a little, the friction costs a little
    assert.ok(Math.abs(exitSpeed / entry.speed - 1) <= 0.12, `${v} m/s: exit ${exitSpeed.toFixed(1)} vs entry ${entry.speed.toFixed(1)} m/s`);
  }
}));

test('pipe: entered slow (13 m/s, lock released), the first walls are carves and they rise as the pipe gives speed', () => unlocked(() => {
  const o = ride({ v: 13 });
  const first = o.hits.slice(0, 4);
  assert.equal(first.length, 4);
  assert.ok(first.slice(0, 2).every((h) => h.kind === 'carve'), first.map((h) => h.kind).join(' '));
  const tops = first.filter((h) => h.kind === 'carve').map((h) => h.top);
  for (let i = 1; i < tops.length; i++) assert.ok(tops[i] > tops[i - 1] - 0.05, `tops ${tops.map((x) => x.toFixed(1)).join(' ')}`);
  assert.ok(tops[tops.length - 1] > tops[0] + 1, `tops ${tops.map((x) => x.toFixed(1)).join(' ')}`);
  assert.equal(o.respawns, 0);
}));

test('pipe: entered slow (13 m/s) with the lock: every wall tops out at 85% of its height or reaches the lip', () => {
  const o = ride({ v: 13 });
  assert.ok(o.hits.length >= 4, `${o.hits.length} hits`);
  for (const h of o.hits) assert.ok(h.kind !== 'carve' || h.top >= 0.85 * h.height, `${h.id} ${h.kind} ${h.top} of ${h.height} m`);
  assert.equal(o.respawns, 0);
});

test('pipe: at the lip under AIR_MIN the rider rolls over and back (a lip slash) and stays riding; above it, an air (lock released)', () => unlocked(() => {
  const seenKinds = [];
  for (let v = 15; v <= 21; v += 0.2) {
    let first = null, modeAfter = null;
    ride({ x: -84, z: 1040, v, h: 52, toZ: 1075, maxT: 3, onStep: (r) => {
      for (const e of r.events) if (!first && ((e.type === 'wall' && e.kind) || (e.type === 'takeoff' && e.kind === 'quarter'))) { first = e; modeAfter = r.mode; }
    } });
    const kind = first.type === 'wall' ? first.kind : 'air';
    seenKinds.push(kind);
    if (kind === 'lip') assert.equal(modeAfter, MODE.RIDE, `lip slash at ${v.toFixed(1)} m/s stays riding`);
  }
  // with more speed: carves, then lip slashes, then airs, in that order
  const order = seenKinds.filter((k, i) => i === 0 || k !== seenKinds[i - 1]);
  assert.deepEqual(order, ['carve', 'lip', 'air'], seenKinds.join(' '));
}));

test('pipe: a tap in the gold zone pops 0.2 to 0.5 s more air; a flick there starts its trick at the take-off', () => {
  const base = ride({ x: -84, z: 1040, v: 20, h: 52, toZ: 1090, maxT: 4 });
  const plain = base.hits.find((h) => h.kind === 'air');
  let tapped = false;
  const pop = ride({ x: -84, z: 1040, v: 20, h: 52, toZ: 1090, maxT: 4, input: (r) => (r.wallZone && !tapped ? ((tapped = true), { pop: true }) : {}) });
  const popped = pop.hits.find((h) => h.kind === 'air');
  assert.ok(plain && popped, 'both air');
  const gain = popped.landT - popped.t - (plain.landT - plain.t);
  // (pipe plan P1: at 20 m/s the pop is near the pop law's cap, so it adds about 0.25 s; P5's level floor: 0.24)
  assert.ok(gain >= 0.2 && gain <= 0.5, `the pop adds ${gain.toFixed(2)} s (${(plain.landT - plain.t).toFixed(2)} to ${(popped.landT - popped.t).toFixed(2)})`);
  assert.ok(popped.pop && pop.r.events.some((e) => e.type === 'pop' && e.perfect && e.wall === 'TRQR'), 'a perfect pop off the wall');
  assert.ok(popped.apex > plain.apex + 0.5, `apex +${plain.apex.toFixed(1)} to +${popped.apex.toFixed(1)} m`);
  // a swiped pop in the zone (pipe plan P2: control.js sends pop with popDir on a wall): the trick starts at the
  // take-off and finishes before the re-entry
  let flicked = false;
  const fl = ride({ x: -84, z: 1040, v: 20, h: 52, toZ: 1090, maxT: 4, input: (r) => (r.wallZone && !flicked ? ((flicked = true), { pop: true, popDir: 'left' }) : {}) });
  const ev = fl.r.events, k = ev.findIndex((e) => e.type === 'takeoff' && e.kind === 'quarter');
  const start = ev.findIndex((e) => e.type === 'trick-start');
  assert.ok(k >= 0 && start > k && ev[start].t - ev[k].t <= DT + 1e-9, `trick-start ${start >= 0 ? (ev[start].t - ev[k].t).toFixed(3) : 'none'} s after the take-off`);
  const land = ev.find((e, i) => i > k && e.type === 'land');
  const done = ev.findIndex((e, i) => i > start && e.type === 'trick-done');
  assert.ok(done > start && ev[done].t <= land.t, 'the trick finished before the re-entry');
  assert.ok(land.wall === 'TRQR' && land.tricks.length >= 1, `landed on ${land.wall} with ${land.tricks.map((q) => q.name).join(', ')}`);
});

test('pipe: 200 airs with air steer up to 0.5 all come down on the same wall or its deck, none respawns', () => {
  const rnd = mulberry32(42);
  let n = 0;
  const bad = [];
  while (n < 200) {
    const v = 18.5 + rnd() * 3, steer = (rnd() * 2 - 1) * 0.5, z0 = 990 + rnd() * 100;
    let takeoff = null, landed = null, seen = 0;
    const o = ride({ x: -84, z: z0, v, h: 52, toZ: z0 + 60, maxT: 4, input: (r) => (r.mode === MODE.AIR ? { steer } : {}), onStep: (r) => {
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        if (e.type === 'takeoff' && e.kind === 'quarter' && !takeoff) takeoff = e;
        if (e.type === 'land' && takeoff && !landed) landed = e;
      }
    } });
    if (!takeoff) continue;
    n++;
    if (o.respawns) bad.push(`v ${v.toFixed(1)} steer ${steer.toFixed(2)}: respawn`);
    const g = WALL_GEOM[takeoff.from], [d] = landed ? wallLocal(g, landed.x, landed.z) : [0];
    if (!landed) { bad.push(`v ${v.toFixed(1)}: no landing`); continue; }
    if (d < 0) bad.push(`v ${v.toFixed(1)} steer ${steer.toFixed(2)}: landed ${d.toFixed(1)} m from ${takeoff.from}'s foot`);
  }
  assert.deepEqual(bad, []);
});

test('pipe: a shallow line held at 30 degrees only carves, under 3 m up the walls (lock released)', () => unlocked(() => {
  const o = ride({ v: 17, h: 30, onStep: (r) => { if (!r.wallRide && r.mode === MODE.RIDE && r.z > 966) r.heading = Math.sign(Math.sin(r.heading) || 1) * 30 * DEG; } });
  assert.ok(o.hits.length >= 3);
  for (const h of o.hits) { assert.equal(h.kind, 'carve'); assert.ok(h.top < 3, `top ${h.top.toFixed(1)} m`); }
}));

test('pipe: the same 30 degree line with the lock reaches the lip of every wall (a lip slash with no input)', () => {
  const o = ride({ v: 17, h: 30, onStep: (r) => { if (!r.wallRide && r.mode === MODE.RIDE && r.z > 966) r.heading = Math.sign(Math.sin(r.heading) || 1) * 30 * DEG; } });
  assert.ok(o.hits.length >= 3);
  for (const h of o.hits) assert.ok(h.kind === 'lip' || h.kind === 'air', `${h.id} ${h.kind}`);
});

test('pipe: steering away from a locked wall releases the lock: the wall is a carve again', () => {
  // 13 m/s at 52 degrees into TRQR locks and reaches the lip; steering hard away on the wall turns it into a carve
  const idle = ride({ x: -84, z: 1040, v: 13, h: 52, toZ: 1075, maxT: 3 });
  assert.ok(idle.hits[0] && idle.hits[0].kind === 'lip', `idle ${idle.hits[0] && idle.hits[0].kind}`);
  const away = ride({ x: -84, z: 1040, v: 13, h: 52, toZ: 1075, maxT: 3, input: (r) => (r.wallRide ? { steer: -r.wallRide.g.sR * Math.sign(r.wallRide.va || 1) } : {}) });
  assert.equal(away.hits[0] && away.hits[0].kind, 'carve');
});

test('pipe: 30 minutes of random gestures inside the pipe: only RIDE, AIR, GRIND, never under 6 m/s, no respawn', () => {
  const rnd = mulberry32(7);
  let t = 0, steer = 0, minSpeed = Infinity, respawns = 0;
  const modes = new Set();
  while (t < 1800) {
    const r = createRider({ spawn: { x: -85 + (rnd() * 2 - 1) * 4, z: 962 + rnd() * 40, heading: (rnd() * 2 - 1) * 0.9 } });
    r.speed = 12 + rnd() * 8;
    // (inside the pipe: a rider steered out over a deck and away is started again at the top)
    while (r.z < 1150 && t < 1800 && r.x > -108 && r.x < -62) {
      if (rnd() < 0.05) steer = Math.max(-1, Math.min(1, steer + (rnd() * 2 - 1) * 0.8));
      const g = rnd();
      const inp = { steer, pop: g < 0.004, tap: g > 0.996, flick: g > 0.004 && g < 0.008 ? ['left', 'right', 'up', 'down', 'up-left'][Math.floor(rnd() * 5)] : null, hold: rnd() < 0.2 };
      r.step(DT, inp);
      t += DT;
      modes.add(r.mode);
      minSpeed = Math.min(minSpeed, r.speedNow);
    }
    respawns += r.stats.respawns;
  }
  assert.deepEqual([...modes].filter((m) => ![MODE.RIDE, MODE.AIR, MODE.GRIND].includes(m)), []);
  assert.ok(minSpeed >= 6 - 1e-6, `speed ${minSpeed.toFixed(2)} m/s`);
  assert.equal(respawns, 0);
});

test('pipe: the Scrap Garden\'s quarters keep their launch; every mountain quarter and bank is a contour wall', () => {
  for (const q of QUARTERS) assert.equal(isContour(q), q.zone !== 'garden', q.id);
  assert.ok(L && R && L.xr > 6 && Math.abs(L.q.lipPx - R.q.lipPx - -24) < 1e-9, 'lips 24 m apart');
});

test('pipe: the yard line, autopilot: drops in off the roll-in wall at 17 m/s or more, five pipe walls, no respawn', () => {
  const r = createRider({ spawn: { x: -93, z: 925, heading: 0 } });
  r.speed = 10;
  const ap = createAutopilot({ line: 'yard' });
  let t = 0, seen = 0, entry = null;
  const walls = [];
  while (r.z < 1160 && t < 30) {
    r.step(DT, ap.input(r));
    t += DT;
    if (entry === null && r.z >= 962) entry = r.speedNow;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'wall' && e.kind) walls.push(e.id);
      if (e.type === 'takeoff' && e.kind === 'quarter') walls.push(e.from);
    }
  }
  assert.ok(entry >= 16.5, `entry ${(entry * KMH).toFixed(0)} km/h`);
  assert.equal(walls[0], 'TRB0', walls.join(' '));
  assert.ok(walls.filter((w) => w === 'TRQL' || w === 'TRQR').length >= 5, walls.join(' '));
  assert.equal(r.stats.respawns, 0);
});
