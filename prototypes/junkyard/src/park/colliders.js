// Colliders for everything that stands or hangs in the park and is not already a SOLID box (physics audit C.4):
// buildings, vehicles, masts, signs, cables, fences, the finish arch, the hanging blocks. Built once from the layout
// at load. Pure: no three.js, no DOM. The rider's body tests against them in sim/collide.js.
//
//   COLLIDERS                  [{ id, name, cls, shape: 'box' | 'capsule', box | a, b, r, thick, mat, setPiece? }]
//   collidersNear(x, z, out)   the colliders in the 16 m strips of pz around z
//
// cls: 'solid'    stands on the snow, taller than a rider can hop: buildings, vehicles, masts, towers, fences
//      'overhead' its underside is above the snow: hung blocks, the gate lintel, the arch truss, sign panels
//      'thin'     cables, flag lines, thin posts (a touch is a WIRE TAP, never a crash)
//      'soft'     flags and nets: never a contact, a wobble only
// Box: { x0, x1, z0, z1, y0, y1 } (axis-aligned, park axes). Capsule: points a, b ([x, y, z]) and radius r.
// E4 (540 INDY): 'obb' { c, ax, half } (an oriented box) and 'hull' { planes, tv, n } (a convex hull), see sim/convex.js; a sphere is a capsule with a = b.
import { SCENERY_BOXES, SCENERY_CABLES, SCENERY, HOOP, FINISH, LIFT_GATES, KICKERS, TERRAFORM, TREES, TALL_TREES, FOREST, LINESIDE_TREES, ROCKS, FEATURE_ROCKS, CRAGS, MAP_ID, POLES, FENCES, LIFT, OBSTACLES, RAIL_LEGS, RAIL_BODIES, SOLIDS3D, SOFTS, PARAMS } from './layout.js';
import { makePoly, polyQuery, planPolygon, obbCorners } from '../sim/convex.js';
import { groundAt, poleSpan, spanGroundAt } from './terrain.js';
import { rockTop } from './scatter.js';
import { buttressStations } from './crags.js';
import { SKINS } from './layout/identity.js';
import { skinOf } from './zones.js';
import { hyp } from '../sim/hyp.js';
import { thickOf as thickOfWidth } from '../sim/deflect.js';
import { OBJECTS, collidersOf } from '../park/objects.js';
import { WIRES } from './targets/index.js';

const g = groundAt;
const out = [];
const box = (id, name, cls, x0, x1, z0, z1, y0, y1, extra = {}) => out.push({ id, name, cls, shape: 'box', box: { x0, x1, z0, z1, y0, y1 }, ...extra });
const cap = (id, name, cls, a, b, r, extra = {}) => out.push({ id, name, cls, shape: 'capsule', a, b, r, ...extra });
const post = (r) => (r >= 0.12 ? 'solid' : 'thin');

// SCENERY_BOXES: by kind (render/props/mainline.js draws them)
for (const b of SCENERY_BOXES) {
  const [cx, cz] = b.c, y = g(cx, cz) + (b.on || 0), k = b.kind || 'box';
  if (k === 'crane') {
    cap(b.id, `${b.name}: mast`, 'solid', [cx, y, cz], [cx, y + b.H, cz], 1.0);
    cap(`${b.id}-jib`, `${b.name}: jib`, 'overhead', [cx - b.jib * 9, y + b.H + 0.8, cz], [cx + b.jib * 26, y + b.H + 0.8, cz], 0.7);
  } else if (k === 'flags') cap(b.id, b.name, 'soft', [cx, y, cz], [cx, y + b.H, cz], 0.1);
  else if (k === 'tower') cap(b.id, b.name, 'solid', [cx, y, cz], [cx, y + b.H, cz], 0.6);
  else if (/POLE/.test(b.id) || b.id === 'MAST') cap(b.id, b.name, post(b.sx / 2), [cx, y, cz], [cx, y + b.H, cz], b.sx / 2);
  else if (k === 'lanesign') {
    // lane themes L4: laneSign(), 2.6 m of panel per way, panels from 3.0 to 4.8 m, posts to 5.2 m
    const wd = b.panels.length * 2.6;
    box(b.id, b.name, 'overhead', cx - wd / 2, cx + wd / 2, cz - 0.1, cz + 0.1, y + 3.0, y + 4.8);
    for (const s of [-1, 1]) cap(`${b.id}-post${s}`, `${b.name}: post`, 'thin', [cx + s * (wd / 2 - 0.3), y, cz], [cx + s * (wd / 2 - 0.3), y + 5.2, cz], 0.08);
  } else if (k === 'trailsign') {
    // round 2 N5: trailSign(), a board 0.9 m deep from H - 1.1 to H - 0.2 m on two posts 0.3 m inside its ends:
    // wood a rider brushes past, so thin (a WIRE TAP, never a crash)
    box(b.id, b.name, 'thin', cx - b.sx / 2, cx + b.sx / 2, cz - 0.1, cz + 0.1, y + b.H - 1.1, y + b.H - 0.2);
    for (const s of [-1, 1]) cap(`${b.id}-post${s}`, `${b.name}: post`, 'thin', [cx + s * (b.sx / 2 - 0.3), y, cz], [cx + s * (b.sx / 2 - 0.3), y + b.H, cz], 0.06);
  } else if (k === 'sign' || k === 'splitsign') {
    // arrowSign: 2.6 m of panel per arrow, panels from 3.0 to 4.8 m, posts to 4.6 m
    const wd = (k === 'splitsign' ? 3 : 2) * 2.6;
    box(b.id, b.name, 'overhead', cx - wd / 2, cx + wd / 2, cz - 0.1, cz + 0.1, y + 3.0, y + 4.8);
    for (const s of [-1, 1]) cap(`${b.id}-post${s}`, `${b.name}: post`, 'thin', [cx + s * (wd / 2 - 0.3), y, cz], [cx + s * (wd / 2 - 0.3), y + 4.6, cz], 0.08);
  } else if (k === 'billboard' || b.id === 'PL-SIGN') {
    // the panel is the top min(0.6 H, 4) m, on two posts 0.6 m inside its ends
    box(b.id, b.name, 'overhead', cx - b.sx / 2, cx + b.sx / 2, cz - b.sz / 2, cz + b.sz / 2, y + b.H - Math.min(b.H * 0.6, 4), y + b.H);
    for (const s of [-1, 1]) cap(`${b.id}-post${s}`, `${b.name}: post`, 'thin', [cx + s * (b.sx / 2 - 0.6), y, cz], [cx + s * (b.sx / 2 - 0.6), y + b.H, cz], 0.1);
  } else {
    const cls = b.on ? 'overhead' : 'solid';
    // the Plumb's block (YDK5's set piece): an inverted rider is meant to tap its underside
    box(b.id, b.name, cls, cx - b.sx / 2, cx + b.sx / 2, cz - b.sz / 2, cz + b.sz / 2, y, y + b.H, b.setPiece ? { setPiece: b.setPiece } : {});
  }
}
for (const c of SCENERY_CABLES) cap(c.id, 'Power cable', 'thin', [c.from[0], g(c.from[0], c.from[1]) + c.from[2], c.from[1]], [c.to[0], g(c.to[0], c.to[1]) + c.to[2], c.to[1]], 0.05);
// the cable that hangs the Plumb's block from its crane
{
  const blk = SCENERY_BOXES.find((b) => b.id === 'YDH1'), cr = SCENERY_BOXES.find((b) => b.id === 'YD-CRANE3');
  if (blk && cr) {
    const top = g(blk.c[0], blk.c[1]) + blk.on + blk.H, jib = g(cr.c[0], cr.c[1]) + cr.H + 0.8;
    if (jib > top) cap('YDH1-cable', 'The Plumb: hook cable', 'thin', [blk.c[0], top, blk.c[1]], [blk.c[0], jib, blk.c[1]], 0.08);
  }
}

// the Scrap Garden's scenery (render/props/park.js)
const S = SCENERY || {};
for (const c of S.towerCranes || []) {
  const [x, z] = c.at, y = g(x, z), d = hyp(c.armToward[0] - x, c.armToward[1] - z) || 1;
  const ux = (c.armToward[0] - x) / d, uz = (c.armToward[1] - z) / d;
  cap(c.id, 'Garden crane: mast', 'solid', [x, y, z], [x, y + c.height, z], 1.0);
  cap(`${c.id}-jib`, 'Garden crane: jib', 'overhead', [x, y + c.height, z], [x + ux * c.arm, y + c.height, z + uz * c.arm], 0.7);
  if (c.holds) cap(`${c.id}-cable`, 'Garden crane: hoop cable', 'thin', [HOOP.at[0], g(HOOP.refPx, HOOP.refPz) + HOOP.heightAbove + 2.2, HOOP.at[1]], [HOOP.at[0], y + c.height, HOOP.at[1]], 0.06);
}
for (const [x, z] of S.floodlights || []) cap(`FLOOD@${x},${z}`, 'Garden floodlight', 'solid', [x, g(x, z), z], [x, g(x, z) + 12, z], 0.4);
// the two containers stood on end (park.js gateContainers): 2.44 x 2.59 m on the ground, 11.9 m tall
for (const [x, z] of S.gateContainers || []) box(`GATE@${x},${z}`, 'Garden gate container (on end)', 'solid', x - 1.22, x + 1.22, z - 1.295, z + 1.295, g(x, z), g(x, z) + 11.9);
if (S.canopy) {
  const [x, z] = S.canopy.at;
  box('CANOPY', 'Garden tent canopy', 'overhead', x - 2.3, x + 2.3, z - 2.3, z + 2.3, g(x, z) + 2.0, g(x, z) + 3.1);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cap(`CANOPY-post${dx}${dz}`, 'Tent post', 'thin', [x + dx * 1.6, g(x, z), z + dz * 1.6], [x + dx * 1.6, g(x, z) + 2.3, z + dz * 1.6], 0.04);
}
if (S.flags) cap('GARDEN-FLAGS', 'Garden flag line', 'thin', [S.flags.from[0], g(...S.flags.from) + S.flags.height, S.flags.from[1]], [S.flags.to[0], g(...S.flags.to) + S.flags.height, S.flags.to[1]], 0.1);
// the tyre hoop's ring (its hole is the HOOP gap): 12 capsules round it, soft (a brush of the tyre wobbles it: the
// threaded gap is tuned on a path that grazes it)
if (HOOP) {
  const y = g(HOOP.refPx, HOOP.refPz) + HOOP.heightAbove, R = HOOP.innerR + HOOP.tubeR;
  for (let i = 0; i < 12; i++) {
    const a0 = i * Math.PI / 6, a1 = (i + 1) * Math.PI / 6;
    cap(`H1-ring${i}`, 'Tyre hoop ring', 'soft', [HOOP.at[0] + Math.cos(a0) * R, y + Math.sin(a0) * R, HOOP.at[1]], [HOOP.at[0] + Math.cos(a1) * R, y + Math.sin(a1) * R, HOOP.at[1]], HOOP.tubeR, { group: 'H1' });
  }
}
// the finish arch: two towers and the truss with its banner
if (!FINISH.noArch) {
  const f = FINISH, top = Math.max(g(f.px0, f.pz), g(f.px1, f.pz)) + f.height;
  for (const x of [f.px0 - 0.6, f.px1 + 0.6]) cap(`FIN-tower${x < 0 ? 'L' : 'R'}`, 'Finish arch tower', 'solid', [x, g(x, f.pz), f.pz], [x, top, f.pz], 0.5);
  box('FIN-beam', 'Finish arch truss and banner', 'overhead', f.px0, f.px1, f.pz - 0.5, f.pz + 0.5, top - 2.2, top + 1.0);
}
if (MAP_ID === 'junkyard') for (const lg of LIFT_GATES) box(`${lg.id}-beam`, 'Lift gate bar', 'overhead', lg.at[0] - 2.4, lg.at[0] + 2.4, lg.at[1] - 0.2, lg.at[1] + 0.2, g(...lg.at) + 3.0, g(...lg.at) + 3.6);
// the event kit (render/props/mainline.js places it by rule): lip flags, flood towers at the Kings and the Last Send
for (const k of KICKERS) {
  if (!k.zone || k.zone === 'garden' || k.noProps) continue;
  if (k.H >= 2.5 && k.W >= 5 && SKINS[skinOf(k)].flags) for (const s of [-1, 1]) { const x = k.c[0] + s * (k.W / 2 + 2.2), z = k.c[1] - 1.5; cap(`FLAG-${k.id}${s < 0 ? 'L' : 'R'}`, 'Lip flag', 'soft', [x, g(x, z), z], [x, g(x, z) + 4, z], 0.1); }
  if (/^PLX/.test(k.id)) { const x = k.c[0] - k.W / 2 - 6, z = k.c[1] + 6; cap(`TOWER-${k.id}`, 'Floodlight tower', 'solid', [x, g(x, z), z], [x, g(x, z) + 14.6, z], 0.6); }
  if (k.id === 'LSK1') for (const s of [-1, 1]) { const x = s * (k.W / 2 + 22), z = k.c[1] + 12; /* (physics audit C3: outside the Quad row, LSA10/11 land at +-16) */ cap(`TOWER-LSK1${s < 0 ? 'L' : 'R'}`, 'Floodlight tower', 'solid', [x, g(x, z), z], [x, g(x, z) + 16.6, z], 0.6); }
}
// the catch fences beside the Kings and the Last Send (1.2 m)
const fence = (id, pts, h) => { for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; cap(`${id}-${i}`, 'Catch fence', 'solid', [ax, g(ax, az) + h / 2, az], [bx, g(bx, bz) + h / 2, bz], h / 2, { group: id }); } };
if (MAP_ID === 'junkyard') { // map 1's coordinates
  fence('CATCH-KINGS', [[-17, 1160], [-17, 1240], [-17, 1320], [-17, 1400], [-17, 1480]], 1.2);
  for (const s of [-1, 1]) fence(`CATCH-LS${s < 0 ? 'L' : 'R'}`, [[s * 17.6, 2115], [s * 19, 2180]], 1.2);
}
// the Glacier's standing features, under the same classes and laws as map 1's: the boardercross gate poles (thin posts: a
// pole on the snow), the snow fences (a thin post at every data position, a net between them), the lift supports (solid
// cylinders). Sizes are the plan's placeholders (7.9); the lift stations are not solid (the rider starts at the top one).
for (const p of POLES) { const sp = poleSpan(p); cap(`POLE-${p.id}`, `Gate pole ${p.id}`, 'thin', [p.px, sp.foot, p.pz], [p.px, sp.top, p.pz], 0.05); }
for (const f of FENCES) { // a panel 1.00 m high and 3.04 m long (R11): a post at every data position, a net between them
  const H = f.H || 1.0;
  f.posts.forEach(([x, z, y], i) => cap(`${f.id}-P${i}`, 'Fence post', 'thin', [x, y, z], [x, y + H, z], 0.05, { group: f.id }));
  for (let i = 0; i + 1 < f.posts.length; i++) {
    const [ax, az, ay] = f.posts[i], [bx, bz, by] = f.posts[i + 1];
    cap(`${f.id}-N${i}`, 'Net fence', 'solid', [ax, ay + H / 2, az], [bx, by + H / 2, bz], H / 2, { group: f.id });
  }
}
// the obstacles (D6): solid boxes, the map-frame extent of the collider mesh (approx), under map 1's box class and law
// rail supports (the chains of role `leg`) and the rail bodies' static solids (the mesh parts of role `body`): solid, from the data
for (const l of RAIL_LEGS) cap(`LEG-${l.id}`, `Rail support ${l.id}`, 'solid', l.a, l.b, l.r);
for (const b of RAIL_BODIES) { if (b.shape === 'box') box(`BODY-${b.id}`, `Rail body ${b.id}`, 'solid', b.x0, b.x1, b.z0, b.z1, b.y0, b.y1); else cap(`BODY-${b.id}`, `Rail body ${b.id}`, 'solid', b.a, b.b, b.r); }
for (const o of OBSTACLES) box(`OBST-${o.id}`, o.name, 'solid', o.x0, o.x1, o.z0, o.z1, o.y0, o.y1);
// a lift support: a solid tower of the impostor box's size (19.5 m tall, 10.1 m wide at the prefab scale; the shape is batched in the data): the mast and the
// cross arm along the support's own yaw, at the top
if (LIFT) for (const s of LIFT.supports) {
  cap(`LIFT-${s.id}`, `Lift support ${s.id}`, 'solid', [s.px, s.py, s.pz], [s.px, s.py + s.h, s.pz], 0.4 * s.scale);
  const yaw = (s.yaw || 0) * Math.PI / 180, ax = Math.cos(yaw) * (s.w / 2 - 0.3 * s.scale), az = -Math.sin(yaw) * (s.w / 2 - 0.3 * s.scale), ty = s.py + s.h - 0.5 * s.scale;
  cap(`LIFT-${s.id}-arm`, `Lift support ${s.id}: cross arm`, 'solid', [s.px - ax, ty, s.pz - az], [s.px + ax, ty, s.pz + az], 0.3 * s.scale);
}
// E4 (540 INDY PLAN C6): the oriented boxes, convex hulls and spheres of a real map's solids, soft objects and arches, in one loop: class by behaviour
// (solid, overhead, thin, soft). A sphere is a capsule with a = b.
const CEILINGS = []; // E6: a roof's underside is a ground wall for a rider beneath it only (below); the air never meets it (the roof is a top there)
for (const o of [...(SOLIDS3D || []), ...(SOFTS || [])]) {
  if (o.extra?.ceil) { CEILINGS.push(o); continue; }
  if (o.shape === 'sphere') cap(o.id, o.name, o.cls, o.c, o.c, o.r, o.extra || {});
  else out.push({ id: o.id, name: o.name, cls: o.cls, ...o.body, ...(o.extra || {}) });
}
export const COURT_GATE = 598; // z where the tennis court's right fence stops (a gate to its downhill end)
// the tennis court (COURT-1): the net across it (soft) and the chain-link fence on its long sides
for (const t of TERRAFORM) if (t.id === 'COURT-1') {
  const zc = (t.pz0 + t.pz1) / 2;
  cap('COURT-NET', 'Tennis net', 'soft', [t.px0 + 3, g(t.px0 + 3, zc) + 0.55, zc], [t.px1 - 3, g(t.px1 - 3, zc) + 0.55, zc], 0.5);
  // (physics audit C3: the fence is a wall on the snow now; the right side has a gate at its downhill end, where the
  // courts line leaves the court for the Hoop kicker)
  for (const x of [t.px0, t.px1]) { const z1 = x === t.px1 ? COURT_GATE : t.pz1; cap(`COURT-FENCE${x}`, 'Court chain-link fence', 'solid', [x, g(x, t.pz0) + 1.6, t.pz0], [x, g(x, z1) + 1.6, z1], 1.3, { group: 'COURT-FENCE' }); }
}
for (const t of [...TREES, ...TALL_TREES]) cap(`TREE@${t.px.toFixed(0)},${t.pz.toFixed(0)}`, 'Tree', 'solid', [t.px, g(t.px, t.pz), t.pz], [t.px, g(t.px, t.pz) + 6 * (t.scale || 1), t.pz], 0.5, { group: 'TREES' });
// zone themes Z1: the scattered forest and rocks; only those inside the edges (`solid`) get a collider: the rider
// never reaches the flank. A rock is a box as tall as it stands (render/rocks.js draws it from rockTop).
for (const t of FOREST) if (t.solid) cap(`TREE@${t.px.toFixed(0)},${t.pz.toFixed(0)}`, 'Tree', 'solid', [t.px, g(t.px, t.pz), t.pz], [t.px, g(t.px, t.pz) + 6 * (t.scale || 1), t.pz], 0.5, { group: 'TREES' });
for (const t of LINESIDE_TREES) if (t.solid) cap(`TREE@${t.px.toFixed(0)},${t.pz.toFixed(0)}`, 'Tree', 'solid', [t.px, g(t.px, t.pz), t.pz], [t.px, g(t.px, t.pz) + 6 * (t.scale || 1), t.pz], 0.5, { group: 'TREES' }); // glacier look review pass 2: the line-side stands (glade.js plantLineside)
for (const k of [...ROCKS, ...FEATURE_ROCKS]) if (k.solid) { const y = g(k.px, k.pz), e = k.scale * 0.8; box(`ROCK@${k.px.toFixed(0)},${k.pz.toFixed(0)}`, 'Rock', 'solid', k.px - e, k.px + e, k.pz - e, k.pz + e, y, y + rockTop(k)); }
// round 2 N5: a solid crag (the Shelf's buttresses, park/crags.js) as a box for each pair of stations, from the
// snow to its top, `thick` m through
for (const c of CRAGS) if (c.solid) {
  const st = buttressStations(c), half = (c.thick || 2) / 2;
  for (let i = 0; i + 1 < st.length; i++) {
    const p = st[i], q = st[i + 1];
    box(`${c.id}-${i}`, c.name, 'solid', Math.min(p.x, q.x) - half, Math.max(p.x, q.x) + half, Math.min(p.z, q.z), Math.max(p.z, q.z), Math.min(p.y0, q.y0) - 0.5, Math.max(p.y1, q.y1), { group: c.id });
  }
}

// stage C2 (FABLE-OBJECT-COLLISION-PLAN.md 1.2): the world objects flagged solid that no scenery collider carries
// (the fir gates, the pass firs, the Lone Birch, the pass rocks, the cairns) are solid now, under today's rules: a
// ground wall on the snow, a SMACK in the air. Forgiving: a round object at OBJ_SOLID_R of its drawn radius, its top
// where it is drawn (a fir collides on its trunk only: the canopy above is never wider than this). The sensors (CLOSE
// CALL, the gate count) keep the true sizes in park/objects.js.
const OBJ_SOLID_R = 0.85, OBJ_SOLID_TOP = 0.05; // and its top this much under the drawn one (a cairn drawn 1.8 m is hopped)
for (const o of OBJECTS) {
  if (o.existing) continue; // drawn and carried by its scenery collider (or a rideable box)
  collidersOf(o).forEach((p, k) => {
    if (!p.solid || p.shape !== 'capsule') return;
    const r = p.r * OBJ_SOLID_R, [x, y, z] = p.a, top = p.b[1] - OBJ_SOLID_TOP;
    cap(`${o.id}#${k}`, `${o.name}: ${o.kind}`, 'solid', [x, y, z], [x, Math.max(y + 0.05, top - r), z], r, { obj: o.id, part: k, group: o.id });
  });
}

// the target layer's wire-tap strings (src/park/targets/: Peak Park's prayer flags): thin capsules along each string, one group per string, so a
// touch is one WIRE TAP (sim/collide.js), never a crash
for (const w of WIRES) for (let i = 0; i + 1 < w.pts.length; i++) {
  const [ax, ay, az, ar] = w.pts[i], [bx, by, bz, br] = w.pts[i + 1];
  cap(`${w.id}-${i}`, w.name, 'thin', [ax, ay, az], [bx, by, bz], Math.max(ar, br), { group: w.id, wire: true });
}
// (our own strings stand on two poles, drawn with them: thin too, the same string's tap)
for (const w of WIRES) if (w.own) for (const [x, y, z] of [w.pts[0], w.pts[w.pts.length - 1]]) cap(`${w.id}-pole${x}`, `${w.name}: pole`, 'thin', [x, g(x, z) - 0.2, z], [x, y + 0.35, z], 0.08, { group: w.id, wire: true });

// stage C0 (FABLE-OBJECT-COLLISION-PLAN.md 1.2 and 3): each collider's `thick`, the collision law's class by the
// footprint across the travel (sim/deflect.js: 'pole' up to 0.5 m, 'trunk' to 1.5 m, 'wall' above, and every box and
// fence; 'net' for the net and chain-link fences), and its `mat`, the material its hit sounds like. Data only: nothing
// reads them yet.
const NET = /Net fence|chain-link|Tennis net/, WOOD = /^Tree|Trail sign|Chalet|Clubhouse|cabin$|hut$|Fallen|fir|birch/i;
const ROCK = /^Rock|: rock$|Shelf|cairn|Lift top station|Wall panel/i, SOFT = /flag|Tyre hoop/i;
export function thickOf(c) {
  if (NET.test(c.name)) return 'net';
  if (c.shape === 'box') return 'wall';
  if (c.shape === 'obb' || c.shape === 'hull') return c.cls === 'solid' || c.cls === 'overhead' ? 'wall' : 'pole';
  const upright = hyp(c.a[0] - c.b[0], c.a[2] - c.b[2]) < 1e-6;
  if (!upright) return c.cls === 'solid' ? 'wall' : 'pole'; // a lying capsule: a fence, or a cable or jib
  return thickOfWidth(2 * c.r);
}
export const matOf = (c) => (NET.test(c.name) ? 'net' : SOFT.test(c.name) ? 'soft' : ROCK.test(c.name) ? 'rock' : WOOD.test(c.name) ? 'wood' : 'metal');
for (const c of out) { c.thick = thickOf(c); c.mat = matOf(c); }

// extents, for the strips
for (const c of out) {
  if (c.aabb3) { c.aabb = { x0: c.aabb3.x0, x1: c.aabb3.x1, z0: c.aabb3.z0, z1: c.aabb3.z1 }; continue; }
  const xs = c.shape === 'box' ? [c.box.x0, c.box.x1] : [c.a[0], c.b[0]], zs = c.shape === 'box' ? [c.box.z0, c.box.z1] : [c.a[2], c.b[2]];
  const r = c.r || 0;
  c.aabb = { x0: Math.min(...xs) - r, x1: Math.max(...xs) + r, z0: Math.min(...zs) - r, z1: Math.max(...zs) + r };
}
export const COLLIDERS = out;

const STRIP = 16, PAD = 3; // m: a strip holds every collider within PAD of it
// PARAMS.bin2d (a real map with thousands of colliders spread across the width: Frozen Wood): square cells of that many metres in (px, pz) instead of strips of pz. The other maps have none.
const CELL = PARAMS?.bin2d || 0;
const cellKey = (ix, iz) => ix * 4096 + iz; // |ix|, |iz| < 2048 cells
function binInto(map, aabb, item) {
  if (CELL) {
    for (let i = Math.floor((aabb.x0 - PAD) / CELL); i <= Math.floor((aabb.x1 + PAD) / CELL); i++) for (let j = Math.floor((aabb.z0 - PAD) / CELL); j <= Math.floor((aabb.z1 + PAD) / CELL); j++) {
      const k = cellKey(i, j); if (!map.has(k)) map.set(k, []); map.get(k).push(item);
    }
    return;
  }
  for (let i = Math.floor((aabb.z0 - PAD) / STRIP); i <= Math.floor((aabb.z1 + PAD) / STRIP); i++) {
    if (!map.has(i)) map.set(i, []);
    map.get(i).push(item);
  }
}
const strips = new Map();
for (const c of out) binInto(strips, c.aabb, c);
const NONE = [];
/** The colliders that may be within PAD m of (x, z) (their strip of pz, or on a map with bin2d their cell; x is filtered by the caller's test on the strips). */
export function collidersNear(x, z) {
  return CELL ? (strips.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE) : (strips.get(Math.floor(z / STRIP)) || NONE);
}

// ---- physics audit C3: on the snow, the solid objects that stand on it are walls with no top ----
// A box or an upright capsule (a mast, a tree) is a square; a lying capsule (a fence) is a segment with a thickness.
// Only what stands on the snow (its foot within WALL_FOOT of the ground) and is WALL_MIN or taller: lower things
// are hopped or ridden by the existing rules, and overhead objects are passed under.
const WALL_FOOT = 0.6, WALL_MIN = 1.0, FENCE_HALF = 0.3, ROCK_WALL_MIN = 0.45;
export const GROUND_WALLS = [];
// (a map param, wallFootOnSnow: the foot is tested against the snow and plain roofs under the body's corners and centre, the highest of them, not the
// ground at its centre: on THREE LINES a building's own top is a solid roof, so the ground at its centre is its roof and no side was ever a wall)
const footGround = (a, pick) => pick(...[[a.x0, a.z0], [a.x1, a.z0], [a.x0, a.z1], [a.x1, a.z1], [(a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2]].map(([x, z]) => spanGroundAt(x, z)));
for (const c of out) {
  // (collisions stage C4: a thin post standing on the snow, a sign's or a tent's, is a POLE on the snow too: `post`)
  const post = c.cls === 'thin' && c.shape === 'capsule' && c.thick === 'pole' && hyp(c.a[0] - c.b[0], c.a[2] - c.b[2]) < 1e-6;
  if (c.cls !== 'solid' && !post) continue;
  if (c.shape === 'obb' || c.shape === 'hull') { // E4: an oriented solid standing on the snow is a wall with a plan polygon and no top (its top is a roof, E6)
    const a3 = c.aabb3, gy = PARAMS?.wallFootOnSnow ? footGround(a3, Math.max) : g((a3.x0 + a3.x1) / 2, (a3.z0 + a3.z1) / 2);
    const gh = PARAMS?.wallFootOnSnow ? footGround(a3, Math.min) : gy; // (on a slope: as tall as it stands above the lowest snow under it)
    if (a3.y0 > gy + WALL_FOOT || a3.y1 - Math.max(a3.y0, gh) < (c.name === 'Rock' ? ROCK_WALL_MIN : WALL_MIN)) continue;
    const verts = c.shape === 'obb' ? obbCorners(c) : c.verts, poly = planPolygon(verts.map((v) => [v[0], v[2]]));
    if (poly.length < 3) continue;
    GROUND_WALLS.push({ id: c.id, kind: 'poly', px0: a3.x0, px1: a3.x1, pz0: a3.z0, pz1: a3.z1, y0: a3.y0, y1: a3.y1, thick: c.thick, mat: c.mat, poly: makePoly(poly) });
    continue;
  }
  if (c.shape === 'box') {
    const b = c.box, gy = g((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    // (collisions C5: a rock is a wall from ROCK_WALL_MIN, knee high: hopped, or met; lower ones bump, sim/touches.js)
    if (b.y0 > gy + WALL_FOOT || b.y1 - Math.max(b.y0, gy) < (c.name === 'Rock' ? ROCK_WALL_MIN : WALL_MIN)) continue;
    GROUND_WALLS.push({ id: c.id, kind: 'box', px0: b.x0, px1: b.x1, pz0: b.z0, pz1: b.z1, y0: b.y0, y1: b.y1, thick: c.thick, mat: c.mat });
    continue;
  }
  const lo = c.a[1] < c.b[1] ? c.a : c.b, hi = lo === c.a ? c.b : c.a;
  const upright = hyp(c.a[0] - c.b[0], c.a[2] - c.b[2]) < 1e-6;
  const y0 = Math.min(c.a[1], c.b[1]) - c.r, y1 = Math.max(c.a[1], c.b[1]) + c.r;
  if (upright) {
    if (lo[1] > g(lo[0], lo[2]) + WALL_FOOT || y1 - lo[1] < WALL_MIN) continue;
    GROUND_WALLS.push({ id: c.id, kind: 'box', px0: lo[0] - c.r, px1: lo[0] + c.r, pz0: lo[2] - c.r, pz1: lo[2] + c.r, y0: lo[1], y1, thick: c.thick, mat: c.mat, round: { x: lo[0], z: lo[2], r: c.r }, ...(post ? { post: true } : {}) });
  } else {
    if (y0 > g(c.a[0], c.a[2]) + WALL_FOOT || y1 - y0 < WALL_MIN) continue;
    GROUND_WALLS.push({ id: c.group || c.id, kind: 'seg', a: [c.a[0], c.a[2]], b: [c.b[0], c.b[2]], half: FENCE_HALF, y0, y1, ya: c.a[1], yb: c.b[1], r: c.r, thick: c.thick, mat: c.mat,
      px0: Math.min(c.a[0], c.b[0]) - FENCE_HALF, px1: Math.max(c.a[0], c.b[0]) + FENCE_HALF, pz0: Math.min(c.a[2], c.b[2]) - FENCE_HALF, pz1: Math.max(c.a[2], c.b[2]) + FENCE_HALF });
  }
}
for (const o of CEILINGS) { // E6 (540 INDY): a plane over a plan triangle: a wall only to a rider under it (rider.js wallInReach)
  const h = o.body, a3 = h.aabb3, poly = planPolygon(h.verts.map((v) => [v[0], v[2]]));
  if (poly.length >= 3) GROUND_WALLS.push({ id: o.id, kind: 'poly', px0: a3.x0, px1: a3.x1, pz0: a3.z0, pz1: a3.z1, y0: a3.y0, y1: a3.y1, thick: 'wall', mat: 'rock', poly: makePoly(poly), ceil: o.extra.ceil });
}
const wallStrips = new Map();
for (const w of GROUND_WALLS) binInto(wallStrips, { x0: w.px0, x1: w.px1, z0: w.pz0, z1: w.pz1 }, w);
/** The ground walls that may be within PAD m of z (a pz strip; on a map with bin2d, of the cell of (x, z)). */
export const wallsNear = (z, x) => (CELL ? (wallStrips.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE) : (wallStrips.get(Math.floor(z / STRIP)) || NONE));
/** Distance in plan from (x, z) to a wall (0 inside a square), and the outward normal. */
const _pq = { d: 0, nx: 0, nz: 0 };
export function wallDist(w, x, z) {
  if (w.kind === 'poly') { polyQuery(w.poly, x, z, _pq); return _pq.d > 0 ? { d: _pq.d, nx: _pq.nx, nz: _pq.nz } : { d: 0, nx: 0, nz: 0 }; }
  if (w.kind === 'box') {
    const qx = Math.min(w.px1, Math.max(w.px0, x)), qz = Math.min(w.pz1, Math.max(w.pz0, z));
    const d = hyp(x - qx, z - qz);
    return d > 1e-9 ? { d, nx: (x - qx) / d, nz: (z - qz) / d } : { d: 0, nx: 0, nz: 0 };
  }
  const [ax, az] = w.a, [bx, bz] = w.b, ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), qx = ax + ex * t, qz = az + ez * t;
  const d = hyp(x - qx, z - qz) - w.half;
  const l = hyp(x - qx, z - qz) || 1;
  return { d: Math.max(0, d), nx: (x - qx) / l, nz: (z - qz) / l };
}
/** The bottom and top of a wall at (x, z) (a fence follows the hill: its span where the point is along it). */
export function wallSpan(w, x, z) {
  if (w.kind === 'box' || w.kind === 'poly') return [w.y0, w.y1];
  const [ax, az] = w.a, [bx, bz] = w.b, ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), y = w.ya + (w.yb - w.ya) * t;
  return [y - w.r, y + w.r];
}
/** The ground wall a body standing at (x, footY, z) is inside, or null. */
export function wallAt(x, z, footY) {
  for (const w of wallsNear(z, x)) {
    if (w.ceil) continue; // (a roof's underside is met by rider.js wallInReach only)
    if (x < w.px0 || x > w.px1 || z < w.pz0 || z > w.pz1) continue;
    const [y0, y1] = wallSpan(w, x, z);
    if (footY + 1.5 < y0 || footY > y1 - 0.3) continue;
    if (wallDist(w, x, z).d <= 0) return w;
  }
  return null;
}
