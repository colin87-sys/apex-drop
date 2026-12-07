// The diamond run's sensor (src/park/diamonds.js). Pure: no three.js. sim/objects.js calls step() once per sim step
// after the position update, with the position before the step (ox, oy, oz).
//
// Events (score.js scores them):
//   diamond     { id, i, n, of, through, miss }   frame i's plane crossed in an air off the run's kicker; n counts
//                                                the frames threaded so far in this air, of the run's frame count
//   diamond-run { id, label, of }                 the last frame crossed with every frame threaded (the bonus)
// Nothing here changes the rider's speed or path.
import { DIAMOND_RUNS, DIAMOND_CENTRE, diamondMiss, framePlane } from '../park/diamonds.js';

const AIR = 'AIR';
const A = { s: 0, u: 0 }, B = { s: 0, u: 0 };

export function createDiamondSense(emit, runs = DIAMOND_RUNS) {
  // the run armed by this air's take-off, the next frame to cross and the frames threaded
  const st = { run: null, next: 0, n: 0, wasAir: false };
  return {
    state: st,
    step(r, ox, oy, oz) {
      const air = r.mode === AIR;
      if (air && !st.wasAir) {
        // (target layer 2.6: a run with no kicker, `via: null`, is armed by a take-off within arm.r of arm.at)
        st.run = runs.find((d) => (d.via != null ? d.via === r.takeoffFrom : !!d.arm && Math.hypot(r.x - d.arm.at[0], r.z - d.arm.at[1]) <= d.arm.r)) || null;
        st.next = 0; st.n = 0;
      }
      st.wasAir = air;
      const run = st.run;
      if (!run) return;
      if (!air) { st.run = null; return; }
      // every frame whose plane this step crossed, in order (Lirp.Gate.CheckGate: last to next position)
      while (st.next < run.frames.length) {
        const fr = run.frames[st.next], fy = fr[2];
        const a = framePlane(run, fr, ox, oz, A), b = framePlane(run, fr, r.x, r.z, B);
        if (!(a.s < 0 && b.s >= 0)) break;
        const f = -a.s / (b.s - a.s || 1);
        const cu = a.u + (b.u - a.u) * f, cy = oy + (r.y - oy) * f + DIAMOND_CENTRE;
        const miss = diamondMiss(run, fy, cu, cy), through = miss <= 0;
        if (through) st.n++;
        const i = st.next++;
        emit({ type: 'diamond', id: run.id, i, n: st.n, of: run.frames.length, through, miss: Math.max(0, miss) });
        if (st.next === run.frames.length && st.n === run.frames.length) emit({ type: 'diamond-run', id: run.id, label: run.label, of: run.frames.length });
      }
    },
  };
}
