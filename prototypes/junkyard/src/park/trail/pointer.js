// TRAIL: the off-trail pointer logic (plan, PR 6). Pure: no DOM, no three.js, nothing written to the rider. update(dt, rider) says whether to show a small arrow at the screen
// edge and what it shows: the bearing to the next feature of the line the rider is nearest, and the distance to it. It appears only when the rider has been on the ground more
// than `off` m from every trail for `hold` s (not in the air, not on a rail, not at the hub) and goes when the rider is back within `back` m. The line guide stays off:
// this only points, it never steers.
import { nearestS, sampleAt } from './geom.js';

export const POINTER_DEFAULTS = { off: 20, back: 16, hold: 1.5, hubR: 40, period: 0.25, climb: 1.5 };

export function createPointer(T, over = {}) {
  const P = { ...POINTER_DEFAULTS, ...(T.P.pointer || {}), ...over };
  const lines = Object.entries(T.graph.lines);
  const st = { show: false, offFor: 0, line: null, s: 0, dist: 0, bearing: 0, toNext: 0, hex: '#ffffff', since: 0 };
  let acc = P.period;
  const nearest = (x, z) => {
    let best = null;
    for (const [k, g] of lines) { const n = nearestS(g.R, x, z); if (!best || n.d < best.d) best = { k, g, ...n }; }
    return best;
  };
  return {
    P, state: st,
    /** rider: { x, z, mode ('RIDE' on the ground), railed? }; dt in seconds (call every frame; the search runs 4 times a second). Returns the state. */
    update(dt, rider) {
      acc += dt;
      if (rider.mode !== 'RIDE' || rider.paused) { st.show = false; st.offFor = 0; acc = P.period; return st; } // (in the air, on a rail, paused: nothing, and the clock restarts)
      if (acc < P.period) return st;
      const step = acc; acc = 0;
      const n = nearest(rider.x, rider.z);
      const hub = lines.some(([, g]) => Math.hypot(rider.x - g.R.x[0], rider.z - g.R.z[0]) < P.hubR);
      if (hub || !n || n.d <= (st.show ? P.back : P.off)) { st.show = false; st.offFor = 0; return st; }
      st.offFor += step;
      if (st.offFor >= P.hold) {
        const g = n.g, hAt = T.input?.hAt, me = hAt ? hAt(rider.x, rider.z) : 0;
        // (the next feature ahead that is not above the rider: a rider cannot ride up to one that is)
        const next = g.features.find((f) => f.sEntry > n.s + 4 && (!hAt || hAt(f.entry[0], f.entry[1]) <= me + P.climb)), tx = next ? next.entry[0] : g.R.x[g.R.n - 1], tz = next ? next.entry[1] : g.R.z[g.R.n - 1];
        st.show = true; st.line = n.k; st.s = n.s; st.dist = n.d; st.hex = g.hex;
        st.toNext = Math.hypot(tx - rider.x, tz - rider.z); st.bearing = Math.atan2(tx - rider.x, tz - rider.z); // (a heading: 0 = +z, clockwise)
        st.next = next ? next.id : 'finish';
        void sampleAt;
      }
      return st;
    },
    reset() { st.show = false; st.offFor = 0; acc = P.period; },
  };
}
