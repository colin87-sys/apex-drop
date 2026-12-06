// The diamond run's sensor (src/park/diamonds.js). Pure: no three.js. sim/objects.js calls step() once per sim step
// after the position update, with the position before the step (ox, oy, oz).
//
// Events (score.js scores them):
//   diamond     { id, i, n, of, through, miss }   frame i's plane crossed in an air off the run's kicker; n counts
//                                                the frames threaded so far in this air, of the run's frame count
//   diamond-run { id, label, of }                 the last frame crossed with every frame threaded (the bonus)
// Nothing here changes the rider's speed or path.
import { DIAMOND_RUNS, DIAMOND_CENTRE, diamondMiss } from '../park/diamonds.js';

const AIR = 'AIR';

export function createDiamondSense(emit, runs = DIAMOND_RUNS) {
  // the run armed by this air's take-off, the next frame to cross and the frames threaded
  const st = { run: null, next: 0, n: 0, wasAir: false };
  return {
    state: st,
    step(r, ox, oy, oz) {
      const air = r.mode === AIR;
      if (air && !st.wasAir) {
        st.run = runs.find((d) => d.via === r.takeoffFrom) || null;
        st.next = 0; st.n = 0;
      }
      st.wasAir = air;
      const run = st.run;
      if (!run) return;
      if (!air) { st.run = null; return; }
      // every frame whose plane this step crossed, in order (Lirp.Gate.CheckGate: last to next position)
      while (st.next < run.frames.length) {
        const [fz, fy] = run.frames[st.next];
        if (!(oz < fz && r.z >= fz)) break;
        const f = (fz - oz) / (r.z - oz || 1);
        const cx = ox + (r.x - ox) * f, cy = oy + (r.y - oy) * f + DIAMOND_CENTRE;
        const miss = diamondMiss(run, fy, cx, cy), through = miss <= 0;
        if (through) st.n++;
        const i = st.next++;
        emit({ type: 'diamond', id: run.id, i, n: st.n, of: run.frames.length, through, miss: Math.max(0, miss) });
        if (st.next === run.frames.length && st.n === run.frames.length) emit({ type: 'diamond-run', id: run.id, label: run.label, of: run.frames.length });
      }
    },
  };
}
