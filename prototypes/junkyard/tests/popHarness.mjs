// The duck-and-pop replay harness (plan "make duck and pop never miss"): modelled thumb samples into the real recogniser
// (src/input/gestures.js), control (src/input/control.js) and rider (src/sim/rider.js) on the Glacier map, the rider
// stepped at 120 Hz and the recogniser ticked at a chosen frame rate. Node only, no browser. Used by
// tests/popReliable.test.mjs and tools/pop-check.mjs. A dropped touch from the phone's missed-input log
// (src/input/inputlog.js) loads straight in: `fixtureScript(entry.samples)`.
process.env.JJ_MAP = process.env.JJ_MAP || 'glacier';
const { createRider } = await import('../src/sim/rider.js');
const { createRecognizer } = await import('../src/input/gestures.js');
const { createControl } = await import('../src/input/control.js');
const { ilog } = await import('../src/input/inputlog.js');
const { KICKERS } = await import('../src/park/layout/index.js');
const { rotFrame, toWorldFrame } = await import('../src/park/footprints.js');
const { groundAt } = await import('../src/park/terrain.js');

export { ilog, KICKERS, groundAt };
export const SCREEN = { w: 390, h: 844 };
export const X = 300, Y = 600; // where the pop thumb goes down
const RATE = Math.sqrt(12.5 / 15); // the tools' clock: simulated seconds per frame second (as tools/touch-check)

/** A stroke of `move` samples from (x0,y0) to (x1,y1) over t0..t1 ms at ~120 Hz (minimum-jerk speed). */
export function stroke(id, x0, y0, x1, y1, t0, t1) {
  const o = [], n = Math.max(1, Math.round((t1 - t0) / 8));
  for (let k = 1; k <= n; k++) { const u = k / n, m = u * u * u * (10 - 15 * u + 6 * u * u); o.push([t0 + (t1 - t0) * u, 'move', id, x0 + (x1 - x0) * m, y0 + (y1 - y0) * m]); }
  return o;
}
/** [ms, kind, id, x, y] from the log's samples [[t, x, y]] (first is the down, the last the up). */
export function fixtureScript(samples, id = 1) {
  const t0 = samples[0][0];
  return samples.map(([t, x, y], i) => [t - t0 + 200, i === 0 ? 'down' : i === samples.length - 1 ? 'up' : 'move', id, x, y]);
}

/**
 * run(script, { fps, spawn, speed, dur, hook, log }) -> { pops: [{ t, kind }], ducked, slash, brake, modes, r, verdicts }
 * script: [ms, 'down' | 'move' | 'up' | 'cancel', id, x, y]. hook(t, r): called each simulation step (to throw the rider).
 */
export function run(script, { fps = 60, spawn = null, speed = null, dur = 1600, hook = null, log = false, perStep = null } = {}) {
  const r = spawn ? createRider({ spawn }) : createRider();
  if (spawn) r.heading = spawn.heading;
  if (speed) r.speed = speed;
  const rec = createRecognizer({ inAir: () => r.mode === 'AIR', mode: () => r.mode, kickerRun: () => !!r.kickerRun, crouchZone: () => !!r.crouchZone, screen: () => SCREEN });
  const src = { drain: () => rec.drain(), steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, screen: () => SCREEN, throwOn: () => true };
  const c = createControl(src);
  if (log) { ilog.verdicts.length = 0; ilog.counts.pop = ilog.counts.dropped = 0; ilog.open = ilog.closing = null; ilog.enable(true); }
  const ev = [...script].sort((a, b) => a[0] - b[0]);
  let i = 0, acc = 0, tms = 0;
  const out = { pops: [], ducked: false, slash: 0, brake: false, modes: new Set(), takeoffs: [], r, crouches: 0 };
  const fdt = 1000 / fps;
  let wasPrep = false;
  for (let t = 0; t < dur; t += fdt) {
    while (i < ev.length && ev[i][0] <= t + fdt) { const [tt, k, id, x, y] = ev[i++]; rec[k](id, x, y, tt); if (log) ilog.sample(id, tt, x, y); }
    rec.tick(t + fdt);
    if (log) ilog.flush(t + fdt);
    acc += (fdt / 1000) * RATE;
    while (acc >= 1 / 120) {
      acc -= 1 / 120; tms += 1000 / 120 / RATE;
      if (hook) hook(t, r);
      r.events.length = 0;
      const inp = c.input(r);
      r.step(1 / 120, inp);
      if (perStep) perStep(t, r, inp);
      if (r.popPrep) out.ducked = true;
      if (r.popPrep && !wasPrep) out.crouches++;
      wasPrep = r.popPrep;
      if (inp.pressDir === 'up' || r.braking) out.brake = true;
      out.modes.add(r.mode);
      for (const e of r.events) {
        if (e.type === 'pop' || e.type === 'pop-armed') out.pops.push({ t, kind: e.type, late: !!e.late });
        if (e.type === 'slash') out.slash++;
        if (e.type === 'takeoff') out.takeoffs.push(e.kind || e.reason || '?');
        if (log) ilog.rider(e);
      }
    }
  }
  if (log) { ilog.flush(0, true); out.verdicts = ilog.verdicts.map((v) => v.verdict); ilog.enable(false); }
  return out;
}

/** One duck on flat snow: down at 200 ms, a stroke of `depth` px in `downMs`, held `hold` ms, then the exit. */
export function duck({ depth = 70, downMs = 80, hold = 300, roll = 0, rollMs = 30, pause = 0, x = X, dx = 0, pre = [], end = 'up', jitter = 0, fps = 60, log = false, dur = 1600 } = {}) {
  const s = [...pre, [200 + jitter, 'down', 1, x, Y], ...stroke(1, x, Y, x + dx, Y + depth, 200 + jitter, 200 + jitter + downMs)];
  let t = 200 + jitter + downMs + hold, y = Y + depth;
  if (roll) { s.push(...stroke(1, x + dx, y, x + dx, y - roll, t - rollMs, t)); y -= roll; t += pause; }
  if (end === 'up') s.push([t, 'up', 1, x + dx, y]); else if (end === 'cancel') s.push([t, 'cancel', 1]);
  return run(s, { fps, log, dur });
}

/** Kickers of the map with a design speed, and for each the sim time (ms) its lip is reached from 20 m back. */
export function kickerRuns(count = 3) {
  const out = [];
  for (const k of KICKERS.filter((q) => q.v)) {
    const h = (k.rot || 0) * Math.PI / 180, foot = toWorldFrame(rotFrame(k), k.c[0], k.c[1] - k.L);
    const sx = foot[0] - Math.sin(h) * 20, sz = foot[1] - Math.cos(h) * 20, spawn = { x: sx, z: sz, y: groundAt(sx, sz), heading: h };
    let lip = null;
    for (let d = 300; d < 4000; d += 17) { const q = run([], { spawn, speed: k.v, dur: d }); if (q.r.mode === 'AIR') { lip = d; break; } if (q.r.mode !== 'RIDE') break; }
    if (lip && lip >= 700) out.push({ k, spawn, speed: k.v, lip });
    if (out.length >= count) break;
  }
  return out;
}
/** Duck on a kicker's run-in and let go `off` ms after (negative: before) the lip. */
export function kickerDuck(kr, off, { depth = 70, fps = 60, log = false } = {}) {
  const t = kr.lip + off;
  const s = [[t - 500, 'down', 1, X, Y], ...stroke(1, X, Y, X, Y + depth, t - 500, t - 420), [t, 'up', 1, X, Y + depth]];
  return run(s, { spawn: kr.spawn, speed: kr.speed, dur: kr.lip + 600, fps, log });
}
