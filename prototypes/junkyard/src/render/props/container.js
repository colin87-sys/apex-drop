// Shipping container prop: a box with 22 pressed ribs per long side, a door end with lock rods, corner posts
// and castings, a snow slab on the roof and drift against its base. Built in world space for one BOXES entry.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PropBuilder, lin } from './builder.js';
import { boxTop } from '../../park/terrain.js';
import { PALETTE } from '../../config.js';

/**
 * Corrugated wall in a plane: runs along `axis` ('x' or 'z') from a0 to a1, y0..y1, its outer face at `face`
 * (the other horizontal coordinate) bulging toward `out` (+1/-1). Trapezoid ribs. Returns geometry with uv
 * (u along the wall, v up). `lift` moves the whole surface outward (decals).
 */
export function corrugatedWall({ axis = 'x', a0, a1, y0, y1, face, out = 1, ribs = 22, depth = 0.035, lift = 0, uvRange = null }) {
  const P = (a1 - a0) / ribs;
  const prof = [];
  for (let i = 0; i < ribs; i++) {
    const s = a0 + i * P;
    prof.push([s, 0], [s + 0.12 * P, 0], [s + 0.27 * P, 1], [s + 0.73 * P, 1], [s + 0.88 * P, 0]);
  }
  prof.push([a1, 0]);
  const pos = [], uv = [];
  const [u0, u1] = uvRange || [a0, a1];
  const pt = (a, d, y) => {
    const o = face + out * (d * depth - depth + lift);
    return axis === 'x' ? [a, y, o] : [o, y, a];
  };
  for (let i = 0; i + 1 < prof.length; i++) {
    const [aA, dA] = prof[i], [aB, dB] = prof[i + 1];
    const A0 = pt(aA, dA, y0), B0 = pt(aB, dB, y0), A1 = pt(aA, dA, y1), B1 = pt(aB, dB, y1);
    const ua = (aA - u0) / (u1 - u0), ub = (aB - u0) / (u1 - u0);
    // wind so the face points outward
    const flip = (axis === 'x') === (out > 0);
    const tri = flip ? [A0, B0, B1, A0, B1, A1] : [A0, B1, B0, A0, A1, B1];
    const tuv = flip ? [[ua, 0], [ub, 0], [ub, 1], [ua, 0], [ub, 1], [ua, 1]] : [[ua, 0], [ub, 1], [ub, 0], [ua, 0], [ua, 1], [ub, 1]];
    for (const p of tri) pos.push(...p);
    for (const t of tuv) uv.push(...t);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * Build a container for box `b` into PropBuilder `pb`. Long walls lie along world x when b.sx > b.sz.
 * Returns geometry info for decals: { uphill: { a0, a1, y0, y1, face, axis, out } }.
 */
export function buildContainer(pb, b, { colour = PALETTE.primerRed, rust = 0.55, chip = 0.6, bury = 0.45, top: topAt = null, ribs = 22, detail = true, roofSnow = true, drift = true, flip = false } = {}) {
  const top = topAt ?? boxTop(b);
  const H = 2.59;
  const yb = top - H - bury; // walls run into the snow
  const alongX = b.sx >= b.sz;
  const L = alongX ? b.sx : b.sz, W = alongX ? b.sz : b.sx;
  const cx = b.c[0], cz = -b.c[1];
  // local frame: u along the container, v across. world = centre + u * U + v * V
  const fl = flip ? -1 : 1; // which end has the doors
  const U = alongX ? new THREE.Vector3(fl, 0, 0) : new THREE.Vector3(0, 0, -fl);
  const V = alongX ? new THREE.Vector3(0, 0, fl) : new THREE.Vector3(fl, 0, 0);
  const toWorld = new THREE.Matrix4().makeBasis(U, new THREE.Vector3(0, 1, 0), V).setPosition(cx, 0, cz);
  const base = lin(colour);
  const frame = base.clone().multiplyScalar(0.78);
  const paint = { colour: base, rust, chip, cap: 1 };
  const framePaint = { colour: frame, rust: rust + 0.15, chip: chip * 0.6, cap: 1 };
  const steel = { colour: lin('#8f949c'), rust: 0.5, chip: 0, cap: 0.6 };
  const hl = L / 2, hw = W / 2, post = 0.16, rail = 0.14;
  const local = (g) => g.applyMatrix4(toWorld);
  const add = (g, o) => pb.add(local(g), o);
  const boxL = (u0, y0, v0, u1, y1, v1, o) => {
    const g = new THREE.BoxGeometry(u1 - u0, y1 - y0, v1 - v0);
    g.translate((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2);
    add(g, o);
  };
  // long corrugated walls (v = +hw and -hw)
  for (const s of [1, -1]) {
    add(corrugatedWall({ axis: 'x', a0: -hl + post, a1: hl - post, y0: yb, y1: top - rail, face: s * hw, out: s, ribs }), paint);
    // top and bottom side rails, slightly proud
    const va = s * (hw - 0.1), vb = s * (hw + 0.03);
    boxL(-hl, top - rail, Math.min(va, vb), hl, top, Math.max(va, vb), framePaint);
  }
  // corrugated blind end (u = -hl)
  add(corrugatedWall({ axis: 'z', a0: -hw + post, a1: hw - post, y0: yb, y1: top - rail, face: -hl, out: -1, ribs: Math.max(3, Math.round(ribs / 4)), depth: 0.03 }), paint);
  // door end (u = +hl): two leaves, pressed horizontal ribs, lock rods with cam keepers and handles
  boxL(hl - 0.04, yb, -hw + post, hl, top - rail, hw - post, paint);
  for (const y of [0.55, 1.25, 1.95]) boxL(hl, top - H + y, -hw + post + 0.05, hl + 0.025, top - H + y + 0.12, hw - post - 0.05, paint);
  boxL(hl, yb, -0.015, hl + 0.03, top - rail, 0.015, framePaint);
  for (const v of detail ? [-0.85, -0.45, 0.45, 0.85] : []) {
    pb.rod(new THREE.Vector3(hl + 0.06, top - H + 0.05, v).applyMatrix4(toWorld), new THREE.Vector3(hl + 0.06, top - 0.18, v).applyMatrix4(toWorld), 0.018, steel, 6);
    for (const y of [top - H + 0.1, top - 0.24]) boxL(hl + 0.02, y - 0.05, v - 0.05, hl + 0.09, y + 0.05, v + 0.05, steel);
    boxL(hl + 0.06, top - H + 1.0, v - 0.015, hl + 0.11, top - H + 1.06, v + 0.25 * Math.sign(v), steel);
  }
  // corner posts and castings
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    boxL(su * hl - (su > 0 ? post : 0), yb, sv * hw - (sv > 0 ? post : 0), su * hl + (su < 0 ? post : 0), top, sv * hw + (sv < 0 ? post : 0), framePaint);
    for (const y of detail ? [top - 0.13, top - H] : []) {
      boxL(su * hl - (su > 0 ? 0.19 : 0.01), y, sv * hw - (sv > 0 ? 0.19 : 0.01), su * hl + (su < 0 ? 0.19 : 0.01), y + 0.13, sv * hw + (sv < 0 ? 0.19 : 0.01), { ...framePaint, colour: frame.clone().multiplyScalar(0.8) });
    }
  }
  // roof: a shallow panel and a slab of snow with soft edges
  boxL(-hl + 0.05, top - 0.06, -hw + 0.05, hl - 0.05, top - 0.01, hw - 0.05, paint);
  if (roofSnow) {
    const slab = new RoundedBoxGeometry(L - 0.18, 0.2, W - 0.12, detail ? 2 : 1, 0.08);
    slab.translate(0, top + 0.02, 0);
    add(slab, { colour: lin('#ffffff'), cap: 1 });
  }
  // snow drifts banked against both long walls
  for (const s of drift ? [1, -1] : []) {
    const d = new THREE.CylinderGeometry(0.42, 0.42, L - 0.3, 10, 1, false, 0, Math.PI);
    d.rotateZ(Math.PI / 2);
    d.scale(1, 0.55, 1);
    d.translate(0, top - H - 0.06, s * (hw + 0.05));
    add(d, { colour: lin('#ffffff'), cap: 1, ink: false });
  }
  // local frame for decals: u along the container, v across (+v is world +z for containers lying along x,
  // i.e. the uphill face)
  return { top, yb, H, L, W, hl, hw, post, rail, toWorld };
}

/** An oil drum with two rolling rings and a lid, standing at world (x, y, z). */
export function buildDrum(pb, x, y, z, colour, { h = 0.9, r = 0.3 } = {}) {
  const body = new THREE.CylinderGeometry(r, r, h, 16, 1, false);
  body.translate(x, y + h / 2, z);
  pb.add(body, { colour: lin(colour), rust: 0.6, chip: 0.5, cap: 1 });
  for (const f of [0.33, 0.66]) {
    const ring = new THREE.TorusGeometry(r + 0.005, 0.018, 6, 20);
    ring.rotateX(Math.PI / 2);
    ring.translate(x, y + h * f, z);
    pb.add(ring, { colour: lin(colour).multiplyScalar(0.8), rust: 0.7, chip: 0.3, cap: 0, ink: false });
  }
  const rim = new THREE.TorusGeometry(r - 0.01, 0.022, 6, 20);
  rim.rotateX(Math.PI / 2);
  rim.translate(x, y + h, z);
  pb.add(rim, { colour: lin(colour).multiplyScalar(0.85), rust: 0.6, chip: 0.3, cap: 1, ink: false });
  const snow = new THREE.SphereGeometry(r * 0.92, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  snow.scale(1, 0.32, 1);
  snow.translate(x, y + h, z);
  pb.add(snow, { colour: lin('#ffffff'), cap: 1 });
}
