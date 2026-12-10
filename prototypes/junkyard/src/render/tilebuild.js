// Park v2 snow pieces (docs-plan/PLAN-v2.md section 7, "Snow: a three-level tile tree"), built from the height
// function into plain typed arrays. Pure: no three.js, no DOM, so Node tests can time them.
//
//   level 2: a 256 m block on a 16 m grid
//   level 1: a 128 m block on a 4 m grid, cells within 6 m of a feature split to 2 m
//   level 0: a 64 m tile on today's builder: a 1 m grid, cells on shapes split to 0.5 m, smooth snow merged
//            to 2 m and 4 m blocks
//
// Every builder is a generator: it yields after about YIELD_SAMPLES height samples, so the frame loop can
// spread a piece over many frames (tiles.js). Every piece has a skirt: its border vertices repeated SKIRT_DROP
// lower, which hides the cracks between levels with no stitching. Inside a piece the crack-free rules are
// today's: a split cell's edge midpoint sits on the straight edge where the cell across is not split, and on
// the piece's border always (the piece across may not split there).
//
// Attributes: position (world), normal, groom (corduroy and the shape stripes), ao, surface (1 powder).
import { snowAt, featureDistance, groomAt, limitsAt, surfaceAt } from '../park/terrain.js';
import { PARK, TERRAFORM, PARAMS, SURFACE_MAP } from '../park/layout.js';
import { powderLook } from '../park/natural.js';
import { SNOW_LOD } from '../config.js';
import { FOOTPRINTS, distanceTo } from '../park/footprints.js';

export const YIELD_SAMPLES = 400;
export const SKIRT_DROP = 1.5; // level 0 (level 1: 3 m, level 2: 6 m, from LEVELS)
export const LEVELS = [
  { size: 64, step: 1 }, // level 0
  { size: 128, step: 4, split: SNOW_LOD.L1_SPLIT, skirt: 3 }, // level 1: split to 2 m near a feature (budget pass: 2 m, was 6)
  { size: 256, step: 16, skirt: 6 }, // level 2
];
// level-2 blocks off the rideable mountain (the flanks, the valley): a coarser grid and a deeper skirt (step 5
// dresses them)
export const FAR_BLOCK = { step: 32, skirt: 10 };
const SPLIT_ERROR = 0.05; // a level-0 cell near a feature is split when its half-metre points leave it by this (was 2 cm: V2-CHANGES step 4)
const STEEP_QUARTER = !!PARAMS?.steepQuarter; // per map (glacier: kicker sides, pipe walls and cliffs are real 76 to 87 degree faces; map 1 draws today's tiles)
const STEEP_TAN = Math.tan(60 * Math.PI / 180); // D15: a split cell whose half-metre lattice has a step steeper than this is drawn on a quarter-metre grid
const SPLIT_REACH = 4.7; // level 0: only cells within this of a feature are tested
const LOD_ERROR = 0.048; // a 2 m block may differ from the snow by this at its edge midpoints and centre (4 cm drew 110,600 snow triangles on the Three Sisters; the tiles test allows 5)
// budget pass: the flat inside of a levelled pad (the Haul Road, the courts) is not "near a feature" for the 2 m
// and 4 m merges (its own height test still applies); its rims and edges keep the 1 m cells
const PAD_INSIDE = SNOW_LOD.PAD_INSIDE;
const PADS = TERRAFORM.filter((t) => t.kind === 'pad').map((t) => [t.px0 + PAD_INSIDE, t.px1 - PAD_INSIDE, t.pz0 + PAD_INSIDE, t.pz1 - PAD_INSIDE]);
const inPad = (x, z, r) => PADS.some(([a, b, c, d]) => x - r >= a && x + r <= b && z - r >= c && z + r <= d);
const LOD_FEATURE = 3; // 2 m blocks this close to a feature stay at 1 m (4 m blocks: 2 m further)
const LOD_ERROR4 = 0.048;
const LOD1_ERROR = 0.12; // m: level 1 (150 to 520 m away) merges 4 m cells to 8 m where the snow stays this close

// ---- contact shadow and corduroy (today's rules) ----
// Props that stand in the snow and darken it at their foot: boxes, stairs, pipes lying on the snow, and the
// free-standing bonk targets. (Rails stand on posts and kickers are snow, which the crease term handles.)
const CONTACT = FOOTPRINTS.filter((f) => ['container', 'bus', 'funbox', 'dock', 'stairs', 'quarter'].includes(f.kind)
  || (f.kind === 'rail' && /^P\d/.test(f.id)) || (f.kind === 'bonk' && ['B3', 'B4', 'B6'].includes(f.id)));
const AO_REACH = 1.3; // metres of darkening beside a prop
const AO_CONTACT = 0.42; // strength at the wall
const AO_CREASE = 1.6; // crease darkening per metre of local concavity

/** The contact-shadow part: darker at the foot of props. */
function contactAo(px, pz, list = CONTACT) {
  let ao = 1;
  for (const f of list) {
    const d = distanceTo(f, px, pz);
    if (d < AO_REACH) ao = Math.min(ao, 1 - AO_CONTACT * Math.pow(1 - d / AO_REACH, 2));
  }
  return ao;
}

/** Ambient occlusion of the snow at a point: soft contact shadow at the foot of props and in snow creases. */
export function snowAo(px, pz, height) {
  if (featureDistance(px, pz) > 6) return 1;
  let ao = contactAo(px, pz);
  // crease: how far the ring of neighbours sits above the point (zero on a plane, positive in a hollow)
  const h0 = height(px, pz);
  let ring = 0;
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; ring += height(px + Math.cos(a) * 0.9, pz + Math.sin(a) * 0.9); }
  const cav = ring / 8 - h0;
  ao = Math.min(ao, 1 - Math.min(0.32, Math.max(0, cav) * AO_CREASE));
  return ao;
}

const LIM = [0, 0];
/** Corduroy weight: everywhere on the rideable snow, fading out over the last 6 m before the edges. */
export function corduroyAt(px, pz) {
  if (pz < PARK.PZ_MIN - 2 || pz > PARK.PZ_MAX) return 0;
  const [l, r] = limitsAt(pz, LIM);
  const ex = Math.min(1, Math.max(0, Math.min(px - l, r - px) / 6));
  const ez = Math.min(1, Math.max(0, (pz - PARK.PZ_MIN + 2) / 4), Math.max(0, (PARK.PZ_MAX - pz) / 6));
  return 0.7 * ex * ez;
}

// ---- the output ----
// Each piece writes into growable typed buffers taken from a small pool and copied out once at the end, so a
// build makes almost no garbage: the garbage collector's pauses would otherwise land inside the frame budget's
// slices (a pause at 4x CPU slowdown is several milliseconds). A suspended build keeps its buffers; one started
// meanwhile (a prebuild behind a wipe) takes another set.
const POOL = [];
// level-0 vertex ids by quarter-metre lattice point (a 64 m tile is 257 points a side), -1 where none yet
const IDW = 4 * 64 + 1;
const IDS = [];
function takeIds() {
  const t = IDS.pop() || { plain: new Int32Array(IDW * IDW), lin: new Int32Array(IDW * IDW) };
  t.plain.fill(-1); t.lin.fill(-1);
  return t;
}
function takeBuffers() {
  return POOL.pop() || { pos: new Float32Array(3 << 14), nrm: new Float32Array(3 << 14), groom: new Float32Array(1 << 14), ao: new Float32Array(1 << 14), surf: new Float32Array(1 << 14), idx: new Uint32Array(6 << 14) };
}
function grow(a, need) {
  if (need <= a.length) return a;
  const b = new a.constructor(Math.max(need, a.length * 2));
  b.set(a);
  return b;
}
function makeOut() {
  let B = takeBuffers(), nv = 0, ni = 0;
  const N = [0, 0, 0];
  const O = {
    get pos() { return B.pos; }, get nrm() { return B.nrm; }, get groom() { return B.groom; }, get ao() { return B.ao; }, get surf() { return B.surf; },
    get vertices() { return nv; },
    add(px, y, pz, n, g, a, s) {
      if (nv + 1 > B.groom.length) { B.pos = grow(B.pos, (nv + 1) * 6); B.nrm = grow(B.nrm, (nv + 1) * 6); B.groom = grow(B.groom, (nv + 1) * 2); B.ao = grow(B.ao, (nv + 1) * 2); B.surf = grow(B.surf, (nv + 1) * 2); }
      const id = nv++, i3 = id * 3;
      B.pos[i3] = px; B.pos[i3 + 1] = y; B.pos[i3 + 2] = -pz;
      B.nrm[i3] = n[0]; B.nrm[i3 + 1] = n[1]; B.nrm[i3 + 2] = n[2];
      B.groom[id] = g; B.ao[id] = a; B.surf[id] = s;
      return id;
    },
    tri(a, b, c) {
      if (ni + 3 > B.idx.length) B.idx = grow(B.idx, (ni + 3) * 2);
      B.idx[ni++] = a; B.idx[ni++] = b; B.idx[ni++] = c;
    },
    // corners in park order (xa,za), (xb,za), (xb,zb), (xa,zb): wound so the front face points up
    quad(a, b, c, d) { O.tri(a, b, c); O.tri(a, c, d); },
    /** A copy of vertex `id`'s normal (in a shared scratch array). */
    normalOf(id) { N[0] = B.nrm[id * 3]; N[1] = B.nrm[id * 3 + 1]; N[2] = B.nrm[id * 3 + 2]; return N; },
    finish(extra = {}) {
      const out = {
        position: B.pos.slice(0, nv * 3), normal: B.nrm.slice(0, nv * 3), groom: B.groom.slice(0, nv), ao: B.ao.slice(0, nv),
        surface: B.surf.slice(0, nv), index: nv > 65535 ? B.idx.slice(0, ni) : Uint16Array.from(B.idx.subarray(0, ni)), vertices: nv, triangles: ni / 3, ...extra,
      };
      POOL.push(B); B = null;
      return out;
    },
  };
  return O;
}

// a world normal from height differences over 2e (x = px, z = -pz)
function normalFrom(hxm, hxp, hzm, hzp, e, out) {
  const nx = -(hxp - hxm) / (2 * e), nz = (hzp - hzm) / (2 * e);
  const l = Math.hypot(nx, 1, nz);
  out[0] = nx / l; out[1] = 1 / l; out[2] = nz / l;
  return out;
}

/**
 * The skirt: the border's vertices (in order around the piece: uphill edge left to right, then the right edge
 * downhill, and so on) again SKIRT_DROP lower, facing out. A crack shows where one piece's edge is higher than
 * its neighbour's, and then it is seen from the neighbour's side: the higher piece's skirt faces that way.
 */
function addSkirt(O, ring, drop = SKIRT_DROP) {
  const low = ring.map((id) => O.add(O.pos[id * 3], O.pos[id * 3 + 1] - drop, -O.pos[id * 3 + 2], O.normalOf(id), O.groom[id], O.ao[id], O.surf[id]));
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    O.tri(ring[i], low[i], low[j]); O.tri(ring[i], low[j], ring[j]);
  }
}

/** A sampler that counts height samples and asks the caller to yield every YIELD_SAMPLES. */
function counter() {
  // n: work done (a height sample is 1, other per-vertex work adds to it), s: height samples alone
  const c = { n: 0, s: 0, next: YIELD_SAMPLES, h: (px, pz) => { c.n++; c.s++; return snowAt(px, pz); }, due() { if (c.n >= c.next) { c.next = c.n + YIELD_SAMPLES; return true; } return false; } };
  return c;
}

/**
 * Level 1 and level 2: a regular grid of `step` over the piece, plus one ring for normals; level 1 splits cells
 * near features to half the step. Yields; returns the arrays.
 */
export function* buildCoarse(level, x0, z0, { step: stepOver = 0, skirt = LEVELS[level].skirt, size: sizeOver = 0 } = {}) {
  const { split: reach = 0 } = LEVELS[level];
  const size = sizeOver || LEVELS[level].size; // a level-1 quarter (64 m) stands beside level-0 tiles
  const step = stepOver || LEVELS[level].step;
  const C = counter();
  const n = size / step + 1; // vertices per side
  const g = n + 2; // with the ring
  const H = new Float64Array(g * g);
  for (let j = 0; j < g; j++) {
    for (let i = 0; i < g; i++) H[j * g + i] = C.h(x0 + (i - 1) * step, z0 + (j - 1) * step);
    if (C.due()) yield;
  }
  const hAt = (i, j) => H[(j + 1) * g + i + 1];
  // cells to split (level 1, near features)
  const nc = n - 1;
  const split = new Uint8Array(nc * nc);
  if (reach) {
    for (let j = 0; j < nc; j++) {
      for (let i = 0; i < nc; i++) {
        if (featureDistance(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step) < reach + step * 0.71) split[j * nc + i] = 1;
      }
      C.n += nc; // the field lookups, counted toward the next yield like samples
      if (C.due()) yield;
    }
  }
  const isSplit = (i, j) => i >= 0 && j >= 0 && i < nc && j < nc && split[j * nc + i] === 1;
  // level 1: 2 by 2 cells merged into one where the snow is smooth (as level 0 merges 1 m cells): the four
  // cells' inner grid points within LOD1_ERROR of the merged quad, and no split cell next to it. A grid point
  // at the middle of a merged block's edge is moved onto that edge, so the cells beside it do not crack.
  const nb = reach ? nc >> 1 : 0;
  const merged = new Uint8Array(nb * nb);
  for (let bj = 0; bj < nb; bj++) for (let bi = 0; bi < nb; bi++) {
    const i = bi * 2, j = bj * 2;
    let ok = true;
    for (let jj = j - 1; jj <= j + 2 && ok; jj++) for (let ii = i - 1; ii <= i + 2; ii++) if (isSplit(ii, jj)) { ok = false; break; }
    if (!ok) continue;
    const a = hAt(i, j), b = hAt(i + 2, j), c = hAt(i + 2, j + 2), d = hAt(i, j + 2);
    const err = Math.max(Math.abs(hAt(i + 1, j + 1) - (a + c) / 2), Math.abs(hAt(i + 1, j) - (a + b) / 2), Math.abs(hAt(i + 1, j + 2) - (c + d) / 2),
      Math.abs(hAt(i, j + 1) - (a + d) / 2), Math.abs(hAt(i + 2, j + 1) - (b + c) / 2));
    if (err < LOD1_ERROR) merged[bj * nb + bi] = 1;
  }
  if (nb && C.due()) yield;
  const isMerged = (bi, bj) => bi >= 0 && bj >= 0 && bi < nb && bj < nb && merged[bj * nb + bi] === 1;
  const yAt = (i, j) => {
    if (nb && (i & 1) && !(j & 1) && (isMerged(i >> 1, j >> 1) || isMerged(i >> 1, (j >> 1) - 1))) return (hAt(i - 1, j) + hAt(i + 1, j)) / 2;
    if (nb && !(i & 1) && (j & 1) && (isMerged(i >> 1, j >> 1) || isMerged((i >> 1) - 1, j >> 1))) return (hAt(i, j - 1) + hAt(i, j + 1)) / 2;
    return hAt(i, j);
  };
  const O = makeOut();
  const nTmp = [0, 0, 0];
  const grid = new Int32Array(n * n).fill(-1);
  const half = step / 2;
  const meta = (px, pz) => {
    const powder = ((!SURFACE_MAP && surfaceAt(px, pz) === 'powder') || powderLook(px, pz)); // (Three Lines: its surface map is the snow shader's texture, not this attribute)
    return [powder ? 0 : corduroyAt(px, pz), powder ? 1 : 0];
  };
  const gv = (i, j) => {
    let id = grid[j * n + i];
    if (id >= 0) return id;
    const px = x0 + i * step, pz = z0 + j * step;
    normalFrom(hAt(i - 1, j), hAt(i + 1, j), hAt(i, j - 1), hAt(i, j + 1), step, nTmp);
    const [gr, s] = meta(px, pz);
    id = O.add(px, yAt(i, j), pz, nTmp, gr, 1, s);
    grid[j * n + i] = id;
    C.n += 3; // the vertex's own work (surface, corduroy, normal), counted toward the next yield
    return id;
  };
  // a split cell's extra vertices (true heights; or on the straight edge)
  const hv = new Map();
  const extra = (px, pz, lin) => {
    const key = Math.round(px * 4) * 1e6 + Math.round(pz * 4) + (lin ? 0.5 : 0);
    let id = hv.get(key);
    if (id !== undefined) return id;
    let y;
    if (lin) { y = (C.h(lin[0], lin[1]) + C.h(lin[2], lin[3])) / 2; } else y = C.h(px, pz);
    const e = half;
    normalFrom(C.h(px - e, pz), C.h(px + e, pz), C.h(px, pz - e), C.h(px, pz + e), e, nTmp);
    const [gr, s] = meta(px, pz);
    id = O.add(px, y, pz, nTmp, gr, 1, s);
    hv.set(key, id);
    return id;
  };
  for (let j = 0; j < nc; j++) {
    for (let i = 0; i < nc; i++) {
      if (isMerged(i >> 1, j >> 1)) {
        if (!(i & 1) && !(j & 1)) O.quad(gv(i, j), gv(i + 2, j), gv(i + 2, j + 2), gv(i, j + 2));
        continue;
      }
      const A = gv(i, j), B = gv(i + 1, j), Cc = gv(i + 1, j + 1), D = gv(i, j + 1);
      if (!isSplit(i, j)) { O.quad(A, B, Cc, D); continue; }
      const xa = x0 + i * step, za = z0 + j * step, xb = xa + step, zb = za + step, xm = xa + half, zm = za + half;
      const mTop = extra(xm, za, j === 0 || !isSplit(i, j - 1) ? [xa, za, xb, za] : null);
      const mBot = extra(xm, zb, j === nc - 1 || !isSplit(i, j + 1) ? [xa, zb, xb, zb] : null);
      const mL = extra(xa, zm, i === 0 || !isSplit(i - 1, j) ? [xa, za, xa, zb] : null);
      const mR = extra(xb, zm, i === nc - 1 || !isSplit(i + 1, j) ? [xb, za, xb, zb] : null);
      const c = extra(xm, zm, null);
      O.quad(A, mTop, c, mL); O.quad(mTop, B, mR, c); O.quad(c, mR, Cc, mBot); O.quad(mL, c, mBot, D);
    }
    if (C.due()) yield;
  }
  // the border ring, in order: top edge, right edge, bottom edge (back), left edge (back)
  const ring = [];
  // (a border point skipped by merged blocks is still a vertex here: on the straight edge, so no crack)
  for (let i = 0; i < n - 1; i++) ring.push(gv(i, 0));
  for (let j = 0; j < n - 1; j++) ring.push(gv(n - 1, j));
  for (let i = n - 1; i > 0; i--) ring.push(gv(i, n - 1));
  for (let j = n - 1; j > 0; j--) ring.push(gv(0, j));
  yield;
  addSkirt(O, ring, skirt);
  yield;
  return O.finish({ samples: C.s, level, x0, z0, size });
}

/**
 * Level 0: a 64 m tile on today's 1 m builder. One (size + 3)^2 height grid (the tile and a ring), half-metre
 * samples only in cells near a feature, today's 2 m and 4 m merges on smooth snow, contact shadow only near
 * props. Yields; returns the arrays.
 */
export function* buildTile(x0, z0, opts = {}) {
  // opts.wideNormal { e, mix } (PEAK PARK's AAA snow, tables/snow.js; absent everywhere else): see the grid normal below
  const WIDE = opts.wideNormal?.e | 0, WIDE_MIX = opts.wideNormal?.mix ?? 0.7, nWide = [0, 0, 0];
  const size = LEVELS[0].size;
  const C = counter();
  const n = size + 1, g = n + 2;
  const H = new Float64Array(g * g);
  for (let j = 0; j < g; j++) {
    for (let i = 0; i < g; i++) H[j * g + i] = C.h(x0 + i - 1, z0 + j - 1);
    if (C.due()) yield;
  }
  const hAt = (i, j) => H[(j + 1) * g + i + 1];
  // the height at any point: the grid where it has one, else a sample, kept on the half-metre lattice (a typed
  // grid, not a map, so the build makes no garbage)
  const hw = 2 * (n + 4) + 1;
  const halves = new Float64Array(hw * hw).fill(NaN);
  const height = (px, pz) => {
    const i = px - x0, j = pz - z0;
    if (Number.isInteger(i) && Number.isInteger(j) && i >= -1 && j >= -1 && i <= n && j <= n) return H[(j + 1) * g + i + 1];
    const u = (i + 4) * 2, v = (j + 4) * 2;
    if (!Number.isInteger(u) || !Number.isInteger(v) || u < 0 || v < 0 || u >= hw || v >= hw) return C.h(px, pz);
    const k = v * hw + u;
    let y = halves[k];
    if (y !== y) { y = C.h(px, pz); halves[k] = y; }
    return y;
  };
  // the props whose contact shadow can reach into this tile
  const near = CONTACT.filter((f) => distanceTo(f, x0 + size / 2, z0 + size / 2) < size * 0.71 + AO_REACH);
  const nc = n - 1;
  // cell feature distances (from the field, no height samples)
  const fdc = new Float32Array(nc * nc);
  for (let j = 0; j < nc; j++) {
    for (let i = 0; i < nc; i++) fdc[j * nc + i] = featureDistance(x0 + i + 0.5, z0 + j + 0.5);
    C.n += nc >> 1;
    if (C.due()) yield;
  }
  // split cells: near a feature, where the half-metre points leave the 1 m surface
  const split = new Uint8Array(nc * nc);
  for (let j = 0; j < nc; j++) {
    for (let i = 0; i < nc; i++) {
      if (fdc[j * nc + i] >= SPLIT_REACH) continue;
      const xa = x0 + i, za = z0 + j, xb = xa + 1, zb = za + 1, cx = xa + 0.5, cz = za + 0.5;
      const a = hAt(i, j), b = hAt(i + 1, j), c = hAt(i + 1, j + 1), d = hAt(i, j + 1);
      const err = Math.max(
        Math.abs(height(cx, cz) - (a + b + c + d) / 4), Math.abs(height(cx, za) - (a + b) / 2),
        Math.abs(height(cx, zb) - (c + d) / 2), Math.abs(height(xa, cz) - (a + d) / 2), Math.abs(height(xb, cz) - (b + c) / 2));
      if (err > SPLIT_ERROR) split[j * nc + i] = 1;
      if (C.due()) yield;
    }
  }
  const isSplit = (i, j) => i >= 0 && j >= 0 && i < nc && j < nc && split[j * nc + i] === 1;
  // D15, steep faces: a split cell with a step over 60 degrees between two lattice points 0.5 m apart (a kicker's side, a pipe wall, an ice
  // cliff, inside or at the edge of a mesh footprint) is drawn on a quarter-metre grid, so the face stands within 0.25 m (plan) of the real one
  const quad4 = new Uint8Array(nc * nc);
  let nQuad4 = 0;
  for (let j = 0; j < nc; j++) {
    for (let i = 0; i < nc; i++) {
      if (!STEEP_QUARTER || !split[j * nc + i]) continue;
      const xa = x0 + i, za = z0 + j;
      let steep = false;
      for (let v = 0; v <= 2 && !steep; v++) for (let u = 0; u <= 2; u++) {
        const h = height(xa + u * 0.5, za + v * 0.5);
        if ((u < 2 && Math.abs(height(xa + (u + 1) * 0.5, za + v * 0.5) - h) > STEEP_TAN * 0.5) || (v < 2 && Math.abs(height(xa + u * 0.5, za + (v + 1) * 0.5) - h) > STEEP_TAN * 0.5)) { steep = true; break; }
      }
      if (steep) { quad4[j * nc + i] = 1; nQuad4++; }
      if (C.due()) yield;
    }
  }
  const ref = new Uint8Array(4); // D15: the steep cell's half-metre squares drawn on the quarter grid
  // D15: which half-metre squares of the steep cells are drawn on the quarter grid: one with a step over 60 degrees on its own edges, or
  // with a quarter point off its two triangles by more than SPLIT_ERROR
  const W2 = nc * 2, refG = new Uint8Array(nQuad4 ? W2 * W2 : 0);
  const isRef = (gu, gv) => gu >= 0 && gv >= 0 && gu < W2 && gv < W2 && refG[gv * W2 + gu] === 1;
  if (nQuad4) for (let j = 0; j < nc; j++) {
    for (let i = 0; i < nc; i++) {
      if (!quad4[j * nc + i]) continue;
      for (let hv = 0; hv < 2; hv++) for (let hu = 0; hu < 2; hu++) {
        const qa = x0 + i + hu * 0.5, qz = z0 + j + hv * 0.5;
        const h00 = height(qa, qz), h10 = height(qa + 0.5, qz), h11 = height(qa + 0.5, qz + 0.5), h01 = height(qa, qz + 0.5), lim = STEEP_TAN * 0.5;
        let r = Math.abs(h10 - h00) > lim || Math.abs(h11 - h10) > lim || Math.abs(h11 - h01) > lim || Math.abs(h01 - h00) > lim;
        // O.quad's diagonal runs from (0,0) to (1,1)
        for (let b = 0; b <= 2 && !r; b++) for (let a = 0; a <= 2 && !r; a++) {
          if (!(a & 1) && !(b & 1)) continue;
          const fu = a / 2, fv = b / 2;
          const flat = fu >= fv ? h00 + (h10 - h00) * fu + (h11 - h10) * fv : h00 + (h01 - h00) * fv + (h11 - h01) * fu;
          if (Math.abs(height(qa + a * 0.25, qz + b * 0.25) - flat) > SPLIT_ERROR) r = true;
        }
        if (r) refG[(j * 2 + hv) * W2 + i * 2 + hu] = 1;
      }
      if (C.due()) yield;
    }
  }
  const isQuad4 = (i, j) => i >= 0 && j >= 0 && i < nc && j < nc && quad4[j * nc + i] === 1;
  // shape grooming near features only (it reads the shapes); everywhere the corduroy
  const groomNear = (px, pz) => (featureDistance(px, pz) < 8 ? groomAt(px, pz) : 0);
  // 2 m blocks where four 1 m cells add nothing; blocks touching the border ring or a split cell stay fine
  const nb = Math.floor(nc / 2);
  const coarse = new Uint8Array(nb * nb);
  const isCoarse = (bi, bj) => bi >= 0 && bj >= 0 && bi < nb && bj < nb && coarse[bj * nb + bi] === 1;
  for (let bj = 1; bj < nb - 1; bj++) {
    C.n += nb * 2; // the field and grooming lookups of a row, counted toward the next yield
    if (C.due()) yield;
    for (let bi = 1; bi < nb - 1; bi++) {
      const i = bi * 2, j = bj * 2;
      let ok = true;
      for (let jj = j - 1; jj <= j + 2 && ok; jj++) for (let ii = i - 1; ii <= i + 2; ii++) if (isSplit(ii, jj)) { ok = false; break; }
      if (!ok) continue;
      const xm = x0 + i + 1, zm = z0 + j + 1;
      if (featureDistance(xm, zm) < LOD_FEATURE && !inPad(xm, zm, 1)) continue;
      const a = hAt(i, j), b = hAt(i + 2, j), c = hAt(i + 2, j + 2), d = hAt(i, j + 2);
      const err = Math.max(
        Math.abs(hAt(i + 1, j + 1) - (a + c) / 2), Math.abs(hAt(i + 1, j) - (a + b) / 2), Math.abs(hAt(i + 1, j + 2) - (c + d) / 2),
        Math.abs(hAt(i, j + 1) - (a + d) / 2), Math.abs(hAt(i + 2, j + 1) - (b + c) / 2));
      if (err > LOD_ERROR) continue;
      if (Math.max(groomNear(xm, zm), groomNear(xm - 1, zm - 1), groomNear(xm + 1, zm + 1), groomNear(xm - 1, zm + 1), groomNear(xm + 1, zm - 1)) > 0.01) continue;
      coarse[bj * nb + bi] = 1;
    }
  }
  // 4 m blocks of four coarse 2 m blocks, within LOD_ERROR4 of the snow at 25 grid points
  const n4 = Math.floor(nb / 2);
  const coarse4 = new Uint8Array(n4 * n4);
  const isCoarse4 = (ci, cj) => ci >= 0 && cj >= 0 && ci < n4 && cj < n4 && coarse4[cj * n4 + ci] === 1;
  for (let cj = 1; cj < n4 - 1; cj++) for (let ci = 1; ci < n4 - 1; ci++) {
    if (ci === 1) { C.n += n4 * 4; if (C.due()) yield; }
    const bi = ci * 2, bj = cj * 2;
    if (!(isCoarse(bi, bj) && isCoarse(bi + 1, bj) && isCoarse(bi, bj + 1) && isCoarse(bi + 1, bj + 1))) continue;
    const i = bi * 2, j = bj * 2;
    if (featureDistance(x0 + i + 2, z0 + j + 2) < LOD_FEATURE + 2 && !inPad(x0 + i + 2, z0 + j + 2, 2)) continue;
    const a = hAt(i, j), b = hAt(i + 4, j), c = hAt(i + 4, j + 4), d = hAt(i, j + 4);
    let err = 0;
    for (let v = 0; v <= 4 && err <= LOD_ERROR4; v++) for (let u = 0; u <= 4; u++) {
      const fu = u / 4, fv = v / 4;
      const lin = fu >= fv ? a + (b - a) * fu + (c - b) * fv : a + (c - d) * fu + (d - a) * fv;
      err = Math.max(err, Math.abs(hAt(i + u, j + v) - lin));
    }
    if (err <= LOD_ERROR4) coarse4[cj * n4 + ci] = 1;
  }
  if (C.due()) yield;
  // a vertex on a coarse block's edge sits on that edge's line
  const snap = (px, pz) => {
    const ox = px - x0, oz = pz - z0;
    if (ox % 4 !== 0 && oz % 4 === 0) {
      const ci = Math.floor(ox / 4), cj = oz / 4, xa = px - (ox % 4);
      if (isCoarse4(ci, cj) || isCoarse4(ci, cj - 1)) return [xa, pz, xa + 4, pz];
    } else if (ox % 4 === 0 && oz % 4 !== 0) {
      const ci = ox / 4, cj = Math.floor(oz / 4), za = pz - (oz % 4);
      if (isCoarse4(ci, cj) || isCoarse4(ci - 1, cj)) return [px, za, px, za + 4];
    }
    if (ox % 2 === 1 && oz % 2 === 0) {
      const bi = (ox - 1) / 2, bj = oz / 2;
      if (isCoarse(bi, bj) || isCoarse(bi, bj - 1)) return [px - 1, pz, px + 1, pz];
    } else if (ox % 2 === 0 && oz % 2 === 1) {
      const bi = ox / 2, bj = (oz - 1) / 2;
      if (isCoarse(bi, bj) || isCoarse(bi - 1, bj)) return [px, pz - 1, px, pz + 1];
    }
    return null;
  };
  // contact shadow on a grid vertex: the crease from its eight grid neighbours (no new samples)
  const gridAo = (px, pz, i, j) => {
    let ao = contactAo(px, pz, near);
    C.n += 3; // counted toward the next yield
    const h0 = hAt(i, j);
    const ring = (hAt(i - 1, j) + hAt(i + 1, j) + hAt(i, j - 1) + hAt(i, j + 1)) * 0.75
      + (hAt(i - 1, j - 1) + hAt(i + 1, j - 1) + hAt(i - 1, j + 1) + hAt(i + 1, j + 1)) * 0.25;
    const cav = (ring / 4 - h0) * 0.6; // the neighbours are 1 to 1.4 m out, today's ring 0.9 m
    return Math.min(ao, 1 - Math.min(0.32, Math.max(0, cav) * AO_CREASE));
  };
  // contact shadow between grid points: the crease from a ring on the half-metre lattice (four points 1 m out,
  // four 0.71 m out: their mean square radius is 0.75 m^2 against today's 0.81, hence the 1.08)
  const latticeAo = (px, pz) => {
    const ao = contactAo(px, pz, near);
    C.n += 3;
    const h0 = height(px, pz);
    const ring = height(px - 1, pz) + height(px + 1, pz) + height(px, pz - 1) + height(px, pz + 1)
      + height(px - 0.5, pz - 0.5) + height(px + 0.5, pz - 0.5) + height(px - 0.5, pz + 0.5) + height(px + 0.5, pz + 0.5);
    const cav = (ring / 8 - h0) * 1.08;
    return Math.min(ao, 1 - Math.min(0.32, Math.max(0, cav) * AO_CREASE));
  };
  const O = makeOut();
  const nTmp = [0, 0, 0];
  // vertex ids on the quarter-metre lattice, one grid for true heights and one for points on a straight edge
  // (typed and pooled, not a map: a map of 10,000 entries rehashes, and its garbage lands in the build slices)
  const ids = takeIds();
  const idAt = (k, lin) => { const id = (lin ? ids.lin : ids.plain)[k]; return id >= 0 ? id : undefined; };
  const V = (px, pz, lin = null, yOver = NaN) => {
    lin = lin || snap(px, pz);
    const key = Math.round((px - x0) * 4) * IDW + Math.round((pz - z0) * 4);
    let id = idAt(key, lin);
    if (id !== undefined) return id;
    let y;
    if (yOver === yOver) y = yOver; // D15: the midpoint of two drawn vertices (a quarter point on a half-metre edge)
    else if (lin) {
      const ha = height(lin[0], lin[1]), hb = height(lin[2], lin[3]);
      const L = Math.hypot(lin[2] - lin[0], lin[3] - lin[1]) || 1;
      y = ha + (hb - ha) * (Math.hypot(px - lin[0], pz - lin[1]) / L);
    } else y = height(px, pz);
    const fd = featureDistance(px, pz);
    const i = px - x0, j = pz - z0;
    const onGrid = Number.isInteger(i) && Number.isInteger(j);
    // on shapes (a vertex of a split cell, or between grid points) the normal over the half-metre lattice that
    // the split cells are built on (shared with the neighbours, so mostly no new samples; today 0.3 m with four
    // new samples each); elsewhere from the grid
    if (!onGrid || isSplit(i, j) || isSplit(i - 1, j) || isSplit(i, j - 1) || isSplit(i - 1, j - 1)) {
      const e = 0.5;
      normalFrom(height(px - e, pz), height(px + e, pz), height(px, pz - e), height(px, pz + e), e, nTmp);
    } else {
      normalFrom(hAt(i - 1, j), hAt(i + 1, j), hAt(i, j - 1), hAt(i, j + 1), 1, nTmp);
      if (WIDE) {
        // the source ground is low-poly: flat facets some metres across with hard creases, and a 1 m difference shades each one flat. Most of
        // the normal from a difference over +-e m instead (heights are a pure function of the place, so neighbouring tiles agree): the creases
        // become soft folds. Built shapes keep their own normals (the branch above)
        const hw = (a, b) => (a >= -1 && b >= -1 && a <= n && b <= n ? hAt(a, b) : C.h(x0 + a, z0 + b));
        normalFrom(hw(i - WIDE, j), hw(i + WIDE, j), hw(i, j - WIDE), hw(i, j + WIDE), WIDE, nWide);
        const ax = nTmp[0] + (nWide[0] - nTmp[0]) * WIDE_MIX, ay = nTmp[1] + (nWide[1] - nTmp[1]) * WIDE_MIX, az = nTmp[2] + (nWide[2] - nTmp[2]) * WIDE_MIX, al = Math.hypot(ax, ay, az) || 1;
        nTmp[0] = ax / al; nTmp[1] = ay / al; nTmp[2] = az / al;
      }
    }
    const powder = ((!SURFACE_MAP && surfaceAt(px, pz) === 'powder') || powderLook(px, pz)); // (Three Lines: its surface map is the snow shader's texture, not this attribute)
    const gr = powder ? 0 : Math.max(groomNear(px, pz), corduroyAt(px, pz));
    const a = fd <= 6 ? (onGrid ? gridAo(px, pz, i, j) : latticeAo(px, pz)) : 1;
    C.n += 2; // the vertex's own work, counted toward the next yield
    id = O.add(px, y, pz, nTmp, gr, a, powder ? 1 : 0);
    (lin ? ids.lin : ids.plain)[key] = id;
    return id;
  };
  for (let j = 0; j < nc; j++) {
    for (let i = 0; i < nc; i++) {
      const xa = x0 + i, xb = xa + 1, za = z0 + j, zb = za + 1;
      if (isCoarse4(i >> 2, j >> 2) && i < n4 * 4 && j < n4 * 4) {
        if (i % 4 === 0 && j % 4 === 0) O.quad(V(xa, za), V(xa + 4, za), V(xa + 4, za + 4), V(xa, za + 4));
        continue;
      }
      if (isCoarse(i >> 1, j >> 1) && i < nb * 2 && j < nb * 2) {
        if (i % 2 === 0 && j % 2 === 0) O.quad(V(xa, za), V(xa + 2, za), V(xa + 2, za + 2), V(xa, za + 2));
        continue;
      }
      const A = V(xa, za), B = V(xb, za), Cc = V(xb, zb), D = V(xa, zb);
      if (!isSplit(i, j)) { O.quad(A, B, Cc, D); continue; }
      if (quad4[j * nc + i]) {
        // 4 x 4 quarter cells. A point on the cell's border is on the straight line of whatever the cell across draws: the 1 m edge where it is not split
        // (and on the tile's border), the two 0.5 m halves where it is split but not steep, a true height where it is steep too
        const side = (ni, nj) => (!isSplit(ni, nj) ? 1 : isQuad4(ni, nj) ? 0 : 2); // 1: straight 1 m edge, 2: straight halves, 0: true
        const sT = side(i, j - 1), sB = side(i, j + 1), sL = side(i - 1, j), sR = side(i + 1, j);
        const P = (u, v) => {
          const px = xa + u / 4, pz = za + v / 4;
          let st = -1, a0, a1, b0, b1;
          if (v === 0 && u > 0 && u < 4) { st = sT; a0 = xa; a1 = za; b0 = xb; b1 = za; }
          else if (v === 4 && u > 0 && u < 4) { st = sB; a0 = xa; a1 = zb; b0 = xb; b1 = zb; }
          else if (u === 0 && v > 0 && v < 4) { st = sL; a0 = xa; a1 = za; b0 = xa; b1 = zb; }
          else if (u === 4 && v > 0 && v < 4) { st = sR; a0 = xb; a1 = za; b0 = xb; b1 = zb; }
          if (st < 0 || st === 0) return V(px, pz);
          if (st === 1) return V(px, pz, [a0, a1, b0, b1]);
          // straight halves: the midpoint itself is a true vertex; the quarter points lie on a half
          const mid = (a0 === b0 ? v : u) === 2;
          if (mid) return V(px, pz);
          const first = (a0 === b0 ? v : u) < 2;
          const mx = (a0 + b0) / 2, mz = (a1 + b1) / 2;
          return V(px, pz, first ? [a0, a1, mx, mz] : [mx, mz, b0, b1]);
        };
        // the four half-metre squares (refG): a refined one is drawn on the quarter grid, the rest as two triangles. A quarter point on a half-metre
        // edge is a true height only where the squares on both sides are refined; otherwise it lies on the edge's straight line, so there is no crack
        for (let hv = 0; hv < 2; hv++) for (let hu = 0; hu < 2; hu++) ref[hv * 2 + hu] = refG[(j * 2 + hv) * W2 + i * 2 + hu];
        const Pq = (u, v) => {
          if ((u & 1) === (v & 1)) return P(u, v); // a corner of a half-metre square (or a refined square's centre)
          // the point is on a half-metre edge: vertical (u even) or horizontal (v even); the squares on its two sides
          const vert = !(u & 1);
          const gu = i * 2 + (vert ? u / 2 : (u >> 1)), gv = j * 2 + (vert ? (v >> 1) : v / 2);
          const s1 = vert ? isRef(gu - 1, gv) : isRef(gu, gv - 1), s2 = isRef(gu, gv);
          const border = vert ? (u === 0 || u === 4) : (v === 0 || v === 4);
          if (border && (vert ? (u === 0 ? sL : sR) : (v === 0 ? sT : sB)) !== 0) return P(u, v); // the cell across is not steep: its own rule
          if (s1 && s2) return V(xa + u / 4, za + v / 4);
          // on the straight line between the edge's two drawn ends (an end on the cell's border may itself be on a straight 1 m edge)
          const ea = vert ? Pq(u, v - 1) : Pq(u - 1, v), eb = vert ? Pq(u, v + 1) : Pq(u + 1, v);
          const ex = xa + (vert ? u / 4 : (u - 1) / 4), ez = za + (vert ? (v - 1) / 4 : v / 4);
          return V(xa + u / 4, za + v / 4, vert ? [ex, ez, ex, ez + 0.5] : [ex, ez, ex + 0.5, ez], (O.pos[ea * 3 + 1] + O.pos[eb * 3 + 1]) / 2);
        };
        for (let hv = 0; hv < 2; hv++) for (let hu = 0; hu < 2; hu++) {
          const u0 = hu * 2, v0 = hv * 2;
          if (!ref[hv * 2 + hu]) { O.quad(Pq(u0, v0), Pq(u0 + 2, v0), Pq(u0 + 2, v0 + 2), Pq(u0, v0 + 2)); continue; }
          for (let v = v0; v < v0 + 2; v++) for (let u = u0; u < u0 + 2; u++) O.quad(Pq(u, v), Pq(u + 1, v), Pq(u + 1, v + 1), Pq(u, v + 1));
        }
        if (C.due()) yield;
        continue;
      }
      const xm = xa + 0.5, zm = za + 0.5;
      // edge midpoints sit on the straight edge where the cell across is not split, and on the tile's border
      const mTop = V(xm, za, j === 0 || !isSplit(i, j - 1) ? [xa, za, xb, za] : null);
      const mBot = V(xm, zb, j === nc - 1 || !isSplit(i, j + 1) ? [xa, zb, xb, zb] : null);
      const mL = V(xa, zm, i === 0 || !isSplit(i - 1, j) ? [xa, za, xa, zb] : null);
      const mR = V(xb, zm, i === nc - 1 || !isSplit(i + 1, j) ? [xb, za, xb, zb] : null);
      const c = V(xm, zm);
      O.quad(A, mTop, c, mL); O.quad(mTop, B, mR, c); O.quad(c, mR, Cc, mBot); O.quad(mL, c, mBot, D);
      if (C.due()) yield;
    }
    if (C.due()) yield;
  }
  // the skirt along the 1 m border (with the split midpoints that lie on it)
  const ring = [];
  const edge = (px, pz) => { const k = Math.round((px - x0) * 4) * IDW + Math.round((pz - z0) * 4); const a = idAt(k, false); return a !== undefined ? a : idAt(k, true); };
  const walk = (ax, az, dx, dz, len) => { for (let s = 0; s < len; s += 0.25) { const id = edge(ax + dx * s, az + dz * s); if (id !== undefined) ring.push(id); } };
  yield;
  walk(x0, z0, 1, 0, size); walk(x0 + size, z0, 0, 1, size); walk(x0 + size, z0 + size, -1, 0, size); walk(x0, z0 + size, 0, -1, size);
  addSkirt(O, ring);
  IDS.push(ids);
  yield;
  return O.finish({ samples: C.s, work: C.n, level: 0, x0, z0, size, steepCells: nQuad4 });
}

/** Run a builder generator to the end (tests, the pre-build behind a wipe). */
export function runToEnd(gen) {
  let r = gen.next();
  while (!r.done) r = gen.next();
  return r.value;
}

/** Join several built pieces into one (fewer draw calls): attributes appended, indices offset. */
export function mergePieces(list) {
  let nv = 0, ni = 0;
  for (const a of list) { nv += a.vertices; ni += a.index.length; }
  const out = {
    position: new Float32Array(nv * 3), normal: new Float32Array(nv * 3), groom: new Float32Array(nv), ao: new Float32Array(nv), surface: new Float32Array(nv),
    index: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), vertices: nv, triangles: ni / 3,
  };
  let v = 0, i = 0;
  for (const a of list) {
    out.position.set(a.position, v * 3); out.normal.set(a.normal, v * 3);
    out.groom.set(a.groom, v); out.ao.set(a.ao, v); out.surface.set(a.surface, v);
    for (let k = 0; k < a.index.length; k++) out.index[i + k] = a.index[k] + v;
    v += a.vertices; i += a.index.length;
  }
  return out;
}
