// Pipe plan P0: a thumb on the half pipe through the game's own input path, with no DOM. Touch samples go into the
// recogniser (src/input/gestures.js), control.js turns them into the rider's input, and the rider rides The
// Trough. Used by tests/pipebase.test.mjs; from the pipe plan's scratch harness (v2-pipe2/scratch/pipe-thumb.mjs).
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { createRider, MODE, WALL_GEOM, wallLocal } from '../src/sim/rider.js';
import { groundAt } from '../src/park/terrain.js';

export { WALL_GEOM, wallLocal, groundAt, MODE };
const DEG = Math.PI / 180, DT = 1 / 120;
const flickP = (s) => s * s * (3 - 2 * s) * 0.4 + s * 0.6;
const minjerk = (s) => s * s * s * (10 - 15 * s + 6 * s * s);

/** Gesture builders: each returns touch samples [ms, 'down' | 'move' | 'up', id, x, y] from 0 (screen px, y down). */
export const G = {
  tap: ({ ms = 70, at = [610, 215], id = 9 } = {}) => [[0, 'down', id, at[0], at[1]], [ms, 'up', id, at[0], at[1]]],
  stroke: ({ deg, len = 72, ms = 95, at = [610, 215], id = 9, keep = 0, lift = true, prof = flickP, bow = 4 }) => {
    const o = [[0, 'down', id, at[0], at[1]]];
    const ux = Math.cos(deg * DEG), uy = Math.sin(deg * DEG), t0 = 14;
    let x = at[0], y = at[1];
    for (let k = 8; k < ms + 8; k += 8) {
      const s = Math.min(1, k / ms), e = prof(s), b = bow * Math.sin(Math.PI * s);
      x = at[0] + ux * len * e - uy * b; y = at[1] + uy * len * e + ux * b;
      o.push([t0 + Math.min(k, ms), 'move', id, x, y]);
    }
    if (lift) o.push([t0 + ms + keep, 'up', id, x, y]);
    return o;
  },
  minjerk,
};

/** The gestures of the plan's section 1.3, as a thumb makes them (the angle errors of tools/touch-check.mjs). */
export const GESTURES = {
  tap: () => G.tap(),
  flickUp: () => G.stroke({ deg: -102 }),
  slowSwipeUp: () => G.stroke({ deg: -102, len: 110, ms: 260, prof: minjerk }),
  swipeUpKept: () => G.stroke({ deg: -90, len: 90, ms: 200, prof: minjerk, keep: 500 }),
  flickUpLeft: () => G.stroke({ deg: -113 }),
  flickUpRight: () => G.stroke({ deg: -67 }),
  flickLeft: () => G.stroke({ deg: 190 }),
  flickRight: () => G.stroke({ deg: -12 }),
  flickDown: () => G.stroke({ deg: 102 }),
  duckLift: () => G.stroke({ deg: 90, len: 45, ms: 300, prof: minjerk, keep: 450 }),
};

/**
 * Ride the pipe from (x, z) at speed v (m/s) and heading h (degrees) with a thumb. `plan(r, t, api)` runs every
 * 1/60 s frame before the input is read; `api.play(samples)` plays a gesture from now. `hold` keeps the heading h
 * on the floor (a hand-steered line). Returns the rider, its events
 * with times (`log`), the inputs control.js gave (`inputs`) and a frame trace.
 */
export function run({ x = -85, z = 962, v = 17, h = 45, toZ = 1160, maxT = 30, hold = false, plan = () => {} } = {}) {
  const r = createRider({ spawn: { x, z, heading: h * DEG } });
  r.speed = v;
  const rec = createRecognizer({ inAir: () => r.mode === MODE.AIR, mode: () => r.mode, wallNear: () => !!r.wallRide || !!r.wallAhead }); // (as game.js wires it: CROUCH.SECTORS keeps a wall's diagonal pops)
  const source = { drain: () => rec.drain(), steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, grabCell: () => rec.grabCell };
  const control = createControl(source);
  const q = [], frames = [], inputs = [], log = [];
  let tms = 0, seen = 0, t = 0;
  const api = { play(g) { for (const s of g) q.push([tms + s[0], s[1], s[2], s[3], s[4]]); q.sort((a, b) => a[0] - b[0]); }, rec };
  while (r.z < toZ && t < maxT) {
    if (hold && !r.wallRide && r.mode === MODE.RIDE) r.heading = h * DEG; // a line held by hand to the first wall
    plan(r, t, api);
    const end = tms + 1000 / 60;
    while (q.length && q[0][0] <= end) { const s = q.shift(); rec[s[1]](s[2], s[3], s[4], s[0]); }
    tms = end; rec.tick(tms);
    for (let k = 0; k < 2; k++) {
      const input = control.input(r);
      const sig = ['pop', 'tap', 'slash', 'pressKick'].filter((n) => input[n]).concat(['flick', 'popDir', 'preFlick', 'release', 'push'].filter((n) => input[n]).map((n) => `${n}:${input[n]}`));
      if (sig.length) inputs.push({ t, mode: r.mode, wall: !!r.wallRide, zone: !!r.wallZone, sig: sig.join(' ') });
      r.step(DT, input); t += DT;
      for (; seen < r.events.length; seen++) log.push({ t, ...r.events[seen] });
    }
    const w = r.wallRide;
    frames.push({ t, mode: r.mode, wall: w ? w.g.q.id : null, d: w ? w.d : null, ws: w ? w.ws : null, zone: !!r.wallZone, x: r.x, y: r.y, z: r.z, speed: r.speed, plant: !!(w && w.plant) });
  }
  return { r, log, frames, inputs, t };
}

/** The n-th time (from 0) the rider starts up a pipe wall: { id, t0, upEnd }. */
export function wallVisit(o, n) {
  let k = -1, cur = null, prev = false;
  for (const f of o.frames) {
    if (f.wall && !prev && f.ws > 0) { k++; if (k === n) cur = { id: f.wall, t0: f.t, upEnd: f.t }; }
    if (cur && k === n && f.wall === cur.id && f.ws > 0) cur.upEnd = f.t;
    prev = !!f.wall;
    if (cur && k > n) break;
  }
  return cur;
}

/** What a wall visit gave: 'air' (with pop and air time), 'lip', 'carve' or 'none'. */
export function outcome(o, vis, tEnd) {
  const ev = o.log.filter((e) => e.t >= vis.t0 - 0.6 && e.t < tEnd);
  const tk = ev.find((e) => e.type === 'takeoff' && e.from === vis.id);
  const wall = ev.find((e) => e.type === 'wall' && e.kind && e.id === vis.id);
  const pop = ev.find((e) => e.type === 'pop' && e.wall === vis.id);
  const land = tk && ev.find((e) => e.type === 'land' && e.t > tk.t);
  // (the air from the landing: a late pop makes it longer than the take-off's prediction)
  // (pipe plan P2: the take-off's tier and set, and the first trick's start after the take-off)
  const ts = tk && ev.find((e) => e.type === 'trick-start' && e.t >= tk.t - 1e-9 && (!land || e.t <= land.t));
  return { kind: tk ? 'air' : wall ? wall.kind : 'none', air: tk ? (land ? land.t - tk.t : tk.air) : 0, pop: !!(tk && (tk.pop || pop)), perfect: !!(pop && pop.perfect), late: !!(pop && pop.late), floorPop: ev.some((e) => e.type === 'takeoff' && e.from !== vis.id && e.kind !== 'lip'),
    tier: tk ? tk.tier || null : null, set: tk ? tk.set || null : null, trick: ts ? { name: ts.name, dt: ts.t - tk.t } : null, land: land || null };
}

/**
 * Sweep a gesture over a wall visit: it is started every `step` s from `from` s before the wall's foot to `after` s
 * after the top of the rise (or to `to(visit)` s), each in a fresh ride. Returns [{ tau, ...outcome, read }].
 */
export function sweep({ v, h, x = -85, z = 962, hold = false, visit = 0, gesture, from = 0.6, after = 0.2, to = null, step = 1 / 60, maxT = 12 }) {
  const base = run({ v, h, x, z, hold, maxT });
  const vis = wallVisit(base, visit);
  const tEnd = vis.upEnd + 2.5;
  const rows = [];
  const end = to !== null ? to(vis) : vis.upEnd - vis.t0 + after;
  // (a fast spawn can leave the snow for a moment at the start: no gesture before the rider is riding)
  const settled = (base.frames.find((f) => f.mode === MODE.RIDE) || { t: 0 }).t + 0.05;
  for (let tau = Math.max(-from, settled - vis.t0); tau <= end + 1e-9; tau += step) {
    let fired = false;
    const o = run({ v, h, x, z, hold, maxT: tEnd + 0.5, plan: (r, t, api) => { if (!fired && t >= vis.t0 + tau - 1e-6) { fired = true; api.play(gesture()); } } });
    rows.push({ tau, ...outcome(o, vis, tEnd), read: o.inputs.filter((i) => i.t >= vis.t0 + tau - 0.05).map((i) => i.sig) });
  }
  return { vis, base: outcome(base, vis, tEnd), rows };
}
