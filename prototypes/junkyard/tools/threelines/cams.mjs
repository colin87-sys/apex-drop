// THREE LINES: the fixed camera poses of PLAN 9.3, shared by the prototype stills (shots.mjs) and the original renders (render_original.py reads cams.json).
// A pose: eye [px, py, pz], look [px, py, pz], fov (degrees, vertical), in the map frame. Pure.
import { hfAt } from '../../src/park/heightfield.js';
import { groundAt } from '../../src/park/terrain.js';
import { builtRecords, toMap } from '../../src/park/layout/threelines/build.js';
const f1 = (v) => +v.toFixed(2);
// the game's free camera (render/shotCams.js) takes heights above the BUILT ground (groundAt: the snow or a feature's top): cam=at:px,h,pz,lookPx,lookH,lookPz,fov
export const camStr = (e, l, fov) => `at:${f1(e[0])},${f1(e[1] - groundAt(e[0], e[2]))},${f1(e[2])},${f1(l[0])},${f1(l[1] - groundAt(l[0], l[2]))},${f1(l[2])},${fov}`;
export function cams(L, set) {
  const out = [];
  const add = (name, e, l, fov = 70) => out.push({ name, eye: e, look: l, fov, cam: camStr(e, l, fov) });
  if (set === 'hub') {
    add('hub_from_north', [0, 14, 40], [0, 0, -10]);
    for (const s of L.SPAWNS.slice(1)) {
      const h = s.heading;
      add(`start_${s.line}`, [s.x - Math.sin(h) * 14, s.y + 5, s.z - Math.cos(h) * 14], [s.x + Math.sin(h) * 40, s.y - 8, s.z + Math.cos(h) * 40]);
    }
    add('overview', [-60, 700, -40], [-60, 0, 40], 70);
    return out;
  }
  // per feature: the point is the kicker's launch point or the rail's entry, the heading its riding direction; the ground under the camera from the map
  const ids = set.split(',');
  for (const id of ids) {
    const k = L.KICKERS.find((q) => q.id === id), r = L.RAILS.find((q) => q.id === id || q.id.startsWith(id + '.'));
    let c, y, h;
    if (k) { c = k.c; y = k.lipY; h = (k.rot * Math.PI) / 180; }
    else if (r) { const a = r.pts[0], b = r.pts[r.pts.length - 1], hi = a[2] >= b[2] ? a : b, lo = hi === a ? b : a; c = [hi[0], hi[1]]; y = hi[2]; h = Math.atan2(lo[0] - hi[0], lo[1] - hi[1]); }
    else { // any other record (stairs, pads, scenery): its placement, looking along its line's guide where it passes nearest
      const rec = builtRecords().find((q) => q.id === id);
      if (!rec) continue;
      const m = toMap(rec.wm[3], rec.wm[7], rec.wm[11]); c = [m[0], m[2]]; y = m[1];
      const g = L.LINES[rec.line]; let bi = 0, bd = Infinity; g.forEach((p, i) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < bd) { bd = d; bi = i; } });
      const p0 = g[Math.max(0, bi - 1)], p1 = g[Math.min(g.length - 1, bi + 1)]; h = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
    }
    const sx = Math.sin(h), sz = Math.cos(h);
    const e1 = [c[0] - sx * 25, 0, c[1] - sz * 25]; e1[1] = hfAt(e1[0], e1[2]) + 1.6;
    add(`${id}_eye`, e1, [c[0] + sx * 10, y, c[1] + sz * 10], 60);
    const e2 = [c[0] + sz * 15, 0, c[1] - sx * 15]; e2[1] = Math.max(hfAt(e2[0], e2[2]), y) + 3;
    add(`${id}_side`, e2, [c[0], y, c[1]], 60);
    add(`${id}_top`, [c[0], y + 40, c[1] - 0.01], [c[0], y, c[1]], 60);
  }
  return out;
}
