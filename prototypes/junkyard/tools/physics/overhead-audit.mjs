// Clearance under every overhead collider (phone test 2): straight airs off every mountain kicker at its design speed
// and 1.2x, off the lip and with a PERFECT POP, on its centre and 1.5 m to each side; the least gap between the
// upright body capsule and each overhead object it passes under (negative: it hits it). An upright air must clear by
// OVERHEAD_MARGIN; a PERFECT POP (or a flip, which turns the board up toward it) may reach it.
// `node tools/physics/overhead-audit.mjs` prints the table; `overheadTable()` is used by tests/collide.test.mjs.
import { R, L, AP, DT, measure, f2, table } from './launch-lib.mjs';
import { designSpeed } from '../../src/sim/launch.js';
import { COLLIDERS } from '../../src/park/colliders.js';
import { contact, bodySegment } from '../../src/sim/collide.js';

export const OVERHEAD_MARGIN = 0.6;
const OVER = COLLIDERS.filter((c) => c.cls === 'overhead');
const under = (c, x, z, m) => x >= c.aabb.x0 - m && x <= c.aabb.x1 + m && z >= c.aabb.z0 - m && z <= c.aabb.z1 + m;

/** The least clearance of an upright body to each overhead object during one air: Map id -> metres. */
export function airClear(k, v, pop, off) {
  const e = R.MAGNET_ENTRIES.find((q) => q.id === k.id);
  if (!e) return null;
  const ox = Math.cos(e.dir) * off, oz = -Math.sin(e.dir) * off;
  const near = OVER.filter((c) => Math.hypot((c.aabb.x0 + c.aabb.x1) / 2 - k.c[0], (c.aabb.z0 + c.aabb.z1) / 2 - k.c[1]) < 120);
  if (!near.length) return new Map();
  const best = new Map();
  let popped = false, flying = false;
  const input = (r) => {
    if (r.mode === 'AIR' && flying) for (const c of near) {
      if (!under(c, r.x, r.z, 1)) continue;
      const s = bodySegment(r.x, r.y, r.z, [0, 1, 0]), cl = contact(c, s.B, s.H).clear, id = c.group || c.id;
      if (!best.has(id) || cl < best.get(id)) best.set(id, cl);
    }
    if (!pop || popped || r.mode !== 'RIDE') return null;
    const pz = R.popZoneAt(r.x, r.z);
    // 'perfect': in the gold zone; 'pop': a pop on the run short of it (kept for the lip)
    if (pop === 'perfect' ? pz && pz.id === k.id : !pz && R.kickerAt(r.x, r.z) === k.id) { popped = true; return { pop: true }; }
    return null;
  };
  // the overhead objects are made soft while measuring, so a touch does not push the air off its path: a negative
  // clearance is how far into the object the upright air would go
  for (const c of near) c.cls = 'soft';
  let m;
  try {
  m = measure({ x: e.x - Math.sin(e.dir) * 10 + ox, z: e.z - Math.cos(e.dir) * 10 + oz, heading: e.dir }, v,
    { input, want: (ev) => (flying = ev.from === k.id), T: 4 });
  } finally { for (const c of near) c.cls = 'overhead'; }
  return m ? best : null;
}

/** Rows { id, kicker, plain, pop, perfect, plain12, pop12, perfect12 } (least clearance in m over the three offsets). */
export function overheadTable() {
  const rows = new Map();
  for (const k of L.KICKERS.filter((q) => q.zone !== 'garden' && !q.rot)) {
    const v = designSpeed(k);
    const cases = [['plain', v, null], ['pop', v, 'pop'], ['perfect', v, 'perfect'], ['plain12', 1.2 * v, null], ['pop12', 1.2 * v, 'pop'], ['perfect12', 1.2 * v, 'perfect']];
    for (const [name, sp, p] of cases) for (const off of [-1.5, 0, 1.5]) {
      const b = airClear(k, sp, p, off);
      if (!b) continue;
      for (const [id, cl] of b) {
        const key = `${id} ${k.id}`;
        if (!rows.has(key)) rows.set(key, { id, kicker: k.id });
        const row = rows.get(key);
        row[name] = Math.min(row[name] ?? Infinity, cl);
      }
    }
  }
  return [...rows.values()].filter((r) => Math.min(r.plain ?? 9, r.pop ?? 9, r.perfect ?? 9, r.plain12 ?? 9, r.pop12 ?? 9, r.perfect12 ?? 9) < 4)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Every named line ridden by the autopilot, without pops and with a PERFECT POP in every gold zone: per overhead object
 *  and line, the least upright clearance in the air, and what touched it (no tricks are thrown). */
export function lineTable(T = 150) {
  const rows = new Map();
  for (const name of Object.keys(L.LINES)) for (const pop of [false, true]) {
    const P = L.LINES[name];
    const r = R.createRider({ spawn: { x: P[0][0], z: P[0][1], heading: Math.atan2(P[1][0] - P[0][0], P[1][1] - P[0][1]) } });
    const ap = AP.createAutopilot({ line: name, pops: pop ? (q) => !!R.popZoneAt(q.x, q.z) : null });
    for (let t = 0; t < T; t += DT) {
      r.step(DT, ap.input(r));
      const key = (id) => `${id} ${name} ${pop}`;
      const row = (id) => { if (!rows.has(key(id))) rows.set(key(id), { id, line: name, pop, clear: Infinity, touch: [] }); return rows.get(key(id)); };
      for (const e of r.events) if ((e.type === 'smack' || e.type === 'graze') && OVER.some((c) => (c.group || c.id) === e.id) && e.how !== 'close') row(e.id).touch.push(e.type === 'smack' ? 'smack' : e.how);
      r.events.length = 0;
      if (r.mode !== 'AIR') continue;
      for (const c of OVER) {
        if (!under(c, r.x, r.z, 1)) continue;
        const sg = bodySegment(r.x, r.y, r.z, [0, 1, 0]), cl = contact(c, sg.B, sg.H).clear, w = row(c.group || c.id);
        w.clear = Math.min(w.clear, cl);
      }
      if (r.z > 2400) break;
    }
  }
  return [...rows.values()].filter((w) => w.clear < 4 || w.touch.length);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.env.JJ_LINES) console.log(table(['overhead', 'line', 'PERFECT POPs', 'least clearance', 'touched'], lineTable().map((w) => [w.id, w.line, w.pop ? 'yes' : 'no', f2(w.clear), w.touch.join(' ')])));
  const rows = overheadTable();
  console.log(table(['overhead', 'kicker', 'off the lip', 'pop', 'PERFECT POP', 'lip 1.2x', 'pop 1.2x', 'PERFECT POP 1.2x'], rows.map((r) => [r.id, r.kicker, f2(r.plain), f2(r.pop), f2(r.perfect), f2(r.plain12), f2(r.pop12), f2(r.perfect12)])));
  console.log(`\noverheads: ${OVER.map((c) => c.group || c.id).join(', ')}`);
}
