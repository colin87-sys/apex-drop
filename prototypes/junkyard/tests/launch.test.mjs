// The launch law and the side-wall rule (physics audit, FABLE-PHYSICS-AUDIT.md parts B and L): more speed into a
// feature mostly means more distance, not more height; a kicker's side is slid along, never climbed; a landing into a
// rising face is a case; a pop on a kicker's run is kept for its lip. The sweeps reuse tools/physics/launch-lib.mjs
// (`node tools/physics/launch-audit.mjs` prints the full tables).
import test from 'node:test';
import assert from 'node:assert/strict';
import { R, L, DEG, sizeOf, measure } from '../tools/physics/launch-lib.mjs';
import { shapeLaunch, designSpeed, thetaMax, perfectPopUp } from '../src/sim/launch.js';
import { createRider, popZoneAt, MAGNET_ENTRIES } from '../src/sim/rider.js';
import { groundAt, slopeAlong } from '../src/park/terrain.js';
import { LAUNCH, RIDE } from '../src/config.js';

const DT = 1 / 120;
const K_BY_ID = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

test('the law: a ramp below the knee, the height grows slowly above it, the speed is kept', () => {
  const k = K_BY_ID.BFS2, K = LAUNCH.KNEE * designSpeed(k), th = thetaMax(k);
  // below the knee: v sin(theta) up, the rest forward
  const v = 0.8 * K, a = shapeLaunch(v, v * Math.tan(th), k);
  assert.ok(Math.abs(a.vy - v * Math.sin(th)) < 1e-9);
  assert.ok(Math.abs(Math.hypot(a.vy, a.speed) - v) < 1e-9, 'speed kept');
  // above the knee: twice the speed is 2^P times the upward speed, the rest goes forward
  const b = shapeLaunch(K, K * Math.tan(th), k), c = shapeLaunch(2 * K, 2 * K * Math.tan(th), k);
  assert.ok(Math.abs(c.vy / b.vy - 2 ** LAUNCH.P) < 1e-6, `${c.vy / b.vy}`);
  assert.ok(Math.abs(Math.hypot(c.vy, c.speed) - 2 * K) < 1e-9);
  // a steeper step than the lip (a crease, a side) is cut to the lip's angle
  const d = shapeLaunch(10, 10 * Math.tan(70 * DEG), k);
  assert.ok(d.vy <= 10 * Math.sin(th) + 1e-9);
  // no kicker: 25 degrees at most; never under the slowest a rider rolls
  const f = shapeLaunch(30, 30, null);
  assert.ok(Math.atan2(f.vy, f.speed) <= LAUNCH.FLAT_LIP * DEG + 1e-9);
  assert.ok(shapeLaunch(RIDE.SPEED_MIN, 40, null).speed >= RIDE.SPEED_MIN - 1e-9);
  // the Garden keeps its tangent law below the knee
  const g = shapeLaunch(8, 8 * Math.tan(40 * DEG), null, true);
  assert.ok(Math.abs(g.vy - 8 * Math.tan(40 * DEG)) < 1e-9 && g.speed === 8);
  // a PERFECT POP pops by the kicker's size
  assert.ok(perfectPopUp({ H: 0.5 }) < perfectPopUp({ H: 1.0 }) && perfectPopUp({ H: 1.0 }) < perfectPopUp({ H: 5 }));
});

/** Straight up a kicker's run at ground speed v; its own lip take-off, or null. */
function straight(k, v) {
  const e = MAGNET_ENTRIES.find((q) => q.id === k.id);
  for (const back of [10, 3, 0.5]) {
    const m = measure({ x: e.x - Math.sin(e.dir) * back, z: e.z - Math.cos(e.dir) * back, heading: e.dir }, v, { want: (ev) => ev.from === k.id && ev.kind === 'lip', T: 4 });
    if (m) return m;
  }
  return null;
}
const MOUNTAIN = L.KICKERS.filter((k) => k.zone !== 'garden' && !k.rot);

test('every mountain kicker at 32 m/s: higher than at its design speed by little, S kickers 1 m at most (median)', () => {
  const bad = [], sApex = [];
  let n = 0;
  for (const k of MOUNTAIN) {
    const a = straight(k, designSpeed(k)), b = straight(k, 32);
    if (!a || !b) continue;
    n++;
    if (sizeOf(k) === 'S') sApex.push(b.apexUp);
    // the owner's complaint: carrying speed into a small kicker flew extremely high
    if (b.apexUp > Math.max(1.8 * a.apexUp, a.apexUp + 1.2)) bad.push(`${k.id}: ${a.apexUp.toFixed(2)} m at ${designSpeed(k)} m/s, ${b.apexUp.toFixed(2)} m at 32`);
  }
  assert.ok(n > 150, `${n} kickers measured`);
  assert.deepEqual(bad, []);
  assert.ok(median(sApex) <= 1.0, `S median ${median(sApex).toFixed(2)} m`);
  assert.ok(Math.max(...sApex) <= 2.6, `S max ${Math.max(...sApex).toFixed(2)} m`);
});

test('kicker sides at 20 and 28 m/s: slid along, not climbed (median apex above the take-off 2 m or less)', () => {
  let walls = 0;
  for (const v of [20, 28]) {
    const up = [];
    for (const k of MOUNTAIN.filter((q) => q.H >= 1)) for (const ang of [20, 35]) {
      const s = L.kickerSpan(k), zmid = s.lip - k.L * 0.35, a = ang * DEG;
      const r = createRider({ spawn: { x: k.c[0] - k.W / 2 - 0.3 - Math.sin(a) * 6, z: zmid - Math.cos(a) * 6, heading: a } });
      const m = measure(null, v, { rider: (r.speed = v, r), want: (ev) => ev.kind === 'lip' && ev.air > 0.25, T: 2 });
      walls += r.events.filter((e) => e.type === 'wall' && e.snow).length;
      up.push(m ? m.apexUp : 0);
    }
    assert.ok(median(up) <= 2.0, `${v} m/s: median ${median(up).toFixed(2)} m`);
  }
  assert.ok(walls > 50, `${walls} snow-wall slides`);
});

test('a landing into a kicker\'s rising run is a case: SKETCHY, slower, no free re-launch', () => {
  const k = K_BY_ID.BFS2, s = L.kickerSpan(k);
  const z = s.lip - 1, x = k.c[0];
  const r = createRider({ spawn: { x, z: z - 0.5, heading: 0 } });
  r.mode = 'AIR';
  r.y = groundAt(x, z - 0.5) + 0.3;
  r.vx = 0; r.vz = 18; r.vy = -2;
  r.landing = { time: 0.2, x, z }; r.landingAt = 0;
  assert.ok(-slopeAlong(x, z, 0, 0.25) > LAUNCH.CASE_SLOPE * DEG, 'the run rises steeply there');
  const ev = [];
  for (let t = 0; t < 2 && !ev.some((e) => e.type === 'land'); t += DT) { r.step(DT, {}); ev.push(...r.events); r.events.length = 0; }
  const land = ev.find((e) => e.type === 'land');
  assert.ok(land && land.cased, `cased: ${JSON.stringify(land)}`);
  assert.equal(land.grade, 'SKETCHY');
  assert.ok(r.speed < 18 * Math.cos(LAUNCH.CASE_SLOPE * DEG), `speed after ${r.speed.toFixed(1)}`);
});

test('a PERFECT POP early on a mountain kicker\'s run is kept for its lip', () => {
  const k = K_BY_ID.BFS2, e = MAGNET_ENTRIES.find((q) => q.id === k.id);
  const r = createRider({ spawn: { x: e.x - Math.sin(e.dir) * 10, z: e.z - Math.cos(e.dir) * 10, heading: e.dir } });
  let popT = null, tko = null;
  for (let t = 0; t < 4 && !tko; t += DT) {
    r.speed = Math.max(r.speed, designSpeed(k));
    const pz = popZoneAt(r.x, r.z);
    r.step(DT, { pop: popT === null && r.mode === 'RIDE' && pz && pz.id === k.id });
    for (const ev of r.events) { if (ev.type === 'pop') popT = t; if (ev.type === 'takeoff' && ev.from === k.id) tko = { ...ev, t }; }
    r.events.length = 0;
  }
  assert.ok(popT !== null, 'popped');
  assert.ok(tko && tko.kind === 'perfect-pop' && tko.from === k.id, JSON.stringify(tko));
  assert.ok(tko.t > popT, 'the pop waited for the lip');
  assert.ok(tko.vy > 0);
});
