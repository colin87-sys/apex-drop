// Set 9 — CYBER SAMURAI: kabuto with lime crescent and oni mask, lamellar do armour with lime cords,
// wide hakama with a mountain print, tabi sandals.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoSurface, sleeve, sleeveSurface, hand, pelvis, leg, legSurface, shoe, around, headFrontZ,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, frac, mix, shade, extrude, strap, armBand, ribbon, patch, ridge,
} from './common.mjs';

const C = {
  black: '#16171b',
  lacquer: '#24262b',
  olive: '#4a4f3a',
  oliveLight: '#6b7152',
  lime: '#a6e22a',
  limeDeep: '#7cb51a',
  bone: '#d9d3c2',
  mask: '#2b2d31',
  teeth: '#ece6d6',
  gold: '#c79a3a',
  white: '#ecebe6',
  grey: '#8b8f96',
};

export function head_oni_samurai() {
  const m = new Model('head_oni_samurai');
  m.add(cyl(0.056, 0.06, 0.15, 16), 'dark', C.black, { at: { p: [0, 0.0, 0.012] } });
  m.add(blob(0.13, 0.145, 0.138, { seg: 28, rings: 16 }), 'dark', C.black, { at: { p: HEAD.c.toArray() } });
  // Kabuto bowl with vertical ridges
  m.add(blob(0.158, 0.13, 0.165, { seg: 40, rings: 14, disp: (d) => (d.y < -0.1 ? 0 : 1 + 0.02 * Math.pow(Math.abs(Math.sin(Math.atan2(d.x, d.z) * 16)), 3)) }), 'dark', C.lacquer, {
    at: { p: [0, 0.255, HEAD.c.z + 0.01] },
    paint: (c) => (c.p.y > 0.37 ? ['metal', C.gold] : null),
  });
  // Shikoro: layered neck guard plates flaring out at the back and sides
  for (let i = 0; i < 4; i++) {
    const y = 0.23 - i * 0.045;
    const r = 0.17 + i * 0.022;
    const g = loft([{ c: [0, y + 0.02, 0.03], rx: r - 0.015, rz: r - 0.01 }, { c: [0, y - 0.025, 0.04], rx: r, rz: r + 0.005 }], { seg: 40, steps: 1, caps: [false, false] });
    m.add(g, 'secondary', i % 2 ? C.olive : C.oliveLight, {
      paint: (c) => (c.n.z < -0.2 && Math.abs(c.p.x) < 0.14 ? ['dark', C.black] : Math.abs(c.p.y - (y - 0.022)) < 0.006 ? ['accent', C.lime] : null),
    });
  }
  // Fukigaeshi side flaps
  for (const s of [-1, 1]) m.add(box(0.03, 0.09, 0.08, 0.012), 'secondary', C.olive, { at: { p: [s * 0.18, 0.25, -0.07], r: [0, s * 0.6, s * -0.3] }, paint: (c) => (c.n.z < -0.5 ? ['accent', C.lime] : null) });
  // Brim
  m.add(torus(0.16, 0.014, 6, 40), 'metal', C.gold, { at: { p: [0, 0.255, HEAD.c.z + 0.01], r: [Math.PI / 2, 0, 0], s: [1, 1.04, 1] } });
  // Lime crescent crest (maedate)
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = lerp(-1.25, 1.25, i / 16);
    pts.push([Math.sin(a) * 0.15, 0.37 + (1 - Math.cos(a)) * 0.14, -0.15]);
  }
  m.add(tube(pts, (t) => 0.004 + 0.016 * Math.sin(t * Math.PI), { seg: 8, samples: 32, rz: (t) => 0.006, n: 3 }), 'accent', C.lime);
  m.add(blob(0.03, 0.03, 0.015, { seg: 14, rings: 8 }), 'metal', C.gold, { at: { p: [0, 0.37, -0.155] } });
  // Oni menpo mask over the lower face, glowing lime eyes in the shadow
  const fz = (y, x = 0) => headFrontZ(y, x) - 0.012;
  m.add(blob(0.12, 0.085, 0.05, { seg: 26, rings: 12, disp: (d) => 1 + 0.15 * Math.max(0, -d.z) * (Math.abs(d.x) < 0.3 ? 0.4 : 0) }), 'detail', C.mask, { at: { p: [0, 0.12, fz(0.12) + 0.02] } });
  for (const s of [-1, 1]) {
    m.add(blob(0.02, 0.009, 0.008, { seg: 10, rings: 6 }), 'emissive', C.lime, { at: { p: [s * 0.045, 0.21, fz(0.21) - 0.002], r: [0, 0, s * -0.25] } });
    m.add(box(0.06, 0.016, 0.03, 0.006), 'detail', C.mask, { at: { p: [s * 0.05, 0.235, fz(0.235) + 0.004], r: [0, 0, s * -0.35] } });
    // fangs + cheek ridges
    m.add(cone(0.01, 0.035, 5), 'white', C.teeth, { at: { p: [s * 0.05, 0.075, fz(0.08) - 0.024], r: [0, 0, 0] } });
  }
  // Snarl: row of teeth along the mouth slit
  for (let i = 0; i < 8; i++) {
    const x = lerp(-0.045, 0.045, i / 7);
    m.add(box(0.009, 0.014, 0.008, 0.002), 'white', C.teeth, { at: { p: [x, 0.095, fz(0.095, x) - 0.032] } });
  }
  m.add(blob(0.022, 0.018, 0.02, { seg: 10, rings: 6 }), 'detail', C.mask, { at: { p: [0, 0.145, fz(0.145) - 0.035] } });
  return m;
}

export function top_samurai_haori() {
  const m = new Model('top_samurai_haori');
  const opts = { bulk: 1.12, hemY: 0.7, hemFlare: 1.12, collarR: 0.09, collarH: 0.04, collarY: 1.45 };
  m.add(torso(opts), 'dark', C.black);
  const ts = torsoSurface(opts);
  // Do: rows of lacquered lamellar plates on the chest and belly, laced with lime cord
  for (let r = 0; r < 6; r++) {
    const y0 = 0.9 + r * 0.075;
    m.add(ribbon(ts, { lo: () => y0, hi: () => y0 + 0.068, nu: 120, nv: 2, out: 0.02 + r * 0.001 }), 'secondary', r % 2 ? C.olive : C.oliveLight, {
      paint: (c) => (frac((around(c.p) + 3.2) / 0.16) < 0.06 ? ['dark', C.black] : null),
    });
    m.add(ribbon(ts, { lo: () => y0 + 0.002, hi: () => y0 + 0.011, nu: 120, nv: 1, out: 0.026 + r * 0.001 }), 'accent', C.lime);
    for (let k = 0; k < 10; k++) {
      const q = ts.at(y0 + 0.04, -1.35 + k * 0.3, 0.028);
      m.add(sphere(0.006, 6, 4), 'metal', C.gold, { at: { p: q.p.toArray() } });
    }
  }
  // Kusazuri skirt plates hanging below the belt
  for (let k = 0; k < 7; k++) {
    const a = lerp(-1.6, 1.6, k / 6);
    m.add(patch(ts, (u, v) => [lerp(0.86, 0.66, v), a + (u - 0.5) * 0.42], { nu: 4, nv: 6, out: 0.03 + (k % 2) * 0.006 }), 'secondary', k % 2 ? C.olive : C.oliveLight, {
      paint: (c) => (c.p.y < 0.69 ? ['accent', C.limeDeep] : null),
    });
  }
  // Lime rope belt with a knot and tassels
  m.add(ribbon(ts, { lo: () => 0.85, hi: () => 0.89, nu: 100, nv: 1, out: 0.04 }), 'accent', C.lime, {
    paint: (c) => (frac(c.p.y * 120 + around(c.p) * 6) < 0.3 ? ['accent', C.limeDeep] : null),
  });
  const kn = ts.at(0.87, 0.15, 0.05);
  m.add(sphere(0.024, 10, 8), 'accent', C.lime, { at: { p: kn.p.toArray() } });
  for (const s of [-1, 1]) {
    const top = kn.p.clone().add(V3(s * 0.02, -0.02, -0.005));
    m.add(rod(top.toArray(), top.clone().add(V3(s * 0.012, -0.12, 0)).toArray(), 0.006, 6), 'accent', C.lime);
    m.add(cone(0.02, 0.06, 10), 'accent', C.lime, { at: { p: top.clone().add(V3(s * 0.014, -0.15, 0)).toArray() } });
  }
  // Chest cords hanging tassels (sheet detail)
  for (const s of [-1, 1]) {
    const a = ts.at(1.3, s * 0.45, 0.03).p;
    m.add(tube([a.toArray(), [a.x * 0.6, 1.2, a.z - 0.02], [0, 1.15, a.z - 0.015]], 0.006, { seg: 6, samples: 14 }), 'accent', C.lime);
  }
  // Sode: big rectangular shoulder guards made of stacked plates
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      m.add(box(0.03, 0.045, 0.19, 0.008), 'secondary', i % 2 ? C.olive : C.oliveLight, {
        at: { p: [s * (0.3 + i * 0.012), 1.36 - i * 0.05, 0.0], r: [0, 0, s * -0.32] },
        paint: (c) => (c.p.y < 1.36 - i * 0.05 - 0.018 ? ['accent', C.lime] : null),
      });
    }
  }
  // Wide kimono sleeves with armoured forearms (kote)
  const sOpts = { r: 0.09, taper: 1.05, cuff: 1.12, puff: 0.18 };
  m.add(sleeve(sOpts), 'dark', C.black, { mirror: true });
  const ss = sleeveSurface(sOpts);
  m.add(patch(ss, (u, v) => [lerp(0.6, 0.96, v), (u - 0.5) * 1.6 - Math.PI / 2 + 0.2], { nu: 10, nv: 6, out: 0.012 }), 'secondary', C.olive, { mirror: true });
  hand(m, { slot: 'dark', color: C.black, style: 'glove', cuff: { r: 0.058, h: 0.04, slot: 'accent', color: C.lime } });
  return m;
}

export function bottom_samurai_hakama() {
  const m = new Model('bottom_samurai_hakama');
  m.add(pelvis({ loose: 1.15 }), 'dark', C.black);
  const lOpts = { loose: 1.45, flare: 1.4, hemY: 0.16 };
  const pleats = (th, v) => 1 + 0.035 * Math.pow(Math.abs(Math.sin(th * 7)), 0.7);
  m.add(leg({ ...lOpts, seg: 42, disp: pleats }), 'dark', C.black, { mirror: true });
  // White mountain print near the hem
  const ls = legSurface(lOpts);
  m.add(ribbon(ls, { lo: () => 0.25, hi: (a) => ridge(a * 0.12 + 3, 0.29, 0.12, 0.11, 5), nu: 160, nv: 3, out: 0.02 }), 'white', C.white, { mirror: true });
  m.add(ribbon(ls, { lo: () => 0.215, hi: () => 0.235, nu: 80, nv: 1, out: 0.02 }), 'white', C.grey, { mirror: true });
  // Lime ties at the waist
  m.add(torus(0.18, 0.012, 6, 40), 'accent', C.lime, { at: { p: [0, 0.94, 0.004], r: [Math.PI / 2, 0, 0], s: [1.2, 0.86, 1] } });
  return m;
}

export function feet_samurai_tabi() {
  const m = new Model('feet_samurai_tabi');
  const sh = shoe({ len: 0.3, width: 0.11, soleH: 0.03, shaftH: 0.24, chunk: 0.95, shaftR: 0.06, toeUp: 0.004 });
  m.add(sh.sole, 'dark', C.lacquer, { mirror: true });
  m.add(sh.upper, 'white', C.white, {
    mirror: true,
    paint: (c) => (Math.abs(c.p.x - Math.sign(c.p.x) * (BODY.legX - 0.018)) < 0.004 && c.p.z < sh.toeZ + 0.06 ? ['dark', C.black] : null),
  });
  m.add(sh.shaft, 'dark', C.black, { mirror: true, paint: (c) => (c.p.y > 0.21 ? ['accent', C.lime] : null) });
  // Sandal thong straps
  const x = BODY.legX;
  m.add(tube([[x - 0.05, 0.035, -0.05], [x - 0.018, 0.075, -0.13], [x + 0.05, 0.035, -0.05]], 0.008, { seg: 6, samples: 16, rz: 0.012, n: 3 }), 'accent', C.limeDeep, { mirror: true });
  m.add(box(0.13, 0.018, 0.33, 0.008), 'dark', '#3a2e22', { at: { p: [x, 0.009, -0.035] }, mirror: true });
  return m;
}
