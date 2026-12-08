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
  // the route-finding views (the hub guidance pass): the game camera behind the rider at the hub spawn, and the rider's view up each line every 120 m
  if (set === 'guide') {
    const hub = L.SPAWNS[0], h0 = hub.heading;
    add('hub_spawn', [hub.x - Math.sin(h0) * 7, hub.y + 3.2, hub.z - Math.cos(h0) * 7], [hub.x + Math.sin(h0) * 30, hub.y - 1, hub.z + Math.cos(h0) * 30], 65);
    add('hub_high', [-34, 22, -6], [20, 0, 2], 65);
    for (const line of ['peak', 'maple', 'petrov']) {
      const pts = L.LINES[line], S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const at = (d) => { const i = Math.max(0, S.findIndex((v) => v >= d)); return pts[i < 0 ? pts.length - 1 : i]; };
      for (let d = 60; d < S[S.length - 1] - 60; d += 120) {
        const e = at(d), l = at(d + 45), ye = groundAt(e[0], e[1]), yl = groundAt(l[0], l[1]);
        add(`${line}_${d}`, [e[0], ye + 3, e[1]], [l[0], yl, l[1]], 65);
      }
    }
    return out;
  }
  // the visual pass's vistas (Peak Park against Shredders' Steam shots, steam_13 and steam_8): 25 m over the line, looking 150 m down it: --set vista_<line>
  if (set.startsWith('vista_')) {
    const line = set.slice(6), pts = L.LINES[line.replace(/_low$/, '')], S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = (d) => { const i = S.findIndex((v) => v >= d); return pts[i < 0 ? pts.length - 1 : i]; };
    // --set vista_<line>_low: the same past the strip (Peak Park's MID and BOTTOM, the whole park)
    const low = line.endsWith('_low'), ln = low ? line.slice(0, -4) : line;
    if (low) { const P2 = L.LINES[ln], S2 = [0]; for (let i = 1; i < P2.length; i++) S2.push(S2[i - 1] + Math.hypot(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1])); const at2 = (d) => { const i = S2.findIndex((v) => v >= d); return P2[i < 0 ? P2.length - 1 : i]; };
      for (const d of [1050, 1250, 1450, 1650, 1850, 2050]) { const e = at2(d), l = at2(d + 150), ye = groundAt(e[0], e[1]), yl = groundAt(l[0], l[1]); add(`vista_${ln}_${d}`, [e[0], ye + 25, e[1]], [l[0], yl, l[1]], 65); }
      return out; }
    for (const d of [80, 320, 560, 780]) { const e = at(d), l = at(d + 150), ye = groundAt(e[0], e[1]), yl = groundAt(l[0], l[1]); add(`vista_${line}_${d}`, [e[0], ye + 25, e[1]], [l[0], yl, l[1]], 65); }
    return out;
  }
  // the run ends: the rider's view over each line's last 70 m into its lift gate, and a high view of the gate
  if (set === 'finish') {
    for (const line of ['peak', 'maple', 'petrov']) {
      const pts = L.LINES[line], S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const at = (d) => { const i = S.findIndex((v) => v >= d); return pts[i < 0 ? pts.length - 1 : i]; };
      const g = L.LIFT_GATES.find((q) => q.line === line), end = S[S.length - 1];
      for (const back of [70, 30]) { const e = at(end - back), ye = groundAt(e[0], e[1]), gy = groundAt(g.at[0], g.at[1]); add(`finish_${line}_${back}`, [e[0], ye + 3.2, e[1]], [g.at[0], gy + 2, g.at[1]], 65); }
      const e = at(end - 25), gy = groundAt(g.at[0], g.at[1]); add(`finish_${line}_high`, [e[0] + (e[0] - g.at[0]) * 0.6, gy + 28, e[1] + (e[1] - g.at[1]) * 0.6], [g.at[0], gy, g.at[1]], 60);
    }
    return out;
  }
  // a line from above (the feature check: what stands beside the line), every 150 m, 75 m up, looking down its next 60 m: --set top_<line>
  if (set.startsWith('top_')) {
    const line = set.slice(4), pts = L.LINES[line], S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = (d) => { const i = S.findIndex((v) => v >= d); return pts[i < 0 ? pts.length - 1 : i]; };
    for (let d = 60; d < S[S.length - 1]; d += 150) { const e = at(d), l = at(d + 60), y = groundAt(l[0], l[1]); add(`top_${line}_${d}`, [e[0], y + 75, e[1]], [l[0], y, l[1]], 70); }
    return out;
  }
  // the detail pass: the rider's view at the points of the source footage frames (maple-lower/video-check) and along Petrov and Peak Park
  if (set === 'dress') {
    for (const line of ['peak', 'maple', 'petrov']) {
      const pts = L.LINES[line], S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const at = (d) => { const i = S.findIndex((v) => v >= d); return pts[i < 0 ? pts.length - 1 : i]; };
      for (let d = 40; d < S[S.length - 1] - 40; d += 100) {
        const e = at(d), l = at(d + 40), ye = groundAt(e[0], e[1]), yl = groundAt(l[0], l[1]);
        add(`dress_${line}_${d}`, [e[0], ye + 3.5, e[1]], [l[0], yl + 1, l[1]], 65);
      }
    }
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
