// TRAIL: the off-trail pointer logic (plan, PR 6). Pure: no DOM, no three.js, nothing written to the rider. update(dt, rider) says whether to show a small arrow at the screen
// edge and what it shows: the bearing to the next feature of the line the rider is nearest, and the distance to it. It appears only when the rider has been on the ground more
// than `off` m from every trail for `hold` s (not in the air, not on a rail, not at the hub) and goes when the rider is back within `back` m. The line guide stays off:
// this only points, it never steers.
import { nearestS, sampleAt } from './geom.js';

export const POINTER_DEFAULTS = { off: 20, back: 16, hold: 1.5, hubR: 40, period: 0.25, afterLanding: 5, misalign: 0.6, alignHold: 1, lookAhead: 45, climb: 1.5 };

export function createPointer(T, over = {}) {
  const P = { ...POINTER_DEFAULTS, ...(T.P.pointer || {}), ...over };
  const lines = Object.entries(T.graph.lines);
  const st = { show: false, why: '', sinceLand: 99, misFor: 0, prevMode: 'RIDE', kind: '',  offFor: 0, line: null, s: 0, dist: 0, bearing: 0, toNext: 0, hex: '#ffffff', since: 0 };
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
      // (a landing starts a window: for `afterLanding` s the arrow shows whichever way the rider faces; later it shows only while the rider faces away from the trail's way on, or is far off it)
      if (rider.mode === 'AIR' || rider.mode === 'RAIL') st.sinceLand = -1; else if (st.prevMode !== 'RIDE' && rider.mode === 'RIDE') st.sinceLand = 0; else if (st.sinceLand >= 0) st.sinceLand += dt;
      st.prevMode = rider.mode === 'RAIL' ? 'RAIL' : rider.mode;
      acc += dt;
      if (rider.mode !== 'RIDE' || rider.paused) { st.show = false; st.offFor = 0; st.misFor = 0; acc = P.period; return st; } // (in the air, on a rail, paused: nothing, and the clock restarts)
      if (acc < P.period) return st;
      const step = acc; acc = 0;
      const n = nearest(rider.x, rider.z);
      const hub = lines.some(([, g]) => Math.hypot(rider.x - g.R.x[0], rider.z - g.R.z[0]) < P.hubR);
      if (hub || !n) { st.show = false; st.offFor = 0; st.misFor = 0; return st; }
      const g = n.g, hAt = T.input?.hAt, me = hAt ? hAt(rider.x, rider.z) : 0;
      // (the next feature ahead that is not above the rider: a rider cannot ride up to one that is)
      const next = g.features.find((f) => f.sEntry > n.s + 4 && (!hAt || hAt(f.entry[0], f.entry[1]) <= me + P.climb));
      // the way on: the next feature's foot, or a point `lookAhead` m further along the line when that is nearer (so a bend is followed, not cut across)
      const sA = Math.min(g.len, n.s + P.lookAhead), pa = sampleAt(g.R, sA);
      let tx = next ? next.entry[0] : g.R.x[g.R.n - 1], tz = next ? next.entry[1] : g.R.z[g.R.n - 1], viaLine = false;
      if (!next || next.sEntry > sA + 6) { tx = pa.x; tz = pa.z; viaLine = true; }
      const bearing = Math.atan2(tx - rider.x, tz - rider.z), diff = Math.abs(Math.atan2(Math.sin(bearing - (rider.heading ?? bearing)), Math.cos(bearing - (rider.heading ?? bearing))));
      const far = n.d > (st.show && st.why === 'off' ? P.back : P.off);
      st.offFor = far ? st.offFor + step : 0;
      st.misFor = diff > P.misalign && rider.heading != null ? st.misFor + step : 0;
      const landed = st.sinceLand >= 0 && st.sinceLand < P.afterLanding;
      const why = st.offFor >= P.hold ? 'off' : landed ? 'landing' : st.misFor >= P.alignHold ? 'turn' : '';
      if (!why) { st.show = false; return st; }
      st.show = true; st.why = why; st.line = n.k; st.s = n.s; st.dist = n.d; st.hex = g.hex; st.bearing = bearing; st.viaLine = viaLine;
      st.toNext = next ? Math.hypot(next.entry[0] - rider.x, next.entry[1] - rider.z) : Math.hypot(tx - rider.x, tz - rider.z);
      st.next = next ? next.id : 'finish'; st.kind = next ? next.kind : 'finish';
      return st;
    },
    reset() { st.show = false; st.offFor = 0; acc = P.period; },
  };
}
