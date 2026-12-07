// Feel pass (fun-research/FEEL_PASS_PLAN.md 2.3): autopilot rides of the map's lines. For every air: the speed into
// the take-off (the rider's own takeIn), the air, the landing speed and grade, the surface; per line the run time, the
// mean speed and the slow stretches (under SLOW m/s sim for 0.4 s or more) with the event before each. Port of
// feel-pass-tools/lines.mjs, linesum.py and slow.mjs. The table prints REAL units (SIM.WORLD_RATE); rows are sim.
//   JJ_MAP=glacier node tools/speed-kept.mjs [line,line] [--json out.json]
import fs from 'node:fs';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import * as L from '../src/park/layout.js';
import { realTime, realSpeed } from '../src/config.js';

const DT = 1 / 120, SLOW = 9;

export function rideLine(line, { maxT = 400 } = {}) {
  const r = createRider(), ap = createAutopilot({ line });
  let t = 0, fin = null, cur = null, vSum = 0, n = 0, lastEv = null, slow = null;
  const hops = [], respawns = [], stretches = [];
  while (t < maxT && fin === null) {
    r.step(DT, ap.input(r)); t += DT;
    if (r.mode === 'RIDE') { vSum += r.speed; n++; }
    for (const e of r.events) {
      if (e.type === 'takeoff') cur = { id: e.from || null, kind: e.kind, t, vIn: r.takeIn };
      if (e.type === 'land' && cur) {
        Object.assign(cur, { air: e.airTime, vLand: e.speed, grade: e.grade, cased: !!e.cased, surface: e.surface, rail: !!e.rail, wall: e.wall || null, tl: t });
        hops.push(cur); cur = null;
      }
      if (e.type === 'respawn') { respawns.push({ t, reason: e.reason }); cur = null; }
      if (e.type === 'finish') fin = e.time;
      if (['land', 'wall', 'respawn', 'grind', 'grind-end', 'bonk', 'knock', 'smack'].includes(e.type)) lastEv = { type: e.type, grade: e.grade || null, cased: !!e.cased, t };
    }
    r.events.length = 0;
    const isSlow = r.mode === 'RIDE' && r.speed < SLOW;
    if (isSlow && !slow) slow = { t0: t, x: r.x, z: r.z, min: r.speed, after: lastEv };
    if (slow && isSlow) slow.min = Math.min(slow.min, r.speed);
    if (slow && !isSlow) { slow.dur = t - slow.t0; if (slow.dur >= 0.4) stretches.push(slow); slow = null; }
  }
  return { line, time: fin, elapsed: t, meanV: vSum / Math.max(1, n), hops, respawns, stretches };
}

/** A landing the S1 rule covers: not SKETCHY, not cased, not onto a rail (rails keep their own rules). */
export const cleanOnGround = (h) => h.grade !== 'SKETCHY' && !h.cased && !h.rail;
/** The airs that count: 0.5 s (sim) or more off a named feature, not a hop. */
export const featureAirs = (ride) => ride.hops.filter((h) => h.id && h.air >= 0.5 && h.kind !== 'hop' && h.kind !== 'hop-on');

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), lines = a[0] && !a[0].startsWith('--') ? a[0].split(',') : Object.keys(L.LINES);
  const out = {};
  console.log(`| Line (${L.MAP_ID}) | Time s real | Mean km/h real | Airs | Median air s real | Kept: land at or above speed in | Of them not SKETCHY, not onto a rail | Slow stretches (after a CLEAN landing) |`);
  console.log('|---|---|---|---|---|---|---|---|');
  for (const ln of lines) {
    if (!L.LINES[ln]) continue;
    const o = rideLine(ln); out[ln] = o;
    const big = featureAirs(o), ok = big.filter((h) => h.vLand >= h.vIn - 0.01);
    const snow = big.filter(cleanOnGround);
    const med = big.length ? [...big].sort((x, y) => x.air - y.air)[big.length >> 1].air : 0;
    const afterClean = o.stretches.filter((s) => s.after && s.after.type === 'land' && s.after.grade !== 'SKETCHY' && s.t0 - s.after.t <= 1).length;
    console.log(`| ${ln} | ${o.time != null ? realTime(o.time).toFixed(1) : 'DNF'} | ${(realSpeed(o.meanV) * 3.6).toFixed(0)} | ${big.length} | ${realTime(med).toFixed(2)} | ${ok.length} of ${big.length} | ${snow.filter((h) => h.vLand >= h.vIn - 0.01).length} of ${snow.length} | ${o.stretches.length} (${afterClean}) |`);
  }
  if (a.includes('--json')) fs.writeFileSync(a[a.indexOf('--json') + 1], JSON.stringify(out));
}
