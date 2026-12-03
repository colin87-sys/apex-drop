// Park v2 step 4: the main line's features above and below the Scrap Garden as grey boxes (PLAN-v2 section 8,
// step 4: "grey boxes are fine"; step 7 dresses them). Built from the layout only: the boxes and slabs, the street
// rails, ledges, pipe and wall-ride copings, the stair props, the bonk panel, the scenery boxes and cables, the
// paint lines on the Last Send's landing, the finish arch and the lift gates. One PropBuilder per zone, so a
// zone out of view is culled whole. The kickers, quarters and banks are snow (render/tiles.js).
import * as THREE from 'three';
import { PropBuilder, lin } from './builder.js';
import { addPaintedTube, addPosts } from './rails.js';
import { BOXES, BONKS, STAIR_PROPS, SCENERY_BOXES, SCENERY_CABLES, PAINT_LINES, FINISH, LIFT_GATES, ZONES } from '../../park/layout.js';
import { SOLIDS } from '../../park/solids.js';
import { RAIL_PATHS } from '../../park/rails.js';
import { groundAt, snowAt } from '../../park/terrain.js';
import { PALETTE } from '../../config.js';

const P = PALETTE;
const W = (x, y, z) => new THREE.Vector3(x, y, -z); // park axes -> world
const GREY = { colour: lin('#a9adb5'), rust: 0.04, chip: 0.25, cap: 1 };
const GREY_DARK = { colour: lin('#7b7e88'), rust: 0.1, chip: 0.2, cap: 1 };
const steel = (hex = '#8f949c') => ({ colour: lin(hex), rust: 0.4, chip: 0.2, cap: 0.6 });
const RAIL_COLOUR = { pink: P.pink, cyan: P.cyan, lime: P.lime, orange: P.orange, craneYellow: P.craneYellow };

/** The builder key for a park pz: the zone's name (the zone table), or 'mainline' off it. */
const zoneKey = (pz) => (ZONES.find((z) => pz >= z.pz[0] && pz < z.pz[1]) || { name: 'mainline' }).name;

/** A box standing on the snow (or `on` metres above it), park centre c, sizes sx, sz, height H. */
function standingBox(pb, b, opts) {
  const [cx, cz] = b.c, hx = b.sx / 2, hz = b.sz / 2;
  const low = Math.min(snowAt(cx - hx, cz - hz), snowAt(cx + hx, cz - hz), snowAt(cx - hx, cz + hz), snowAt(cx + hx, cz + hz));
  const high = Math.max(snowAt(cx - hx, cz - hz), snowAt(cx + hx, cz - hz), snowAt(cx - hx, cz + hz), snowAt(cx + hx, cz + hz));
  const y0 = b.on !== undefined ? high + b.on : low - 0.3;
  const y1 = b.on !== undefined ? y0 + b.H : high + b.H;
  pb.box(cx - hx, y0, -(cz - hz), cx + hx, y1, -(cz + hz), opts);
}

/** Stairs laid on the snow ramp under them: one tread per step, each standing on the snow at its front edge. */
function stairProp(pb, s) {
  for (let i = 0; i < s.steps; i++) {
    const za = s.pz0 + ((s.pz1 - s.pz0) * i) / s.steps, zb = s.pz0 + ((s.pz1 - s.pz0) * (i + 1)) / s.steps;
    const cx = (s.px0 + s.px1) / 2;
    const top = snowAt(cx, za) + 0.02;
    pb.box(s.px0, Math.min(snowAt(cx, zb), top) - 0.6, -za, s.px1, top, -zb, i % 2 ? GREY : GREY_DARK);
  }
  // the side walls
  for (const x of [s.px0 - 0.25, s.px1]) {
    pb.box(x, snowAt(x, s.pz1) - 0.3, -s.pz0, x + 0.25, snowAt(x, s.pz0) + 0.4, -s.pz1, GREY_DARK);
  }
}

function railProp(pb, path) {
  const r = path.rail;
  const L = path.length;
  // segments: one per straight span, six per span of a bent one (the Garden's rails use 4 per metre)
  const spans = Math.max(1, (path.ctrl ? path.ctrl.length : 2) - 1);
  const segs = spans === 1 ? 1 : spans * 6;
  if (r.shape === 'wall') {
    // a wall ride's coping: a thin steel lip along the path, just proud of the slab
    addPaintedTube(pb, path, { colour: '#5d626c', radius: 0.05, radial: 6, segs });
    return;
  }
  if (r.shape === 'ledge' || r.shape === 'angle') {
    // a concrete ledge (or the Longhouse's roof angle) under the riding line
    const a = path.pts, n = a.length / 3;
    for (let i = 0; i < n - 1; i++) {
      const x0 = a[i * 3], z0 = a[i * 3 + 2], x1 = a[i * 3 + 3], z1 = a[i * 3 + 5], y = Math.min(a[i * 3 + 1], a[i * 3 + 4]);
      const w = r.shape === 'angle' ? 0.12 : (r.d || 0.4) / 2;
      const g = r.shape === 'angle' ? y - 0.15 : groundAt((x0 + x1) / 2, (z0 + z1) / 2) - 0.3;
      pb.box(Math.min(x0, x1) - w, g, -Math.min(z0, z1), Math.max(x0, x1) + w, y, -Math.max(z0, z1), r.shape === 'angle' ? steel('#4b4f5a') : GREY);
    }
    return;
  }
  const rad = (r.d || 0.06) / 2;
  if (r.shape === 'pipe') {
    addPaintedTube(pb, path, { colour: '#6a6e7a', radius: rad, radial: 12, segs });
    addPosts(pb, path, { at: [0.6, L / 2, L - 0.6], top: rad * 2 - 0.02, size: 0.12, colour: '#3b3e46' });
    return;
  }
  addPaintedTube(pb, path, { colour: RAIL_COLOUR[r.colour] || P.pink, radius: rad, radial: 10, segs });
  const at = [0.3];
  for (let s = 4; s < L - 1; s += 4) at.push(s);
  at.push(L - 0.3);
  addPosts(pb, path, { at, top: rad * 2 - 0.01, size: 0.05 });
}

function paintLine(pb, l) {
  const step = 1;
  const colour = lin(l.colour);
  if (l.faint) colour.lerp(lin('#ffffff'), 0.55);
  for (let x = l.px0; x < l.px1; x += step) {
    const y0 = snowAt(x, l.pz - l.width / 2), y1 = snowAt(x + step, l.pz + l.width / 2);
    const y = Math.max(y0, y1) + 0.02;
    pb.box(x, y - 0.02, -(l.pz - l.width / 2), x + step, y, -(l.pz + l.width / 2), { colour, cap: 0, ink: false });
  }
}

function finishArch(pb, f) {
  const { px0, px1, pz, height } = f;
  const cols = [px0 - 0.8, px1];
  for (const x of cols) pb.box(x, snowAt(x + 0.4, pz) - 0.3, -(pz - 0.4), x + 0.8, snowAt(x + 0.4, pz) + height, -(pz + 0.4), steel('#3b3f48'));
  const top = Math.max(snowAt(px0, pz), snowAt(px1, pz)) + height;
  pb.box(px0 - 0.8, top - 1.6, -(pz - 0.3), px1 + 0.8, top, -(pz + 0.3), { colour: lin(P.pink), rust: 0.05, chip: 0.2, cap: 1 });
}

function liftGate(pb, g) {
  const [cx, cz] = g.at;
  const y = snowAt(cx, cz);
  for (const dx of [-2.2, 2.2]) pb.box(cx + dx - 0.15, y - 0.3, -(cz - 0.15), cx + dx + 0.15, y + 3.2, -(cz + 0.15), steel('#D9A22B'));
  pb.box(cx - 2.4, y + 3.0, -(cz - 0.2), cx + 2.4, y + 3.6, -(cz + 0.2), steel('#D9A22B'));
  // the lift's bullwheel post behind the gate
  pb.rod(W(cx, y - 0.3, cz + 4), W(cx, y + 9, cz + 4), 0.35, steel('#6a6e7a'), 10);
  pb.rod(W(cx - 2, y + 9, cz + 4), W(cx + 2, y + 9, cz + 4), 0.6, steel('#3b3f48'), 12);
}

/** Build the main line's props. Returns { builders: { zoneName: PropBuilder } }. */
export function buildMainlineProps() {
  const builders = {};
  const pick = (pz) => (builders[zoneKey(pz)] ||= new PropBuilder());
  const mountain = new Set(BOXES.filter((b) => b.zone && b.zone !== 'garden').map((b) => b.id));
  for (const s of SOLIDS) {
    if (!mountain.has(s.id)) continue;
    const opts = s.kind === 'building' ? GREY_DARK : s.kind === 'box' ? steel('#6a6e7a') : GREY;
    pick((s.pz0 + s.pz1) / 2).box(s.px0, s.bottom, -s.pz0, s.px1, s.top, -s.pz1, opts);
  }
  for (const path of RAIL_PATHS) if (path.rail.zone && path.rail.zone !== 'garden') railProp(pick(path.pts[2]), path);
  for (const s of STAIR_PROPS) stairProp(pick(s.pz0), s);
  for (const b of BONKS) {
    if (!b.zone || b.zone === 'garden') continue;
    const [x, z] = b.at, y = snowAt(x, z);
    pick(z).box(x - (b.r || 0.6), y - 0.3, -(z - 0.05), x + (b.r || 0.6), y + (b.height || 1), -(z + 0.05), { colour: lin(P.orange), rust: 0.2, chip: 0.4, cap: 1 });
  }
  for (const b of SCENERY_BOXES) standingBox(pick(b.c[1]), b, { colour: lin(b.colour || '#a9adb5'), rust: 0.3, chip: 0.3, cap: 1 });
  for (const c of SCENERY_CABLES) {
    const [ax, az, ah] = c.from, [bx, bz, bh] = c.to;
    pick(az).rod(W(ax, snowAt(ax, az) + ah, az), W(bx, snowAt(bx, bz) + bh, bz), 0.03, { colour: lin('#2a2c31'), cap: 0, ink: false }, 5);
  }
  for (const l of PAINT_LINES) paintLine(pick(l.pz), l);
  finishArch(pick(FINISH.pz), FINISH);
  for (const g of LIFT_GATES) liftGate(pick(g.at[1]), g);
  return { builders };
}
