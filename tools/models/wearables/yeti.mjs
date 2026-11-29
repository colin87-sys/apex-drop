// Set 7 — ALPINE YETI: hulking shaggy mass built from tiers of pointed fur shingles,
// faceted ice-crystal horns, sculpted slate muzzle with tusks, leather bandolier + mountain pouch,
// big navy paws with crystal claws.
import {
  THREE, Model, V3, TAU, BODY, handFrame, placeOn, box, blob, cyl, tube, cone, loft, lerp, clamp, smooth, frac, mix, shade, hash, extrude, surfaceOf, mat4,
} from './common.mjs';

const C = {
  fur: '#e9e1d3',
  furTip: '#f6f1e7',
  furRoot: '#a9adb8',
  shell: '#8f9098',
  blue: '#7088b0',
  blueTip: '#90a4c8',
  blueRoot: '#4f6389',
  face: '#2a2f3a',
  faceHi: '#3b4252',
  faceDark: '#12151c',
  tusk: '#ede3c8',
  eye: '#7ff6ff',
  eyeHalo: '#1c9cc4',
  hornRoot: '#3f7fb8',
  hornTip: '#9fe3f2',
  claw0: '#7fd3ee',
  claw1: '#cff3fa',
  clawBase: '#3a6fa8',
  paw: '#2b3550',
  pawDark: '#1d2438',
  leather: '#5a4434',
  leatherDark: '#3c2d23',
  pouch: '#4a3f38',
  stitch: '#a89478',
  brass: '#c9a24a',
  steel: '#a9b0ba',
  logo: '#ede3c8',
};

// ---------------------------------------------------------------------------
// Fur shingle: a curved, tapered, pointed leaf with a raised ridge (25 tris).
// ---------------------------------------------------------------------------
const UP = V3(0, 1, 0);
function frameAt(p, n, dHint) {
  const N = n.clone().normalize();
  let D = dHint.clone().addScaledVector(N, -dHint.dot(N));
  if (D.lengthSq() < 1e-6) D = V3(1, 0, 0).addScaledVector(N, -N.x);
  D.normalize();
  const W = V3().crossVectors(N, D).normalize();
  return { N, D, W };
}
/** Downhill direction on a surface with normal n; near the top it blends to horizontal outward. */
function downDir(n, outward) {
  const d = V3(0, -1, 0).addScaledVector(n, n.y); // -Y projected on tangent plane
  const o = outward.clone().setY(0);
  if (o.lengthSq() > 1e-8) o.normalize();
  const k = clamp(1 - d.length() * 1.6, 0, 1);
  if (d.lengthSq() > 1e-8) d.normalize();
  return d.multiplyScalar(1 - k).addScaledVector(o, k).normalize();
}

const LEAF_S = [0, 0.4, 0.74];
const LEAF_W = [0.72, 1, 0.6];
function leafGeo(p, n, dHint, { len = 0.1, wid = 0.05, lift = 0.015, th = 0.011, sink = 0.012, twist = 0, bend = 0, cup = 0.35 }) {
  const f = frameAt(p, n, dHint);
  if (twist) f.D.applyAxisAngle(f.N, twist), f.W.applyAxisAngle(f.N, twist);
  const pts = [];
  const cen = (s) => p.clone().addScaledVector(f.D, len * s).addScaledVector(f.N, -sink + (sink + lift) * Math.pow(s, 1.5)).addScaledVector(f.W, bend * len * s * s);
  const XS = [-1, -0.5, 0, 0.5, 1];
  const YS = [0, 0.72, 1, 0.72, 0];
  for (let r = 0; r < 3; r++) {
    const s = LEAF_S[r];
    const c = cen(s);
    const w = (wid / 2) * LEAF_W[r];
    const t = th * (1 - s * 0.55);
    for (let i = 0; i < 5; i++) {
      const x = XS[i] * w;
      const y = YS[i] * t - cup * w * XS[i] * XS[i] * 0.5;
      pts.push(c.clone().addScaledVector(f.W, x).addScaledVector(f.N, y));
    }
  }
  pts.push(cen(1).addScaledVector(f.N, th * 0.15));
  const pos = [];
  for (const q of pts) pos.push(q.x, q.y, q.z);
  const idx = [];
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 5; i++) {
      const a = r * 5 + i, b = r * 5 + ((i + 1) % 5), c = (r + 1) * 5 + i, d = (r + 1) * 5 + ((i + 1) % 5);
      idx.push(a, c, b, b, c, d);
    }
  }
  for (let i = 0; i < 5; i++) idx.push(10 + i, 15, 10 + ((i + 1) % 5));
  // orient: the ridge face of row 0 must face +N
  const A = V3(...pos.slice(idx[0] * 3, idx[0] * 3 + 3)), B = V3(...pos.slice(idx[1] * 3, idx[1] * 3 + 3)), Cc = V3(...pos.slice(idx[2] * 3, idx[2] * 3 + 3));
  const fn = V3().crossVectors(B.clone().sub(A), Cc.clone().sub(A));
  if (fn.dot(f.N) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Add one clump with root/mid/tip shading. blue: chevron clump. */
function addLeaf(m, p, n, d, o, blue, seed, mirror = false) {
  const g = leafGeo(p, n, d, o);
  const v = 0.95 + hash(seed, 3.1) * 0.08;
  const base = blue ? [C.blueRoot, C.blue, C.blueTip] : [C.furRoot, C.fur, C.furTip];
  const rows = [shade(mix(base[0], base[1], 0.35), v), shade(base[1], v), shade(mix(base[1], base[2], 0.8), v)];
  const slot = blue ? 'secondary' : 'white';
  m.add(g, slot, rows[1], { mirror, paint: (c) => [slot, rows[c.face < 10 ? 0 : c.face < 20 ? 1 : 2]] });
  m.furCount = (m.furCount || 0) + 1;
}

/**
 * Tiered clump field over a vertical loft surface (surfaceOf). q runs top->bottom.
 * opts: q0 (top), q1 (bottom), byT, dq (tier spacing in q units), spacing (m between clumps in a ring),
 * size(meta) -> leaf opts | null (null skips), blue(meta) -> bool, axisAng (angle origin for s).
 */
function furField(m, surf, { q0, q1, dq, spacing, size, blue = () => false, mirror = false, seed = 1, angOrigin = 0, outward }) {
  const NA = 64;
  let k = 0;
  const dir = q1 > q0 ? 1 : -1;
  for (let q = q0; dir > 0 ? q <= q1 + 1e-6 : q >= q1 - 1e-6; q += dq * dir, k++) {
    const ring = [];
    let circ = 0;
    for (let i = 0; i <= NA; i++) {
      const a = angOrigin + (i / NA) * TAU - Math.PI;
      const P = surf.at(q, a, 0).p;
      if (i > 0) circ += P.distanceTo(ring[i - 1].p);
      ring.push({ a, p: P, arc: circ });
    }
    const n = Math.max(5, Math.round(circ / spacing));
    for (let j = 0; j < n; j++) {
      const jit = (hash(j, k, seed) - 0.5) * 0.3;
      const target = (((j + (k % 2) * 0.5 + jit) / n) % 1) * circ;
      let i = 1;
      while (i < NA && ring[i].arc < target) i++;
      const t = (target - ring[i - 1].arc) / Math.max(1e-6, ring[i].arc - ring[i - 1].arc);
      const a = lerp(ring[i - 1].a, ring[i].a, t);
      const S = surf.at(q, a, 0);
      const sArc = target - circ / 2; // signed arc from angOrigin
      const meta = { q, a, k, j, s: sArc, p: S.p, n: S.n, circ };
      const o = size(meta);
      if (!o) continue;
      const out = outward ? outward(S.p) : S.n;
      const d = downDir(S.n, out);
      const sd = hash(j, k, seed + 7);
      o.len *= 0.88 + 0.24 * sd;
      o.twist = (o.twist ?? 0) + (hash(k, j, seed + 3) - 0.5) * 0.35;
      o.bend = (o.bend ?? 0) + (hash(j, k, seed + 5) - 0.5) * 0.25;
      addLeaf(m, S.p, S.n, d, o, blue(meta), j * 131 + k * 17 + seed, mirror);
    }
  }
}

/** Linear lookup of a loft key list at height y (for inside tests). */
function keyAtY(keys, y) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].c[1] < y) i++;
  const k0 = keys[i], k1 = keys[i + 1];
  const t = clamp((y - k0.c[1]) / (k1.c[1] - k0.c[1]), 0, 1);
  return { x: lerp(k0.c[0], k1.c[0], t), z: lerp(k0.c[2] + (k0.oz || 0), k1.c[2] + (k1.oz || 0), t), rx: lerp(k0.rx, k1.rx, t), rz: lerp(k0.rz, k1.rz, t) };
}
function insideKeys(keys, p, k = 1) {
  if (p.y < keys[0].c[1] || p.y > keys[keys.length - 1].c[1]) return false;
  const s = keyAtY(keys, p.y);
  return Math.pow((p.x - s.x) / (s.rx * k), 2) + Math.pow((p.z - s.z) / (s.rz * k), 2) < 1;
}
function distToPolyline(pts, p) {
  let best = Infinity, bt = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = V3(...pts[i].c), b = V3(...pts[i + 1].c);
    const ab = b.clone().sub(a);
    const t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
    const d = a.addScaledVector(ab, t).distanceTo(p);
    if (d < best) { best = d; bt = lerp(pts[i].rx, pts[i + 1].rx, t); }
  }
  return { d: best, r: bt };
}

/** Chevron membership: V pointing down. w = y - slope*|s|; stripes at centres cs, half-thickness h. */
const chev = (y, s, cs, slope = 0.75, h = 0.034) => {
  const w = y - slope * Math.abs(s);
  return cs.some((c) => Math.abs(w - c) < h);
};

// ---------------------------------------------------------------------------
// HEAD
// ---------------------------------------------------------------------------
const HC = V3(0, 0.13, -0.005); // head centre (local, origin at neck mount)
const HR = { x: 0.165, y: 0.165, z: 0.16 };
const FACE = { y: 0.112, z: -0.15, w: 0.112, h: 0.086 }; // face opening half sizes (1.3x wider than tall)

function headPoint(el, az, out = 0) {
  // el: elevation (-PI/2..PI/2), az: 0 = front (-Z), +PI/2 = +X
  const flat = el > 0.9 ? 1 - 0.25 * smooth(0.9, 1.5, el) : 1; // flattened crown
  const ce = Math.cos(el), se = Math.sin(el) * flat;
  const dir = V3(Math.sin(az) * ce, se, -Math.cos(az) * ce);
  const p = V3(HC.x + dir.x * HR.x, HC.y + dir.y * HR.y, HC.z + dir.z * HR.z);
  const n = V3(dir.x / HR.x, dir.y / HR.y, dir.z / HR.z).normalize();
  return { p: p.addScaledVector(n, out), n };
}
const inFace = (p, pad = 0) => p.z < -0.04 && Math.pow(p.x / (FACE.w + pad), 2) + Math.pow((p.y - FACE.y) / (FACE.h + pad), 2) < 1;

export function head_yeti_horned() {
  const m = new Model('head_yeti_horned');
  m.ao = { strength: 0.7, radius: 0.06, rays: 26 };
  // skull core (flattened crown, no bobble)
  m.add(
    blob(HR.x, HR.y, HR.z, { seg: 28, rings: 16, disp: (d) => (d.y > 0.6 ? 1 - 0.2 * smooth(0.6, 1, d.y) : 1) * (d.y < -0.5 ? 1.08 : 1) }),
    'white', C.shell, { at: { p: HC.toArray() } }
  );

  // --- sculpted slate muzzle --------------------------------------------------
  // mask plate set into the face opening
  m.add(blob(FACE.w * 0.98, FACE.h * 1.05, 0.07, { seg: 28, rings: 16, disp: (d) => 1 + 0.08 * Math.max(0, -d.z) * (1 - Math.abs(d.y)) }), 'detail', C.face, { at: { p: [0, FACE.y, FACE.z + 0.012] } });
  // heavy brow ridge (two angled blocks meeting low in the middle -> angry)
  for (const s of [-1, 1]) {
    m.add(blob(0.052, 0.017, 0.026, { seg: 14, rings: 8 }), 'detail', C.faceHi, { at: { p: [s * 0.045, 0.148, -0.205], r: [0.15, s * -0.35, s * 0.28] } });
  }
  // cheek mass
  for (const s of [-1, 1]) m.add(blob(0.04, 0.035, 0.03, { seg: 12, rings: 8 }), 'detail', C.face, { at: { p: [s * 0.068, 0.092, -0.192] } });
  // broad flat nose with nostrils
  m.add(blob(0.036, 0.021, 0.024, { seg: 16, rings: 10, disp: (d) => (d.y < -0.3 ? 0.9 : 1) }), 'detail', C.faceHi, { at: { p: [0, 0.103, -0.222] } });
  m.add(blob(0.014, 0.016, 0.014, { seg: 10, rings: 6 }), 'detail', C.faceHi, { at: { p: [0, 0.128, -0.212] } });
  for (const s of [-1, 1]) m.add(blob(0.009, 0.006, 0.006, { seg: 8, rings: 5 }), 'dark', C.faceDark, { at: { p: [s * 0.015, 0.096, -0.241], r: [0, 0, s * 0.4] } });
  // upper lip
  m.add(blob(0.062, 0.02, 0.03, { seg: 16, rings: 8 }), 'detail', C.face, { at: { p: [0, 0.074, -0.214] } });
  // mouth gap
  m.add(blob(0.058, 0.01, 0.022, { seg: 14, rings: 6 }), 'dark', C.faceDark, { at: { p: [0, 0.058, -0.222] } });
  // under-bitten lower jaw projecting past the lip
  m.add(blob(0.078, 0.03, 0.046, { seg: 18, rings: 10, disp: (d) => (d.y > 0.2 ? 0.92 : 1) }), 'detail', C.faceHi, { at: { p: [0, 0.038, -0.212] } });
  // tusks curving up from the jaw corners + small upper fangs
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      pts.push([s * (0.054 + t * 0.01), 0.05 + t * 0.045, -0.24 - t * 0.012 + t * t * 0.018]);
    }
    m.add(tube(pts, (t) => lerp(0.0125, 0.002, Math.pow(t, 0.9)), { seg: 8, samples: 8, caps: [true, true] }), 'primary', C.tusk, {
      paint: (c) => (c.v < 0.25 ? ['primary', shade(C.tusk, 0.86)] : null),
    });
    m.add(cone(0.0055, 0.018, 6), 'primary', C.tusk, { at: { p: [s * 0.024, 0.06, -0.236], r: [Math.PI, 0, 0] } });
  }
  // glowing almond slit eyes with a halo ring
  for (const s of [-1, 1]) {
    const at = { p: [s * 0.044, 0.128, -0.216], r: [0, s * 0.3, s * 0.32] };
    m.add(blob(0.022, 0.0085, 0.006, { seg: 16, rings: 8, disp: (d) => 1 - 0.35 * Math.abs(d.x) * Math.abs(d.x) }), 'emissive', C.eye, { at });
    m.add(blob(0.028, 0.013, 0.004, { seg: 16, rings: 6 }), 'emissive', C.eyeHalo, { at: { p: [s * 0.044, 0.128, -0.212], r: at.r } });
    // shadowed socket
    m.add(blob(0.034, 0.02, 0.01, { seg: 12, rings: 6 }), 'dark', C.faceDark, { at: { p: [s * 0.044, 0.131, -0.206], r: at.r } });
  }

  // --- faceted ice-crystal horns from the temples ---------------------------------
  for (const s of [-1, 1]) {
    const pts = [
      [s * 0.12, 0.19, -0.03],
      [s * 0.18, 0.19, -0.035],
      [s * 0.235, 0.2, -0.045],
      [s * 0.272, 0.235, -0.05],
      [s * 0.284, 0.285, -0.05],
      [s * 0.278, 0.33, -0.045],
    ];
    const g = tube(pts, (t) => lerp(0.036, 0.009, Math.pow(t, 1.1)), { seg: 7, samples: 12, caps: [true, true] });
    m.add(g, 'accent', C.hornRoot, {
      flat: true,
      paint: (c) => {
        const t = clamp(c.v, 0, 1);
        const base = t < 0.12 ? shade(C.hornRoot, 0.8) : mix(C.hornRoot, C.hornTip, smooth(0.08, 0.85, t));
        const k = 0.9 + 0.2 * hash(c.face >> 1, 11);
        return ['accent', [base[0] * k, base[1] * k, base[2] * k]];
      },
    });
    // frosty facet chips near the tip
    m.add(cone(0.012, 0.03, 5), 'accent', C.hornTip, { flat: true, at: { p: [s * 0.288, 0.3, -0.035], r: [0.4, 0, s * -0.5] } });
  }

  // --- fur shingles -------------------------------------------------------------
  let k = 0;
  for (let el = 1.42; el > -1.0; el -= 0.2, k++) {
    const rr = Math.cos(el) * (HR.x + HR.z) * 0.5;
    const n = Math.max(6, Math.round((TAU * rr) / 0.042));
    for (let j = 0; j < n; j++) {
      const az = ((j + (k % 2) * 0.5 + (hash(j, k, 5) - 0.5) * 0.3) / n) * TAU;
      const H = headPoint(el, az);
      if (inFace(H.p, -0.006)) continue;
      const lower = smooth(0.2, -0.8, el); // mane grows longer toward the bottom
      const o = { len: lerp(0.075, 0.13, lower), wid: lerp(0.046, 0.06, lower), lift: lerp(0.012, 0.024, lower), th: 0.01 };
      o.len *= 0.88 + 0.24 * hash(j, k, 9);
      o.twist = (hash(k, j, 2) - 0.5) * 0.35;
      // forehead fringe: clumps above the face hang only ~3 cm over the brow
      const front = -Math.cos(az) > 0.55;
      if (front && H.p.y > FACE.y + FACE.h * 0.4 && H.p.y < FACE.y + FACE.h + 0.07 && Math.abs(H.p.x) < FACE.w + 0.02) {
        const top = FACE.y + FACE.h;
        o.len = clamp(H.p.y - (top - 0.032), 0.05, 0.09);
        o.lift = 0.02;
      }
      // cheek clumps beside the face lean outward so they frame it
      const out = H.p.clone().sub(HC);
      let d = downDir(H.n, out);
      if (front && Math.abs(H.p.x) > FACE.w * 0.6 && H.p.y < FACE.y + FACE.h * 0.5) d = d.addScaledVector(V3(Math.sign(H.p.x), 0, 0), 0.45).normalize();
      addLeaf(m, H.p, H.n, d, o, false, j * 31 + k * 7 + 1);
    }
  }
  // brow-band chevrons: blue clumps on the crown sides (like the sheet's head stripes)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const el = 0.75 - i * 0.09;
      const az = s * (1.15 + i * 0.16);
      const H = headPoint(el, az, 0.004);
      addLeaf(m, H.p, H.n, downDir(H.n, H.p.clone().sub(HC)), { len: 0.08, wid: 0.05, lift: 0.02, th: 0.011 }, true, 900 + i + s * 50);
    }
  }
  return m;
}

// ---------------------------------------------------------------------------
// TOP: hunched torso mass + arms + hands + bandolier, belt and pouch
// ---------------------------------------------------------------------------
const TORSO = [
  { c: [0, 0.69, 0.02], rx: 0.25, rz: 0.19, n: 2.2 },
  { c: [0, 0.8, 0.015], rx: 0.275, rz: 0.215, n: 2.2 },
  { c: [0, 0.96, 0.01], rx: 0.29, rz: 0.228, n: 2.2 },
  { c: [0, 1.13, 0.012], rx: 0.31, rz: 0.235, n: 2.3 },
  { c: [0, 1.28, 0.02], rx: 0.315, rz: 0.225, n: 2.4 },
  { c: [0, 1.39, 0.03], rx: 0.285, rz: 0.2, n: 2.3 },
  { c: [0, 1.47, 0.04], rx: 0.22, rz: 0.165, n: 2.1 },
  { c: [0, 1.53, 0.045], rx: 0.13, rz: 0.11, n: 2 },
  { c: [0, 1.555, 0.045], rx: 0.03, rz: 0.03, n: 2 },
];
const ARM = [
  { c: [0.2, 1.37, 0.02], rx: 0.12, rz: 0.12 },
  { c: [0.29, 1.29, 0.02], rx: 0.135, rz: 0.13 },
  { c: [0.33, 1.15, 0.012], rx: 0.122, rz: 0.12 },
  { c: [0.35, 1.05, 0.005], rx: 0.118, rz: 0.118 },
  { c: [0.37, 0.95, -0.002], rx: 0.128, rz: 0.128 },
  { c: [0.388, 0.875, -0.008], rx: 0.138, rz: 0.138 },
  { c: [0.395, 0.845, -0.01], rx: 0.13, rz: 0.13 },
];

/** Big navy paw hand with 4 crystal claws (right; mirrored). */
function yetiHand(m) {
  const s = 1.8;
  const F = (geo, off = [0, 0, 0], rot = [0, 0, 0]) => geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(handFrame([0, 0, 0]), mat4({ p: off, r: rot })));
  m.add(F(blob(0.043 * s, 0.048 * s, 0.032 * s, { seg: 18, rings: 12, disp: (d) => 1 + 0.12 * Math.max(0, -d.y) }), [0, 0.005, 0]), 'detail', C.paw, { mirror: true });
  for (let i = 0; i < 4; i++) {
    const x = lerp(-0.028, 0.028, i / 3) * s;
    const len = (i === 0 || i === 3 ? 0.032 : 0.038) * s;
    const fk = loft(
      [
        { c: [0, 0, 0], rx: 0.0125 * s, rz: 0.013 * s },
        { c: [0, -len * 0.55, -0.008 * s], rx: 0.012 * s, rz: 0.012 * s },
        { c: [0, -len, -0.02 * s], rx: 0.0105 * s, rz: 0.0105 * s },
      ],
      { seg: 9, steps: 2, caps: [false, 'dome'], front: [0, 0, -1] }
    );
    m.add(F(fk, [x, -0.04 * s, 0.0]), 'detail', C.paw, { mirror: true });
    // faceted crystal claw curling down/forward from the finger tip
    const base = [x, -0.04 * s - len - 0.004, -0.024 * s];
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      pts.push([base[0], base[1] - 0.026 * t - 0.006 * t * t, base[2] - 0.014 * t * t - 0.006 * t]);
    }
    const cg = tube(pts, (t) => lerp(0.0095, 0.0012, Math.pow(t, 0.85)), { seg: 6, samples: 5, caps: [true, true] });
    m.add(F(cg), 'accent', C.claw0, {
      flat: true, mirror: true,
      paint: (c) => ['accent', c.v < 0.22 ? C.clawBase : shade(mix(C.claw0, C.claw1, smooth(0.2, 1, c.v)), 0.92 + 0.16 * hash(c.face >> 1, 4))],
    });
  }
  const th = loft(
    [
      { c: [0, 0, 0], rx: 0.014 * s, rz: 0.014 * s },
      { c: [0.002, -0.02 * s, -0.018 * s], rx: 0.013 * s, rz: 0.013 * s },
      { c: [0.002, -0.034 * s, -0.026 * s], rx: 0.011 * s, rz: 0.011 * s },
    ],
    { seg: 9, steps: 2, caps: [false, 'dome'], front: [0, 0, -1] }
  );
  m.add(F(th, [-0.032 * s, -0.004 * s, -0.014 * s]), 'detail', C.paw, { mirror: true });
  // pale pads on the palm side
  m.add(F(blob(0.026 * s, 0.022 * s, 0.008 * s, { seg: 10, rings: 6 }), [0, -0.01 * s, -0.03 * s]), 'detail', C.pawDark, { mirror: true });
}

export function top_yeti_vest() {
  const m = new Model('top_yeti_vest');
  m.ao = { strength: 0.72, radius: 0.07, rays: 24 };
  const ts = surfaceOf(TORSO);
  const as = surfaceOf(ARM, { byT: true });
  // under-shells (dark so gaps between shingles read as depth)
  m.add(loft(TORSO, { seg: 34, steps: 4, caps: [true, true] }), 'white', C.shell);
  m.add(loft(ARM, { seg: 18, steps: 3, caps: [true, true] }), 'white', C.shell, { mirror: true });

  // bandolier path (rider-left shoulder -> rider-right hip, like the sheet)
  const BAND = (t) => ({ y: lerp(1.43, 0.86, t), a: lerp(-1.35, 0.9, t) });
  const onBand = (p, pad) => {
    for (let i = 0; i <= 24; i++) {
      const b = BAND(i / 24);
      const q = ts.at(b.y, b.a, 0).p;
      if (Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < pad) return true;
    }
    return false;
  };
  const BELT = { y0: 0.835, y1: 0.895 };
  const POUCH = { x: 0, y: 0.81, w: 0.13, h: 0.09 };

  const armCull = (p) => {
    for (const sx of [1, -1]) {
      const q = V3(p.x * sx, p.y, p.z);
      const { d, r } = distToPolyline(ARM, q);
      if (d < r * 0.96) return true;
    }
    return false;
  };
  // --- torso clumps
  furField(m, ts, {
    q0: 1.55, q1: 0.7, dq: 0.066, spacing: 0.054, seed: 3,
    size: (mt) => {
      if (armCull(mt.p)) return null;
      const front = Math.cos(mt.a) > 0;
      if (front && mt.p.y < BELT.y1 + 0.01 && mt.p.y > BELT.y0 - 0.04) return null; // belt band
      if (front && Math.abs(mt.p.x) < POUCH.w + 0.01 && mt.p.y < POUCH.y + POUCH.h && mt.p.y > POUCH.y - POUCH.h - 0.04) return null;
      if (onBand(mt.p, 0.04)) return null;
      const skirt = smooth(0.82, 0.7, mt.q); // long hanging skirt at the hem
      const mound = smooth(1.42, 1.52, mt.q);
      return { len: lerp(0.105, 0.155, Math.max(skirt, mound * 0.6)), wid: lerp(0.058, 0.07, skirt), lift: lerp(0.015, 0.026, skirt), th: 0.012 };
    },
    blue: (mt) => {
      const front = Math.cos(mt.a);
      // nested V chevrons on the chest/belly and on the back
      if (front > 0.2) return chev(mt.q, mt.s, [1.2, 1.06, 0.92], 0.8);
      if (front < -0.2) {
        const sb = (Math.abs(mt.s) - mt.circ / 2); // arc from the back centre
        return chev(mt.q, sb, [1.26, 1.12, 0.98, 0.84], 0.8);
      }
      return false;
    },
  });
  // --- arm clumps (right, mirrored)
  furField(m, as, {
    q0: 0.0, q1: 1.0, dq: 0.105, spacing: 0.056, seed: 5, mirror: true, angOrigin: Math.PI / 2,
    outward: (p) => p.clone().sub(V3(0.33, p.y, 0.01)),
    size: (mt) => {
      if (insideKeys(TORSO, mt.p, 0.97) && mt.q < 0.55) return null;
      const cap = smooth(0.25, 0.05, mt.q);
      const cuff = smooth(0.7, 0.95, mt.q);
      const big = Math.max(cap, cuff);
      return { len: lerp(0.1, 0.17, big), wid: lerp(0.056, 0.072, big), lift: lerp(0.015, 0.028, big), th: 0.012 };
    },
    blue: (mt) => {
      // chevrons around the outer upper arm and forearm
      const y = mt.p.y;
      return chev(y, mt.s, [1.2, 1.07, 0.93], 0.55, 0.033) && Math.abs(mt.s) < 0.3;
    },
  });

  // --- bandolier: 6 cm wide, 1 cm thick bevelled strap pressed into the fur ---
  const bandPts = [];
  for (let i = 0; i <= 20; i++) {
    const b = BAND(i / 20);
    bandPts.push(ts.at(b.y, b.a, 0.03).p.toArray());
  }
  // continue over the shoulder and down the back to the opposite hip
  const backPts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    backPts.push(ts.at(lerp(1.43, 0.86, t), lerp(-1.35, -4.0, t), 0.03).p.toArray());
  }
  m.add(tube(bandPts, 0.03, { seg: 8, samples: 60, rz: 0.006, n: 5, front: [0, 0, -1], caps: [true, true] }), 'detail', C.leather, {
    paint: (c) => (frac(c.v * 14) < 0.06 ? ['detail', C.leatherDark] : null),
  });
  m.add(tube(backPts, 0.03, { seg: 8, samples: 40, rz: 0.006, n: 5, front: [0, 0, 1], caps: [true, true] }), 'detail', C.leather);
  // cartridge pouches + chest buckle + studs along the strap
  const along = (t, out) => { const b = BAND(t); return ts.at(b.y, b.a, out); };
  const spinAt = (t) => {
    const a = along(t - 0.02, 0.04).p, b = along(t + 0.02, 0.04).p;
    const d = b.sub(a);
    return Math.atan2(d.y, Math.hypot(d.x, d.z) * Math.sign(d.x || 1)) + Math.PI / 2;
  };
  for (const t of [0.3, 0.42, 0.54, 0.66]) {
    const q = along(t, 0.048);
    const sp = spinAt(t) - Math.PI / 2;
    m.add(placeOn(box(0.04, 0.05, 0.022, 0.004, 2), q.p, q.n, sp), 'detail', C.leatherDark);
    const lid = along(t, 0.06);
    m.add(placeOn(box(0.044, 0.02, 0.01, 0.003, 2), lid.p.clone().addScaledVector(V3(0, 1, 0), 0.016), lid.n, sp), 'detail', C.leather);
    m.add(placeOn(cyl(0.0045, 0.0045, 0.006, 6).rotateX(Math.PI / 2), lid.p.clone().addScaledVector(V3(0, 1, 0), 0.012).addScaledVector(lid.n, 0.006), lid.n, 0), 'metal', C.brass);
  }
  {
    const q = along(0.15, 0.04);
    m.add(placeOn(box(0.07, 0.07, 0.012, 0.006, 2), q.p, q.n, 0.6), 'metal', C.steel);
    m.add(placeOn(box(0.048, 0.048, 0.014, 0.004, 2), q.p.clone().addScaledVector(q.n, 0.002), q.n, 0.6), 'detail', C.leatherDark);
    for (const t of [0.07, 0.24, 0.8, 0.9]) {
      const r = along(t, 0.037);
      m.add(blob(0.006, 0.006, 0.004, { seg: 8, rings: 5 }), 'metal', C.brass, { at: { p: r.p.toArray() } });
    }
  }
  // --- belt with buckle ---
  const beltPts = [];
  for (let i = 0; i <= 40; i++) beltPts.push(ts.at(0.865, (i / 40) * TAU - Math.PI, 0.03).p.toArray());
  m.add(tube(beltPts, 0.006, { seg: 8, samples: 80, rz: 0.03, n: 5, caps: [false, false], closed: true, front: [0, 1, 0] }), 'detail', C.leatherDark);
  {
    const q = ts.at(0.865, -0.6, 0.038);
    m.add(placeOn(box(0.06, 0.07, 0.01, 0.006, 2), q.p, q.n, 0), 'metal', C.steel);
    m.add(placeOn(box(0.036, 0.046, 0.012, 0.004, 2), q.p.clone().addScaledVector(q.n, 0.002), q.n, 0), 'detail', C.leatherDark);
  }
  // --- belt pouch with rounded flap, stitching, rivets and mountain logo ---
  {
    const front = ts.at(POUCH.y, 0, 0).p;
    const z = front.z - 0.06;
    const cx = 0, cy = POUCH.y;
    m.add(box(0.22, 0.14, 0.06, 0.016, 3), 'detail', C.pouch, { at: { p: [cx, cy, z + 0.015] } });
    // flap: rounded bottom edge, overhangs the front
    const flapPts = [];
    const fw = 0.114, ftop = 0.075, fbot = -0.03;
    flapPts.push([-fw, ftop], [fw, ftop]);
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      flapPts.push([Math.cos(a) * fw * (i === 0 || i === 10 ? 1 : 1), fbot - Math.sin(a) * 0.035 * (0.6 + 0.4 * Math.sin(a))]);
    }
    const flap = extrude(flapPts, 0.012, { bevelT: 0.004, bevelS: 0.004 });
    m.add(flap, 'detail', shade(C.pouch, 0.82), { at: { p: [cx, cy, z - 0.02] } });
    // inset stitch line along the flap edge
    const st = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      st.push([cx + Math.cos(a) * (fw - 0.012), cy + fbot - Math.sin(a) * 0.03 * (0.6 + 0.4 * Math.sin(a)) + 0.012, z - 0.0275]);
    }
    st.unshift([cx + fw - 0.012, cy + ftop - 0.012, z - 0.0275]);
    st.push([cx - fw + 0.012, cy + ftop - 0.012, z - 0.0275]);
    m.add(tube(st, 0.0018, { seg: 4, samples: 50, caps: [false, false] }), 'detail', C.stitch);
    // mountain logo: three cream peaks with snow caps, inside the flap
    const L = (x, y) => [x, y];
    const logo = [L(-0.07, -0.032), L(-0.042, 0.004), L(-0.03, -0.008), L(0.0, 0.042), L(0.028, 0.002), L(0.04, 0.016), L(0.072, -0.032)];
    m.add(extrude(logo, 0.004, { bevelT: 0.0015, bevelS: 0.0015 }), 'primary', C.logo, { at: { p: [cx, cy + 0.012, z - 0.029] } });
    const rock = [L(-0.05, -0.032), L(-0.03, -0.006), L(-0.015, -0.032)];
    m.add(extrude([L(-0.012, -0.032), L(0.0, -0.002), L(0.012, -0.032)], 0.003, { bevel: false }), 'detail', shade(C.pouch, 0.7), { at: { p: [cx, cy + 0.012, z - 0.0325] } });
    m.add(extrude(rock, 0.003, { bevel: false }), 'detail', shade(C.pouch, 0.7), { at: { p: [cx, cy + 0.012, z - 0.0325] } });
    m.add(extrude([L(0.032, -0.032), L(0.044, -0.01), L(0.056, -0.032)], 0.003, { bevel: false }), 'detail', shade(C.pouch, 0.7), { at: { p: [cx, cy + 0.012, z - 0.0325] } });
    for (const [x, y] of [[-0.098, 0.062], [0.098, 0.062], [-0.098, -0.055], [0.098, -0.055]]) {
      m.add(blob(0.0055, 0.0055, 0.004, { seg: 8, rings: 5 }), 'metal', C.brass, { at: { p: [cx + x, cy + y, z - 0.03] } });
    }
  }
  yetiHand(m);
  return m;
}

// ---------------------------------------------------------------------------
// BOTTOM: shaggy bell-bottom leg pillars
// ---------------------------------------------------------------------------
const LEG = [
  { c: [0.105, 0.96, 0.012], rx: 0.15, rz: 0.15 },
  { c: [0.12, 0.8, 0.008], rx: 0.15, rz: 0.155 },
  { c: [0.13, 0.6, 0.0], rx: 0.138, rz: 0.145 },
  { c: [0.138, 0.42, 0.005], rx: 0.135, rz: 0.142 },
  { c: [0.142, 0.26, 0.02], rx: 0.145, rz: 0.155 },
  { c: [0.145, 0.15, 0.035], rx: 0.16, rz: 0.165 },
  { c: [0.145, 0.1, 0.04], rx: 0.165, rz: 0.17 },
];

export function bottom_yeti_fur() {
  const m = new Model('bottom_yeti_fur');
  m.ao = { strength: 0.72, radius: 0.07, rays: 24 };
  // pelvis core (hidden under the top's skirt)
  m.add(loft([
    { c: [0, 0.68, 0.02], rx: 0.12, rz: 0.11 },
    { c: [0, 0.8, 0.012], rx: 0.22, rz: 0.17 },
    { c: [0, 0.97, 0.01], rx: 0.25, rz: 0.19 },
  ], { seg: 28, steps: 3, caps: [true, true] }), 'white', C.shell);
  m.add(loft(LEG, { seg: 20, steps: 3, caps: [true, true] }), 'white', C.shell, { mirror: true });
  const ls = surfaceOf(LEG);
  furField(m, ls, {
    q0: 0.9, q1: 0.13, dq: 0.068, spacing: 0.055, seed: 8, mirror: true, angOrigin: 0.45,
    outward: (p) => p.clone().sub(V3(0.14, p.y, 0.02)),
    size: (mt) => {
      if (mt.p.x < 0.02) return null; // inner side touching the other leg
      const flare = smooth(0.3, 0.14, mt.q);
      return { len: lerp(0.105, 0.165, flare), wid: lerp(0.058, 0.074, flare), lift: lerp(0.015, 0.03, flare), th: 0.012 };
    },
    blue: (mt) => Math.abs(mt.s) < 0.33 && chev(mt.q, mt.s, [0.68, 0.55, 0.4, 0.27], 0.6, 0.033),
  });
  return m;
}

// ---------------------------------------------------------------------------
// FEET: big navy paws with crystal claws under a drape of fur
// ---------------------------------------------------------------------------
export function feet_yeti_paws() {
  const m = new Model('feet_yeti_paws');
  m.ao = { strength: 0.7, radius: 0.06, rays: 24 };
  const x = BODY.legX;
  // paw body: wide, long, flat sole
  const paw = blob(0.1, 0.068, 0.15, { seg: 26, rings: 14, disp: (d) => (d.y < -0.25 ? lerp(1, 0.72, smooth(-0.25, -0.9, d.y)) : 1) * (d.z < -0.3 ? 1.05 : 1) });
  m.add(paw, 'detail', C.paw, { at: { p: [x, 0.058, -0.04] }, mirror: true, paint: (c) => (c.p.y < 0.016 ? ['dark', C.pawDark] : null) });
  // toes + faceted crystal claws (4 front + a dew claw)
  const toes = [-0.066, -0.022, 0.022, 0.066];
  for (let i = 0; i < 4; i++) {
    const tx = x + toes[i];
    const tz = -0.168 + Math.abs(toes[i]) * 0.35;
    m.add(blob(0.03, 0.03, 0.036, { seg: 12, rings: 8 }), 'detail', C.paw, { at: { p: [tx, 0.04, tz] }, mirror: true });
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      pts.push([tx + toes[i] * 0.08 * t, 0.048 - 0.018 * t - 0.022 * t * t, tz - 0.026 - 0.038 * t]);
    }
    m.add(tube(pts, (t) => lerp(0.0128, 0.0015, Math.pow(t, 0.85)), { seg: 6, samples: 5, caps: [true, true] }), 'accent', C.claw0, {
      flat: true, mirror: true,
      paint: (c) => ['accent', c.v < 0.2 ? C.clawBase : shade(mix(C.claw0, C.claw1, smooth(0.15, 1, c.v)), 0.92 + 0.16 * hash(c.face >> 1, 6))],
    });
  }
  {
    const pts = [[x - 0.09, 0.05, -0.08], [x - 0.11, 0.035, -0.1], [x - 0.118, 0.012, -0.112]];
    m.add(tube(pts, (t) => lerp(0.01, 0.0015, t), { seg: 6, samples: 4, caps: [true, true] }), 'accent', C.claw0, { flat: true, mirror: true, paint: (c) => ['accent', c.v < 0.25 ? C.clawBase : C.claw1] });
  }
  // fur drape over the top of the paw (sits just inside the leg's bell flare)
  const CUFF = [
    { c: [x, 0.3, 0.03], rx: 0.11, rz: 0.115 },
    { c: [x, 0.18, 0.03], rx: 0.125, rz: 0.13 },
    { c: [x, 0.09, 0.03], rx: 0.13, rz: 0.14 },
  ];
  m.add(loft(CUFF, { seg: 18, steps: 3, caps: [true, true] }), 'white', C.shell, { mirror: true });
  furField(m, surfaceOf(CUFF), {
    q0: 0.28, q1: 0.12, dq: 0.07, spacing: 0.06, seed: 12, mirror: true,
    outward: (p) => p.clone().sub(V3(x, p.y, 0.03)),
    size: (mt) => ({ len: 0.12, wid: 0.068, lift: 0.024, th: 0.012 }),
    blue: (mt) => false,
  });
  return m;
}
