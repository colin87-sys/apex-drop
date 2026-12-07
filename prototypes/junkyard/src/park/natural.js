// S4 (backcountry flow): the natural hits of the real terrain (layout/glacier/data/natural.real.js, found by tools/glacier/natural-hits.mjs) and the backcountry bitmap. Pure, allocation-free
// queries, driven by `PARAMS.play.natural` (null on map 1: every function answers "none").
//   naturalAt(x, z, heading, out, back = 0)  the hit whose lip line the heading ray crosses within `back` m behind to the data's `ahead` m ahead, travelling within `ang` of the hit's `rot`; fills and returns `out`
//                                            ({ id, kind, size, dist, rec }) or returns null.
//   isBackcountry(x, z)                      no placed feature within `clear` m (a bitmap on an 8 m grid)
import { PARAMS, KICKERS, MESH_SURFACES, POLES, LIFT } from './layout.js';
import { RAIL_PATHS } from './rails.js';

export const NAT = PARAMS?.play?.natural || null;
export const NAT_BY_ID = NAT ? Object.fromEntries(NAT.list.map((r) => [r.id, r])) : {};
export const NAT_IDS = new Set(NAT ? NAT.list.map((r) => r.id) : []);
/** What a natural air is called on the score line (sim/score.js). */
export const NAT_NAME = { cornice: 'CORNICE DROP', drop: 'CORNICE DROP', windlip: 'WIND LIP', roller: 'NATURAL HIT', sidehit: 'SIDE HIT', pillow: 'PILLOW POP', whoop: 'ROLLER', ledge: 'LEDGE DROP' };

const CELL = 8;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let GRID = null; // { x0, z0, nx, nz, cells: Int32Array offsets, items: Int32Array }, segments binned on the 8 m grid, dilated by the query reach
const SEGS = []; // flat: ax, az, bx, bz, rec index, rot (rad)
function build() {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  NAT.list.forEach((r, ri) => {
    const rot = (r.rot * Math.PI) / 180;
    const lip = r.lip.length > 1 ? r.lip : [[r.lip[0][0] - 2 * Math.cos(rot), r.lip[0][1] + 2 * Math.sin(rot)], [r.lip[0][0] + 2 * Math.cos(rot), r.lip[0][1] - 2 * Math.sin(rot)]];
    for (let i = 0; i + 1 < lip.length; i++) { SEGS.push(lip[i][0], lip[i][1], lip[i + 1][0], lip[i + 1][1], ri, rot); }
    for (const p of lip) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  });
  const reach = NAT.ahead + Math.max(NAT.back, 4) + 2;
  x0 -= reach; z0 -= reach; x1 += reach; z1 += reach;
  const nx = Math.ceil((x1 - x0) / CELL) + 1, nz = Math.ceil((z1 - z0) / CELL) + 1, lists = new Array(nx * nz);
  for (let s = 0; s < SEGS.length; s += 6) {
    const ax = SEGS[s], az = SEGS[s + 1], bx = SEGS[s + 2], bz = SEGS[s + 3];
    const i0 = Math.floor((Math.min(ax, bx) - reach - x0) / CELL), i1 = Math.floor((Math.max(ax, bx) + reach - x0) / CELL);
    const j0 = Math.floor((Math.min(az, bz) - reach - z0) / CELL), j1 = Math.floor((Math.max(az, bz) + reach - z0) / CELL);
    for (let j = Math.max(0, j0); j <= Math.min(nz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) (lists[j * nx + i] ||= []).push(s);
  }
  const off = new Int32Array(nx * nz + 1), items = [];
  for (let c = 0; c < nx * nz; c++) { off[c] = items.length; if (lists[c]) for (const s of lists[c]) items.push(s); }
  off[nx * nz] = items.length;
  GRID = { x0, z0, nx, nz, off, items: Int32Array.from(items) };
}
if (NAT) build();

/** The natural hit whose lip the heading ray from (x, z) crosses between `back` m behind and `ahead` m ahead (default NAT.ahead, 6) (first by distance); null if none. `out` is filled (id, kind, size, dist, rec). */
export function naturalAt(x, z, heading, out, back = 0, ahead = -1) {
  if (!NAT) return null;
  if (ahead < 0) ahead = NAT.ahead;
  const G = GRID, i = Math.floor((x - G.x0) / CELL), j = Math.floor((z - G.z0) / CELL);
  if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) return null;
  const dx = Math.sin(heading), dz = Math.cos(heading), ext = NAT.ext;
  let best = -1, bt = 1e9;
  const c = j * G.nx + i;
  for (let k = G.off[c]; k < G.off[c + 1]; k++) {
    const s = G.items[k], ax = SEGS[s], az = SEGS[s + 1], ex = SEGS[s + 2] - ax, ez = SEGS[s + 3] - az, ul = ext / (Math.sqrt(ex * ex + ez * ez) + 1e-9);
    const den = dx * ez - dz * ex;
    if (den > -1e-9 && den < 1e-9) continue;
    const px = ax - x, pz = az - z, t = (px * ez - pz * ex) / den, u = (px * dz - pz * dx) / den;
    if (t < -back || t > ahead || u < -ul || u > 1 + ul) continue;
    if (Math.abs(wrap(heading - SEGS[s + 5])) > NAT.ang) continue;
    if (Math.abs(t) < Math.abs(bt)) { bt = t; best = SEGS[s + 4]; }
  }
  if (best < 0) return null;
  const rec = NAT.list[best];
  out.id = rec.id; out.kind = rec.kind; out.size = rec.size; out.dist = bt; out.rec = rec;
  return out;
}

// ---- the backcountry bitmap ----
let BC = null;
function buildBC() {
  const R = NAT.clear, x0 = -760, z0 = -150, nx = Math.ceil((360 - x0) / CELL), nz = Math.ceil((1760 - z0) / CELL), bits = new Uint8Array(nx * nz).fill(1);
  const stamp = (x, z) => {
    const i0 = Math.floor((x - R - x0) / CELL), i1 = Math.floor((x + R - x0) / CELL), j0 = Math.floor((z - R - z0) / CELL), j1 = Math.floor((z + R - z0) / CELL);
    for (let j = Math.max(0, j0); j <= Math.min(nz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) {
      const cx = x0 + (i + 0.5) * CELL, cz = z0 + (j + 0.5) * CELL;
      if ((cx - x) * (cx - x) + (cz - z) * (cz - z) <= (R + CELL * 0.7) * (R + CELL * 0.7)) bits[j * nx + i] = 0;
    }
  };
  for (const k of KICKERS) { const h = ((k.rot || 0) * Math.PI) / 180, e = k.after || k.H || 0; for (let d = -k.L; d <= e + 1e-6; d += 6) for (let w = -k.W / 2; w <= k.W / 2 + 1e-6; w += 6) stamp(k.c[0] + Math.sin(h) * d + Math.cos(h) * w, k.c[1] + Math.cos(h) * d - Math.sin(h) * w); }
  for (const p of RAIL_PATHS) for (let q = 0; q < p.cum.length; q += 1) stamp(p.pts[q * 3], p.pts[q * 3 + 2]);
  for (const m of MESH_SURFACES || []) for (let x = m.x0; x <= m.x1 + 1e-6; x += 6) for (let z = m.z0; z <= m.z1 + 1e-6; z += 6) stamp(x, z);
  for (const p of POLES || []) stamp(p.px, p.pz);
  for (const s of (LIFT && LIFT.stations) || []) stamp(s.px, s.pz);
  BC = { x0, z0, nx, nz, bits };
}
if (NAT && NAT.clear) buildBC();
/** No placed feature within NAT.clear m: the open backcountry (its snow runs faster, PARAMS.play.natural.drag). */
export function isBackcountry(x, z) {
  if (!BC) return false;
  const i = Math.floor((x - BC.x0) / CELL), j = Math.floor((z - BC.z0) / CELL);
  return i >= 0 && j >= 0 && i < BC.nx && j < BC.nz && BC.bits[j * BC.nx + i] === 1;
}
export const _bcGrid = () => BC;
/** S5: the powder LOOK of the open backcountry (render/tilebuild.js, render/effects.js): the snow there is drawn and sprayed as powder. The physics does not use the 'powder' surface (its F 3 and D 2 would slow the rider). */
export const powderLook = (x, z) => isBackcountry(x, z);
