// The thumb harness of tests/crouchGestures.test.mjs and crouchBoxTop.test.mjs: scripted thumbs through the real recogniser,
// control.js and rider. JJ_MAP is set by the test file before it imports this.
const { createRider } = await import('../src/sim/rider.js');
const { createRecognizer } = await import('../src/input/gestures.js');
const { createControl } = await import('../src/input/control.js');
const { mulberry32 } = await import('./thumb.mjs');
export { createRider };
export const DT = 1 / 120, W = 390, H = 844, K = 3.6;
export const RX = 300, RY = 600, LX = 90, LY = 600; // the right (throw side) and left (hold side) thumbs

/** Play a thumb script into the recogniser, control.js and the rider; returns what happened. */
export function play(script, { T = 2.5, rider, seed = 1, jitter = true } = {}) {
  const rnd = mulberry32(seed * 7919 + 13), J = (a) => (jitter ? (rnd() * 2 - 1) * a : 0);
  const r = rider();
  const rec = createRecognizer({ inAir: () => r.mode === 'AIR', mode: () => r.mode, kickerRun: () => !!r.kickerRun, crouchZone: () => !!r.crouchZone, wall: () => !!(r.wallRide || r.wallAhead), crouching: () => !!r.popPrep, screen: () => ({ w: W, h: H }) });
  const gev = [];
  const source = { drain: () => { const e = rec.drain(); gev.push(...e); return e; }, steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, grabCell: () => rec.grabCell, screen: () => ({ w: W, h: H }), throwOn: () => true };
  const control = createControl(source);
  const q = [];
  const dx0 = J(6), dy0 = J(6), tj = J(10), lj = jitter ? 1 + J(0.1) : 1, aj = J(3) * Math.PI / 180;
  const hand = {
    down: (t, id, x, y) => q.push([t + tj, () => rec.down(id, x + dx0, y + dy0, t + tj)]),
    up: (t, id, x, y) => q.push([t + tj, () => rec.up(id, x + dx0, y + dy0, t + tj)]),
    // a stroke from (x0, y0) to (x1, y1) over ms: touch-check's eased flick profile, a little bow, the angle and length jittered
    move: (t0, id, x0, y0, x1, y1, ms) => {
      const vx = (x1 - x0) * lj, vy = (y1 - y0) * lj, c = Math.cos(aj), s = Math.sin(aj), bow = jitter ? (rnd() < 0.5 ? -3 : 3) : 0;
      const ex = vx * c - vy * s, ey = vx * s + vy * c, n = Math.hypot(ex, ey) || 1;
      for (let k = 8; k <= ms; k += 8) {
        const u = k / ms, e = u * u * (3 - 2 * u) * 0.4 + u * 0.6, tt = t0 + k + tj, b = Math.sin(Math.PI * u) * bow;
        q.push([tt, () => rec.move(id, x0 + dx0 + ex * e + (-ey / n) * b, y0 + dy0 + ey * e + (ex / n) * b, tt)]);
      }
    },
  };
  script(hand, { J });
  q.sort((a, b) => a[0] - b[0]);
  const ev0 = r.events.length;
  const out = { speed: {}, min: 1e9, prepAt: -1, prepAfter: {}, air: 0, gev, rider: r };
  let frame = 0, input = { steer: 0 };
  for (let t = 0; t < T; t += DT) {
    const ms = t * 1000;
    while (q.length && q[0][0] <= ms) q.shift()[1]();
    // the game reads the control once per rendered frame (60 Hz); the one-step fields only on the first of the two steps
    if (frame++ % 2 === 0) { rec.tick(ms); input = control.input(r); } else input = { ...input, pop: false, tap: false, flick: null, slash: false, release: null, pressKick: false, land: false, popTap: false, butter: null, preFlick: null, popDir: null };
    r.step(DT, input);
    if (r.mode === 'AIR') out.air += DT;
    if (r.popPrep && out.prepAt < 0) out.prepAt = ms;
    out.min = Math.min(out.min, r.speed * K);
    for (const m of [0.5, 1, 1.6, 2]) if (!(m in out.speed) && t >= m) { out.speed[m] = r.speed * K; out.prepAfter[m] = r.popPrep; }
  }
  out.ev = r.events.slice(ev0);
  out.count = (type, f = () => true) => out.ev.filter((e) => e.type === type && f(e)).length;
  out.prepAtEnd = r.popPrep;
  return out;
}

