// FROZEN WOOD's dressing pass (DRESS_PLAN D2): the visual-only objects of the real scene, drawn in our own code-made flat colours (PropBuilder) at each object's real transform and sized from its
// render-mesh bounds (data/visuals.real.js: transforms, AABBs, kinds, material NAMES and scalar colours; no mesh, texture or image of the game). Plus the frosted trees, the rail and box colours,
// the lift cables, the paint stripes on the lips and the landing lines, the kicker faces and the mountain backdrop.
// One merged mesh per 160 m x 160 m cell (the 'fwd' builders go through the same lookScene loop as the collision shapes, hidden past PROPS_FAR; the 'fwfar' ones, the buildings and the towers, are not).
import * as THREE from 'three';
import { PropBuilder } from './builder.js';
import { inflateZlib } from '../../park/inflate.js';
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
function frameOf(r) {
  // Unity-world axes of the box (first horizontal axis, the up-ish axis, the other), converted to the render frame (x, y, -z): a world direction (dx, dy, dz) is (-dx, dy, dz)
  const cp = Math.cos(r.yaw), sp = Math.sin(r.yaw), cA = Math.cos(r.tA), sA = Math.sin(r.tA), cB = Math.cos(r.tB), sB = Math.sin(r.tB);
  const a0 = new THREE.Vector3(cp * cA, sA, -sp * cA), a1 = new THREE.Vector3(sp * cB, sB, cp * cB);
  const av = new THREE.Vector3().crossVectors(a1, a0).normalize();
  a1.crossVectors(a0, av).normalize();
  const f = (v) => new THREE.Vector3(-v.x, v.y, v.z);
  const m = new THREE.Matrix4().makeBasis(f(a0), f(av), f(a1));
  if (m.determinant() < 0) m.makeBasis(f(a0), f(av), f(a1).negate());
  m.setPosition(r.px, r.py, -r.pz);
  return { m, a0: f(a0), a1: f(a1), av: f(av) };
}

const _g = {};
const unitBox = () => (_g.box ||= new THREE.BoxGeometry(1, 1, 1));
const unitCyl = (n) => (_g[`cyl${n}`] ||= new THREE.CylinderGeometry(0.5, 0.5, 1, n, 1, false));
const unitOcta = () => (_g.octa ||= new THREE.OctahedronGeometry(1, 0));
const unitCone = (n) => (_g[`cone${n}`] ||= new THREE.ConeGeometry(0.5, 1, n, 1, true));
const _t = new THREE.Matrix4(), _s = new THREE.Matrix4(), _q = new THREE.Matrix4();
const OFF = { ink: false, cap: 0, chip: 0 };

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
    cyl: (cx, cy, cz, d, len, colour, o, axis = 'y', seg = 8) => put(unitCyl(seg), local(cx, cy, cz, axis === 'y' ? d : axis === 'x' ? len : d, axis === 'y' ? len : axis === 'x' ? d : d, axis === 'z' ? len : d, axis === 'x' ? RX : axis === 'z' ? RZ : null), colour, o),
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
    const H = r.hy * 2;
    if (/Sign_Round/.test(r.name)) {
      const rad = Math.min(r.hz, 0.6) * 1.05, col = /Red/.test(r.mats) ? C.red : /Blue/.test(r.mats) ? C.blue : /Green/.test(r.mats) ? C.green : C.yellow;
      D.box(0, 0, 0, 0.07, H, 0.07, C.steel, OFF);
      D.cyl(0, r.hy - rad, 0, rad * 2, Math.max(r.hx * 2, 0.05), col, ink, 'x', 10); D.cyl(0, r.hy - rad, 0, rad * 1.1, Math.max(r.hx * 2, 0.05) + 0.03, C.white, OFF, 'x', 8);
    } else if (/Sign_Large|Sign_2x4|Sign_Square/.test(r.name)) {
      const pw = Math.max(r.hx, 0.04) * 2, w = Math.max(r.hz * 2, r.hx * 2), col = /Warning/.test(r.mats) ? C.yellow : '#D9D5C9';
      D.box(0, r.hy * 0.3, 0, pw, H * 0.6, w, col, ink); D.box(0, -r.hy * 0.35, -w * 0.4, 0.08, H * 0.3, 0.08, C.steel, OFF); D.box(0, -r.hy * 0.35, w * 0.4, 0.08, H * 0.3, 0.08, C.steel, OFF);
    } else if (/^FrozenWood_|^Frozen Wood$/.test(r.name)) {
      D.box(0, 0, 0, r.hx * 2, r.hy * 2, r.hz * 2, '#9DB8E6', ink); D.box(0, 0, 0, r.hx * 2.02, r.hy * 1.2, r.hz * 2.02, '#6E8FD0', OFF);
    } else if (/Extrude/.test(r.name)) D.box(0, 0, 0, r.hx * 2, r.hy * 2, r.hz * 2, '#E0B030', ink);
    else if (/AdvertCube/.test(r.name)) D.box(0, 0, 0, r.hx * 2, r.hy * 2, r.hz * 2, C.red, ink);
    else D.box(0, 0, 0, Math.max(r.hx * 2, 0.06), Math.max(r.hy * 2, 0.1), Math.max(r.hz * 2, 0.1), '#E86BB0', ink); // Tag_*: a sprayed panel
  },
  flag(D, r) {
    const col = /kings/i.test(r.mats) ? '#2B6FD6' : /540|Mute/.test(r.mats) ? '#35A06B' : /Flaggy/.test(r.mats) ? '#D9442F' : /Banner/.test(r.mats) ? '#D9442F' : '#E8A020';
    const sw = { sway: 0.5, ink: false, cap: 0, chip: 0 };
    if (/PoleShape$/.test(r.name)) { D.box(0, 0, 0, 0.1, r.hy * 2, 0.1, C.steel, OFF); return; }
    if (/^Flag(top|mid|low)Shape$|^Flag_[LR]Shape$/.test(r.name)) { D.box(0, 0, 0, Math.max(r.hx * 2, 0.5), r.hy * 2, 0.05, col, sw); return; }
    // AdvertFlag: a pole at one end of the long horizontal axis and the banner hung from its top
    const alongX = r.hx >= r.hz, L = Math.max(r.hx, r.hz) * 2, T = Math.max(Math.min(r.hx, r.hz) * 2, 0.04), H = r.hy * 2, bh = Math.min(H * 0.45, 2.2);
    const pole = (x, z) => D.box(x, 0, z, 0.1, H, 0.1, C.steel, OFF);
    if (alongX) { pole(-r.hx + 0.05, 0); D.box(0.05, r.hy - bh / 2 - 0.1, 0, L - 0.2, bh, T, col, sw); } else { pole(0, -r.hz + 0.05); D.box(0, r.hy - bh / 2 - 0.1, 0.05, T, bh, L - 0.2, col, sw); }
  },
  gate(D, r) {
    const col = r.hint === 'blue' || /Blue/.test(r.name) ? C.blue : C.red, H = Math.min(r.hy * 2, 5), by = -r.hy; // the bind-pose box is not the standing gate: 5 m poles on the snow
    if (/^Flagport/.test(r.name)) { D.box(0, by + H * 0.5, 0, 0.1, H, 0.1, C.steel, OFF); D.box(0.3, by + H - 0.5, 0, 0.6, 0.8, 0.04, col, { sway: 0.5, ink: false, cap: 0, chip: 0 }); return; }
    const w = Math.max(r.hx, r.hz) * 2 - 0.6, ax = r.hx >= r.hz;
    for (const s of [-1, 1]) D.box(ax ? s * w / 2 : 0, by + H / 2, ax ? 0 : s * w / 2, 0.14, H, 0.14, C.steel, OFF);
    D.box(0, by + H - 0.55, 0, ax ? w : 0.05, 0.9, ax ? 0.05 : w, col, { sway: 0.4, ink: false, cap: 0, chip: 0 });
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
  tent(D, r) {
    const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2, legH = H * 0.5;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(sx * (r.hx - 0.1), -r.hy + legH / 2, sz * (r.hz - 0.1), 0.12, legH, 0.12, C.steel, OFF);
    D.geo(pyramid(W + 0.5, L + 0.5, H * 0.5), C.white, ink, new THREE.Matrix4().makeTranslation(0, r.hy - H * 0.5, 0));
    D.geo(pyramid(W * 0.62, L * 0.62, H * 0.32), C.red, OFF, new THREE.Matrix4().makeTranslation(0, r.hy - H * 0.5 + 0.02, 0).multiply(new THREE.Matrix4().makeScale(1.02, 1, 1.02)));
  },
  bench(D, r) {
    const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2, col = /Neutral/.test(r.mats) ? '#B58A62' : C.wood;
    if (H < 0.5 || r.hx < 0.4) { D.box(0, H * 0.15, 0, W, 0.06, L, col, ink); for (const s of [-1, 1]) D.box(0, -r.hy + 0.2, s * (r.hz - 0.1), W, 0.4, 0.08, C.dark, OFF); return; } // a plain bench
    D.box(0, r.hy * 0.45, 0, W * 0.5, 0.07, L, col, ink);                                     // table top
    for (const s of [-1, 1]) { D.box(s * W * 0.38, -r.hy * 0.1, 0, W * 0.22, 0.06, L, col, ink); D.box(s * W * 0.25, -r.hy * 0.5, 0, 0.07, H * 0.5, L * 0.9, C.woodDark, OFF); }
  },
  car(D, r) {
    const n = r.name; const body = r.hint === 'blue' ? '#2B64C9' : r.hint === 'grey' ? '#8D95A1' : '#A6ADB8';
    if (/^Whl/.test(n)) { const ax = r.hx <= r.hz ? 'x' : 'z'; D.cyl(0, 0, 0, r.hy * 2, Math.min(r.hx, r.hz) * 2, '#1E2127', ink, ax, 10); return; }
    if (/^Caliper/.test(n)) { D.box(0, 0, 0, Math.max(r.hx * 2, 0.05), Math.max(r.hy * 2, 0.05), Math.max(r.hz * 2, 0.05), C.red, OFF); return; }
    if (/Snowcat/.test(n)) {
      const col = /Glass/.test(n) ? '#6C8DB8' : /Lower/.test(n) ? '#3A3F4A' : '#C0392B';
      D.box(0, 0, 0, r.hx * 2, r.hy * 2, r.hz * 2, col, ink); return;
    }
    const W = r.hx * 2, L = r.hz * 2, H = r.hy * 2; // the rally car body: a lower hull and a cabin
    D.box(0, -r.hy + H * 0.3, 0, W, H * 0.6, L, body, ink); D.box(0, r.hy - H * 0.2, -L * 0.04, W * 0.88, H * 0.4, L * 0.5, body, ink); D.box(0, r.hy - H * 0.22, -L * 0.04, W * 0.9, H * 0.22, L * 0.42, C.glass, OFF);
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
  net(D, r) {
    const ax = r.hx >= r.hz, L = Math.max(r.hx, r.hz) * 2, T = Math.max(Math.min(r.hx, r.hz) * 2, 0.05), H = r.hy * 2, col = /Warning|Safety/.test(r.name) ? C.orange : '#3A5FAE';
    const hx = ax ? L / 2 : 0, hz = ax ? 0 : L / 2;
    D.box(0, 0.1 * H, 0, ax ? L : T, H * 0.7, ax ? T : L, col, { sway: 0.3, ink: false, cap: 0, chip: 0 });
    for (const s of [-1, 1]) D.box(s * hx, 0, s * hz, 0.1, H, 0.1, C.steel, OFF);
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
    if (/Blimp/.test(n)) { D.geo(new THREE.SphereGeometry(0.5, 10, 6), '#E8EBF2', ink, new THREE.Matrix4().makeScale(Math.max(W, 1), Math.max(H, 1), Math.max(L, 1))); D.box(0, 0.9 * -r.hy, 0, 0.3, 0.3, 0.3, C.red, OFF); return; }
    if (/Helipad/.test(n)) { D.cyl(0, 0, 0, Math.max(W, L), Math.max(H, 0.3), '#4A525F', ink, 'y', 14); D.cyl(0, r.hy, 0, Math.max(W, L) * 0.7, 0.04, C.yellow, OFF, 'y', 14); return; }
    if (/RadioTower/.test(n)) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(sx * r.hx * 0.7, 0, sz * r.hz * 0.7, 0.14, H, 0.14, C.red, OFF); for (let k = 1; k < 5; k++) D.box(0, -r.hy + H * k / 5, 0, W * 0.9, 0.08, 0.08, C.white, OFF); return; }
    D.box(0, 0, 0, Math.max(W, 0.1), Math.max(H, 0.1), Math.max(L, 0.1), C.concrete, ink);
  },
};

// ---------------------------------------------------------------------------------------------------------------- build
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
    const D = ctxOf(pb, r.sk || r.est ? { ...r, py: (r.kind === 'gate' || r.kind === 'flag') ? groundAt(r.px, r.pz) + r.hy : r.py } : r);
    D.pb = pb;
    try { KIND[r.kind](D, r); } catch (e) { throw new Error(`dress ${r.kind} ${r.name}: ${e.message}`); }
    if (pb.parts.length > before) drawn[r.kind]++;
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
