// Every prop in the park (docs-plan/PLAN.md, the prop table and "Scenery that is never ridden"), built in code
// with the junk material's vertex colours and rust / chip / snow-cap amounts. The builders write into one
// PropBuilder per region (behind the start, Terrace A, B, C), so the renderer can drop a whole region that is
// out of view. Graffiti places are returned for the decal pass (src/render/graffiti.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PropBuilder, lin } from './builder.js';
import { buildObjectProps } from './objects.js';
import { buildContainer, buildDrum } from './container.js';
import { addPaintedTube, addPosts, buildKinkRail } from './rails.js';
import { V, W, beam, beamGeometry, lattice, gridGeometry, rng } from './parts.js';
import { BOXES, BONKS, QUARTERS, SCENERY, GARDEN, GARDEN_DECK } from '../../park/layout.js';
import { SOLIDS, STAIR_SOLIDS } from '../../park/solids.js';
import { RAIL_PATHS, railPointAt } from '../../park/rails.js';
import { BONK_TARGETS, HOOP_ZONE } from '../../park/zones.js';
import { groundAt, snowAt, boxTop } from '../../park/terrain.js';
import { quarterExtent } from '../../park/footprints.js';
import { stairsGeometry } from '../../debug/greybox.js';
import { PALETTE } from '../../config.js';

const P = PALETTE;
const WHITE = lin('#ffffff');
const snowOpts = { colour: WHITE, cap: 1 };
const steelOpts = (hex = '#8f949c', rust = 0.5) => ({ colour: lin(hex), rust, chip: 0.2, cap: 0.6 });
const concrete = (hex = '#a9adb5') => ({ colour: lin(hex), rust: 0.04, chip: 0.25, cap: 1 });
const CAR_COLOURS = ['#B5432F', '#2F6DB5', '#1FA6A0', '#E3DCC6', '#6A6E7A', '#8E4F9E', '#D98A2B'];

// Park v2: today's park is the Scrap Garden, moved downhill by GARDEN.DZ. `gz` moves a pz written in today's
// frame; the regions are today's, in that frame, plus the summit (the billboard).
const gz = (pz) => pz + GARDEN.DZ;
export const REGIONS = ['summit', 'back', 'A', 'B', 'C'];
export const regionOf = (pz) => {
  const t = pz - GARDEN.DZ;
  return pz < GARDEN.pz0 - 60 ? 'summit' : t < -12.5 ? 'back' : t < 78 ? 'A' : t < 142 ? 'B' : 'C';
};

// ---------------------------------------------------------------------------------------------------------
// Containers and walls of containers
// ---------------------------------------------------------------------------------------------------------
const WALL_COLOURS = [P.teal, '#D9A22B', '#E7E2D6', P.primerRed, P.fadedBlue, '#6F7A3A'];

function containerWalls(pick, decals) {
  const r = rng(91);
  for (const w of SCENERY.containerWalls) {
    const alongX = (w.px1 - w.px0) > (w.pz1 - w.pz0);
    const L = 12.2, Wd = 2.44, H = 2.59;
    const span = alongX ? w.px1 - w.px0 : w.pz1 - w.pz0;
    const n = Math.floor(span / (L + 0.15));
    const gap = (span - n * L) / n;
    for (let i = 0; i < n; i++) {
      const a = (alongX ? w.px0 : w.pz0) + gap / 2 + i * (L + gap) + L / 2;
      const cpx = alongX ? a : (w.px0 + w.px1) / 2, cpz = alongX ? (w.pz0 + w.pz1) / 2 : a;
      const levels = w.stack[i % w.stack.length];
      // the lowest snow under the footprint, so no corner floats
      let g = Infinity;
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) g = Math.min(g, groundAt(cpx + dx * (alongX ? L : Wd) / 2, cpz + dz * (alongX ? Wd : L) / 2));
      const pb = pick(cpz);
      for (let k = 0; k < levels; k++) {
        const top = g - 0.25 + (k + 1) * H;
        const shift = (r() - 0.5) * 0.5;
        const b = { id: `${w.id}:${i}:${k}`, c: [cpx + (alongX ? shift : 0), cpz + (alongX ? 0 : shift)], sx: alongX ? L : Wd, sz: alongX ? Wd : L };
        const colour = WALL_COLOURS[Math.floor(r() * WALL_COLOURS.length)];
        buildContainer(pb, b, { colour, top, ribs: 12, detail: false, roofSnow: k === levels - 1, drift: k === 0, rust: 0.5 + r() * 0.3, flip: r() < 0.5 });
        // graffiti on the park-facing side of the bottom two levels
        if (k < 2) {
          // the start wall's park side is downhill (world -z); the left wall's park side is +px (world +x)
          const face = alongX
            ? { centre: W(b.c[0], top - H / 2 + (k ? -0.1 : 0.2), b.c[1] + Wd / 2 + 0.045), normal: V(0, 0, -1) }
            : { centre: W(b.c[0] + Wd / 2 + 0.045, top - H / 2 + (k ? -0.1 : 0.2), b.c[1]), normal: V(1, 0, 0) };
          decals.push({ wall: w.id, index: i, level: k, ...face, width: L - 1.6, height: H - 0.55 });
        }
      }
    }
  }
}

/** The Garden gate (PLAN-v2 section 5): two containers stood on end where the start wall was. Riders arrive
 *  between them from the mountain above. They carry the start wall's four graffiti pieces, one on each broad
 *  face (index = container, level 0 = uphill face, 1 = downhill face). */
function gateContainers(pick, decals) {
  const L = 12.2, Wd = 2.44, D = 2.59;
  SCENERY.gateContainers.forEach(([px, pz], i) => {
    let g = Infinity;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) g = Math.min(g, groundAt(px + dx * Wd / 2, pz + dz * D / 2));
    const pb = pick(pz);
    const x = px, z = -pz, y0 = g - 0.3, y1 = y0 + L;
    const colour = lin(i ? P.teal : '#D9A22B');
    // the body, its corner posts and a few ribs (a container on end: its length is the height)
    pb.box(x - Wd / 2, y0, z - D / 2, x + Wd / 2, y1, z + D / 2, { colour, rust: 0.55, chip: 0.6, cap: 1 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      pb.box(x + sx * Wd / 2 - 0.09, y0, z + sz * D / 2 - 0.09, x + sx * Wd / 2 + 0.09, y1 + 0.02, z + sz * D / 2 + 0.09, steelOpts('#4a4e57', 0.6));
    }
    for (let k = 1; k < 8; k++) {
      const yy = y0 + (k * L) / 8;
      pb.box(x - Wd / 2 - 0.03, yy - 0.05, z - D / 2 - 0.03, x + Wd / 2 + 0.03, yy + 0.05, z + D / 2 + 0.03, { colour, rust: 0.7, chip: 0.4, cap: 0.3 });
    }
    // a snow cap on the top end
    pb.box(x - Wd / 2 - 0.02, y1 + 0.02, z - D / 2 - 0.02, x + Wd / 2 + 0.02, y1 + 0.2, z + D / 2 + 0.02, snowOpts);
    // the graffiti: a stacked piece low on each broad face, readable on the way in and from the Garden
    for (const [level, s] of [[0, 1], [1, -1]]) {
      decals.push({ wall: 'GATE', index: i, level, centre: W(x, g + 2.6, pz - s * (D / 2 + 0.045)), normal: V(0, 0, s), width: Wd - 0.3, height: 2.2, maxAspect: 1.2 });
    }
  });
}

// ---------------------------------------------------------------------------------------------------------
// The bus (D3): rounded body, dark window band, black stripe, ice-blue glint, on blocks, snow on the roof
// ---------------------------------------------------------------------------------------------------------
function bus(pb, b, decals) {
  const top = boxTop(b);
  const Lx = b.sx, Lz = b.sz, cx = b.c[0], cz = -b.c[1];
  const y0 = top - b.H + 0.32; // on blocks
  const body = new RoundedBoxGeometry(Lx, top - y0, Lz, 2, 0.22);
  body.translate(cx, (top + y0) / 2, cz);
  const yel = lin(P.busYellow), black = lin('#1c1e26'), glass = lin('#26314d'), glint = lin('#BFEFFF');
  pb.add(body, { colour: yel, rust: 0.35, chip: 0.45, cap: 1 });
  const flat = { cap: 0, ink: false };
  for (const s of [-1, 1]) {
    const zf = cz + s * (Lz / 2 + 0.004), zb = cz + s * (Lz / 2 - 0.02);
    const [za, zz] = s > 0 ? [zb, zf] : [zf, zb];
    // window band, black stripe and a dark skirt
    pb.box(cx - Lx / 2 + 0.55, y0 + 1.5, za, cx + Lx / 2 - 0.4, y0 + 2.3, zz, { ...flat, colour: glass, chip: 0.1 });
    pb.box(cx - Lx / 2 + 0.25, y0 + 1.08, za, cx + Lx / 2 - 0.25, y0 + 1.2, zz, { ...flat, colour: black });
    pb.box(cx - Lx / 2 + 0.3, y0 + 0.02, za, cx + Lx / 2 - 0.3, y0 + 0.2, zz, { ...flat, colour: black.clone().lerp(yel, 0.25), rust: 0.6 });
    // pillars between the windows, proud of the glass
    const zp0 = cz + s * (Lz / 2 + 0.006), zp1 = cz + s * (Lz / 2 + 0.03);
    for (let x = cx - Lx / 2 + 0.55; x < cx + Lx / 2 - 0.3; x += 1.2) pb.box(x - 0.06, y0 + 1.5, Math.min(zp0, zp1), x + 0.06, y0 + 2.3, Math.max(zp0, zp1), { ...flat, colour: yel, rust: 0.3, chip: 0.4 });
    // ice-blue glints across the glass
    for (const gx of [-3.1, 0.4, 3.3]) {
      const zg = cz + s * (Lz / 2 + 0.012);
      beam(pb, V(cx + gx - 0.3, y0 + 1.58, zg), V(cx + gx + 0.15, y0 + 2.22, zg), 0.09, 0.008, { ...flat, colour: glint }, V(0, 0, s));
    }
  }
  // the ends: windscreen, headlights and a bumper
  for (const s of [-1, 1]) {
    const xf = cx + s * (Lx / 2 + 0.004), xb = cx + s * (Lx / 2 - 0.02);
    const [xa, xz] = s > 0 ? [xb, xf] : [xf, xb];
    pb.box(xa, y0 + 1.45, cz - Lz / 2 + 0.25, xz, y0 + 2.35, cz + Lz / 2 - 0.25, { ...flat, colour: glass });
    pb.box(Math.min(xf, xf + s * 0.16), y0 + 0.12, cz - Lz / 2 + 0.1, Math.max(xf, xf + s * 0.16), y0 + 0.42, cz + Lz / 2 - 0.1, { colour: lin('#3b3e48'), rust: 0.6, cap: 1 });
    for (const t of [-1, 1]) pb.box(Math.min(xf, xf + s * 0.05), y0 + 0.6, cz + t * 0.85 - 0.15, Math.max(xf, xf + s * 0.05), y0 + 0.85, cz + t * 0.85 + 0.15, { ...flat, colour: lin('#f4f1e6') });
  }
  // blocks
  for (const sx of [-1, 0.33, 1]) for (const s of [-1, 1]) pb.box(cx + sx * (Lx / 2 - 1.2) - 0.35, top - b.H - 0.3, cz + s * (Lz / 2 - 0.45) - 0.3, cx + sx * (Lx / 2 - 1.2) + 0.35, y0 + 0.02, cz + s * (Lz / 2 - 0.45) + 0.3, concrete('#8d9099'));
  // roof snow
  const slab = new RoundedBoxGeometry(Lx - 0.5, 0.18, Lz - 0.3, 1, 0.08);
  slab.translate(cx, top + 0.03, cz);
  pb.add(slab, snowOpts);
  // SEND IT on the uphill side, over the stripe
  decals.push({ word: 'SEND IT', centre: V(cx - 0.6, y0 + 0.8, cz + Lz / 2 + 0.035), normal: V(0, 0, 1), width: 7.6, height: 1.5, maxAspect: 3 });
}

// ---------------------------------------------------------------------------------------------------------
// Crushed cars: a flattened body with a caved-in cabin and dark broken windows
// ---------------------------------------------------------------------------------------------------------
function crushedCar(pb, cx, y, cz, yaw, colour, r, simple = false) {
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(cx, y, cz);
  const paint = { colour: lin(colour), rust: 0.55 + r() * 0.3, chip: 0.6, cap: 1, matrix: m };
  const body = simple ? new THREE.BoxGeometry(4.2, 0.62, 1.8) : new RoundedBoxGeometry(4.2, 0.62, 1.8, 1, 0.12);
  body.translate(0, 0.31, 0);
  pb.add(body, paint);
  // flattened cabin, pushed off-centre
  const cab = simple ? new THREE.BoxGeometry(2.0, 0.34, 1.6) : new RoundedBoxGeometry(2.0, 0.34, 1.6, 1, 0.1);
  cab.translate(-0.25 + (r() - 0.5) * 0.4, 0.75, (r() - 0.5) * 0.15);
  cab.rotateZ((r() - 0.5) * 0.12);
  const dark = lin('#1f2433');
  pb.add(cab, { ...paint, colour: (p, n) => (Math.abs(n.y) < 0.55 ? dark : lin(colour)) });
  // wheel arches and a bumper
  for (const s of [-1, 1]) for (const t of [-1.35, 1.35]) {
    const w = new THREE.CylinderGeometry(0.34, 0.34, 0.22, simple ? 6 : 8);
    w.rotateX(Math.PI / 2);
    w.translate(t, 0.22, s * 0.86);
    pb.add(w, { colour: lin('#1b1c22'), cap: 0.5, matrix: m, ink: false });
  }
  pb.box(-2.18, 0.12, -0.85, -2.08, 0.3, 0.85, { colour: lin('#5b5f6b'), rust: 0.8, cap: 1, matrix: m });
}

function carWalls(pick) {
  const r = rng(17);
  for (const w of SCENERY.carWalls) {
    const n = Math.floor((w.pz1 - w.pz0) / 4.3);
    for (let i = 0; i < n; i++) {
      const pz = w.pz0 + 2.15 + i * 4.3, px = (w.px0 + w.px1) / 2;
      let y = groundAt(px, pz) - 0.15;
      for (let k = 0; k < w.stack; k++) {
        crushedCar(pick(pz), px + (r() - 0.5) * 0.4, y, -(pz + (r() - 0.5) * 0.4), Math.PI / 2 + (r() - 0.5) * 0.18, CAR_COLOURS[Math.floor(r() * CAR_COLOURS.length)], r, true);
        y += 0.88;
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
// Rails, ledges, pipes and booms
// ---------------------------------------------------------------------------------------------------------
const pathPoint = (path, s) => { const p = railPointAt(path, s); return W(p[0], p[1], p[2]); };

function pipe(pb, path) {
  const r = path.rail.d / 2;
  const a = pathPoint(path, 0), b = pathPoint(path, path.length);
  a.y -= r; b.y -= r;
  const steel = path.rail.material === 'steel';
  const d = b.clone().sub(a), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1));
  const conc = lin('#b3b6bd'), rustC = lin(P.rust), teal = lin(P.teal);
  const outer = new THREE.CylinderGeometry(r, r, L, 22, 1, true);
  pb.add(outer, {
    matrix: m,
    colour: steel ? (p) => {
      // a teal band a third of the way along, and seam rings
      const t = p.clone().sub(a).dot(d) / (L * L);
      return Math.abs(t - 0.34) < 0.06 ? teal : rustC;
    } : conc,
    rust: steel ? 1 : 0.08, chip: steel ? 0.5 : 0.3, cap: 1,
  });
  // the inside, darker
  const inner = new THREE.CylinderGeometry(r - 0.09, r - 0.09, L, 18, 1, true);
  inner.scale(-1, 1, 1);
  pb.add(inner, { matrix: m, colour: steel ? rustC.clone().multiplyScalar(0.55) : conc.clone().multiplyScalar(0.5), rust: 0.3, cap: 0, ink: false });
  // rim rings at both ends (a bell on the concrete pipe), and two collars
  for (const t of [-0.5, 0.5]) {
    const ring = new THREE.TorusGeometry(r - 0.04, steel ? 0.05 : 0.08, 6, 22);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, t * L, 0);
    pb.add(ring, { matrix: m, colour: steel ? rustC : conc.clone().multiplyScalar(0.92), rust: steel ? 1 : 0.1, chip: 0.3, cap: 1 });
  }
  for (const t of steel ? [-0.2, 0.2] : [-0.25, 0.25]) {
    const c = new THREE.CylinderGeometry(r + 0.035, r + 0.035, steel ? 0.08 : 0.22, 22, 1, true);
    c.translate(0, t * L, 0);
    pb.add(c, { matrix: m, colour: steel ? rustC.clone().multiplyScalar(0.8) : conc.clone().multiplyScalar(0.88), rust: steel ? 1 : 0.1, cap: 1, ink: false });
  }
  // a drift along the downhill side
  const drift = new THREE.CylinderGeometry(0.3, 0.3, L * 0.9, 8, 1, false, 0, Math.PI);
  drift.scale(1, 1, 0.5);
  drift.rotateY(Math.PI / 2);
  drift.translate(r + 0.05, 0, -r + 0.1);
  pb.add(drift, { matrix: m, colour: WHITE, cap: 1, ink: false });
}

function boom(pb, path) {
  const a = pathPoint(path, 0), b = pathPoint(path, path.length);
  const yel = lin(P.craneYellow);
  const o = { colour: yel, rust: 0.35, chip: 0.5, cap: 1 };
  lattice(pb, a, b, { size: 0.7, bay: 0.75, m: 0.05, chord: 0.1, top: true, opts: o, braceOpts: { ...o, colour: yel.clone().multiplyScalar(0.85), cap: 0.3 } });
  // the snapped end of R4a and the base end of R4b: bent stubs and a pin plate; supports into the snow
  for (const s of [0, path.length]) {
    const p = pathPoint(path, s);
    const g = groundAt(p.x, -p.z);
    if (p.y - 0.7 > g + 0.1) {
      beam(pb, V(p.x, g - 0.2, p.z), V(p.x, p.y - 0.7, p.z), 0.18, 0.18, steelOpts(P.rust, 1));
    }
  }
}

function squareBarOnCars(pb, path, r) {
  addPaintedTube(pb, path, { colour: path.rail.colour === 'lime' ? P.lime : P.cyan, radius: 0.05, square: true });
  // two crushed cars crosswise under the bar, the bar welded on short posts
  const a = railPointAt(path, 0), b = railPointAt(path, path.length);
  for (const t of [0.28, 0.72]) {
    const px = a[0] + (b[0] - a[0]) * t, pz = a[2] + (b[2] - a[2]) * t;
    const y = groundAt(px, pz) - 0.12;
    crushedCar(pb, px, y, -pz, (r() - 0.5) * 0.15, CAR_COLOURS[Math.floor(r() * CAR_COLOURS.length)], r);
    const top = railPointAt(path, path.length * t)[1];
    pb.box(px - 0.04, y + 0.85, -pz - 0.04, px + 0.04, top - 0.08, -pz + 0.04, steelOpts('#6d717a', 0.8));
  }
}

function ledgeAlong(pb, path, w, colour) {
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = pathPoint(path, (path.length * i) / n), b = pathPoint(path, (path.length * (i + 1)) / n);
    const ga = groundAt(a.x, -a.z), gb = groundAt(b.x, -b.z);
    const h = Math.max(a.y - ga, b.y - gb) + 0.3;
    a.y -= h / 2; b.y -= h / 2;
    beam(pb, a, b, w, h, { colour: lin(colour), rust: 0.05, chip: 0.4, cap: 1 });
  }
}

function angleSteel(pb, path) {
  const a = pathPoint(path, 0), b = pathPoint(path, path.length);
  const o = steelOpts('#7b8089', 0.7);
  beam(pb, V(a.x + 0.03, a.y - 0.03, a.z), V(b.x + 0.03, b.y - 0.03, b.z), 0.07, 0.012, o);
  beam(pb, V(a.x + 0.064, a.y - 0.07, a.z), V(b.x + 0.064, b.y - 0.07, b.z), 0.012, 0.08, o);
}

function rails(pickPz, r) {
  for (const path of RAIL_PATHS) {
    if (path.rail.zone !== 'garden') continue; // the mountain's rails: src/render/props/mainline.js
    const pb = pickPz(path.pts[2]);
    const rail = path.rail;
    if (rail.id === 'R1') { buildKinkRail(pb, path); continue; }
    if (rail.shape === 'pipe') { pipe(pb, path); continue; }
    if (rail.shape === 'boom') { boom(pb, path); continue; }
    if (rail.shape === 'angle') { angleSteel(pb, path); continue; }
    if (rail.shape === 'ledge') { ledgeAlong(pb, path, rail.d, '#b5b8bf'); continue; }
    if (rail.shape === 'square') { squareBarOnCars(pb, path, r); continue; }
    if (rail.shape === 'flat') {
      // the funbox's flat bar: a 6 cm flat on two posts
      const a = pathPoint(path, 0), b = pathPoint(path, path.length);
      beam(pb, V(a.x, a.y - 0.015, a.z), V(b.x, b.y - 0.015, b.z), 0.07, 0.03, { colour: lin(P.orange), chip: 0.5, rust: 0.2, cap: 0 });
      addPosts(pb, path, { at: [0.35, path.length - 0.35], top: 0.03, size: 0.05, colour: '#3b3e46' });
      continue;
    }
    // round rails: the handrail and the rainbow
    const rad = rail.d / 2;
    addPaintedTube(pb, path, { colour: rail.colour === 'cyan' ? P.cyan : P.pink, radius: rad });
    const L = path.length;
    addPosts(pb, path, { at: rail.id === 'R6' ? [0.4, L / 2, L - 0.4] : [0.3, L / 2, L - 0.3], top: rad * 2 - 0.01, size: 0.05 });
  }
}

// ---------------------------------------------------------------------------------------------------------
// Funbox, dock and stairs, quarter pipes
// ---------------------------------------------------------------------------------------------------------
function funbox(pb, s) {
  const steel = lin('#8e949d'), light = lin('#a9aeb6'), yel = lin('#F2C21E'), black = lin('#1c1e26');
  // sides
  pb.box(s.px0, s.bottom, -s.pz1, s.px1, s.top - 0.05, -s.pz0, { colour: steel, rust: 0.45, chip: 0.4, cap: 0 });
  // diamond-plate top: a checker of raised and flat plate
  const top = new THREE.PlaneGeometry(s.px1 - s.px0, s.pz1 - s.pz0, 12, 24);
  top.rotateX(-Math.PI / 2);
  top.translate((s.px0 + s.px1) / 2, s.top, -(s.pz0 + s.pz1) / 2);
  pb.add(top.toNonIndexed(), { colour: (p) => ((Math.floor(p.x * 4) + Math.floor(p.z * 4)) & 1 ? light : steel), rust: 0.2, chip: 0.3, cap: 0.3, ink: false });
  // hazard stripes along the top edges
  const stripe = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.3);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      pb.box(x0 + (x1 - x0) * t0 - 0.03, s.top - 0.16, z0 + (z1 - z0) * t0 - 0.03, x0 + (x1 - x0) * t1 + 0.03, s.top + 0.012, z0 + (z1 - z0) * t1 + 0.03,
        { colour: i % 2 ? black : yel, chip: 0.4, cap: 0, ink: false });
    }
  };
  stripe(s.px0, -s.pz0, s.px0, -s.pz1); stripe(s.px1, -s.pz0, s.px1, -s.pz1);
  stripe(s.px0, -s.pz0, s.px1, -s.pz0); stripe(s.px0, -s.pz1, s.px1, -s.pz1);
}

function dock(pb, s, decals) {
  const light = lin('#b2b5bc'), dark = lin('#8a8e97');
  const g = new THREE.BoxGeometry(s.px1 - s.px0, s.top - s.bottom, s.pz1 - s.pz0, 7, 1, 7);
  g.translate((s.px0 + s.px1) / 2, (s.top + s.bottom) / 2, -(s.pz0 + s.pz1) / 2);
  pb.add(g, { colour: light, rust: 0.02, chip: 0.2, cap: 1, flat: true });
  // panel seams every 2 m on the four faces
  const seam = { colour: dark, cap: 0, ink: false };
  for (let x = s.px0 + 2; x < s.px1 - 0.5; x += 2) {
    pb.box(x - 0.025, s.bottom, -s.pz1 - 0.012, x + 0.025, s.top - 0.12, -s.pz1, seam);
    pb.box(x - 0.025, s.bottom, -s.pz0, x + 0.025, s.top - 0.12, -s.pz0 + 0.012, seam);
  }
  for (let z = s.pz0 + 2; z < s.pz1 - 0.5; z += 2) {
    pb.box(s.px1, s.bottom, -z - 0.025, s.px1 + 0.012, s.top - 0.12, -z + 0.025, seam);
    pb.box(s.px0 - 0.012, s.bottom, -z - 0.025, s.px0, s.top - 0.12, -z + 0.025, seam);
  }
  // tie holes
  for (let x = s.px0 + 1; x < s.px1; x += 2) for (const yy of [0.35, 0.95]) {
    pb.box(x - 0.04, s.top - yy - 0.04, -s.pz1 - 0.012, x + 0.04, s.top - yy + 0.04, -s.pz1 + 0.01, { colour: lin('#4b4e58'), cap: 0, ink: false });
  }
  // a yellow stripe along the top edge, and a rubber bumper on the downhill face
  const y0 = s.top - 0.12, y1 = s.top + 0.005, yl = lin('#F2C21E');
  pb.box(s.px0 - 0.02, y0, -s.pz1 - 0.02, s.px1 + 0.02, y1, -s.pz1 + 0.15, { colour: yl, chip: 0.6, cap: 0, ink: false });
  pb.box(s.px0 - 0.02, y0, -s.pz0 - 0.15, s.px1 + 0.02, y1, -s.pz0 + 0.02, { colour: yl, chip: 0.6, cap: 0, ink: false });
  pb.box(s.px0 - 0.02, y0, -s.pz1, s.px0 + 0.15, y1, -s.pz0, { colour: yl, chip: 0.6, cap: 0, ink: false });
  pb.box(s.px1 - 0.15, y0, -s.pz1, s.px1 + 0.02, y1, -s.pz0, { colour: yl, chip: 0.6, cap: 0, ink: false });
  for (const x of [s.px0 + 2.2, s.px1 - 2.2]) pb.box(x - 0.3, s.top - 0.75, -s.pz1 - 0.14, x + 0.3, s.top - 0.25, -s.pz1, { colour: lin('#1c1e26'), cap: 1 });
  // NO BAIL on the downhill face, right of the stairs; ICE on the face toward the centre line
  decals.push({ word: 'ICE', centre: W(s.px1 + 0.03, s.top - 0.75, (s.pz0 + s.pz1) / 2 + 2), normal: V(1, 0, 0), width: 6, height: 1.3, maxAspect: 2.6 });
  decals.push({ word: 'NO BAIL', centre: W(s.px1 - 2.05, s.top - 1.15, s.pz1 + 0.03), normal: V(0, 0, -1), width: 3.7, height: 1.85 });
}

function stairs(pb, s) {
  const g = stairsGeometry(s);
  const nose = lin('#8f939b');
  pb.add(g, { colour: (p, n) => (n.y > 0.5 ? lin('#b8bbc2') : nose), rust: 0.02, chip: 0.2, cap: 1, flat: true });
}

function tankQuarter(pb, q, decals) {
  const e = quarterExtent(q);
  const inside = lin('#c3c7cd'), rustC = lin(P.rust), plate = lin('#7f5a3f');
  const xEnd = q.lipPx + e.deck + q.H + 0.3;
  // one skin over the shaped snow: pale steel on the riding face, rust over the deck and the back
  const xs = [];
  for (let i = 0; i <= 16; i++) xs.push(e.x0 + (q.lipPx - e.x0) * (i / 16));
  for (let i = 1; i <= 8; i++) xs.push(q.lipPx + ((xEnd - q.lipPx) * i) / 8);
  const zs = [];
  for (let i = 0; i <= 16; i++) zs.push(q.pz0 + ((q.pz1 - q.pz0) * i) / 16);
  const rows = zs.map((z) => xs.map((x) => W(x, snowAt(x, z) + 0.02, z)));
  pb.add(gridGeometry(rows, { outward: (p, n) => n.y }), {
    colour: (p) => {
      if (p.x > q.lipPx + 0.05) return rustC;
      const k = Math.sin(p.x * 3.1) * Math.sin(p.z * 2.3);
      return inside.clone().multiplyScalar(0.92 + 0.08 * k);
    },
    rust: 0.35, chip: 0.5, cap: 0.4,
  });
  // end plates: the profile from 0.4 m under the snow up to the skin, with rivets
  for (const z of [q.pz0, q.pz1]) {
    const base = Math.min(snowAt(e.x0, z), snowAt(xEnd, z)) - 0.4;
    const shape = new THREE.Shape();
    shape.moveTo(e.x0, base);
    for (const x of xs) shape.lineTo(x, snowAt(x, z) + 0.03);
    shape.lineTo(xEnd, base);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -z - (z === q.pz0 ? 0 : 0.08));
    pb.add(g, { colour: plate, rust: 1, chip: 0.3, cap: 1, flat: true });
    const face = z === q.pz0 ? -z + 0.09 : -z - 0.1;
    for (let i = 2; i < xs.length - 1; i += 2) {
      const x = xs[i], y = snowAt(x, z) - 0.12;
      pb.box(x - 0.03, y - 0.03, face - 0.01, x + 0.03, y + 0.03, face + 0.01, { colour: plate.clone().multiplyScalar(0.7), cap: 0, ink: false });
    }
  }
  // coping
  const a = W(q.lipPx, snowAt(q.lipPx, q.pz0) + 0.03, q.pz0), b = W(q.lipPx, snowAt(q.lipPx, q.pz1) + 0.03, q.pz1);
  beam(pb, a, b, 0.09, 0.09, steelOpts('#9aa0a8', 0.4));
  // MAG on the uphill end plate, over the deck
  decals.push({ word: 'MAG', centre: W(q.lipPx + 0.4, snowAt(q.lipPx, q.pz0) - 1.35, q.pz0 - 0.1), normal: V(0, 0, 1), width: 3.4, height: 1.6 });
}

function copingQuarter(pb, q) {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const za = q.pz0 + ((q.pz1 - q.pz0) * i) / n, zb = q.pz0 + ((q.pz1 - q.pz0) * (i + 1)) / n;
    pb.rod(W(q.lipPx - 0.02, snowAt(q.lipPx - 0.02, za) + 0.02, za), W(q.lipPx - 0.02, snowAt(q.lipPx - 0.02, zb) + 0.02, zb), 0.055, steelOpts('#a2a7ae', 0.5), 8);
  }
}

// ---------------------------------------------------------------------------------------------------------
// Bonk targets and the hoop
// ---------------------------------------------------------------------------------------------------------
function tyre(pb, x, y, z, R = 0.42, t = 0.16, rot = 0, opts = {}) {
  const g = new THREE.TorusGeometry(R, t, 6, 14);
  g.rotateX(Math.PI / 2 + rot);
  g.translate(x, y, z);
  const black = lin('#1d1f27');
  pb.add(g, { colour: (p, n) => (Math.abs(n.y) > 0.85 ? black.clone().multiplyScalar(1.4) : black), cap: 1, chip: 0, ...opts });
}

function bonks(pick, r) {
  for (const t of BONK_TARGETS) {
    const def = BONKS.find((d) => d.id === t.id);
    if (def.zone !== 'garden') continue; // the mountain's: src/render/props/mainline.js
    const pb = pick(t.z), x = t.x, z = -t.z, y = t.y0;
    if (def.kind === 'drum') { pb.wobble = t.id; buildDrum(pb, x, y + 0.04, z, P[def.colour] || P.fadedBlue); pb.wobble = null; }
    else if (def.kind === 'tyres') {
      const n = 7;
      for (let i = 0; i < n; i++) tyre(pb, x + (r() - 0.5) * 0.12, y + 0.14 + i * 0.3, z + (r() - 0.5) * 0.12, 0.42, 0.16, (r() - 0.5) * 0.12, { wobble: t.id });
    } else if (def.kind === 'sign') {
      pb.box(x - 0.04, y - 0.3, z - 0.04, x + 0.04, y + 1.9, z + 0.04, { ...steelOpts('#8b9099', 0.6), wobble: t.id });
      // yellow diamond facing uphill, black border, a white snowflake
      const d = new THREE.BoxGeometry(0.72, 0.72, 0.04);
      d.rotateZ(Math.PI / 4);
      d.translate(x, y + 1.9, z + 0.05);
      pb.add(d, { colour: lin('#F5C518'), chip: 0.3, cap: 1, wobble: t.id });
      const rim = new THREE.BoxGeometry(0.82, 0.82, 0.03);
      rim.rotateZ(Math.PI / 4);
      rim.translate(x, y + 1.9, z + 0.025);
      pb.add(rim, { colour: lin('#1c1e26'), cap: 1, ink: false, wobble: t.id });
      for (let k = 0; k < 3; k++) {
        const arm = new THREE.BoxGeometry(0.5, 0.05, 0.02);
        arm.rotateZ((k * Math.PI) / 3);
        arm.translate(x, y + 1.9, z + 0.08);
        pb.add(arm, { colour: lin('#1f6fd0'), cap: 0, ink: false, wobble: t.id });
      }
    } else if (def.kind === 'propane') {
      pb.box(x - 0.06, y - 0.3, z - 0.06, x + 0.06, y + 1.6, z + 0.06, { ...steelOpts('#6b707a', 0.8), wobble: t.id });
      const tank = new THREE.CapsuleGeometry(0.42, 0.7, 6, 14);
      tank.rotateZ(Math.PI / 2);
      tank.translate(x, y + 1.95, z);
      const white = lin('#efece4'), red = lin('#d23a2b');
      pb.add(tank, { colour: (p) => (Math.abs(p.x - x) < 0.12 ? red : white), rust: 0.25, chip: 0.4, cap: 1, wobble: t.id });
      pb.box(x - 0.05, y + 2.35, z - 0.05, x + 0.05, y + 2.48, z + 0.05, { ...steelOpts('#b0b5bc', 0.2), wobble: t.id });
    }
  }
}

function hoop(pb) {
  const h = HOOP_ZONE, R = h.innerR + 0.45, x = h.x, y = h.y, z = -h.z;
  const g = new THREE.TorusGeometry(R, 0.45, 10, 30);
  g.translate(x, y, z);
  const black = lin('#1d1f27'), lime = lin(P.lime);
  // tread blocks on the outside, a lime paint ring on the front
  pb.add(g, {
    colour: (p, n) => {
      const a = Math.atan2(p.y - y, p.x - x);
      const rr = Math.hypot(p.x - x, p.y - y);
      if (n.z > 0.55 && rr > R - 0.12 && rr < R + 0.16) return lime;
      return rr > R + 0.3 && Math.sin(a * 36) > 0 ? black.clone().multiplyScalar(1.5) : black;
    },
    cap: 1, wobble: 'H1',
  });
  // four chains to the hook
  const hookY = y + R + 2.6;
  for (const a of [0.55, 1.15, 1.99, 2.59]) {
    const top = V(x, hookY, z);
    const bot = V(x + Math.cos(a) * (R + 0.2), y + Math.sin(a) * (R + 0.2), z);
    beam(pb, bot, top, 0.045, 0.045, { ...steelOpts('#6f747d', 0.8), wobble: 'H1' });
  }
  pb.add(new THREE.TorusGeometry(0.18, 0.05, 6, 12).translate(x, hookY + 0.15, z), { ...steelOpts('#3f434c', 0.6), wobble: 'H1' });
  return V(x, hookY + 0.3, z);
}

// ---------------------------------------------------------------------------------------------------------
// Scenery: tower cranes, floodlights, fences, tent, flags, billboard, tyre piles
// ---------------------------------------------------------------------------------------------------------
function towerCrane(pb, c, hookTo) {
  const [px, pz] = c.at;
  const g = groundAt(px, pz);
  const base = W(px, g, pz), topY = g + c.height;
  const red = lin('#C8372B'), white = lin('#EFEDE6'), yel = lin(P.craneYellow);
  // concrete footing
  pb.box(base.x - 2, g - 0.5, base.z - 2, base.x + 2, g + 0.6, base.z + 2, concrete('#9a9da5'));
  // mast: red and white bands
  const bandOpts = (p) => (Math.floor((p.y - g) / 3) % 2 ? white : red);
  lattice(pb, V(base.x, g + 0.6, base.z), V(base.x, topY, base.z), { size: 1.6, bay: 2.3, m: 0.07, chord: 0.14, opts: { colour: bandOpts, rust: 0.3, chip: 0.4, cap: 1 }, braceOpts: { colour: bandOpts, rust: 0.3, chip: 0.4, cap: 0, ink: false }, up: V(0, 0, 1) });
  // slewing unit and cab
  pb.box(base.x - 1.2, topY, base.z - 1.2, base.x + 1.2, topY + 0.8, base.z + 1.2, { colour: yel, rust: 0.3, cap: 1 });
  const dir = W(c.armToward[0], 0, c.armToward[1]).sub(V(base.x, 0, base.z)).setY(0).normalize();
  const side = V(-dir.z, 0, dir.x);
  const cab = V(base.x, topY + 0.8, base.z).addScaledVector(side, 1.4);
  pb.box(cab.x - 0.8, cab.y - 1.6, cab.z - 0.8, cab.x + 0.8, cab.y, cab.z + 0.8, { colour: (p, n) => (n.y < 0.5 && p.y > cab.y - 0.9 ? lin('#2b3550') : yel), rust: 0.2, cap: 1 });
  // jib and counter-jib (triangular-ish: a square lattice with only the sides braced)
  const root = V(base.x, topY + 1.2, base.z);
  const tip = root.clone().addScaledVector(dir, c.arm);
  lattice(pb, root, tip, { size: 1.2, bay: 2.1, m: 0.06, chord: 0.12, opts: { colour: yel, rust: 0.3, chip: 0.4, cap: 1 }, braceOpts: { colour: yel, rust: 0.3, chip: 0.4, cap: 0, ink: false }, faces: [0, 1, 2, 3] });
  const tail = root.clone().addScaledVector(dir, -12);
  lattice(pb, root, tail, { size: 1.2, bay: 2.4, m: 0.06, chord: 0.12, opts: { colour: yel, rust: 0.3, chip: 0.4, cap: 1 }, braceOpts: { colour: yel, rust: 0.3, chip: 0.4, cap: 0, ink: false }, faces: [0, 2] });
  for (let i = 0; i < 3; i++) {
    const p = root.clone().addScaledVector(dir, -9.5 - i * 1.0);
    pb.box(p.x - 0.5, p.y - 1.6, p.z - 0.5, p.x + 0.5, p.y - 0.6, p.z + 0.5, concrete('#9fa2aa'));
  }
  // the A-frame peak and stays
  const peak = root.clone().add(V(0, 6, 0));
  beam(pb, root.clone().addScaledVector(side, 0.5), peak, 0.14, 0.14, { colour: yel, rust: 0.3, cap: 1 });
  beam(pb, root.clone().addScaledVector(side, -0.5), peak, 0.14, 0.14, { colour: yel, rust: 0.3, cap: 1 });
  beam(pb, peak, root.clone().addScaledVector(dir, c.arm * 0.6).add(V(0, 0.6, 0)), 0.04, 0.04, steelOpts('#3b3f48', 0.4));
  beam(pb, peak, tail.clone().add(V(0, 0.6, 0)), 0.04, 0.04, steelOpts('#3b3f48', 0.4));
  // trolley and hook cable
  const hookPoint = hookTo || tip.clone().addScaledVector(dir, -4).add(V(0, -14, 0));
  const trolley = V(hookPoint.x, root.y - 0.7, hookPoint.z);
  pb.box(trolley.x - 0.4, trolley.y - 0.3, trolley.z - 0.4, trolley.x + 0.4, trolley.y + 0.1, trolley.z + 0.4, { colour: lin('#3b3f48'), rust: 0.5, cap: 1 });
  for (const s of [-0.12, 0.12]) beam(pb, trolley.clone().addScaledVector(side, s), hookPoint.clone().addScaledVector(side, s).add(V(0, 0.4, 0)), 0.03, 0.03, { ...steelOpts('#2b2e36', 0.2), ink: false, sway: 0.5 });
  pb.box(hookPoint.x - 0.3, hookPoint.y + 0.3, hookPoint.z - 0.2, hookPoint.x + 0.3, hookPoint.y + 0.8, hookPoint.z + 0.2, { colour: yel, rust: 0.4, cap: 1, sway: 0.8 });
}

function floodlight(pb, px, pz) {
  const g = groundAt(px, pz), x = px, z = -pz, top = g + 11;
  pb.rod(V(x, g - 0.3, z), V(x, top, z), 0.13, steelOpts('#7d828c', 0.5), 8, 0.09);
  pb.box(x - 1.0, top - 0.06, z - 0.08, x + 1.0, top + 0.06, z + 0.08, steelOpts('#5a5f69', 0.4));
  const face = lin('#FFF4C8');
  for (const dx of [-0.7, -0.23, 0.23, 0.7]) {
    pb.box(x + dx - 0.2, top + 0.08, z - 0.2, x + dx + 0.2, top + 0.45, z + 0.12, { colour: (p, n) => (n.z < -0.5 ? face : lin('#3d414b')), rust: 0.2, cap: 1 });
  }
}

function fence(pb, x0, z0, x1, z1, fences) {
  // chain-link panels: posts and rails here, the mesh as a decal (see graffiti.js)
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.6));
  for (let i = 0; i <= n; i++) {
    const px = x0 + ((x1 - x0) * i) / n, pz = z0 + ((z1 - z0) * i) / n;
    const g = groundAt(px, pz);
    pb.box(px - 0.035, g - 0.3, -pz - 0.035, px + 0.035, g + 1.9, -pz + 0.035, steelOpts('#8a8f98', 0.5));
    if (i < n) {
      const qx = x0 + ((x1 - x0) * (i + 1)) / n, qz = z0 + ((z1 - z0) * (i + 1)) / n, gq = groundAt(qx, qz);
      beam(pb, V(px, g + 1.85, -pz), V(qx, gq + 1.85, -qz), 0.04, 0.04, steelOpts('#8a8f98', 0.5));
      fences.push({ a: V(px, g + 0.05, -pz), b: V(qx, gq + 0.05, -qz), h: 1.8 });
    }
  }
}

function canopy(pb, px, pz) {
  const g = groundAt(px, pz), x = px, z = -pz, s = 1.6, h = 2.3;
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pb.box(x + dx * s - 0.03, g - 0.2, z + dz * s - 0.03, x + dx * s + 0.03, g + h, z + dz * s + 0.03, steelOpts('#c9ccd2', 0.1));
  const roof = new THREE.ConeGeometry(s * 1.42, 0.8, 4, 1);
  roof.rotateY(Math.PI / 4);
  roof.translate(x, g + h + 0.4, z);
  const red = lin('#E5242E'), white = lin('#F4F1EA');
  pb.add(roof, { colour: (p) => (Math.floor((Math.atan2(p.z - z, p.x - x) + Math.PI) / (Math.PI / 4)) % 2 ? red : white), cap: 1, flat: true });
  // valance
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const c = V(x + Math.cos(a) * s, g + h - 0.15, z + Math.sin(a) * s);
    const t = V(-Math.sin(a), 0, Math.cos(a));
    beam(pb, c.clone().addScaledVector(t, -s), c.clone().addScaledVector(t, s), 0.02, 0.3, { colour: i % 2 ? red : white, cap: 0, ink: false });
  }
  // a folding table with a cooler
  pb.box(x - 0.8, g + 0.72, z - 0.35, x + 0.8, g + 0.76, z + 0.35, { colour: lin('#e8e6df'), cap: 1 });
  pb.box(x + 0.2, g + 0.76, z - 0.2, x + 0.7, g + 1.1, z + 0.2, { colour: lin(P.cyan), cap: 1 });
}

function flags(pb) {
  const f = SCENERY.flags;
  const [ax, az] = f.from, [bx, bz] = f.to;
  const ga = groundAt(ax, az), gb = groundAt(bx, bz);
  pb.rod(W(ax, ga - 0.3, az), W(ax, ga + f.height + 0.3, az), 0.06, steelOpts('#b6bac1', 0.2), 8);
  pb.rod(W(bx, gb - 0.3, bz), W(bx, gb + f.height + 0.3, bz), 0.06, steelOpts('#b6bac1', 0.2), 8);
  const n = 22, cols = [P.pink, P.cyan, P.lime, P.orange, '#F5C518'];
  const line = (t) => W(ax + (bx - ax) * t, ga + (gb - ga) * t + f.height - 1.1 * Math.sin(Math.PI * t), az + (bz - az) * t);
  for (let i = 0; i < n; i++) {
    const a = line(i / n), b = line((i + 1) / n);
    beam(pb, a, b, 0.012, 0.012, { colour: lin('#30333c'), cap: 0, ink: false, sway: 0.6 });
    const m = a.clone().lerp(b, 0.5);
    const tri = new THREE.BufferGeometry();
    const w = a.distanceTo(b) * 0.42;
    const d = b.clone().sub(a).normalize();
    const p0 = m.clone().addScaledVector(d, -w), p1 = m.clone().addScaledVector(d, w), p2 = m.clone().add(V(0, -0.5, 0));
    tri.setAttribute('position', new THREE.Float32BufferAttribute([p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p0.x, p0.y, p0.z, p2.x, p2.y, p2.z, p1.x, p1.y, p1.z], 3));
    tri.computeVertexNormals();
    pb.add(tri, { colour: lin(cols[i % cols.length]), cap: 0, ink: false, sway: 1 });
  }
}

function billboard(pb, decals) {
  const [px, pz] = SCENERY.billboard.at;
  const g = groundAt(px, pz), x = px, z = -pz;
  const w = 9, h = 4.5, y0 = g + 8.4; // above the start wall behind it
  for (const dx of [-3, 3]) {
    pb.box(x + dx - 0.16, g - 0.3, z + 0.2, x + dx + 0.16, y0 + 0.2, z + 0.52, steelOpts('#6f747d', 0.7));
    for (let yy = g + 1.5; yy < y0; yy += 2.2) beam(pb, V(x + dx, yy, z + 0.36), V(x + dx, yy + 2.0, z + 1.6), 0.08, 0.08, steelOpts('#6f747d', 0.7));
  }
  beam(pb, V(x - 3, y0 - 2, z + 0.36), V(x + 3, y0 - 2, z + 0.36), 0.1, 0.1, steelOpts('#6f747d', 0.7));
  // the board, facing the park (downhill = world -z), with a frame and a catwalk
  pb.box(x - w / 2, y0, z - 0.05, x + w / 2, y0 + h, z + 0.25, { colour: lin('#ebe6da'), rust: 0.2, chip: 0.6, cap: 1 });
  pb.box(x - w / 2 - 0.15, y0 - 0.15, z - 0.12, x + w / 2 + 0.15, y0, z + 0.3, steelOpts('#3b3f48', 0.6));
  pb.box(x - w / 2 - 0.15, y0 + h, z - 0.12, x + w / 2 + 0.15, y0 + h + 0.15, z + 0.3, steelOpts('#3b3f48', 0.6));
  pb.box(x - w / 2, y0 - 0.25, z - 0.8, x + w / 2, y0 - 0.17, z, steelOpts('#5d626c', 0.6));
  for (const dx of [-3.2, 0, 3.2]) pb.box(x + dx - 0.12, y0 + h + 0.15, z - 0.6, x + dx + 0.12, y0 + h + 0.35, z - 0.1, { colour: lin('#3d414b'), cap: 1 });
  decals.push({ word: 'TITLE', centre: V(x, y0 + h / 2, z - 0.06), normal: V(0, 0, -1), width: w - 0.4, height: h - 0.3 });
}

function tyrePiles(pick, r) {
  const piles = [[-63, 24], [64, 46], [-62, 98], [63, 150], [-64, 184], [-20, 196], [44, 196]].map(([x, z]) => [x, gz(z)]);
  for (const [px, pz] of piles) {
    const pb = pick(pz);
    const n = 4 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = r() * 1.4;
      const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      const lying = r() < 0.7;
      const y = groundAt(x, z) + (lying ? 0.12 + (i > 3 ? 0.3 : 0) : 0.4);
      tyre(pb, x, y, -z, 0.4, 0.15, lying ? (r() - 0.5) * 0.4 : Math.PI / 2 * (0.7 + r() * 0.3), { ink: false });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
/** Build every prop. Returns { builders: { region: PropBuilder }, decals, fences }. */
export function buildParkProps() {
  const builders = Object.fromEntries(REGIONS.map((k) => [k, new PropBuilder()]));
  const pick = (pz) => builders[regionOf(pz)];
  const decals = [], fences = [];
  const r = rng(5);
  // containers D1 and D2 (D1 keeps its step 3 build; JAM is placed by the look scene)
  const d1 = BOXES.find((b) => b.id === 'D1'), d2 = BOXES.find((b) => b.id === 'D2');
  const c1 = buildContainer(pick(d1.c[1]), d1, { colour: P.primerRed });
  buildContainer(pick(d2.c[1]), d2, { colour: P.fadedBlue });
  // D2's long sides: RUST on the park side, TWEAK on the left-bank side
  decals.push({ word: 'RUST', centre: W(d2.c[0] + d2.sx / 2 + 0.045, boxTop(d2) - 1.3, d2.c[1] + 3), normal: V(1, 0, 0), width: 5.6, height: 2.0 });
  decals.push({ word: 'TWEAK', centre: W(d2.c[0] - d2.sx / 2 - 0.045, boxTop(d2) - 1.3, d2.c[1] - 3.5), normal: V(-1, 0, 0), width: 5.6, height: 2.0 });
  containerWalls(pick, decals);
  bus(pick(gz(102)), BOXES.find((b) => b.id === 'D3'), decals);
  carWalls(pick);
  rails(pick, r);
  funbox(pick(gz(126)), SOLIDS.find((s) => s.id === 'F1'));
  dock(pick(gz(160)), SOLIDS.find((s) => s.id === 'D5'), decals);
  for (const s of STAIR_SOLIDS) stairs(pick(s.pz0), s); // (the Garden's S1; the mountain's stairs are STAIR_PROPS)
  tankQuarter(pick(gz(100)), QUARTERS.find((q) => q.id === 'Q1'), decals);
  copingQuarter(pick(gz(160)), QUARTERS.find((q) => q.id === 'Q2'));
  bonks(pick, r);
  const hook = hoop(pick(gz(142)));
  for (const c of SCENERY.towerCranes) towerCrane(pick(c.at[1]), c, c.holds ? hook : null);
  for (const [px, pz] of SCENERY.floodlights) floodlight(pick(pz), px, pz);
  canopy(pick(SCENERY.canopy.at[1]), ...SCENERY.canopy.at);
  flags(pick(gz(0)));
  billboard(builders.summit, decals);
  gateContainers(pick, decals);
  tyrePiles(pick, r);
  buildObjectProps((pz) => pick(pz), 'garden'); // world objects in the Garden (stage W2)
  // chain-link fence: beside the Garden deck and along the outer banks by the tows' top turn
  fence(builders.A, GARDEN_DECK.px1 + 2, gz(-12), GARDEN_DECK.px1 + 12, gz(-12), fences);
  fence(builders.A, GARDEN_DECK.px0 - 2, gz(-12), GARDEN_DECK.px0 - 12, gz(-12), fences);
  fence(builders.C, -64, gz(140), -64, gz(160), fences);
  fence(builders.B, 64, gz(76), 64, gz(84), fences);
  return { builders, decals, fences, d1: c1 };
}
