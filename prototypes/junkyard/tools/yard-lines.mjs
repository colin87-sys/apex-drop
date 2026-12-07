// Feel pass Y (fun-research/FEEL_PASS_PLAN.md 4.4): ride the Yard kicker lines (layout/yardlines.js) on their own
// lines with the autopilot and report each kicker of the line: speed in, air, landing grade and surface, the gap from
// the landing before to its lip; plus respawns, walls, knocks and the chain's gap event. Real units in the print.
// An event's `hit` is false for a pipe or berm wall ridden (a 'wall' event with no solid), true for a collision.
//   node tools/yard-lines.mjs [line,line] [--pop] [--off 1.5] [--speed 1.1]
import { createRider, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import * as L from '../src/park/layout.js';
import { realTime, realSpeed } from '../src/config.js';

const DT = 1 / 120;
// line -> the prefix of its kickers and its chain gap
export const YARD_LINES = { blockWest: ['YLB', 'SEAM_STEPS'], forkWest: ['YLF', 'TINES'], courtsWest: ['YLC', 'SIDELINE'], troughLeft: ['YLT', 'DECKSIDE'], lugeEast: ['YLL', 'GULLY_RIM'] };
export const ZONE_PACKS = { YLB: 'SEAM_STEPS', YLC: 'SIDELINE', YLF: 'TINES', YLT: 'DECKSIDE', YLL: 'GULLY_RIM' };

/** Ride `line`. `pop`: a PERFECT POP on every YL kicker; `off`: m to the rider's right from 25 m before the first YL
 *  kicker of the line (the autopilot then holds that offset); `speed`: arrival speed factor there. */
export function rideYardLine(line, { pop = false, off = 0, speed = 1, maxT = 300 } = {}) {
  const r = createRider(), ap = createAutopilot({ line, tricks: false, pops: pop ? (q) => q.mode === 'RIDE' && (popZoneAt(q.x, q.z)?.id || '').startsWith('YL') : null });
  const first = L.KICKERS.filter((k) => k.id.startsWith('YL') && L.LINES[line].some((p) => Math.hypot(p[0] - k.c[0], p[1] - k.c[1]) < 12)).sort((a, b) => a.c[1] - b.c[1])[0];
  let t = 0, cur = null, last = null, done = false, shifted = false;
  const airs = [], events = [], gaps = [];
  while (t < maxT && !done) {
    const inp = ap.input(r);
    if (first && !shifted && r.z > first.c[1] - first.L - 25) {
      shifted = true;
      if (off) { r.x += Math.cos(r.heading) * off; r.z -= Math.sin(r.heading) * off; }
      if (speed !== 1) r.speed *= speed;
    }
    r.step(DT, inp); t += DT;
    for (const e of r.events) {
      if (e.type === 'takeoff') cur = { id: e.from || null, t, vIn: r.takeIn, z: r.z };
      if (e.type === 'land' && cur) {
        Object.assign(cur, { air: e.airTime, grade: e.grade, surface: e.surface, rail: !!e.rail, cased: !!e.cased, tl: t, lz: e.z, gap: last ? cur.t - last.tl : null });
        if (cur.id && cur.id.startsWith('YL')) airs.push(cur);
        last = cur; cur = null;
      }
      if (e.type === 'grind') { last = null; }
      if (['respawn', 'wall', 'knock', 'smack'].includes(e.type)) events.push({ type: e.type, t, z: r.z, x: r.x, id: e.id || e.solid || e.reason || '', hit: e.type !== 'wall' || !!e.solid });
      if (e.type === 'gap') gaps.push(e.id);
      if (e.type === 'finish') done = true;
    }
    r.events.length = 0;
    if (first && r.z > L.KICKERS.filter((k) => k.id.startsWith('YL')).reduce((m, k) => (Math.abs(k.c[0] - first.c[0]) < 20 ? Math.max(m, k.c[1]) : m), 0) + 300) done = true;
  }
  return { line, airs, events, gaps };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
  const lines = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2].split(',') : Object.keys(YARD_LINES);
  for (const line of lines) {
    const o = rideYardLine(line, { pop: process.argv.includes('--pop'), off: +arg('off', 0), speed: +arg('speed', 1) });
    console.log(`## ${line}: gaps ${o.gaps.join(', ') || '-'}; events ${o.events.map((e) => `${e.type}@${e.x.toFixed(0)},${e.z.toFixed(0)} ${e.id}`).join(' ') || 'none'}`);
    for (const a of o.airs) console.log(`   ${a.id} in ${realSpeed(a.vIn * 3.6).toFixed(0)} km/h, air ${realTime(a.air).toFixed(2)} s (${a.air.toFixed(2)} sim), ${a.grade}${a.cased ? ' cased' : ''} on ${a.surface}${a.gap !== null ? `, gap ${realTime(a.gap).toFixed(2)} s` : ''}`);
  }
}
