// FROZEN WOOD C10: fall-line run lines from the default spawn and the lift tops (steepest descent over the heightfield, 8 m steps, stays in the crop).
//   node tools/realmap/lines-frozenwood.mjs [--write]
// A line is kept only if the autopilot rides it to its last point (90 s cap) with no NaN and no respawn. Free ride: there is no finish. No ground truth.
import fs from 'node:fs';
process.env.JJ_MAP = 'frozenwood';
const L = await import('../../src/park/layout.js');
const { hfAt } = await import('../../src/park/heightfield.js');
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const [X0, Z0, X1, Z1] = L.FIELD_RANGE || [-575, -156, 1575, 1897];
function fall(x, z) {
  const pts = [[x, z]]; let dir = null;
  for (let i = 0; i < 70; i++) {
    const e = 2, gx = (hfAt(x + e, z) - hfAt(x - e, z)) / (2 * e), gz = (hfAt(x, z + e) - hfAt(x, z - e)) / (2 * e), g = Math.hypot(gx, gz);
    if (g < 0.03) break;
    let d = [-gx / g, -gz / g]; if (dir) { d = [0.7 * dir[0] + 0.3 * d[0], 0.7 * dir[1] + 0.3 * d[1]]; const n = Math.hypot(...d); d = [d[0] / n, d[1] / n]; }
    dir = d; x += d[0] * 8; z += d[1] * 8;
    if (x < X0 + 20 || x > X1 - 20 || z < Z0 + 20 || z > Z1 - 20) break;
    pts.push([+x.toFixed(2), +z.toFixed(2)]);
  }
  return pts;
}
function ride(pts, sp) {
  const r = createRider(), ap = createAutopilot({ line: pts });
  r.x = sp.x; r.z = sp.z; if (r.y !== undefined) r.y = sp.y;
  const resp = [], last = pts[pts.length - 1];
  for (let t = 0, seen = 0; t < 90; t += 1 / 120) {
    r.step(1 / 120, ap.input(r));
    if (!Number.isFinite(r.x + r.z + r.y)) return { ok: false, why: 'nan' };
    for (; seen < r.events.length; seen++) if (r.events[seen].type === 'respawn') resp.push(r.events[seen].reason);
    if (resp.length || Math.hypot(r.x - last[0], r.z - last[1]) < 15) break;
  }
  return { ok: resp.length === 0, resp, end: [Math.round(r.x), Math.round(r.z)] };
}
const keep = {}, tops = L.SPAWNS.filter((s) => s.label === 'default' || /^LIFT/.test(s.label));
for (const s of tops) {
  const pts = fall(s.x, s.z), name = s.label === 'default' ? 'main' : s.label.replace(/[^0-9]/g, '') ? `lift${s.label.replace(/[^0-9]/g, '')}` : s.label;
  const o = ride(pts, s);
  console.log(name, pts.length, 'points', o.ok ? `ok end ${o.end}` : `FAILED ${JSON.stringify(o)}`);
  if (o.ok && pts.length > 5) keep[name] = { pts };
}
if (process.argv.includes('--write')) {
  fs.writeFileSync(new URL('../../src/park/layout/frozenwood/data/lines.real.js', import.meta.url), `// FROZEN WOOD run lines (map coordinates [px, pz]); derived and ride-checked by tools/realmap/lines-frozenwood.mjs (C10). The autopilot's lines; no ground truth.\nexport const RUN_LINES = ${JSON.stringify(keep)};\n`);
  console.log('wrote', Object.keys(keep).join(', '));
}
