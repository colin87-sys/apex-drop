// The rider, built at runtime in code with the copied model kit (tools/kit/kit.mjs) on the copied 19-bone rider
// skeleton (src/vendor/apex/rig.js) plus the board's three bones: one skinned geometry with 22 joints in the
// clip pack's layout order, so a Pose's quaternions drive it directly.
//
// Design (docs-plan/PLAN.md, "The rider"): mustard beanie, mirrored goggles and a neck gaiter (no face), an
// oversized cream hoodie with the hood bunched at the neck, baggy charcoal pants stacked over off-white boots,
// black gloves, a red board with a white underside. About 1.66 m tall.
//
// Everything is authored in the skeleton's BIND pose (an A-pose; rig.js), rider facing -Z, +X = the rider's
// right, ground at y = 0. Each vertex carries a colour (part colour x baked AO), skin joints and weights, a
// flutter amount (how far the cloth may wave) and an outline normal.
import * as THREE from 'three';
import { V3, loft as kitLoft, blob as kitBlob, tube as kitTube, box, cyl as kitCyl, bakeAO, col, smooth, lerp, xf } from '../../tools/kit/kit.mjs';
import { TOY_BONES, toyBindWorld, toyBonePoint } from '../vendor/apex/rig.js';
import { buildBoard } from './riderBoard.js';
import { addOutlineNormals } from './outline.js';
import { PALETTE } from '../config.js';
import { riderColours, skinOf, DEFAULT_SKIN } from './skins.js';

// Detail: 1 for the drawn rider; buildRiderGeometry({ detail }) builds a coarser copy (fewer sides and rings on
// every curved part) for the live shadow, where only the silhouette on the snow shows.
let DETAIL = 1;
const q = (n, min) => (DETAIL === 1 ? n : Math.max(min, Math.round(n * DETAIL)));
const loft = (keys, o = {}) => kitLoft(keys, { ...o, seg: q(o.seg ?? 24, 6), steps: q(o.steps ?? 6, 1) });
const blob = (rx, ry, rz, o = {}) => kitBlob(rx, ry, rz, { ...o, seg: q(o.seg ?? 28, 6), rings: q(o.rings ?? 18, 4) });
const tube = (pts, r, o = {}) => kitTube(pts, r, { ...o, seg: q(o.seg ?? 10, 3), samples: o.samples === undefined ? undefined : q(o.samples, 3) });
const cyl = (rt, rb, h, seg = 16, open = false) => kitCyl(rt, rb, h, q(seg, 5), open);

export const RIDER_BONES = [...TOY_BONES, 'board', 'nose', 'tail'];
const BI = Object.fromEntries(RIDER_BONES.map((b, i) => [b, i]));
export const BIND = toyBindWorld();
const M = (b) => new THREE.Matrix4().fromArray(Array.from(BIND[b].m));
const P = (b) => V3(...BIND[b].p);
const AT = (b, x, y, z) => V3(...toyBonePoint(BIND, b, x, y, z));
/** Unit direction of a limb bone (its local -Y) in the bind pose. */
const DOWN = (b) => AT(b, 0, -1, 0).sub(P(b)).normalize();

export const RIDER_COLOURS = {
  hoodie: PALETTE.hoodie, hoodieRib: '#D4C8AE', hoodieShade: '#DDD1B6', patch: '#D8432F',
  pants: PALETTE.pants, pantsLight: '#2E313C',
  beanie: PALETTE.beanie, beanieCuff: '#C98C1E',
  gaiter: '#3E8E9A', skin: '#E2A98A', cheek: '#E58F80',
  frame: '#16171C', lensTop: '#FFC14D', lensMid: '#FF6F61', lensLow: '#6A5CFF',
  glove: '#1C1D22', boot: PALETTE.boots, bootPanel: '#CFCAC0', sole: '#3A3C44', lace: '#2F323B',
  string: '#F5F1E6',
};
// look plan L3: the skin's colours over the parts (jacket primary, trousers secondary, gloves, the beanie's cuff, boot
// soles and the back print in the accent, an ink beanie). The board's colours ride along in RIDER_COLOURS.board
Object.assign(RIDER_COLOURS, riderColours(skinOf(DEFAULT_SKIN)));

// ---------------------------------------------------------------------------------------------------------
// Skin weights by tag, from the vertex's bind position
// ---------------------------------------------------------------------------------------------------------
const along = (p, a, d) => p.clone().sub(a).dot(d);

function weightsFor(p, tag) {
  if (typeof tag === 'function') return tag(p);
  if (BI[tag] !== undefined) return [[tag, 1]];
  const s = p.x < 0 ? 'L' : 'R';
  switch (tag) {
    case 'spine': {
      // hips -> torso -> chest by height; the shoulder caps follow the arm a little
      const a = smooth(0.84, 0.98, p.y), b = smooth(1.0, 1.15, p.y);
      const sh = P('arm' + s);
      const cap = smooth(sh.y - 0.16, sh.y - 0.03, p.y) * smooth(Math.abs(sh.x) - 0.09, Math.abs(sh.x) + 0.01, Math.abs(p.x)) * 0.5;
      return [['hips', (1 - a) * (1 - cap)], ['torso', a * (1 - b) * (1 - cap)], ['chest', a * b * (1 - cap)], ['arm' + s, cap]];
    }
    case 'neck': {
      const h = smooth(1.36, 1.44, p.y);
      return [['chest', 1 - h], ['head', h]];
    }
    case 'pelvis': {
      const hip = P('hip' + s);
      const legw = smooth(hip.y + 0.02, hip.y - 0.12, p.y) * smooth(0.02, 0.1, Math.abs(p.x)) * 0.8;
      const up = smooth(0.9, 1.0, p.y);
      return [['hips', (1 - legw) * (1 - up)], ['torso', up * (1 - legw)], ['hip' + s, legw]];
    }
    case 'leg': {
      const hip = P('hip' + s), knee = P('knee' + s), ankle = P('foot' + s);
      const wHip = smooth(hip.y + 0.05, hip.y - 0.1, p.y);
      const wKnee = smooth(knee.y + 0.06, knee.y - 0.06, p.y);
      const wFoot = smooth(ankle.y + 0.08, ankle.y - 0.04, p.y) * 0.55;
      return [['hips', 1 - wHip], ['hip' + s, wHip * (1 - wKnee)], ['knee' + s, wKnee * (1 - wFoot)], ['foot' + s, wKnee * wFoot]];
    }
    case 'arm': {
      const sh = P('arm' + s), el = P('elbow' + s), wr = P('hand' + s);
      const wArm = smooth(-0.07, 0.04, along(p, sh, DOWN('arm' + s)));
      const wElb = smooth(-0.05, 0.05, along(p, el, DOWN('elbow' + s)));
      const wHand = smooth(-0.03, 0.02, along(p, wr, DOWN('elbow' + s)));
      return [['chest', 1 - wArm], ['arm' + s, wArm * (1 - wElb)], ['elbow' + s, wElb * (1 - wHand)], ['hand' + s, wElb * wHand]];
    }
    case 'hand': return [['hand' + s, 1]];
    case 'foot': return [['foot' + s, 1]];
    default: throw new Error(`unknown rig tag ${tag}`);
  }
}

// ---------------------------------------------------------------------------------------------------------
// The builder: triangles with colour, skin and flutter
// ---------------------------------------------------------------------------------------------------------
class RiderBuilder {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.skin = []; this.flut = []; this.glow = []; this.tris = 0; }

  /**
   * add(geo, colour, { rig, at (Matrix4 or kit mat4 opts), mirror, paint(ctx) -> colour, flat, flutter (n or fn(p)), glow (colours that
   *   shine whatever the light: fn(colour) -> 0..1) })
   */
  add(geo, colour, opts = {}) {
    let g = geo;
    if (opts.at) g = xf(g, opts.at);
    if (opts.flat) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('normal'); g.computeVertexNormals(); }
    else if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position'), nrm = g.getAttribute('normal');
    const index = g.index ? g.index.array : null;
    const nTri = index ? index.length / 3 : pos.count / 3;
    const passes = opts.mirror ? [1, -1] : [1];
    const tag = opts.rig || 'spine';
    const Pk = [V3(), V3(), V3()], Nk = [V3(), V3(), V3()];
    const ctx = { p: V3(), n: V3(), mirrored: false };
    for (const sx of passes) {
      for (let f = 0; f < nTri; f++) {
        for (let k = 0; k < 3; k++) {
          const vi = index ? index[f * 3 + k] : f * 3 + k;
          Pk[k].set(pos.getX(vi) * sx, pos.getY(vi), pos.getZ(vi));
          Nk[k].set(nrm.getX(vi) * sx, nrm.getY(vi), nrm.getZ(vi));
        }
        let c = colour;
        if (opts.paint) {
          ctx.p.copy(Pk[0]).add(Pk[1]).add(Pk[2]).multiplyScalar(1 / 3);
          ctx.n.copy(Nk[0]).add(Nk[1]).add(Nk[2]).normalize();
          ctx.mirrored = sx < 0;
          c = opts.paint(ctx) || colour;
        }
        const rgb = col(c);
        for (const k of sx < 0 ? [0, 2, 1] : [0, 1, 2]) {
          const p = Pk[k];
          this.pos.push(p.x, p.y, p.z);
          this.nrm.push(Nk[k].x, Nk[k].y, Nk[k].z);
          this.col.push(rgb[0], rgb[1], rgb[2]);
          this.skin.push(weightsFor(p, tag));
          const fl = typeof opts.flutter === 'function' ? opts.flutter(p) : (opts.flutter || 0);
          this.flut.push(fl);
          this.glow.push(opts.glow ? opts.glow(c) : 0);
        }
        this.tris++;
      }
    }
    return this;
  }

  /** Add a kit Model's raw triangles (its own colours and two-bone skin over its `bones`). */
  addModel(model) {
    for (const b of model.buckets.values()) {
      const n = b.pos.length / 3;
      for (let i = 0; i < n; i++) {
        this.pos.push(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]);
        this.nrm.push(b.nrm[i * 3], b.nrm[i * 3 + 1], b.nrm[i * 3 + 2]);
        this.col.push(b.col[i * 3], b.col[i * 3 + 1], b.col[i * 3 + 2]);
        const [j0, j1, w0, w1] = b.skin.slice(i * 4, i * 4 + 4);
        this.skin.push([[model.bones[j0], w0 / 255], [model.bones[j1], w1 / 255]]);
        this.flut.push(0);
        this.glow.push(0);
      }
      this.tris += n / 3;
    }
  }

  compile({ ao = true } = {}) {
    const map = new Map();
    const pos = [], nrm = [], colr = [], skin = [], flut = [], glow = [], idx = [];
    const n = this.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const px = this.pos[i * 3], py = this.pos[i * 3 + 1], pz = this.pos[i * 3 + 2];
      const nx = this.nrm[i * 3], ny = this.nrm[i * 3 + 1], nz = this.nrm[i * 3 + 2];
      const cr = this.col[i * 3], cg = this.col[i * 3 + 1], cb = this.col[i * 3 + 2];
      const key = `${Math.round(px * 1e5)},${Math.round(py * 1e5)},${Math.round(pz * 1e5)},${Math.round(nx * 127)},${Math.round(ny * 127)},${Math.round(nz * 127)},${Math.round(cr * 4000)},${Math.round(cg * 4000)},${Math.round(cb * 4000)}`;
      let id = map.get(key);
      if (id === undefined) {
        id = pos.length / 3;
        map.set(key, id);
        pos.push(px, py, pz);
        const l = Math.hypot(nx, ny, nz) || 1;
        nrm.push(nx / l, ny / l, nz / l);
        colr.push(cr, cg, cb);
        skin.push(this.skin[i]);
        flut.push(this.flut[i]);
        glow.push(this.glow[i]);
      }
      idx.push(id);
    }
    if (ao) bakeAO([{ slot: 'rider', positions: pos, normals: nrm, colors: colr, indices: idx }], { strength: 0.2, // look plan L3 (was 0.55): occlusion only in deep creases, flat blocks
      radius: 0.07, rays: 16, cell: 0.008, skip: 0.016 });
    const vc = pos.length / 3;
    const si = new Uint16Array(vc * 4), sw = new Float32Array(vc * 4);
    for (let i = 0; i < vc; i++) {
      const ws = skin[i].filter(([, w]) => w > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = ws.reduce((a, [, w]) => a + w, 0) || 1;
      ws.forEach(([b, w], k) => { si[i * 4 + k] = BI[b]; sw[i * 4 + k] = w / sum; });
      if (!ws.length) { si[i * 4] = BI.chest; sw[i * 4] = 1; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setAttribute('flutter', new THREE.Float32BufferAttribute(flut, 1));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
    g.setIndex(idx);
    addOutlineNormals(g);
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------------------------------------------------
// The figure
// ---------------------------------------------------------------------------------------------------------
const R = RIDER_COLOURS;
const HEAD = V3(0, 1.505, -0.012); // head centre (radius 0.125)

// the face shows as a strip of skin between the goggles and the gaiter, with flushed cheeks
function facePaint(c) {
  const H = HEAD;
  if (c.p.z > H.z - 0.045 || c.p.y < 1.39 || c.p.y > H.y - 0.015) return null;
  return Math.abs(c.p.x) > 0.055 ? R.cheek : R.skin;
}

function buildHead(b) {
  const H = HEAD;
  // the head itself, mostly covered (beanie above, goggles across, gaiter below)
  b.add(blob(0.112, 0.128, 0.118, { seg: 14, rings: 9 }), R.gaiter, {
    rig: 'head', at: { p: [H.x, H.y, H.z] },
    paint: (c) => facePaint(c) || null,
  });
  // beanie: a slouchy dome sitting low on the brow, folded cuff
  b.add(blob(0.13, 0.15, 0.134, {
    seg: 18, rings: 11,
    disp: (d) => 1 + 0.06 * Math.max(0, d.z) * Math.max(0, d.y) - 0.02 * Math.max(0, -d.z), // a little slouch at the back
  }), R.beanie, {
    rig: 'head', at: { p: [H.x, H.y + 0.018, H.z + 0.004] },
    // only the top cap; the rest is inside the head
    paint: (c) => (c.p.y < H.y + 0.03 ? facePaint(c) || R.gaiter : null),
  });
  // the cuff: a fat ring around the brow
  b.add(tube(ring(0.128, 0.134, H.y + 0.035, H.z, 20), 0.024, { closed: true, seg: 6, samples: 28, rz: 0.03, caps: [false, false] }), R.beanieCuff, {
    rig: 'head',
    paint: (c) => ((Math.round((Math.atan2(c.p.x, c.p.z - H.z) + Math.PI) * 9) % 2) ? R.beanieCuff : R.beanieRib), // ribs
  });
  // goggles: a wide curved lens band on the front, a black frame, a strap round the back
  const lens = [];
  for (let i = 0; i <= 18; i++) {
    const a = lerp(-1.25, 1.25, i / 18); // angle from straight ahead
    lens.push([Math.sin(a) * 0.142, H.y - 0.004, H.z - Math.cos(a) * 0.148]);
  }
  const LENS = new Set([R.lensTop, R.lensMid, R.lensLow]);
  b.add(tube(lens, 0.038, { seg: 8, samples: 22, rz: 0.02, n: 3.5, front: [0, 0, -1] }), R.frame, {
    rig: 'head', glow: (c) => (LENS.has(c) ? 0.85 : 0),
    paint: (c) => {
      // the lens: everything facing forward inside the frame's rim
      const fwd = -c.n.z * 0.7 + Math.abs(c.n.x) * 0.3;
      const y = c.p.y - (H.y - 0.004);
      if (fwd > 0.45 && Math.abs(y) < 0.028 && Math.abs(c.p.x) < 0.136) return y > 0.01 ? R.lensTop : y > -0.01 ? R.lensMid : R.lensLow;
      return null;
    },
  });
  b.add(tube(ring(0.137, 0.14, H.y - 0.006, H.z + 0.004, 16, 1.2), 0.012, { seg: 6, samples: 24, rz: 0.004, caps: [true, true] }), R.frame, { rig: 'head' });
  // gaiter: covers the face below the goggles and the neck, slightly baggy, with a mustard stripe
  b.add(loft([
    { c: [0, 1.34, 0.0], rx: 0.085, rz: 0.085 },
    { c: [0, 1.39, -0.008], rx: 0.098, rz: 0.1 },
    { c: [0, 1.395, -0.01], rx: 0.1, rz: 0.102 },
    { c: [0, 1.41, -0.012], rx: 0.104, rz: 0.106 },
  ], { seg: 16, steps: 3, caps: [false, false] }), R.gaiter, { rig: 'neck' });
}

/** Points of a horizontal ring (closed tubes skip the duplicate last point). */
function ring(rx, rz, y, zc, n, arc = Math.PI) {
  const pts = [];
  const full = arc >= Math.PI;
  const m = full ? n : n + 1;
  for (let i = 0; i < m; i++) {
    const a = full ? (i / n) * Math.PI * 2 : Math.PI - arc + (i / n) * arc * 2; // partial arcs run round the back
    pts.push([Math.sin(a) * rx, y, zc - Math.cos(a) * rz]);
  }
  return pts;
}

function buildHoodie(b) {
  const flutHem = (p) => smooth(0.88, 0.76, p.y) * (0.55 + 0.45 * smooth(-0.05, 0.12, p.z));
  // the body: oversized, boxy, hem at the upper thigh
  const keys = [
    { c: [0, 0.745, 0.008], rx: 0.205, rz: 0.15, n: 2.6 },
    { c: [0, 0.79, 0.006], rx: 0.222, rz: 0.162, n: 2.6 },
    { c: [0, 0.9, 0.004], rx: 0.232, rz: 0.165, n: 2.6 },
    { c: [0, 1.04, 0.0], rx: 0.242, rz: 0.165, n: 2.5 },
    { c: [0, 1.16, 0.004], rx: 0.242, rz: 0.155, n: 2.4 },
    { c: [0, 1.25, 0.01], rx: 0.18, rz: 0.125, n: 2.2 },
    { c: [0, 1.31, 0.012], rx: 0.095, rz: 0.09, n: 2 },
  ];
  b.add(loft(keys, {
    seg: 24, steps: 3, caps: [true, true],
    // soft folds above the hem band
    disp: (th, v) => 1 + 0.018 * Math.sin(th * 7 + 1.3) * smooth(0.25, 0.05, v),
  }), R.hoodie, {
    rig: 'spine', flutter: flutHem,
    paint: (c) => {
      if (c.p.y < 0.79) return R.hoodieRib; // ribbed hem band
      // a small red patch on the left chest
      if (c.n.z < -0.5 && Math.hypot(c.p.x + 0.1, c.p.y - 1.1) < 0.028) return R.patch;
      // look plan L3: the back print, a big chevron between the shoulder blades (the back is the hero view)
      if (c.n.z > 0.35 && Math.abs(c.p.x) < 0.19 && Math.abs(c.p.y - (0.93 + 0.75 * Math.abs(c.p.x))) < 0.05) return R.print;
      return null;
    },
  });
  // kangaroo pocket: a raised panel on the belly
  const pocket = box(0.25, 0.13, 0.02, 0.008, 2);
  b.add(pocket, R.hoodieShade, { rig: 'spine', at: { p: [0, 0.885, -0.163], r: [-0.06, 0, 0] }, flutter: 0.15 });
  // hood, bunched round the back of the neck: a thick ring, fatter and higher at the back
  const hood = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2; // 0 = front
    const back = 0.5 - 0.5 * Math.cos(a);
    hood.push([Math.sin(a) * (0.118 + 0.03 * back), 1.3 + 0.075 * back, 0.012 - Math.cos(a) * (0.11 + 0.035 * back)]);
  }
  b.add(tube(hood, (t) => 0.034 + 0.035 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2)), { closed: true, seg: 8, samples: 28, caps: [false, false] }), R.hoodieShade, {
    rig: 'chest', flutter: (p) => 0.6 * smooth(0.02, 0.15, p.z),
  });
  // drawstrings hanging from the front of the hood
  for (const sx of [-1, 1]) {
    const x = sx * 0.045;
    b.add(tube([[x, 1.3, -0.118], [x * 1.1, 1.24, -0.147], [x * 1.15, 1.17, -0.16]], 0.0065, { seg: 5, samples: 8 }), R.string, { rig: 'chest', flutter: 1 });
    b.add(cyl(0.008, 0.008, 0.022, 6), R.lace, { rig: 'chest', at: { p: [x * 1.15, 1.16, -0.16] }, flutter: 1 });
  }
  // sleeves: one baggy tube from inside the shoulder to the wrist, bunched at the elbow and the cuff
  for (const s of ['L', 'R']) {
    const sh = P('arm' + s), el = P('elbow' + s), wr = P('hand' + s);
    const d1 = DOWN('arm' + s), d2 = DOWN('elbow' + s);
    const pts = [sh.clone().addScaledVector(d1, -0.04), sh.clone().addScaledVector(d1, 0.07), el, el.clone().addScaledVector(d2, 0.1), wr.clone().addScaledVector(d2, -0.035)].map((v) => [v.x, v.y, v.z]);
    b.add(tube(pts, (t) => lerp(0.092, 0.072, t), {
      seg: 12, samples: 18, caps: [true, true],
      disp: (th, v) => 1 + 0.07 * Math.sin(v * 38 + th * 2) * (smooth(0.35, 0.5, v) * smooth(0.7, 0.55, v) + smooth(0.75, 0.95, v)),
    }), R.hoodie, { rig: 'arm', flutter: (p) => 0.25 * smooth(0, 0.2, along(p, sh, d1)) });
    // ribbed cuff
    const c0 = wr.clone().addScaledVector(d2, -0.05), c1 = wr.clone().addScaledVector(d2, 0.005);
    b.add(tube([[c0.x, c0.y, c0.z], [c1.x, c1.y, c1.z]], 0.056, { seg: 12, samples: 3 }), R.hoodieRib, { rig: 'arm' });
  }
}

function buildHands(b) {
  for (const s of ['L', 'R']) {
    const sx = s === 'L' ? -1 : 1;
    const m = M('hand' + s);
    // mitt-like glove in the hand's frame (local -Y runs down the fingers); the thumb points forward (-Z)
    const glove = (geo, at) => b.add(geo, R.glove, { rig: 'hand', at: new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(...at)) });
    glove(blob(0.043, 0.062, 0.03, { seg: 12, rings: 9 }), [0, -0.058, 0]);
    glove(blob(0.016, 0.03, 0.017, { seg: 8, rings: 6 }), [sx * -0.004, -0.04, -0.035]);
    glove(cyl(0.047, 0.044, 0.05, 12), [0, -0.012, 0]);
  }
}

function buildPants(b) {
  const flutLeg = (p) => 0.7 * smooth(0.42, 0.2, p.y);
  // seat and crotch, mostly under the hoodie
  b.add(loft([
    { c: [0, 0.98, 0.01], rx: 0.19, rz: 0.13 },
    { c: [0, 0.86, 0.012], rx: 0.208, rz: 0.15 },
    { c: [0, 0.74, 0.018], rx: 0.196, rz: 0.14 },
    { c: [0, 0.69, 0.02], rx: 0.12, rz: 0.1 },
  ], { seg: 18, steps: 2, caps: [true, 'dome'] }), R.pants, { rig: 'pelvis' });
  for (const s of ['L', 'R']) {
    const hip = P('hip' + s), knee = P('knee' + s), ankle = P('foot' + s);
    const out = s === 'L' ? -1 : 1;
    const pts = [
      [hip.x * 0.7, hip.y + 0.06, 0.01], [hip.x + out * 0.012, hip.y - 0.04, 0.0], [knee.x + out * 0.01, knee.y, -0.006],
      [ankle.x + out * 0.006, ankle.y + 0.07, 0.0], [ankle.x, ankle.y - 0.06, 0.012],
    ];
    b.add(tube(pts, (t) => (t < 0.55 ? lerp(0.112, 0.094, t / 0.55) : lerp(0.094, 0.104, (t - 0.55) / 0.45)), {
      seg: 12, samples: 20, caps: [false, true],
      // stacked folds over the boot, a crease behind the knee
      disp: (th, v) => 1 + 0.08 * Math.sin(v * 46 + th * 1.5) * smooth(0.72, 0.92, v) + 0.03 * Math.sin(th * 3) * smooth(0.3, 0.45, v) * smooth(0.6, 0.45, v),
    }), R.pants, {
      rig: 'leg', flutter: flutLeg,
      paint: (c) => (c.n.y > 0.35 && c.p.y < 0.3 ? R.pantsLight : null), // fold tops catch the light
    });
  }
}

function buildBoots(b) {
  for (const s of ['L', 'R']) {
    const m = M('foot' + s);
    // in the foot's frame: ankle at the origin, sole at y = -0.161, toes toward -Z, the boot centred 3.5 cm forward
    const boot = (geo, colour, at, paint) => b.add(geo, colour, { rig: 'foot', at: new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(...at)), paint });
    boot(box(0.12, 0.034, 0.31, 0.014, 2), R.sole, [0, -0.144, -0.035]);
    boot(blob(0.064, 0.072, 0.15, { seg: 12, rings: 8, n: 2.3 }), R.boot, [0, -0.098, -0.04]);
    boot(cyl(0.064, 0.07, 0.15, 14), R.boot, [0, -0.04, 0.008]);
    // lace panel / power strap
    boot(box(0.07, 0.03, 0.11, 0.01, 2), R.bootPanel, [0, -0.045, -0.072]);
    boot(box(0.138, 0.028, 0.06, 0.01, 2), R.lace, [0, 0.0, 0.0]);
  }
}

/** Build the rider and board as one skinned geometry. Returns { geometry, bones: RIDER_BONES, tris }. */
export function buildRiderGeometry({ ao = true, detail = 1, skin = null, boardOnly = false } = {}) {
  DETAIL = detail;
  if (skin) Object.assign(RIDER_COLOURS, riderColours(skinOf(skin)));
  const b = new RiderBuilder();
  if (!boardOnly) { // (boardOnly: the board alone, under a rigged rider model: src/render/riggedRider.js)
    buildHead(b);
    buildHoodie(b);
    buildHands(b);
    buildPants(b);
    buildBoots(b);
  }
  b.addModel(buildBoard(RIDER_COLOURS.board));
  const geometry = b.compile({ ao });
  DETAIL = 1;
  return { geometry, bones: RIDER_BONES, tris: geometry.index.count / 3 };
}
