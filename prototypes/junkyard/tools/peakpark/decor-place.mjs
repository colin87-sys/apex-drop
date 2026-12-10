// PEAK PARK decorations: where our own Tripo models stand (the gaps of /mnt/project-files/peakpark-decor-tripo/GAP_TABLE.md).
//
//   node tools/peakpark/decor-place.mjs [--src <placements_all.json>] [--check]
//
// Every placement is one that Shredders' Peak Park has and ours did not (inventory_peakpark.csv "not in our data", plus the two that were hidden
// because they hung over the hub ground): its world position moved by the Peak line's block (data/features.real.js BLOCKS.peak: a half turn, a
// whole-cell move) into the map frame, its heading kept, its size set per model from the Shredders piece it stands in for (measured from our
// copies of those meshes: house 13.7 x 11.4 m, eagle about 13 m tall, pillar 10.5 m, frame 16.5 m, helipad 18 m, car 5 m, flag pole 10.6 m).
// Snow fences: one of our 3 m sections on each of the run's WoodFence segments (the poles of the run in order), so a run follows its real path.
// Height is not stored: the game sets each piece on the snow at load (decor.js, build.js), at the lowest ground under its footprint.
// Clearance: a piece whose footprint comes within CLEAR m of the Peak guide line, a rail, a kicker or a ridden surface is left out (listed).
// Writes src/park/layout/threelines/data/peakDecor.js. --check: exit 1 when the file is stale.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.JJ_MAP = 'peakpark';
const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '../..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const SRC = arg('src', '/mnt/project-files/three-lines/peakpark_top/extra/placements_all.json');
const OUT = path.join(game, 'src/park/layout/threelines/data/peakDecor.js');

const { BLOCKS, LINES } = await import(path.join(game, 'src/park/layout/threelines/data/features.real.js'));
const { BUILT } = await import(path.join(game, 'src/park/layout/threelines/index.js'));

// the model sizes (model units: tools/peakpark/assets/decor2bin.mjs, about 1 at the largest side) -> metres. s: scale, sy: height scale (default s)
// foot: the footprint half sizes in model units (x, z), for the clearance and the colliders
// col: the collider (build.js addScenery, like the dressing's): box [half x, half z, top] a prism from the snow to the top (a top 1.5 m or more
// above the snow is ridden, as the dressing's); posts [[x, z, r, top], ...] cylinders. Model units, before the scale; null: none
export const MODELS = {
  lodge: { s: 12, foot: [0.49, 0.43], col: { box: [0.4, 0.35, 0.6] } }, // the walls to the eaves (not the overhang, not the roof's slopes)
  eagle: { s: 14, foot: [0.2, 0.2], col: { posts: [[0, 0, 0.14, 0.32]] } }, // the rock under it; the wings are out of reach
  pillar: { s: 7, sy: 10.5, foot: [0.2, 0.14], col: { posts: [[0, 0, 0.13, 1]] } },
  gate: { s: 20, sy: 16.5, foot: [0.5, 0.22], col: { posts: [[-0.44, 0, 0.05, 0.98], [0.44, 0, 0.05, 0.98]] } },
  helipad: { s: 17, sy: 9, foot: [0.42, 0.5], col: { box: [0.4, 0.46, 0.3] } }, // the deck, ridden
  car: { s: 4.6, foot: [0.24, 0.5], col: { box: [0.22, 0.47, 0.4] } }, // to the roof (the roof box is not a ledge)
  flagpole: { s: 10.6, foot: [0.05, 0.05], col: { posts: [[0, 0, 0.03, 1]] } },
  fence: { s: 1, foot: [0.09, 0.5], col: null }, // Shredders' snow fences break when ridden through: no collider, like theirs
};
// Shredders prefab -> our model
const KIND = [
  [/^Tibetan_House_03/, 'lodge'], [/^WoodenEagle/, 'eagle'], [/^Pillar_01/, 'pillar'], [/^Frame_01/, 'gate'], [/^Helipad/, 'helipad'],
  [/^CarPropGrey/, 'car'], [/^PillarsAndFlags/, 'flagpole'], [/^WoodenFencePlacement/, 'fence'],
];
// the gaps (GAP_TABLE.md / inventory_peakpark.csv): Shredders placements, active there, that ours does not draw
const GAPS = [
  8057, 8058, 8059, 8060, 8061, 8062, 8063, // cars (the bottom car park)
  9191, 9192, // gate frames
  7792, 7793, // helipads (7793: ours hid it, it hung 6 m over the hub's lowered ground; set on the snow now)
  5763, 5765, 5766, 5768, 5769, 5770, 5771, 5773, 5775, 5776, 5777, 5779, 5780, 5781, 5783, 5784, 5786, 5787, 5789, 5790, 5791, 5792, 5794, 5796, 5800, // pillars
  9831, // the prayer-flag pole ours hid (it hung over the hub's ground)
  9797, 9798, 9799, 9800, 9801, 9803, // houses
  7462, 7464, 7465, 7468, // eagles
  698, 709, 712, 746, 768, 775, 778, 789, 794, // snow fence runs
];
const CLEAR = { line: 3.5, rail: 3, feature: 2 };

const blk = BLOCKS.peak, R = blk.turn_cw_deg === 180 ? -1 : null;
if (R === null) throw new Error('the Peak block is not a half turn: update toMap');
const toMap = (x, z) => [-x + blk.t_m[0], -z + blk.t_m[1]]; // (Unity world -> map px, pz; the y is the snow's, set at load)
// a Unity world direction (x, z) -> the three.js yaw that turns our model's +z onto it (three x = px, three z = -pz)
const yawOf = (fx, fz) => Math.atan2(-fx, fz);
const qForward = ([x, y, z, w]) => [2 * (x * z + w * y), 1 - 2 * (x * x + y * y)]; // the quaternion's +z in Unity world (x, z)

const src = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const byGo = new Map(src.map((r) => [r.go, r]));
const items = [], dropped = [];

// ---------- clearance ----------
const guide = LINES.peak.pts;
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u); };
const polyDist = (x, z, P) => { let d = 1e9; for (let i = 1; i < P.length; i++) d = Math.min(d, segDist(x, z, P[i - 1], P[i])); return d; };
const boxDist = (x, z, b) => Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - z, 0, z - b[3]));
// the ridden surfaces' triangles that stand proud of the snow (over 0.3 m above it: kickers, boxes, decks, landings' knuckles), in plan; a broad
// ground-hugging surface (a landing stamp, a blanket) is snow a fence may stand on, as in Shredders
const { hfAt } = await import(path.join(game, 'src/park/heightfield.js'));
const proud = [];
for (const s of BUILT.MESH_SURFACES) for (let i = 0; i < s.tri.length; i += 9) {
  const t = s.tri, cx = (t[i] + t[i + 3] + t[i + 6]) / 3, cz = (t[i + 2] + t[i + 5] + t[i + 8]) / 3;
  if (Math.max(t[i + 1], t[i + 4], t[i + 7]) - hfAt(cx, cz) > 0.3) proud.push([t[i], t[i + 2], t[i + 3], t[i + 5], t[i + 6], t[i + 8]]);
}
const triDist = (x, z, q) => {
  const s = (ax, az, bx, bz) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
  const d1 = s(q[0], q[1], q[2], q[3]), d2 = s(q[2], q[3], q[4], q[5]), d3 = s(q[4], q[5], q[0], q[1]);
  if ((d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0)) return 0;
  return Math.min(segDist(x, z, [q[0], q[1]], [q[2], q[3]]), segDist(x, z, [q[2], q[3]], [q[4], q[5]]), segDist(x, z, [q[4], q[5]], [q[0], q[1]]));
};
const kickers = BUILT.KICKERS.map((k) => { const r = Math.max(k.L, k.W) / 2 + 1; return [k.c[0] - r, k.c[0] + r, k.c[1] - r, k.c[1] + r]; });
function clearance(px, pz, rad) {
  const line = polyDist(px, pz, guide) - rad;
  const rail = Math.min(...BUILT.RAILS.map((r) => polyDist(px, pz, r.pts))) - rad;
  let feature = Math.min(...kickers.map((b) => boxDist(px, pz, b)));
  for (const q of proud) if (Math.abs(q[0] - px) < feature + 40 && Math.abs(q[1] - pz) < feature + 40) feature = Math.min(feature, triDist(px, pz, q));
  feature -= rad;
  return { line, rail, feature };
}
const ok = (c) => c.line >= CLEAR.line && c.rail >= CLEAR.rail && c.feature >= CLEAR.feature;
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;

for (const go of GAPS) {
  const p = byGo.get(go);
  if (!p) throw new Error(`go ${go} not in ${SRC}`);
  const kind = KIND.find(([re]) => re.test(p.prefab_name || p.name))?.[1];
  if (!kind) throw new Error(`${p.name}: no model`);
  const M = MODELS[kind];
  if (kind !== 'fence') {
    const [px, pz] = toMap(p.pos[0], p.pos[2]);
    // heading: the prefab's +z in the world; the eagles are authored lying down (+z is up), so they face back up the hill toward the riders instead
    let yaw;
    if (kind === 'eagle') { const g = guide.reduce((b, q) => (Math.hypot(q[0] - px, q[1] - pz) < Math.hypot(b[0] - px, b[1] - pz) ? q : b)); yaw = Math.atan2(g[0] - px, -(g[1] - pz)); } // (face the nearest point of the line)
    else { const f = qForward(p.quat_xyzw); yaw = yawOf(f[0], f[1]); }
    // the footprint's clearance; a gate frame stands over the snow on its two posts (a line or a rail may pass between them, as in Shredders), so
    // only its posts are checked. Where it fails, the piece is nudged up to NUDGE m (8 directions, nearest first)
    const check = (x, z) => {
      if (kind !== 'gate') return clearance(x, z, Math.hypot(M.foot[0], M.foot[1]) * M.s);
      // a local x offset turns by the yaw: three (x cos, -x sin) = map (px + x cos, pz + x sin)
      const cs2 = M.col.posts.map(([ox]) => clearance(x + ox * M.s * Math.cos(yaw), z + ox * M.s * Math.sin(yaw), 0.6));
      return { line: Math.min(...cs2.map((c) => c.line)), rail: Math.min(...cs2.map((c) => c.rail)), feature: Math.min(...cs2.map((c) => c.feature)) };
    };
    let at = null;
    for (const r of [0, 1, 2, 3, 4]) {
      for (let k = 0; k < (r ? 8 : 1); k++) {
        const x = px + r * Math.cos(k * Math.PI / 4), z = pz + r * Math.sin(k * Math.PI / 4), c = check(x, z);
        if (ok(c)) { at = { x, z, c, r }; break; }
      }
      if (at) break;
    }
    const c0 = check(px, pz);
    const rec = { model: kind, go, name: p.name, zone: p.group.replace('PeakPark ', ''), px: r2(at ? at.x : px), pz: r2(at ? at.z : pz), yaw: r3(yaw), c: at ? at.c : c0, nudge: at?.r || 0 };
    (at ? items : dropped).push(rec);
    continue;
  }
  // a fence run: its WoodFence segments. A run is a chain: each segment's direction is the line through its two nearest neighbours (the
  // prefab's own axes are not the run's), its length the mean gap to them (a section fills the gap to the next one)
  const segs = p.children.filter((q) => q.name === 'WoodFence' && q.active_in_hierarchy).map((q) => ({ x: q.world_pos[0], z: q.world_pos[2] }));
  for (const s of segs) {
    const nb = segs.filter((o) => o !== s).map((o) => ({ o, d: Math.hypot(o.x - s.x, o.z - s.z) })).sort((a, b) => a.d - b.d).slice(0, 2);
    const [a, b] = nb, far = !b || b.d > 2.5 * a.d; // an end of the run: one neighbour
    const dx = far ? a.o.x - s.x : b.o.x - a.o.x, dz = far ? a.o.z - s.z : b.o.z - a.o.z;
    s.ax = dx; s.az = dz; s.len = Math.min(4, Math.max(1.5, far ? a.d : (a.d + b.d) / 2));
  }
  for (const s of segs) {
    const [px, pz] = toMap(s.x, s.z);
    const yaw = yawOf(s.ax, s.az); // our section runs along its +z: turn +z onto the run
    const rad = 0.5 * s.len;
    const c = clearance(px, pz, rad);
    const rec = { model: 'fence', go, name: p.name, zone: p.group.replace('PeakPark ', ''), px: r2(px), pz: r2(pz), yaw: r3(yaw), s: r2(s.len * 1.04), c };
    (ok(c) ? items : dropped).push(rec);
  }
}

// ---------- write ----------
const names = Object.keys(MODELS);
const rows = items.map((r) => [names.indexOf(r.model), r.px, r.pz, r.yaw, ...(r.s ? [r.s] : [])]);
const counts = Object.fromEntries(names.map((n) => [n, items.filter((r) => r.model === n).length]));
const body = `// GENERATED by tools/peakpark/decor-place.mjs: our own Tripo decorations in PEAK PARK, at the Shredders placements ours was missing
// (project files peakpark-decor-tripo/GAP_TABLE.md). Do not edit. Models: tools/peakpark/assets/decor2bin.mjs (public/assets/peak/tripo_decor.bin).
// ITEMS: [model index, px, pz, yaw (three.js rotation.y), scale (fence sections only: their length; else MODELS[m].s)]. y: the snow's, set at load.
export const DECOR_MODELS = ${JSON.stringify(names.map((n) => ({ name: n, ...MODELS[n] })))};
export const DECOR_COUNTS = ${JSON.stringify(counts)};
export const DECOR_ITEMS = ${JSON.stringify(rows)};
`;
if (argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== body) { console.error('peakDecor.js is stale: run node tools/peakpark/decor-place.mjs'); process.exit(1); }
  console.log('peakDecor.js is current'); process.exit(0);
}
fs.writeFileSync(OUT, body);
const fmt = (c) => `line ${c.line.toFixed(1)} rail ${c.rail.toFixed(1)} feature ${c.feature.toFixed(1)}`;
console.log('placed', items.length, counts);
const nearest = items.filter((r) => r.model !== 'fence').sort((a, b) => Math.min(a.c.line, a.c.rail, a.c.feature) - Math.min(b.c.line, b.c.rail, b.c.feature)).slice(0, 6);
console.log('closest kept (non-fence):'); for (const r of nearest) console.log('  ', r.model, r.go, r.zone, fmt(r.c));
for (const r of items.filter((q) => q.nudge)) console.log('  nudged', r.model, r.go, r.zone, `${r.nudge} m`, fmt(r.c));
console.log('left out', dropped.length); for (const r of dropped) console.log('  ', r.model, r.go, r.zone, r.px, r.pz, fmt(r.c));
