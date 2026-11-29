// Set 2 — STREET SHREDDER: cat-ear beanie, pink fleece hoodie, purple cargos, chunky kicks.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoPoint, sleeve, hand, pelvis, leg, shoe, headBase, face, goggles, around, headFrontZ,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, mix, shade, strap, armBand, foldDisp, decal, SHAPES, extrude,
} from './common.mjs';

const C = {
  pink: '#ec5a9a',
  pinkDeep: '#c23d7c',
  pinkSoft: '#f59ac0',
  cream: '#f4e9d8',
  purple: '#4a2a6e',
  purpleDeep: '#33194f',
  violet: '#7b46b0',
  black: '#1b1b20',
  skin: '#f0c19e',
  hair: '#c93a78',
  orange: '#ff8a1c',
};

const fleece = (amp = 0.018) => (th, v) => 1 + amp * (hash(Math.floor(th * 9), Math.floor(v * 40)) - 0.5) + 0.012 * Math.sin(th * 5 + v * 17);

export function head_bear_beanie() {
  const m = new Model('head_bear_beanie');
  headBase(m, { skin: C.skin });
  face(m, { skin: C.skin, noEyes: true, smile: true, mouth: '#b4535e' });
  // Pink bob hair under the beanie
  m.add(
    blob(0.152, 0.13, 0.15, { seg: 26, rings: 14, disp: (d) => (d.z < -0.35 && d.y < 0.5 ? 0.0 : 1) * (1 + 0.05 * Math.sin(Math.atan2(d.x, d.z) * 14)) }),
    'detail',
    C.hair,
    { at: { p: [0, 0.165, HEAD.c.z + 0.02] }, paint: (c) => (c.p.y < 0.07 ? ['detail', shade(C.hair, 0.8)] : null) }
  );
  for (const s of [-1, 1]) {
    // fringe locks on the cheeks
    m.add(blob(0.03, 0.075, 0.03, { seg: 10, rings: 8 }), 'detail', C.hair, { at: { p: [s * 0.125, 0.15, HEAD.c.z - 0.06], r: [0.1, 0, s * 0.12] } });
  }
  // Knit beanie: ribbed dome + folded cuff
  const ribs = (d) => 1 + 0.025 * Math.pow(Math.abs(Math.sin(Math.atan2(d.x, d.z) * 18)), 0.6);
  m.add(blob(0.148, 0.135, 0.156, { seg: 40, rings: 16, disp: (d) => (d.y < -0.05 ? 0.9 : 1) * ribs(d) }), 'white', C.cream, {
    at: { p: [0, 0.255, HEAD.c.z + 0.008] },
  });
  m.add(torus(0.148, 0.03, 10, 44), 'white', C.cream, { at: { p: [0, 0.255, HEAD.c.z + 0.008], r: [Math.PI / 2 + 0.08, 0, 0], s: [1, 1.05, 1] } });
  // Cat ears: cream outside, pink inside
  for (const s of [-1, 1]) {
    const ear = extrude([[-0.055, 0], [0.045, 0], [-0.025, 0.1]], 0.03, { bevelT: 0.012, bevelS: 0.012 });
    m.add(ear, 'white', C.cream, { at: { p: [s * 0.085, 0.36, HEAD.c.z + 0.01], r: [-0.15, 0, s * -0.32], s: [s, 1, 1] } });
    const inner = extrude([[-0.035, 0.01], [0.025, 0.01], [-0.017, 0.075]], 0.012, { bevelT: 0.004, bevelS: 0.004 });
    m.add(inner, 'primary', C.pink, { at: { p: [s * 0.085, 0.365, HEAD.c.z - 0.012], r: [-0.15, 0, s * -0.32], s: [s, 1, 1] } });
  }
  // Embroidered cat face on the beanie front
  const fy = 0.33;
  for (const s of [-1, 1]) {
    m.add(blob(0.012, 0.016, 0.006, { seg: 8, rings: 6 }), 'dark', C.black, { at: { p: [s * 0.04, fy + 0.012, headFrontZ(0.2) - 0.04] , r: [-0.5, 0, 0] } });
    for (const k of [-1, 1]) m.add(box(0.04, 0.004, 0.004, 0.0015), 'dark', C.black, { at: { p: [s * 0.075, fy - 0.012 + k * 0.008, headFrontZ(0.2) - 0.025], r: [-0.5, s * 0.5, s * k * 0.15] } });
  }
  m.add(blob(0.012, 0.009, 0.006, { seg: 8, rings: 6 }), 'primary', C.pink, { at: { p: [0, fy - 0.008, headFrontZ(0.2) - 0.043], r: [-0.5, 0, 0] } });
  // Orange goggles on the eyes
  goggles(m, { y: 0.2, lens: C.orange, frame: C.black, strap: C.pinkDeep, strapSlot: 'primary' });
  return m;
}

export function top_street_hoodie() {
  const m = new Model('top_street_hoodie');
  const opts = { bulk: 1.2, hemFlare: 1.02, collarR: 0.1, collarH: 0.04, collarY: 1.46, chestFwd: 0.02 };
  m.add(torso({ ...opts, disp: fleece(0.02) }), 'primary', C.pink, {
    paint: (c) => (c.p.y < 0.8 ? ['primary', C.pinkDeep] : null),
  });
  // Oversized puffy sleeves with rib cuffs
  m.add(sleeve({ r: 0.088, taper: 0.9, cuff: 0.92, puff: 0.35, ext: 0.01, disp: fleece(0.025) }), 'primary', C.pink, {
    mirror: true,
    paint: (c) => ((1.33 - c.p.y) / 0.47 > 0.9 ? ['primary', C.pinkDeep] : null),
  });
  // Big hood bunched at the back
  m.add(
    blob(0.17, 0.11, 0.11, { seg: 28, rings: 14, disp: (d) => 1 + 0.06 * Math.sin(d.x * 8) + 0.04 * (d.y > 0 ? 1 : 0) }),
    'primary',
    C.pink,
    { at: { p: [0, 1.47, 0.12], r: [0.5, 0, 0] }, paint: (c) => (c.n.z < -0.4 && c.p.y > 1.48 ? ['primary', C.pinkDeep] : null) }
  );
  // Kangaroo pocket
  const kp = torsoPoint(opts, 0.88, 0, 0.005);
  m.add(box(0.26, 0.13, 0.04, 0.02, 3), 'primary', C.pink, {
    at: { p: [0, 0.9, kp.p.z + 0.006], r: [0.05, 0, 0] },
    paint: (c) => (Math.abs(Math.abs(c.p.x) - 0.12) < 0.012 ? ['primary', C.pinkDeep] : null),
  });
  // Drawstrings with aglets
  for (const s of [-1, 1]) {
    const tp = torsoPoint(opts, 1.36, s * 0.35, 0.012);
    m.add(tube([[tp.p.x, 1.4, tp.p.z + 0.01], [tp.p.x * 1.05, 1.3, tp.p.z - 0.005], [tp.p.x * 1.1, 1.2, tp.p.z + 0.01]], 0.007, { seg: 6, samples: 12 }), 'white', C.cream);
    m.add(cyl(0.009, 0.009, 0.028, 8), 'metal', '#d6dbe2', { at: { p: [tp.p.x * 1.1, 1.185, tp.p.z + 0.01] } });
  }
  // Cream lightning bolt on the left chest and on the right sleeve
  const bp = torsoPoint(opts, 1.14, -0.42, 0.003);
  decal(m, SHAPES.bolt, { p: bp.p, n: bp.n, spin: 0.25, scale: 0.17, depth: 0.008, slot: 'white', color: C.cream });
  // Cross-body strap + small bag
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const y = lerp(1.37, 0.92, t);
    const ang = lerp(-0.85, 0.7, t);
    const tp = torsoPoint(opts, y, ang, 0.012 + 0.01 * Math.sin(t * Math.PI));
    pts.push(tp.p.toArray());
  }
  m.add(tube(pts, 0.007, { seg: 6, samples: 40, rz: 0.024, n: 4, front: [0, 0, -1] }), 'dark', C.black);
  m.add(tube([[-0.13, 1.37, 0.12], [-0.06, 1.2, 0.2], [0.12, 1.0, 0.18], [0.2, 0.93, 0.08]], 0.007, { seg: 6, samples: 30, rz: 0.024, n: 4 }), 'dark', C.black);
  const bag = torsoPoint(opts, 0.93, 0.85, 0.04);
  m.add(box(0.17, 0.11, 0.07, 0.03, 3), 'dark', C.black, { at: { p: bag.p.toArray(), r: [0, 0.85, 0.08] }, paint: (c) => (c.p.y > 0.96 ? ['dark', '#2b2b33'] : null) });
  m.add(box(0.03, 0.02, 0.012, 0.004), 'metal', '#d6dbe2', { at: { p: [bag.p.x - 0.03, 0.93, bag.p.z - 0.05], r: [0, 0.85, 0] } });
  // Hands in fingerless cream gloves
  hand(m, { slot: 'detail', color: C.skin, style: 'glove', cuff: { r: 0.063, h: 0.06, slot: 'white', color: C.cream } });
  return m;
}

export function bottom_baggy_cargo() {
  const m = new Model('bottom_baggy_cargo');
  m.add(pelvis({ loose: 1.12 }), 'secondary', C.purple, { paint: (c) => (c.p.y > 0.935 ? ['secondary', C.purpleDeep] : null) });
  const bunch = (th, v) => 1 + 0.04 * Math.sin(th * 4 + v * 30) * smooth(0.75, 1, v) + 0.02 * Math.sin(th * 3 + v * 12);
  m.add(leg({ loose: 1.32, flare: 1.12, hemY: 0.18, disp: bunch }), 'secondary', C.purple, { mirror: true });
  // Cargo pockets with flaps and a cream patch on the right thigh
  for (const s of [-1, 1]) {
    m.add(box(0.05, 0.16, 0.14, 0.025, 3), 'secondary', C.purple, { at: { p: [s * 0.245, 0.62, 0.0], r: [0, 0, s * -0.05] } });
    m.add(box(0.055, 0.04, 0.145, 0.012), 'secondary', C.purpleDeep, { at: { p: [s * 0.248, 0.705, 0.0], r: [0, 0, s * -0.05] } });
    m.add(box(0.014, 0.022, 0.03, 0.004), 'metal', '#d6dbe2', { at: { p: [s * 0.276, 0.69, -0.03] } });
  }
  m.add(box(0.11, 0.09, 0.02, 0.008), 'white', C.cream, { at: { p: [0.135, 0.76, -0.142], r: [0.05, 0.1, 0.05] } });
  m.add(box(0.08, 0.06, 0.022, 0.006), 'white', C.cream, { at: { p: [-0.12, 0.44, -0.11], r: [0.0, -0.1, -0.05] } });
  // Dangling strap loop
  m.add(tube([[-0.2, 0.9, -0.08], [-0.25, 0.75, -0.06], [-0.24, 0.62, -0.04], [-0.22, 0.7, 0.0], [-0.2, 0.88, 0.02]], 0.006, { seg: 6, samples: 30, rz: 0.018, n: 4 }), 'dark', C.black);
  // Belt loops / waistband
  m.add(torus(0.172, 0.014, 8, 40), 'dark', C.black, { at: { p: [0, 0.95, 0.004], r: [Math.PI / 2, 0, 0], s: [1.25, 0.88, 1] } });
  return m;
}

export function feet_skate_kicks() {
  const m = new Model('feet_skate_kicks');
  const sh = shoe({ len: 0.32, width: 0.13, soleH: 0.055, shaftH: 0.2, chunk: 1.2, shaftR: 0.064 });
  m.add(sh.sole, 'white', C.cream, { mirror: true, paint: (c) => (c.p.y < 0.016 ? ['secondary', C.violet] : null) });
  m.add(sh.upper, 'primary', C.pinkSoft, {
    mirror: true,
    paint: (c) => {
      if (c.p.z < sh.toeZ + 0.07) return ['white', C.cream];
      const side = Math.abs(c.n.x) > 0.5;
      if (side && Math.abs(c.p.y - 0.09 - (c.p.z - sh.zc) * 0.25) < 0.017) return ['secondary', C.violet];
      return null;
    },
  });
  m.add(sh.shaft, 'primary', C.pinkSoft, { mirror: true, paint: (c) => (c.p.y > 0.18 ? ['white', C.cream] : null) });
  // Laces
  for (let i = 0; i < 4; i++) {
    m.add(box(0.05, 0.007, 0.01, 0.003), 'white', '#ffffff', { at: { p: [BODY.legX, 0.115 + i * 0.022, -0.075 + i * 0.02], r: [0.5, 0, 0] }, mirror: true });
  }
  m.add(box(0.06, 0.05, 0.015, 0.006), 'secondary', C.violet, { at: { p: [BODY.legX, 0.17, 0.09], r: [-0.1, 0, 0] }, mirror: true });
  return m;
}
