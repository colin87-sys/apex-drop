// Set 1 — ALPINE PRO: red mountain-graphic shell, black snow pants, goggles, snowboard boots.
import {
  Model, V3, TAU, BODY, HEAD, torso, sleeve, hand, pelvis, leg, shoe, headBase, face, goggles, around,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, mix, shade, ridge, strap, armBand, foldDisp,
  torsoSurface, sleeveSurface, legSurface, ribbon, patch, zigRibbon,
} from './common.mjs';

const C = {
  red: '#c91f2a',
  redDeep: '#8f1520',
  cream: '#efe1c4',
  black: '#1b1c21',
  charcoal: '#2a2c33',
  skin: '#e6b08a',
  hair: '#17161a',
  steel: '#c5cad2',
};

/** Mountain ridge graphic: is p inside the cream ridge band on the jacket? */
function mountainBand(p, base, h, thick) {
  const s = around(p) * 0.21;
  const top = ridge(s + 2, base, h, 0.13, 3);
  return p.y < top && p.y > base - thick;
}

export function head_pro_helmet() {
  const m = new Model('head_pro_helmet');
  headBase(m, { skin: C.skin });
  face(m, { skin: C.skin, noEyes: true, smile: false, mouth: '#a2554c' });
  // Spiky black hair: tufts sweeping up and back
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const ring = i % 2;
    const r = ring ? 0.1 : 0.065;
    const x = Math.sin(a) * r;
    const z = HEAD.c.z + Math.cos(a) * r * 1.05 + 0.01;
    const y = 0.3 + (ring ? 0.0 : 0.025);
    const len = 0.07 + hash(i, 4) * 0.04;
    const c = cone(0.035, len, 6);
    m.add(c, 'detail', C.hair, { at: { p: [x, y + len * 0.3, z], r: [-0.5 + Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.7] } });
  }
  m.add(blob(0.142, 0.1, 0.15, { seg: 24, rings: 12 }), 'detail', C.hair, { at: { p: [0, 0.26, HEAD.c.z + 0.012] } });
  // side burns / back hair
  m.add(blob(0.14, 0.12, 0.13, { seg: 22, rings: 10 }), 'detail', C.hair, { at: { p: [0, 0.22, HEAD.c.z + 0.03] } });
  // Goggles over the eyes: red frame, orange mirror lens
  goggles(m, { y: 0.205, lens: '#ff6a1c', frame: C.red, frameSlot: 'primary', strap: C.black });
  return m;
}

export function top_alpine_shell() {
  const m = new Model('top_alpine_shell');
  const bulk = 1.13;
  const paintJacket = (c) => {
    const p = c.p;
    const front = c.n.z < 0.1;
    if (front && Math.abs(p.x) < 0.007 && p.z < 0 && p.y > 0.8) return ['dark', C.black]; // zip
    if (p.y < 0.8) return ['accent', C.redDeep];
    return null;
  };
  const tOpts = { bulk, collarR: 0.095, collarH: 0.07, collarY: 1.49 };
  m.add(torso({ ...tOpts, disp: foldDisp({ amp: 0.008, freq: 5, along: 2 }) }), 'primary', C.red, { paint: paintJacket });
  // Cream mountain-range graphic wrapping the chest (crisp ribbon on the jacket surface)
  const ts = torsoSurface(tOpts);
  const peaks = (a) => {
    const s = a * 0.21 + 2;
    return ridge(s, 1.07, 0.12, 0.13, 3);
  };
  m.add(ribbon(ts, { lo: () => 1.0, hi: peaks, nu: 260, nv: 3, out: 0.01 }), 'white', C.cream);
  m.add(ribbon(ts, { lo: () => 0.975, hi: () => 0.995, nu: 120, nv: 1, out: 0.01 }), 'dark', C.black);
  // Sleeves with a cream ridge band and black forearm panel
  const sOpts = { r: 0.082, taper: 0.88, cuff: 1.05, puff: 0.15 };
  m.add(sleeve({ ...sOpts, disp: foldDisp({ amp: 0.015, freq: 4, along: 3 }) }), 'primary', C.red, {
    mirror: true,
    paint: (c) => ((1.33 - c.p.y) / 0.47 > 0.8 ? ['dark', C.black] : null),
  });
  const ss = sleeveSurface(sOpts);
  m.add(ribbon(ss, { lo: (a) => 0.5 - 0.07 * tri(a, 0.9), hi: () => 0.6, nu: 90, nv: 2, out: 0.012 }), 'white', C.cream, { mirror: true });
  // Hood bunched behind the collar
  m.add(blob(0.15, 0.085, 0.09, { seg: 24, rings: 12, disp: (d) => 1 + 0.08 * Math.sin(d.x * 9) * (d.y > 0 ? 1 : 0.3) }), 'primary', C.red, {
    at: { p: [0, 1.46, 0.12], r: [0.35, 0, 0] },
    paint: (c) => (c.p.y > 1.5 ? ['accent', C.redDeep] : null),
  });
  // Collar zip pull + chest pocket zips
  m.add(box(0.012, 0.03, 0.008, 0.003), 'metal', C.steel, { at: { p: [0.0, 1.45, -0.1] } });
  for (const s of [-1, 1]) {
    m.add(box(0.07, 0.008, 0.008, 0.003), 'dark', C.black, { at: { p: [s * 0.11, 1.24, -0.172], r: [0, s * -0.35, s * -0.4] } });
  }
  // Backpack: rounded pack with straps over the shoulders + sternum strap
  m.add(box(0.27, 0.36, 0.11, 0.05, 3), 'dark', C.charcoal, {
    at: { p: [0, 1.13, 0.215] },
    paint: (c) => (c.p.y > 1.24 && c.p.z > 0.24 ? ['primary', C.red] : c.p.z > 0.265 && Math.abs(c.p.x) < 0.07 && c.p.y < 1.2 ? ['dark', C.black] : null),
  });
  m.add(box(0.18, 0.012, 0.02, 0.005), 'white', C.cream, { at: { p: [0, 1.25, 0.272] } });
  for (const s of [-1, 1]) {
    const x = s * 0.12;
    strap(m, [[x, 1.25, 0.18], [x * 1.05, 1.39, 0.08], [x * 1.1, 1.38, -0.08], [x * 1.12, 1.25, -0.17], [x * 1.05, 1.05, -0.165], [x * 1.0, 0.98, -0.13]], { w: 0.026, t: 0.008, color: C.black });
    m.add(box(0.03, 0.035, 0.012, 0.004), 'metal', C.steel, { at: { p: [x * 1.1, 1.2, -0.182] } });
  }
  m.add(box(0.2, 0.016, 0.012, 0.004), 'dark', C.black, { at: { p: [0, 1.17, -0.181] } });
  m.add(box(0.03, 0.026, 0.014, 0.004), 'accent', C.red, { at: { p: [0, 1.17, -0.188] } });
  // Hem drawcord toggles
  for (const s of [-1, 1]) m.add(sphere(0.012, 8, 6), 'white', C.cream, { at: { p: [s * 0.16, 0.76, -0.14] } });
  // Gloves: black with red cuffs
  hand(m, { slot: 'dark', color: C.black, style: 'glove', scale: 1.08, cuff: { r: 0.066, h: 0.05, slot: 'primary', color: C.red } });
  return m;
}

export function bottom_alpine_pants() {
  const m = new Model('bottom_alpine_pants');
  const paintPants = (c) => (c.p.y < 0.26 ? ['dark', '#121317'] : null);
  const lOpts = { loose: 1.15, flare: 1.08 };
  const ls = legSurface(lOpts);
  // cream lightning stripe down the outer leg + jagged band across the shins
  m.add(patch(ls, (u, v) => [lerp(0.86, 0.3, v), Math.PI / 2 + (u - 0.5) * 0.32 + 0.22 * (tri(v * 5.5, 1) - 0.5)], { nu: 3, nv: 60, out: 0.012 }), 'white', C.cream, { mirror: true });
  zigRibbon(m, ls, { q0: 0.43, half: 0.02, amp: 0.025, period: 0.45, a0: -1.4, a1: 1.2, out: 0.012, color: C.cream, mirror: true });
  m.add(pelvis({ loose: 1.08 }), 'secondary', C.black, { paint: (c) => (c.p.y > 0.93 ? ['dark', '#111216'] : null) });
  m.add(leg({ ...lOpts, disp: foldDisp({ amp: 0.02, freq: 5, along: 3 }) }), 'secondary', C.black, { mirror: true, paint: paintPants });
  // Belt + buckle
  m.add(torus(0.17, 0.016, 8, 40), 'accent', C.red, { at: { p: [0, 0.955, 0.004], r: [Math.PI / 2, 0, 0], s: [1.13, 0.81, 1] } });
  m.add(box(0.05, 0.036, 0.016, 0.006), 'metal', C.steel, { at: { p: [0, 0.955, -0.152] } });
  // Cargo pockets with red flaps on the thighs
  for (const s of [-1, 1]) {
    m.add(box(0.03, 0.13, 0.12, 0.02), 'secondary', C.charcoal, { at: { p: [s * 0.218, 0.66, 0.0], r: [0, 0, s * -0.06] } });
    m.add(box(0.034, 0.03, 0.125, 0.01), 'accent', C.red, { at: { p: [s * 0.22, 0.73, 0.0], r: [0, 0, s * -0.06] } });
  }
  // Knee darts
  for (const s of [-1, 1]) m.add(box(0.08, 0.012, 0.01, 0.004), 'accent', C.redDeep, { at: { p: [s * 0.128, 0.56, -0.103], r: [0, 0, s * 0.25] } });
  return m;
}

export function feet_snow_boots() {
  const m = new Model('feet_snow_boots');
  const sh = shoe({ len: 0.33, width: 0.13, soleH: 0.05, shaftH: 0.29, chunk: 1.15, shaftR: 0.072 });
  m.add(sh.sole, 'dark', '#111216', { mirror: true, paint: (c) => (c.p.y > 0.035 ? ['accent', C.red] : null) });
  m.add(sh.upper, 'dark', C.black, { mirror: true, paint: (c) => (c.n.y > 0.5 && Math.abs(c.p.x - (c.p.x > 0 ? 1 : -1) * BODY.legX) < 0.022 && c.p.z < -0.05 ? ['white', C.cream] : null) });
  m.add(sh.shaft, 'dark', C.black, { mirror: true, paint: (c) => (c.p.y > 0.25 ? ['primary', C.red] : c.p.y < 0.1 && c.p.z > 0.02 ? ['primary', C.red] : null) });
  // Lace stripe + power straps with buckles
  for (const s of [1]) {
    const x = BODY.legX;
    for (let i = 0; i < 4; i++) {
      m.add(box(0.05, 0.006, 0.008, 0.003), 'white', C.cream, { at: { p: [x, 0.1 + i * 0.03, -0.06 - (i < 2 ? 0.02 - i * 0.01 : 0)], r: [0.4, 0, 0] }, mirror: true });
    }
    for (const y of [0.17, 0.24]) {
      m.add(torus(0.078, 0.011, 6, 28), 'dark', '#0e0f12', { at: { p: [x, y, 0.03], r: [Math.PI / 2, 0, 0], s: [1, 1.08, 1] }, mirror: true });
      m.add(box(0.034, 0.03, 0.014, 0.005), 'metal', C.steel, { at: { p: [x + 0.07, y, 0.0], r: [0, 1.1, 0] }, mirror: true });
    }
  }
  return m;
}
