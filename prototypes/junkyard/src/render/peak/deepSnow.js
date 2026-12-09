// PEAK PARK AAA look: the deep-snow sink, tilt and trench filter (PLAN.md 2.8; owner: WP3). Pure (no three.js): tests drive it directly.
//
// Shredders (RidePosePhysics: DeepSnowPressureSpeed 10, DeepSnowLiftSpeed 0.7, CharacterRotationSetter.DeepSnowTiltAngle 10 deg): in powder the board
// presses in quickly and planes up with speed; slow, it sits deep; the nose lifts and the tail stays buried. Stages, each frame:
//   1. target  = d x (sinkFast + (sinkSlow - sinkFast) x (1 - smoothstep(4, 18, vReal)))   (0 off the snow)
//   2. base    presses toward a deeper target exponentially (press/s) and rises toward a shallower one at no more than `lift` m/s; in the air it eases out
//   3. plunge  a powder landing adds up to 0.18 m (by the impact and d), held 0.2 s, then decaying at 3/s; raw = min(maxSink, base + plunge)
//   4. sink    the drawn value: a critically damped follower of raw (smooth s) whose speed never passes `slew` m/s, so no step is over 1 cm at 60 Hz and
//              no onset is a kink (a landing reads as a soft plunge and rebound, entering powder as a settle)
//   5. pitch   nose up, deg x d x smoothstep(1, 6, vReal) in RIDE, filtered at rate/s (to 0 at the same rate elsewhere)
//   6. trench  sink / maxSink while riding and sink > minSink, else 0: the ground map's A stamp value (paintRules.js)
// filter 'old' (or no filter): riderFrame.js's binary sink from before (WP0).

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const DEG = Math.PI / 180;

/** The filter's powder weight from powderAt's (tables/deep.js dRange: the piste's mixed band counts as groomed). */
export function deepWeight(cfg, powder) { const r = cfg.dRange; return r ? ss(r[0], r[1], powder) : powder; }
/** The standing (filter-settled) sink for a powder weight d and a real speed (m/s). */
export function sinkTarget(cfg, d, vReal) {
  return d * (cfg.sinkFast + (cfg.sinkSlow - cfg.sinkFast) * (1 - ss(cfg.speed[0], cfg.speed[1], vReal)));
}
/** A landing's plunge (m) for its impact (m/s into the slope) in powder d. */
export function plungeOf(cfg, d, impact) {
  const P = cfg.plunge;
  return d * P.max * clamp01((impact - P.impact[0]) / (P.impact[1] - P.impact[0]));
}

/** cfg: tables/deep.js DEEP. Returns { out, step(input) -> out, reset() }. input: { dt (s), d (powder 0..1, powder.js), vReal (real m/s),
 *  mode ('RIDE'|'AIR'|...), airTime (s), impact (m/s, on the landing frame only, else 0) }. out (one object, reused): { d, sink (m, >= 0),
 *  pitch (rad, nose up +), trench (0..1, the ground map's A stamp value) }; also base, plunge, raw (m) for tools. */
export function createDeepSnow(cfg = {}) {
  const out = { d: 0, sink: 0, pitch: 0, trench: 0, base: 0, plunge: 0, raw: 0 };
  if (cfg.filter !== 'peak') {
    const SINK = 0.1, PRESS = 1.2, LIFT = cfg.lift ?? 0.7;
    return {
      out,
      step({ dt = 0, d = 0, mode = 'RIDE', airTime = 0 } = {}) {
        const want = mode === 'RIDE' && d >= 0.5 ? SINK : 0;
        out.sink += Math.max(-LIFT * dt, Math.min(PRESS * dt, want - out.sink));
        if (mode === 'AIR' && airTime > 0.05) out.sink = 0;
        out.d = d; out.pitch = 0; out.trench = 0;
        return out;
      },
      reset() { out.d = out.sink = out.pitch = out.trench = 0; },
    };
  }
  const T = cfg.tilt, TR = cfg.trench || {};
  let base = 0, plunge = 0, sink = 0, vel = 0, pitch = 0, held = 0;
  return {
    out,
    step({ dt = 0, d = 0, vReal = 0, mode = 'RIDE', impact = 0 } = {}) {
      if (!(dt > 0)) { out.d = d; return out; }
      d = clamp01(d);
      const ride = mode === 'RIDE';
      // 2. the base: press in exponentially, lift out at most `lift` m/s; off the snow ease out
      if (ride) {
        const target = sinkTarget(cfg, d, vReal);
        if (target > base) base += (target - base) * (1 - Math.exp(-cfg.press * dt));
        else base = Math.max(target, base - cfg.lift * dt);
        if (held > 0) held -= dt; else plunge *= Math.exp(-cfg.plunge.decay * dt);
        if (impact > 0) { const pl = plungeOf(cfg, d, impact); if (pl > plunge) { plunge = pl; held = cfg.plunge.hold || 0; } }
      } else {
        const k = Math.exp(-cfg.airEase * dt);
        base *= k; plunge *= k; held = 0;
      }
      const raw = Math.min(cfg.maxSink, base + plunge);
      // 4. the drawn sink: critically damped toward raw (Game Programming Gems 4, 1.10), its speed capped at `slew`; in sub-steps of at most
      // 1/120 s, so 30 and 120 Hz draw the same curve
      const st = cfg.smooth, slew = cfg.slew, om = 2 / st, maxC = slew * st;
      const n = Math.ceil(dt * 120 - 1e-9), h = dt / n, x = om * h, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), cap = slew * h;
      for (let i = 0; i < n; i++) {
        let change = sink - raw;
        change = change > maxC ? maxC : change < -maxC ? -maxC : change;
        const tgt = sink - change, temp = (vel + om * change) * h;
        vel = (vel - om * temp) * e;
        let next = tgt + (change + temp) * e;
        if ((raw - sink > 0) === (next > raw)) { next = raw; vel = 0; } // no overshoot
        let step = next - sink;
        if (step > cap) { step = cap; vel = slew; } else if (step < -cap) { step = -cap; vel = -slew; }
        sink = Math.max(0, sink + step);
      }
      // 5. nose up
      const want = ride ? T.deg * DEG * d * ss(T.speed[0], T.speed[1], vReal) : 0;
      pitch += (want - pitch) * (1 - Math.exp(-T.rate * dt));
      out.d = d; out.sink = sink; out.pitch = pitch; out.base = base; out.plunge = plunge; out.raw = raw;
      out.trench = TR.on && ride && sink > TR.minSink ? Math.min(1, sink / cfg.maxSink) : 0;
      return out;
    },
    reset() { base = plunge = sink = vel = pitch = held = 0; out.d = out.sink = out.pitch = out.trench = out.base = out.plunge = out.raw = 0; },
  };
}
