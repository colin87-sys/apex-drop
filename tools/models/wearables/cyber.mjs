// Set 5 — CYBER-DROID: cat-ear visor helmet, white/cyan mech armour, armoured legs, thruster boots.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoPoint, sleeve, hand, pelvis, leg, shoe, around, headFrontZ, placeOn,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, frac, mix, shade, extrude, armBand, decal, SHAPES,
  surfaceOf, ribbon, patch,
} from './common.mjs';

const C = {
  white: '#eef2f6',
  shell: '#d7dee7',
  black: '#14161b',
  suit: '#23262e',
  cyan: '#2ef0ff',
  cyanDeep: '#16b9c9',
  gold: '#e2b23e',
  visor: '#0b0d12',
};

export function head_cat_cyber() {
  const m = new Model('head_cat_cyber');
  m.add(cyl(0.05, 0.058, 0.14, 16), 'dark', C.suit, { at: { p: [0, 0.0, 0.012] } });
  // Helmet shell
  m.add(blob(0.15, 0.165, 0.16, { seg: 40, rings: 22, disp: (d) => (d.y < -0.3 ? 1 - 0.12 * smooth(-0.3, -0.9, d.y) : 1) }), 'white', C.white, {
    at: { p: [0, 0.19, 0.0] },
    paint: (c) => {
      // glossy black faceplate on the front
      const front = c.n.z < -0.25 && c.p.y > 0.1 && c.p.y < 0.29 && Math.abs(c.p.x) < 0.13;
      if (front) return ['dark', C.visor];
      if (Math.abs(c.p.x) < 0.012 && c.p.y > 0.29) return ['emissive', C.cyan];
      return null;
    },
  });
  // Visor glow: cyan V eyes
  for (const s of [-1, 1]) {
    const y = 0.215;
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const x = s * lerp(0.025, 0.09, t);
      const yy = y - 0.012 + 0.02 * t;
      pts.push([x, yy, -Math.sqrt(Math.max(0, 1 - (x / 0.152) ** 2 - ((yy - 0.19) / 0.167) ** 2)) * 0.162 - 0.004]);
    }
    m.add(tube(pts, 0.007, { seg: 6, samples: 12 }), 'emissive', C.cyan);
  }
  // Chin plate + side vents
  m.add(box(0.12, 0.05, 0.05, 0.02), 'white', C.shell, { at: { p: [0, 0.07, -0.12], r: [0.25, 0, 0] } });
  // Headphone rings with cyan glow
  for (const s of [-1, 1]) {
    m.add(cyl(0.06, 0.06, 0.04, 28), 'dark', C.black, { at: { p: [s * 0.152, 0.2, 0.01], r: [0, 0, Math.PI / 2] } });
    m.add(torus(0.05, 0.009, 8, 30), 'emissive', C.cyan, { at: { p: [s * 0.174, 0.2, 0.01], r: [0, Math.PI / 2, 0] } });
    m.add(cyl(0.032, 0.032, 0.012, 20), 'white', C.white, { at: { p: [s * 0.176, 0.2, 0.01], r: [0, 0, Math.PI / 2] } });
    // Cat ears: white outer shell with glowing inner panel
    const ear = extrude([[-0.05, 0], [0.05, 0], [0.0, 0.12]], 0.03, { bevelT: 0.008, bevelS: 0.008 });
    m.add(ear, 'white', C.white, { at: { p: [s * 0.09, 0.32, 0.01], r: [-0.1, s * 0.25, s * -0.38] } });
    const inner = extrude([[-0.03, 0.012], [0.03, 0.012], [0.0, 0.085]], 0.01, { bevelT: 0.003, bevelS: 0.003 });
    m.add(inner, 'emissive', C.cyan, { at: { p: [s * 0.088, 0.325, -0.012], r: [-0.1, s * 0.25, s * -0.38] } });
  }
  return m;
}

export function top_cyber_mech() {
  const m = new Model('top_cyber_mech');
  const opts = { bulk: 0.95, hemY: 0.78, hemFlare: 0.92, collarR: 0.07, collarH: 0.05, collarY: 1.47, chestFwd: 0.02 };
  // Black under-suit with a narrow waist
  m.add(torso(opts), 'dark', C.suit, { paint: (c) => (Math.abs(c.p.y - 0.95) < 0.012 ? ['emissive', C.cyanDeep] : null) });
  // White chest armour plate (pec) with a glowing chevron
  const chestKeys = [
    { c: [0, 1.04, -0.02], rx: 0.17, rz: 0.125, n: 2.8 },
    { c: [0, 1.15, -0.025], rx: 0.215, rz: 0.148, n: 3 },
    { c: [0, 1.29, -0.02], rx: 0.225, rz: 0.142, n: 3 },
    { c: [0, 1.37, -0.01], rx: 0.18, rz: 0.12, n: 2.6 },
  ];
  const chest = loft(chestKeys, { seg: 48, steps: 5 });
  const cs = surfaceOf(chestKeys);
  m.add(ribbon(cs, { a0: -0.75, a1: 0.75, lo: (a) => 1.12 + Math.abs(a) * 0.16, hi: (a) => 1.155 + Math.abs(a) * 0.16, nu: 60, nv: 1, out: 0.004 }), 'emissive', C.cyan);
  m.add(ribbon(cs, { a0: -0.6, a1: 0.6, lo: (a) => 1.185 + Math.abs(a) * 0.16, hi: (a) => 1.205 + Math.abs(a) * 0.16, nu: 50, nv: 1, out: 0.004 }), 'emissive', C.cyanDeep);
  m.add(chest, 'white', C.white, {
    paint: (c) => {
      const p = c.p;
      if (c.n.z > 0.2) return p.y < 1.2 ? ['dark', C.suit] : null;
      if (Math.abs(p.y - 1.06) < 0.012) return ['dark', C.black];
      return null;
    },
  });
  // Ab plates
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      const tp = torsoPoint(opts, 0.99 - i * 0.065, s * 0.28, 0.004);
      m.add(box(0.07, 0.05, 0.022, 0.01), 'white', C.shell, { at: { p: tp.p.toArray(), r: [0, s * 0.28, 0] } });
    }
  }
  // Pauldrons: big rounded shoulder armour with cyan strip and gold rivet
  for (const s of [-1, 1]) {
    const sp = [s * 0.26, 1.36, 0.0];
    m.add(blob(0.1, 0.075, 0.11, { seg: 28, rings: 14, disp: (d) => (d.y < -0.2 ? 0.6 : 1) }), 'white', C.white, {
      at: { p: sp, r: [0, 0, s * -0.35] },
      paint: (c) => (Math.abs(c.p.z) < 0.012 ? ['emissive', C.cyan] : c.p.y < 1.33 ? ['white', C.shell] : null),
    });
    m.add(cyl(0.016, 0.016, 0.012, 10), 'metal', C.gold, { at: { p: [s * 0.32, 1.4, -0.07], r: [0.8, 0, s * -0.4] } });
  }
  // Arms: black sleeve + white forearm & bicep armour
  m.add(sleeve({ r: 0.062, taper: 0.88 }), 'dark', C.suit, { mirror: true });
  const S = BODY.shoulder, E = BODY.elbow, W = BODY.wrist;
  const seg = (a, b, r0, r1, t0, t1) => {
    const A = a.clone().lerp(b, t0);
    const B = a.clone().lerp(b, t1);
    return loft([{ c: A.toArray(), rx: r0, rz: r0 * 1.05, n: 2.6 }, { c: A.clone().lerp(B, 0.5).toArray(), rx: (r0 + r1) / 2 * 1.06, rz: (r0 + r1) / 2 * 1.1, n: 2.6 }, { c: B.toArray(), rx: r1, rz: r1 * 1.05, n: 2.6 }], { seg: 22, steps: 3 });
  };
  m.add(seg(S, E, 0.074, 0.07, 0.35, 0.8), 'white', C.white, { mirror: true });
  m.add(seg(E, W, 0.072, 0.064, 0.15, 0.85), 'white', C.white, {
    mirror: true,
    paint: (c) => ((c.p.x > 0 ? 1 : -1) * c.n.x > 0.8 ? ['emissive', C.cyan] : null),
  });
  m.add(armBand(0.0, 0.05, 0.05), 'metal', C.gold, { mirror: true });
  // Back thrusters
  for (const s of [-1, 1]) {
    m.add(cyl(0.04, 0.05, 0.18, 18), 'white', C.white, { at: { p: [s * 0.1, 1.2, 0.17], r: [-0.25, 0, s * -0.2] } });
    m.add(cyl(0.032, 0.032, 0.02, 16), 'emissive', C.cyan, { at: { p: [s * 0.115, 1.1, 0.195], r: [-0.25, 0, s * -0.2] } });
  }
  m.add(box(0.2, 0.22, 0.06, 0.02), 'white', C.shell, { at: { p: [0, 1.22, 0.14] } });
  hand(m, { slot: 'dark', color: C.black, style: 'robot', cuff: { r: 0.06, h: 0.03, slot: 'emissive', color: C.cyan } });
  return m;
}

export function bottom_cyber_legs() {
  const m = new Model('bottom_cyber_legs');
  m.add(pelvis({ loose: 0.95 }), 'dark', C.suit, { paint: (c) => (c.p.y > 0.93 ? ['white', C.white] : null) });
  m.add(leg({ loose: 0.88, flare: 0.92 }), 'dark', C.suit, { mirror: true });
  const K = BODY.knee, H = BODY.hip, A = BODY.ankle;
  for (const s of [1]) {
    // Thigh plate
    m.add(
      loft([{ c: [H.x + 0.012, 0.86, -0.02], rx: 0.09, rz: 0.1, n: 2.6 }, { c: [0.122, 0.72, -0.03], rx: 0.096, rz: 0.1, n: 2.6 }, { c: [K.x, 0.6, -0.025], rx: 0.085, rz: 0.092, n: 2.6 }], { seg: 24, steps: 4 }),
      'white',
      C.white,
      { mirror: true, paint: (c) => (c.n.z > 0.35 ? ['dark', C.suit] : Math.abs(c.p.y - 0.72) < 0.01 ? ['emissive', C.cyan] : null) }
    );
    // Knee cap
    m.add(blob(0.05, 0.05, 0.035, { seg: 16, rings: 10 }), 'metal', C.gold, { at: { p: [K.x, K.y, K.z - 0.085] }, mirror: true });
    m.add(cyl(0.02, 0.02, 0.01, 12), 'emissive', C.cyan, { at: { p: [K.x, K.y, K.z - 0.121], r: [Math.PI / 2, 0, 0] }, mirror: true });
    // Shin guard
    m.add(
      loft([{ c: [K.x + 0.004, 0.47, -0.03], rx: 0.08, rz: 0.088, n: 2.8 }, { c: [0.132, 0.36, -0.024], rx: 0.084, rz: 0.09, n: 2.8 }, { c: [A.x, 0.24, -0.012], rx: 0.078, rz: 0.086, n: 2.8 }], { seg: 24, steps: 4 }),
      'white',
      C.white,
      { mirror: true, paint: (c) => (c.n.z > 0.3 ? ['dark', C.suit] : Math.abs(c.p.x - Math.sign(c.p.x) * 0.135) < 0.01 && c.n.z < -0.5 ? ['emissive', C.cyan] : null) }
    );
  }
  m.add(box(0.12, 0.06, 0.03, 0.012), 'white', C.shell, { at: { p: [0, 0.88, -0.145] } });
  m.add(box(0.04, 0.02, 0.012, 0.005), 'emissive', C.cyan, { at: { p: [0, 0.88, -0.162] } });
  return m;
}

export function feet_cyber_thrusters() {
  const m = new Model('feet_cyber_thrusters');
  const sh = shoe({ len: 0.32, width: 0.13, soleH: 0.06, shaftH: 0.27, chunk: 1.15, shaftR: 0.07 });
  m.add(sh.sole, 'dark', C.black, { mirror: true, paint: (c) => (Math.abs(c.n.y) < 0.6 && c.p.y < 0.03 ? ['emissive', C.cyan] : null) });
  m.add(sh.upper, 'white', C.white, { mirror: true, paint: (c) => (c.p.z > sh.zc + 0.06 ? ['dark', C.suit] : null) });
  m.add(sh.shaft, 'white', C.white, { mirror: true, paint: (c) => (c.p.y > 0.23 ? ['metal', C.gold] : Math.abs(c.p.y - 0.15) < 0.01 ? ['emissive', C.cyan] : null) });
  // Ankle thruster pods
  m.add(cyl(0.026, 0.034, 0.08, 14), 'dark', C.black, { at: { p: [BODY.legX + 0.075, 0.13, 0.05], r: [0.2, 0, 0] }, mirror: true });
  m.add(cyl(0.022, 0.022, 0.01, 12), 'emissive', C.cyan, { at: { p: [BODY.legX + 0.075, 0.09, 0.058] }, mirror: true });
  return m;
}
