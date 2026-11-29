// Set 7 — ALPINE YETI: horned shaggy head, white/blue fur body with a leather strap, furry legs, clawed paws.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoKeys, torsoSurface, sleeve, sleeveKeys, hand, pelvis, leg, legKeys, shoe, around,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, frac, mix, shade, extrude, strap, placeOn, furDisp, ribbon,
} from './common.mjs';

const C = {
  fur: '#eef3f7',
  furShade: '#c9d6e2',
  blue: '#6f9fd6',
  blueDeep: '#4a78b4',
  horn: '#8fd3f2',
  face: '#1b2230',
  eye: '#43e6ff',
  claw: '#5fc7ef',
  leather: '#6b4a32',
  leatherDark: '#4a3122',
  steel: '#b9c0c9',
};

/** Fur painter: white fur with blue chevron patches (by height / angle bands). */
function furPaint(seed = 1, chevY = [], width = 0.05) {
  return (c) => {
    const a = around(c.p);
    for (const y0 of chevY) {
      const yy = y0 + Math.abs(Math.sin(a)) * 0.0 - Math.abs(frac(a / 0.9 + 0.5) - 0.5) * 0.18;
      if (c.p.y < yy + width && c.p.y > yy - width * 0.2) return ['secondary', C.blue];
    }
    return hash(Math.floor(c.p.y * 30), Math.floor(a * 6), seed) > 0.8 ? ['white', C.furShade] : null;
  };
}

export function head_yeti_horned() {
  const m = new Model('head_yeti_horned');
  // Shaggy head: big fur ball with downward tufts, wider at the cheeks
  const g = loft(
    [
      { c: [0, -0.06, 0.02], rx: 0.15, rz: 0.15 },
      { c: [0, 0.06, 0.0], rx: 0.2, rz: 0.18 },
      { c: [0, 0.2, -0.005], rx: 0.205, rz: 0.185 },
      { c: [0, 0.33, 0.0], rx: 0.17, rz: 0.16 },
      { c: [0, 0.41, 0.01], rx: 0.09, rz: 0.09 },
    ],
    { seg: 44, steps: 7, caps: [true, 'dome'], domeScale: 0.6, disp: furDisp({ rows: 7, spikes: 14, amp: 0.2, seed: 3 }) }
  );
  m.add(g, 'white', C.fur, {
    paint: (c) => {
      const a = around(c.p);
      // blue chevron bands on the brow and cheeks
      const v = Math.abs(frac(a / 0.8 + 0.5) - 0.5);
      if (Math.abs(c.p.y - (0.3 - v * 0.12)) < 0.03 && c.n.z < 0.2) return ['secondary', C.blue];
      if (Math.abs(c.p.y - (0.05 - v * 0.1)) < 0.025) return ['secondary', C.blueDeep];
      return hash(Math.floor(c.p.y * 40), Math.floor(a * 7), 7) > 0.82 ? ['white', C.furShade] : null;
    },
  });
  // Dark face mask (recessed oval) with glowing eyes, nose and fangs
  m.add(blob(0.13, 0.11, 0.06, { seg: 26, rings: 14 }), 'detail', C.face, { at: { p: [0, 0.165, -0.165] } });
  for (const s of [-1, 1]) {
    m.add(blob(0.026, 0.016, 0.012, { seg: 12, rings: 8 }), 'emissive', C.eye, { at: { p: [s * 0.05, 0.195, -0.218], r: [0, 0, s * -0.25] } });
    m.add(box(0.06, 0.016, 0.02, 0.006), 'detail', '#0f141e', { at: { p: [s * 0.052, 0.222, -0.222], r: [0, 0, s * -0.3] } });
    m.add(cone(0.013, 0.04, 5), 'white', '#ffffff', { at: { p: [s * 0.04, 0.105, -0.222], r: [Math.PI, 0, 0] } });
  }
  m.add(blob(0.03, 0.018, 0.016, { seg: 12, rings: 8 }), 'detail', '#0a0d14', { at: { p: [0, 0.155, -0.226] } });
  // Icy blue curved horns
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push([s * (0.15 + t * 0.12 - t * t * 0.04), 0.3 + t * 0.12 + t * t * 0.08, 0.02 - t * 0.04]);
    }
    m.add(tube(pts, (t) => lerp(0.045, 0.006, t), { seg: 12, samples: 24, caps: [true, true] }), 'accent', C.horn, {
      paint: (c) => (frac(c.p.y * 28) < 0.25 ? ['accent', shade(C.horn, 0.82)] : null),
    });
  }
  return m;
}

export function top_yeti_vest() {
  const m = new Model('top_yeti_vest');
  const opts = { bulk: 1.24, hemY: 0.7, hemFlare: 1.1, collarR: 0.13, collarH: 0.04, collarY: 1.45, chestFwd: 0.02 };
  m.add(torso({ ...opts, seg: 56, disp: furDisp({ rows: 9, spikes: 20, amp: 0.2, seed: 1 }) }), 'white', C.fur, {
    paint: (c) => {
      const a = around(c.p);
      const v = Math.abs(frac(a / 0.75 + 0.5) - 0.5);
      for (const y0 of [1.28, 1.02, 0.8]) if (Math.abs(c.p.y - (y0 - v * 0.14)) < 0.028) return ['secondary', C.blue];
      return hash(Math.floor(c.p.y * 30), Math.floor(a * 8), 2) > 0.82 ? ['white', C.furShade] : null;
    },
  });
  const sOpts = { r: 0.1, taper: 0.95, cuff: 1.15, puff: 0.3 };
  m.add(sleeve({ ...sOpts, seg: 30, steps: 8, disp: furDisp({ rows: 8, spikes: 12, amp: 0.22, seed: 4, up: false }) }), 'white', C.fur, {
    mirror: true,
    paint: (c) => {
      const t = (1.33 - c.p.y) / 0.47;
      const a = around(c.p);
      if (Math.abs(t - 0.55 + Math.abs(frac(a / 0.9) - 0.5) * 0.2) < 0.05) return ['secondary', C.blue];
      return null;
    },
  });
  // Leather bandolier strap across the chest with a pouch (mountain logo)
  const ts = torsoSurface(opts);
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pts.push(ts.at(lerp(1.4, 0.86, t), lerp(-0.95, 0.75, t), 0.035).p.toArray());
  }
  m.add(tube(pts, 0.009, { seg: 6, samples: 50, rz: 0.03, n: 4, front: [0, 0, -1] }), 'detail', C.leather);
  for (const t of [0.25, 0.55]) {
    const q = ts.at(lerp(1.4, 0.86, t), lerp(-0.95, 0.75, t), 0.045);
    m.add(box(0.03, 0.03, 0.01, 0.003), 'metal', C.steel, { at: { p: q.p.toArray(), r: [0, lerp(-0.95, 0.75, t), 0.6] } });
  }
  // Belt + pouch with mountain emblem
  const bp = ts.at(0.86, 0.0, 0.06);
  m.add(ribbon(ts, { lo: () => 0.82, hi: () => 0.9, nu: 80, nv: 1, out: 0.05 }), 'detail', C.leatherDark);
  m.add(box(0.2, 0.12, 0.07, 0.025, 3), 'detail', C.leather, { at: { p: bp.p.toArray() }, paint: (c) => (c.p.y > 0.9 ? ['detail', C.leatherDark] : null) });
  const logo = extrude([[-0.06, -0.03], [-0.025, 0.025], [-0.01, 0.005], [0.015, 0.04], [0.06, -0.03]], 0.006);
  m.add(logo, 'white', '#e8ecef', { at: { p: [bp.p.x, 0.84, bp.p.z - 0.04] } });
  // Big hands: dark palms with blue claws
  hand(m, { slot: 'detail', color: '#2a3446', style: 'claw', scale: 1.35, nails: ['accent', C.claw], cuff: { r: 0.09, h: 0.06, slot: 'white', color: C.fur } });
  return m;
}


export function bottom_yeti_fur() {
  const m = new Model('bottom_yeti_fur');
  m.add(pelvis({ loose: 1.15 }), 'white', C.fur);
  const lOpts = { loose: 1.32, flare: 1.18, hemY: 0.17 };
  m.add(leg({ ...lOpts, seg: 30, steps: 8, disp: furDisp({ rows: 9, spikes: 12, amp: 0.2, seed: 6, up: false }) }), 'white', C.fur, {
    mirror: true,
    paint: (c) => {
      const a = around(V3(c.p.x - Math.sign(c.p.x) * 0.13, 0, c.p.z));
      const v = Math.abs(frac(a / 0.9 + 0.5) - 0.5);
      for (const y0 of [0.74, 0.46]) if (Math.abs(c.p.y - (y0 - v * 0.12)) < 0.03) return ['secondary', C.blue];
      return hash(Math.floor(c.p.y * 30), Math.floor(a * 6), 9) > 0.82 ? ['white', C.furShade] : null;
    },
  });
  return m;
}

export function feet_yeti_paws() {
  const m = new Model('feet_yeti_paws');
  for (const s of [1]) {
    const x = BODY.legX;
    // Big furry paw
    const paw = blob(0.085, 0.07, 0.15, { seg: 26, rings: 14, disp: (d) => (d.y < -0.4 ? 0.85 : 1) * (1 + 0.08 * Math.pow(Math.abs(Math.sin(Math.atan2(d.x, d.z) * 9)), 2) * (d.y > -0.2 ? 1 : 0)) });
    m.add(paw, 'white', C.fur, { at: { p: [x, 0.07, -0.05] }, mirror: true, paint: (c) => (c.p.y < 0.025 ? ['detail', '#2a3446'] : null) });
    // Ankle fur cuff
    m.add(loft([{ c: [x, 0.08, 0.0], rx: 0.09, rz: 0.1 }, { c: [x, 0.17, 0.01], rx: 0.1, rz: 0.11 }, { c: [x, 0.27, 0.02], rx: 0.09, rz: 0.1 }], { seg: 28, steps: 5, disp: furDisp({ rows: 4, spikes: 12, amp: 0.2, seed: 2, up: false }) }), 'white', C.fur, { mirror: true });
    // Toes + claws
    for (let i = 0; i < 4; i++) {
      const tx = x + lerp(-0.055, 0.055, i / 3);
      m.add(blob(0.026, 0.028, 0.03, { seg: 12, rings: 8 }), 'white', C.fur, { at: { p: [tx, 0.04, -0.18] }, mirror: true });
      m.add(cone(0.011, 0.05, 6), 'accent', C.claw, { at: { p: [tx, 0.03, -0.215], r: [-Math.PI / 2 - 0.35, 0, 0] }, mirror: true });
    }
  }
  return m;
}
