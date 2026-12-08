// TRAIL fixed cameras, from data (plan "Picture rules"): no hand-picked views. Sets:
//   walk     the rider's eye (1.6 m up) every 60 m down each line, looking 45 m ahead along it
//   landing  from every landing, looking down the line (3 m up: where the rider's eye is after the landing), PR 3
//   lost     from every census end point, facing the way the rider was going, PR 4
//   fork     30 m before each fork, PR 5
// A pose: { name, cam } where cam is the game's free-camera string (render/shotCams.js: at:px,h,pz,lookPx,lookH,lookPz,fov; h above the built ground).
import { groundAt } from '../../src/park/terrain.js';
import { sampleAt } from '../../src/park/trail/geom.js';
const f1 = (v) => +v.toFixed(2);
export const camStr = (e, l, fov) => `at:${f1(e[0])},${f1(e[1] - groundAt(e[0], e[2]))},${f1(e[2])},${f1(l[0])},${f1(l[1] - groundAt(l[0], l[2]))},${f1(l[2])},${fov}`;
const pose = (name, x, z, h, lx, lz, lh, fov = 65) => ({ name, eye: [x, groundAt(x, z) + h, z], look: [lx, groundAt(lx, lz) + lh, lz], fov, cam: camStr([x, groundAt(x, z) + h, z], [lx, groundAt(lx, lz) + lh, lz], fov) });

export function trailCams(T, census, set, { step = 60, eye = 1.6, ahead = 45 } = {}) {
  const out = [];
  for (const [k, g] of Object.entries(T.graph.lines)) {
    if (set === 'walk') {
      for (let s = step; s < g.len - 30; s += step) { const p = sampleAt(g.R, s), q = sampleAt(g.R, s + ahead); out.push(pose(`${k}_${String(s).padStart(4, '0')}`, p.x, p.z, eye, q.x, q.z, 0.6)); }
    } else if (set === 'landing') {
      for (const f of g.features) {
        if (f.kind !== 'kicker') continue;
        const c = f.land || sampleAt(g.R, f.sExit), q = sampleAt(g.R, f.sExit), ln = sampleAt(g.R, f.sExit + ahead);
        out.push(pose(`${k}_land_${f.id.split('-').pop()}`, c[0] ?? q.x, c[1] ?? q.z, 3, ln.x, ln.z, 0.6));
      }
    } else if (set === 'fork') {
      for (const f of T.pieces[k].forks || []) { const s = Math.max(10, f.sSplit - 30), p = sampleAt(g.R, s), q = sampleAt(g.R, f.sSplit + 25); out.push(pose(`${k}_fork_${String(Math.round(f.sSplit)).padStart(4, '0')}_${f.options.map((o) => o.id.split('-').pop()).join('-')}`, p.x, p.z, eye, q.x, q.z, 0.8)); }
    } else if (set === 'lost') {
      for (const z of census?.zones?.[k] || []) {
        z.ends.forEach((e, i) => { const hx = Math.sin(e.heading), hz = Math.cos(e.heading); out.push(pose(`${k}_lost_${z.features.map((q) => q.split('-').pop()).join('+')}_${i}`, e.end[0], e.end[1], 1.6, e.end[0] + hx * 40, e.end[1] + hz * 40, 0.6)); });
      }
    }
  }
  return out;
}
