// PEAK PARK AAA look: the deep-snow sink, tilt and trench filter (PLAN.md 2.8; owner: WP3). Pure (no three.js): tests drive it directly.
// WP0: reproduces riderFrame.js's binary sink (the stub is not called yet; riderFrame.js still runs its own code).

/** cfg: tables/deep.js DEEP. Returns { step(input) -> out, reset() }. input: { dt (s), d (powder 0..1, powder.js), vReal (real m/s),
 *  mode ('RIDE'|'AIR'|...), airTime (s), impact (m/s, on the landing frame only, else 0) }. out (one object, reused): { d, sink (m, >= 0),
 *  pitch (rad, nose up +), trench (0..1, the ground map's A stamp value) }. */
export function createDeepSnow(cfg = {}) {
  const out = { d: 0, sink: 0, pitch: 0, trench: 0 };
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
