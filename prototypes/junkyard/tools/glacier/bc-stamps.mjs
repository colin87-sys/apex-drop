// S7 dense (backcountry flow): places the invented snow shapes of the Glacier backcountry and writes src/park/layout/glacier/data/stamps.real.js. usage: node tools/glacier/bc-stamps.mjs [--check] [--print]
// Deterministic (seeded). Runs on the BARE terrain (JJ_GLACIER_BC_STAMPS=0 is forced). Method:
//  1. lanes: line V and copies of it shifted in px every 22 m across the open backcountry (the 8 m bitmap of natural.js, 14 m inside the region edge, clear of the south cliff, no trees' business:
//     the glade is planted afterwards around the strips of every hit). Along each lane a slot every 56 to 74 m; the slot tries a kind from its rotating order and takes the first that passes `check`.
//  2. gap fill: every lane of V shifted by -150..150 m (10 m apart) is walked at 1.5 m; an "event" is the first moment a hit (real or stamped) is hittable (naturalAt's rule: lip within 6 m ahead, heading within 65 degrees of its
//     rot, lip line extended 3.5 m); a stretch of more than GAP m between events gets one more stamp at its middle (up to 4 passes).
//  `check` keeps a stamp on open ground only: inside the region by 14 m, on the backcountry bitmap, clear of cliffs (45 degrees facing away) over its footprint and 30 m of landing strip, ground under 38 degrees,
//  a landing that falls at least 13 degrees (mean 15), an approach that falls at least 8, no overlap with another stamp, and (z under 1040) 10 m off line V (the tow lane).
process.env.JJ_MAP = 'glacier';
process.env.JJ_GLACIER_BC_STAMPS = '0';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const { hfAt } = await import('../../src/park/heightfield.js');
const { isBackcountry } = await import('../../src/park/natural.js');
const { regionAt } = await import('../../src/park/layout/glacier/play.js');
const { NATURAL } = await import('../../src/park/layout/glacier/data/natural.real.js');
const { VIDEO_LINE } = await import('../../src/park/layout/glacier/data/videoline.js');
const { isCliff } = await import('./cliff-guard.mjs');
const { shapeOf, frameOf } = await import('../../src/park/layout/glacier/stampShapes.js');
const { signedDistToLine } = await import('../../src/park/layout/glacier/glade.js');
const OUT = new URL('../../src/park/layout/glacier/data/stamps.real.js', import.meta.url);
const DEG = Math.PI / 180, PI = Math.PI;
export const RULE = { gap: 48, gap2: 38, grid: { row: 30, col: 17 }, lanes: [0, -24, 24, -48, 48, -72, 72], seamZ: 1140, seamX: -350, seam: 16, window: { x0: -560, x1: -236, z0: 800, z1: 1250 }, edge: 14, tow: 10, towZ: 1008, landMean: 15, landMin: 11, landMean2: 12.5, landMin2: 10, landNet: 13, approachMean: 8, approach2: 6.5, tint: 49, domeLand: 12, domeLand2: 11, maxSlope: 44, vPoint: 6, gladeMax: 16, wall: 3, sideMax: 14, realBefore: 14, realAfter: 34, realSide: 5, seed: +(process.env.JJ_STAMP_SEED || 41) };
const V = VIDEO_LINE.pts;

function mulberry32(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const re = [0, 0];
const grad = (x, z, e = 4) => [(hfAt(x + e, z) - hfAt(x - e, z)) / (2 * e), (hfAt(x, z + e) - hfAt(x, z - e)) / (2 * e)];
const slopeDeg = (x, z) => { const g = grad(x, z, 2); return Math.atan(Math.hypot(g[0], g[1])) / DEG; };
/** The fall direction (map degrees, heading convention sin/cos) over ~10 m, and the slope there. */
function fallInfo(x, z) {
  let gx = 0, gz = 0;
  for (const [dx, dz] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const g = grad(x + dx, z + dz, 4); gx += g[0]; gz += g[1]; }
  return { rot: Math.atan2(-gx, -gz) / DEG, slope: Math.atan(Math.hypot(gx, gz) / 5) / DEG, gx: gx / 5, gz: gz / 5 };
}
/** Downhill slope (degrees) along heading `r` (radians) at (x, z) over 3 m. */
const alongSlope = (x, z, r) => Math.atan2(hfAt(x - Math.sin(r) * 1.5, z - Math.cos(r) * 1.5) - hfAt(x + Math.sin(r) * 1.5, z + Math.cos(r) * 1.5), 3) / DEG;
const inRegion = (x, z, m) => { regionAt(z, re); return x > re[0] + m && x < re[1] - m; };
const W0 = RULE.window;
const inWindow = (x, z) => x >= W0.x0 && x <= W0.x1 && z >= W0.z0 && z <= W0.z1;

// ---- placed stamps: a hash of 2 m cells over their footprints (+ the strips), to refuse overlaps ----
const occ = new Map();
const ck = (x, z) => Math.floor(x / 2) * 100003 + Math.floor(z / 2);
function footPoints(rec, step = 2) {
  const S = shapeOf(rec), f = frameOf(rec), pts = [], pad = S.pad || 0;
  for (let s = S.s0 - pad; s <= S.s1 + pad + 1e-6; s += step) for (let t = S.t0; t <= S.t1 + 1e-6; t += step) pts.push([rec.c[0] + s * f.fx + t * f.lx, rec.c[1] + s * f.fz + t * f.lz]);
  return pts;
}
const occupied = (pts, owner) => { for (const p of pts) { const o = occ.get(ck(p[0], p[1])); if (o && o !== owner) return true; } return false; };

/** The hits (natural-hit records) of a stamp, with their lip lines. size by height. */
function hitsOf(rec, nextId) {
  const p = rec.p, f = frameOf(rec), out = [];
  const pt = (s, t) => [+(rec.c[0] + s * f.fx + t * f.lx).toFixed(1), +(rec.c[1] + s * f.fz + t * f.lz).toFixed(1)];
  const lipLine = (s, W, curve) => { const n = Math.max(2, Math.round(W / 4)), l = []; for (let i = 0; i <= n; i++) { const t = -W / 2 + (W * i) / n; l.push(pt(s + (curve || 0) * t * t, t)); } return l; };
  const add = (kind, size, s, t, lip, extra = {}) => { const c = pt(s, t); out.push({ id: nextId(), kind, size, c, rot: +rec.rot.toFixed(1), len: +extra.len, lip, stamp: rec.id, grade: 'NOT AVAILABLE', approx: true, invented: true, ...extra.rest }); };
  if (rec.kind === 'windlip' || rec.kind === 'sidehit') { const W = p.W * 0.9; add(rec.kind, p.H >= 1.4 ? 'L' : 'M', -0.6, 0, lipLine(-0.6, W, p.curve), { len: p.W, rest: { H: p.H } }); }
  else if (rec.kind === 'ledge') add('drop', 'L', -0.2, 0, lipLine(-0.2, p.W * 0.9, p.curve), { len: p.W, rest: { H: p.D } });
  else if (rec.kind === 'pillow') for (const d of rec.p.domes) add('pillow', d.H >= 0.9 ? 'M' : 'S', d.s - 0.7, d.t, [pt(d.s - 0.7, d.t - 0.8 * d.b), pt(d.s - 0.7, d.t), pt(d.s - 0.7, d.t + 0.8 * d.b)], { len: 2 * d.b, rest: { H: d.H } });
  else if (rec.kind === 'whoops') for (let k = 0; k < p.n; k++) { const s = (k + 0.5) * p.lam - 0.9; add('whoop', 'S', s, 0, lipLine(s, p.W * 0.8, p.curve), { len: p.W, rest: { H: p.A } }); }
  return out;
}

let LEVEL = 0; // 1: the second gap-fill rounds take a landing that falls 12.5 degrees on average (not the 15 of the first ones)
/** A real natural hit's take-off and landing strip (16 m before its lip to 24 m after, its length plus 6 m each side): an invented shape keeps off it (the real hits' own airs, N3 and N4, stay as measured). */
const REAL = NATURAL.map((n) => { const r = n.rot * DEG, a = n.lip[0], b = n.lip[n.lip.length - 1], mid = n.lip[n.lip.length >> 1]; return { mx: mid[0], mz: mid[1], fx: Math.sin(r), fz: Math.cos(r), hw: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + RULE.realSide }; });
const onRealStrip = (x, z) => { for (const q of REAL) { const dx = x - q.mx, dz = z - q.mz; if (dx > 45 || dx < -45 || dz > 45 || dz < -45) continue; const al = dx * q.fx + dz * q.fz, la = dx * q.fz - dz * q.fx; if (al > -RULE.realBefore && al < RULE.realAfter && Math.abs(la) < q.hw) return true; } return false; };
/** Is a proposed stamp acceptable? Returns null or a reason string. */
export function check(rec, owner = rec.id) {
  const S = shapeOf(rec), f = frameOf(rec), r = rec.rot * DEG, pad = S.pad || 0;
  const foot = footPoints(rec, 1.5);
  for (const [x, z] of foot) {
    if (!inWindow(x, z)) return 'window';
    if (onRealStrip(x, z)) return 'real hit';
    if (!inRegion(x, z, RULE.edge)) return 'region';
    if (!isBackcountry(x, z)) return 'features';
    if (slopeDeg(x, z) > RULE.maxSlope) return 'steep';
    if (z < RULE.towZ && Math.abs(signedDistToLine(V, x, z)) < RULE.tow) return 'tow lane';
    if (z > RULE.seamZ && x > RULE.seamX && Math.abs(signedDistToLine(V, x, z)) < RULE.seam) return 'seam'; // the seam to the park (LR17): line V's last stretch keeps the real hits only
    for (const q of V) if (Math.abs(q[0] - x) < RULE.vPoint && Math.abs(q[1] - z) < RULE.vPoint && Math.hypot(q[0] - x, q[1] - z) < RULE.vPoint) return 'line V point'; // the tests stand a rider on the video's own points (sled SL1: the cornice face at point 8 is STEEP, not CLOSE)
  }
  if (occupied(foot, owner)) return 'overlap';
  // the built surface (terrain plus the shape) never steeper than RULE.tint over the footprint: the snow shader tints a face over 43 degrees as rock (look.js), which a snow lip must not show
  {
    const g = (x, z) => { const dx = x - rec.c[0], dz = z - rec.c[1], ss = dx * f.fx + dz * f.fz, tt = dx * f.lx + dz * f.lz; return hfAt(x, z) + S.h(ss, tt); };
    for (const [x, z] of foot) {
      const gx = (g(x + 0.5, z) - g(x - 0.5, z)) / 1, gz = (g(x, z + 0.5) - g(x, z - 0.5)) / 1;
      const sd = Math.atan(Math.hypot(gx, gz)) / DEG;
      if (sd > RULE.tint && sd > slopeDeg(x, z) + 2) return 'rock tint'; // (ground that is already over it is not ours)
    }
  }
  // the strip: the take-off run (14 m before) and the landing run (30 m after the footprint)
  const W = (S.t1 - S.t0) / 2;
  for (let s = S.s0 - 14; s <= S.s1 + 30; s += 3) for (let t = -W - 2; t <= W + 2; t += 4) {
    const x = rec.c[0] + s * f.fx + t * f.lx, z = rec.c[1] + s * f.fz + t * f.lz;
    if (!inRegion(x, z, 8) || isCliff(x, z) || slopeDeg(x, z) > 50) return 'strip';
    if (s > S.s1 - 2 && s < S.s1 + 14 && Math.abs(t) < W - 1 && !isBackcountry(x, z)) return 'strip features';
    if (z < RULE.towZ && Math.abs(signedDistToLine(V, x, z)) < RULE.tow) return 'tow lane';
    if (z > RULE.seamZ && x > RULE.seamX && Math.abs(signedDistToLine(V, x, z)) < RULE.seam) return 'seam'; // the seam to the park (LR17): line V's last stretch keeps the real hits only
  }
  // the ground: the approach must fall, the landing must fall (mean and minimum, along the heading, at the centre and a third of the width to each side)
  const tt = [0, -W / 2, W / 2];
  for (const t of tt) {
    let n = 0, sum = 0, mn = 99;
    const sa = rec.kind === 'whoops' ? 0 : S.s1 - 1.5; // the landing run starts where the shape ends (a whoop field: all along it)
    const sb = rec.kind === 'whoops' ? S.s1 + 8 : S.s1 + 10;
    for (let s = sa; s <= sb; s += 2) { const sl = alongSlope(rec.c[0] + s * f.fx + t * f.lx, rec.c[1] + s * f.fz + t * f.lz, r); sum += sl; n++; mn = Math.min(mn, sl); }
    if (sum / n < (LEVEL ? RULE.landMean2 : RULE.landMean) || mn < (LEVEL ? RULE.landMin2 : RULE.landMin)) return 'landing slope';
    let a = 0, an = 0;
    for (let s = Math.max(S.s0 - 12, -16); s <= -1; s += 2) { a += alongSlope(rec.c[0] + s * f.fx + t * f.lx, rec.c[1] + s * f.fz + t * f.lz, r); an++; }
    if (an && a / an < (LEVEL ? RULE.approach2 : RULE.approachMean)) return 'approach';
  }
  // a pillow stack: every dome's own landing (the terrain 1.5 to 12 m below it) falls too, not just the foot of the stack
  if (rec.kind === 'pillow') for (const d of rec.p.domes) {
    let sum = 0, n = 0;
    for (let q = d.s + 1.5; q <= d.s + 12; q += 1.5) { sum += alongSlope(rec.c[0] + q * f.fx + d.t * f.lx, rec.c[1] + q * f.fz + d.t * f.lz, r); n++; }
    if (sum / n < (LEVEL ? RULE.domeLand2 : RULE.domeLand)) return 'dome landing';
  }
  // the surface (terrain plus the stamp) along the centre line past the lip: no flat landing: every 3 m window from the lip to the end of the shape falls >= 13 degrees... except inside a pillow stack or a whoop field
  if (rec.kind === 'windlip' || rec.kind === 'sidehit' || rec.kind === 'ledge') {
    for (let s = Math.max(1.0, 0.4 * S.s1); s <= S.s1 + 8; s += 1) {
      const y = (q) => hfAt(rec.c[0] + q * f.fx, rec.c[1] + q * f.fz) + S.h(q, 0);
      const sl = Math.atan2(y(s - 1.5) - y(s + 1.5), 3) / DEG;
      if (sl < (rec.kind === 'ledge' ? 13 : 9)) return 'surface flat';
    }
  }
  return null;
}
const commit = (rec) => { for (const p of footPoints(rec, 1.5)) occ.set(ck(p[0], p[1]), rec.id); };

// ---- proposals ----
const R = mulberry32(RULE.seed);
const rn = (a, b) => a + (b - a) * R();
export function propose(kind, x, z) {
  const fi = fallInfo(x, z);
  if (fi.slope < (LEVEL ? 8 : 9)) return null;
  const base = { c: [+x.toFixed(1), +z.toFixed(1)], rot: +(fi.rot + rn(-6, 6)).toFixed(1) };
  switch (kind) {
    case 'windlip': return { ...base, kind, p: { W: +rn(8, 14).toFixed(1), H: +rn(1.0, 1.8).toFixed(2), ang: +rn(20, 28).toFixed(1), fall: +rn(7, 10).toFixed(1), fade: 2.5, curve: +rn(-0.025, 0.025).toFixed(4) } };
    case 'ledge': return { ...base, kind, p: { W: +rn(7, 12).toFixed(1), D: +rn(1.5, 2.8).toFixed(2), L: +rn(13, 17).toFixed(1), face: +rn(1.8, 2.2).toFixed(2), fade: 2.5, curve: +rn(-0.02, 0.02).toFixed(4) } };
    case 'sidehit': {
      // a wall: the ground rises across the fall line; the bank leans into it, its heading turned 28 to 38 degrees to the valley side
      const r = fi.rot * DEG, lx = Math.cos(r), lz = -Math.sin(r), h0 = hfAt(x, z), up = Math.atan2(hfAt(x + lx * 8, z + lz * 8) - h0, 8) / DEG, dn = Math.atan2(hfAt(x - lx * 8, z - lz * 8) - h0, 8) / DEG;
      if (Math.max(up, dn) < RULE.wall) return null; // a wall: the ground rises across the fall line on one side (the cross slope measured from the centre; the fall line itself has none)
      const side = up > dn ? 1 : -1;
      return { ...base, kind, rot: +(fi.rot - side * rn(26, 36)).toFixed(1), p: { W: +rn(6, 10).toFixed(1), H: +rn(1.2, 2.0).toFixed(2), ang: +rn(27, 31).toFixed(1), fall: +rn(5, 7).toFixed(1), fade: 2.2, curve: +(side * rn(0.01, 0.03)).toFixed(4), wedge: +(side * rn(0.5, 0.9)).toFixed(2) } };
    }
    case 'pillow': {
      const n = 3 + Math.floor(R() * 4), sp = rn(7, 10), domes = [];
      for (let k = 0; k < n; k++) { const a = rn(1.8, 3.1); domes.push({ s: +(k * sp + rn(-0.8, 0.8)).toFixed(1), t: +((k % 2 ? 1 : -1) * rn(0.4, 2.4)).toFixed(1), a: +a.toFixed(2), a2: +(a * 0.7).toFixed(2), b: +rn(1.6, 3.0).toFixed(2), H: +rn(0.6, 1.4).toFixed(2) }); }
      return { ...base, kind, p: { domes } };
    }
    case 'whoops': return { ...base, kind, p: { W: +rn(11, 16).toFixed(1), A: +rn(0.45, 0.8).toFixed(2), lam: +rn(7.5, 9).toFixed(1), n: 4 + Math.floor(R() * 3), fade: 3, curve: +rn(-0.01, 0.01).toFixed(4) } };
  }
  return null;
}

const REJ = {};
const inGlade = (x, z) => x > -470 && x < -330 && z > 1005 && z < 1110; // the S5 tree island BC-GLADE: the trees give way to the stamps' strips, so the stamps there are capped (G1 wants 100 trees or more)
const STAMPS = [], ALL_HITS = [...NATURAL];
let hid = 0, sid = 0;
function tryPlace(kind, x, z) {
  const rec = propose(kind, x, z);
  if (!rec) return false;
  rec.id = 'ST' + String(sid + 1).padStart(3, '0');
  const why = check(rec) || (inGlade(rec.c[0], rec.c[1]) && STAMPS.filter((q) => inGlade(q.c[0], q.c[1])).length >= RULE.gladeMax ? 'glade full' : null);
  if (why) { REJ[kind + ':' + why] = (REJ[kind + ':' + why] || 0) + 1; return false; }
  sid++;
  const hits = hitsOf(rec, () => 'SH' + String(++hid).padStart(3, '0'));
  rec.hits = hits;
  commit(rec); STAMPS.push(rec); ALL_HITS.push(...hits);
  return true;
}

// ---- lanes ----
const lanePts = (off) => V.map((p) => [p[0] + off, p[1]]);
function lanePoint(pts, dist) { // point at arc length
  let a = 0;
  for (let i = 0; i + 1 < pts.length; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (a + l >= dist) { const t = (dist - a) / l; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; } a += l; }
  return null;
}
const ORDER = ['windlip', 'pillow', 'whoops', 'sidehit', 'pillow', 'ledge', 'windlip', 'whoops', 'pillow', 'windlip'];
const FALLBACK = ['windlip', 'pillow', 'sidehit', 'whoops', 'ledge'];
const GLADE_BOX = [-480, -320, 1000, 1200];

/** Line V itself first: along it (and the shifted lanes in `RULE.lanes`) a lip every 54 to 66 m, the big kinds first (a windlip, a ledge, a side hit; the pillow stacks and whoops fill in). */
function pass0() {
  for (const off of RULE.lanes) {
    const pts = lanePts(off); let d = 0;
    for (let i = 0; i + 1 < pts.length; i++) if (pts[i + 1][1] < W0.z0 - 10) d += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    d += rn(0, 20);
    for (let slot = 0; d < 700; slot++, d += rn(54, 66)) {
      const p0 = lanePoint(pts, d); if (!p0) break; if (p0[1] > W0.z1) break; if (p0[1] < W0.z0) continue;
      const first = ['windlip', 'whoops', 'sidehit', 'pillow', 'ledge', 'windlip', 'whoops', 'pillow'][(slot + (RULE.lanes.indexOf(off) * 3)) % 8];
      for (const kind of [first, 'windlip', 'pillow', 'whoops', 'sidehit', 'ledge']) {
        let placed = false;
        for (const [dx, dz] of [[0, 0], [rn(-3, 3), rn(-6, 6)], [rn(-4, 4), rn(-12, 12)], [rn(-4, 4), rn(10, 22)], [rn(-4, 4), rn(-22, -10)]]) { if (tryPlace(kind, p0[0] + dx, p0[1] + dz)) { placed = true; break; } }
        if (placed) break;
      }
    }
  }
}
/** Side hits on the walls: every spot of an 8 m lattice where the ground rises across the fall line, at least 38 m from another side hit, at most `RULE.sideMax`. */
function passSide() {
  const placed = [];
  for (let z = W0.z0; z < W0.z1; z += 8) for (let x = W0.x0; x < W0.x1; x += 8) {
    if (placed.length >= RULE.sideMax) return;
    const px = x + rn(-3, 3), pz = z + rn(-3, 3);
    if (placed.some((q) => Math.hypot(q[0] - px, q[1] - pz) < 38)) continue;
    if (tryPlace('sidehit', px, pz)) placed.push([px, pz]);
  }
}
function pass1() {
  // a staggered grid: rows every `row` m down the slope, a slot every `col` m across, every other row shifted by half a slot; the slot tries a kind from a rotating order
  const { row, col } = RULE.grid;
  let n = 0;
  for (let r = 0, z = W0.z0 + 6; z < W0.z1 - 10; r++, z += row) {
    for (let x = W0.x0 + (r % 2 ? col / 2 : 0), c = 0; x < W0.x1; x += col, c++, n++) {
      const x0 = x + rn(-4, 4), z0 = z + rn(-7, 7);
      if (!inRegion(x0, z0, RULE.edge) || !isBackcountry(x0, z0)) continue;
      const first = ORDER[(r * 3 + c * 7 + (R() * 3 | 0)) % ORDER.length];
      const kinds = [first, ...FALLBACK.filter((k) => k !== first)];
      let placed = false;
      for (const kind of kinds) {
        if (kind === 'ledge' && !(x0 > GLADE_BOX[0] && x0 < GLADE_BOX[1] && z0 > GLADE_BOX[2] && z0 < GLADE_BOX[3]) && R() < 0.8) continue; // drops in and below the glade
        for (const [dx, dz] of [[0, 0], [rn(-3, 3), rn(-6, 6)], [rn(-5, 5), rn(-10, 10)]]) { if (tryPlace(kind, x0 + dx, z0 + dz)) { placed = true; break; } }
        if (placed) break;
      }
    }
  }
}

// ---- the gap fill: walk shifted copies of V and look for stretches of more than GAP m without a hittable hit ----
const hitSegs = () => { const o = []; for (const h of ALL_HITS) { const rot = h.rot * DEG, lip = h.lip.length > 1 ? h.lip : [[h.lip[0][0] - 2 * Math.cos(rot), h.lip[0][1] + 2 * Math.sin(rot)], [h.lip[0][0] + 2 * Math.cos(rot), h.lip[0][1] - 2 * Math.sin(rot)]]; for (let i = 0; i + 1 < lip.length; i++) o.push([lip[i][0], lip[i][1], lip[i + 1][0], lip[i + 1][1], rot, h.id]); } return o; };
/** The id of the hit hittable from (x, z) travelling at `heading` (naturalAt's rule: 0..6 m ahead, 65 degrees, lips extended 3.5 m), else null. */
function hittable(segs, x, z, heading) {
  const dx = Math.sin(heading), dz = Math.cos(heading);
  for (const s of segs) {
    if (Math.abs(s[0] - x) > 30 || Math.abs(s[1] - z) > 30) continue;
    const ex = s[2] - s[0], ez = s[3] - s[1], ul = 3.5 / (Math.hypot(ex, ez) + 1e-9), den = dx * ez - dz * ex;
    if (den > -1e-9 && den < 1e-9) continue;
    const px = s[0] - x, pz = s[1] - z, t = (px * ez - pz * ex) / den, u = (px * dz - pz * dx) / den;
    if (t < 0 || t > 6 || u < -ul || u > 1 + ul) continue;
    if (Math.abs(wrap(heading - s[4])) > 65 * DEG) continue;
    return s[5];
  }
  return null;
}
export function laneGaps(off, segs, z0 = W0.z0, z1 = W0.z1) {
  const pts = lanePts(off), gaps = [];
  let last = null, run = null, id0 = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), hd = Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    for (let d = 0; d < len; d += 1.5) {
      const x = pts[i][0] + Math.sin(hd) * d, z = pts[i][1] + Math.cos(hd) * d;
      const ok = z >= z0 && z <= z1 && inRegion(x, z, RULE.edge) && isBackcountry(x, z);
      if (!ok) { if (run) { gaps.push(run); run = null; } last = null; id0 = null; continue; }
      if (!run) run = { start: [x, z], n: 0, ev: [] , segs: 0 };
      const id = hittable(segs, x, z, hd);
      if (id && id !== id0) { id0 = id; run.ev.push([x, z]); } else if (!id) id0 = null;
    }
  }
  if (run) gaps.push(run);
  return gaps; // each run: { start, ev: [[x, z]...] (event points) } ; the caller derives stretches
}
function pass2(maxPass = 5, GAP = RULE.gap) {
  for (let pass = 0; pass < maxPass; pass++) {
    const segs = hitSegs();
    let added = 0;
    for (let off = -150; off <= 150; off += 10) {
      const pts = lanePts(off);
      // walk and collect valid samples with events
      const samples = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), hd = Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        for (let d = 0; d < len; d += 1.5) { const x = pts[i][0] + Math.sin(hd) * d, z = pts[i][1] + Math.cos(hd) * d; samples.push([x, z, hd]); }
      }
      let prevEv = null, streak = 0, id0 = null, startIdx = -1;
      for (let i = 0; i < samples.length; i++) {
        const [x, z, hd] = samples[i];
        const ok = z >= W0.z0 + 10 && z <= W0.z1 - 10 && inRegion(x, z, RULE.edge) && isBackcountry(x, z) && slopeDeg(x, z) > 8;
        if (!ok) { streak = 0; startIdx = -1; id0 = null; continue; }
        if (startIdx < 0) startIdx = i;
        const id = hittable(segs, x, z, hd);
        if (id && id !== id0) { id0 = id; startIdx = i; streak = 0; continue; }
        if (!id) id0 = null;
        streak = (i - startIdx) * 1.5;
        if (streak > GAP) {
          // the middle of the stretch
          const order = FALLBACK.filter((k) => k !== 'ledge');
          let placed = false;
          for (const off of [0, -8, 8, -16, 16]) {
          const mid = samples[Math.max(0, Math.min(samples.length - 1, Math.floor((startIdx + i) / 2) + off))];
          for (const kind of [order[Math.floor(R() * order.length)], ...order]) {
            for (const [dx, dz] of [[0, 0], [rn(-5, 5), rn(-8, 8)], [rn(-7, 7), rn(-12, 12)], [rn(-5, 5), rn(4, 14)], [rn(-5, 5), rn(-14, -4)], [rn(-8, 8), rn(10, 26)], [rn(-8, 8), rn(-26, -10)], [rn(-10, 10), rn(-30, 30)]]) { if (tryPlace(kind, mid[0] + dx, mid[1] + dz)) { placed = true; break; } }
            if (placed) break;
          }
          if (placed) break;
          }
          if (placed) { added++; segs.length = 0; for (const s of hitSegs()) segs.push(s); }
          startIdx = i; streak = 0; id0 = null; // move on either way
        }
      }
    }
    console.log(`gap fill pass ${pass}: +${added}`);
    if (!added) break;
  }
}

/** Longest stretch (m) without a hittable hit along each lane (V shifted by off), z in [z0, z1], valid ground only. */
export function staticGaps(z0 = 976, z1 = 1170, offs = [-100, -75, -50, -25, 0, 25, 50, 75, 100]) {
  const segs = hitSegs(), out = [];
  for (const off of offs) {
    const pts = lanePts(off); let worst = 0, start = null, id0 = null, from = null, wAt = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), hd = Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      for (let d = 0; d < len; d += 1.5) {
        const x = pts[i][0] + Math.sin(hd) * d, z = pts[i][1] + Math.cos(hd) * d;
        if (z < z0 || z > z1) continue;
        if (!inRegion(x, z, RULE.edge) || !isBackcountry(x, z)) { start = null; continue; }
        if (start === null) { start = [x, z]; from = 0; }
        const id = hittable(segs, x, z, hd);
        const ds = Math.hypot(x - start[0], z - start[1]);
        if (id && id !== id0) { id0 = id; if (ds > worst) { worst = ds; wAt = [Math.round(start[0]), Math.round(start[1]), Math.round(x), Math.round(z)]; } start = [x, z]; } else if (!id) id0 = null;
        else {}
        if (ds > worst) { worst = ds; wAt = [Math.round(start[0]), Math.round(start[1]), Math.round(x), Math.round(z)]; }
      }
    }
    out.push([off, Math.round(worst), wAt]);
  }
  return out;
}
export function build() {
  pass0(); passSide(); pass1(); const n1 = STAMPS.length;
  pass2(); LEVEL = 1; pass2(); pass2(4, RULE.gap2); LEVEL = 0;
  return { STAMPS, n1 };
}
function summary() {
  const k = {}, h = {};
  for (const s of STAMPS) { k[s.kind] = (k[s.kind] || 0) + 1; for (const q of s.hits) h[q.kind] = (h[q.kind] || 0) + 1; }
  return { stamps: STAMPS.length, kinds: k, hits: STAMPS.reduce((a, s) => a + s.hits.length, 0), hitKinds: h };
}

if (process.argv[1] && process.argv[1].endsWith('bc-stamps.mjs')) {
  const { n1 } = build();
  if (process.argv.includes('--why')) console.log(JSON.stringify(REJ, null, 1));
  console.log('static longest stretch (m) on V shifted:', JSON.stringify(staticGaps()));
  console.log('pass 1:', n1, 'stamps; total', JSON.stringify(summary()));
  const num = (v) => (typeof v === 'number' ? +v : v);
  const lines = STAMPS.map((s) => '  ' + JSON.stringify(s));
  const hash = createHash('sha1').update(STAMPS.map((s) => `${s.id}:${s.kind}:${s.c}:${s.rot}`).join('|')).digest('hex');
  const text = `// S7 dense (backcountry flow): the invented snow shapes of the Glacier backcountry. Generated by tools/glacier/bc-stamps.mjs: do not edit. NOT the real map: every record is ours.
// Map frame (px, pz). A stamp: { id, kind, c (the lip, or the first dome), rot (map degrees of travel over it), p (shape parameters, stampShapes.js), hits: [natural-hit records: id, kind, size, c, rot, lip line] }.
// MANIFEST (stampManifestRow): cls NAT, grade NOT AVAILABLE, reason "invented: not in the real map", approx.
export const STAMPS_RULE = ${JSON.stringify(RULE)};
export const STAMPS_HASH = '${hash}';
export const STAMPS = [
${lines.join(',\n')},
];
`;
  if (process.argv.includes('--check')) { console.log(text === (await import('node:fs')).readFileSync(OUT, 'utf8') ? 'stamps.real.js is current' : 'stamps.real.js is STALE'); }
  else { writeFileSync(OUT, text); console.log('wrote', OUT.pathname, text.length, 'bytes'); }
}
