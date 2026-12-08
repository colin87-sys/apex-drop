// Tree and rock scatter (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, stage Z1, section 5.3). Pure, seeded
// (mulberry32 per island id): the same layout always plants the same forest. It imports no layout module (the
// layout's index.js calls it with its own lists at the bottom of the file), so it can be part of the layout.
//
// An island (layout/identity.js) is a box of the zone where trees may stand. Inside it a candidate point is
// rejected when it is
//   - within LINE_CLEAR m of any suggested line (LINES), sampled as segments, except the island's own `line`
//   - within `corridor.half` m of the island's `corridor` polyline (a tree run's lane, narrower than LINE_CLEAR)
//   - within FOOT_CLEAR m of any feature's footprint (kickers, ramps, mounds, spines, quarters, boxes, stairs, rails,
//     bonks, scenery boxes) or any terraform shape of the run (rollers, pads, bowls, gullies)
//   - on a kicker's approach: the APPROACH m before its foot, within its width plus 1 m
//   - on a kicker's flight and landing: from its lip to the end of its landing range (or LAND_DEFAULT m), within its
//     width plus LAND_SIDE m; a rail's exit: EXIT m past its end, within LAND_SIDE m
//   - within FOOT_CLEAR m of a world object (layout/objects.js: its point, gate posts or box)
//   - in one of the island's `clear` rectangles or on a rock band
//   - for a flank island, inside the edges (plus FLANK_MARGIN m); for any other, outside them (a tree inside the
//     edges is solid, one outside is not: the rider never reaches it)
//   - closer than SPACING m to a tree already planted (rocks keep ROCK_SPACING m from everything planted)
// tests/scatter.test.mjs checks the ridden flights and landings of every line on top of these (3 m from a landing
// point, 1.5 m from a flight under 2.5 m), so a layout change that brings a feature to a tree fails there.

export const SCATTER = {
  LINE_CLEAR: 8, FOOT_CLEAR: 6, APPROACH: 15, LAND_DEFAULT: 45, LAND_SIDE: 4, EXIT: 30,
  SPACING: { fir: 3.4, birch: 3.0 }, ROCK_SPACING: 3.0, FLANK_MARGIN: 3, TRIES: 60,
};

export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEG = Math.PI / 180;
// keep-out shapes: { type: 'rect', cx, cz, hx, hz, cos, sin, m } | { type: 'seg', ax, az, bx, bz, m } | { type: 'circle', cx, cz, m }
// (m: the clearance; a point closer than m is out)
const rectShape = (px0, px1, pz0, pz1, m, rot = 0, about = null) => {
  const cx = (px0 + px1) / 2, cz = (pz0 + pz1) / 2;
  let wx = cx, wz = cz;
  if (rot && about) { // the shape is written unturned and turned by rot about `about` (footprints.js rotFrame)
    const r = rot * DEG, dx = cx - about[0], dz = cz - about[1];
    wx = about[0] + dx * Math.cos(r) + dz * Math.sin(r);
    wz = about[1] - dx * Math.sin(r) + dz * Math.cos(r);
  }
  const r = (rot || 0) * DEG;
  return { type: 'rect', cx: wx, cz: wz, hx: (px1 - px0) / 2, hz: (pz1 - pz0) / 2, cos: Math.cos(r), sin: Math.sin(r), m };
};
export function dist(s, px, pz) {
  if (s.type === 'rect') {
    let ux = px - s.cx, uz = pz - s.cz;
    const a = ux * s.cos - uz * s.sin, b = ux * s.sin + uz * s.cos; ux = a; uz = b;
    return Math.hypot(Math.max(0, Math.abs(ux) - s.hx), Math.max(0, Math.abs(uz) - s.hz));
  }
  if (s.type === 'circle') return Math.max(0, Math.hypot(px - s.cx, pz - s.cz) - (s.r || 0));
  const vx = s.bx - s.ax, vz = s.bz - s.az;
  const t = Math.max(0, Math.min(1, ((px - s.ax) * vx + (pz - s.az) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(px - (s.ax + vx * t), pz - (s.az + vz * t));
}
const boundsOf = (s) => {
  const m = s.m;
  if (s.type === 'rect') {
    const ex = Math.abs(s.hx * s.cos) + Math.abs(s.hz * s.sin), ez = Math.abs(s.hx * s.sin) + Math.abs(s.hz * s.cos);
    return [s.cx - ex - m, s.cx + ex + m, s.cz - ez - m, s.cz + ez + m];
  }
  if (s.type === 'circle') return [s.cx - s.r - m, s.cx + s.r + m, s.cz - s.r - m, s.cz + s.r + m];
  return [Math.min(s.ax, s.bx) - m, Math.max(s.ax, s.bx) + m, Math.min(s.az, s.bz) - m, Math.max(s.az, s.bz) + m];
};

/**
 * The keep-out shapes of a layout. L: { KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, BOXES, STAIRS, RAILS, BONKS,
 * SCENERY_BOXES, TERRAFORM, LINES, OBJECTS, kickerSpan }.
 */
export function keepOuts(L) {
  const C = SCATTER, out = [];
  for (const k of L.KICKERS || []) {
    const s = L.kickerSpan(k), half = k.W / 2;
    out.push(rectShape(k.c[0] - half, k.c[0] + half, s.z0, s.z1, C.FOOT_CLEAR, k.rot, k.c));
    out.push(rectShape(k.c[0] - half - 1, k.c[0] + half + 1, s.z0 - C.APPROACH, s.z0, 0, k.rot, k.c));
    const landEnd = k.land ? k.land[1] : s.lip + C.LAND_DEFAULT;
    out.push(rectShape(k.c[0] - half - C.LAND_SIDE, k.c[0] + half + C.LAND_SIDE, s.lip, Math.max(landEnd, s.lip + 10), 0, k.rot, k.c));
  }
  for (const r of L.RAMPS || []) out.push(rectShape(r.px - r.W / 2, r.px + r.W / 2, r.pz0, r.pz1, C.FOOT_CLEAR));
  for (const m of L.MOUNDS || []) out.push(rectShape(m.px - m.W / 2, m.px + m.W / 2, m.pz0, m.pz1, C.FOOT_CLEAR));
  for (const s of L.SPINES || []) out.push(rectShape(s.px - s.W / 2, s.px + s.W / 2, s.pz0, s.pz1, C.FOOT_CLEAR));
  for (const q of L.QUARTERS || []) {
    // footprints.js quarterRect, inlined (importing it would import the layout)
    const xr = q.bank ? q.run : Math.sqrt(q.R * q.R - (q.R - q.H) * (q.R - q.H)), sd = q.side || 1;
    const a = q.lipPx - sd * xr, b = q.lipPx + sd * ((q.deck ?? 1.5) + q.H);
    out.push(rectShape(Math.min(a, b), Math.max(a, b), q.pz0, q.pz1, C.FOOT_CLEAR, q.rot, q.c || [q.px ?? 0, q.pz0 ?? 0]));
  }
  for (const b of L.BOXES || []) out.push(rectShape(b.c[0] - b.sx / 2, b.c[0] + b.sx / 2, b.c[1] - b.sz / 2, b.c[1] + b.sz / 2, C.FOOT_CLEAR, b.rot, b.c));
  for (const s of L.STAIRS || []) out.push(rectShape(s.px0, s.px1, s.pz0, s.pz1, C.FOOT_CLEAR));
  for (const r of L.RAILS || []) {
    for (let i = 0; i + 1 < r.pts.length; i++) out.push({ type: 'seg', ax: r.pts[i][0], az: r.pts[i][1], bx: r.pts[i + 1][0], bz: r.pts[i + 1][1], m: C.FOOT_CLEAR });
    const a = r.pts[r.pts.length - 2], b = r.pts[r.pts.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    out.push({ type: 'seg', ax: b[0], az: b[1], bx: b[0] + (b[0] - a[0]) / d * C.EXIT, bz: b[1] + (b[1] - a[1]) / d * C.EXIT, m: C.LAND_SIDE });
  }
  for (const b of L.BONKS || []) out.push({ type: 'circle', cx: b.at[0], cz: b.at[1], r: b.r || 0.5, m: C.FOOT_CLEAR });
  for (const b of L.SCENERY_BOXES || []) out.push(rectShape(b.c[0] - (b.sx || 1) / 2, b.c[0] + (b.sx || 1) / 2, b.c[1] - (b.sz || 1) / 2, b.c[1] + (b.sz || 1) / 2, 3, b.rot, b.c));
  for (const t of L.TERRAFORM || []) {
    if (t.kind === 'roller') out.push(rectShape(t.c[0] - t.a, t.c[0] + t.a, t.c[1] - t.b, t.c[1] + t.b, 2));
    else if (t.kind === 'pad') out.push(rectShape(t.px0, t.px1, t.pz0, t.pz1, C.FOOT_CLEAR));
    else if (t.kind === 'bowl') out.push({ type: 'circle', cx: t.c[0], cz: t.c[1], r: t.r, m: C.FOOT_CLEAR });
    else if (t.kind === 'ridge' && t.field !== false) for (let i = 0; i + 1 < t.pts.length; i++) out.push({ type: 'seg', ax: t.pts[i][0], az: t.pts[i][1], bx: t.pts[i + 1][0], bz: t.pts[i + 1][1], m: t.hw + (t.treeClear ?? 2) });
  }
  // world objects (layout/objects.js): their props and trees stand alone, 6 m from any scattered tree or rock
  for (const o of L.OBJECTS || []) {
    for (const p of [o.at, o.a, o.b].filter(Boolean)) out.push({ type: 'circle', cx: p[0], cz: p[1], r: 0, m: C.FOOT_CLEAR, always: true });
    if (o.box) out.push({ ...rectShape(o.box[0], o.box[1], o.box[2], o.box[3], C.FOOT_CLEAR), always: true });
  }
  // each line's segments carry its name, so an island with `line` (a tree run, round 2 N4) can skip its own line's
  // keep-out and hold the trees off it with its narrower `corridor` instead
  for (const [line, pts] of Object.entries(L.LINES || {})) {
    for (let i = 0; i + 1 < pts.length; i++) out.push({ type: 'seg', ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], m: C.LINE_CLEAR, line });
  }
  for (const s of out) s.b = boundsOf(s);
  return out;
}

/**
 * Plant every island. limitsAt(pz) -> [left, right] (the hard edges). Returns { trees, rocks, bands }:
 *   trees  [{ px, pz, kind, scale, rot, island, zone, solid }]   solid: inside the edges (gets a collider)
 *   rocks  [{ px, pz, scale, rot, squash, island, zone, solid }] scale: the rock's radius (m)
 *   bands  [{ id, px, pz, len, w, h, island, zone }]            rock bands across a flank island, render only
 */
export function scatter(L, islands, limitsAt) {
  const shapes = keepOuts(L), C = SCATTER;
  const trees = [], rocks = [], bands = [];
  for (const isl of islands) {
    const r = rng(hash(isl.id));
    const [x0, x1, z0, z1] = isl.box;
    const near = shapes.filter((s) => s.b[1] >= x0 && s.b[0] <= x1 && s.b[3] >= z0 && s.b[2] <= z1);
    const islBands = (isl.bands || []).map((b, i) => ({ id: `${isl.id}-band${i + 1}`, px: (x0 + x1) / 2, pz: b.pz, len: x1 - x0 - 4, w: b.w, h: 3 + r() * 3, island: isl.id, zone: isl.zone }));
    bands.push(...islBands);
    const free = (px, pz, clear) => {
      for (const c of isl.clear || []) if (px >= c[0] && px <= c[1] && pz >= c[2] && pz <= c[3]) return false;
      // corridor (round 2 N4): a tree run's own lane, `half` m either side of its polyline, kept clear
      if (isl.corridor) { const q = isl.corridor.pts; for (let i = 0; i + 1 < q.length; i++) if (dist({ type: 'seg', ax: q[i][0], az: q[i][1], bx: q[i + 1][0], bz: q[i + 1][1] }, px, pz) < isl.corridor.half) return false; }
      for (const b of islBands) if (Math.abs(pz - b.pz) < b.w / 2 + 1.5) return false;
      const [l, rr] = limitsAt(pz);
      const inside = px > l - C.FLANK_MARGIN && px < rr + C.FLANK_MARGIN;
      if (isl.flank ? inside : !(px > l + 1 && px < rr - 1)) return false;
      for (const s of near) if ((!isl.flank || s.always) && !(isl.line && s.line === isl.line) && dist(s, px, pz) < s.m) return false;
      for (const t of trees) if (Math.abs(t.pz - pz) < clear && Math.hypot(t.px - px, t.pz - pz) < clear) return false;
      for (const k of rocks) if (Math.abs(k.pz - pz) < C.ROCK_SPACING + k.scale && Math.hypot(k.px - px, k.pz - pz) < C.ROCK_SPACING + k.scale) return false;
      return true;
    };
    const plant = (n, make) => {
      let placed = 0;
      for (let i = 0; placed < n && i < n * C.TRIES; i++) {
        const px = x0 + r() * (x1 - x0), pz = z0 + r() * (z1 - z0);
        if (make(px, pz)) placed++;
      }
      return placed;
    };
    const kindAt = () => (isl.kind === 'mixed' ? (r() < 0.5 ? 'fir' : 'birch') : isl.kind || 'fir');
    plant(isl.trees || 0, (px, pz) => {
      const kind = kindAt();
      if (!free(px, pz, C.SPACING[kind] || 3.4)) return false;
      const [l, rr] = limitsAt(pz);
      trees.push({ px, pz, kind, scale: (kind === 'fir' ? 0.9 : 0.85) + r() * 0.5, rot: r() * Math.PI * 2, island: isl.id, zone: isl.zone, solid: px > l && px < rr });
      return true;
    });
    plant(isl.rocks || 0, (px, pz) => {
      if (!free(px, pz, C.ROCK_SPACING)) return false;
      const [l, rr] = limitsAt(pz);
      rocks.push({ px, pz, scale: 0.7 + r() * r() * 1.6, rot: r() * Math.PI * 2, squash: 0.5 + r() * 0.3, island: isl.id, zone: isl.zone, solid: px > l && px < rr });
      return true;
    });
  }
  return { trees, rocks, bands };
}

/** How far a scattered rock stands above the snow (m): render/rocks.js sinks its squashed ball by ROCK_SINK of its
 * radius, so the top is (squash - ROCK_SINK) radii up. */
export const ROCK_SINK = 0.15;
export const rockTop = (k) => k.scale * (k.squash - ROCK_SINK);
