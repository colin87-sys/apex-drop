// Park v2: the mountain's props above and below the Scrap Garden, themed after the video's features with our own
// art (docs-plan/PLAN-v2.md section 3; the reference frames are in docs-plan/V2-CHANGES.md, "Feature fidelity").
// Dark or saturated against the white snow: painted lip, side and deck lines on every kicker, black feather
// flags, truss floodlight towers, orange catch fences; concrete, timber chalets, glass, painted steel, junk.
// Each line has its own colour so the three lines read apart from the summit: the main line pink, the Yard
// (left, the construction side) yellow, the Courts (right, the village and sport side) cyan.
// One PropBuilder per zone, so a zone out of view is culled whole. The kickers, quarters and banks are snow
// (render/tiles.js); everything here sits on them.
import * as THREE from 'three';
import { PropBuilder, lin, WOBBLE_IDS } from './builder.js';
import { addPaintedTube, addPosts } from './rails.js';
import { buildContainer } from './container.js';
import { lattice, beam, rng } from './parts.js';
import {
  BOXES, BONKS, KICKERS, QUARTERS, STAIR_PROPS, SCENERY_BOXES, SCENERY_CABLES, PAINT_LINES, PAINT_PATHS, FINISH, LIFT_GATES, ZONES, TERRAFORM, MAP_ID,
} from '../../park/layout.js';
import { SOLIDS } from '../../park/solids.js';
import { seamWalls } from '../../park/seams.js';
import { RAIL_PATHS } from '../../park/rails.js';
import { groundAt, snowAt } from '../../park/terrain.js';
import { quarterExtent, rotFrame, toWorldFrame } from '../../park/footprints.js';
import { COURT_GATE } from '../../park/colliders.js';
import { PALETTE, FIDELITY } from '../../config.js';
import { SKINS } from '../../park/layout/identity.js';
import { skinOf } from '../../park/zones.js';
import { RAIL_Q_BY_ID, railAt } from '../../sim/railQuery.js';
import { decalQuad } from './decals.js';
import { atlasRect, ATLAS_WORDS } from '../graffiti.js';
import { THEMES } from '../../park/layout/themes.js';
import { buildObjectProps } from './objects.js';

const P = PALETTE;
const W = (x, y, z) => new THREE.Vector3(x, y, -z); // park axes -> world
// ink (the outline hull) only where a part asks for it: the big silhouettes (the triangle budget, PLAN-v2 section 7)
const m = (hex, { rust = 0.1, chip = 0.2, cap = 1, ink = false } = {}) => ({ colour: lin(hex), rust, chip, cap, ink });
const mi = (hex, o = {}) => m(hex, { ...o, ink: true });
const C = {
  concrete: '#9b9ea4', concreteDark: '#62666d', concreteDeep: '#4a4e55', steel: '#2c2f36', steelMid: '#5d626c',
  chrome: '#dfe4ea', wood: '#6b4a32', woodDark: '#43301f', snow: '#f4f7ff', glass: '#2f526b', glassLight: '#6f97b2',
  black: '#1d1f24', white: '#f2f3f5', yellow: '#F2B705', red: '#B5432F', blue: '#2F6DB5', teal: '#1FA6A0',
};
const MURAL = [P.pink, P.cyan, '#F5C518', P.lime, P.orange, '#8E4F9E', '#ffffff'];
const RAIL_COLOUR = { pink: P.pink, cyan: P.cyan, lime: P.lime, orange: P.orange, craneYellow: P.craneYellow, chrome: C.chrome, black: C.black, white: C.white };

/** The line a point belongs to, by its colour: the Yard (left) yellow, the Courts (right) cyan, the main pink. */
const lineColour = (px) => (px < -50 ? '#F5C518' : px > 50 ? P.cyan : P.pink);

/** The builder key for a park point: its zone's name (the zone table, px and pz), or 'mainline' off it. */
const zoneKey = (pz, px) => (ZONES.find((z) => pz >= z.pz[0] && pz < z.pz[1] && px >= z.px[0] && px < z.px[1]) || { name: 'mainline' }).name;

/** The lowest and highest snow under a rectangle (park centre, half sizes). */
function snowSpan(cx, cz, hx, hz) {
  const s = [snowAt(cx - hx, cz - hz), snowAt(cx + hx, cz - hz), snowAt(cx - hx, cz + hz), snowAt(cx + hx, cz + hz), snowAt(cx, cz)];
  return [Math.min(...s), Math.max(...s)];
}

// ---------------------------------------------------------------------------------------------------------
// Paint on the snow
// ---------------------------------------------------------------------------------------------------------
/** A painted strip laid on the snow along park points [[px, pz], ...], a few centimetres proud of it. */
function ribbon(pb, pts, width, hex, lift = 0.07) {
  const pos = [];
  const v = pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
    const nx = -tz / l * width / 2, nz = tx / l * width / 2;
    const y = (px, pz) => snowAt(px, pz) + lift;
    return [[x + nx, y(x + nx, z + nz), z + nz], [x - nx, y(x - nx, z - nz), z - nz]];
  });
  const q = (a, b, c, d) => { for (const p of [a, b, c, a, c, d]) pos.push(p[0], p[1], -p[2]); };
  for (let i = 0; i + 1 < v.length; i++) {
    const [l0, r0] = v[i], [l1, r1] = v[i + 1];
    q(l0, r0, r1, l1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  pb.add(g, { colour: lin(hex), rust: 0, chip: 0.15, cap: 0, ink: false });
}
const line = (x0, z0, x1, z1, step = 1) => {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
  return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]);
};

/** The video's lip markings: a line along the lip and both edges of the ramp, and the deck's edges and knuckle. */
function kickerMarks(pb, k) {
  if (k.rot) return;
  const hex = lineColour(k.c[0]);
  const cx = k.c[0], half = k.W / 2 - 0.12, lip = k.c[1], z0 = lip - k.L;
  const w = k.W >= 10 ? 0.22 : 0.16;
  ribbon(pb, line(cx - half, lip - 0.12, cx + half, lip - 0.12, 1.5), w, hex);
  for (const s of [-1, 1]) {
    ribbon(pb, line(cx + s * half, z0 + k.L * 0.2, cx + s * half, lip - 0.12, 1.2), w, hex);
    if (k.deck) ribbon(pb, line(cx + s * half, lip, cx + s * half, lip + k.deck - 0.3, 2), w, hex);
  }
  if (k.deck) ribbon(pb, line(cx - half, lip + k.deck - 0.4, cx + half, lip + k.deck - 0.4), w * 0.7, hex);
}

/** A kicker cluster's seam wall (park/seams.js): a thin snow side wall on the lower member's side of the seam, from
 *  its snow up to the taller face, with a painted line along its top (the video's pink-edged side walls). It covers
 *  the half-metre slope the snow grid draws at the step. */
const SEAM_T = 0.5; // m across: the widest slope the snow grid can draw at a seam (a split cell)
function seamWall(pb, w) {
  const pos = [], paint = [];
  const q = (out, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) out.push(p[0], p[1], -p[2]); };
  for (let i = 0; i + 1 < w.pts.length; i++) {
    const [z0, t0, b0, s] = w.pts[i], [z1, t1, b1] = w.pts[i + 1];
    const xo = w.x + s * SEAM_T;
    // the outer face (toward the lower member), sunk 5 cm into its snow, and the top
    const a = [xo, b0 - 0.05, z0], b = [xo, b1 - 0.05, z1], c = [xo, t1, z1], d = [xo, t0, z0];
    if (s > 0) q(pos, a, b, c, d); else q(pos, b, a, d, c);
    const e = [w.x, t0, z0], f = [w.x, t1, z1];
    if (s > 0) q(pos, e, d, c, f); else q(pos, d, e, f, c);
    // the painted line along the top's outer edge
    const xi = w.x + s * (SEAM_T - 0.14);
    const g = [xi, t0 + 0.01, z0], h = [xi, t1 + 0.01, z1], k = [xo, t1 + 0.01, z1], l = [xo, t0 + 0.01, z0];
    if (s > 0) q(paint, g, l, k, h); else q(paint, l, g, h, k);
  }
  const geo = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return g; };
  pb.add(geo(pos), { colour: lin(C.snow), rust: 0, chip: 0, cap: 0, ink: false });
  pb.add(geo(paint), { colour: lin(lineColour(w.x)), rust: 0, chip: 0.15, cap: 0, ink: false });
}

// ---------------------------------------------------------------------------------------------------------
// Event kit: feather flags, floodlight towers, catch fences
// ---------------------------------------------------------------------------------------------------------
const FEATHER = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(0, 3.6); s.quadraticCurveTo(0.5, 3.7, 0.85, 3.2); s.quadraticCurveTo(1.0, 1.8, 0.6, 0.5); s.lineTo(0, 0.3);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 2 });
  g.translate(0, 0, -0.02);
  return g;
})();
const STRIPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(0.12, 1.4); s.lineTo(0.12, 2.9); s.lineTo(0.36, 2.85); s.lineTo(0.36, 1.35);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false });
  g.translate(0, 0, -0.035);
  return g;
})();
/** A black feather flag on a pole with a stripe in the line's colour; it faces up the hill. */
function flag(pb, px, pz, hex, lean = 1) {
  const y = snowAt(px, pz);
  pb.rod(W(px, y - 0.4, pz), W(px, y + 4.0, pz), 0.035, m(C.steel, { ink: false }), 4);
  const mtx = new THREE.Matrix4().makeRotationY(lean < 0 ? Math.PI : 0).setPosition(px, y + 0.35, -pz);
  pb.add(FEATHER.clone(), { colour: lin(C.black), cap: 0, sway: 0.6, matrix: mtx, ink: false });
  pb.add(STRIPE.clone(), { colour: lin(hex), cap: 0, ink: false, sway: 0.6, matrix: mtx });
}

/** A square truss floodlight tower with a lamp frame on top, facing the course. */
function floodTower(pb, px, pz, h = 13, face = 1) {
  const y = snowAt(px, pz) - 0.3;
  lattice(pb, W(px, y, pz), W(px, y + h, pz), { size: 0.8, bay: 2.6, m: 0.05, chord: 0.08, faces: [0, 2], opts: m('#c3c8cf', { rust: 0.2 }), braceOpts: m('#c3c8cf', { rust: 0.2, ink: false }) });
  const top = y + h;
  pb.box(px - 1.3, top, -(pz - 0.25), px + 1.3, top + 1.6, -(pz + 0.25), m(C.steel));
  for (let i = 0; i < 6; i++) {
    const lx = px - 0.85 + (i % 3) * 0.85, ly = top + 0.4 + Math.floor(i / 3) * 0.75;
    pb.box(lx - 0.33, ly - 0.28, -(pz - 0.28 * face), lx + 0.33, ly + 0.28, -(pz - 0.32 * face), { colour: lin('#fff4cf'), cap: 0, ink: false });
  }
}

/** An orange catch fence on posts along park points (every `step` m), 1.2 m tall. */
function catchFence(pb, pts, step = 6) {
  const along = [];
  for (let i = 0; i + 1 < pts.length; i++) along.push(...line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], step).slice(i ? 1 : 0));
  for (let i = 0; i < along.length; i++) {
    const [x, z] = along[i], y = snowAt(x, z);
    if (i % 2 === 0) pb.box(x - 0.04, y - 0.3, -(z - 0.04), x + 0.04, y + 1.35, -(z + 0.04), m(C.steel, { ink: false }));
    if (i + 1 < along.length) {
      const [x1, z1] = along[i + 1], y1 = snowAt(x1, z1);
      beam(pb, W(x, y + 0.65, z), W(x1, y1 + 0.65, z1), 0.03, 1.1, { colour: lin('#F07A22'), rust: 0, chip: 0.1, cap: 0, ink: false });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
// Buildings and junk
// ---------------------------------------------------------------------------------------------------------
/** A triangular prism roof over a rectangle: snow on the slopes, dark gables and eaves. Ridge along `axis`. */
function pitchedRoof(pb, cx, cz, sx, sz, y, rise, axis = 'z', over = 0.6) {
  const s = new THREE.Shape();
  const w = axis === 'z' ? sx / 2 + over : sz / 2 + over;
  s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(0, rise); s.lineTo(-w, 0);
  const L = axis === 'z' ? sz + over * 2 : sx + over * 2;
  const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false });
  g.translate(0, 0, -L / 2);
  if (axis === 'x') g.rotateY(Math.PI / 2);
  g.translate(cx, y, -cz);
  const snow = lin(C.snow), dark = lin(C.woodDark);
  pb.add(g, { colour: (p, n) => (n.y > 0.25 ? snow : dark), rust: 0, chip: 0.1, cap: 0 });
}

/** A timber chalet: dark wood walls, window rows, a snowy pitched roof. `storeys` of 2.7 m. */
function chalet(pb, cx, cz, sx, sz, { wall = C.wood, storeys = 2, y0 = null, roof = true, axis = 'z', seed = 1 } = {}) {
  const [lo] = snowSpan(cx, cz, sx / 2, sz / 2);
  const base = y0 ?? lo - 0.4;
  const top = base + 0.4 + storeys * 2.7;
  pb.box(cx - sx / 2, base, -(cz - sz / 2), cx + sx / 2, top, -(cz + sz / 2), mi(wall, { rust: 0.05, chip: 0.1 }));
  // a stone plinth and the windows: dark panes in light frames on the long sides
  pb.box(cx - sx / 2 - 0.05, base, -(cz - sz / 2 - 0.05), cx + sx / 2 + 0.05, base + 1.0, -(cz + sz / 2 + 0.05), m('#8a8580', { ink: false }));
  const r = rng(seed);
  const long = axis === 'z' ? sz : sx;
  const n = Math.max(1, Math.floor(long / 2.6));
  for (let f = storeys - 1; f < storeys; f++) {
    const wy = base + 0.4 + f * 2.7 + 1.0;
    for (let i = 0; i < n; i++) {
      if (r() < 0.25) continue;
      const t = -long / 2 + (i + 0.5) * long / n;
      for (const s of [-1, 1]) {
        if (axis === 'z') {
          const x = cx + s * (sx / 2 + 0.03);
          pb.box(x - 0.08, wy + 0.1, -(cz + t - 0.42), x + 0.08, wy + 1.0, -(cz + t + 0.42), m('#1e2a33', { ink: false }));
        } else {
          const z = cz + s * (sz / 2 + 0.03);
          pb.box(cx + t - 0.42, wy + 0.1, -(z - 0.08), cx + t + 0.42, wy + 1.0, -(z + 0.08), m('#1e2a33', { ink: false }));
        }
      }
    }
  }
  if (roof) pitchedRoof(pb, cx, cz, sx, sz, top, Math.min(sx, sz) * 0.42, axis, 0.7);
  return top;
}

/** Concrete with seams, a coping and graffiti: the Blocktown slabs, the Shell's walls, the graffiti wall.
 *  Fidelity pass: the cast panels between the seams vary in tone (and darken toward the foot, where the snow
 *  wets them), with tie holes in rows; the graffiti is real pieces from the graffiti atlas (decals, see
 *  `graffitiOn`) where the face is long enough, a few slanted paint blocks where it is not. */
function concrete(pb, s, { hex = C.concreteDark, mural = true, seed = 3, coping = true } = {}) {
  const { px0, px1, pz0, pz1 } = s;
  const y0 = s.bottom, y1 = s.top;
  const alongZ = pz1 - pz0 > px1 - px0;
  const len = alongZ ? pz1 - pz0 : px1 - px0;
  const base = lin(hex), r0 = rng(seed * 7 + 1);
  const tones = Array.from({ length: Math.ceil(len / FIDELITY.PANEL) + 2 }, () => 1 + (r0() - 0.5) * 2 * FIDELITY.PANEL_TONE);
  const tc = new THREE.Color();
  const panel = (p, n) => {
    const t = alongZ ? -p.z - pz0 : p.x - px0;
    const k = tones[Math.max(0, Math.floor(t / FIDELITY.PANEL))] * (1 - FIDELITY.FOOT_DARK * Math.max(0, 1 - (p.y - y0) / 1.2));
    return tc.copy(base).multiplyScalar(Math.abs(n.y) > 0.5 ? 1.08 : k);
  };
  // the long faces in panels (so the tone steps at the seams), the ends and top whole
  const steps = Math.max(1, Math.round(len / FIDELITY.PANEL));
  for (let i = 0; i < steps; i++) {
    const a = (len * i) / steps, b = (len * (i + 1)) / steps;
    if (alongZ) pb.box(px0, y0, -(pz0 + a), px1, y1, -(pz0 + b), { colour: panel, rust: 0.08, chip: 0.25, cap: 1, ink: i === 0 || i === steps - 1 });
    else pb.box(px0 + a, y0, -pz0, px0 + b, y1, -pz1, { colour: panel, rust: 0.08, chip: 0.25, cap: 1, ink: i === 0 || i === steps - 1 });
  }
  if (coping) pb.box(px0 - 0.06, y1 - 0.18, -(pz0 - 0.06), px1 + 0.06, y1 + 0.04, -(pz1 + 0.06), m(C.concrete, { ink: false }));
  // form-work seams and tie holes
  for (let t = FIDELITY.PANEL; t < len - 0.5; t += FIDELITY.PANEL) {
    if (alongZ) for (const x of [px0 - 0.02, px1 + 0.02]) pb.box(x - 0.03, y0, -(pz0 + t - 0.04), x + 0.03, y1 - 0.2, -(pz0 + t + 0.04), m(C.concreteDeep, { ink: false }));
    else for (const z of [pz0 - 0.02, pz1 + 0.02]) pb.box(px0 + t - 0.04, y0, -(z - 0.03), px0 + t + 0.04, y1 - 0.2, -(z + 0.03), m(C.concreteDeep, { ink: false }));
  }
  if (y1 - y0 > 2.2 && len < 60) {
    for (let t = FIDELITY.PANEL / 2; t < len; t += FIDELITY.PANEL) for (const y of [y0 + (y1 - y0) * 0.35, y0 + (y1 - y0) * 0.75]) {
      if (alongZ) for (const x of [px0 - 0.015, px1 + 0.015]) pb.box(x - 0.02, y - 0.05, -(pz0 + t - 0.05), x + 0.02, y + 0.05, -(pz0 + t + 0.05), m(C.concreteDeep, { ink: false, cap: 0 }));
      else for (const z of [pz0 - 0.015, pz1 + 0.015]) pb.box(px0 + t - 0.05, y - 0.05, -(z - 0.02), px0 + t + 0.05, y + 0.05, -(z + 0.02), m(C.concreteDeep, { ink: false, cap: 0 }));
    }
  }
  if (!mural) return;
  const r = rng(seed);
  for (const side of [0, 1]) {
    // a real piece where the face is long enough (a decal), else two slanted paint blocks
    if (len >= FIDELITY.PIECE_MIN_LEN && y1 - y0 >= 1.6) {
      const h = Math.min(FIDELITY.PIECE_H, y1 - y0 - 0.6), w = Math.min(len - 1, h * 2.2);
      const t = 0.5 + w / 2 + r() * Math.max(0, len - w - 1);
      const foot = Math.max(snowAt(alongZ ? px0 : px0 + t, alongZ ? pz0 + t : pz0), y0);
      const yc = Math.min(y1 - 0.3 - h / 2, foot + 0.4 + h / 2);
      const word = ATLAS_WORDS[Math.floor(r() * ATLAS_WORDS.length)];
      const centre = alongZ ? W(side ? px1 + 0.03 : px0 - 0.03, yc, pz0 + t) : W(px0 + t, yc, side ? pz1 + 0.03 : pz0 - 0.03);
      const normal = alongZ ? new THREE.Vector3(side ? 1 : -1, 0, 0) : new THREE.Vector3(0, 0, side ? -1 : 1);
      (pb.decals ||= []).push(decalQuad(centre, normal, w, h, atlasRect(word)));
      continue;
    }
    let t = 0.8 + r() * 2;
    for (let k = 0; k < 2 && t < len - 2; k++) {
      const w = 1.6 + r() * 3.2, hgt = 1.0 + r() * Math.min(2.2, y1 - y0 - 1.5), base2 = Math.max(snowAt(alongZ ? px0 : px0 + t, alongZ ? pz0 + t : pz0), y0) + 0.3 + r() * 0.6;
      const hexm = MURAL[Math.floor(r() * MURAL.length)];
      if (alongZ) {
        const x = side ? px1 + 0.03 : px0 - 0.03;
        pb.box(x - 0.02, base2, -(pz0 + t), x + 0.02, base2 + hgt, -(pz0 + t + w), { colour: lin(hexm), cap: 0, ink: false });
      } else {
        const z = side ? pz1 + 0.03 : pz0 - 0.03;
        pb.box(px0 + t, base2, -(z - 0.02), px0 + t + w, base2 + hgt, -(z + 0.02), { colour: lin(hexm), cap: 0, ink: false });
      }
      t += w * (0.55 + r() * 0.6);
    }
  }
}

/** The Depot: a glass station on steel legs with a dark overhanging roof (the video's modern station). */
function glassStation(pb, s) {
  const { px0, px1, pz0, pz1, bottom: y0, top: y1 } = s;
  const legs = [];
  for (const x of [px0, px1]) for (const z of [pz0, (pz0 + pz1) / 2, pz1]) legs.push([x, z]);
  for (const [x, z] of legs) pb.box(x - 0.18, y0, -(z - 0.18), x + 0.18, y1, -(z + 0.18), m(C.steel));
  const g0 = y0 + (y1 - y0) * 0.35;
  pb.box(px0 + 0.1, y0, -(pz0 + 0.1), px1 - 0.1, g0, -(pz1 - 0.1), m(C.concreteDeep, { ink: false }));
  pb.box(px0 + 0.1, g0, -(pz0 + 0.1), px1 - 0.1, y1 - 0.5, -(pz1 - 0.1), { colour: (p, n) => lin(Math.abs(n.y) > 0.5 ? C.steel : C.glass).lerp(lin(C.glassLight), Math.max(0, n.x) * 0.35), rust: 0, chip: 0, cap: 0 });
  for (let x = px0 + 3; x < px1 - 1; x += 3) for (const z of [pz0 + 0.05, pz1 - 0.05]) pb.box(x - 0.05, g0, -(z - 0.06), x + 0.05, y1 - 0.5, -(z + 0.06), m(C.steel, { ink: false }));
  // the roof: a dark slab overhanging 2 m, a thin snow layer on top
  pb.box(px0 - 2, y1 - 0.5, -(pz0 - 2), px1 + 2, y1, -(pz1 + 2), m('#25282e'));
  pb.box(px0 - 1.9, y1, -(pz0 - 1.9), px1 + 1.9, y1 + 0.25, -(pz1 + 1.9), m(C.snow, { ink: false, cap: 0 }));
}

/** A dump truck facing down the hill (snow in its bed). */
function dumpTruck(pb, cx, cz, hex) {
  const [lo] = snowSpan(cx, cz, 1.7, 4);
  const y = lo - 0.2;
  pb.box(cx - 1.3, y + 0.6, -(cz - 4), cx + 1.3, y + 1.3, -(cz + 4), m(C.steel)); // chassis
  pb.box(cx - 1.6, y + 1.3, -(cz + 1.8), cx + 1.6, y + 3.4, -(cz + 3.9), m(hex, { rust: 0.3, chip: 0.4 })); // cab at the front
  pb.box(cx - 1.62, y + 2.4, -(cz + 2.9), cx + 1.62, y + 3.1, -(cz + 3.85), m('#1c2630', { ink: false }));
  pb.box(cx - 1.7, y + 1.3, -(cz - 4.0), cx + 1.7, y + 3.6, -(cz + 1.5), m(hex, { rust: 0.45, chip: 0.4 })); // bed
  pb.box(cx - 1.5, y + 3.6, -(cz - 3.8), cx + 1.5, y + 3.95, -(cz + 1.3), m(C.snow, { ink: false, cap: 0 }));
  for (const z of [-2.8, -1.4, 2.8]) for (const s of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.62, 0.62, 0.55, 12); g.rotateZ(Math.PI / 2);
    g.translate(cx + s * 1.45, y + 0.62, -(cz + z));
    pb.add(g, m('#1a1b1f', { rust: 0, chip: 0 }));
  }
}

/** The snowed-in excavator: tracks, a yellow body and cab, the boom and bucket resting in the snow. */
function excavator(pb, cx, cz, hex) {
  const y = snowSpan(cx, cz, 1.6, 3)[0] - 0.3;
  for (const s of [-1, 1]) pb.box(cx + s * 1.1 - 0.5, y, -(cz - 2.6), cx + s * 1.1 + 0.5, y + 1.0, -(cz + 2.6), m('#23252a'));
  pb.box(cx - 1.6, y + 1.0, -(cz - 2.2), cx + 1.6, y + 2.3, -(cz + 1.4), m(hex, { rust: 0.35, chip: 0.5 }));
  pb.box(cx - 1.55, y + 2.3, -(cz + 0.2), cx + 0.1, y + 4.0, -(cz + 1.6), m(hex, { rust: 0.3, chip: 0.4 }));
  pb.box(cx - 1.57, y + 2.9, -(cz + 0.3), cx + 0.12, y + 3.8, -(cz + 1.5), m('#1c2630', { ink: false }));
  const a = W(cx + 0.9, y + 2.3, cz + 1.0), b = W(cx + 0.9, y + 5.2, cz + 4.0), c = W(cx + 0.9, y + 1.0, cz + 6.2);
  beam(pb, a, b, 0.5, 0.6, m(hex, { rust: 0.4, chip: 0.4 }));
  beam(pb, b, c, 0.4, 0.5, m(hex, { rust: 0.4, chip: 0.4 }));
  pb.box(cx + 0.3, y + 0.2, -(cz + 5.6), cx + 1.5, y + 1.3, -(cz + 6.8), m(C.steel, { rust: 0.6 }));
  pb.box(cx - 1.5, y + 4.0, -(cz + 0.25), cx + 0.05, y + 4.3, -(cz + 1.55), m(C.snow, { ink: false, cap: 0 }));
}

/** A tower crane: a lattice mast, a jib toward `jib` (sign of x), a counter-jib with a weight, a cab. */
function towerCrane(pb, cx, cz, H, jib, hex, hookTo = null) {
  const y = snowAt(cx, cz) - 0.3, top = y + H;
  const o = m(hex, { rust: 0.25 }), ob = m(hex, { rust: 0.25, ink: false });
  lattice(pb, W(cx, y, cz), W(cx, top, cz), { size: 1.6, bay: 3.2, m: 0.07, chord: 0.12, opts: o, braceOpts: ob, faces: [0] });
  lattice(pb, W(cx, top + 0.8, cz), W(cx + jib * 26, top + 0.8, cz), { size: 1.2, bay: 3.4, m: 0.06, chord: 0.1, opts: o, braceOpts: ob, faces: [0] });
  lattice(pb, W(cx, top + 0.8, cz), W(cx - jib * 9, top + 0.8, cz), { size: 1.2, bay: 3.4, m: 0.06, chord: 0.1, opts: o, braceOpts: ob, faces: [0] });
  pb.box(cx - jib * 9 - 1.2, top - 1.4, -(cz - 0.9), cx - jib * 6.5, top + 0.2, -(cz + 0.9), m(C.concreteDark));
  pb.box(cx - 1.0, top - 2.2, -(cz + 0.8), cx + 1.0, top - 0.2, -(cz + 2.4), m(C.white));
  pb.rod(W(cx, top + 0.8, cz), W(cx, top + 5.5, cz), 0.12, o, 6);
  for (const s of [1, -1]) pb.rod(W(cx, top + 5.5, cz), W(cx + s * jib * (s > 0 ? 24 : 9), top + 1.4, cz), 0.04, m(C.steel, { ink: false }), 4);
  if (hookTo) pb.rod(W(hookTo[0], top + 0.3, hookTo[1]), W(hookTo[0], hookTo[2], hookTo[1]), 0.05, m(C.steel, { ink: false }), 4);
}

/** A school-bus shaped junk bus. */
function bus(pb, b) {
  const [cx, cz] = b.c, hx = b.sx / 2, hz = b.sz / 2;
  const [lo, hi] = snowSpan(cx, cz, hx, hz);
  const y = lo - 0.3, top = hi + b.H;
  pb.box(cx - hx, y + 0.5, -(cz - hz), cx + hx, top, -(cz + hz), m(b.colour, { rust: 0.35, chip: 0.5 }));
  pb.box(cx - hx - 0.03, top - 1.3, -(cz - hz + 1.2), cx + hx + 0.03, top - 0.5, -(cz + hz - 0.6), m('#1b2229', { ink: false }));
  pb.box(cx - hx - 0.04, y + 1.1, -(cz - hz), cx + hx + 0.04, y + 1.3, -(cz + hz), m(C.black, { ink: false }));
  pb.box(cx - hx + 0.1, top, -(cz - hz + 0.1), cx + hx - 0.1, top + 0.3, -(cz + hz - 0.1), m(C.snow, { ink: false, cap: 0 }));
}

/** A stack of crushed cars: flattened slabs in mixed colours, each with a dark window band. */
function crushedStack(pb, b, seed) {
  const [cx, cz] = b.c, hx = b.sx / 2, hz = b.sz / 2;
  const [lo] = snowSpan(cx, cz, hx, hz);
  const r = rng(seed);
  const cols = [b.colour, '#6A6E7A', '#B5432F', '#2F6DB5', '#E3DCC6', '#1FA6A0', '#D98A2B'];
  let y = lo - 0.3;
  const n = 4;
  for (let i = 0; i < n; i++) {
    const h = (b.H + 0.3) / n, dx = (r() - 0.5) * 0.3, dz = (r() - 0.5) * 0.3;
    pb.box(cx - hx + dx, y, -(cz - hz + dz), cx + hx + dx, y + h * 0.92, -(cz + hz + dz), m(cols[i ? Math.floor(r() * cols.length) : 0], { rust: 0.55, chip: 0.6 }));
    pb.box(cx - hx + dx + 0.4, y + h * 0.5, -(cz - hz + dz - 0.02), cx + hx + dx - 0.4, y + h * 0.8, -(cz + hz + dz + 0.02), m('#1b2229', { ink: false }));
    y += h;
  }
  pb.box(cx - hx + 0.1, y, -(cz - hz + 0.1), cx + hx - 0.1, y + 0.2, -(cz + hz - 0.1), m(C.snow, { ink: false, cap: 0 }));
}

/** A signpost with arrow panels in the lines' colours: [[hex, dir]] with dir -1 left, 0 down the hill, 1 right. */
function arrowSign(pb, cx, cz, arrows, h = 3.2) {
  const y = snowAt(cx, cz);
  const wd = arrows.length * 2.6;
  for (const s of [-1, 1]) pb.rod(W(cx + s * (wd / 2 - 0.3), y - 0.4, cz), W(cx + s * (wd / 2 - 0.3), y + h + 1.4, cz), 0.08, m(C.steel), 6);
  arrows.forEach(([hex, dir], i) => {
    const x = cx - wd / 2 + 1.3 + i * 2.6, yy = y + h;
    pb.box(x - 1.2, yy - 0.2, -(cz - 0.05), x + 1.2, yy + 1.6, -(cz + 0.05), m(hex, { rust: 0.05 }));
    const s = new THREE.Shape();
    s.moveTo(-0.7, -0.18); s.lineTo(0.2, -0.18); s.lineTo(0.2, -0.45); s.lineTo(0.7, 0); s.lineTo(0.2, 0.45); s.lineTo(0.2, 0.18); s.lineTo(-0.7, 0.18);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false });
    g.rotateZ(dir === 0 ? -Math.PI / 2 : dir < 0 ? Math.PI : 0);
    g.translate(x, yy + 0.7, -cz + 0.07);
    pb.add(g, { colour: lin(C.black), cap: 0, ink: false });
  });
}

/**
 * Lane themes L4 (FABLE-LANE-THEMES-PLAN 3.4, 3.5): a lane sign, an overhead board on two posts with one panel per way
 * ([theme, dir]): the theme's colour, its icon and word (a decal from the atlas, SIGN_FACES) and a black arrow under
 * them, -1 left, 0 down the hill, 1 right. Panels from 3.0 to 4.8 m, as colliders.js has them.
 */
function laneSign(pb, cx, cz, panels, subs = null) {
  const y = snowAt(cx, cz);
  const wd = panels.length * 2.6;
  for (const s of [-1, 1]) pb.rod(W(cx + s * (wd / 2 - 0.3), y - 0.4, cz), W(cx + s * (wd / 2 - 0.3), y + 5.2, cz), 0.08, m(C.steel), 6);
  pb.box(cx - wd / 2, y + 4.8, -(cz - 0.04), cx + wd / 2, y + 5.0, -(cz + 0.04), m(C.steel));
  panels.forEach(([theme, dir], i) => {
    const th = THEMES[theme], x = cx - wd / 2 + 1.3 + i * 2.6, yy = y + 3.0;
    pb.box(x - 1.22, yy, -(cz - 0.05), x + 1.22, yy + 1.8, -(cz + 0.05), m(th.hex, { rust: 0.04, chip: 0.2 }));
    // the face: icon and word in the top 1.1 m, facing up the hill
    (pb.decals ||= []).push(decalQuad(W(x, yy + 1.22, cz - 0.07), new THREE.Vector3(0, 0, 1), 2.3, 1.1, atlasRect(`SIGN ${th.word}`)));
    // round 2 N5 (plan 6.4 item 7): a second line under the word ("via BACKCOUNTRY"), the arrow moves to its left
    const sub = subs && subs[i];
    if (sub) (pb.decals ||= []).push(decalQuad(W(x + 0.27, yy + 0.4, cz - 0.07), new THREE.Vector3(0, 0, 1), 1.86, 0.93, atlasRect(sub)));
    const s = new THREE.Shape();
    s.moveTo(-0.5, -0.12); s.lineTo(0.12, -0.12); s.lineTo(0.12, -0.3); s.lineTo(0.5, 0); s.lineTo(0.12, 0.3); s.lineTo(0.12, 0.12); s.lineTo(-0.5, 0.12);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
    if (sub) g.scale(0.6, 0.6, 1);
    g.rotateZ(dir === 0 ? -Math.PI / 2 : dir < 0 ? Math.PI : 0);
    g.translate(sub ? x - 0.86 : x, yy + 0.38, -cz + 0.07);
    pb.add(g, { colour: lin(C.black), cap: 0, ink: false });
  });
}

/**
 * Round 2 N5 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 6.4): a wooden trail sign. A plank board on two round posts,
 * its face (graffiti.js TRAIL_FACES) toward the rider coming down the hill, the board's end cut to a point on the
 * side its route leaves (`side` -1 left, 1 right; 0 square). The warning (`warn`) is painted orange and has a black
 * edge. `poles`: crossed bamboo poles with an orange flag, stuck in the snow at those points (the Shelf's lip
 * corners). About 70 triangles, and 30 a pole pair.
 */
function trailSign(pb, b) {
  const [cx, cz] = b.c, y = snowAt(cx, cz), wd = b.sx, top = y + b.H, bh = 0.9;
  const wood = (hex) => ({ colour: lin(hex), rust: 0, chip: 0.4, cap: 1, ink: false });
  for (const s of [-1, 1]) pb.rod(W(cx + s * (wd / 2 - 0.3), y - 0.4, cz + 0.05), W(cx + s * (wd / 2 - 0.3), top, cz + 0.05), 0.06, wood('#5a4330'), 6);
  const face = b.warn ? '#F0A23A' : '#C9A26B';
  if (b.warn) pb.box(cx - wd / 2 - 0.05, top - bh - 0.25, -(cz - 0.02), cx + wd / 2 + 0.05, top - 0.15, -(cz + 0.03), wood(C.black));
  pb.box(cx - wd / 2, top - bh - 0.2, -(cz - 0.04), cx + wd / 2, top - 0.2, -(cz + 0.04), wood(face));
  if (b.side) {
    // the arrow end: a wedge of board past the post on the route's side
    const sh = new THREE.Shape();
    sh.moveTo(0, -bh / 2); sh.lineTo(0.45, 0); sh.lineTo(0, bh / 2);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false });
    if (b.side < 0) g.rotateY(Math.PI);
    g.translate(cx + b.side * wd / 2, top - 0.2 - bh / 2, -cz + (b.side < 0 ? 0.04 : -0.04));
    pb.add(g, wood(face));
  }
  (pb.decals ||= []).push(decalQuad(W(cx, top - 0.2 - bh / 2, cz - 0.05), new THREE.Vector3(0, 0, 1), wd - 0.1, (wd - 0.1) / 2, atlasRect(b.face)));
  for (const [px, pz] of b.poles || []) {
    const py = snowAt(px, pz);
    for (const s of [-1, 1]) pb.rod(W(px - s * 0.5, py - 0.3, pz), W(px + s * 0.5, py + 1.9, pz), 0.025, { colour: lin('#C9A96A'), cap: 0, ink: false }, 3);
    const g = new THREE.PlaneGeometry(0.5, 0.32);
    g.translate(px + 0.25, py + 1.6, -pz);
    pb.add(g, { colour: lin('#F07A1A'), cap: 0, ink: false, sway: 1 });
  }
}

/** Lane themes L4: a painted lane line on the snow (layout PAINT_PATHS), dashed so it reads as a road marking. */
function paintPath(pb, p) {
  for (let i = 0; i + 1 < p.pts.length; i += 2) ribbon(pb, [p.pts[i], p.pts[i + 1]], p.width, p.colour, 0.05);
}

// ---------------------------------------------------------------------------------------------------------
// Features
// ---------------------------------------------------------------------------------------------------------
/** Stairs laid on the snow ramp under them, with cheek walls (pink and dark on the Proving Line). */
function stairProp(pb, s) {
  const proving = s.id === 'PLS1';
  const tread = proving ? ['#3a3d45', '#2e3138'] : ['#a9acb2', '#8e9198'];
  const cheek = proving ? P.pink : C.concreteDark;
  const cx = (s.px0 + s.px1) / 2;
  for (let i = 0; i < s.steps; i++) {
    const za = s.pz0 + ((s.pz1 - s.pz0) * i) / s.steps, zb = s.pz0 + ((s.pz1 - s.pz0) * (i + 1)) / s.steps;
    const top = snowAt(cx, za) + 0.02;
    pb.box(s.px0, Math.min(snowAt(cx, zb), top) - 0.6, -za, s.px1, top, -zb, m(tread[i % 2], { ink: i === 0 }));
    if (i % 2 === 0) pb.box(s.px0, top - 0.04, -za, s.px1, top + 0.005, -(za + 0.12), m(proving ? '#F5C518' : '#d8d9dc', { ink: false, cap: 0 }));
  }
  for (const x of [s.px0 - 0.3, s.px1]) {
    pb.box(x, snowAt(x, s.pz1) - 0.3, -(s.pz0 - 0.5), x + 0.3, snowAt(x, s.pz0) + 1.0, -(s.pz1 + 0.5), m(cheek, { rust: 0.05, chip: 0.2 }));
  }
}

function railProp(pb, path) {
  const r = path.rail;
  const L = path.length;
  const spans = Math.max(1, (path.ctrl ? path.ctrl.length : 2) - 1);
  const segs = spans === 1 ? 1 : spans * 6;
  if (r.shape === 'wall') {
    addPaintedTube(pb, path, { colour: P.pink, radius: 0.05, radial: 6, segs, ink: false });
    return;
  }
  if (r.shape === 'ledge' || r.shape === 'angle') {
    const a = path.pts, n = a.length / 3;
    for (let i = 0; i < n - 1; i++) {
      const x0 = a[i * 3], z0 = a[i * 3 + 2], x1 = a[i * 3 + 3], z1 = a[i * 3 + 5], y = Math.min(a[i * 3 + 1], a[i * 3 + 4]);
      const w = r.shape === 'angle' ? 0.12 : (r.d || 0.4) / 2;
      const g = r.shape === 'angle' ? y - 0.15 : groundAt((x0 + x1) / 2, (z0 + z1) / 2) - 0.3;
      const zA = Math.min(z0, z1), zB = Math.max(z0, z1), xA = Math.min(x0, x1) - w, xB = Math.max(x0, x1) + w;
      pb.box(xA, g, -zA, xB, y, -zB, r.shape === 'angle' ? m('#3b3f48', { rust: 0.4 }) : m(C.concrete, { chip: 0.3 }));
      // a steel edge on the concrete
      if (r.shape === 'ledge') pb.box(xA - 0.01, y - 0.05, -zA, xB + 0.01, y + 0.005, -zB, m(C.steelMid, { ink: false, cap: 0 }));
    }
    return;
  }
  const rad = (r.d || 0.06) / 2;
  if (r.shape === 'pipe') {
    // the Smokestack (red and white bands) and the Tanker (teal)
    const hex = r.material === 'teal' ? C.teal : C.red;
    addPaintedTube(pb, path, { colour: hex, radius: rad, radial: 14, segs, ink: false });
    if (r.material !== 'teal') {
      for (let s = 1.5; s < L - 1; s += 4) {
        const i = Math.round((s / L) * (path.pts.length / 3 - 1));
        const x = path.pts[i * 3], y = path.pts[i * 3 + 1] - rad, z = path.pts[i * 3 + 2];
        const g = new THREE.CylinderGeometry(rad + 0.015, rad + 0.015, 0.9, 14); g.rotateX(Math.PI / 2); g.translate(x, y, -z);
        pb.add(g, { colour: lin(C.white), rust: 0.1, chip: 0.3, cap: 0, ink: false });
      }
    }
    addPosts(pb, path, { at: [0.6, L / 2, L - 0.6], top: rad * 2 - 0.02, size: 0.14, colour: '#3b3e46', ink: false });
    return;
  }
  const hex = RAIL_COLOUR[r.colour] || P.pink;
  addPaintedTube(pb, path, { colour: hex, radius: r.shape === 'flat' ? 0.05 : rad, radial: 8, square: r.shape === 'flat', segs, ink: false });
  const at = [0.3];
  for (let s = 8; s < L - 2; s += 8) at.push(s);
  at.push(L - 0.3);
  addPosts(pb, path, { at, top: rad * 2 - 0.01, size: 0.06, colour: r.colour === 'chrome' ? '#4a4e57' : P.rust, ink: false });
  // the long thin rail and the four bars carry orange panels beside them (the video's rail garden)
  if (r.id === 'PLR4' || /^PLR[A-D]$/.test(r.id)) {
    const a = path.pts, n = a.length / 3;
    const x0 = a[0] + 0.9, z0 = a[2], x1 = a[(n - 1) * 3] + 0.9, z1 = a[(n - 1) * 3 + 2];
    for (const [xa, za, xb, zb] of [[x0, z0 + 0.5, x1, z1 - 0.5]]) {
      const ya = snowAt(xa, za), yb = snowAt(xb, zb);
      beam(pb, W(xa, ya + 0.35, za), W(xb, yb + 0.35, zb), 0.05, 1.0, m(P.orange, { rust: 0.15, chip: 0.3 }));
    }
  }
}

function paintLine(pb, l) {
  const colour = lin(l.colour);
  if (l.faint) colour.lerp(lin('#ffffff'), 0.4);
  ribbon(pb, line(l.px0, l.pz, l.px1, l.pz), l.width, '#' + colour.getHexString(), 0.04);
}

function finishArch(pb, f) {
  const { px0, px1, pz, height } = f;
  const yb = Math.min(snowAt(px0, pz), snowAt(px1, pz)) - 0.3;
  const top = Math.max(snowAt(px0, pz), snowAt(px1, pz)) + height;
  const o = m('#d6dae0', { rust: 0.15 }), ob = m('#d6dae0', { rust: 0.15, ink: false });
  for (const x of [px0 - 0.6, px1 + 0.6]) lattice(pb, W(x, yb, pz), W(x, top, pz), { size: 1.0, bay: 2.0, faces: [0, 2], m: 0.06, chord: 0.1, opts: o, braceOpts: ob });
  lattice(pb, W(px0 - 1.1, top + 0.5, pz), W(px1 + 1.1, top + 0.5, pz), { size: 1.0, bay: 2.0, faces: [0, 2], m: 0.06, chord: 0.1, opts: o, braceOpts: ob });
  // the banner: pink with a black and white chequer band
  pb.box(px0 + 0.4, top - 2.2, -(pz - 0.08), px1 - 0.4, top - 0.1, -(pz + 0.08), m(P.pink, { rust: 0.02 }));
  for (let x = px0 + 0.4, i = 0; x < px1 - 0.5; x += 0.8, i++) {
    pb.box(x, top - 0.6, -(pz - 0.1), x + 0.8, top - 0.2, -(pz + 0.1), { colour: lin(i % 2 ? C.black : C.white), cap: 0, ink: false });
    pb.box(x, top - 2.1, -(pz - 0.1), x + 0.8, top - 1.7, -(pz + 0.1), { colour: lin(i % 2 ? C.white : C.black), cap: 0, ink: false });
  }
  for (const x of [px0 - 3, px1 + 3]) flag(pb, x, pz - 2, P.pink);
}

function liftGate(pb, g) {
  const [cx, cz] = g.at;
  const y = snowAt(cx, cz);
  for (const dx of [-2.2, 2.2]) pb.box(cx + dx - 0.15, y - 0.3, -(cz - 0.15), cx + dx + 0.15, y + 3.2, -(cz + 0.15), m('#D9A22B', { rust: 0.3 }));
  pb.box(cx - 2.4, y + 3.0, -(cz - 0.2), cx + 2.4, y + 3.6, -(cz + 0.2), m('#D9A22B', { rust: 0.3 }));
  pb.rod(W(cx, y - 0.3, cz + 4), W(cx, y + 9, cz + 4), 0.35, m(C.steelMid, { rust: 0.4 }), 10);
  pb.rod(W(cx - 2, y + 9, cz + 4), W(cx + 2, y + 9, cz + 4), 0.6, m(C.steel), 12);
}

/** A quarter's or a pipe wall's steel coping along its lip, and flags on its deck. */
function quarterProps(pb, q) {
  // a berm (the Luge): no coping; a row of flags along its deck marks the outside of the bend from up the hill
  if (q.berm) {
    const fr = q.rot ? rotFrame(q) : null, u = q.lipPx + (q.side || 1) * 1.2;
    for (let v = q.pz0 + 6; v < q.pz1 - 2; v += 8) { const p = fr ? toWorldFrame(fr, u, v) : [u, v]; flag(pb, p[0], p[1], lineColour(q.lipPx)); }
    return;
  }
  if (q.zone === 'garden' || q.bank || q.rot) return;
  const e = quarterExtent(q), s = e.side;
  const x = q.lipPx;
  const pts = [];
  for (let z = q.pz0 + 0.5; z <= q.pz1 - 0.5; z += Math.max(1, (q.pz1 - q.pz0) / 24)) pts.push([x, z]);
  const top = (z) => snowAt(x + s * 0.3, z);
  const rows = pts.map(([px, pz]) => W(px - s * 0.06, top(pz) - 0.06, pz));
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rows), Math.max(2, rows.length), 0.07, 6, false);
  pb.add(g, m(C.chrome, { rust: 0.05, chip: 0.3, cap: 0 }));
  if (/^BTQ/.test(q.id)) {
    // the parapets: a concrete wall behind the lip
    const x0 = s > 0 ? x + 0.2 : x - 0.8, x1 = s > 0 ? x + 0.8 : x - 0.2;
    pb.box(x0, snowAt(x, q.pz0) - 3, -q.pz0, x1, Math.max(top(q.pz0), top(q.pz1)) + 0.9, -q.pz1, m(C.concrete, { chip: 0.25 }));
  }
  const hex = lineColour(x);
  const every = q.pipe ? 48 : 16;
  for (let z = q.pz0 + 4; z < q.pz1; z += every) flag(pb, x + s * 1.6, z, hex);
}

/** The courts: a green tennis court and an orange hardwood deck showing through the snow, white lines. */
function courtFloor(pb, t) {
  const tennis = t.id === 'COURT-1';
  const { px0, px1, pz0, pz1 } = t;
  const y = (x, z) => snowAt(x, z) + 0.03;
  const floor = tennis ? '#2f8a5b' : '#c9813f';
  const n = 6;
  for (let i = 0; i < n; i++) {
    const za = pz0 + 1 + (pz1 - pz0 - 2) * i / n, zb = pz0 + 1 + (pz1 - pz0 - 2) * (i + 1) / n;
    const ya = Math.max(y(px0 + 1, za), y(px1 - 1, za)), yb = Math.max(y(px0 + 1, zb), y(px1 - 1, zb));
    beam(pb, W((px0 + px1) / 2, ya - 0.04, za), W((px0 + px1) / 2, yb - 0.04, zb), px1 - px0 - 2, 0.08, { colour: lin(floor), rust: 0, chip: 0.2, cap: 0, ink: false });
  }
  const wl = (x0, z0, x1, z1) => ribbon(pb, line(x0, z0, x1, z1, 2), 0.12, '#ffffff', 0.06);
  const ix0 = px0 + 3, ix1 = px1 - 3, iz0 = pz0 + 3, iz1 = pz1 - 3;
  wl(ix0, iz0, ix1, iz0); wl(ix0, iz1, ix1, iz1); wl(ix0, iz0, ix0, iz1); wl(ix1, iz0, ix1, iz1);
  if (tennis) { wl((ix0 + ix1) / 2, iz0, (ix0 + ix1) / 2, iz1); wl(ix0, (iz0 + iz1) / 2, ix1, (iz0 + iz1) / 2); }
  else ribbon(pb, line(ix0, (iz0 + iz1) / 2, ix1, (iz0 + iz1) / 2, 2), 0.12, '#ffffff', 0.06);
  // chain-link fence on the long sides of the tennis court
  if (tennis) for (const x of [px0 - 0.5, px1 + 0.5]) {
    const z1 = x > px1 ? COURT_GATE : pz1; // (physics audit C3: a gate on the right, the fence is solid on the snow)
    for (let z = pz0; z <= z1; z += 4) pb.box(x - 0.04, snowAt(x, z) - 0.3, -(z - 0.04), x + 0.04, snowAt(x, z) + 3, -(z + 0.04), m(C.steel, { ink: false }));
    beam(pb, W(x, snowAt(x, pz0) + 1.6, pz0), W(x, snowAt(x, z1) + 1.6, z1), 0.02, 2.6, { colour: lin('#3d4a44'), cap: 0, ink: false });
  }
}

/** Fidelity pass: The Spiral (YDR5) as the video's curved concrete stair: treads stepping down the curve under the
 *  rail (the snow under them is ridden), a cheek wall on each side, and a blue handrail on the inside edge too. */
function spiralStairs(pb, railId = 'YDR5') {
  const q = RAIL_Q_BY_ID[railId];
  if (!q) return;
  const a = {}, b = {}, F = FIDELITY;
  const n = Math.max(2, Math.round(q.length / F.SPIRAL_TREAD));
  const inner = [];
  for (let i = 0; i < n; i++) {
    railAt(q, (q.length * i) / n, a); railAt(q, (q.length * (i + 1)) / n, b);
    const th = Math.hypot(a.tx, a.tz) || 1, lx = -a.tz / th, lz = a.tx / th; // left of travel (the inside of the curve)
    const cx = (x, z, o) => [x + lx * o, z + lz * o];
    const [ax, az] = cx(a.x, a.z, F.SPIRAL_W / 2), [bx, bz] = cx(b.x, b.z, F.SPIRAL_W / 2);
    const top = snowAt(ax, az) + 0.03;
    beam(pb, W(ax, top - 0.35, az), W(bx, top - 0.35, bz), F.SPIRAL_W + 0.3, 0.7, { colour: lin(i % 2 ? '#9fa2a8' : '#b4b7bc'), rust: 0.05, chip: 0.3, cap: 1, ink: i === 0 });
    // nosing stripe
    beam(pb, W(ax, top + 0.005, az), W(ax + (bx - ax) * 0.12, top + 0.005, az + (bz - az) * 0.12), F.SPIRAL_W + 0.3, 0.02, { colour: lin('#e3e4e6'), cap: 0, ink: false });
    for (const o of [-0.25, F.SPIRAL_W + 0.25]) {
      const [wx, wz] = cx(a.x, a.z, o), [vx, vz] = cx(b.x, b.z, o);
      beam(pb, W(wx, top - 0.5, wz), W(vx, top - 0.5, vz), 0.35, 1.5, { colour: lin(C.concreteDark), rust: 0.06, chip: 0.2, cap: 1, ink: true });
    }
    const [ix, iz] = cx(a.x, a.z, F.SPIRAL_W);
    inner.push(W(ix, snowAt(ix, iz) + 0.95, iz));
  }
  // the inside handrail: blue tube on posts
  for (let i = 0; i + 1 < inner.length; i++) pb.rod(inner[i], inner[i + 1], 0.045, m('#2F6DB5', { rust: 0.1, chip: 0.3, ink: false }), 6);
  for (let i = 0; i < inner.length; i += 2) pb.rod(inner[i], inner[i].clone().setY(inner[i].y - 1.2), 0.035, m('#2F6DB5', { ink: false }), 5);
}

/** Fidelity pass: the Sump as a splash pad: a concrete rim round the bowl, a tiled blue floor with a painted ring
 *  and spray nozzles. */
function splashPad(pb, bowl) {
  const [cx, cz] = bowl.c, R = bowl.r, F = FIDELITY;
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
    const p0 = [cx + Math.cos(a0) * (R + 0.35), cz + Math.sin(a0) * (R + 0.35)], p1 = [cx + Math.cos(a1) * (R + 0.35), cz + Math.sin(a1) * (R + 0.35)];
    const y = Math.max(snowAt(...p0), snowAt(...p1));
    beam(pb, W(p0[0], y - 0.15, p0[1]), W(p1[0], y - 0.15, p1[1]), 0.6, 0.5, { colour: lin(i % 2 ? '#a7aab0' : '#9a9da3'), rust: 0.05, chip: 0.25, cap: 1, ink: true });
  }
  const yb = snowAt(cx, cz) + 0.04;
  const floorR = R * F.SPLASH_FLOOR;
  const disc = new THREE.CircleGeometry(floorR, 24).rotateX(-Math.PI / 2).translate(cx, yb, -cz);
  pb.add(disc, { colour: (p) => lin(((Math.floor(p.x * 2) + Math.floor(p.z * 2)) & 1) ? '#3FA9D6' : '#57BEE6'), cap: 0, ink: false });
  const ring = new THREE.RingGeometry(floorR * 0.55, floorR * 0.62, 24).rotateX(-Math.PI / 2).translate(cx, yb + 0.01, -cz);
  pb.add(ring, { colour: lin('#F5C518'), cap: 0, ink: false });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, x = cx + Math.cos(a) * floorR * 0.8, z = cz + Math.sin(a) * floorR * 0.8;
    pb.rod(W(x, snowAt(x, z) - 0.1, z), W(x, snowAt(x, z) + 0.45, z), 0.09, m(C.chrome, { rust: 0, chip: 0, ink: false }), 6);
  }
}

/** Fidelity pass: the Courts' sport dressing: a net across the tennis court, and beyond the courts a pool (iced
 *  blue water, white coping, ladders) with a slide tower and two twisting slides into it. Scenery only. */
function courtNet(pb, t) {
  const { px0, px1, pz0, pz1 } = t;
  const z = (pz0 + pz1) / 2;
  // two halves, with a gap where the Courts line crosses (px 111 to 119): scenery, nothing to hit
  for (const [xa, xb] of [[px0 + 1.5, 111], [119, px1 - 1.5]]) {
    for (const x of [xa, xb]) pb.rod(W(x, snowAt(x, z) - 0.1, z), W(x, snowAt(x, z) + 1.1, z), 0.05, m(C.steel, { ink: false }), 6);
    const ya = snowAt(xa, z), yb = snowAt(xb, z);
    beam(pb, W(xa, ya + 0.62, z), W(xb, yb + 0.62, z), 0.03, 0.9, { colour: lin('#22252b'), cap: 0, ink: false });
    beam(pb, W(xa, ya + 1.06, z), W(xb, yb + 1.06, z), 0.06, 0.08, { colour: lin(C.white), cap: 0, ink: false });
  }
}
function poolAndSlides(pb) {
  const F = FIDELITY, [cx, cz] = F.POOL_AT, hx = F.POOL_SIZE[0] / 2, hz = F.POOL_SIZE[1] / 2;
  const y = Math.min(snowAt(cx - hx, cz - hz), snowAt(cx + hx, cz + hz), snowAt(cx - hx, cz + hz), snowAt(cx + hx, cz - hz));
  // basin walls (white coping), the water a flat icy blue a little below the coping, lane ropes
  pb.box(cx - hx - 0.5, y - 1.2, -(cz - hz - 0.5), cx + hx + 0.5, y + 0.25, -(cz - hz), m(C.white, { rust: 0, chip: 0.1 }));
  pb.box(cx - hx - 0.5, y - 1.2, -(cz + hz), cx + hx + 0.5, y + 0.25, -(cz + hz + 0.5), m(C.white, { rust: 0, chip: 0.1 }));
  pb.box(cx - hx - 0.5, y - 1.2, -(cz - hz), cx - hx, y + 0.25, -(cz + hz), m(C.white, { rust: 0, chip: 0.1 }));
  pb.box(cx + hx, y - 1.2, -(cz - hz), cx + hx + 0.5, y + 0.25, -(cz + hz), m(C.white, { rust: 0, chip: 0.1 }));
  pb.box(cx - hx, y - 1.2, -(cz - hz), cx + hx, y + 0.05, -(cz + hz), { colour: (p) => lin(Math.abs(((p.x - cx) * 0.7) % 2) < 1 ? '#5EC8E8' : '#4BB8DC'), rust: 0, chip: 0, cap: 0, ink: false });
  for (let x = cx - hx + 2.5; x < cx + hx - 1; x += 2.5) beam(pb, W(x, y + 0.08, cz - hz), W(x, y + 0.08, cz + hz), 0.08, 0.06, { colour: lin(x % 5 < 2.5 ? P.orange : C.white), cap: 0, ink: false });
  for (const x of [cx - hx + 1, cx + hx - 1]) { pb.rod(W(x - 0.25, y, cz - hz - 0.1), W(x - 0.25, y + 1, cz - hz - 0.1), 0.03, m(C.chrome, { ink: false }), 5); pb.rod(W(x + 0.25, y, cz - hz - 0.1), W(x + 0.25, y + 1, cz - hz - 0.1), 0.03, m(C.chrome, { ink: false }), 5); }
  // the slide tower: a scaffold on the far side, a deck, two slides twisting down into the pool
  const [tx, tz] = [cx + hx + 4, cz + hz + 2], H = F.SLIDE_H, ty = snowAt(tx, tz);
  for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) pb.rod(W(tx + ox, ty - 0.3, tz + oz), W(tx + ox, ty + H, tz + oz), 0.12, m(C.steelMid), 6);
  pb.box(tx - 2, ty + H, -(tz - 2), tx + 2, ty + H + 0.3, -(tz + 2), m(C.steel));
  for (const [k, hex] of [[0, P.orange], [1, '#F5C518']]) {
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18, ang = (k ? -1 : 1) * t * Math.PI * 1.6 + k * 1.2;
      const rr = 3.5 + t * 2;
      const x = tx - (hx * 0.9) * t + Math.cos(ang) * rr * (1 - t * 0.6), z = tz - hz * t * 0.8 + Math.sin(ang) * rr * (1 - t * 0.6) - k * 2;
      pts.push(W(x, ty + H - (H - 0.2) * t + 0.2, z));
    }
    for (let i = 0; i + 1 < pts.length; i++) pb.rod(pts[i], pts[i + 1], 0.55, m(hex, { rust: 0, chip: 0.15, ink: i % 3 === 0 }), 7);
    for (let i = 2; i < pts.length - 2; i += 4) pb.rod(pts[i], pts[i].clone().setY(snowAt(pts[i].x, -pts[i].z) - 0.3), 0.07, m(C.steelMid, { ink: false }), 5);
  }
}

/** A bonk target. */
function bonkProp(pb, b) {
  const [x, z] = b.at, y = snowAt(x, z);
  if (b.kind === 'hoop' || b.kind === 'bell') {
    // a bell on a post (world-objects plan 5.5: only rings look like rings): the post, a short arm over the line,
    // the bell hung from it with its clapper
    const top = y + b.height + 0.9;
    pb.rod(W(x, y - 0.3, z + 0.9), W(x, top, z + 0.9), 0.07, m(C.steelMid), 6);
    pb.rod(W(x, top, z + 0.9), W(x, top, z), 0.05, m(C.steelMid), 5);
    const bell = new THREE.CylinderGeometry(0.16, 0.38, 0.5, 12, 1, true); bell.translate(x, top - 0.3, -z);
    pb.add(bell, m('#C9A13B', { rust: 0.15, chip: 0.2 }));
    const cap = new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.translate(x, top - 0.05, -z);
    pb.add(cap, m('#C9A13B', { rust: 0.15, chip: 0.2 }));
    pb.rod(W(x, top - 0.1, z), W(x, top - 0.62, z), 0.04, m('#1a1b1f', { rust: 0, chip: 0 }), 5);
    return;
  }
  if (b.kind === 'lamp') {
    pb.rod(W(x, y - 0.3, z), W(x, y + b.height, z), 0.06, m('#F5C518', { rust: 0.3 }), 6);
    pb.box(x - 0.25, y + b.height, -(z - 0.25), x + 0.25, y + b.height + 0.4, -(z + 0.25), { colour: lin(P.orange), cap: 0 });
    return;
  }
  pb.box(x - (b.r || 0.6), y - 0.3, -(z - 0.05), x + (b.r || 0.6), y + (b.height || 1), -(z + 0.05), m(P.orange, { rust: 0.2, chip: 0.4 }));
}

/** Scenery boxes, by id or kind. */
function sceneryProp(pb, b, i) {
  const [cx, cz] = b.c, hx = b.sx / 2, hz = b.sz / 2;
  const [lo, hi] = snowSpan(cx, cz, hx, hz);
  const id = b.id, kind = b.kind;
  if (id === 'BF-CABIN1') return; // drawn with its stacked partner as one two-storey chalet
  if (id === 'BF-CABIN2') { chalet(pb, cx, cz, b.sx + 0.6, b.sz, { storeys: 2, wall: '#5a3b26', seed: 7 }); return; }
  if (id === 'BF-EXCAVATOR') return excavator(pb, cx, cz, b.colour);
  if (/^BF-TRUCK/.test(id)) return dumpTruck(pb, cx, cz, b.colour);
  if (/POLE/.test(id)) {
    pb.rod(W(cx, lo - 0.4, cz), W(cx, lo + b.H, cz), 0.16, m('#5a4632', { rust: 0 }), 7);
    pb.box(cx - 1.0, lo + b.H - 0.6, -(cz - 0.08), cx + 1.0, lo + b.H - 0.4, -(cz + 0.08), m('#5a4632'));
    return;
  }
  if (id === 'MAST') {
    const y = lo - 0.3;
    for (let k = 0; k < 3; k++) lattice(pb, W(cx, y + k * 10, cz), W(cx, y + (k + 1) * 10, cz), { size: 1.4, bay: 1.7, m: 0.06, chord: 0.1, opts: m(k % 2 ? C.white : '#D2412F', { rust: 0.15 }), braceOpts: m(k % 2 ? C.white : '#D2412F', { rust: 0.15, ink: false }) });
    for (const [h, s] of [[22, 1], [26, -1]]) { const g = new THREE.CylinderGeometry(0.9, 0.9, 0.3, 12); g.rotateZ(Math.PI / 2); g.translate(cx + s * 1.0, y + h, -cz); pb.add(g, m(C.white)); }
    pb.rod(W(cx, y + 30, cz), W(cx, y + 34, cz), 0.06, m(C.steel), 5);
    return;
  }
  if (id === 'LIFT-TOP') {
    const y = lo - 0.3;
    pb.box(cx - hx, y, -(cz - hz), cx + hx, hi + b.H - 1.5, -(cz + hz), m('#3b3f48'));
    pb.box(cx - hx + 0.2, hi + 1.2, -(cz - hz - 0.02), cx + hx - 0.2, hi + 3.2, -(cz + hz + 0.02), m(C.glass, { ink: false }));
    pb.box(cx - hx - 1, hi + b.H - 1.5, -(cz - hz - 1), cx + hx + 1, hi + b.H - 0.9, -(cz + hz + 1), m(b.colour, { rust: 0.2 }));
    const g = new THREE.CylinderGeometry(2.0, 2.0, 0.3, 18); g.translate(cx, hi + b.H, -cz); pb.add(g, m(C.steel));
    return;
  }
  if (id === 'BT-LINTEL') {
    const y = hi + b.on + 0.5;
    lattice(pb, W(cx - hx, y, cz), W(cx + hx, y, cz), { size: 1.0, bay: 1.3, m: 0.07, chord: 0.12, opts: m(C.red, { rust: 0.45 }), braceOpts: m(C.red, { rust: 0.45, ink: false }) });
    return;
  }
  if (id === 'BT-SNOWCAT') {
    const y = lo - 0.2;
    for (const s of [-1, 1]) pb.box(cx + s * 1.1 - 0.4, y, -(cz - 2.3), cx + s * 1.1 + 0.4, y + 0.9, -(cz + 2.3), m('#23252a'));
    pb.box(cx - 1.4, y + 0.9, -(cz - 2.2), cx + 1.4, y + 1.8, -(cz + 1.8), m(b.colour, { rust: 0.2, chip: 0.3 }));
    pb.box(cx - 1.2, y + 1.8, -(cz + 0.0), cx + 1.2, y + 2.9, -(cz + 1.6), m(b.colour, { rust: 0.2 }));
    pb.box(cx - 1.22, y + 2.0, -(cz + 0.1), cx + 1.22, y + 2.7, -(cz + 1.5), m('#1c2630', { ink: false }));
    pb.box(cx - 1.8, y + 0.2, -(cz + 2.5), cx + 1.8, y + 1.3, -(cz + 2.8), m('#c9ccd2'));
    pb.box(cx - 0.2, y + 2.9, -(cz + 0.7), cx + 0.2, y + 3.2, -(cz + 1.0), { colour: lin(P.orange), cap: 0 });
    return;
  }
  if (id === 'PL-PANEL') {
    for (let z = cz - hz; z < cz + hz - 1; z += 6) {
      const ya = snowAt(cx, z), yb = snowAt(cx, z + 5.6);
      beam(pb, W(cx, ya + 0.65, z), W(cx, yb + 0.65, z + 5.6), 0.08, 1.3, m(b.colour, { rust: 0.15, chip: 0.4 }));
      pb.box(cx - 0.05, ya - 0.3, -(z - 0.05), cx + 0.05, ya + 1.35, -(z + 0.05), m(C.steel, { ink: false }));
    }
    return;
  }
  if (id === 'PL-SIGN' || kind === 'billboard') {
    const y = lo - 0.3, top = hi + b.H;
    for (const s of [-1, 1]) pb.box(cx + s * (hx - 0.6) - 0.1, y, -(cz - 0.1), cx + s * (hx - 0.6) + 0.1, top - 0.2, -(cz + 0.1), m(C.steel));
    const h0 = top - Math.min(b.H * 0.6, 4);
    pb.box(cx - hx, h0, -(cz - 0.06), cx + hx, top, -(cz + 0.06), m(b.colour));
    // chevrons, or a mural on the billboard
    const r = rng(i + 11);
    for (let x = cx - hx + 0.3, k = 0; x < cx + hx - 0.6; x += kind === 'billboard' ? 2.4 : 0.8, k++) {
      const hexm = kind === 'billboard' ? MURAL[Math.floor(r() * MURAL.length)] : C.black;
      pb.box(x, h0 + 0.3, -(cz - 0.09), x + (kind === 'billboard' ? 2.0 : 0.4), top - 0.3, -(cz - 0.12), { colour: lin(hexm), cap: 0, ink: false });
    }
    return;
  }
  if (/^LS-STACK/.test(id)) return crushedStack(pb, b, i + 5);
  if (id === 'LS-BUS') return bus(pb, b);
  if (kind === 'chalet') { chalet(pb, cx, cz, b.sx, b.sz, { wall: b.colour, storeys: b.H > 4.8 ? 2 : 1, seed: i + 3, axis: b.sx > b.sz ? 'x' : 'z' }); return; }
  // zone themes Z3b: the snowed-in log cabin under The Cannon (CT-PUMP)
  if (kind === 'cabin') return logCabin(pb, { px0: cx - hx, px1: cx + hx, pz0: cz - hz, pz1: cz + hz, bottom: lo - 0.3, wallTop: lo - 0.3 + b.H * 0.72 }, { roof: 'pitched', colour: b.colour, seed: i + 5 });
  if (kind === 'hut' || kind === 'shed') {
    const top = lo - 0.3 + b.H;
    pb.box(cx - hx, lo - 0.3, -(cz - hz), cx + hx, top, -(cz + hz), m(b.colour, { rust: 0.45, chip: 0.4 }));
    // corrugation ribs on the uphill face
    for (let x = cx - hx + 0.3; x < cx + hx; x += 0.5) pb.box(x - 0.04, lo, -(cz - hz - 0.04), x + 0.04, top - 0.1, -(cz - hz + 0.01), { colour: lin(b.colour).multiplyScalar(0.7), cap: 0, ink: false });
    pb.box(cx - 0.5, lo - 0.3, -(cz - hz - 0.05), cx + 0.5, lo + 1.9, -(cz - hz + 0.02), m(C.steel, { ink: false }));
    pitchedRoof(pb, cx, cz, b.sx, b.sz, top, 0.9, 'x', 0.4);
    if (kind === 'shed') for (let k = 0; k < 3; k++) pb.rod(W(cx - hx - 0.4, lo + 0.6 + k * 0.7, cz - hz), W(cx - hx - 0.4, lo + 0.6 + k * 0.7, cz + hz + 6), 0.22, m(k === 1 ? C.red : '#8a8f98', { rust: 0.5 }), 8);
    return;
  }
  if (kind === 'crane') {
    const hook = id === 'YD-CRANE3' ? [-115, 556, snowAt(-115, 556) + 10] : null;
    return towerCrane(pb, cx, cz, b.H, b.jib, b.colour, hook);
  }
  if (kind === 'block') {
    const y = hi + b.on;
    // the Plumb's block swings about its hook when the rider taps or hits it (effects.js, physics audit C4)
    if (WOBBLE_IDS.includes(id)) pb.wobble = id;
    pb.box(cx - hx, y, -(cz - hz), cx + hx, y + b.H, -(cz + hz), m(b.colour, { chip: 0.35 }));
    for (let x = cx - hx; x < cx + hx; x += 2) pb.box(x, y + 0.6, -(cz - hz - 0.02), x + 1, y + 1.4, -(cz - hz + 0.01), { colour: lin(x % 4 ? '#F5C518' : C.black), cap: 0, ink: false });
    for (const s of [-1, 1]) pb.rod(W(cx + s * (hx - 0.5), y + b.H, cz), W(cx, y + b.H + 3.5, cz), 0.04, m(C.steel, { ink: false }), 4);
    pb.wobble = null;
    return;
  }
  if (kind === 'pavilion') {
    const s = { px0: cx - hx, px1: cx + hx, pz0: cz - hz, pz1: cz + hz, bottom: lo - 0.3, top: hi + b.H };
    return glassStation(pb, s);
  }
  if (kind === 'flags') {
    // the spill markers: a row of the line's flags down the ridge's side toward its corridor
    const dir = Math.sign(cx);
    for (let k = 0; k < 5; k++) flag(pb, cx + dir * k * 9, cz + k * 12, b.colour);
    return;
  }
  if (kind === 'lanesign') return laneSign(pb, cx, cz, b.panels, b.subs);
  if (kind === 'trailsign') return trailSign(pb, b);
  if (kind === 'splitsign') return arrowSign(pb, cx, cz, [['#F5C518', -1], [P.pink, 0], [P.cyan, 1]]);
  if (kind === 'sign') return arrowSign(pb, cx, cz, [['#F5C518', -1], [P.pink, 0]]);
  if (kind === 'fence') return catchFence(pb, [[cx - hx, cz], [cx + hx, cz]], 3);
  if (kind === 'tower') return floodTower(pb, cx, cz, b.H);
  // anything else: a painted box
  const y0 = b.on !== undefined ? hi + b.on : lo - 0.3;
  pb.box(cx - hx, y0, -(cz - hz), cx + hx, b.on !== undefined ? y0 + b.H : hi + b.H, -(cz + hz), m(b.colour || C.concrete, { rust: 0.3, chip: 0.3 }));
}

/** A solid box of the mountain: concrete slabs, buildings, containers, the funbox and the Anvil. */
function solidProp(pb, s, b, i) {
  if (b.kind === 'container') {
    buildContainer(pb, b, { colour: P[b.colour] || P.primerRed, ribs: 12, detail: false });
    return;
  }
  if (s.id === 'BTD3') return glassStation(pb, s);
  if (s.id === 'BTD5') {
    // the Longhouse: dark timber, a window strip, a flat roof with a dark edge (the roof is ridden)
    pb.box(s.px0, s.bottom, -s.pz0, s.px1, s.top - 0.25, -s.pz1, mi('#4a3a2e', { rust: 0.05 }));
    pb.box(s.px0 - 0.03, s.top - 1.6, -(s.pz0 + 1), s.px1 + 0.03, s.top - 0.7, -(s.pz1 - 1), m(C.glass, { ink: false }));
    pb.box(s.px0 - 0.15, s.top - 0.25, -(s.pz0 - 0.15), s.px1 + 0.15, s.top, -(s.pz1 + 0.15), m('#e9edf5', { cap: 0 }));
    pb.box(s.px0 - 0.2, s.top - 0.5, -(s.pz0 - 0.2), s.px1 + 0.2, s.top - 0.25, -(s.pz1 + 0.2), m('#25282e'));
    return;
  }
  // zone themes Z3b: the Trapper's cabin (BCH1), its snow slab the ridden roof
  if (b.kind === 'cabin') return logCabin(pb, { ...s, wallTop: s.top - 0.45 }, { colour: b.colour || C.wood, seed: i + 2 });
  if (b.kind === 'funbox') {
    pb.box(s.px0, s.bottom, -s.pz0, s.px1, s.top, -s.pz1, m(C.white, { chip: 0.3 }));
    pb.box(s.px0 - 0.02, s.top - 0.08, -s.pz0, s.px1 + 0.02, s.top + 0.005, -s.pz1, m(P.cyan, { ink: false, cap: 0 }));
    return;
  }
  if (b.kind === 'box') {
    // the Anvil: dark steel with hazard stripes
    pb.box(s.px0, s.bottom, -s.pz0, s.px1, s.top, -s.pz1, m(C.steel, { rust: 0.4 }));
    for (let z = s.pz0, k = 0; z < s.pz1; z += 0.5, k++) for (const x of [s.px0 - 0.02, s.px1 + 0.02]) {
      pb.box(x - 0.01, s.top - 0.3, -z, x + 0.01, s.top - 0.05, -(z + 0.5), { colour: lin(k % 2 ? '#F5C518' : C.black), cap: 0, ink: false });
    }
    return;
  }
  const big = s.id === 'BTD6' || /^BTD[12]$/.test(s.id);
  concrete(pb, s, { hex: big ? '#4f535a' : s.id === 'BTD4' ? C.concrete : C.concreteDark, mural: true, seed: i + 1 });
}

/** Build the mountain's props. Returns { builders: { zoneName: PropBuilder } }. */
export function buildMainlineProps() {
  const builders = {};
  // one builder per zone and 160 m of it, so the hidden-past-range and frustum checks work on compact boxes
  const pick = (pz, px = 0) => (builders[`${zoneKey(pz, px)}:${Math.floor(pz / 160)}`] ||= new PropBuilder());
  const boxById = Object.fromEntries(BOXES.map((b) => [b.id, b]));
  SOLIDS.forEach((s, i) => {
    const b = boxById[s.id];
    if (!b || !b.zone || b.zone === 'garden') return;
    solidProp(pick((s.pz0 + s.pz1) / 2, (s.px0 + s.px1) / 2), s, b, i);
  });
  for (const k of KICKERS) {
    if (!k.zone || k.zone === 'garden' || k.noProps) continue; // (noProps: the Glacier's kickers are dressed by render/props/glacier.js)
    const pb = pick(k.c[1], k.c[0]);
    // zone themes Z3a: a natural-skin kicker has no paint and no flags, one wand at its lip (naturalLip)
    const natural = !SKINS[skinOf(k)].paint;
    if (natural) naturalLip(pb, k); else kickerMarks(pb, k);
    // flags at the lips of the bigger jumps, a floodlight tower and catch fences at the Kings and the Last Send
    if (!natural && k.H >= 2.5 && k.W >= 5) for (const s of [-1, 1]) if (!(s < 0 ? k.seamL : k.seamR)) flag(pb, k.c[0] + s * (k.W / 2 + 2.2), k.c[1] - 1.5, lineColour(k.c[0]), s);
    if (/^PLX/.test(k.id)) floodTower(pb, k.c[0] - k.W / 2 - 6, k.c[1] + 6, 13);
    if (k.id === 'LSK1') for (const s of [-1, 1]) floodTower(pb, s * (k.W / 2 + 22), k.c[1] + 12, 15); // (physics audit C3: outside the Quad row)
  }
  for (const w of seamWalls(KICKERS)) seamWall(pick(w.pts[0][0], w.x), w);
  for (const q of QUARTERS) quarterProps(pick(q.pz0, q.lipPx), q);
  if (MAP_ID === 'junkyard') { // map 1's fences, pool and stairs stand at map 1's coordinates
  catchFence(pick(1200), [[-17, 1160], [-17, 1480]]);
    for (const s of [-1, 1]) catchFence(pick(2100), [[s * 17.6, 2115], [s * 19, 2180]]); // (physics audit C3: from 2115 to 2180, clear of the Quad row's landings and the Array behind it)
  }
  for (const t of TERRAFORM) if (t.id === 'COURT-1' || t.id === 'COURT-2') courtFloor(pick(t.pz0, t.px0), t);
  // fidelity pass: the tennis net, the pool and slides, the Spiral's stairs, the Sump's splash pad
  for (const t of TERRAFORM) if (t.id === 'COURT-1') courtNet(pick(t.pz0, t.px0), t);
  if (MAP_ID === 'junkyard') {
    poolAndSlides(pick(FIDELITY.POOL_AT[1], FIDELITY.POOL_AT[0]));
    spiralStairs(pick(730, -115));
  }
  for (const g of TERRAFORM) if (g.id === 'SUMP') splashPad(pick(g.c[1], g.c[0]), g);
  // (meshDrawn: a rail whose own mesh is drawn by its map, Three Lines, gets no generated tube and posts)
  for (const path of RAIL_PATHS) if (path.rail.zone && path.rail.zone !== 'garden' && !path.rail.meshDrawn) (WOOD_RAILS[path.rail.material] || railProp)(pick(path.pts[2], path.pts[0]), path);
  for (const s of STAIR_PROPS) stairProp(pick(s.pz0, s.px0), s);
  for (const b of BONKS) if (b.zone && b.zone !== 'garden') bonkProp(pick(b.at[1], b.at[0]), b);
  SCENERY_BOXES.forEach((b, i) => sceneryProp(pick(b.c[1], b.c[0]), b, i));
  for (const c of SCENERY_CABLES) {
    const [ax, az, ah] = c.from, [bx, bz, bh] = c.to;
    pick(az, ax).rod(W(ax, snowAt(ax, az) + ah, az), W(bx, snowAt(bx, bz) + bh, bz), 0.03, { colour: lin('#2a2c31'), cap: 0, ink: false }, 5);
  }
  for (const l of PAINT_LINES) paintLine(pick(l.pz, (l.px0 + l.px1) / 2), l);
  for (const p of PAINT_PATHS) paintPath(pick(p.pts[0][1], p.pts[0][0]), p);
  if (!FINISH.noArch) finishArch(pick(FINISH.pz), FINISH);
  if (MAP_ID === 'junkyard') for (const g of LIFT_GATES) liftGate(pick(g.at[1], g.at[0]), g);
  // world objects (stage W2): rings, taps, rocks, gates, spray targets, in their own small builders (120 m of a zone),
  // so a ring standing off to the side does not stretch a zone builder's bounds and keep it drawn when out of view
  buildObjectProps((pz, px = 0) => (builders[`objects:${zoneKey(pz, px)}:${Math.floor(pz / 120)}`] ||= new PropBuilder()), 'mountain');
  for (const k of Object.keys(builders)) if (!builders[k].parts.length && !builders[k].decals) delete builders[k];
  return { builders };
}

// ---------------------------------------------------------------------------------------------------------
// Zone themes Z3a (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, 2.2): the natural skin's lip marker and the
// wood slides
// ---------------------------------------------------------------------------------------------------------
/** A natural lip's one marker (rule R8): a bamboo wand at the lip's right edge, leaning a little downhill, with a
 *  strip of tape in the lane colour near its top. About 12 triangles. */
function naturalLip(pb, k) {
  const fr = k.rot ? rotFrame(k) : null;
  const [x, z] = fr ? toWorldFrame(fr, k.c[0] + k.W / 2 + 0.9, k.c[1] - 0.6) : [k.c[0] + k.W / 2 + 0.9, k.c[1] - 0.6];
  const y = snowAt(x, z);
  pb.rod(W(x, y - 0.3, z), W(x + 0.05, y + 1.9, z + 0.15), 0.025, { colour: lin('#C9A96A'), cap: 0, ink: false }, 3);
  const g = new THREE.PlaneGeometry(0.06, 0.45);
  g.rotateZ(-0.35);
  g.translate(x + 0.2, y + 1.65, -(z + 0.12));
  pb.add(g, { colour: lin(lineColour(k.c[0])), cap: 0, ink: false, sway: 1 });
}

/** A fallen log (rail material 'log'): a bark-brown trunk along the rail's path with a snow cap, its stubs of branches
 *  and a root plate at the uphill end. */
function logRail(pb, path) {
  const r = path.rail, rad = (r.d || 0.45) / 2;
  addPaintedTube(pb, path, { colour: '#5B4632', radius: rad, radial: 8, segs: Math.max(2, Math.round(path.length / 2)), ink: false });
  const a = path.pts, n = a.length / 3;
  for (let i = 1; i < n - 1; i += Math.max(1, Math.floor(n / 4))) {
    const x = a[i * 3], y = a[i * 3 + 1] - rad, z = a[i * 3 + 2], s = i % 2 ? 1 : -1;
    pb.rod(W(x, y, z), W(x + s * 0.7, y + 0.5, z + 0.2), 0.06, { colour: lin('#4A3828'), cap: 1, ink: false }, 4);
  }
  const g = new THREE.CylinderGeometry(rad * 2.2, rad * 2.2, 0.25, 7);
  g.rotateX(Math.PI / 2);
  g.translate(a[0], a[1] - rad, -(a[2] - 0.15));
  pb.add(g, { colour: lin('#4A3828'), cap: 1, chip: 0.3, ink: false });
}

/** A snow fence (rail material 'fence'): grey weathered boards between posts, its top rail the ridden edge. */
function fenceRail(pb, path) {
  const a = path.pts, n = a.length / 3;
  const wood = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.4, cap: 1, ink: false, ...o });
  for (let i = 0; i < n - 1; i++) {
    const x0 = a[i * 3], y0 = a[i * 3 + 1], z0 = a[i * 3 + 2], x1 = a[i * 3 + 3], y1 = a[i * 3 + 4], z1 = a[i * 3 + 5];
    const y = Math.min(y0, y1), g = groundAt((x0 + x1) / 2, (z0 + z1) / 2) - 0.2;
    // the top rail (ridden), two lower boards, and slats
    pb.box(Math.min(x0, x1) - 0.06, y - 0.12, -Math.min(z0, z1), Math.max(x0, x1) + 0.06, y, -Math.max(z0, z1), wood('#8A8274'));
    for (const h of [0.35, 0.65]) pb.box(Math.min(x0, x1) - 0.03, g + (y - g) * h - 0.08, -Math.min(z0, z1), Math.max(x0, x1) + 0.03, g + (y - g) * h + 0.08, -Math.max(z0, z1), wood('#7A7366'));
  }
  const L = path.length;
  for (let s = 0; s <= L; s += Math.max(2, L / Math.max(1, Math.round(L / 2.5)))) {
    const i = Math.min(n - 1, Math.round((s / L) * (n - 1)));
    const x = a[i * 3], top = a[i * 3 + 1], z = a[i * 3 + 2];
    pb.box(x - 0.08, groundAt(x, z) - 0.3, -(z - 0.08), x + 0.08, top + 0.1, -(z + 0.08), wood('#6E6759'));
  }
}
const WOOD_RAILS = { log: logRail, fence: fenceRail };

/** Zone themes Z3b (catalogue B-018, B-029): a snowed-in log cabin over a footprint { px0, px1, pz0, pz1 }, walls
 *  from `bottom` to `wallTop`. `roof: 'flat'`: a level slab of snow from wallTop to `top` that overhangs the walls,
 *  with a rounded cornice on its downhill eave and a few icicles (BCH1: the slab is the ridden roof, so nothing stands
 *  on it). `roof: 'pitched'`: a snowy pitched roof on top (the cabin under The Cannon, CT-PUMP). The uphill end is
 *  buried: the logs run on into the snow. About 500 triangles. */
function logCabin(pb, { px0, px1, pz0, pz1, bottom, wallTop, top }, { roof = 'flat', colour = C.wood, seed = 1 } = {}) {
  const wood = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.35, cap: 1, ink: false, ...o });
  const cx = (px0 + px1) / 2, cz = (pz0 + pz1) / 2, hx = (px1 - px0) / 2, hz = (pz1 - pz0) / 2;
  const dark = lin(colour).multiplyScalar(0.62).getHexString();
  // the body (inked, so the cabin reads at range), then the logs on the long sides and the downhill gable
  pb.box(px0, bottom, -pz0, px1, wallTop, -pz1, mi(colour, { rust: 0.02, chip: 0.2 }));
  const r = rng(seed), LOG = 0.34;
  for (let y = bottom + LOG / 2, k = 0; y < wallTop - 0.1; y += LOG, k++) {
    const hex = k % 2 ? colour : `#${dark}`, o = wood(hex);
    for (const x of [px0 - 0.06, px1 + 0.06]) pb.rod(W(x, y, pz0 - 0.25), W(x, y, pz1 + 0.25), 0.17, o, 5);
    pb.rod(W(px0 - 0.25, y, pz1 + 0.06), W(px1 + 0.25, y, pz1 + 0.06), 0.17, o, 5);
  }
  // windows on the long sides (dark panes, light frames) and a door with a window beside it on the downhill gable
  const pane = m('#1e2a33', { ink: false }), frame = wood('#d9cdb8');
  const wy = Math.max(bottom + 0.9, wallTop - 1.7);
  for (const s of [-1, 1]) {
    const x = cx + s * (hx + 0.24), z = cz + hz * (0.15 + r() * 0.2);
    pb.box(x - 0.05, wy - 0.08, -(z - 0.58), x + 0.05, wy + 0.98, -(z + 0.58), frame);
    pb.box(Math.min(x, x + s * 0.08), wy, -(z - 0.48), Math.max(x, x + s * 0.08), wy + 0.9, -(z + 0.48), pane);
  }
  const gz = pz1 + 0.24, dy = Math.max(bottom, snowAt(cx - hx * 0.4, pz1 + 0.5) - 0.1);
  pb.box(cx - hx * 0.4 - 0.5, dy, -(gz - 0.04), cx - hx * 0.4 + 0.5, dy + 2.0, -(gz + 0.06), wood('#3a2a1c'));
  pb.box(cx + hx * 0.35 - 0.55, wy - 0.08, -(gz - 0.02), cx + hx * 0.35 + 0.55, wy + 0.98, -(gz + 0.05), frame);
  pb.box(cx + hx * 0.35 - 0.45, wy, -(gz + 0.04), cx + hx * 0.35 + 0.45, wy + 0.9, -(gz + 0.08), pane);
  const snow = { colour: lin(C.snow), rust: 0, chip: 0, cap: 0, ink: true };
  if (roof === 'pitched') {
    pitchedRoof(pb, cx, cz, hx * 2 + 0.5, hz * 2 + 0.5, wallTop, Math.min(hx, hz) * 0.47, 'z', 0.5);
    return;
  }
  // the snow slab: its top is the ridden roof, overhanging 0.35 m; a rounded cornice and icicles on the downhill eave
  const O = 0.35;
  pb.box(px0 - O, wallTop, -(pz0 - O), px1 + O, top, -(pz1 + O), snow);
  pb.box(px0 - O - 0.04, wallTop - 0.14, -(pz0 - O), px1 + O + 0.04, wallTop, -(pz1 + O + 0.04), wood('#2e2218'));
  pb.rod(W(px0 - O, top - 0.2, pz1 + O), W(px1 + O, top - 0.2, pz1 + O), 0.24, snow, 7);
  for (let x = px0 + 0.2; x < px1; x += 0.9 + r() * 0.8) {
    const L = 0.35 + r() * 0.5;
    pb.rod(W(x, wallTop - 0.1 - L, pz1 + O - 0.05), W(x, wallTop - 0.1, pz1 + O - 0.05), 0.0, { colour: lin('#dfefff'), rust: 0, chip: 0, cap: 0, ink: false }, 4, 0.07);
  }
}
