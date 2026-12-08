// FROZEN WOOD's dressing pass (DRESS_PLAN D2): the visual-only objects of the real scene, drawn in our own code-made flat colours (PropBuilder) at each object's real transform and sized from its
// render-mesh bounds (data/visuals.real.js: transforms, AABBs, kinds, material NAMES and scalar colours; no mesh, texture or image of the game). Plus the frosted trees, the rail and box colours,
// the lift cables, the paint stripes on the lips and the landing lines, the kicker faces and the mountain backdrop.
// One merged mesh per 160 m x 160 m cell (the 'fwd' builders go through the same lookScene loop as the collision shapes, hidden past PROPS_FAR; the 'fwfar' ones, the buildings and the towers, are not).
import * as THREE from 'three';
import { PropBuilder } from './builder.js';
import { inflateZlib } from '../../park/inflate.js';
import { letterWords, letterGeometry } from './frozenwoodLetters.js';
import { VIS_KINDS, VIS_ROW, VIS_N, VIS_COUNTS, VIS_VARIANTS, VIS_FEAT, VIS_NODES, VIS_B64 } from '../../park/layout/frozenwood/data/visuals.real.js';

const CELL = 160;
const UPV = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------------------------------------------------------- data
let ROWS = null;
/** The decoded records: { kind, name, hint, mats, col, px, py, pz, yaw, tA, tB, hx, hy, hz, est, sk } (map frame, metres). */
export function visualRows() {
  if (ROWS) return ROWS;
  const bin = atob(VIS_B64), z = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
  const raw = inflateZlib(z, VIS_N * VIS_ROW), dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  ROWS = [];
  const V = VIS_VARIANTS.map((s) => { const [name, hint, mats] = s.split('|'); return { name, hint, mats: mats || '' }; });
  for (let i = 0; i < VIS_N; i++) {
    const o = i * VIS_ROW, v = V[dv.getUint16(o + 25, true)] || V[0], f = dv.getUint8(o + 30), k = dv.getUint8(o + 24);
    ROWS.push({
      kind: VIS_KINDS[k], name: v.name, hint: v.hint, mats: v.mats,
      px: dv.getInt32(o, true) / 100, py: dv.getInt32(o + 4, true) / 100, pz: dv.getInt32(o + 8, true) / 100,
      yaw: dv.getInt16(o + 12, true) / 1000, tA: dv.getInt16(o + 14, true) / 1000, tB: dv.getInt16(o + 16, true) / 1000,
      hx: dv.getUint16(o + 18, true) / 100, hy: dv.getUint16(o + 20, true) / 100, hz: dv.getUint16(o + 22, true) / 100,
      est: !!(f & 1), sk: !!(f & 2), i, nodes: VIS_NODES[i] ? VIS_NODES[i].map((q) => [q[0] / 100, q[1] / 100, q[2] / 100]) : null,
    });
  }
  return ROWS;
}

// ---------------------------------------------------------------------------------------------------------------- colours
const C = {
  red: '#D63B2F', white: '#F4F6FA', snow: '#EEF3FB', snowShade: '#D5DEEE', steel: '#8A929F', dark: '#3A3F4A', wood: '#8F6A47', woodDark: '#6A4A35', stone: '#8C8A86', brick: '#A5553F', concrete: '#B9B7B0',
  glass: '#33465E', blue: '#2F6FD0', green: '#2FA35A', yellow: '#F2C230', orange: '#F26B1D', teal: '#1F9D8F', pink: '#D83AB8', beige: '#C9B79A', kick: '#E8EEF9',
};
const wallColour = (m) => (/Wooden|Wood/.test(m) ? C.wood : /Brick/.test(m) ? C.brick : /Stone/.test(m) ? C.stone : /Concrete/.test(m) ? C.concrete : C.beige);
/** Colour family of a rail or a box from the material names of its render meshes (Rails 01 thin bar, 02 pipe, 03 tanker, wood panels, the named paints). */
export function famColour(mats) {
  const m = Array.isArray(mats) ? mats.join(';') : mats || '';
  if (/Red$|^Red|;Red/.test(m)) return C.red;
  if (/GreenBlue/.test(m)) return C.teal;
  if (/Rainbow/.test(m)) return C.pink;
  if (/Tanker/.test(m)) return C.orange;
  if (/Pipe/.test(m)) return C.blue;
  if (/Thin [Bb]ar/.test(m)) return '#56606F';
  if (/Panel wood/.test(m)) return '#A9744B';
  return null;
}
const lip = (m) => (/Red/.test(m) ? '#D9302C' : /Green/.test(m) ? '#14B8A6' : '#E3226C'); // (the game's lines read magenta-pink on the snow in its footage; the red and green variants keep their names)

// ---------------------------------------------------------------------------------------------------------------- the placement frame
export function frameOf(r) {
  // Unity-world axes of the box (first horizontal axis, the up-ish axis, the other), converted to the render frame (x, y, -z): a world direction (dx, dy, dz) is (-dx, dy, dz)
  const cp = Math.cos(r.yaw), sp = Math.sin(r.yaw), cA = Math.cos(r.tA), sA = Math.sin(r.tA), cB = Math.cos(r.tB), sB = Math.sin(r.tB);
  const a0 = new THREE.Vector3(cp * cA, sA, -sp * cA), a1 = new THREE.Vector3(sp * cB, sB, cp * cB);
  const av = new THREE.Vector3().crossVectors(a1, a0).normalize();
  a1.crossVectors(a0, av).normalize();
  const f = (v) => new THREE.Vector3(-v.x, v.y, v.z);
  const m = new THREE.Matrix4().makeBasis(f(a0), f(av), f(a1));
  if (m.determinant() < 0) m.makeBasis(f(a0), f(av), f(a1).negate());
  m.setPosition(r.px, r.py, -r.pz);
  return { m, a0: f(a0), a1: f(a1), av: f(av), z: new THREE.Vector3().setFromMatrixColumn(m, 2) }; // (z: the matrix's own third axis: a1, or its negative when the basis had to be flipped to stay right-handed)
}


/** The record as placed: skinned and run-time-built flags and gates stand on the snow (their bind-pose boxes are not where they stood). */
export function placedRow(r, groundAt) { if (/^WarningNet/.test(r.name)) return { ...r, py: groundAt(r.px, r.pz) + r.hy + 0.35 }; return r.sk || r.est ? { ...r, py: (r.kind === 'gate' || r.kind === 'flag') ? groundAt(r.px, r.pz) + r.hy : r.py } : r; }
/** The board of a Sign_Large / Sign_2x4 / Sign_Square on its post, in the record's local frame: width w, height h, centre y cy (and the 2x4's plate beneath: py, ph). The posts run from the ground to the board. */
export function boardOf(r) {
  const w = r.hz * 2, top = r.hy - 0.05;
  if (/Sign_Large/.test(r.name)) return { w, h: 3.0, cy: top - 1.5, t: Math.max(r.hx * 2, 0.08) };
  if (/Sign_2x4/.test(r.name)) return { w, h: w * 2, cy: top - w, py: top - w * 2 - 0.06 - 0.15, ph: 0.3, t: Math.max(r.hx * 2, 0.06) };
  return { w, h: w, cy: top - w / 2, t: Math.max(r.hx * 2, 0.06) };
}
/** A party tent in its local frame: the pop-up's canopy base (bw x bl), valance (centre y vy, height vh), eave and roof rise. */
export function tentOf(r) {
  const H = r.hy * 2, vh = 0.8, eave = -r.hy + H * 0.62;
  return { bw: r.hx * 2 + 0.5, bl: r.hz * 2 + 0.5, eave, rise: r.hy - eave, vh, vy: eave - vh / 2 };
}
/** The blimp: nose along the first axis, half-length len, round cross-section of radius rad (a horizontal ellipsoid at the record's own height). */
export function blimpOf(r) { return { len: r.hy, rad: 3.6 }; }

const _g = {};
const unitBox = () => (_g.box ||= new THREE.BoxGeometry(1, 1, 1));
const unitCyl = (n) => (_g[`cyl${n}`] ||= new THREE.CylinderGeometry(0.5, 0.5, 1, n, 1, false));
const unitOcta = () => (_g.octa ||= new THREE.OctahedronGeometry(1, 0));
const unitCone = (n) => (_g[`cone${n}`] ||= new THREE.ConeGeometry(0.5, 1, n, 1, true));
const _t = new THREE.Matrix4(), _s = new THREE.Matrix4(), _q = new THREE.Matrix4();
const OFF = { ink: false, cap: 0, chip: 0 };
const _lc = new THREE.Color();
let _letters = null;
const letterMap = () => (_letters ||= new Map(letterWords(visualRows()).map((l) => [l.row.i, l])));

/** A drawing context for one record: local axes x (first horizontal axis, 2 hx long), y (up), z (the other, 2 hz); the origin is the box centre. */
function ctxOf(pb, r) {
  const F = frameOf(r); let n = 0;
  const put = (geo, M, colour, o) => { pb.add(geo, { colour, matrix: M, rust: 0, chip: 0.1, cap: 0.3, ...o }); n++; };
  const local = (cx, cy, cz, sx, sy, sz, rot) => { _t.makeTranslation(cx, cy, cz); _s.makeScale(sx, sy, sz); const M = F.m.clone().multiply(_t); if (rot) M.multiply(rot); return M.multiply(_s); };
  const RX = new THREE.Matrix4().makeRotationZ(Math.PI / 2), RZ = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  return {
    r, F, get n() { return n; },
    box: (cx, cy, cz, sx, sy, sz, colour, o) => put(unitBox(), local(cx, cy, cz, sx, sy, sz), colour, o),
    /** cylinder, axis 'y' (default), 'x' or 'z' (the long axis is `len`, the diameter `d`) */
    cyl: (cx, cy, cz, d, len, colour, o, axis = 'y', seg = 8) => put(unitCyl(seg), local(cx, cy, cz, d, len, d, axis === 'x' ? RX : axis === 'z' ? RZ : null), colour, o),
    geo: (g, colour, o, M) => put(g, F.m.clone().multiply(M || _q.identity()), colour, o),
    local,
  };
}

// ---------------------------------------------------------------------------------------------------------------- shapes
/** gable roof prism: footprint W (x) by L (z), ridge along z, height rh, base at y 0 (centred in x and z) */
function gable(W, L, rh) {
  const hw = W / 2, hl = L / 2, v = [];
  const tri = (a, b, c) => v.push(...a, ...c, ...b); // (wound so the slopes face up and out)
  tri([-hw, 0, -hl], [0, rh, -hl], [-hw, 0, hl]); tri([-hw, 0, hl], [0, rh, -hl], [0, rh, hl]);   // left slope
  tri([hw, 0, -hl], [hw, 0, hl], [0, rh, -hl]); tri([hw, 0, hl], [0, rh, hl], [0, rh, -hl]);       // right slope
  tri([-hw, 0, -hl], [hw, 0, -hl], [0, rh, -hl]); tri([-hw, 0, hl], [0, rh, hl], [hw, 0, hl]);     // gables
  tri([-hw, 0, -hl], [-hw, 0, hl], [hw, 0, -hl]); tri([hw, 0, -hl], [-hw, 0, hl], [hw, 0, hl]);    // underside
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
function pyramid(W, L, h) { // four-sided roof, base at y 0
  const g = new THREE.ConeGeometry(0.5, 1, 4, 1, false); g.rotateY(Math.PI / 4); g.scale(W * Math.SQRT2, h, L * Math.SQRT2); g.translate(0, h / 2, 0); return g;
}
/** an open tube between two render-frame points */
function tube(pb, a, b, r, colour, seg = 5, o = OFF) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length(); if (len < 1e-4) return false;
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  const M = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize()), new THREE.Vector3(1, 1, 1));
  pb.add(g, { colour, matrix: M, rust: 0, chip: 0, cap: 0, ink: false, ...o }); return true;
}

/** a box of height h and thickness t from render point a to b, its bottom `lift` m above the line */
function boxBetween(pb, a, b, h, t, colour, lift = 0) {
  const x = new THREE.Vector3().subVectors(b, a), len = x.length(); if (len < 1e-3) return;
  x.normalize(); const z = new THREE.Vector3().crossVectors(x, UPV).normalize(), y = new THREE.Vector3().crossVectors(z, x).normalize();
  const M = new THREE.Matrix4().makeBasis(x.multiplyScalar(len), y.multiplyScalar(h), z.multiplyScalar(t));
  const c = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5).addScaledVector(y.normalize(), lift + h / 2); M.setPosition(c);
  pb.add(unitBox(), { colour, matrix: M, rust: 0, chip: 0, cap: 0, ink: false });
}

// ---------------------------------------------------------------------------------------------------------------- terrain-following paint
let groundAt = null;
/** A ribbon of width w along map-frame points [[px, pz], ...], laid on the ground (+5 cm). */
function ribbon(pb, pts, w, colour) {
  const v = [], hw = w / 2;
  const P = pts.map((p, i) => {
    const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    let dx = q[0] - o[0], dz = q[1] - o[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const L = [p[0] - dz * hw, p[1] + dx * hw], R = [p[0] + dz * hw, p[1] - dx * hw];
    return [[L[0], groundAt(L[0], L[1]) + 0.1, -L[1]], [R[0], groundAt(R[0], R[1]) + 0.1, -R[1]]];
  });
  for (let i = 0; i + 1 < P.length; i++) { const [l0, r0] = P[i], [l1, r1] = P[i + 1]; v.push(...l0, ...r0, ...l1, ...r0, ...r1, ...l1); }
  if (!v.length) return false;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  pb.add(g, { colour, rust: 0, chip: 0, cap: 0, ink: false, flat: false }); return true;
}
const line2 = (a, b, step) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step)), out = []; for (let i = 0; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); return out; };
const mapDir = (v) => { const l = Math.hypot(v.x, v.z) || 1; return [v.x / l, -v.z / l]; }; // a render-frame direction in the map frame (px, pz)

/** A box whose top is a different size (wt x lt) and shifted by dz along z: car hulls, cabins, canopies. Base at y 0, centred. */
function frustum(wb, lb, wt, lt, h, dz = 0) {
  const a = [[-wb / 2, 0, -lb / 2], [wb / 2, 0, -lb / 2], [wb / 2, 0, lb / 2], [-wb / 2, 0, lb / 2], [-wt / 2, h, -lt / 2 + dz], [wt / 2, h, -lt / 2 + dz], [wt / 2, h, lt / 2 + dz], [-wt / 2, h, lt / 2 + dz]];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]], v = [];
  for (const t of f) for (const i of [t[0], t[2], t[1]]) v.push(...a[i]); // (wound so the faces look outward)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
let _wheels = null;
/** +1 or -1: which end of a car body's long (second) axis is the front, from the front and rear wheel records beside it (wheel names FL/FR front, RL/RR rear). */
function carFront(r, F) {
  _wheels ||= visualRows().filter((q) => q.kind === 'car' && /^Whl HD/.test(q.name));
  const near = _wheels.filter((q) => Math.hypot(q.px - r.px, q.pz - r.pz) < 3.5);
  const fr = near.filter((q) => /F[LR]$/.test(q.name)), rr = near.filter((q) => /R[LR]$/.test(q.name));
  if (!fr.length || !rr.length) return 1;
  const m = (a) => a.reduce((t, q) => [t[0] + q.px / a.length, t[1] + q.pz / a.length], [0, 0]), A = m(fr), B = m(rr);
  const d = new THREE.Vector3(-(A[0] - B[0]), 0, A[1] - B[1]); // (map frame -> render frame: x, -z)
  d.set(A[0] - B[0], 0, -(A[1] - B[1]));
  return d.dot(F.z) >= 0 ? 1 : -1;
}

// ---------------------------------------------------------------------------------------------------------------- the kinds
const ink = { ink: true };
const KIND = {
  pole(D, r) {
    const W = Math.max(r.hx, r.hz, 0.04) * 2, H = r.hy * 2;
    if (/Wood/.test(r.name)) { D.box(0, 0, 0, Math.max(W, 0.12), H, Math.max(W, 0.12), C.wood, OFF); return; }
    if (/Measure/.test(r.name)) { for (let i = 0; i < 6; i++) D.box(0, -r.hy + H * (i + 0.5) / 6, 0, Math.max(W, 0.2), H / 6, Math.max(W, 0.2), i % 2 ? C.white : C.red, OFF); return; }
    const t = Math.max(W, 0.07);
    D.box(0, -r.hy + H * 0.35, 0, t, H * 0.7, t, C.red, OFF); D.box(0, -r.hy + H * 0.85, 0, t, H * 0.3, t, C.white, OFF);
  },
  sign(D, r) {
    const H = r.hy * 2, n = r.name, grey = '#8E95A3';
    if (/Sign_Round/.test(n)) { // a round trail marker on its post: a plain disc in the colour of the difficulty (the warning one has its triangle on it)
      const rad = Math.min(r.hz, 0.6) * 1.05, col = /Red/.test(r.mats) || /Signs_Damaged/.test(r.mats) ? '#D9302C' : /Blue/.test(r.mats) ? '#1F5FD0' : /Green/.test(r.mats) ? '#1FA352' : '#D9302C';
      D.box(0, 0, 0, 0.07, H, 0.07, C.steel, OFF);
      D.cyl(0, r.hy - rad, 0, rad * 2, Math.max(r.hx * 2, 0.05), col, ink, 'x', 32);
    } else if (/Sign_Large|Sign_2x4|Sign_Square/.test(n)) { // a board on its post(s): the back is plain grey, the lettered face is a textured quad (frozenwoodSigns)
      const b = boardOf(r), bot = b.cy - b.h / 2;
      D.box(0, b.cy, 0, b.t, b.h, b.w, grey, ink);
      if (b.ph) D.box(0, b.py, 0, b.t, b.ph, b.w, grey, ink);
      const top = bot - (b.ph ? 0.06 + b.ph : 0), pl = (z) => D.box(0, (-r.hy + top) / 2, z, 0.1, top + r.hy, 0.1, C.steel, OFF);
      if (/Sign_Large/.test(n)) { pl(-b.w * 0.33); pl(b.w * 0.33); } else pl(0);
    } else if (/^FrozenWood_/.test(n)) {
      const l = letterMap().get(r.i); if (!l) return;
      const g = letterGeometry(l.ch, r.hx * 2, r.hy * 2, r.hz * 2), M = new THREE.Matrix4().makeBasis(l.dir, UPV, l.n).setPosition(r.px, r.py, -r.pz);
      D.pb.add(g, { colour: (p, nn) => { const d = nn.dot(l.n); return _lc.set(d > 0.7 ? '#E9EDF5' : d < -0.7 ? '#C7CEDB' : '#8993A8'); }, matrix: M, rust: 0, chip: 0, cap: 0.25, ink: true });
    } else if (/^Frozen Wood$/.test(n)) { // the wooden plank board: planks on both faces over a dark core
      const N = Math.max(4, Math.round(r.hy * 2 / 0.95)), ph = r.hy * 2 / N, tones = ['#8F6A47', '#9C7653', '#80593B', '#946F4B'];
      D.box(0, 0, 0, r.hx * 2, r.hy * 2, r.hz * 2 - 0.1, '#4E3828', ink);
      for (let i = 0; i < N; i++) for (const s of [-1, 1]) D.box(0, -r.hy + ph * (i + 0.5), s * (r.hz - 0.04), r.hx * 2 - (i % 3) * 0.3, ph - 0.07, 0.1, tones[(i * 7 + (s > 0 ? 1 : 0)) % 4], OFF);
    } else if (/Extrude/.test(n)) D.box(0, 0, 0, r.hx * 2, r.hy * 2, r.hz * 2, '#DCE3EF', ink);
    else if (/AdvertCube/.test(n)) D.box(0, 0, 0, r.hx * 2, r.hy * 2, r.hz * 2, '#F4F6FA', ink);
    // Tag_*: a spray decal on the wall behind it: its face is a textured quad with an alpha, nothing else
  },
  flag(D, r) {
    const n = r.name;
    if (/PoleShape$/.test(n)) { D.box(0, 0, 0, 0.1, r.hy * 2, 0.1, C.steel, OFF); return; }
    if (/^Flag(top|mid|low)Shape$|^Flag_[LR]Shape$/.test(n)) return; // their cloth is the textured strip / banner half of frozenwoodSigns
    // AdvertFlag: the pole at the left edge of the feather as the reader sees it (the readable side faces uphill)
    const thinX = r.hx <= r.hz, nA = thinX ? D.F.a0 : D.F.z, wA = thinX ? D.F.z : D.F.a0, nF = nA.clone().multiplyScalar(nA.z >= 0 ? 1 : -1), right = new THREE.Vector3().crossVectors(UPV, nF).normalize();
    const off = -(Math.max(r.hx, r.hz) - 0.05) * Math.sign(right.dot(wA)), H = r.hy * 2;
    D.box(thinX ? 0 : off, 0, thinX ? off : 0, 0.1, H, 0.1, C.steel, OFF);
  },
  gate(D, r) {
    const H = Math.min(r.hy * 2, 5), by = -r.hy; // the bind-pose box is not the standing gate: 5 m poles on the snow
    if (/^Flagport/.test(r.name)) { D.box(-r.hx + 0.05, by + H * 0.5, 0, 0.1, H, 0.1, C.steel, OFF); return; }
    const ax = r.hx >= r.hz;
    for (const s of [-1, 1]) D.box(ax ? s * 0.8 : 0, by + H / 2, ax ? 0 : s * 0.8, 0.14, H, 0.14, C.steel, OFF); // two poles, the 540 INDY panel hung between them
    D.box(0, by + H - 0.12, 0, ax ? 1.6 : 0.05, 0.05, ax ? 0.05 : 1.6, C.dark, OFF);
  },
  chair(D, r) {
    const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2;
    D.box(0, -r.hy + 0.45, 0, W, 0.1, L, C.red, ink);                               // seat
    D.box(-r.hx + 0.06, -r.hy + 1.0, 0, 0.1, 1.1, L, C.red, OFF);                  // backrest
    D.box(0, -r.hy + 0.2, 0, W * 0.8, 0.06, L, C.dark, OFF);                       // footrest
    D.box(0, 0.225, 0, 0.1, H - 0.45, 0.1, C.dark, OFF); D.box(0, r.hy - 0.06, 0, 0.3, 0.12, 0.3, C.dark, OFF); // hanger, grip
    D.box(0, -r.hy + 0.9, -L / 2 + 0.05, W * 0.8, 0.05, 0.05, C.dark, OFF); D.box(0, -r.hy + 0.9, L / 2 - 0.05, W * 0.8, 0.05, 0.05, C.dark, OFF); // safety bar posts
  },
  tower(D, r) {
    const H = r.hy * 2, tw = Math.min(r.hx, r.hz) * 0.32;
    D.box(0, 0, 0, Math.max(tw, 0.35), H, Math.max(tw, 0.35), C.steel, ink);
    D.box(0, 0, 0, Math.max(tw, 0.35) * 1.5, 0.5, Math.max(tw, 0.35) * 1.5, C.dark, OFF);                       // base collar
    const ax = r.hx >= r.hz;                                                                                         // the cross-arm along the longer horizontal axis
    D.box(0, r.hy - 0.5, 0, ax ? r.hx * 2 : 0.5, 0.45, ax ? 0.5 : r.hz * 2, C.dark, ink);
    for (const s of [-1, 1]) { const x = ax ? s * (r.hx - 0.4) : 0, z = ax ? 0 : s * (r.hz - 0.4); D.box(x, r.hy - 0.9, z, 0.5, 0.9, 0.5, C.dark, OFF); }
  },
  light(D, r) {
    const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2, lx = W * 0.4, lz = L * 0.4;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(sx * lx, 0, sz * lz, 0.14, H, 0.14, C.steel, OFF);
    for (let k = 0; k < 4; k++) { const y = -r.hy + H * (k + 0.5) / 4.2; for (const s of [-1, 1]) { D.box(0, y, s * lz, lx * 2, 0.08, 0.08, C.steel, OFF); D.box(s * lx, y, 0, 0.08, 0.08, lz * 2, C.steel, OFF); } }
    D.box(0, r.hy - 0.35, 0, W, 0.7, Math.max(L * 0.5, 0.5), C.dark, ink); D.box(0, r.hy - 0.35, 0, W * 0.9, 0.5, Math.max(L * 0.5, 0.5) + 0.06, '#FFF2C0', OFF);
  },
  cannon(D, r) {
    if (/ImpactPillow/.test(r.name)) { D.box(0, 0, 0, r.hx * 2, r.hy * 2, r.hz * 2, '#E8A51A', ink); return; }
    const H = r.hy * 2;
    D.box(0, 0, 0, 0.3, H, 0.3, C.steel, ink);
    D.cyl(0, r.hy - 0.5, 0, Math.min(1.1, r.hx), Math.max(r.hx, r.hz) * 1.6, C.dark, ink, r.hx >= r.hz ? 'x' : 'z', 10);
    D.box(0, r.hy - 0.5, 0, 0.5, 0.5, 0.5, C.orange, OFF);
  },
  tent(D, r) { // a pop-up party tent: four legs, a dark blue canopy over a SHRED GARDEN valance (the lettering is frozenwoodSigns' quad), white logo triangles on the roof
    const t = tentOf(r), navy = '#1F3E7A', navyDark = '#183163', legTop = t.eave - t.vh;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(sx * (r.hx - 0.1), (-r.hy + legTop) / 2, sz * (r.hz - 0.1), 0.12, legTop + r.hy, 0.12, C.steel, OFF);
    for (const [cx, cz, sx, sz] of [[t.bw / 2, 0, 0.06, t.bl], [-t.bw / 2, 0, 0.06, t.bl], [0, t.bl / 2, t.bw, 0.06], [0, -t.bl / 2, t.bw, 0.06]]) D.box(cx, t.vy, cz, sx, t.vh, sz, navyDark, ink);
    D.geo(pyramid(t.bw, t.bl, t.rise), navy, ink, new THREE.Matrix4().makeTranslation(0, t.eave, 0));
    for (const [ax, hl, hh] of [['x', t.bw / 2, t.bl / 2], ['z', t.bl / 2, t.bw / 2]]) for (const s of [-1, 1]) { // a white triangle on each slope
      const d = ax === 'x' ? new THREE.Vector3(s, 0, 0) : new THREE.Vector3(0, 0, s), tg = ax === 'x' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0), sl = new THREE.Vector3().addScaledVector(d, -hl).addScaledVector(UPV, t.rise).normalize();
      const nrm = new THREE.Vector3().addScaledVector(UPV, hl).addScaledVector(d, t.rise).normalize(), c = new THREE.Vector3().addScaledVector(d, hl * 0.55).setY(t.eave + t.rise * 0.45).addScaledVector(nrm, 0.04);
      const a = c.clone().addScaledVector(sl, 1.0), b = c.clone().addScaledVector(sl, -0.6).addScaledVector(tg, -0.9), e = c.clone().addScaledVector(sl, -0.6).addScaledVector(tg, 0.9);
      const g = new THREE.BufferGeometry(); const flip = new THREE.Vector3().crossVectors(b.clone().sub(a), e.clone().sub(a)).dot(nrm) < 0;
      g.setAttribute('position', new THREE.Float32BufferAttribute(flip ? [...a.toArray(), ...e.toArray(), ...b.toArray()] : [...a.toArray(), ...b.toArray(), ...e.toArray()], 3)); g.computeVertexNormals(); D.geo(g, '#F4F6FA', OFF);
    }
  },
  bench(D, r) {
    const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2, col = /Neutral/.test(r.mats) ? '#B58A62' : C.wood;
    if (H < 0.5 || r.hx < 0.4) { D.box(0, H * 0.15, 0, W, 0.06, L, col, ink); for (const s of [-1, 1]) D.box(0, -r.hy + 0.2, s * (r.hz - 0.1), W, 0.4, 0.08, C.dark, OFF); return; } // a plain bench
    D.box(0, r.hy * 0.45, 0, W * 0.5, 0.07, L, col, ink);                                     // table top
    for (const s of [-1, 1]) { D.box(s * W * 0.38, -r.hy * 0.1, 0, W * 0.22, 0.06, L, col, ink); D.box(s * W * 0.25, -r.hy * 0.5, 0, 0.07, H * 0.5, L * 0.9, C.woodDark, OFF); }
  },
  car(D, r) {
    const n = r.name, body = r.hint === 'blue' ? '#2B64C9' : r.hint === 'grey' ? '#8D95A1' : /Grey/.test(r.mats) ? '#8D95A1' : '#A6ADB8';
    if (/^Whl/.test(n)) { const ax = r.hx <= r.hz ? 'x' : 'z', t = Math.min(r.hx, r.hz) * 2; D.cyl(0, 0, 0, r.hy * 2, t, '#1E2127', ink, ax, 14); D.cyl(0, 0, 0, r.hy * 1.15, t + 0.03, '#C9CED8', OFF, ax, 10); return; }
    if (/^Caliper/.test(n)) { D.box(0, 0, 0, Math.max(r.hx * 2, 0.05), Math.max(r.hy * 2, 0.05), Math.max(r.hz * 2, 0.05), C.red, OFF); return; }
    if (/Snowcat/.test(n)) { // a snowcat: two tracks and a chassis (Lowerhull), the engine deck (Upperhull), the glazed cab (Glass), a blade at the front
      const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2;
      if (/Lower/.test(n)) {
        const tw = Math.min(1.9, W * 0.28), fz = 1;
        for (const s of [-1, 1]) { const x = s * (r.hx - tw / 2); D.box(x, 0, 0, tw, H, L - H, '#2C3038', ink); for (const e of [-1, 1]) D.cyl(x, 0, e * (L - H) / 2, H, tw, '#2C3038', ink, 'x', 12); D.box(x, r.hy - 0.03, 0, tw * 1.02, 0.08, L - H, '#4A505C', OFF); }
        D.box(0, 0.12, 0, W - tw * 2 + 0.2, H * 0.7, L * 0.82, '#B53A28', ink);
        D.box(0, -r.hy * 0.1, r.hz * fz + 0.2, W, H * 1.0, 0.28, '#59606E', ink); D.box(0, r.hy * 0.5, r.hz * fz + 0.2, W, 0.14, 0.34, '#E8A020', OFF);
        for (const s of [-1, 1]) D.box(s * (W * 0.38), -r.hy * 0.1, r.hz * fz - 0.5, 0.2, 0.2, 1.0, '#59606E', OFF); // the blade's arms
      } else if (/Upper/.test(n)) D.box(0, -r.hy + H * 0.225, 0, W * 0.9, H * 0.45, L * 0.9, '#C0392B', ink);
      else { D.geo(frustum(W * 0.92, L * 0.62, W * 0.8, L * 0.5, H * 0.58, -L * 0.02), '#4E6C94', ink, new THREE.Matrix4().makeTranslation(0, -r.hy + H * 0.42, -L * 0.08)); D.geo(frustum(W * 0.86, L * 0.54, W * 0.86, L * 0.54, 0.14, -L * 0.02), '#C0392B', ink, new THREE.Matrix4().makeTranslation(0, r.hy, -L * 0.08)); }
      return;
    }
    // the sports car: a low hull, a glazed cabin set back, a roof, lights and a spoiler (front from the wheel records)
    const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2, fz = carFront(r, D.F), y0 = -r.hy + 0.16, hh = H * 0.5;
    D.geo(frustum(W, L, W, L * 0.9, hh, -fz * L * 0.02), body, ink, new THREE.Matrix4().makeTranslation(0, y0, 0)); // (straight sides: the hull reads as a car body from any side)
    D.geo(frustum(W * 0.92, L * 0.5, W * 0.8, L * 0.34, H * 0.36, -fz * L * 0.04), C.glass, ink, new THREE.Matrix4().makeTranslation(0, y0 + hh, -fz * L * 0.08));
    D.geo(frustum(W * 0.82, L * 0.36, W * 0.8, L * 0.34, 0.07, -fz * L * 0.04), body, OFF, new THREE.Matrix4().makeTranslation(0, y0 + hh + H * 0.36, -fz * L * 0.08 - fz * L * 0.0));
    for (const s of [-1, 1]) { D.box(s * W * 0.32, y0 + hh * 0.6, fz * (r.hz - 0.04), 0.3, 0.16, 0.08, '#FFF2C0', OFF); D.box(s * W * 0.32, y0 + hh * 0.6, -fz * (r.hz - 0.04), 0.3, 0.14, 0.08, C.red, OFF); }
    D.box(0, y0 + hh + 0.12, -fz * (r.hz - 0.25), W * 0.86, 0.06, 0.34, body, OFF);
  },
  building(D, r) {
    const n = r.name, m = r.mats, W = r.hx * 2, L = r.hz * 2, H = r.hy * 2, wc = wallColour(m);
    const band = (cx, cz, sx, sz, w, floors, wallH, y0) => { for (let f = 0; f < floors; f++) D.box(cx, y0 + (f + 0.5) * wallH / floors + wallH * 0.05, cz, sx, Math.min(1.0, wallH / floors * 0.38), sz, C.glass, OFF); };
    if (/^SnowRoof$/.test(n)) { D.box(0, 0, 0, W, Math.max(H, 0.3), L, C.snow, ink); return; }
    if (/^Cube$/.test(n)) { D.box(0, 0, 0, W, H, L, C.stone, ink); return; }
    if (/^Workstation/.test(n)) { D.box(0, 0, 0, W, H, L, '#7A7F8A', ink); D.box(0, r.hy - 0.15, 0, W + 0.2, 0.3, L + 0.2, C.snow, OFF); band(0, 0, W + 0.02, L + 0.02, 0, 1, H * 0.8, -r.hy); return; }
    if (/^ChairliftStation$/.test(n)) {
      D.box(0, -r.hy * 0.45, 0, W, H * 0.55, L, C.woodDark, ink); D.box(0, r.hy * 0.2, 0, W + 0.5, 0.35, L + 0.5, C.dark, ink);
      D.box(0, -r.hy * 0.2, 0, W + 0.02, 0.9, L + 0.02, C.glass, OFF); D.box(0, r.hy * 0.62, 0, W * 0.5, H * 0.18, L * 0.5, C.steel, ink); return;
    }
    const flat = /Hotel|HOTEL|Hangar/.test(n) && !/Hangar/.test(n), floors = Math.max(1, Math.round(H / 3.2));
    if (flat) {
      const wallH = H - 0.7;
      D.box(0, -0.35, 0, W, wallH, L, wc, ink); D.box(0, r.hy - 0.35, 0, W + 0.6, 0.7, L + 0.6, C.snow, ink);
      for (const s of [-1, 1]) { band(0, s * (r.hz + 0.02), W * 0.8, 0.06, 0, floors, wallH, -r.hy); band(s * (r.hx + 0.02), 0, 0.06, L * 0.8, 0, floors, wallH, -r.hy); }
      return;
    }
    // a gable house: walls to 62% of the height, the roof over the long axis, snowy
    const rh = H * (/Hangar/.test(n) ? 0.3 : 0.38), wallH = H - rh, longZ = L >= W, rw = (longZ ? W : L) + 0.9, rl = (longZ ? L : W) + 0.9;
    D.box(0, -r.hy + wallH / 2, 0, W, wallH, L, /Hangar/.test(n) ? '#7C8796' : wc, ink);
    D.geo(gable(rw, rl, rh), C.snow, ink, new THREE.Matrix4().makeTranslation(0, r.hy - rh, 0).multiply(new THREE.Matrix4().makeRotationY(longZ ? 0 : Math.PI / 2)));
    const fl = Math.max(1, Math.round(wallH / 3));
    for (const s of [-1, 1]) { band(0, s * (r.hz + 0.02), W * 0.7, 0.06, 0, fl, wallH, -r.hy); band(s * (r.hx + 0.02), 0, 0.06, L * 0.7, 0, fl, wallH, -r.hy); }
    if (!/Hangar/.test(n)) D.box(longZ ? 0 : r.hx * 0.3, r.hy - rh * 0.3, longZ ? r.hz * 0.3 : 0, 0.8, rh * 0.7, 0.8, C.stone, OFF); // chimney
  },
  hut(D, r) {
    const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2, m = r.mats, n = r.name;
    if (/Snow/.test(n)) { D.box(0, 0, 0, W, Math.max(H, 0.25), L, C.snow, ink); return; }
    if (/Details/.test(n)) { D.box(0, 0, 0, W, H, L, C.dark, ink); return; }
    if (/TrailContainer/.test(n)) { D.box(0, 0, 0, W, H, L, '#3F78C2', ink); D.box(0, r.hy - 0.08, 0, W + 0.04, 0.16, L + 0.04, C.snow, OFF); return; }
    const red = /Red/.test(m), rh = H * 0.36, longZ = L >= W;
    D.box(0, -r.hy + (H - rh) / 2, 0, W, H - rh, L, red ? C.red : C.wood, ink);
    D.geo(gable((longZ ? W : L) + 0.5, (longZ ? L : W) + 0.5, rh), red ? '#9C2B22' : C.woodDark, ink, new THREE.Matrix4().makeTranslation(0, r.hy - rh, 0).multiply(new THREE.Matrix4().makeRotationY(longZ ? 0 : Math.PI / 2)));
    D.box(0, -r.hy + (H - rh) * 0.55, longZ ? r.hz + 0.02 : 0, longZ ? W * 0.5 : 0.06, 0.8, longZ ? 0.06 : L * 0.5, C.glass, OFF);
  },
  fence(D, r) {
    if (r.nodes) { // a spline-built fence or rope: posts every second node, boards (or the two rope lines) between the nodes, along the real path
      const rope = /Rope/.test(r.name), col = rope ? C.red : '#4D77C9', P = r.nodes.map((q) => new THREE.Vector3(q[0], q[1], -q[2]));
      P.forEach((p, i) => { if (i % 2 === 0 || i === P.length - 1) D.pb.box(p.x - 0.05, p.y, p.z - 0.05, p.x + 0.05, p.y + (rope ? 1.1 : 1.3), p.z + 0.05, { colour: rope ? C.red : C.dark, ink: false, cap: 0, chip: 0 }); });
      for (let i = 0; i + 1 < P.length; i++) {
        if (rope) { boxBetween(D.pb, P[i], P[i + 1], 0.06, 0.06, C.white, 0.95); boxBetween(D.pb, P[i], P[i + 1], 0.06, 0.06, C.white, 0.5); } else boxBetween(D.pb, P[i], P[i + 1], 1.0, 0.06, col, 0.2);
      }
      return;
    }
    const ax = r.hx >= r.hz, L = Math.max(r.hx, r.hz) * 2, T = Math.max(Math.min(r.hx, r.hz) * 2, 0.05), H = r.hy * 2;
    const pn = (cy, h, col, o) => (ax ? D.box(0, cy, 0, L, h, T, col, o) : D.box(0, cy, 0, T, h, L, col, o));
    if (/SnowFence/.test(r.name)) { pn(0, H * 0.82, C.orange, OFF); pn(r.hy - 0.03, 0.06, C.dark, OFF); return; } // the orange snow netting
    if (/WoodFence/.test(r.name)) { pn(r.hy * 0.45, H * 0.18, C.wood, OFF); pn(-r.hy * 0.25, H * 0.18, C.wood, OFF); pn(r.hy * 0.9, H * 0.12, C.woodDark, OFF); return; }
    if (/Rope/.test(r.name)) { pn(r.hy * 0.5, 0.06, C.red, OFF); pn(-r.hy * 0.2, 0.06, C.red, OFF); D.box(0, 0, 0, 0.07, H, 0.07, C.red, OFF); return; }
    pn(0, H * 0.7, '#4D77C9', OFF); pn(-r.hy + 0.06, 0.12, C.dark, OFF); pn(r.hy - 0.06, 0.12, C.dark, OFF); // a commercial fence: boards
  },
  net(D, r) { // posts and the top and bottom ropes; the banded net itself (540 INDY, Sunny Park Valley, the warning band, CLOSED) is a textured quad of frozenwoodSigns
    const ax = r.hx >= r.hz, L = Math.max(r.hx, r.hz) * 2, T = Math.max(Math.min(r.hx, r.hz) * 2, 0.05), H = r.hy * 2;
    const hx = ax ? L / 2 : 0, hz = ax ? 0 : L / 2;
    for (const s of [-1, 1]) D.box(s * hx, 0, s * hz, 0.1, H, 0.1, C.steel, OFF);
    for (const y of [r.hy - 0.03, -r.hy + 0.03]) D.box(0, y, 0, ax ? L : 0.04, 0.06, ax ? 0.04 : L, C.dark, OFF);
  },
  paint(D, r, ctx) {
    // a lip stripe at the high end of the slope axis, across the kicker's width, laid on the real ground; the projector decals get a bar and two edge lines
    const col = lip(r.mats);
    const ea = mapDir(D.F.a0), eb = mapDir(D.F.a1), c = [r.px, r.pz];
    const useA = Math.abs(r.tA) >= Math.abs(r.tB) ? (Math.abs(r.tA) > 0.02 || r.hx >= r.hz) : r.hx >= r.hz;
    const es = useA ? ea : eb, eo = useA ? eb : ea, hs = useA ? r.hx : r.hz, ho = useA ? r.hz : r.hx, sg = (useA ? r.tA : r.tB) >= 0 ? 1 : -1;
    const at = (a, b) => [c[0] + es[0] * a + eo[0] * b, c[1] + es[1] * a + eo[1] * b];
    const dec = /Decal|decal/.test(r.name), hl = Math.min(ho, dec ? 5 : 8);
    const p0 = at(sg * (Math.min(hs, 12) - 0.35), -hl), p1 = at(sg * (Math.min(hs, 12) - 0.35), hl);
    ribbon(D.pb, line2(p0, p1, 0.8), 0.45, col);
    if (dec) { const hh = Math.min(hs, 12); for (const s of [-1, 1]) ribbon(D.pb, line2(at(-sg * hh, s * hl * 0.9), at(sg * hh, s * hl * 0.9), 1.5), 0.25, col); }
  },
  stamp(D, r) {
    // the landing lines: three stripes down the landing along its long axis
    const col = lip(r.mats), ea = mapDir(D.F.a0), eb = mapDir(D.F.a1), c = [r.px, r.pz], useA = r.hx >= r.hz;
    const el = useA ? ea : eb, ew = useA ? eb : ea, hl = useA ? r.hx : r.hz, hw = useA ? r.hz : r.hx;
    for (const s of [-0.55, 0, 0.55]) {
      const o = [c[0] + ew[0] * hw * s, c[1] + ew[1] * hw * s];
      ribbon(D.pb, line2([o[0] - el[0] * hl * 0.9, o[1] - el[1] * hl * 0.9], [o[0] + el[0] * hl * 0.9, o[1] + el[1] * hl * 0.9], 2), 0.3, col);
    }
  },
  misc(D, r) {
    const n = r.name, W = r.hx * 2, L = r.hz * 2, H = r.hy * 2;
    if (/Pallet/.test(n)) { D.box(0, 0, 0, W, H, L, '#B58A62', OFF); return; }
    if (/Blimp/.test(n)) { // an orange-red blimp: an ellipsoid nose along the first axis, tail fins, a gondola; "540 INDY" is a textured patch on both sides
      const b = blimpOf(r), col = '#E2492B', fin = '#C73C22';
      const o = { ink: true, cap: 0, chip: 0 };
      D.geo(new THREE.SphereGeometry(1, 28, 14), col, o, new THREE.Matrix4().makeScale(b.len, b.rad, b.rad));
      for (const [sy, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) D.box(-b.len * 0.86, sy * b.rad * 0.58, sz * b.rad * 0.58, b.len * 0.14, sy ? b.rad * 1.05 : 0.14, sz ? b.rad * 1.05 : 0.14, fin, o);
      D.box(b.len * 0.05, -b.rad - 0.3, 0, b.len * 0.12, 0.9, 1.6, '#3A3F4A', o); return;
    }
    if (/Helipad/.test(n)) { D.cyl(0, 0, 0, Math.max(W, L), Math.max(H, 0.3), '#3E4551', ink, 'y', 36); return; } // (the H and the yellow ring are a textured disc on top)
    if (/RadioTower/.test(n)) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(sx * r.hx * 0.7, 0, sz * r.hz * 0.7, 0.14, H, 0.14, C.red, OFF); for (let k = 1; k < 5; k++) D.box(0, -r.hy + H * k / 5, 0, W * 0.9, 0.08, 0.08, C.white, OFF); return; }
    D.box(0, 0, 0, Math.max(W, 0.1), Math.max(H, 0.1), Math.max(L, 0.1), C.concrete, ink);
  },
};

// ---------------------------------------------------------------------------------------------------------------- build
/** records whose whole look is a textured quad of frozenwoodSigns (spray tags, the banner halves, the stacked feather flag strips) */
export const FACE_ONLY = /^(Tag_3\d_|Flag_[LR]Shape$|Flag(top|mid|low)Shape$)/;
const FAR_KINDS = new Set(['building', 'hut', 'tower', 'light']); // large and few: not hidden past PROPS_FAR
/** The dressing: { builders (same shape as buildFrozenProps), stats: { drawn: {kind: n}, inventoried: {kind: n} } }. `layout` gives RAILS, LIFT_LINES. */
export function buildFrozenDress(layout, terrain) {
  groundAt = terrain.groundAt;
  const builders = {};
  const pick = (far, x, z) => (builders[`${far ? 'fwfar' : 'fwd'}:${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`] ||= new PropBuilder());
  const drawn = Object.fromEntries(VIS_KINDS.map((k) => [k, 0]));
  for (const r of visualRows()) {
    const pb = pick(FAR_KINDS.has(r.kind), r.px, r.pz), before = pb.parts.length;
    // bind-pose boxes of skinned meshes, built-at-run-time meshes and flags: stand on the snow
    const D = ctxOf(pb, placedRow(r, groundAt));
    D.pb = pb;
    try { KIND[r.kind](D, r); } catch (e) { throw new Error(`dress ${r.kind} ${r.name}: ${e.message}`); }
    if (pb.parts.length > before || FACE_ONLY.test(r.name)) drawn[r.kind]++;
  }
  // chairlift cables along the four lifts' paths
  let cable = 0;
  for (const l of layout.LIFT_LINES || []) {
    const P = l.path.map((p) => new THREE.Vector3(p[0], p[1] + 0.05, -p[2]));
    for (let i = 0; i + 1 < P.length; i++) { const m = P[i]; if (tube(pick(false, m.x, -m.z), P[i], P[i + 1], 0.04, C.dark, 4)) cable++; }
  }
  // rails: a painted sleeve in the colour family of each rail's material
  let sleeves = 0;
  for (const rail of layout.RAILS || []) {
    const col = famColour(VIS_FEAT[rail.id]) || '#D9792B', pts = rail.pts;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = new THREE.Vector3(pts[i][0], pts[i][2], -pts[i][1]), b = new THREE.Vector3(pts[i + 1][0], pts[i + 1][2], -pts[i + 1][1]), rr = (rail.rs?.[i] ?? rail.r ?? 0.08) * 1.18;
      if (tube(pick(false, a.x, -a.z), a, b, rr, col, 6, { ink: false, cap: 0.2, chip: 0.1 })) sleeves++;
    }
  }
  // the kicker faces: the inclined triangles of the take-offs and landings, a touch off the snow white so they read
  let faces = 0;
  for (const s of layout.MESH_SURFACES || []) {
    if (!/^(PK|AJ|QP|HIP|GAP|SPINE|SLOPE|PIPE)-/.test(s.id) || !s.tri) continue;
    const t = s.tri, by = new Map();
    for (let i = 0; i + 8 < t.length; i += 9) {
      const ux = t[i + 3] - t[i], uy = t[i + 4] - t[i + 1], uz = t[i + 5] - t[i + 2], vx = t[i + 6] - t[i], vy = t[i + 7] - t[i + 1], vz = t[i + 8] - t[i + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1;
      if (Math.abs(ny) / nl > 0.97 || Math.abs(ny) / nl < 0.05) continue; // flat ground is the snow's own, walls are not faces
      const k = `${Math.floor((t[i] + t[i + 3] + t[i + 6]) / 3 / CELL)}:${Math.floor((t[i + 2] + t[i + 5] + t[i + 8]) / 3 / CELL)}`;
      let a = by.get(k); if (!a) by.set(k, a = { x: t[i], z: t[i + 2], v: [] });
      const up = ny < 0 ? -1 : 1, o = [0, 1, 2, 6, 7, 8, 3, 4, 5]; // world axes (x, y, -z): the winding flips; face up
      for (let j = 0; j < 9; j++) { const q = o[j]; a.v.push(j % 3 === 2 ? -t[i + q] : t[i + q] + (j % 3 === 1 ? 0.035 : 0)); }
      if (up < 0) { for (let j = 0; j < 3; j++) { const w = a.v[a.v.length - 6 + j]; a.v[a.v.length - 6 + j] = a.v[a.v.length - 3 + j]; a.v[a.v.length - 3 + j] = w; } }
      faces++;
    }
    for (const a of by.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.v, 3)); g.computeVertexNormals(); pick(false, a.x, a.z).add(g, { colour: C.kick, rust: 0, chip: 0, cap: 0.2, ink: false }); }
  }
  for (const k of Object.keys(builders)) if (!builders[k].parts.length) delete builders[k];
  return { builders, stats: { drawn, inventoried: { ...VIS_COUNTS }, cable, sleeves, faces } };
}

// ---------------------------------------------------------------------------------------------------------------- trees
const TREE_GREEN = ['#2B4F3E', '#335A45', '#3A6A4E'];
/** One frosted tree by item (the vegetation items of the 7,379 colliders): 0 Tree_B_04 nosnow (a small dark fir, no snow), 1 Tree_B_06 SNOW LOWER LOD (a big snowy spruce), 2 Tree_B_06 (the frosted birch: pale trunk, a white-blue frosted crown),
 *  3 Tree_B_02 (a small frosted fir). a, e: trunk ends (render frame), r: the capsule radius (0.15 m at scale 1). */
export function drawTree(pb, item, a, e, r, i = 0) {
  const s = Math.max(0.5, r / 0.15), x = a.x, z = a.z, y0 = Math.min(a.y, e.y);
  const green = TREE_GREEN[i % 3], trunk = '#5B4636';
  const cone = (rad, ht, yb, col) => { _t.makeTranslation(x, yb + ht / 2, z); _s.makeScale(rad * 2, ht, rad * 2); pb.add(unitCone(5), { colour: col, matrix: _t.clone().multiply(_s), rust: 0, chip: 0.1, cap: 0.4, ink: false }); };
  const rod = (rad, ht, yb, col) => { _t.makeTranslation(x, yb + ht / 2, z); _s.makeScale(rad * 2, ht, rad * 2); pb.add(unitCyl(4), { colour: col, matrix: _t.clone().multiply(_s), rust: 0, chip: 0, cap: 0, ink: false }); };
  const blob = (rx, ry, yc, col, dx = 0, dz = 0) => { _t.makeTranslation(x + dx, yc, z + dz); _s.makeScale(rx, ry, rx); pb.add(unitOcta(), { colour: col, matrix: _t.clone().multiply(_s), rust: 0, chip: 0, cap: 0.3, ink: false }); };
  if (item === 2) { // the frosted birch
    rod(0.11 * s, 3.4 * s, y0, '#8A7F70');
    blob(1.7 * s, 1.2 * s, y0 + 3.0 * s, '#5F8077', 0.2 * s, 0); blob(1.4 * s, 1.1 * s, y0 + 3.9 * s, '#A9C0CF', -0.2 * s, 0.2 * s); blob(0.9 * s, 0.8 * s, y0 + 4.8 * s, C.white);
    return;
  }
  if (item === 0) { rod(0.1 * s, 1.2 * s, y0, trunk); cone(1.1 * s, 2.2 * s, y0 + 0.8 * s, '#3E5A47'); cone(0.8 * s, 1.8 * s, y0 + 2.0 * s, '#456650'); return; } // nosnow
  const big = item === 1 ? 1.35 : 0.85, k = s * big;
  rod(0.12 * k, 1.6 * k, y0, trunk);
  cone(1.55 * k, 2.6 * k, y0 + 1.0 * k, green);                 // the lower skirt
  cone(1.15 * k, 2.3 * k, y0 + 2.4 * k, '#3E6B52');
  cone(0.8 * k, 1.5 * k, y0 + 3.4 * k, C.white);                 // frosted cap
  if (item === 1) { cone(0.65 * k, 1.5 * k, y0 + 4.4 * k, '#3E6B52'); cone(0.45 * k, 1.1 * k, y0 + 5.0 * k, C.white); }
}

// ---------------------------------------------------------------------------------------------------------------- the mountain backdrop
/** A ring of snowy peaks around the whole map, in its own heights (the sky's two rings sit at the Scrap Garden's): MeshBasicMaterial, unfogged, hazed toward the horizon; it follows the camera across the ground. */
export function buildFrozenBackdrop() {
  const cols = 96, rows = [{ R: 0, y: -560 }, { R: 140, y: 40 }, { R: 380, y: 300 }, { R: 640, y: 150 }, { R: 900, y: -100 }];
  const H = (t) => 0.5 + 0.28 * Math.sin(t * 3 + 1.1) + 0.2 * Math.sin(t * 7 + 0.4) + 0.14 * Math.pow(Math.abs(Math.sin(t * 5.3 + 2)), 5) * 2 + 0.1 * Math.sin(t * 17 + 3);
  const pos = [], R0 = 3300;
  const P = (t, row) => { const rr = R0 + rows[row].R * (0.9 + 0.1 * Math.sin(t * 4)), hh = H(t); const y = row === 0 ? rows[0].y : row === 4 ? rows[4].y : rows[row].y * hh * 1.5 - 20; return new THREE.Vector3(Math.sin(t) * rr, y, -Math.cos(t) * rr); };
  for (let i = 0; i < cols; i++) {
    const t0 = (i / cols) * Math.PI * 2, t1 = ((i + 1) / cols) * Math.PI * 2;
    for (let row = 0; row < rows.length - 1; row++) { const a = P(t0, row), b = P(t1, row), c = P(t1, row + 1), d = P(t0, row + 1); pos.push(a, c, b, a, d, c); }
  }
  const g = new THREE.BufferGeometry().setFromPoints(pos); g.computeVertexNormals();
  const n = g.getAttribute('normal'), col = new Float32Array(pos.length * 3), tmp = new THREE.Color();
  const lit = new THREE.Color('#F4F7FF'), shade = new THREE.Color('#B7C2EE'), deep = new THREE.Color('#98A4DC'), rock = new THREE.Color('#6F7686'), haze = new THREE.Color('#C8D8EC');
  const sun = new THREE.Vector3(-0.5, 0.45, -0.7).normalize();
  for (let f = 0; f < pos.length; f += 3) {
    let nx = n.getX(f), ny = n.getY(f), nz = n.getZ(f);
    if (nx * -pos[f].x + nz * -pos[f].z < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const ndl = nx * sun.x + ny * sun.y + nz * sun.z, cy = (pos[f].y + pos[f + 1].y + pos[f + 2].y) / 3, steep = Math.abs(ny) < 0.55;
    if (ndl > 0.25) tmp.copy(lit); else if (ndl > 0) tmp.copy(shade); else tmp.copy(deep);
    if (steep && Math.sin(cy * 0.05 + pos[f].x * 0.002) > 0.1) tmp.lerp(rock, 0.8);
    tmp.lerp(haze, THREE.MathUtils.clamp(0.28 + (1 - (cy + 300) / 700) * 0.5, 0.25, 0.9));
    for (let k = 0; k < 3; k++) col.set([tmp.r, tmp.g, tmp.b], (f + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  m.name = 'fwBackdrop'; m.renderOrder = -7; m.frustumCulled = false;
  m.onBeforeRender = (rn, sc, cam) => { m.position.x = cam.position.x; m.position.z = cam.position.z; m.updateMatrixWorld(); };
  return m;
}
