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
      for (const min of [...P.banner.clearances, 0.6]) for (const tall of [false, true, 'mast', 'tower']) for (const dl of P.sight.addAhead) {
        if (done) break;
        const s2 = sp.s + dl; if (s2 > g.len - 6 || (!tall && !g.ground.some(([a, b]) => s2 >= a + 3 && s2 <= b - 3))) continue; // (a gate stands on plain ground; a tall marker stands off the line and may stand beside a deck or a ramp)
        const q = sampleAt(g.R, s2), nx = q.tz, nz = -q.tx, h = tall === 'tower' ? P.banner.tower : tall === 'mast' ? P.banner.mast : tall ? P.banner.line : 2.3;
        for (const sd of [-1, 1]) for (const off of P.sight.offsets) {
          if (done) break;
          const x = q.x + nx * off * sd, z = q.z + nz * off * sd;
          if (!clear(k, x, z, null, min) || !inCone(sp, x, z) || !seen(T, sp.x, sp.z, { x, z, h })) continue;
          if (tall) pc.banners.push({ id: `${tall === 'tower' ? 'tower' : tall === 'mast' ? 'mast' : 'beacon'}@${r2(s2)}`, kind: 'beacon', x: r2(x), z: r2(z), h, side: -sd, heading: r2(q.h), hex: pale(g.hex), line: false });
          else pc.gates.push({ x: r2(x), z: r2(z), side: sd, s: r2(s2), hex: g.hex, sight: true });
          done = true;
        }
      }
    }
    pc.gates.sort((a, b) => a.s - b.s || a.side - b.side);
  }
  // ---- a landing, as the rider faces it: a rider lands facing the kicker's heading, which is not always the way the line goes (a rock wall, a crest, a turn). From each landing, facing the
  // kicker's heading, a tall marker is in view; where none is, a bold arrow board (2.6 m) stands 8 to 26 m ahead pointing the way the line goes, or, where nothing can be seen standing
  // on the ground there, a tall beacon ----
  for (const [k, g] of Object.entries(graph.lines)) {
    const pc = T.pieces[k]; pc.landingBoards = pc.landingBoards || [];
    for (const f of g.features) {
      if (f.kind !== 'kicker' || !f.land) continue;
      const hd = f.heading, lineH = sampleAt(g.R, Math.min(g.len - 1, f.sExit + 25)).h, turn = Math.atan2(Math.sin(lineH - hd), Math.cos(lineH - hd));
      T._markers = null;
      if (visibleMarkers(T, f.land[0], f.land[1], hd, { line: k }).length && Math.abs(turn) < P.landingBoard.turnDeg * DEG) continue;
      const fw = [Math.sin(hd), Math.cos(hd)], rt = [fw[1], -fw[0]], sp = { x: f.land[0], z: f.land[1], h: hd }; let done = false;
      for (const tall of [false, true]) for (const min of [...P.banner.clearances, 0.6]) for (const dl of P.landingBoard.ahead) for (const lat of P.landingBoard.lateral) {
        if (done) break;
        const x = sp.x + fw[0] * dl + rt[0] * lat, zz = sp.z + fw[1] * dl + rt[1] * lat, h = tall ? P.banner.line : P.landingBoard.h;
        if (!clear(k, x, zz, null, min, 0) || !inCone(sp, x, zz) || !seen(T, sp.x, sp.z, { x, z: zz, h })) continue;
        if (tall) pc.banners.push({ id: `beacon@land:${f.id}`, kind: 'beacon', x: r2(x), z: r2(zz), h, side: 1, heading: r2(hd), hex: pale(g.hex), line: false });
        else pc.landingBoards.push({ x: r2(x), z: r2(zz), heading: r2(hd), dir: turn >= 0 ? 1 : -1, h, kind: 'landing', for: f.id });
        done = true;
      }
    }
    pc.boards.push(...pc.landingBoards);
  }
  // ---- a line kicker no banner could be put by (a crowded cluster): a beacon within 30 m of its foot, seen from 25 m before it, with the keep-out margin down to 0.6 m ----
  for (const [k, g] of Object.entries(graph.lines)) {
    const pc = T.pieces[k];
    for (const f of g.features) {
      if (f.kind !== 'kicker' || pc.banners.some((b) => b.id === f.id || b.id.endsWith(f.id))) continue;
      const q0 = sampleAt(g.R, Math.max(30, f.sEntry - 25)); let done = false;
      for (const rad of [6, 9, 12, 16, 20, 26]) for (let a = 0; a < 16 && !done; a++) {
        const th = (a * Math.PI) / 8, x = f.entry[0] + Math.sin(th) * rad, zz = f.entry[1] + Math.cos(th) * rad;
        if (!clear(k, x, zz, null, 0.6, 0) || !seen(T, q0.x, q0.z, { x, z: zz, h: P.banner.line })) continue;
        pc.banners.push({ id: `beacon@${f.id}`, kind: 'beacon', x: r2(x), z: r2(zz), h: P.banner.line, side: 1, heading: r2(f.heading), hex: pale(g.hex), line: false }); done = true;
      }
    }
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
