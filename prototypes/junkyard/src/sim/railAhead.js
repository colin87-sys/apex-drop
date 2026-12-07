// Feel pass R2 (fun-research/FEEL_PASS_PLAN.md R2): the rail the rider is heading for, for the chase camera's rail
// approach. Sim side, read only: the camera gets the result in its view object and so stays free of sim imports.
// The rail is the magnet's (r.magnetId names a rail), the air aim's (r.air.target while r.railEta is ahead), or the
// nearest rail end ahead: within `time` seconds of travel, within SIDE m of the heading line, its direction within
// ALIGN of the heading, and not more than RISE m over the rider on the snow (a kicker throws onto a higher rail): over
// the higher of the rider and the snow under the rail's end, so a rail reached up a rise of snow still counts (merge of
// the integration branch: its rail magnet engages nearer, about 1 s out, so the camera can no longer wait for it).
import { RAILS_Q, RAIL_Q_BY_ID, railAt } from './railQuery.js';
import { groundAt } from '../park/terrain.js';

const SIDE = 2.5, ALIGN = 35 * Math.PI / 180, RISE = 4.5, IN = 3; // IN: the stretch of the rail the view frames (m)
const _a = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 }, _b = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 };
const out = { id: null, x: 0, y: 0, z: 0, mx: 0, my: 0, mz: 0, eta: 0 };

function entry(q, s, sg, r, ux, uz, sp, time, strict) {
  const a = railAt(q, s, _a);
  const dx = a.x - r.x, dz = a.z - r.z, along = dx * ux + dz * uz;
  if (along < 0.5 || along > sp * time) return Infinity;
  if (strict) {
    if (Math.abs(dx * uz - dz * ux) > Math.max(SIDE, q.lockSide || 0)) return Infinity;
    const th = Math.hypot(a.tx, a.tz) || 1;
    if ((sg * (a.tx * ux + a.tz * uz)) / th < Math.cos(ALIGN)) return Infinity;
    if (r.mode !== 'AIR' && a.y - Math.max(r.y, groundAt(a.x, a.z)) > RISE) return Infinity;
  }
  return along / sp;
}

function fill(q, s, sg, eta) {
  const a = railAt(q, s, _a), b = railAt(q, Math.max(0, Math.min(q.length, s + sg * Math.min(IN, q.length) / 2)), _b);
  out.id = q.id; out.x = a.x; out.y = a.y; out.z = a.z; out.mx = b.x; out.my = b.y; out.mz = b.z; out.eta = eta;
  return out;
}

/** The rail ahead within `time` s of travel, or null. The result object is reused: copy what is kept. */
export function railAhead(r, time = 2) {
  if (!r || r.mode === 'GRIND') return null;
  const air = r.mode === 'AIR';
  const sp = air ? Math.hypot(r.vx || 0, r.vz || 0) : r.speed || 0;
  if (sp < 2) return null;
  const h = air ? Math.atan2(r.vx, r.vz) : r.heading, ux = Math.sin(h), uz = Math.cos(h);
  // the magnet's or the air aim's rail first (either end, the nearer ahead)
  const named = (r.magnetId && RAIL_Q_BY_ID[r.magnetId]) || (air && r.railEta > r.time && r.air?.target && RAIL_Q_BY_ID[r.air.target]) || null;
  if (named) {
    const e0 = entry(named, 0, 1, r, ux, uz, sp, time, false), e1 = entry(named, named.length, -1, r, ux, uz, sp, time, false);
    if (e0 < Infinity || e1 < Infinity) return e0 <= e1 ? fill(named, 0, 1, e0) : fill(named, named.length, -1, e1);
  }
  let best = null, bs = 0, bg = 1, bt = Infinity;
  const reach = sp * time + 3;
  for (let i = 0; i < RAILS_Q.length; i++) {
    const q = RAILS_Q[i];
    if (r.x < q.x0 - reach || r.x > q.x1 + reach || r.z < q.z0 - reach || r.z > q.z1 + reach) continue;
    const e0 = entry(q, 0, 1, r, ux, uz, sp, time, true);
    if (e0 < bt) { best = q; bs = 0; bg = 1; bt = e0; }
    const e1 = entry(q, q.length, -1, r, ux, uz, sp, time, true);
    if (e1 < bt) { best = q; bs = q.length; bg = -1; bt = e1; }
  }
  return best ? fill(best, bs, bg, bt) : null;
}
