// Set 6 — RETRO CRT: TV head with a pixel bunny, purple varsity jacket, cuffed baggy denim, retro sneakers.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoPoint, torsoSurface, sleeve, sleeveSurface, hand, pelvis, leg, legSurface, shoe, around,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, frac, mix, shade, foldDisp, extrude, armBand, patch, ribbon, placeOn,
} from './common.mjs';

const C = {
  beige: '#e8dcc0',
  beigeDeep: '#c9b994',
  screen: '#0c1a10',
  green: '#4dff6a',
  purple: '#57288a',
  purpleDeep: '#3c1a63',
  cream: '#f3ecdc',
  white: '#f7f6f2',
  denim: '#2c3f66',
  denimLight: '#5a77a8',
  black: '#17181c',
  steel: '#c6cbd3',
  skin: '#d9a57f',
};

// 9x8 pixel bunny shown on the TV screen
const BUNNY = [
  '..X...X..',
  '..X...X..',
  '..X...X..',
  '.XXXXXXX.',
  'XX.XXX.XX',
  'XXXXXXXXX',
  '.XXX.XXX.',
  '..XXXXX..',
];

export function head_crt_tv() {
  const m = new Model('head_crt_tv');
  m.add(cyl(0.05, 0.056, 0.12, 14), 'detail', C.skin, { at: { p: [0, -0.01, 0.012] } });
  // Neck mount bracket
  m.add(box(0.1, 0.03, 0.08, 0.01), 'dark', C.black, { at: { p: [0, 0.05, 0.01] } });
  // TV cabinet: rounded box with a deeper back
  m.add(box(0.34, 0.27, 0.27, 0.04, 4), 'white', C.beige, {
    at: { p: [0, 0.21, 0.0] },
    paint: (c) => (c.n.z > 0.6 ? ['white', C.beigeDeep] : c.p.y < 0.1 ? ['white', C.beigeDeep] : null),
  });
  m.add(box(0.26, 0.2, 0.08, 0.03, 3), 'white', C.beigeDeep, { at: { p: [0, 0.21, 0.16] } });
  // Screen bezel + slightly bulging screen
  const fz = -0.135;
  m.add(box(0.25, 0.2, 0.02, 0.02), 'dark', '#2a2c25', { at: { p: [-0.03, 0.215, fz - 0.002] } });
  const scr = blob(0.112, 0.088, 0.02, { seg: 24, rings: 12, n: 4 });
  const px = 0.018;
  m.add(scr, 'dark', C.screen, { at: { p: [-0.03, 0.215, fz - 0.006] } });
  // Pixel bunny as small emissive tiles for crisp edges
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 9; x++) {
      if (BUNNY[y][x] !== 'X') continue;
      m.add(box(px * 0.86, px * 0.86, 0.006, 0.0), 'emissive', C.green, { at: { p: [-0.03 + (x - 4) * px, 0.215 + (3.5 - y) * px, fz - 0.027] } });
    }
  }
  // Control panel: knobs + speaker grille
  for (const [y, r] of [[0.27, 0.018], [0.215, 0.016]]) {
    m.add(cyl(r, r, 0.02, 16), 'dark', '#3a3a34', { at: { p: [0.125, y, fz - 0.005], r: [Math.PI / 2, 0, 0] } });
    m.add(box(0.004, r * 1.4, 0.004, 0), 'white', C.cream, { at: { p: [0.125, y, fz - 0.016] } });
  }
  for (let i = 0; i < 4; i++) m.add(box(0.04, 0.005, 0.006, 0.002), 'dark', '#3a3a34', { at: { p: [0.125, 0.165 - i * 0.012, fz - 0.002] } });
  // Side vents
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.add(box(0.006, 0.12, 0.012, 0.003), 'dark', C.beigeDeep, { at: { p: [s * 0.171, 0.22, -0.05 + i * 0.03] } });
  // Rabbit-ear antennas
  for (const s of [-1, 1]) {
    m.add(rod([s * 0.02, 0.35, 0.03], [s * 0.13, 0.52, 0.06], 0.005, 6), 'metal', C.steel);
    m.add(sphere(0.012, 10, 8), 'metal', C.steel, { at: { p: [s * 0.13, 0.52, 0.06] } });
  }
  m.add(blob(0.04, 0.02, 0.03, { seg: 14, rings: 8 }), 'dark', C.black, { at: { p: [0, 0.345, 0.03] } });
  return m;
}

export function top_varsity_jacket() {
  const m = new Model('top_varsity_jacket');
  const opts = { bulk: 1.12, hemY: 0.76, hemFlare: 0.95, collarR: 0.096, collarH: 0.05, collarY: 1.47 };
  m.add(torso({ ...opts, disp: foldDisp({ amp: 0.008 }) }), 'secondary', C.purple, {
    paint: (c) => {
      const p = c.p;
      if (p.y < 0.82) return ['white', c.p.y > 0.79 && c.p.y < 0.8 ? C.purpleDeep : C.cream];
      if (p.y > 1.42) return ['white', C.cream];
      return null;
    },
  });
  // Ribbed stripes on the hem and collar
  const ts = torsoSurface(opts);
  m.add(ribbon(ts, { lo: () => 0.795, hi: () => 0.81, nu: 120, nv: 1, out: 0.004 }), 'secondary', C.purpleDeep);
  // Open front: white tee
  m.add(patch(ts, (u, v) => [lerp(0.84, 1.42, v), lerp(-0.3, 0.3, u) * lerp(1, 0.8, v)], { nu: 12, nv: 16, out: 0.016 }), 'white', C.white);
  for (const s of [-1, 1]) {
    // snap buttons along the opening
    for (let i = 0; i < 4; i++) {
      const q = ts.at(0.9 + i * 0.13, s * 0.36, 0.02);
      m.add(cyl(0.011, 0.011, 0.006, 10), 'white', C.cream, { at: { p: q.p.toArray(), r: [Math.PI / 2, s * 0.36, 0] } });
    }
  }
  // Cream leather sleeves with purple cuff stripes
  const sOpts = { r: 0.08, taper: 0.88, cuff: 0.92, puff: 0.12 };
  m.add(sleeve({ ...sOpts, disp: foldDisp({ amp: 0.012 }) }), 'white', C.cream, {
    mirror: true,
    paint: (c) => ((1.33 - c.p.y) / 0.47 > 0.88 ? ['secondary', C.purple] : null),
  });
  const ss = sleeveSurface(sOpts);
  m.add(ribbon(ss, { lo: () => 0.82, hi: () => 0.85, nu: 40, nv: 1, out: 0.008 }), 'white', C.white, { mirror: true });
  // Space-invader chest patch (left) and letter-style "A" patch on the sleeve
  const inv = ['..X.....X..', '...X...X...', '..XXXXXXX..', '.XX.XXX.XX.', 'XXXXXXXXXXX', 'X.XXXXXXX.X', 'X.X.....X.X', '...XX.XX...'];
  const cp = ts.at(1.17, -0.42, 0.012);
  const pxs = 0.0125;
  for (let y = 0; y < inv.length; y++) {
    for (let x = 0; x < inv[y].length; x++) {
      if (inv[y][x] !== 'X') continue;
      const g = box(pxs, pxs, 0.006, 0);
      placeOn(g.translate((x - 5) * pxs, (3.5 - y) * pxs, 0), cp.p, cp.n);
      m.add(g, 'white', C.cream);
    }
  }
  const sp = ss.at(0.35, -Math.PI / 2 + 0.3, 0.01);
  const letter = extrude([[-0.04, -0.05], [-0.015, 0.05], [0.015, 0.05], [0.04, -0.05], [0.02, -0.05], [0.012, -0.02], [-0.012, -0.02], [-0.02, -0.05]], 0.008, { holes: [[[-0.006, 0.0], [0.006, 0.0], [0.0, 0.025]]] });
  placeOn(letter, sp.p, sp.n);
  m.add(letter, 'secondary', C.purple, { mirror: true });
  // Hands: bare, a silver ring
  hand(m, { slot: 'detail', color: C.skin, style: 'glove', cuff: { r: 0.06, h: 0.045, slot: 'secondary', color: C.purpleDeep } });
  return m;
}

export function bottom_denim_cuff() {
  const m = new Model('bottom_denim_cuff');
  m.add(pelvis({ loose: 1.1 }), 'secondary', C.denim, { paint: (c) => (c.p.y > 0.935 ? ['dark', C.black] : null) });
  const lOpts = { loose: 1.28, flare: 1.12, hemY: 0.26 };
  m.add(leg({ ...lOpts, disp: foldDisp({ amp: 0.02, freq: 5 }) }), 'secondary', C.denim, {
    mirror: true,
    paint: (c) => (Math.abs(((c.p.x > 0 ? 1 : -1) * c.n.x) - 0.95) < 0.05 && c.p.y > 0.3 ? ['secondary', shade(C.denim, 0.82)] : null),
  });
  // Rolled cuffs (lighter denim)
  m.add(
    loft([{ c: [0.135, 0.17, 0.02], rx: 0.105, rz: 0.11 }, { c: [0.135, 0.22, 0.02], rx: 0.112, rz: 0.118 }, { c: [0.135, 0.27, 0.018], rx: 0.106, rz: 0.112 }], { seg: 28, steps: 3, front: [0, 0, -1] }),
    'secondary',
    C.denimLight,
    { mirror: true, paint: (c) => (Math.abs(c.p.y - 0.22) < 0.006 ? ['secondary', shade(C.denimLight, 0.8)] : null) }
  );
  // Back pockets + belt
  for (const s of [-1, 1]) m.add(box(0.1, 0.1, 0.012, 0.01), 'secondary', shade(C.denim, 0.85), { at: { p: [s * 0.09, 0.86, 0.14], r: [-0.1, 0, 0] } });
  m.add(torus(0.172, 0.013, 8, 40), 'dark', C.black, { at: { p: [0, 0.95, 0.004], r: [Math.PI / 2, 0, 0], s: [1.2, 0.86, 1] } });
  m.add(box(0.045, 0.034, 0.012, 0.005), 'metal', C.steel, { at: { p: [0, 0.95, -0.15] } });
  // Wallet chain looping from the front belt to the back pocket
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const a = lerp(-0.6, 1.9, t);
    pts.push([Math.sin(a) * 0.235, 0.93 - Math.sin(t * Math.PI) * 0.17, -Math.cos(a) * 0.17]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = V3(...pts[i]);
    const b = V3(...pts[i + 1]);
    const c = a.clone().lerp(b, 0.5);
    m.add(torus(0.008, 0.0025, 4, 8), 'metal', C.steel, { at: { p: c.toArray(), r: [i % 2 ? Math.PI / 2 : 0, Math.atan2(b.x - a.x, b.z - a.z), 0] } });
  }
  return m;
}

export function feet_retro_runners() {
  const m = new Model('feet_retro_runners');
  const sh = shoe({ len: 0.31, width: 0.125, soleH: 0.045, shaftH: 0.19, chunk: 1.12, shaftR: 0.064 });
  m.add(sh.sole, 'white', C.white, { mirror: true, paint: (c) => (c.p.y < 0.012 ? ['secondary', C.purpleDeep] : null) });
  m.add(sh.upper, 'white', C.white, {
    mirror: true,
    paint: (c) => {
      if (c.p.z < sh.toeZ + 0.06 && c.p.y < 0.075) return ['secondary', C.purple];
      if (c.p.z > sh.zc + 0.06) return ['secondary', C.purple];
      return null;
    },
  });
  m.add(sh.shaft, 'secondary', C.purple, { mirror: true, paint: (c) => (c.p.y > 0.17 ? ['white', C.white] : null) });
  // Side swoosh-style stripe
  for (const s of [1, -1]) {
    const sw = extrude([[-0.09, -0.01], [0.06, 0.03], [0.08, 0.04], [0.06, 0.012], [-0.07, -0.025]], 0.006);
    m.add(sw, 'secondary', C.purple, { at: { p: [BODY.legX + s * 0.072, 0.085, -0.04], r: [0, s * Math.PI / 2, 0] }, mirror: true });
  }
  for (let i = 0; i < 4; i++) m.add(box(0.048, 0.007, 0.01, 0.003), 'white', '#ffffff', { at: { p: [BODY.legX, 0.11 + i * 0.022, -0.075 + i * 0.02], r: [0.5, 0, 0] }, mirror: true });
  return m;
}
