// TRAIL (map-neutral): draws a map's trail data (src/park/trail, the map's adapter) into the prop builders the map already has: flat ribbons merged per 160 m cell
// and colour, so the trail adds no draw call of its own where a cell is already drawn. Drawn only: nothing here touches a collider or the ride. The sizes come
// from the data; the colours below are the look (tuned in the PR pictures).
import * as THREE from 'three';
import { lin } from './builder.js';
import { snowAt } from '../../park/terrain.js';
import { pale } from '../../park/trail/geom.js';
import { LOOK as PROFILE } from '../look.js';
import { classValue } from '../peak/propsShading.js';

const LOOK = {
  laneCore: '#dfe5ee', laneEdge: '#f4f7fc', // the groomed lane: snow about 4 percent darker, a lighter feather
  lift: { lane: 0.05, paint: 0.12, bar: 0.125 },
};
if (typeof globalThis !== 'undefined' && globalThis.__trailLook) Object.assign(LOOK, globalThis.__trailLook); // (a tuning hook for the picture tools)
export const trailLook = LOOK;

/** A per-(cell, colour) triangle collector. */
function collector(pick) { // pick(line): the trail's own builder of that line (one mesh per line: its pieces are all that mesh holds; separate from the dressing's, so a trail piece never stretches the bounds of a prop cell and keeps it drawn)
  const by = new Map();
  const at = (line, x, z, hex, opts = {}) => { const key = `${line}:${hex}:${opts.sway || 0}`; let c = by.get(key); if (!c) by.set(key, c = { line, x, z, hex, opts, pos: [], col: hex === 'vertex' ? [] : null }); return c; };
  const flush = () => {
    for (const c of by.values()) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3)); g.computeVertexNormals();
      // (a per-vertex colour list is read back in vertex order: PropBuilder asks for the colour of vertex 0, 1, 2 ... of the non-indexed copy)
      let i = 0; const colour = c.col ? () => { const v = c.col[i]; i = (i + 1) % c.col.length; return v; } : lin(c.hex); // (wraps: a streamed cell replays this add each time it is rebuilt)
      pick(c.line).add(g, { colour, rust: 0, chip: 0.1, cap: 0, ink: false, ...c.opts });
    }
  };
  return { at, flush };
}
const y = (x, z, lift) => snowAt(x, z) + lift;
/** A ribbon quad strip along points with a per-point half width; the ribbon follows the snow. pts: [[x, z, w]] (w the full width). */
function strip(out, pts, lift, widen = 0) {
  const v = pts.map(([x, z, w], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, hw = (w + widen) / 2;
    const nx = -tz / l * hw, nz = tx / l * hw;
    return [[x + nx, y(x + nx, z + nz, lift), z + nz], [x - nx, y(x - nx, z - nz, lift), z - nz]];
  });
  const q = (a, b, c, d) => { for (const p of [a, b, c, a, c, d]) out.push(p[0], p[1], -p[2]); };
  for (let i = 0; i + 1 < v.length; i++) q(v[i][0], v[i][1], v[i + 1][1], v[i + 1][0]);
}
/** The lane: five vertices across each point (outer, inner, centre, inner, outer: the centre keeps a wide lane's middle on the snow) so the feather is one gradient, no layered ribbons (layers fight in the depth buffer). */
function lane(c, pts, feather, lift, core, edge, groomed = null) {
  const dirs = [];
  const v = pts.map(([x, z, w], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, ux = -tz / l, uz = tx / l;
    dirs.push([tx / l, tz / l]);
    return [-(w / 2 + feather), -w / 2, 0, w / 2, w / 2 + feather].map((o) => { const X = x + ux * o, Z = z + uz * o; return [X, y(X, Z, lift), Z]; });
  });
  const C = [edge, core, core, core, edge].map((h) => new THREE.Color(h));
  // PEAK PARK AAA (groomed: tables/props.js PROPS.trail): the lane is groomed snow lit as snow (junk.js class 'snow'); its colour carries the travel direction
  // in world x / z (R, B: 0.5 + 0.5 * t, for the corduroy) and the albedo scale in G (the core a shade darker, the feather the snow's own)
  const at = (i, ci) => (groomed ? new THREE.Color(0.5 + 0.5 * dirs[i][0], ci === 0 || ci === 4 ? 1 : groomed.core, 0.5 - 0.5 * dirs[i][1]) : C[ci]);
  let row = 0;
  const push = (p, ci) => { c.pos.push(p[0], p[1], -p[2]); c.col.push(at(row, ci)); };
  for (let i = 0; i + 1 < v.length; i++) for (let k = 0; k < 4; k++) {
    const a = v[i][k], b = v[i][k + 1], d = v[i + 1][k + 1], e = v[i + 1][k];
    // (the winding of strip(): the higher-offset side first)
    row = i; push(b, k + 1); push(a, k); row = i + 1; push(e, k); row = i; push(b, k + 1); row = i + 1; push(e, k); push(d, k + 1);
  }
}
/** A straight bar a -> b of width w, cut every 2 m so it follows the snow. */
function bar(out, a, b, w, lift) {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)), pts = [];
  for (let i = 0; i <= n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, w]);
  strip(out, pts, lift);
}

// (PEAK PARK AAA: PROPS.trail.navy, bluer: the old navy lit by the rig came out (38,41,60), B - R 22, under the lavender rule)
const NAVY = PROFILE?.aaa?.props?.trail?.navy || '#1b1f3b';
/** A square pole (r half-width) from the snow to h m, 6 triangles (a triangular prism); (x, z) in the map frame. */
function pole(out, x, z, h, r = 0.05) {
  const y0 = snowAt(x, z) - 0.2, y1 = snowAt(x, z) + h;
  const c = [[x, z + r * 1.3], [x - r * 1.15, z - r * 0.65], [x + r * 1.15, z - r * 0.65]]; // (three sides: 6 triangles, the phone budget; seen from 20 m it is the same pole)
  for (let i = 0; i < 3; i++) { const a = c[i], b = c[(i + 1) % 3]; for (const p of [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]]) out.push(p[0][0], p[1], -p[0][1]); }
}
/** A cloth (a polygon of [along-the-out-direction, height-up] points, both faces) hung from the pole at (x, z), reaching toward (ox, oz). */
function cloth(out, x, z, ox, oz, pts) {
  const y = snowAt(x, z), P = pts.map(([o, h]) => [x + ox * o, y + h, z + oz * o]);
  for (let i = 1; i + 1 < P.length; i++) for (const t of [[P[0], P[i], P[i + 1]], [P[0], P[i + 1], P[i]]]) for (const p of t) out.push(p[0], p[1], -p[2]);
}

/** A flat shape standing in the vertical plane across the rider's travel `heading` at (x, z): pts are [u (to the rider's right), v (up from the snow)], `off` toward the rider. */
function panel(out, x, z, heading, pts, off = 0, both = false) {
  const r = [Math.cos(heading), -Math.sin(heading)], n = [-Math.sin(heading), -Math.cos(heading)], y = snowAt(x, z);
  const P = pts.map(([u, v]) => [x + r[0] * u + n[0] * off, y + v, z + r[1] * u + n[1] * off]);
  for (let i = 1; i + 1 < P.length; i++) { for (const p of [P[0], P[i], P[i + 1]]) out.push(p[0], p[1], -p[2]); if (both) for (const p of [P[0], P[i + 1], P[i]]) out.push(p[0], p[1], -p[2]); }
}
/** An arrow board: a post, a navy board across the travel and an arrow on it toward `dir` (+1 the rider's right, -1 left). */
function board(C, k, b, hex) {
  pole(C.at(k, b.x, b.z, NAVY).pos, b.x, b.z, b.h - 0.8, 0.045);
  const y0 = b.h - 0.8;
  panel(C.at(k, b.x, b.z, NAVY).pos, b.x, b.z, b.heading, [[-0.6, y0], [0.6, y0], [0.6, y0 + 0.8], [-0.6, y0 + 0.8]], 0.0, true);
  const d = b.dir, a = y0 + 0.4;
  panel(C.at(k, b.x, b.z, '#ffd24a').pos, b.x, b.z, b.heading, [[0.4 * d, a], [0.0, a + 0.28], [0.0, a - 0.28]], 0.03);
  panel(C.at(k, b.x, b.z, '#ffd24a').pos, b.x, b.z, b.heading, [[-0.4 * d, a - 0.09], [0.02 * d, a - 0.09], [0.02 * d, a + 0.09], [-0.4 * d, a + 0.09]], 0.03);
  void hex;
}

/** Draws the markers: banners, rail flags, option banners and route gates. */
export function drawMarkers(pick, T) {
  const C = collector(pick);
  for (const [k, pc] of Object.entries(T.pieces)) {
    for (const c of pc.chevrons || []) bar(C.at(k, c.a[0], c.a[1], T.graph.lines[k].hex).pos, c.a, c.b, c.w, LOOK.lift.bar);
    for (const b of pc.boards || []) board(C, k, b, T.graph.lines[k].hex);
    for (const f of pc.fences || []) {
      const rope = C.at(k, f.posts.find(Boolean)[0], f.posts.find(Boolean)[1], '#f2f2f2').pos;
      f.posts.forEach((p, i) => {
        if (!p) return;
        pole(C.at(k, p[0], p[1], NAVY).pos, p[0], p[1], T.P.fence.pole, 0.04);
        const q = f.posts[i + 1]; if (!q) return;
        for (const hh of [0.55, 1.05]) { const A = [p[0], snowAt(p[0], p[1]) + hh, p[1]], B = [q[0], snowAt(q[0], q[1]) + hh, q[1]]; for (const t of [[A, B, [B[0], B[1] - 0.05, B[2]]], [A, [B[0], B[1] - 0.05, B[2]], [A[0], A[1] - 0.05, A[2]]]]) for (const v of t) { rope.push(v[0], v[1], -v[2]); } for (const t of [[A, [B[0], B[1] - 0.05, B[2]], B], [A, [A[0], A[1] - 0.05, A[2]], [B[0], B[1] - 0.05, B[2]]]]) for (const v of t) rope.push(v[0], v[1], -v[2]); }
      });
    }
    for (const r of pc.returns || []) for (let i = 0; i < r.dashes.length; i += 4) bar(C.at(k, r.dashes[i], r.dashes[i + 1], pale(T.graph.lines[k].hex)).pos, [r.dashes[i], r.dashes[i + 1]], [r.dashes[i + 2], r.dashes[i + 3]], 0.45, LOOK.lift.paint);
    for (const f of pc.forks || []) {
      const hexP = pale(T.graph.lines[k].hex);
      for (const o of f.options) for (const d of [o.out, o.back]) for (let i = 0; i < d.length; i += 4) bar(C.at(k, d[i], d[i + 1], hexP).pos, [d[i], d[i + 1]], [d[i + 2], d[i + 3]], 0.45, LOOK.lift.paint);
      // the fork sign: a low board, one panel per way: its colour, an icon (a wedge for a kicker, a bar for a rail) and an arrow
      const sg = f.sign, n = sg.panels.length, w = 0.7, y0 = 0.9;
      pole(C.at(k, sg.x, sg.z, NAVY).pos, sg.x, sg.z, y0, 0.05);
      panel(C.at(k, sg.x, sg.z, NAVY).pos, sg.x, sg.z, sg.heading, [[-n * w / 2 - 0.08, y0], [n * w / 2 + 0.08, y0], [n * w / 2 + 0.08, y0 + 0.95], [-n * w / 2 - 0.08, y0 + 0.95]], 0, true);
      sg.panels.forEach((p, i) => {
        const cx = (i - (n - 1) / 2) * w, col = p.kind === 'main' ? T.graph.lines[k].hex : hexP, X = sg.x, Z = sg.z, H = sg.heading;
        panel(C.at(k, X, Z, col).pos, X, Z, H, [[cx - w / 2 + 0.04, y0 + 0.04], [cx + w / 2 - 0.04, y0 + 0.04], [cx + w / 2 - 0.04, y0 + 0.91], [cx - w / 2 + 0.04, y0 + 0.91]], 0.02);
        const ink = C.at(k, X, Z, NAVY).pos;
        if (p.kind === 'rail') panel(ink, X, Z, H, [[cx - 0.2, y0 + 0.6], [cx + 0.2, y0 + 0.6], [cx + 0.2, y0 + 0.68], [cx - 0.2, y0 + 0.68]], 0.04);
        else if (p.kind === 'kicker') panel(ink, X, Z, H, [[cx - 0.2, y0 + 0.56], [cx + 0.2, y0 + 0.56], [cx + 0.2, y0 + 0.74]], 0.04);
        const d = p.dir, ax = cx, ay = y0 + 0.28; // the arrow: straight up for the main trail, tilted toward the option's side
        if (d === 0) panel(ink, X, Z, H, [[ax - 0.16, ay - 0.1], [ax + 0.16, ay - 0.1], [ax, ay + 0.2]], 0.04);
        else panel(ink, X, Z, H, [[ax - 0.2 * d, ay - 0.1], [ax + 0.12 * d, ay - 0.1], [ax + 0.2 * d, ay + 0.15], [ax - 0.12 * d, ay + 0.15]], 0.04);
      });
    }
    for (const b of pc.banners || []) {
      pole(C.at(k, b.x, b.z, NAVY).pos, b.x, b.z, b.h, 0.11); // (bold: a thin pole is a hair on a phone)
      const u = [Math.sin(b.heading), Math.cos(b.heading)], out = [u[1] * b.side, -u[0] * b.side]; // outward: away from the lane
      const h = b.h;
      if (b.kind === 'flag') cloth(C.at(k, b.x, b.z, b.hex, { sway: 0.7 }).pos, b.x, b.z, out[0], out[1], [[0, h], [1.5, h - 0.4], [0, h - 1.0]]);
      else cloth(C.at(k, b.x, b.z, b.hex, { sway: 0.7 }).pos, b.x, b.z, out[0], out[1], [[0, h], [1.2, h * 0.96], [1.7, h * 0.7], [0.9, h * 0.45], [0, h * 0.3]]);
    }
    for (const g of pc.gates || []) {
      pole(C.at(k, g.x, g.z, NAVY).pos, g.x, g.z, 2.3, 0.07);
      const q = T.graph.lines[k].R, i = Math.min(q.n - 1, Math.round(g.s)), out = [q.tz[i] * g.side, -q.tx[i] * g.side];
      cloth(C.at(k, g.x, g.z, g.hex, { sway: 0.7 }).pos, g.x, g.z, -out[0], -out[1], [[0, 2.25], [1.3, 1.9], [0, 1.4]]); // (the cloth points toward the line)
    }
  }
  C.flush();
}

/** Draws the ground pieces (lane, paint, lip and landing lines). pick(line): the trail's PropBuilder of that line. */
export function drawTrail(pick, T) {
  const C = collector(pick);
  const GROOMED = PROFILE?.aaa?.props?.trail?.groomed ? PROFILE.aaa.props.trail : null; // PEAK PARK AAA only
  for (const [k, pc] of Object.entries(T.pieces)) {
    const hex = T.graph.lines[k].hex;
    for (const l of pc.lane) lane(C.at(k, l.pts[0][0], l.pts[0][1], 'vertex', GROOMED ? { rust: classValue('snow'), chip: 0 } : {}), l.pts, T.P.lane.feather, LOOK.lift.lane, LOOK.laneCore, LOOK.laneEdge, GROOMED);
    for (let i = 0; i < pc.dashes.length; i += 4) {
      const d = pc.dashes, a = [d[i], d[i + 1]], b = [d[i + 2], d[i + 3]];
      bar(C.at(k, a[0], a[1], hex).pos, a, b, T.P.paint.width, LOOK.lift.paint);
    }
    for (const b of pc.bars) bar(C.at(k, b.a[0], b.a[1], hex).pos, b.a, b.b, b.w, LOOK.lift.bar);
  }
  C.flush();
}
