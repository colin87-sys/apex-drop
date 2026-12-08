// TRAIL: the sight rule (plan, trail rule 2). From every 10 m of plain ground, from every landing, from the foot of every feature that has no banner of its own and from
// every place a drifting rider ends up (the census), a tall marker of the way ahead is within 60 m, inside the cone and not hidden by the ground. Where none is, a gate
// (2.3 m) or, where a crest hides gates, a tall beacon banner is added ahead. Runs last, after every other piece has been placed.
import { sampleAt, pale, r2, DEG } from './geom.js';
import { visibleMarkers, seen } from './sight.js';
import { makeClear } from './markers.js';

export function addSightMarkers(T) {
  const { P, graph } = T;
  const clear = makeClear(T);
  // ---- the sight rule: from every 10 m of plain ground and from every landing, a tall marker of the way ahead is in view; where none is, a gate is added ahead ----
  const half = (P.sight.cone / 2) * DEG, inCone = (sp, x, z) => { const dx = x - sp.x, dz = z - sp.z, d = Math.hypot(dx, dz) || 1; return d <= P.sight.range && Math.acos(Math.max(-1, Math.min(1, (dx * Math.sin(sp.h) + dz * Math.cos(sp.h)) / d))) <= half; };
  for (const [k, g] of Object.entries(graph.lines)) {
    const pc = T.pieces[k];
    const spots = [];
    for (let s = 30; s < g.len - 10; s += 10) if (g.ground.some(([a, b]) => s >= a + 2 && s <= b - 2)) { const q = sampleAt(g.R, s); spots.push({ s, x: q.x, z: q.z, h: q.h }); }
    for (const f of g.features) if (f.kind === 'kicker' && f.land) { const q = sampleAt(g.R, f.sExit + 4); spots.push({ s: f.sExit + 4, x: f.land[0], z: f.land[1], h: q.h, landing: true }); }
    // a feature with no banner of its own (a crowded cluster): the way to it is shown from 25 m before its foot
    for (const f of g.features) if (!pc.banners.some((b) => b.id === f.id) && !g.features.some((o) => o !== f && f.sEntry >= o.sEntry && f.sEntry <= o.sExit)) { const s0 = Math.max(30, f.sEntry - 25), q = sampleAt(g.R, s0); spots.push({ s: s0, x: q.x, z: q.z, h: q.h, feature: f.id }); }
    spots.sort((a, b) => a.s - b.s);
    for (const sp of spots) {
      T._markers = null;
      if (visibleMarkers(T, sp.x, sp.z, sp.h, { line: k }).length) continue;
      let done = false;
      // first a gate (2.3 m) ahead; where the ground hides every gate (a crest), a tall beacon banner (4.5 m, the line's paler colour) that shows over it
      for (const min of P.banner.clearances) for (const tall of [false, true]) for (const dl of P.sight.addAhead) {
        if (done) break;
        const s2 = sp.s + dl; if (s2 > g.len - 6 || !g.ground.some(([a, b]) => s2 >= a + 3 && s2 <= b - 3)) continue;
        const q = sampleAt(g.R, s2), nx = q.tz, nz = -q.tx, h = tall ? P.banner.line : 2.3;
        for (const sd of [-1, 1]) for (const off of P.sight.offsets) {
          if (done) break;
          const x = q.x + nx * off * sd, z = q.z + nz * off * sd;
          if (!clear(k, x, z, null, min) || !inCone(sp, x, z) || !seen(T, sp.x, sp.z, { x, z, h })) continue;
          if (tall) pc.banners.push({ id: `beacon@${r2(s2)}`, kind: 'beacon', x: r2(x), z: r2(z), h, side: -sd, heading: r2(q.h), hex: pale(g.hex), line: false });
          else pc.gates.push({ x: r2(x), z: r2(z), side: sd, s: r2(s2), hex: g.hex, sight: true });
          done = true;
        }
      }
    }
    pc.gates.sort((a, b) => a.s - b.s || a.side - b.side);
  }
  // ---- every census end point: where a rider who let go ends up. Markers 10 to 30 m ahead of them, the way they were going ----
  for (const [k, g] of Object.entries(graph.lines)) {
    const pc = T.pieces[k];
    for (const z of T.input.census?.zones?.[k] || []) for (const e of z.ends) {
      T._markers = null;
      const sp = { x: e.end[0], z: e.end[1], h: e.heading };
      if (visibleMarkers(T, sp.x, sp.z, sp.h, { line: k }).length) continue;
      const f = [Math.sin(e.heading), Math.cos(e.heading)], r = [f[1], -f[0]]; let done = false;
      for (const min of P.banner.clearances) for (const dl of [10, 14, 18, 22, 26, 30, 8]) for (const lat of [0, 4, -4, 7, -7, 10, -10]) {
        if (done) break;
        const x = sp.x + f[0] * dl + r[0] * lat, zz = sp.z + f[1] * dl + r[1] * lat;
        if (!clear(k, x, zz, null, min, 0) || !seen(T, sp.x, sp.z, { x, z: zz, h: P.banner.line })) continue;
        pc.banners.push({ id: `beacon@${r2(sp.x)},${r2(sp.z)}`, kind: 'beacon', x: r2(x), z: r2(zz), h: P.banner.line, side: 1, heading: r2(e.heading), hex: pale(g.hex), line: false }); done = true;
      }
    }
  }
  T._markers = null;
}
