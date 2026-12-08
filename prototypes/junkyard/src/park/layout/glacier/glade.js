// S5 (backcountry flow): the seeded tree glade of the Glacier backcountry. INVENTED: the real tree instances of the terrain tiles are not extracted (PLAN risks), so positions, count and sizes are ours.
// Two islands, planted by the park's seeded scatter rules (park/scatter.js keep-outs and rng) in clumps:
//   BC-SHELF  the shelf, map px -520..-400, pz 800..1010, about one tree per 220 m2
//   BC-GLADE  the face and upper bowl, px -470..-330, pz 1005..1110, about one per 150 m2
// kept clear: line V (the video's lane, `half` 9 m) and two side lanes 17 m either side of it (`half` 3 m); every feature (kicker, rail, pole, mesh surface, lift) by the scatter's own clearances; the take-off and
// landing strips of every natural hit (12 m before the lip to 25 m after it, along its `rot`, plus 8 m each side); the other run lines by 8 m; 10 m inside the playable region's edge. At most 260 trees (`MAX`).
// Kind fir, scale 1.3 to 1.9 (the fir is 6 m at scale 1: 8 to 11 m); all `solid` (trunk capsules in colliders.js, brush and trunk deflect as for any tree). Every tree `approx: true`.
import { keepOuts, rng, hash, dist, SCATTER } from '../../scatter.js';
import { regionAt } from './play.js';

export const GLADE = {
  MAX: 260,
  islands: [
    { id: 'BC-SHELF', box: [-520, -400, 800, 1010], per: 220, clump: 7 },
    { id: 'BC-GLADE', box: [-470, -330, 1005, 1110], per: 150, clump: 7 },
  ],
  lane: { half: 9, side: [{ off: 17, half: 3 }, { off: -17, half: 3 }] }, // (plan: 6 m and side lanes 12 m out, 4 m wide; widened because the sled's own clearance cone, 30 degrees over 15 m, is 8.7 m wide at its far end: a tree in it refuses the tow)
  strip: { before: 12, after: 25, margin: 8 }, // natural hit take-off and landing strip
  stampStrip: { before: 3, after: 18, margin: 1.2, half: 3 }, // S7 dense: an invented shape's own strip (3 m of run-in, 24 m of landing, a corridor at most 4.5 m either side of its centre, 1.8 m beside): the trees give way to the stamps, not the other way round
  edge: 10, scale: [1.3, 1.9], spacing: 3.4,
};
export const GLADE_MANIFEST = { id: 'BC-TREES', cls: 'NAT', grade: 'NOT AVAILABLE', approx: true, status: 'built', reason: 'backcountry trees: positions invented, real tree instances not extracted (seeded, at most 260)' };

/** The signed distance (m) from (x, z) to a polyline: + to the right of its travel, - to the left (nearest segment). */
export function signedDistToLine(pts, x, z) {
  let best = Infinity, sgn = 1;
  for (let i = 0; i + 1 < pts.length; i++) {
    const ax = pts[i][0], az = pts[i][1], vx = pts[i + 1][0] - ax, vz = pts[i + 1][1] - az, l2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2)), d = Math.hypot(x - ax - vx * t, z - az - vz * t);
    if (d < best) { best = d; sgn = (x - ax) * vz - (z - az) * vx >= 0 ? 1 : -1; } // heading (vx, vz): right of travel is +
  }
  return best * sgn;
}

/** The strips to keep trees off: [{ cx, cz, hx, hz, cos, sin }] one per natural lip (along = its rot). */
function strips(natural, S = GLADE.strip) {
  return natural.map((n) => {
    const rot = (n.rot * Math.PI) / 180, fx = Math.sin(rot), fz = Math.cos(rot), mid = n.lip[Math.floor(n.lip.length / 2)];
    const a = n.lip[0], b = n.lip[n.lip.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 6, mu = (S.after - S.before) / 2;
    return { cx: mid[0] + fx * mu, cz: mid[1] + fz * mu, hx: Math.min(len / 2, S.half || 1e9), hz: (S.before + S.after) / 2, cos: fz, sin: fx, rect: true, m: S.margin }; // local: u across, v along (rot): x_local = dx*cos - dz*sin
  });
}
const stripDist = (s, x, z) => {
  const dx = x - s.cx, dz = z - s.cz, u = dx * s.cos - dz * s.sin, v = dx * s.sin + dz * s.cos;
  return Math.hypot(Math.max(0, Math.abs(u) - s.hx), Math.max(0, Math.abs(v) - s.hz));
};

/** Plant the glade. L: { KICKERS, RAILS, LINES, kickerSpan, POLES, MESH_SURFACES, LIFT }; natural: the NATURAL list. Deterministic. Returns FOREST records. */
export function plantGlade(L, natural, stamped = []) {
  const V = L.LINES.V;
  if (!V) return [];
  const others = Object.fromEntries(Object.entries(L.LINES).filter(([k]) => k !== 'V' && k !== 'main'));
  const shapes = keepOuts({ KICKERS: L.KICKERS, RAILS: L.RAILS, LINES: others, kickerSpan: L.kickerSpan });
  for (const p of L.POLES || []) shapes.push({ type: 'circle', cx: p.px, cz: p.pz, r: 0, m: 8, b: [p.px - 8, p.px + 8, p.pz - 8, p.pz + 8] });
  for (const m of L.MESH_SURFACES || []) shapes.push({ type: 'rect', cx: (m.x0 + m.x1) / 2, cz: (m.z0 + m.z1) / 2, hx: (m.x1 - m.x0) / 2, hz: (m.z1 - m.z0) / 2, cos: 1, sin: 0, m: SCATTER.FOOT_CLEAR, b: [m.x0 - 6, m.x1 + 6, m.z0 - 6, m.z1 + 6] });
  for (const s of (L.LIFT && L.LIFT.stations) || []) shapes.push({ type: 'circle', cx: s.px, cz: s.pz, r: 0, m: 20, b: [s.px - 20, s.px + 20, s.pz - 20, s.pz + 20] });
  const nstrips = [...strips(natural), ...strips(stamped, GLADE.stampStrip)], out = [], reg = [0, 0];
  for (const isl of GLADE.islands) {
    const r = rng(hash(isl.id)), [x0, x1, z0, z1] = isl.box;
    const want = Math.round(((x1 - x0) * (z1 - z0)) / isl.per), near = shapes.filter((s) => s.b[1] >= x0 && s.b[0] <= x1 && s.b[3] >= z0 && s.b[2] <= z1);
    const nc = Math.max(3, Math.round(want / isl.clump)), clumps = [];
    for (let i = 0; i < nc; i++) clumps.push([x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)]);
    const free = (px, pz) => {
      regionAt(pz, reg);
      if (px < reg[0] + GLADE.edge || px > reg[1] - GLADE.edge) return false;
      const sd = signedDistToLine(V, px, pz);
      if (Math.abs(sd) < GLADE.lane.half) return false;
      for (const l of GLADE.lane.side) if (Math.abs(sd - l.off) < l.half) return false;
      for (const s of near) if (dist(s, px, pz) < s.m) return false;
      for (const s of nstrips) if (stripDist(s, px, pz) < s.m) return false;
      for (const t of out) if (Math.abs(t.pz - pz) < GLADE.spacing && Math.hypot(t.px - px, t.pz - pz) < GLADE.spacing) return false;
      return true;
    };
    let placed = 0;
    for (let i = 0; placed < want && i < want * 60 && out.length < GLADE.MAX; i++) {
      const c = clumps[Math.floor(r() * nc)], a = r() * Math.PI * 2, d = Math.sqrt(r()) * 9;
      const px = c[0] + Math.cos(a) * d, pz = c[1] + Math.sin(a) * d;
      if (px < x0 || px > x1 || pz < z0 || pz > z1 || !free(px, pz)) continue;
      out.push({ px: +px.toFixed(2), pz: +pz.toFixed(2), kind: 'fir', scale: +(GLADE.scale[0] + r() * (GLADE.scale[1] - GLADE.scale[0])).toFixed(2), rot: +(r() * Math.PI * 2).toFixed(3), island: isl.id, zone: 'BACKCOUNTRY', solid: true, approx: true });
      placed++;
    }
  }
  return out;
}

/** Review pass 2 (glacier look): stands of frosted firs and birches BESIDE the run lines, where the chase camera sees them (15 to 45 m out, both
 *  sides), not only far outside the play region where it never looks. Kept off every run line by `lineClear` m, off every feature, pole, mesh
 *  surface, lift station and natural-hit strip by the glade's own rules, and `edge` m inside the playable region. All `solid` (trunk capsules in
 *  colliders.js, like the glade): coin chose collision for trees the rider can reach. Deterministic (seeded). */
export const LINESIDE = { every: 32, off: [14, 34], clump: [6, 12], r: 8, lineClear: 13, edge: 8, spacing: 3.6, max: 400, birch: 0.25, scale: [1.4, 2.0], pz: [40, 1700] };
export function plantLineside(L, natural, stamped = [], avoid = []) {
  const main = L.LINES.main;
  if (!main) return [];
  const allLines = Object.values(L.LINES);
  const shapes = keepOuts({ KICKERS: L.KICKERS, RAILS: L.RAILS, LINES: {}, kickerSpan: L.kickerSpan });
  for (const p of L.POLES || []) shapes.push({ type: 'circle', cx: p.px, cz: p.pz, r: 0, m: 8, b: [p.px - 8, p.px + 8, p.pz - 8, p.pz + 8] });
  for (const m of L.MESH_SURFACES || []) shapes.push({ type: 'rect', cx: (m.x0 + m.x1) / 2, cz: (m.z0 + m.z1) / 2, hx: (m.x1 - m.x0) / 2, hz: (m.z1 - m.z0) / 2, cos: 1, sin: 0, m: SCATTER.FOOT_CLEAR + 4, b: [m.x0 - 10, m.x1 + 10, m.z0 - 10, m.z1 + 10] });
  for (const s of (L.LIFT && L.LIFT.stations) || []) shapes.push({ type: 'circle', cx: s.px, cz: s.pz, r: 0, m: 20, b: [s.px - 20, s.px + 20, s.pz - 20, s.pz + 20] });
  const nstrips = [...strips(natural), ...strips(stamped, GLADE.stampStrip)], out = [], reg = [0, 0], S = LINESIDE;
  // every run-line and rail segment in a 32 m grid, so a candidate tests only the segments near it (the plain loop over every line cost ~0.5 s)
  const G = new Map(), GC = 32, segs = [];
  const addPoly = (pts, extra) => { for (let i = 0; i + 1 < pts.length; i++) segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], extra]); };
  for (const ln of allLines) addPoly(ln, 0);
  for (const rl of L.RAILS) addPoly(rl.pts, 1); // a rail keeps trees 12 m off: lineClear - 1 + 1 m of its own
  segs.forEach((g, n) => {
    const pad = S.lineClear + 2, i0 = Math.floor((Math.min(g[0], g[2]) - pad) / GC), i1 = Math.floor((Math.max(g[0], g[2]) + pad) / GC);
    const j0 = Math.floor((Math.min(g[1], g[3]) - pad) / GC), j1 = Math.floor((Math.max(g[1], g[3]) + pad) / GC);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i * 100003 + j; (G.get(k) || G.set(k, []).get(k)).push(n); }
  });
  const nearSeg = (px, pz) => {
    const ids = G.get(Math.floor(px / GC) * 100003 + Math.floor(pz / GC)); if (!ids) return Infinity;
    let best = Infinity;
    for (const n of ids) {
      const [ax, az, bx, bz, rail] = segs[n], vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)), d = Math.hypot(px - ax - vx * t, pz - az - vz * t) + (rail ? 1 : 0);
      if (d < best) best = d;
    }
    return best;
  };
  const free = (px, pz) => {
    if (pz < S.pz[0] || pz > S.pz[1]) return false;
    regionAt(pz, reg);
    if (px < reg[0] + S.edge || px > reg[1] - S.edge) return false;
    if (nearSeg(px, pz) < S.lineClear) return false; // every run line (13 m) and every rail (12 m: rails are entered with +1 m below)
    for (const s of shapes) if (px > s.b[0] - 10 && px < s.b[1] + 10 && pz > s.b[2] - 10 && pz < s.b[3] + 10 && dist(s, px, pz) < s.m + 2) return false;
    for (const s of nstrips) if (stripDist(s, px, pz) < s.m) return false;
    // every kicker's run-in and flight corridor (25 m before its centre to 60 m after, 12 m either side) and every rail by 12 m: the trees never sit
    // where a jump lands or a kicker feeds a rail
    for (const k of L.KICKERS) {
      const dx = px - k.c[0], dz = pz - k.c[1]; if (Math.abs(dx) > 80 || Math.abs(dz) > 80) continue;
      const a = (k.rot * Math.PI) / 180, v = dx * Math.sin(a) + dz * Math.cos(a), u = dx * Math.cos(a) - dz * Math.sin(a);
      if (v > -25 && v < 60 && Math.abs(u) < (k.W || 6) / 2 + 12) return false;
    }
    for (const t of avoid) if (Math.abs(t.pz - pz) < S.spacing && Math.hypot(t.px - px, t.pz - pz) < S.spacing) return false;
    for (const t of out) if (Math.abs(t.pz - pz) < S.spacing && Math.hypot(t.px - px, t.pz - pz) < S.spacing) return false;
    return true;
  };
  const r = rng(hash('GLACIER-LINESIDE'));
  // walk the main line; every `every` m a stand on one side (alternating, with a chance of both)
  let acc = 0, side = 1;
  for (let i = 0; i + 1 < main.length && out.length < S.max; i++) {
    const [ax, az] = main[i], [bx, bz] = main[i + 1], seg = Math.hypot(bx - ax, bz - az) || 1;
    acc += seg;
    if (acc < S.every) continue;
    acc = 0; side = -side;
    const tx = (bx - ax) / seg, tz = (bz - az) / seg; // travel; right of travel is (tz, -tx)... use both signs
    for (const sd of r() < 0.3 ? [side, -side] : [side]) {
      const off = S.off[0] + r() * (S.off[1] - S.off[0]), cx = bx + tz * off * sd, cz = bz - tx * off * sd;
      const want = S.clump[0] + Math.floor(r() * (S.clump[1] - S.clump[0] + 1)), birchy = r() < 0.3;
      for (let k = 0, n = 0; n < want && k < want * 10 && out.length < S.max; k++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S.r, px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
        if (!free(px, pz)) continue;
        const kind = r() < (birchy ? 0.6 : S.birch * 0.5) ? 'birch' : 'fir';
        out.push({ px: +px.toFixed(2), pz: +pz.toFixed(2), kind, scale: +(S.scale[0] + r() * (S.scale[1] - S.scale[0])).toFixed(2), rot: +(r() * Math.PI * 2).toFixed(3), zone: 'LINESIDE', solid: true, approx: true });
        n++;
      }
    }
  }
  return out;
}
