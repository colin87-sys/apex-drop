// Set 8 — FROST VIKING: horned iron helm with braids, fur mantle over leather armour, breeches, fur boots.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoSurface, sleeve, sleeveSurface, hand, pelvis, leg, legSurface, shoe, headBase, face, around, headFrontZ,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, frac, mix, shade, extrude, strap, armBand, furDisp, ribbon, patch, zigRibbon,
} from './common.mjs';

const C = {
  iron: '#5c6168',
  ironDark: '#3c4047',
  steel: '#a9b0b8',
  horn: '#efe4c8',
  hornTip: '#cbb68a',
  skin: '#e2ad8a',
  hair: '#d9d2c4',
  fur: '#8c7c6a',
  furLight: '#c9bca8',
  furDark: '#5a4c40',
  leather: '#6f4a2e',
  leatherDark: '#45301f',
  cloth: '#2a2420',
  gold: '#d6a23e',
  wool: '#ded6c6',
};

export function head_viking() {
  const m = new Model('head_viking');
  headBase(m, { skin: C.skin });
  face(m, { skin: C.skin, eye: '#2a3b4f', brow: '#b8ad9a', mouth: '#a4584c', smile: false });
  // Long pale hair down the back + two braids over the shoulders
  m.add(blob(0.15, 0.17, 0.14, { seg: 26, rings: 14, disp: (d) => (d.z < -0.3 ? 0.0 : 1) }), 'detail', C.hair, { at: { p: [0, 0.14, 0.02] } });
  for (const s of [-1, 1]) {
    const pts = [[s * 0.12, 0.17, -0.02], [s * 0.15, 0.06, -0.06], [s * 0.15, -0.06, -0.1], [s * 0.14, -0.2, -0.13]];
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const p = pts[Math.min(3, Math.floor(t * 3))];
      const q = pts[Math.min(3, Math.floor(t * 3) + 1)];
      const f = t * 3 - Math.floor(t * 3);
      const c = [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)];
      m.add(blob(0.026, 0.032, 0.024, { seg: 10, rings: 8 }), 'detail', C.hair, { at: { p: c, r: [0, 0, (i % 2 ? 0.4 : -0.4)] } });
    }
    m.add(cyl(0.02, 0.02, 0.025, 10), 'detail', C.leather, { at: { p: [s * 0.14, -0.22, -0.135] } });
  }
  // Iron helm: dome with a rim band, crest ridge, nose guard and rivets
  m.add(blob(0.15, 0.13, 0.158, { seg: 36, rings: 16, disp: (d) => (d.y < -0.05 ? 0.0 : 1) }), 'metal', C.iron, {
    at: { p: [0, 0.235, HEAD.c.z + 0.008] },
    paint: (c) => (Math.abs(c.p.x) < 0.012 ? ['metal', C.steel] : null),
  });
  m.add(torus(0.15, 0.018, 8, 44), 'metal', C.ironDark, { at: { p: [0, 0.24, HEAD.c.z + 0.008], r: [Math.PI / 2, 0, 0], s: [1, 1.05, 1] } });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    m.add(sphere(0.008, 6, 4), 'metal', C.steel, { at: { p: [Math.sin(a) * 0.162, 0.245, HEAD.c.z + 0.008 - Math.cos(a) * 0.17] } });
  }
  m.add(box(0.026, 0.1, 0.014, 0.006), 'metal', C.ironDark, { at: { p: [0, 0.19, headFrontZ(0.19) - 0.024] } });
  // Fur trim around the helm
  m.add(loft([{ c: [0, 0.205, HEAD.c.z + 0.01], rx: 0.16, rz: 0.168 }, { c: [0, 0.225, HEAD.c.z + 0.01], rx: 0.165, rz: 0.172 }], { seg: 40, steps: 2, caps: [false, false], disp: furDisp({ rows: 1, spikes: 26, amp: 0.1, seed: 2 }) }), 'detail', C.fur, {
    paint: (c) => (c.n.z < -0.6 && Math.abs(c.p.x) < 0.05 ? ['detail', C.furDark] : null),
  });
  // Horns curving up and out
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push([s * (0.14 + t * 0.13), 0.28 + Math.sin(t * 2.2) * 0.12, 0.0 - t * 0.04]);
    }
    m.add(tube(pts, (t) => lerp(0.04, 0.006, Math.pow(t, 0.9)), { seg: 12, samples: 26 }), 'white', C.horn, {
      paint: (c) => (Math.abs(c.p.x) > 0.24 ? ['white', C.hornTip] : null),
    });
    m.add(torus(0.042, 0.009, 6, 18), 'metal', C.gold, { at: { p: [s * 0.145, 0.285, 0.0], r: [0, Math.PI / 2, 0.2 * s] } });
  }
  return m;
}

export function top_viking_armor() {
  const m = new Model('top_viking_armor');
  const opts = { bulk: 1.14, hemY: 0.68, hemFlare: 1.15, collarR: 0.1, collarH: 0.03, collarY: 1.44 };
  // Leather tunic with a dark cloth skirt below the belt
  m.add(torso({ ...opts, disp: (th, v) => 1 + 0.02 * Math.sin(th * 14) * (v < 0.18 ? 1 : 0) }), 'secondary', C.leather, {
    paint: (c) => (c.p.y < 0.86 ? ['dark', C.cloth] : null),
  });
  const ts = torsoSurface(opts);
  // Gold chevron on the skirt panel (sheet detail)
  m.add(ribbon(ts, { a0: -0.45, a1: 0.45, lo: (a) => 0.74 + Math.abs(a) * 0.18, hi: (a) => 0.775 + Math.abs(a) * 0.18, nu: 30, nv: 1, out: 0.008 }), 'accent', C.gold);
  // Studded leather chest plates
  for (const s of [-1, 1]) {
    m.add(patch(ts, (u, v) => [lerp(1.02, 1.26, v), s * lerp(0.08, 0.7, u)], { nu: 10, nv: 8, out: 0.012 }), 'secondary', C.leatherDark);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const q = ts.at(1.06 + j * 0.13, s * (0.2 + i * 0.2), 0.02);
      m.add(sphere(0.009, 6, 4), 'metal', C.steel, { at: { p: q.p.toArray() } });
    }
  }
  // Belt with a big buckle
  m.add(ribbon(ts, { lo: () => 0.86, hi: () => 0.92, nu: 80, nv: 1, out: 0.016 }), 'detail', C.leatherDark);
  const bk = ts.at(0.89, 0, 0.022);
  m.add(box(0.07, 0.06, 0.016, 0.008), 'metal', C.gold, { at: { p: bk.p.toArray() } });
  m.add(box(0.04, 0.03, 0.02, 0.004), 'detail', C.leatherDark, { at: { p: bk.p.toArray() } });
  // Thick fur mantle over the shoulders and back
  const mantle = loft(
    [
      { c: [0, 1.12, 0.03], rx: 0.27, rz: 0.2, n: 2.2 },
      { c: [0, 1.3, 0.02], rx: 0.3, rz: 0.21, n: 2.4 },
      { c: [0, 1.4, 0.015], rx: 0.22, rz: 0.17, n: 2.2 },
      { c: [0, 1.47, 0.015], rx: 0.13, rz: 0.12, n: 2 },
    ],
    { seg: 48, steps: 6, caps: [false, false], disp: furDisp({ rows: 5, spikes: 26, amp: 0.16, seed: 5 }) }
  );
  m.add(mantle, 'detail', C.fur, {
    paint: (c) => {
      const k = frac(c.p.y * 14 + 0.3 * hash(Math.floor(around(c.p) * 4), 3));
      return k < 0.35 ? ['detail', C.furLight] : null;
    },
  });
  // Steel pauldrons
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      m.add(blob(0.1 - i * 0.008, 0.03, 0.1, { seg: 22, rings: 8, disp: (d) => (d.y < 0 ? 0.6 : 1) }), 'metal', i === 0 ? C.steel : C.iron, {
        at: { p: [s * (0.27 + i * 0.03), 1.37 - i * 0.05, 0.0], r: [0, 0, s * -(0.45 + i * 0.12)] },
      });
    }
  }
  // Sleeves: dark cloth with leather bracers
  const sOpts = { r: 0.08, taper: 0.9, cuff: 1.0, puff: 0.1 };
  m.add(sleeve(sOpts), 'dark', C.cloth, { mirror: true });
  const ss = sleeveSurface(sOpts);
  m.add(patch(ss, (u, v) => [lerp(0.55, 0.98, v), (u - 0.5) * TAU], { nu: 28, nv: 4, out: 0.012 }), 'secondary', C.leather, { mirror: true });
  for (const t of [0.62, 0.78, 0.92]) m.add(patch(ss, (u, v) => [t + (v - 0.5) * 0.03, (u - 0.5) * TAU], { nu: 28, nv: 1, out: 0.016 }), 'metal', C.steel, { mirror: true });
  hand(m, { slot: 'detail', color: C.leatherDark, style: 'glove', scale: 1.05 });
  return m;
}

export function bottom_viking_breeches() {
  const m = new Model('bottom_viking_breeches');
  m.add(pelvis({ loose: 1.1 }), 'dark', C.cloth);
  const lOpts = { loose: 1.14, flare: 0.95 };
  m.add(leg({ ...lOpts, disp: (th, v) => 1 + 0.025 * Math.sin(th * 6 + v * 10) }), 'dark', C.cloth, { mirror: true });
  const ls = legSurface(lOpts);
  // Leather tassets hanging over the thighs
  for (const off of [-0.45, 0.0, 0.45]) {
    m.add(patch(ls, (u, v) => [lerp(0.9, 0.66, v), off + (u - 0.5) * 0.5], { nu: 6, nv: 6, out: 0.02 }), 'secondary', C.leather, {
      mirror: true,
      paint: (c) => (c.p.y < 0.69 ? ['secondary', C.leatherDark] : null),
    });
  }
  // Wool wraps on the shins
  for (let i = 0; i < 5; i++) {
    m.add(ribbon(ls, { lo: () => 0.26 + i * 0.05, hi: () => 0.285 + i * 0.05, nu: 40, nv: 1, out: 0.008 + i * 0.001 }), 'white', i % 2 ? C.wool : shade(C.wool, 0.88), { mirror: true });
  }
  return m;
}

export function feet_viking_boots() {
  const m = new Model('feet_viking_boots');
  const sh = shoe({ len: 0.32, width: 0.13, soleH: 0.04, shaftH: 0.24, chunk: 1.12, shaftR: 0.07 });
  m.add(sh.sole, 'dark', C.leatherDark, { mirror: true });
  m.add(sh.upper, 'secondary', C.leather, { mirror: true });
  m.add(sh.shaft, 'secondary', C.leather, { mirror: true });
  // Big fur cuff at the top of the boot
  const x = BODY.legX;
  m.add(loft([{ c: [x, 0.17, 0.03], rx: 0.09, rz: 0.1 }, { c: [x, 0.24, 0.03], rx: 0.105, rz: 0.115 }, { c: [x, 0.3, 0.03], rx: 0.095, rz: 0.1 }], { seg: 30, steps: 4, disp: furDisp({ rows: 3, spikes: 14, amp: 0.22, seed: 8, up: false }) }), 'detail', C.furLight, {
    mirror: true,
    paint: (c) => (hash(Math.floor(c.p.y * 40), Math.floor(around(V3(c.p.x - Math.sign(c.p.x) * x, 0, c.p.z)) * 7)) > 0.7 ? ['detail', C.fur] : null),
  });
  // Cross-laced straps
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      m.add(box(0.012, 0.09, 0.012, 0.004), 'detail', C.leatherDark, { at: { p: [x, 0.08 + i * 0.03, -0.075 + i * 0.02], r: [0.5, 0, s * 0.7] }, mirror: true });
    }
  }
  return m;
}
