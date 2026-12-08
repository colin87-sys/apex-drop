// Rails 2 step 2: the lock sweep. Needs process.env.JJ_MAP set before this is imported. For every rail (a free span of 4 m or more), approaches from 0 to 90 degrees either side
// of the rail's direction (both ways along it), the flight meeting the rail's height 0 to 1.4 m to the side of it, at three speeds: how many lock (on any rail), and on this one.
import { createRider, MODE } from '../src/sim/rider.js';
import { groundAt } from '../src/park/terrain.js';
import { RAILS_Q, railAt, nearestOnRail } from '../src/sim/railQuery.js';
import { AIR, RAILS2, setRails2 } from '../src/config.js';

const DEG = Math.PI / 180, G = AIR.GRAVITY, DT = 1 / 120;
export const ANGLES = [-90, -75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75, 90];
export const OFFS = [0, 0.7, -0.7, 1.2, -1.2, 1.4, -1.4];
export const SPEEDS = [6, 10, 16];
const _a = {};

function airRider(x, y, z, h, v, vy) {
  const rd = createRider({ spawn: { x, z, y: groundAt(x, z), heading: h } });
  rd.heading = h; rd.speed = v; rd.mode = MODE.AIR; rd.air = { exclude: null, off: false, target: null };
  rd.y = y; rd.vx = Math.sin(h) * v; rd.vz = Math.cos(h) * v; rd.vy = vy; rd.airTime = 0.1; rd.excludeUntil = 0;
  return rd;
}

/** One trial: lands 'off' m beside rail q's point at arc s, travelling at `ang` to its direction (ds -1: the other way along it). Returns null if the flight meets snow first. */
export function trial(q, s, ang, off, v, ds = 1, H = 1.2, script = null) {
  const a = railAt(q, s, {}), th = Math.hypot(a.tx, a.tz) || 1;
  const h0 = Math.atan2(a.tx * ds, a.tz * ds), h = h0 + ang * DEG, sx = Math.sin(h), sz = Math.cos(h);
  const nx = a.tz / th, nz = -a.tx / th; // horizontal normal to the rail
  const vy0 = -0.5, tf = (vy0 + Math.sqrt(vy0 * vy0 + 2 * G * H)) / G, back = v * tf;
  const lx = a.x + nx * off, lz = a.z + nz * off;
  const x = lx - sx * back, z = lz - sz * back, y = a.y + H;
  for (let t = 0; t <= tf; t += 0.03) if (a.y + H + vy0 * t - 0.5 * G * t * t < groundAt(x + sx * v * t, z + sz * v * t) + 0.1) return null;
  const rd = airRider(x, y, z, h, v, vy0);
  let first = null, at = null, tt = 0, inWin = false;
  const nn = { s: 0, d: 0, y: 0 };
  while (tt < tf + 1.5 && rd.stats.respawns === 0) {
    rd.step(DT, (script && script(tt, rd)) || {}); tt += DT;
    if (tt < 0.02 && rd.vy > 0) return null; // (the start was inside the snow's reach and threw the rider up: not the flight this trial means)
    if (!inWin) { const n = nearestOnRail(q, rd.x, rd.z, nn); const dy = rd.y - n.y; if (n.d <= 1.45 && dy >= -0.6 && dy <= 0.5 && rd.vy <= 0) inWin = true; } // (falling through the window: a rider thrown up by the snow at the start is not a lock test)
    if (rd.mode === MODE.GRIND) { first = rd.grind.q?.id || rd.grind.kind; at = { x: rd.x, z: rd.z, speed: rd.speed }; break; }
    if (rd.mode === MODE.RIDE) break;
  }
  return { first, want: q.id, at, inWin, stance: rd.jib?.rail?.stance || null, entry: rd.events.find((e) => e.type === 'rail-entry') || null, rd, hs: Math.hypot(rd.vx, rd.vz), t: tt };
}

export const QUICK = { angles: [-90, -45, 0, 45, 90], offs: [0, 1.4, -1.4], speeds: [6, 16], dirs: [1, -1] };
export function sweep({ rails2, grid = { angles: ANGLES, offs: OFFS, speeds: SPEEDS, dirs: [1, -1] } }) {
  setRails2(rails2);
  const out = { n: 0, any: 0, onTarget: 0, blocked: 0, fails: [], byRail: {} };
  for (const q of RAILS_Q) {
    const spans = (q.spans || [[0, q.length]]).filter(([a, b]) => b - a >= 4);
    if (!spans.length || q.shape === 'wall') continue;
    const [a, b] = spans.reduce((m, x) => (x[1] - x[0] > m[1] - m[0] ? x : m));
    const s = (a + b) / 2;
    const row = (out.byRail[q.id] = { n: 0, any: 0, on: 0 });
    for (const ds of grid.dirs) for (const ang of grid.angles) for (const off of grid.offs) for (const v of grid.speeds) {
      const r = trial(q, s, ang, off, v, ds);
      if (!r) continue;
      if (!r.first && !r.inWin) { out.blocked++; continue; } // (the walls, edges or snow kept the flight from the rail: not a test of the lock)
      out.n++; row.n++;
      if (r.first) { out.any++; row.any++; }
      if (r.first === q.id) { out.onTarget++; row.on++; }
      if (!r.first && out.fails.length < 40) out.fails.push({ id: q.id, ds, ang, off, v });
    }
  }
  setRails2(false);
  return out;
}
