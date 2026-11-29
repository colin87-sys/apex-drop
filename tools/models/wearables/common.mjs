// Shared anatomy + garment builders for the modular wearables.
//
// Seams (all pieces are authored around the same static A-pose mannequin):
//   head   : local origin = neck mount (world Y 1.44); head centre ~ +0.17
//   top    : hem ~0.74 .. collar ~1.48, includes sleeves and hands
//   bottom : waist ~0.96 .. ankle ~0.2, legs centred at x = +/-0.135 at the ankle
//   feet   : ground 0 .. shaft top ~0.28, toes toward -Z
// Characters face -Z; +X is the rider's right.

import {
  THREE, V3, TAU, Model, loft, blob, box, cyl, rod, tube, torus, sphere, lathe, extrude,
  xf, mat4, col, mix, shade, tri, frac, hash, smooth, clamp, lerp, gridSurface, orientOutward, cone, surfaceOf, ribbon, patch,
} from '../lib/kit.mjs';

export {
  THREE, V3, TAU, Model, loft, blob, box, cyl, rod, tube, torus, sphere, lathe, extrude,
  xf, mat4, col, mix, shade, tri, frac, hash, smooth, clamp, lerp, gridSurface, orientOutward, cone, surfaceOf, ribbon, patch,
};

export const HEAD_MOUNT_Y = 1.44;

// ---------------------------------------------------------------------------
// Mannequin
// ---------------------------------------------------------------------------
export const BODY = {
  legX: 0.135,
  shoulder: V3(0.2, 1.335, 0.0),
  elbow: V3(0.315, 1.075, 0.015),
  wrist: V3(0.385, 0.865, -0.005),
  hand: V3(0.405, 0.79, -0.015),
  hip: V3(0.1, 0.92, 0),
  knee: V3(0.125, 0.53, -0.01),
  ankle: V3(0.135, 0.2, 0.02),
};

/** Angle around the torso, 0 = front (-Z), +PI/2 = rider's right (+X). */
export const around = (p) => Math.atan2(p.x, -p.z);

// ---------------------------------------------------------------------------
// Torso
// ---------------------------------------------------------------------------
/**
 * Jacket / shirt torso shell from the hem up to the collar.
 * bulk scales width/depth; hemY / hemFlare shape the bottom; collar: neck height and radius.
 */
export function torsoKeys({
  bulk = 1,
  depth = 1,
  hemY = 0.74,
  hemFlare = 1.04,
  chestFwd = 0.012,
  collarY = 1.47,
  collarR = 0.088,
  collarH = 0.05,
  shoulderDrop = 0,
} = {}) {
  const b = bulk;
  const d = depth;
  return [
    { c: [0, hemY, 0.004], rx: 0.205 * b * hemFlare, rz: 0.145 * b * d * hemFlare, n: 2.3 },
    { c: [0, hemY + 0.06, 0.004], rx: 0.2 * b, rz: 0.142 * b * d, n: 2.3 },
    { c: [0, 0.96, 0.004], rx: 0.19 * b, rz: 0.136 * b * d, n: 2.3 },
    { c: [0, 1.13, 0.004], rx: 0.212 * b, rz: 0.148 * b * d, n: 2.4, oz: -chestFwd },
    { c: [0, 1.27, 0.006], rx: 0.222 * b, rz: 0.14 * b * d, n: 2.7, oz: -chestFwd * 0.5 },
    { c: [0, 1.355 - shoulderDrop, 0.008], rx: 0.19 * b, rz: 0.122 * b * d, n: 2.5 },
    { c: [0, 1.42, 0.012], rx: Math.max(collarR + 0.02, 0.115 * b), rz: Math.max(collarR + 0.015, 0.1 * b * d), n: 2.1 },
    { c: [0, collarY - collarH * 0.4, 0.014], rx: collarR + 0.004, rz: collarR, n: 2 },
    { c: [0, collarY, 0.014], rx: collarR, rz: collarR * 0.96, n: 2 },
  ];
}

export function torso(opts = {}) {
  return loft(torsoKeys(opts), { seg: opts.seg ?? 60, steps: opts.steps ?? 8, caps: [true, true], disp: opts.disp });
}

/** Approximate point + outward normal on the torso surface at height y and angle ang (0 = front). */
export function torsoPoint(opts, y, ang, out = 0) {
  const keys = torsoKeys(opts);
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].c[1] < y) i++;
  const k0 = keys[i];
  const k1 = keys[i + 1];
  const t = clamp((y - k0.c[1]) / (k1.c[1] - k0.c[1]), 0, 1);
  const rx = lerp(k0.rx, k1.rx, t);
  const rz = lerp(k0.rz, k1.rz, t);
  const cz = lerp(k0.c[2] + (k0.oz || 0), k1.c[2] + (k1.oz || 0), t);
  const x = Math.sin(ang) * rx;
  const z = cz - Math.cos(ang) * rz;
  const n = V3(Math.sin(ang) / rx, 0, -Math.cos(ang) / rz).normalize();
  return { p: V3(x, y, z).addScaledVector(n, out), n };
}

/** Place a geometry built facing +Z so that it sits on point p facing along normal n. */
export function placeOn(geo, p, n, spin = 0, up = [0, 1, 0]) {
  const N = n.clone().normalize();
  const m = new THREE.Matrix4().lookAt(V3(0, 0, 0), N, V3(...up));
  // lookAt points -Z at the target for cameras; for objects we want +Z along N
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  const flip = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, spin));
  q.multiply(flip);
  geo.applyMatrix4(new THREE.Matrix4().compose(p, q, V3(1, 1, 1)));
  return geo;
}

/** Flat extruded graphic (2D points in metres) stuck onto a surface. */
export function decal(m, pts, { p, n, spin = 0, depth = 0.008, slot = 'white', color = '#ffffff', mirror = false, paint, scale = 1 }) {
  const g = extrude(pts.map(([x, y]) => [x * scale, y * scale]), depth, { bevelT: depth * 0.3, bevelS: depth * 0.3 });
  placeOn(g, p, n, spin);
  m.add(g, slot, color, { mirror, paint });
}

export const SHAPES = {
  bolt: [[0.02, 0.5], [0.3, 0.5], [0.08, 0.1], [0.32, 0.12], [-0.18, -0.52], [-0.02, -0.06], [-0.24, -0.06]],
  chevron: [[-0.5, 0.15], [0, -0.25], [0.5, 0.15], [0.5, 0.42], [0, 0.02], [-0.5, 0.42]],
  mountain: [[-0.5, -0.3], [-0.22, 0.12], [-0.1, 0.0], [0.08, 0.32], [0.5, -0.3]],
};

// ---------------------------------------------------------------------------
// Arms
// ---------------------------------------------------------------------------
/**
 * Right sleeve from inside the shoulder to the wrist (mirror for the left).
 * r: base radius, taper: wrist radius factor, cuff: extra flare at the wrist,
 * puff: bulge at the elbow (puffer/fleece), ext: extend past the wrist.
 */
export function sleeve(opts = {}) {
  const { seg = 22, steps = 5, disp } = opts;
  return loft(sleeveKeys(opts), { seg, steps, caps: [true, true], disp, front: [0, 0, -1] });
}

export function sleeveKeys({ r = 0.075, taper = 0.85, cuff = 1, puff = 0, ext = 0, endAt = 1 } = {}) {
  const S = BODY.shoulder;
  const E = BODY.elbow;
  const W = BODY.wrist.clone().add(BODY.wrist.clone().sub(E).normalize().multiplyScalar(ext));
  const k = [
    { c: [S.x - 0.035, S.y + 0.015, S.z + 0.004], rx: r * 1.08, rz: r * 1.08 },
    { c: [lerp(S.x, E.x, 0.35) + 0.008, lerp(S.y, E.y, 0.35), lerp(S.z, E.z, 0.35)], rx: r * (1.02 + puff * 0.3), rz: r * (1.02 + puff * 0.3) },
    { c: [E.x, E.y, E.z], rx: r * (0.95 + puff * 0.15), rz: r * (0.96 + puff * 0.1) },
    { c: [lerp(E.x, W.x, 0.55), lerp(E.y, W.y, 0.55), lerp(E.z, W.z, 0.55)], rx: r * lerp(0.95, taper, 0.55) * (1 + puff * 0.25), rz: r * lerp(0.95, taper, 0.55) * (1 + puff * 0.25) },
    { c: [W.x, W.y, W.z], rx: r * taper * cuff, rz: r * taper * cuff },
  ];
  if (endAt < 1) k.length = Math.max(3, Math.round(k.length * endAt));
  return k;
}

/** Surface evaluators for graphics ribbons. */
export const torsoSurface = (opts = {}) => surfaceOf(torsoKeys(opts));
export const sleeveSurface = (opts = {}) => surfaceOf(sleeveKeys(opts), { byT: true });
export const legSurface = (opts = {}) => surfaceOf(legKeys(opts));

/** Ring/band around the arm at parameter t along the forearm (0 elbow .. 1 wrist). */
export function armBand(t, r, h = 0.03, seg = 20) {
  const E = BODY.elbow;
  const W = BODY.wrist;
  const c = E.clone().lerp(W, t);
  const dir = W.clone().sub(E).normalize();
  const g = cyl(r, r, h, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir);
  g.applyMatrix4(new THREE.Matrix4().compose(c, q, V3(1, 1, 1)));
  return g;
}

/** Frame aligned with the forearm at the hand, for placing hand parts. */
export function handFrame(offset = [0, 0, 0], extraRot = [0, 0, 0]) {
  const dir = BODY.wrist.clone().sub(BODY.elbow).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, -1, 0), dir);
  const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(...extraRot));
  q.multiply(e);
  const p = BODY.hand.clone().add(V3(...offset));
  return new THREE.Matrix4().compose(p, q, V3(1, 1, 1));
}

/** Gloved / bare hand (right). style: 'glove' | 'mitt' | 'bare' | 'claw' | 'robot'. */
export function hand(m, { slot = 'dark', color = '#1b1d22', style = 'glove', cuff = null, scale = 1, nails = null } = {}) {
  const s = scale;
  const F = (geo, off = [0, 0, 0], rot = [0, 0, 0]) => geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(handFrame([0, 0, 0]), mat4({ p: off, r: rot })));
  // palm (local: -Y along fingers, -Z = palm front, +X = outward)
  const palm = blob(0.043 * s, 0.05 * s, 0.03 * s, { seg: 16, rings: 10, disp: (d) => 1 + 0.12 * Math.max(0, -d.y) });
  m.add(F(palm, [0, 0.0, 0]), slot, color, { mirror: true });
  if (style === 'mitt') {
    m.add(F(blob(0.042 * s, 0.045 * s, 0.03 * s, { seg: 14, rings: 8 }), [0.002, -0.05 * s, -0.004]), slot, color, { mirror: true });
  } else if (style === 'robot') {
    for (let i = 0; i < 4; i++) {
      const x = lerp(-0.026, 0.026, i / 3) * s;
      m.add(F(box(0.014 * s, 0.05 * s, 0.018 * s, 0.005), [x, -0.065 * s, -0.004], [0.2, 0, 0]), slot, color, { mirror: true });
    }
  } else {
    // four fingers, slightly curled toward the palm
    for (let i = 0; i < 4; i++) {
      const x = lerp(-0.027, 0.027, i / 3) * s;
      const len = (i === 0 || i === 3 ? 0.04 : 0.048) * s;
      const f = loft(
        [
          { c: [0, 0, 0], rx: 0.0115 * s, rz: 0.012 * s },
          { c: [0, -len * 0.55, -0.006 * s], rx: 0.011 * s, rz: 0.011 * s },
          { c: [0, -len, -0.016 * s], rx: 0.0095 * s, rz: 0.0095 * s },
        ],
        { seg: 8, steps: 2, caps: [false, 'dome'], front: [0, 0, -1] }
      );
      m.add(F(f, [x, -0.045 * s, 0.0]), slot, color, { mirror: true });
      if (style === 'claw' && nails) {
        const c = cone(0.009 * s, 0.035 * s, 6);
        m.add(F(c, [x, -0.045 * s - len - 0.012 * s, -0.018 * s], [Math.PI + 0.4, 0, 0]), nails[0], nails[1], { mirror: true });
      }
    }
  }
  // thumb toward the front
  const th = loft(
    [
      { c: [0, 0, 0], rx: 0.013 * s, rz: 0.013 * s },
      { c: [0.002, -0.02 * s, -0.018 * s], rx: 0.012 * s, rz: 0.012 * s },
      { c: [0.002, -0.036 * s, -0.026 * s], rx: 0.01 * s, rz: 0.01 * s },
    ],
    { seg: 8, steps: 2, caps: [false, 'dome'], front: [0, 0, -1] }
  );
  m.add(F(th, [-0.03 * s, -0.005 * s, -0.012 * s]), slot, color, { mirror: true });
  if (cuff) {
    const g = armBand(0.97, cuff.r ?? 0.05, cuff.h ?? 0.04, 18);
    m.add(g, cuff.slot ?? slot, cuff.color ?? color, { mirror: true });
  }
}

// ---------------------------------------------------------------------------
// Legs / pants
// ---------------------------------------------------------------------------
/** Pelvis block from the waistband down into the crotch. */
export function pelvis({ loose = 1, waistY = 0.97, seg = 36, disp } = {}) {
  const l = loose;
  return loft(
    [
      { c: [0, 0.7, 0.012], rx: 0.1 * l, rz: 0.09 * l, n: 2.2 },
      { c: [0, 0.78, 0.008], rx: 0.17 * l, rz: 0.125 * l, n: 2.3 },
      { c: [0, 0.88, 0.004], rx: 0.198 * l, rz: 0.138 * l, n: 2.4 },
      { c: [0, waistY, 0.004], rx: 0.192 * l, rz: 0.134 * l, n: 2.4 },
    ],
    { seg, steps: 5, caps: [true, true], disp }
  );
}

/** Right pant leg from hip to ankle. loose widens, flare widens the hem, bunch adds ankle folds. */
export function leg(opts = {}) {
  const { seg = 26, steps = 6, disp } = opts;
  return loft(legKeys(opts), { seg, steps, caps: [true, true], disp, front: [0, 0, -1] });
}

export function legKeys({ loose = 1, flare = 1, hemY = 0.2, knee = 1 } = {}) {
  const l = loose;
  const keys = [
    { c: [0.098, 0.95, 0.004], rx: 0.11 * l, rz: 0.122 * l },
    { c: [0.112, 0.8, 0.0], rx: 0.106 * l, rz: 0.112 * l },
    { c: [0.122, 0.62, -0.004], rx: 0.094 * l, rz: 0.098 * l },
    { c: [0.127, 0.5, -0.01], rx: 0.088 * l * knee, rz: 0.094 * l * knee },
    { c: [0.131, 0.36, -0.002], rx: 0.084 * l, rz: 0.088 * l },
    { c: [0.135, hemY + 0.05, 0.012], rx: 0.084 * l * flare, rz: 0.088 * l * flare },
    { c: [0.135, hemY, 0.018], rx: 0.086 * l * flare, rz: 0.09 * l * flare },
  ];
  return keys;
}

/** Zig-zag ribbon helper: band centred on q0 (+/- half) with triangular teeth of amplitude amp, period in radians. */
export function zigRibbon(m, surf, { q0, half = 0.03, amp = 0.03, period = 0.5, a0 = -Math.PI, a1 = Math.PI, phase = 0, out = 0.005, slot = 'white', color = '#ffffff', mirror = false, nu = 200, sharpTop = true, sharpBottom = true }) {
  const z = (a) => amp * (tri(a + phase, period) * 2 - 1);
  const g = ribbon(surf, {
    a0,
    a1,
    nu,
    out,
    lo: (a) => q0 - half + (sharpBottom ? z(a) : 0),
    hi: (a) => q0 + half + (sharpTop ? z(a) : 0),
  });
  m.add(g, slot, color, { mirror });
}

// ---------------------------------------------------------------------------
// Feet
// ---------------------------------------------------------------------------
/**
 * Right shoe pieces. Returns { sole, upper, shaft, toe } geometries (mirror for the left).
 * len/width: footprint, soleH: sole thickness, shaftH: top of the ankle shaft, chunk: overall puffiness.
 */
export function shoe({ len = 0.31, width = 0.115, soleH = 0.04, shaftH = 0.27, chunk = 1, toeUp = 0.012, shaftR = 0.068, seg = 22 } = {}) {
  const x = BODY.legX;
  const zc = -0.035;
  const z0 = zc - len * 0.6; // toe
  const z1 = zc + len * 0.4; // heel
  const sole = loft(
    [
      { c: [x, soleH * 0.5, z1 + 0.002], rx: width * 0.36, rz: soleH * 0.5, n: 3 },
      { c: [x, soleH * 0.5, z1 - 0.02], rx: width * 0.5, rz: soleH * 0.5, n: 4 },
      { c: [x, soleH * 0.5, zc + 0.03], rx: width * 0.46, rz: soleH * 0.5, n: 4 },
      { c: [x, soleH * 0.5, zc - 0.07], rx: width * 0.52, rz: soleH * 0.5, n: 4 },
      { c: [x, soleH * 0.5 + toeUp * 0.4, z0 + 0.03], rx: width * 0.47, rz: soleH * 0.5, n: 4 },
      { c: [x, soleH * 0.5 + toeUp, z0 + 0.002], rx: width * 0.3, rz: soleH * 0.45, n: 3 },
    ],
    { seg, steps: 4, front: [0, 1, 0], caps: [true, true] }
  );
  const upper = loft(
    [
      { c: [x, soleH + 0.03 * chunk, z1 - 0.01], rx: width * 0.42 * chunk, rz: 0.032 * chunk, n: 2.4 },
      { c: [x, soleH + 0.04 * chunk, zc + 0.03], rx: width * 0.46 * chunk, rz: 0.048 * chunk, n: 2.4 },
      { c: [x, soleH + 0.032 * chunk, zc - 0.07], rx: width * 0.48 * chunk, rz: 0.042 * chunk, n: 2.4 },
      { c: [x, soleH + 0.022 * chunk + toeUp * 0.6, z0 + 0.035], rx: width * 0.42 * chunk, rz: 0.03 * chunk, n: 2.2 },
      { c: [x, soleH + 0.012 + toeUp, z0 + 0.008], rx: width * 0.26 * chunk, rz: 0.018 * chunk, n: 2 },
    ],
    { seg, steps: 4, front: [0, 1, 0], caps: [true, true] }
  );
  const shaft = loft(
    [
      { c: [x, soleH + 0.01, zc + 0.065], rx: shaftR * 1.0 * chunk, rz: shaftR * 1.1 * chunk },
      { c: [x, (soleH + shaftH) * 0.5, zc + 0.06], rx: shaftR * 0.96 * chunk, rz: shaftR * 1.02 * chunk },
      { c: [x, shaftH, zc + 0.066], rx: shaftR * 1.02 * chunk, rz: shaftR * 1.06 * chunk },
    ],
    { seg, steps: 4, caps: [true, true], front: [0, 0, -1] }
  );
  return { sole, upper, shaft, toeZ: z0, heelZ: z1, zc };
}

// ---------------------------------------------------------------------------
// Heads
// ---------------------------------------------------------------------------
export const HEAD = { c: V3(0, 0.19, -0.008), rx: 0.134, ry: 0.15, rz: 0.142 };

/** Skin neck + head with a slight jaw taper. Local space (origin at the neck mount). */
export function headBase(m, { skin = '#e9b590', slot = 'detail', neck = true, scale = 1 } = {}) {
  if (neck) m.add(cyl(0.056, 0.06, 0.16, 18), slot, skin, { at: { p: [0, 0.0, 0.012] } });
  const g = blob(HEAD.rx * scale, HEAD.ry * scale, HEAD.rz * scale, {
    seg: 30,
    rings: 20,
    disp: (d) => {
      const jaw = d.y < -0.1 ? 1 - 0.18 * smooth(-0.1, -0.9, d.y) * (0.6 + 0.4 * Math.abs(d.x)) : 1;
      const back = d.z > 0.3 ? 1 + 0.04 * d.z : 1;
      return jaw * back;
    },
  });
  m.add(g, slot, skin, { at: { p: HEAD.c.toArray() } });
}

/** Z of the head's front surface at local height y and sideways offset x. */
export function headFrontZ(y, x = 0) {
  const dy = (y - HEAD.c.y) / HEAD.ry;
  const dx = x / HEAD.rx;
  const k = Math.max(0, 1 - dy * dy - dx * dx);
  const jaw = dy < -0.1 ? 1 - 0.18 * smooth(-0.1, -0.9, dy) * (0.6 + 0.4 * Math.abs(dx)) : 1;
  return HEAD.c.z - HEAD.rz * Math.sqrt(k) * jaw;
}

/** Simple stylised face: eyes, brows, nose, mouth. Positions on the head front. */
export function face(m, { skin = '#e9b590', eye = '#1d1b20', brow = '#2a1c16', mouth = '#9a4b45', eyesY = HEAD.c.y + 0.005, smile = true, noEyes = false, lashes = false } = {}) {
  if (!noEyes) {
    for (const s of [-1, 1]) {
      const x = s * 0.048;
      const z = headFrontZ(eyesY, x);
      m.add(blob(0.017, 0.022, 0.009, { seg: 10, rings: 6 }), 'detail', eye, { at: { p: [x, eyesY, z + 0.003], r: [0, s * 0.35, 0] } });
      m.add(sphere(0.0055, 6, 4), 'white', '#ffffff', { at: { p: [x + 0.006, eyesY + 0.008, z - 0.005] } });
      m.add(box(0.038, 0.009, 0.01, 0.003), 'detail', brow, { at: { p: [x, eyesY + 0.04, headFrontZ(eyesY + 0.04, x) + 0.002], r: [0, s * 0.35, s * -0.12] } });
      if (lashes) m.add(box(0.03, 0.006, 0.008, 0.002), 'detail', eye, { at: { p: [x + s * 0.006, eyesY + 0.02, z + 0.0], r: [0, s * 0.35, s * 0.25] } });
    }
  }
  const ny = HEAD.c.y - 0.03;
  m.add(blob(0.015, 0.022, 0.016, { seg: 10, rings: 6 }), 'detail', shade(skin, 0.93), { at: { p: [0, ny, headFrontZ(ny) + 0.004] } });
  if (mouth) {
    const my = HEAD.c.y - 0.078;
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6 - 0.5;
      const x = t * 0.054;
      const y = my + (smile ? t * t * 0.06 : 0);
      pts.push([x, y, headFrontZ(y, x) + 0.002]);
    }
    m.add(tube(pts, 0.0045, { seg: 5, samples: 10 }), 'detail', mouth);
  }
}

/** Ski goggles wrapping the head front. y: height of the lens centre (local head space). */
export function goggles(m, { y = 0.2, lens = '#ff7a1a', lensSlot = 'accent', frame = '#16181c', strap = '#16181c', strapSlot = 'dark', span = 1.2, h = 0.075, back = true, push = 0.008, frameSlot = 'dark' } = {}) {
  const Rx = HEAD.rx + push;
  const Rz = HEAD.rz + push;
  const cz = HEAD.c.z;
  const path = (k, a0, a1, n = 16) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = lerp(a0, a1, i / n);
      pts.push([Math.sin(a) * (Rx + k), y, cz - Math.cos(a) * (Rz + k)]);
    }
    return pts;
  };
  const hProf = (t) => h * 0.5 * (0.72 + 0.28 * Math.pow(Math.sin(t * Math.PI), 0.5));
  // frame (chunky, flat against the face)
  m.add(tube(path(0.008, -span, span), hProf, { seg: 14, samples: 30, rz: 0.017, n: 3.4, front: [0, 0, -1] }), frameSlot, frame);
  // mirrored lens bulging forward, lighter toward the top
  m.add(
    tube(path(0.022, -span * 0.86, span * 0.86), (t) => hProf(t) * 0.78, { seg: 14, samples: 28, rz: 0.01, n: 2.6, front: [0, 0, -1] }),
    lensSlot,
    lens,
    { paint: (c) => (c.p.y > y + h * 0.14 ? [lensSlot, mix(lens, '#ffd27a', 0.25)] : c.p.y < y - h * 0.18 ? [lensSlot, shade(lens, 0.72)] : null) }
  );
  if (back) {
    m.add(tube(path(0.0, span * 0.97, TAU - span * 0.97, 22), 0.02, { seg: 6, samples: 36, rz: 0.005, n: 4 }), strapSlot, strap);
  }
}

/** Torus-like band around the head (hat brim, helmet trim...). */
export function headRing(m, { y, r, tube: tr = 0.012, slot, color, cz = HEAD.c.z, sx = 1 }) {
  const g = torus(r, tr, 8, 36);
  m.add(g, slot, color, { at: { p: [0, y, cz], r: [Math.PI / 2, 0, 0], s: [sx, 1, 1] } });
}

// ---------------------------------------------------------------------------
// Pattern helpers (for paint callbacks)
// ---------------------------------------------------------------------------
/** Is the point inside a jagged zigzag band centred on height y0 (amp/period in metres along the surface)? */
export function zigBand(p, y0, amp, period, half, along = null) {
  const s = along ?? around(p) * 0.2;
  const yy = y0 + amp * (tri(s, period) * 2 - 1);
  return Math.abs(p.y - yy) < half;
}
/** Height of a mountain-range silhouette at horizontal coordinate s. */
export function ridge(s, base, amp, period = 0.12, seed = 1) {
  const k = Math.floor(s / period);
  const h = 0.55 + 0.45 * hash(k, seed);
  return base + amp * h * tri(s, period);
}

/** Layered fur displacement for lofts: rows of downward-pointing shaggy tufts. */
export function furDisp({ rows = 8, spikes = 9, amp = 0.22, seed = 1, up = true } = {}) {
  return (th, v) => {
    const vv = up ? 1 - v : v;
    const col = Math.floor(((th / TAU) * spikes + hash(Math.floor(vv * rows), seed) * 0.5) % spikes);
    const jitter = hash(col, Math.floor(vv * rows), seed) * 0.35;
    const r = frac(vv * rows + jitter);
    const tip = tri((th / TAU) * spikes + jitter, 1);
    return 1 + amp * Math.pow(r, 2.6) * (0.2 + 0.8 * Math.pow(tip, 1.5));
  };
}

/** Puffer quilting: horizontal channels along v. */
export function quiltDisp({ rows = 7, amp = 0.07, vert = 0 } = {}) {
  return (th, v) => {
    const a = Math.pow(Math.abs(Math.sin(Math.PI * v * rows)), 0.55);
    const b = vert ? Math.pow(Math.abs(Math.sin((th / TAU) * vert * Math.PI)), 0.4) : 1;
    return 1 + amp * (a * (0.75 + 0.25 * b) - 0.5);
  };
}

/** Gentle fabric folds. */
export function foldDisp({ amp = 0.02, freq = 6, along = 3 } = {}) {
  return (th, v) => 1 + amp * Math.sin(th * freq + v * along * TAU) * Math.sin(v * Math.PI * 2 + th);
}

/** Strap running over a surface: a flattened tube through points. */
export function strap(m, pts, { w = 0.028, t = 0.008, slot = 'dark', color = '#1a1c20', mirror = false, samples } = {}) {
  m.add(tube(pts, t, { seg: 6, rz: w, samples: samples ?? pts.length * 6, n: 4 }), slot, color, { mirror });
}

/** Diagonal / cross-body strap around the torso at given heights (front of the chest to the back). */
export function sash(m, { y0 = 1.32, y1 = 0.92, x0 = 0.16, x1 = -0.2, bulk = 1.05, w = 0.026, slot = 'dark', color = '#1a1c20', t = 0.008 } = {}) {
  const pts = [];
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const tt = (Math.sin(a - Math.PI / 2) + 1) / 2; // 0 at start -> 1 halfway -> 0
    const y = lerp(y0, y1, tt);
    const k = 0.5 - 0.5 * Math.cos(a);
    const rx = 0.205 * bulk + 0.02;
    const rz = 0.15 * bulk + 0.02;
    const ang = Math.atan2(lerp(x0, x1, k), 1) + a;
    pts.push([Math.sin(ang) * rx, y, -Math.cos(ang) * rz]);
  }
  m.add(tube(pts, t, { seg: 6, rz: w, samples: 64, n: 4, closed: true, caps: [false, false] }), slot, color);
}
