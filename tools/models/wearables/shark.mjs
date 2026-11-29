// Set 4 — APEX SHARK: shark hood with teeth, teal parka with tooth graphic, dark joggers, shark-tooth kicks.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoPoint, sleeve, hand, pelvis, leg, shoe, headBase, face, goggles, around, headFrontZ,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, frac, mix, shade, foldDisp, extrude, strap, armBand,
  torsoSurface, sleeveSurface, legSurface, ribbon, patch, zigRibbon,
} from './common.mjs';

const C = {
  teal: '#11838a',
  tealDeep: '#0b5f66',
  tealLight: '#38b3b6',
  blue: '#2a5fb4',
  blueDeep: '#1d4488',
  cream: '#f1e8d6',
  black: '#17181d',
  charcoal: '#262a31',
  pinkMouth: '#b8394f',
  skin: '#d9a07c',
};

/** Ring of triangular teeth along an arc (points down if dir = -1). */
function teethArc(m, { y, rx, rz, cz, a0, a1, n, len, dir = -1, slot = 'white', color = C.cream }) {
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, (i + 0.5) / n);
    const x = Math.sin(a) * rx;
    const z = cz - Math.cos(a) * rz;
    const w = ((a1 - a0) / n) * Math.max(rx, rz) * 0.55;
    const g = cone(w, len, 4);
    m.add(g, slot, color, { at: { p: [x, y + (dir * len) / 2, z], r: [dir < 0 ? Math.PI : 0, -a, 0] } });
  }
}

export function head_shark() {
  const m = new Model('head_shark');
  headBase(m, { skin: C.skin });
  face(m, { skin: C.skin, noEyes: true, smile: false, mouth: '#8a4a3c' });
  goggles(m, { y: 0.2, lens: '#1e2a3a', lensSlot: 'dark', frame: C.black, strap: C.black });
  // Upper jaw: hood dome over the head, extending forward into a snout above the face
  const upper = blob(0.205, 0.17, 0.235, {
    seg: 40,
    rings: 22,
    disp: (d) => {
      // open the underside / front into the mouth
      const under = d.y < 0.05 ? 1 - 0.75 * smooth(0.05, -0.6, d.y) : 1;
      return under;
    },
  });
  m.add(upper, 'primary', C.teal, {
    at: { p: [0, 0.31, 0.0] },
    paint: (c) => {
      if (c.n.y < -0.5) return ['detail', C.pinkMouth];
      if (c.p.y < 0.3 && c.n.z < 0) return ['white', C.cream];
      return c.p.y < 0.27 ? ['primary', C.tealLight] : null;
    },
  });
  // Upper teeth hanging over the face
  teethArc(m, { y: 0.305, rx: 0.17, rz: 0.2, cz: 0.0, a0: -1.25, a1: 1.25, n: 11, len: 0.06, dir: -1 });
  // Lower jaw collar under the chin with upward teeth
  const lower = loft(
    [
      { c: [0, -0.02, 0.02], rx: 0.17, rz: 0.19, n: 2.2 },
      { c: [0, 0.03, 0.0], rx: 0.18, rz: 0.2, n: 2.2 },
      { c: [0, 0.07, 0.01], rx: 0.17, rz: 0.19, n: 2.2 },
    ],
    { seg: 40, steps: 3 }
  );
  m.add(lower, 'primary', C.teal, { paint: (c) => (c.p.y > 0.065 ? ['detail', C.pinkMouth] : c.n.z < -0.5 ? ['primary', C.tealLight] : null) });
  teethArc(m, { y: 0.07, rx: 0.165, rz: 0.185, cz: 0.01, a0: -1.2, a1: 1.2, n: 10, len: 0.05, dir: 1 });
  // Shark eyes on the hood sides + gills
  for (const s of [-1, 1]) {
    m.add(blob(0.026, 0.03, 0.02, { seg: 12, rings: 8 }), 'dark', C.black, { at: { p: [s * 0.17, 0.38, -0.11], r: [0, s * 0.9, 0] } });
    m.add(sphere(0.007, 6, 4), 'white', '#ffffff', { at: { p: [s * 0.182, 0.39, -0.122] } });
    for (let k = 0; k < 3; k++) {
      m.add(box(0.008, 0.07, 0.03, 0.004), 'primary', C.tealDeep, { at: { p: [s * 0.2, 0.28, 0.06 + k * 0.04], r: [0.0, 0, s * 0.25] } });
    }
  }
  // Dorsal fin
  const fin = extrude([[0.0, 0.0], [0.17, 0.0], [0.03, 0.2], [-0.03, 0.17]], 0.03, { bevelT: 0.01, bevelS: 0.01, curveSeg: 4 });
  m.add(fin, 'secondary', C.blue, { at: { p: [0, 0.46, 0.01], r: [0, Math.PI / 2, 0] }, paint: (c) => (c.p.y < 0.49 ? ['secondary', C.blueDeep] : null) });
  return m;
}

export function top_shark_parka() {
  const m = new Model('top_shark_parka');
  const opts = { bulk: 1.18, hemY: 0.72, hemFlare: 1.06, collarR: 0.1, collarH: 0.06, collarY: 1.48 };
  m.add(torso({ ...opts, disp: foldDisp({ amp: 0.012 }) }), 'primary', C.teal, {
    paint: (c) => {
      const p = c.p;
      if (c.n.z < 0 && Math.abs(p.x) < 0.012 && p.y > 0.75) return ['dark', C.black];
      if (p.y < 0.78) return ['primary', C.tealDeep];
      return null;
    },
  });
  zigRibbon(m, torsoSurface(opts), { q0: 1.12, half: 0.032, amp: 0.04, period: 0.42, out: 0.01, color: C.cream, nu: 260 });
  const sOpts = { r: 0.086, taper: 0.92, cuff: 1.0, puff: 0.2 };
  m.add(sleeve({ ...sOpts, disp: foldDisp({ amp: 0.012 }) }), 'primary', C.teal, {
    mirror: true,
    paint: (c) => ((1.33 - c.p.y) / 0.47 > 0.88 ? ['dark', C.black] : null),
  });
  zigRibbon(m, sleeveSurface(sOpts), { q0: 0.5, half: 0.03, amp: 0.035, period: 0.9, out: 0.012, color: C.cream, mirror: true, nu: 100 });
  // Hood (folded down) and big chest pocket
  m.add(blob(0.17, 0.1, 0.11, { seg: 26, rings: 12 }), 'primary', C.teal, { at: { p: [0, 1.47, 0.13], r: [0.45, 0, 0] }, paint: (c) => (c.n.y < -0.3 ? ['primary', C.tealDeep] : null) });
  const pp = torsoPoint(opts, 0.88, -0.3, 0.012);
  m.add(box(0.16, 0.13, 0.035, 0.018, 3), 'primary', C.tealLight, { at: { p: pp.p.toArray(), r: [0, -0.3, 0] } });
  m.add(box(0.165, 0.035, 0.04, 0.01), 'primary', C.tealDeep, { at: { p: [pp.p.x, 0.94, pp.p.z], r: [0, -0.3, 0] } });
  // Backpack straps
  for (const s of [-1, 1]) {
    const x = s * 0.12;
    strap(m, [[x, 1.25, 0.2], [x * 1.05, 1.4, 0.08], [x * 1.1, 1.39, -0.08], [x * 1.15, 1.25, -0.185], [x * 1.08, 1.02, -0.18], [x * 1.0, 0.92, -0.14]], { w: 0.027, t: 0.008, color: C.black });
    m.add(box(0.032, 0.036, 0.012, 0.004), 'metal', '#c8ced6', { at: { p: [x * 1.14, 1.18, -0.198] } });
  }
  m.add(box(0.21, 0.016, 0.012, 0.004), 'dark', C.black, { at: { p: [0, 1.2, -0.196] } });
  // Dorsal fin on the back
  const fin = extrude([[0.0, 0.0], [0.2, 0.0], [0.04, 0.22], [-0.04, 0.18]], 0.035, { bevelT: 0.012, bevelS: 0.012 });
  m.add(fin, 'secondary', C.blue, { at: { p: [0, 1.18, 0.16], r: [0.5, Math.PI / 2, 0] } });
  hand(m, { slot: 'dark', color: C.black, style: 'glove', scale: 1.06, cuff: { r: 0.064, h: 0.05, slot: 'primary', color: C.tealDeep } });
  return m;
}

export function bottom_shark_joggers() {
  const m = new Model('bottom_shark_joggers');
  m.add(pelvis({ loose: 1.08 }), 'secondary', C.charcoal, { paint: (c) => (c.p.y > 0.935 ? ['dark', C.black] : null) });
  const lOpts = { loose: 1.2, flare: 1.0 };
  m.add(leg({ ...lOpts, disp: foldDisp({ amp: 0.015, freq: 5 }) }), 'secondary', C.charcoal, {
    mirror: true,
    paint: (c) => (c.p.y < 0.24 ? ['dark', C.black] : null),
  });
  // big shark-tooth band around the shins (teeth point down)
  const ls = legSurface(lOpts);
  m.add(ribbon(ls, { lo: (a) => 0.36 - 0.06 * tri(a, 0.55), hi: () => 0.44, nu: 160, nv: 2, out: 0.012 }), 'white', C.cream, { mirror: true });
  for (const s of [-1, 1]) m.add(box(0.04, 0.12, 0.11, 0.018), 'secondary', '#30343c', { at: { p: [s * 0.225, 0.68, 0.0], r: [0, 0, s * -0.06] } });
  return m;
}

export function feet_shark_stompers() {
  const m = new Model('feet_shark_stompers');
  const sh = shoe({ len: 0.32, width: 0.13, soleH: 0.06, shaftH: 0.22, chunk: 1.18, shaftR: 0.066 });
  m.add(sh.sole, 'white', C.cream, {
    mirror: true,
    paint: (c) => {
      // tooth zigzag along the midsole
      const zz = 0.03 + 0.016 * (tri(c.p.z, 0.03) * 2 - 1);
      return c.p.y < zz && Math.abs(c.n.y) < 0.7 ? ['dark', C.black] : null;
    },
  });
  m.add(sh.upper, 'secondary', C.blue, { mirror: true, paint: (c) => (c.p.z < sh.toeZ + 0.06 ? ['white', C.cream] : Math.abs(c.n.x) > 0.6 && c.p.y > 0.1 && c.p.y < 0.13 ? ['white', C.cream] : null) });
  m.add(sh.shaft, 'secondary', C.blue, { mirror: true, paint: (c) => (c.p.y > 0.19 ? ['dark', C.black] : null) });
  for (let i = 0; i < 4; i++) m.add(box(0.05, 0.007, 0.01, 0.003), 'white', C.cream, { at: { p: [BODY.legX, 0.12 + i * 0.022, -0.075 + i * 0.02], r: [0.5, 0, 0] }, mirror: true });
  return m;
}
