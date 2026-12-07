// Feel pass (fun-research/FEEL_PASS_PLAN.md 2.2): every kicker of the map from a straight approach 30 m before its foot,
// with no input and with a PERFECT POP: the speed in, the flight, the air, the landing speed and grade, and the speed
// kept (the speed just after the landing over the speed just before the take-off). Port of feel-pass-tools/census.mjs.
// The table prints REAL units (after the world clock, SIM.WORLD_RATE); --json writes the rows in sim units.
//   JJ_MAP=glacier node tools/kicker-census.mjs [--json out.json] [--min-h 3]
import fs from 'node:fs';
import { createRider, popZoneAt, kickerAt } from '../src/sim/rider.js';
import * as T from '../src/park/terrain.js';
import * as L from '../src/park/layout.js';
import { realTime, realSpeed } from '../src/config.js';

const DEG = Math.PI / 180, DT = 1 / 120;

/** One straight flight off kicker `k`: { took, land, after } (sim units). */
export function flyKicker(k, { dist = 30, pop = 'none', maxT = 20 } = {}) {
  const r = (k.rot || 0) * DEG, sx = Math.sin(r), sz = Math.cos(r);
  const x = k.c[0] - sx * (k.L + dist), z = k.c[1] - sz * (k.L + dist);
  const rd = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: r } });
  let t = 0, took = null, land = null, popped = false, after = null, tLand = 0;
  while (t < maxT && !after) {
    let tap = false;
    if (pop !== 'none' && !popped && rd.mode === 'RIDE' && kickerAt(rd.x, rd.z) === k.id) {
      const zone = popZoneAt(rd.x, rd.z); tap = !!(zone && zone.id === k.id); if (tap) popped = true;
    }
    const before = rd.speed;
    rd.step(DT, { steer: 0, pop: tap }); t += DT;
    for (const e of rd.events) {
      if (e.type === 'takeoff' && e.from === k.id && !took) took = { v: before, x: rd.x, z: rd.z };
      if (e.type === 'land' && took && !land) { land = { x: e.x, z: e.z, air: e.airTime, grade: e.grade, speed: e.speed, cased: !!e.cased }; tLand = t; }
      if (e.type === 'respawn' && took && !land) { land = { respawn: e.reason }; after = {}; }
    }
    rd.events.length = 0;
    if (land && !land.respawn && t - tLand >= 1) after = { v1: rd.speed };
  }
  return { took, land, after };
}

export function census({ minH = 0 } = {}) {
  const rows = [];
  for (const k of L.KICKERS) {
    if ((k.H ?? 0) < minH) continue;
    const r = (k.rot || 0) * DEG, sx = Math.sin(r), sz = Math.cos(r);
    const row = { id: k.id, zone: k.zone, H: k.H };
    for (const pop of ['none', 'gold']) {
      let f; try { f = flyKicker(k, { pop }); } catch (e) { f = {}; }
      row[pop] = f.took && f.land && !f.land.respawn
        ? { vIn: f.took.v, air: f.land.air, len: (f.land.x - k.c[0]) * sx + (f.land.z - k.c[1]) * sz, vLand: f.land.speed, grade: f.land.grade, cased: f.land.cased }
        : null;
    }
    rows.push(row);
  }
  return rows;
}

const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
export function summary(rows) {
  const fl = rows.filter((x) => x.none);
  const g = rows.filter((x) => x.gold).map((x) => x.gold.air);
  return {
    kickers: rows.length, fly: fl.length,
    vInKmh: realSpeed(med(fl.map((x) => x.none.vIn))) * 3.6, flight: med(fl.map((x) => x.none.len)),
    air: realTime(med(fl.map((x) => x.none.air))), airPerfectPop: realTime(med(g)),
    kept: med(fl.map((x) => x.none.vLand / x.none.vIn)), atOrAbove: fl.filter((x) => x.none.vLand >= x.none.vIn - 0.05).length,
    notSketchy: fl.filter((x) => x.none.grade !== 'SKETCHY').length,
    keptNotSketchy: fl.filter((x) => x.none.grade !== 'SKETCHY' && x.none.vLand >= x.none.vIn - 0.05).length,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv, minH = a.includes('--min-h') ? +a[a.indexOf('--min-h') + 1] : 0;
  const rows = census({ minH });
  if (a.includes('--json')) fs.writeFileSync(a[a.indexOf('--json') + 1], JSON.stringify(rows));
  const s = summary(rows);
  console.log(`${L.MAP_ID}${minH ? ` (H >= ${minH} m)` : ''}: ${s.kickers} kickers, ${s.fly} fly; speed in ${s.vInKmh.toFixed(0)} km/h real; flight ${s.flight.toFixed(1)} m; air ${s.air.toFixed(2)} s real (PERFECT POP ${s.airPerfectPop.toFixed(2)} s); speed kept median ${s.kept.toFixed(3)}; land at or above speed in ${s.atOrAbove} of ${s.fly} (${s.keptNotSketchy} of ${s.notSketchy} not SKETCHY)`);
}
