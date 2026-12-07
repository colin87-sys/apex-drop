// The target layer's sensors (fun-research/TARGET_LAYER_PLAN.md v2, sections 2.5 and 2.6). Pure: no three.js.
// src/sim/objects.js calls step() once per sim step after the position update, with the position before the step.
//
// Events (score.js scores them):
//   hidden    { id, name, first }   a hidden target found: the rider within HIDDEN.R m in plan and HIDDEN.DY m in
//                                   height, any mode; once a run (a restart or a lift starts a new run). `first`: never
//                                   found before on this device (FOUND, filled from the save by game.js)
//   line-step { id, n, of }         step n (1-based) of a thread-through line done, in order (a gate crossed in plan
//                                   at most LINE.MAX_ABOVE m over the snow, or a whole diamond run threaded)
//   line-run  { id, label, of }     the line's last step done with every step before it in order
//   line-reset { id }               a line under way started again (a step out of order, a respawn)
// A step out of order or a respawn starts the line again. Nothing here changes the rider's speed or path.
import { TARGETS } from '../config.js';
import { HIDDEN, THREAD_LINES } from '../park/targets/index.js';
import { GATES, POLES } from '../park/layout.js';
import { snowAt } from '../park/terrain.js';

/** Hidden targets ever found on this device (game.js fills it from the save; the sensor adds a first find). */
export const FOUND = new Set();

/** A thread-through line's steps, resolved: a gate step's two points, or a run step's run id. */
export function lineSteps(line, gates = GATES, poles = POLES) {
  if (line.steps) return line.steps;
  if (line.gates === 'sbx') {
    const P = Object.fromEntries(poles.map((p) => [p.id, p]));
    return gates.filter((g) => P[g.a] && P[g.b]).map((g) => ({ gate: [[P[g.a].px, P[g.a].pz], [P[g.b].px, P[g.b].pz]], order: g.order }));
  }
  return [];
}

// does the step from (ox, oz) to (nx, nz) cross the segment a-b, in plan?
const crosses = (ox, oz, nx, nz, a, b) => {
  const d = (nx - ox) * (b[1] - a[1]) - (nz - oz) * (b[0] - a[0]);
  if (Math.abs(d) < 1e-12) return false;
  const s = ((a[0] - ox) * (b[1] - a[1]) - (a[1] - oz) * (b[0] - a[0])) / d;
  const u = ((a[0] - ox) * (nz - oz) - (a[1] - oz) * (nx - ox)) / d;
  return s >= 0 && s <= 1 && u >= 0 && u <= 1;
};

export function createTargetSense(emit, { hidden = HIDDEN, lines = THREAD_LINES, found = FOUND } = {}) {
  const H = TARGETS.HIDDEN, LN = TARGETS.LINE;
  const spots = hidden.map((h) => ({ ...h, y: snowAt(h.at[0], h.at[1]) }));
  const L = lines.map((l) => ({ line: l, steps: lineSteps(l), next: 0 }));
  const st = { run: null, got: new Set(), respawns: -1 };
  const restart = () => { for (const l of L) if (l.next) { l.next = 0; emit({ type: 'line-reset', id: l.line.id }); } };
  function stepDone(l, i) {
    if (i !== l.next) { // out of order: the line starts again
      if (l.next) emit({ type: 'line-reset', id: l.line.id });
      l.next = 0;
      if (i !== 0) return;
    }
    l.next++;
    emit({ type: 'line-step', id: l.line.id, n: l.next, of: l.steps.length });
    if (l.next === l.steps.length) { emit({ type: 'line-run', id: l.line.id, label: l.line.label, of: l.steps.length }); l.next = 0; }
  }
  return {
    state: st, lines: L,
    /** A diamond-run event (sim/diamonds.js), for a line's `run` steps. */
    event(e) {
      if (e.type !== 'diamond-run') return;
      for (const l of L) { const i = l.steps.findIndex((s) => s.run === e.id); if (i >= 0) stepDone(l, i); }
    },
    step(r, ox, oy, oz) {
      // a new run (a restart or a lift) finds the hidden targets again; a respawn starts every line again
      if (r.run !== st.run) { st.run = r.run; st.got.clear(); }
      const rs = r.stats ? r.stats.respawns : 0;
      if (rs !== st.respawns) { st.respawns = rs; restart(); }
      for (const h of spots) {
        if (st.got.has(h.id)) continue;
        const dx = r.x - h.at[0], dz = r.z - h.at[1];
        if (dx * dx + dz * dz > H.R * H.R || Math.abs(r.y - h.y) > H.DY) continue;
        st.got.add(h.id);
        const first = !found.has(h.id);
        found.add(h.id);
        emit({ type: 'hidden', id: h.id, name: h.name, first });
      }
      for (const l of L) {
        for (let i = 0; i < l.steps.length; i++) {
          const g = l.steps[i].gate;
          if (!g || !crosses(ox, oz, r.x, r.z, g[0], g[1])) continue;
          if (r.y - snowAt(r.x, r.z) > LN.MAX_ABOVE) continue;
          stepDone(l, i);
        }
      }
    },
  };
}
