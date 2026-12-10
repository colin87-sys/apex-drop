// THREE LINES: the route guidance (the owner's ask after PR 17, PLAN PR 18's "join polish"): the player has to see at the hub which way each line goes
// and, on the way down, where the line runs. Map coordinates (px east, pz north), pure data, seeded. Nothing here is ridden: no feature is added or moved.
//
//  - HUB_SPAWN: the hub start on the pad's west side facing east-north-east (75 degrees, Petrov dead ahead), so the three exits fan out ahead as in Junkyard's top split: Maple Acres to the
//    left (north), Petrov ahead (east-north-east), Peak Park to the right (south). From the pad's centre facing north (PLAN 3.4) Peak Park's exit was
//    behind the rider.
//  - HUB_SIGN: an overhead board over the start, one panel per line, each with the line's name, its kind and an arrow on its true bearing.
//  - EXIT_ARCHES: a banner arch over each line's run-in at the pad's rim, in the line's colour.
//  - FINISH_ARCHES: a FINISH banner arch over each line 24 m before its lift gate (the run ends there: layout FINISH.zones).
//  - KICK_FEEDS: the kickers that throw onto a rail too high to reach from the snow (a lane painted under the pair, a hint on the run-in).
//  - PAINT: a dashed lane line in each line's colour from the start to its first feature (layout PAINT_PATHS, drawn by render/props/mainline.js).
//  - ROUTE_FLAGS: piste markers in the line's colour along the whole line, a pair every 30 m, 7 m left and right of the guide.
//  - FOREST, ROCKS, MAPLES: fir stands (Maple Acres: its own autumn maples) and boulders that frame each line's corridor (render only, 18 m or more from every guide; they stand clear of every feature,
//    every guide and the hub). Decoration, not Shredders data: the detail pass replaces what the scenes hold (Peak Park's Rock01 and Rock07, fences, flags).
const DEG = Math.PI / 180;

export const LINE_STYLE = {
  peak: { name: 'PEAK PARK', kind: 'BIG AIRS', hex: '#FF4FA3' },
  maple: { name: 'MAPLE ACRES', kind: 'PARK', hex: '#F5C518' },
  petrov: { name: 'PETROV', kind: 'STREET', hex: '#1FC7D4' },
};
export const HUB_SPAWN = { x: -8, z: 0, heading: 75 * DEG };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const arcOf = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; };
/** The guide at arc length d: { p, t (unit tangent), i }. */
function at(pts, S, d) {
  let i = 1; while (i < pts.length - 1 && S[i] < d) i++;
  const a = pts[i - 1], b = pts[i], l = S[i] - S[i - 1] || 1, u = Math.min(1, Math.max(0, (d - S[i - 1]) / l));
  const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
  return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], t: [tx, tz], i };
}
function hermite(p0, m0, p1, m1, step = 1) {
  const D = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(2, Math.round(D / step)), out = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n, h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t, h01 = -2 * t ** 3 + 3 * t * t, h11 = t ** 3 - t * t;
    out.push([h00 * p0[0] + h10 * m0[0] * D + h01 * p1[0] + h11 * m1[0] * D, h00 * p0[1] + h10 * m0[1] * D + h01 * p1[1] + h11 * m1[1] * D]);
  }
  return out;
}
const segDist = (px, pz, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
  return Math.hypot(px - a[0] - dx * u, pz - a[1] - dz * u);
};

/**
 * L: { LINES, KICKERS, RAILS, ROOFS, LIFT_GATES, BOUNDS, slopeAt(px, pz) degrees }. Returns the guidance set.
 */
export function makeGuidance(L) {
  const names = ['peak', 'maple', 'petrov'];
  const S = Object.fromEntries(names.map((k) => [k, arcOf(L.LINES[k])]));
  // the keep-outs: every feature (kicker footprints, rail polylines, roof bounds) and the lift gates
  const feats = [];
  for (const k of L.KICKERS) { const r = k.rot * DEG, sx = Math.sin(r), sz = Math.cos(r); feats.push({ a: [k.c[0] - sx * (k.L + 4), k.c[1] - sz * (k.L + 4)], b: [k.c[0] + sx * ((k.after || 0) + 4), k.c[1] + sz * ((k.after || 0) + 4)], r: Math.max(4, (k.W || 6) / 2 + 2) }); }
  for (const q of L.RAILS) for (let i = 1; i < q.pts.length; i++) feats.push({ a: q.pts[i - 1], b: q.pts[i], r: 3 });
  for (const f of L.ROOFS) {
    if (!f.tri || !f.tri.length) continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i + 2 < f.tri.length; i += 3) { const x = f.tri[i], z = f.tri[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } feats.push({ a: [x0, z0], b: [x1, z1], r: 3 + Math.hypot(x1 - x0, z1 - z0) / 2, centre: true }); }
  for (const g of L.LIFT_GATES) feats.push({ a: g.at, b: g.at, r: (g.r || 10) + 6 });
  const featDist = (px, pz) => {
    let m = Infinity;
    for (const f of feats) {
      const d = f.centre ? Math.hypot(px - (f.a[0] + f.b[0]) / 2, pz - (f.a[1] + f.b[1]) / 2) - f.r : segDist(px, pz, f.a, f.b) - f.r;
      if (d < m) m = d;
    }
    return m;
  };
  // the distance to the nearest guide (every 2nd point, a coarse grid of the three lines' points for speed)
  const GP = names.flatMap((k) => L.LINES[k].filter((_, i) => i % 2 === 0));
  const CELL = 32, grid = new Map();
  for (const p of GP) { const key = `${Math.floor(p[0] / CELL)}:${Math.floor(p[1] / CELL)}`; (grid.get(key) || grid.set(key, []).get(key)).push(p); }
  const guideDist = (px, pz, cap = 96) => {
    const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL), rr = Math.ceil(cap / CELL);
    let m = cap;
    for (let i = -rr; i <= rr; i++) for (let j = -rr; j <= rr; j++) for (const p of grid.get(`${cx + i}:${cz + j}`) || []) { const d = Math.hypot(p[0] - px, p[1] - pz); if (d < m) m = d; }
    return m;
  };
  const inBounds = (px, pz, m = 14) => px > L.BOUNDS[0] + m && px < L.BOUNDS[2] - m && pz > L.BOUNDS[1] + m && pz < L.BOUNDS[3] - m;

  // ---- the hub: the sign over the start, an arch over each exit, the painted lanes ----
  const hs = HUB_SPAWN, fx = Math.sin(hs.heading), fz = Math.cos(hs.heading);
  const signAt = [hs.x + fx * 4, hs.z + fz * 4];
  const exits = {}; // the run-in at the pad's rim (the guide 14 m from the hub centre)
  for (const k of names) { const e = at(L.LINES[k], S[k], 14); exits[k] = e; }
  // the panels, left to right as the rider sees them: by the exit's bearing from the sign, relative to the start heading
  const rel = (k) => { const e = exits[k].p, b = Math.atan2(e[0] - signAt[0], e[1] - signAt[1]); return Math.atan2(Math.sin(b - hs.heading), Math.cos(b - hs.heading)); };
  const order = [...names].sort((a, b) => rel(a) - rel(b));
  const HUB_SIGN = { c: signAt, heading: hs.heading, panels: order.map((k) => ({ line: k, ...LINE_STYLE[k], arrow: rel(k) })), w: 3.2, y0: 3.0, y1: 5.0 };
  const EXIT_ARCHES = names.map((k) => ({ line: k, ...LINE_STYLE[k], c: exits[k].p, heading: Math.atan2(exits[k].t[0], exits[k].t[1]), span: 9 }));
  // the finish (the owner's playtest: the end of Petrov was "a big white area with nothing to do"): a banner arch over each guide 24 m before its lift gate,
  // in the line's colour. Riding under it ends the run (the run card); the lift gate past it takes the rider back to the hub.
  const FINISH_ARCHES = names.map((k) => { const e = at(L.LINES[k], S[k], S[k][S[k].length - 1] - 24); return { line: k, ...LINE_STYLE[k], c: e.p, heading: Math.atan2(e.t[0], e.t[1]), span: 12 }; });
  // the painted lanes: from 2 m past the start, a smooth lead onto the guide 22 m out (arriving along it), then the guide to 8 m before the first feature
  const firstFeat = (k) => {
    const pts = L.LINES[k];
    for (let i = 0; i < pts.length; i += 1) if (S[k][i] > 22 && featDist(pts[i][0], pts[i][1]) < 2) return S[k][i] - 8;
    return Math.min(160, S[k][S[k].length - 1]);
  };
  const PAINT = names.map((k) => {
    const g = at(L.LINES[k], S[k], 22), lead = hermite([hs.x + fx * 2, hs.z + fz * 2], [fx, fz], g.p, g.t, 1);
    // (the trail, src/park/trail, carries the paint on from 22 m: the hub's lead-in is all that is left here)
    const end = L.trail ? 22 : Math.max(30, firstFeat(k)), pts = [...lead];
    for (let d = 23; d <= end; d += 1) pts.push(at(L.LINES[k], S[k], d).p);
    return { id: `TL-PAINT-${k}`, line: k, theme: k, colour: LINE_STYLE[k].hex, width: 0.7, pts: pts.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]) };
  });

  // ---- the side choices (the playtest audit): a thinner, paler dashed spur from the guide to each neighbour or optional kicker and ground rail within
  // 25 m of it, so the two or three features side by side read as a choice. It leaves the guide 18 m before its nearest point and arrives on the
  // feature's own axis 6 m before its run-in (a kicker's foot) or its first point (a rail: a tap there hops on). Roof rails (over 2.5 m up) are left out:
  // they are reached off a kicker. ----
  const pale = (hex) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.55 + 255 * 0.45).toString(16).padStart(2, '0')).join('');
  const SPURS = [];
  for (const k of names) {
    const pts = L.LINES[k], P = k.toUpperCase() + '-';
    const opts = [
      ...L.KICKERS.filter((q) => String(q.id).startsWith(P) && q.role !== 'line').map((q) => { const r = q.rot * DEG, u = [Math.sin(r), Math.cos(r)]; return { id: q.id, end: [q.c[0] - u[0] * q.L, q.c[1] - u[1] * q.L], u }; }),
      ...L.RAILS.filter((q) => String(q.id).startsWith(P) && q.alt && !q.scenery && !String(q.id).includes('.')).filter((q) => !L.hAt || q.pts[0][2] - L.hAt(q.pts[0][0], q.pts[0][1]) < 2.5)
        .map((q) => { const a = q.pts[0], b = q.pts[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { id: q.id, end: [a[0], a[1]], u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; }),
    ];
    for (const o of opts) {
      const e0 = [o.end[0] - o.u[0] * 6, o.end[1] - o.u[1] * 6];
      let bi = 0, bd = Infinity; pts.forEach((p, i) => { const d = Math.hypot(p[0] - e0[0], p[1] - e0[1]); if (d < bd) { bd = d; bi = i; } });
      if (bd > 25 || bd < 2.5) continue; // (on the guide already, or too far to read as a choice)
      const g = at(pts, S[k], Math.max(0, S[k][bi] - 18));
      if (g.t[0] * o.u[0] + g.t[1] * o.u[1] < 0.2) continue; // (a feature pointing back across the line is no side choice)
      const sp = hermite(g.p, g.t, e0, o.u, 1);
      SPURS.push({ id: `TL-SPUR-${o.id}`, line: k, theme: k, colour: pale(LINE_STYLE[k].hex), width: 0.45, pts: sp.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]), to: o.id });
    }
  }
  PAINT.push(...SPURS);

  // ---- kick to rail (the owner's playtest: pipes "too high up, I couldn't get on"): a rail too high to reach from the snow that a kicker points into,
  // its entry 0.5 to 16 m past the lip on the kicker's axis (within 2.5 m of it) and no more than 5 m above the lip. A pale lane continues the kicker's
  // spur from its lip along the snow under the rail to the rail's end, so the pair reads as one feature; the game shows a hint on the run-in. ----
  const KICK_FEEDS = [];
  for (const kq of L.KICKERS) {
    const r = kq.rot * DEG, ux = Math.sin(r), uz = Math.cos(r), lineOf = String(kq.id).split('-')[0].toLowerCase();
    if (!names.includes(lineOf)) continue;
    let best = null;
    for (const q of L.RAILS) {
      if (String(q.id).includes('.') || !L.hAt || q.role === 'line') continue;
      const P = q.pts, lo = Math.min(...P.map((p) => p[2] - L.hAt(p[0], p[1])));
      if (lo < 1.8) continue;
      for (const rev of [false, true]) {
        const Q = rev ? P.slice().reverse() : P, e = Q[0], n = Q[1], dl = Math.hypot(n[0] - e[0], n[1] - e[1]) || 1;
        const al = (e[0] - kq.c[0]) * ux + (e[1] - kq.c[1]) * uz, sd = Math.abs(-(e[0] - kq.c[0]) * uz + (e[1] - kq.c[1]) * ux), dy = e[2] - kq.lipY;
        const cos = ((n[0] - e[0]) * ux + (n[1] - e[1]) * uz) / dl;
        if (al < 0.5 || al > 16 || sd > 2.5 || dy < -1.5 || dy > 5 || cos < 0.8) continue;
        if (!best || al < best.al) best = { al, rail: q.id, pts: Q };
      }
    }
    if (!best) continue;
    const lane = [[kq.c[0] + ux, kq.c[1] + uz], ...best.pts.map((p) => [p[0], p[1]])];
    KICK_FEEDS.push({ kicker: kq.id, rail: best.rail, line: lineOf, c: kq.c, u: [ux, uz], L: kq.L });
    PAINT.push({ id: `TL-KICKRAIL-${kq.id}`, line: lineOf, theme: lineOf, colour: pale(LINE_STYLE[lineOf].hex), width: 0.45, pts: lane.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]), to: best.rail });
  }

  // ---- the piste markers: every 24 m, alternately left and right, 7 m off the guide; none within 3 m of a feature ----
  const ROUTE_FLAGS = [];
  for (const k of names) {
    const pts = L.LINES[k], len = S[k][S[k].length - 1];
    for (let d = 30; d < len - 6; d += 30) {
      const g = at(pts, S[k], d), nx = g.t[1], nz = -g.t[0]; // (nx, nz): to the rider's right
      for (const side of [-1, 1]) for (const off of [7, 9, 11]) { // a pair, one each side: a gate the line runs through
        const px = g.p[0] + nx * off * side, pz = g.p[1] + nz * off * side;
        if (featDist(px, pz) < 3 || guideDist(px, pz, 12) < off - 0.5) continue;
        ROUTE_FLAGS.push({ line: k, hex: LINE_STYLE[k].hex, px: +px.toFixed(2), pz: +pz.toFixed(2) });
        break;
      }
    }
  }

  // ---- the corridor frame: fir stands from 18 to 64 m off every guide (denser near), boulders from 14 to 24 m; seeded ----
  const FOREST = [], ROCKS = [], MAPLES = [];
  const r = rng(0x3311);
  const tooClose = (list, px, pz, m) => { for (let i = Math.max(0, list.length - 400); i < list.length; i++) { const t = list[i]; if (Math.abs(t.px - px) < m && Math.hypot(t.px - px, t.pz - pz) < m) return true; } return false; };
  // clumps seeded along each line's flanks so the stands read as walls of forest beside the run, with gaps
  for (const k of names) {
    const pts = L.LINES[k], len = S[k][S[k].length - 1];
    for (let d = 10; d < len; d += 9) {
      const g = at(pts, S[k], d), nx = g.t[1], nz = -g.t[0];
      for (const side of [-1, 1]) {
        if (r() < 0.25) continue; // a gap in the stand
        const n = 4 + Math.floor(r() * 5);
        for (let j = 0; j < n; j++) {
          const off = 18 + Math.pow(r(), 1.8) * 46, along = (r() - 0.5) * 9;
          const px = g.p[0] + nx * off * side + g.t[0] * along, pz = g.p[1] + nz * off * side + g.t[1] * along;
          if (!inBounds(px, pz) || Math.hypot(px, pz) < 26) continue;
          if (guideDist(px, pz) < 18 || featDist(px, pz) < 10) continue;
          const sl = L.slopeAt(px, pz);
          if (!(sl < 42)) continue;
          if (tooClose(k === 'maple' ? MAPLES : FOREST, px, pz, k === 'maple' ? 6 : 3.2)) continue;
          // Maple Acres' stands are its own autumn maples (the game's Maple_17m, drawn from the dressing's templates: render/props/threelines.js)
          if (k === 'maple') MAPLES.push({ px: +px.toFixed(2), pz: +pz.toFixed(2), kind: ((q) => q < 0.5 ? 'maple_yellow' : q < 0.85 ? 'maple_orange' : 'maple_red')(r()), scale: +(0.55 + r() * 0.6).toFixed(2), rot: +(r() * Math.PI * 2).toFixed(3) });
          else FOREST.push({ px: +px.toFixed(2), pz: +pz.toFixed(2), kind: 'fir', scale: +(0.8 + r() * 0.9).toFixed(2), rot: +(r() * Math.PI * 2).toFixed(3), zone: 'TL-FRAME', solid: false, approx: true });
        }
      }
      // a boulder now and then at the run's edge
      if (r() < 0.22) {
        const side = r() < 0.5 ? -1 : 1, off = 14 + r() * 10;
        const px = g.p[0] + nx * off * side, pz = g.p[1] + nz * off * side;
        if (inBounds(px, pz) && Math.hypot(px, pz) > 24 && guideDist(px, pz) > 13 && featDist(px, pz) > 6) {
          const m = 1 + Math.floor(r() * 3);
          for (let j = 0; j < m; j++) ROCKS.push({ px: +(px + (r() - 0.5) * 3).toFixed(2), pz: +(pz + (r() - 0.5) * 3).toFixed(2), scale: +(0.6 + r() * r() * 1.8).toFixed(2), rot: +(r() * Math.PI * 2).toFixed(3), squash: +(0.5 + r() * 0.3).toFixed(2), zone: 'TL-FRAME', solid: false });
        }
      }
    }
  }
  // the hub's backdrop: a ring of firs behind the start and between the exits (the pad itself and the first 26 m of each exit stay open)
  for (let i = 0; i < 160; i++) {
    const a = r() * Math.PI * 2, d = 28 + r() * 40, px = Math.sin(a) * d, pz = Math.cos(a) * d;
    if (!inBounds(px, pz) || guideDist(px, pz) < 22 || featDist(px, pz) < 10 || !(L.slopeAt(px, pz) < 42) || tooClose(FOREST, px, pz, 3.5)) continue;
    FOREST.push({ px: +px.toFixed(2), pz: +pz.toFixed(2), kind: 'fir', scale: +(0.9 + r() * 0.8).toFixed(2), rot: +(r() * Math.PI * 2).toFixed(3), zone: 'TL-HUB', solid: false, approx: true });
  }
  // Peak Park visual pass (Glacier standard): the real Peak Park has snow-loaded firs in clumps across its open slopes, not only beside the line. Clumps
  // scattered over the slopes 30 to 420 m off the Peak line, clear of the line and every feature, on slopes under 34 degrees; their own seed, after
  // everything above, so no earlier placement moves. Render only (solid: false), as the frame firs.
  { const r2 = rng(0x5ea7), P = L.LINES.peak || [], pk = []; for (let i = 0; i < P.length; i += 4) pk.push(P[i]);
    const peakDist = (px, pz) => { let m = 1e9; for (const q of pk) { const d = Math.hypot(q[0] - px, q[1] - pz); if (d < m) m = d; } return m; };
    let clumps = 0;
    for (let tries = 0; tries < 2600 && clumps < 260; tries++) {
      const q = pk[Math.floor(r2() * pk.length)]; if (!q) break;
      const a = r2() * Math.PI * 2, d = 30 + Math.pow(r2(), 0.8) * 390, cx = q[0] + Math.cos(a) * d, cz = q[1] + Math.sin(a) * d;
      if (!inBounds(cx, cz, 30) || peakDist(cx, cz) < 30 || !(L.slopeAt(cx, cz) < 34)) continue;
      clumps++;
      const n = 3 + Math.floor(r2() * 9);
      for (let j = 0; j < n; j++) {
        const px = cx + (r2() - 0.5) * 26, pz = cz + (r2() - 0.5) * 26;
        if (!inBounds(px, pz) || Math.hypot(px, pz) < 40 || guideDist(px, pz) < 22 || featDist(px, pz) < 12 || !(L.slopeAt(px, pz) < 36) || tooClose(FOREST, px, pz, 3.4)) continue;
        FOREST.push({ px: +px.toFixed(2), pz: +pz.toFixed(2), kind: 'fir', scale: +(0.8 + r2() * 1.1).toFixed(2), rot: +(r2() * Math.PI * 2).toFixed(3), zone: 'TL-PEAK-SLOPES', solid: false, approx: true });
      }
    } }
  return { HUB_SIGN, EXIT_ARCHES, FINISH_ARCHES, PAINT, ROUTE_FLAGS, FOREST, ROCKS, MAPLES, KICK_FEEDS };
}
