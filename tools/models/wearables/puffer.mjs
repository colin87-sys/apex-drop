// Set 10 — APEX PUFFER: flame crown over a puffer hood with goggles, gold/orange flame puffer,
// matching puffy pants, cream moon boots.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoSurface, sleeve, sleeveSurface, hand, pelvis, leg, legSurface, shoe, face, goggles, around, headFrontZ,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, frac, mix, shade, extrude, strap, quiltDisp, ribbon, patch,
} from './common.mjs';

const C = {
  gold: '#f2b21d',
  goldDeep: '#d38a12',
  orange: '#f0661c',
  red: '#d6311f',
  yellow: '#ffd23a',
  cream: '#eee3cc',
  creamDeep: '#cfc1a3',
  black: '#191a1e',
  skin: '#e0a882',
  steel: '#c3c8cf',
};

/** Flame tongues: is (a, y) inside a flame shape rising from base? */
const flameTop = (a, base, h, period = 0.55, seed = 1) => {
  const k = Math.floor(a / period);
  const amp = h * (0.55 + 0.45 * hash(k, seed));
  return base + amp * Math.pow(tri(a, period), 1.6);
};

export function head_crown_flame() {
  const m = new Model('head_crown_flame');
  m.add(cyl(0.056, 0.06, 0.14, 16), 'detail', C.skin, { at: { p: [0, 0.0, 0.012] } });
  m.add(blob(HEAD.rx, HEAD.ry, HEAD.rz, { seg: 26, rings: 14 }), 'detail', C.skin, { at: { p: HEAD.c.toArray() } });
  // Puffy orange hood around the face (open oval front)
  const hood = loft(
    [
      { c: [0, 0.02, 0.03], rx: 0.17, rz: 0.17 },
      { c: [0, 0.14, 0.02], rx: 0.185, rz: 0.18 },
      { c: [0, 0.27, 0.01], rx: 0.175, rz: 0.175 },
      { c: [0, 0.35, 0.015], rx: 0.13, rz: 0.13 },
    ],
    {
      seg: 48,
      steps: 6,
      caps: [true, 'dome'],
      domeScale: 0.5,
      disp: (th, v) => {
        // recess the front so the face shows through an oval opening
        const front = Math.cos(th - Math.PI / 2);
        const open = smooth(0.55, 0.8, front) * smooth(0.05, 0.25, v) * smooth(0.9, 0.7, v);
        return quiltDisp({ rows: 4, amp: 0.08 })(th, v) * (1 - 0.5 * open);
      },
    }
  );
  m.add(hood, 'accent', C.orange);
  // High collar covering the mouth (gold)
  m.add(loft([{ c: [0, 0.0, 0.0], rx: 0.17, rz: 0.17 }, { c: [0, 0.07, -0.005], rx: 0.165, rz: 0.17 }, { c: [0, 0.11, -0.01], rx: 0.15, rz: 0.16 }], { seg: 40, steps: 3, caps: [true, false], disp: quiltDisp({ rows: 2, amp: 0.06 }) }), 'primary', C.gold);
  goggles(m, { y: 0.2, lens: '#ff8a1c', frame: C.black, strap: C.black, push: 0.012 });
  // Flame crown: ring of flame spikes in red -> orange -> yellow
  const crown = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const h = 0.11 + 0.05 * hash(i, 4);
    const flame = extrude([[-0.045, 0], [0.045, 0], [0.03, h * 0.45], [0.012, h * 0.35], [0.0, h], [-0.015, h * 0.42], [-0.03, h * 0.55]], 0.018, { bevelT: 0.006, bevelS: 0.006 });
    m.add(flame, 'primary', C.gold, {
      at: { p: [Math.sin(a) * 0.12, 0.33, -Math.cos(a) * 0.12 + 0.015], r: [0, -a, 0] },
      paint: (c) => (c.p.y < 0.36 ? ['detail', C.red] : c.p.y < 0.4 ? ['accent', C.orange] : ['primary', C.yellow]),
    });
  }
  m.add(torus(0.125, 0.016, 8, 36), 'detail', C.red, { at: { p: [0, 0.335, 0.015], r: [Math.PI / 2, 0, 0] } });
  return m;
}

export function top_puffer_down() {
  const m = new Model('top_puffer_down');
  const opts = { bulk: 1.28, hemY: 0.72, hemFlare: 1.02, collarR: 0.13, collarH: 0.08, collarY: 1.5, chestFwd: 0.02 };
  m.add(torso({ ...opts, seg: 64, disp: quiltDisp({ rows: 7, amp: 0.07 }) }), 'primary', C.gold, {
    paint: (c) => (c.n.z < 0 && Math.abs(c.p.x) < 0.01 && c.p.y < 1.48 ? ['dark', C.black] : null),
  });
  const ts = torsoSurface(opts);
  // Flame graphic licking up from the hem: red base, orange flames, yellow tips
  m.add(ribbon(ts, { lo: () => 0.73, hi: (a) => flameTop(a, 0.92, 0.2, 0.5, 1), nu: 280, nv: 4, out: 0.022 }), 'accent', C.orange);
  m.add(ribbon(ts, { lo: () => 0.73, hi: (a) => flameTop(a + 0.25, 0.83, 0.13, 0.5, 2), nu: 280, nv: 3, out: 0.026 }), 'detail', C.red);
  // Cream chest harness: two straps over the shoulders and a chest bar with a black buckle
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const y = lerp(1.5, 0.78, t);
      pts.push(ts.at(Math.min(y, 1.42), s * 0.4, 0.045 + (y > 1.42 ? (y - 1.42) * 0.6 : 0)).p.toArray());
    }
    pts.unshift([s * 0.11, 1.48, 0.12]);
    m.add(tube(pts, 0.01, { seg: 6, samples: 40, rz: 0.03, n: 4 }), 'white', C.cream);
  }
  m.add(ribbon(ts, { a0: -0.42, a1: 0.42, lo: () => 1.18, hi: () => 1.215, nu: 30, nv: 1, out: 0.05 }), 'white', C.cream);
  const bk = ts.at(1.2, 0, 0.06);
  m.add(box(0.06, 0.045, 0.02, 0.008), 'dark', C.black, { at: { p: bk.p.toArray() } });
  m.add(box(0.03, 0.014, 0.022, 0.004), 'metal', C.steel, { at: { p: bk.p.clone().add(V3(0, 0, -0.004)).toArray() } });
  // Puffy quilted sleeves with flame cuffs
  const sOpts = { r: 0.1, taper: 0.9, cuff: 0.95, puff: 0.35 };
  m.add(sleeve({ ...sOpts, seg: 30, steps: 8, disp: quiltDisp({ rows: 5, amp: 0.09 }) }), 'primary', C.gold, { mirror: true });
  const ss = sleeveSurface(sOpts);
  m.add(ribbon(ss, { lo: () => 0.97, hi: (a) => 0.97 - (flameTop(a, 0.08, 0.22, 0.9, 3)), nu: 100, nv: 3, out: 0.025 }), 'accent', C.orange, { mirror: true });
  // Big collar
  m.add(loft([{ c: [0, 1.4, 0.015], rx: 0.17, rz: 0.15 }, { c: [0, 1.48, 0.02], rx: 0.16, rz: 0.15 }, { c: [0, 1.55, 0.025], rx: 0.145, rz: 0.14 }], { seg: 40, steps: 3, caps: [false, false], disp: quiltDisp({ rows: 2, amp: 0.05 }) }), 'primary', C.goldDeep);
  hand(m, { slot: 'accent', color: C.orange, style: 'mitt', scale: 1.15, cuff: { r: 0.075, h: 0.05, slot: 'dark', color: C.black } });
  return m;
}

export function bottom_puffer_pants() {
  const m = new Model('bottom_puffer_pants');
  m.add(pelvis({ loose: 1.18, disp: quiltDisp({ rows: 2, amp: 0.05 }) }), 'accent', C.orange);
  const lOpts = { loose: 1.38, flare: 1.08, hemY: 0.22 };
  m.add(leg({ ...lOpts, seg: 32, steps: 8, disp: quiltDisp({ rows: 6, amp: 0.08 }) }), 'accent', C.orange, { mirror: true });
  const ls = legSurface(lOpts);
  m.add(ribbon(ls, { lo: () => 0.22, hi: (a) => flameTop(a, 0.42, 0.22, 0.6, 7), nu: 140, nv: 3, out: 0.026 }), 'detail', C.red, { mirror: true });
  m.add(ribbon(ls, { lo: (a) => flameTop(a + 0.3, 0.6, 0.18, 0.6, 9), hi: () => 0.96, nu: 140, nv: 3, out: 0.026 }), 'primary', C.gold, { mirror: true });
  return m;
}

export function feet_moon_boots() {
  const m = new Model('feet_moon_boots');
  const sh = shoe({ len: 0.34, width: 0.15, soleH: 0.06, shaftH: 0.3, chunk: 1.35, shaftR: 0.082 });
  m.add(sh.sole, 'white', C.creamDeep, { mirror: true, paint: (c) => (Math.abs(c.p.y - 0.03) < 0.008 && Math.abs(c.n.y) < 0.6 ? ['accent', C.orange] : null) });
  m.add(sh.upper, 'white', C.cream, { mirror: true });
  m.add(sh.shaft, 'white', C.cream, { mirror: true, paint: (c) => (frac(c.p.y * 16) < 0.12 ? ['white', C.creamDeep] : null) });
  // Orange straps + logo
  const x = BODY.legX;
  for (const y of [0.13, 0.22]) {
    m.add(torus(0.096, 0.012, 6, 30), 'accent', C.orange, { at: { p: [x, y, 0.03], r: [Math.PI / 2, 0, 0], s: [1, 1.06, 1] }, mirror: true });
    m.add(box(0.03, 0.026, 0.014, 0.004), 'dark', C.black, { at: { p: [x + 0.093, y, 0.02], r: [0, Math.PI / 2, 0] }, mirror: true });
  }
  m.add(loft([{ c: [x, 0.28, 0.03], rx: 0.09, rz: 0.098 }, { c: [x, 0.32, 0.03], rx: 0.094, rz: 0.1 }], { seg: 28, steps: 2 }), 'white', C.creamDeep, { mirror: true });
  return m;
}
