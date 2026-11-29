// Set 3 — DJ MELLO: white LED screen head, white bomber with cyan piping, track pants, LED high-tops.
import {
  Model, V3, TAU, BODY, HEAD, torso, torsoPoint, sleeve, hand, pelvis, leg, shoe, around,
  box, blob, cyl, rod, tube, torus, cone, loft, sphere, tri, hash, lerp, smooth, frac, mix, shade, foldDisp, extrude, armBand,
  gridSurface, orientOutward, torsoSurface, sleeveSurface, legSurface, ribbon, patch,
} from './common.mjs';

const C = {
  white: '#eef1f5',
  shadow: '#cfd6df',
  black: '#15161b',
  cyan: '#38f2ff',
  pink: '#ff4fb8',
  purple: '#9b5cff',
  grey: '#8d96a3',
};

export function head_marshmello() {
  const m = new Model('head_marshmello');
  m.add(cyl(0.056, 0.06, 0.14, 16), 'dark', C.black, { at: { p: [0, 0.0, 0.012] } });
  // Rounded drum head
  const keys = [];
  const H = 0.33;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const r = 0.175 * (t < 0.12 ? lerp(0.82, 1, t / 0.12) : t > 0.88 ? lerp(1, 0.84, (t - 0.88) / 0.12) : 1);
    keys.push({ c: [0, 0.035 + t * H, 0.0], rx: r, rz: r * 0.97, n: 2.25, steps: 3 });
  }
  m.add(loft(keys, { seg: 48, steps: 3, caps: ['dome', 'dome'], domeScale: 0.25 }), 'white', C.white, {
    paint: (c) => (c.p.y < 0.07 || c.p.y > 0.34 ? ['white', C.shadow] : null),
  });
  // Black screen panel wrapping the front
  const rows = [];
  for (let i = 0; i <= 10; i++) {
    const y = lerp(0.11, 0.29, i / 10);
    const row = [];
    for (let j = 0; j <= 20; j++) {
      const a = lerp(-0.95, 0.95, j / 20);
      row.push(V3(Math.sin(a) * 0.179, y, -Math.cos(a) * 0.175));
    }
    for (let j = 20; j >= 0; j--) {
      const a = lerp(-0.95, 0.95, j / 20);
      row.push(V3(Math.sin(a) * 0.168, y, -Math.cos(a) * 0.164));
    }
    rows.push(row);
  }
  m.add(orientOutward(gridSurface(rows, { wrap: true, capStart: true, capEnd: true })), 'dark', C.black, {
    paint: (c) => {
      if (c.n.z > -0.3) return null;
      // LED waveform: bars of varying height across the screen
      const a = Math.atan2(c.p.x, -c.p.z);
      const col = Math.floor((a + 0.95) / 0.075);
      const amp = 0.012 + 0.055 * Math.pow(Math.abs(Math.sin(col * 1.7) * Math.cos(col * 0.6)), 0.8);
      const gap = frac((a + 0.95) / 0.075) < 0.28;
      if (!gap && Math.abs(c.p.y - 0.2) < amp && Math.abs(a) < 0.8) return ['emissive', C.cyan];
      return null;
    },
  });
  // Bezel
  m.add(tube([[-0.165, 0.105, -0.07], [-0.11, 0.105, -0.142], [0, 0.105, -0.18], [0.11, 0.105, -0.142], [0.165, 0.105, -0.07]], 0.006, { seg: 6, samples: 20 }), 'emissive', C.cyan);
  m.add(tube([[-0.165, 0.295, -0.07], [-0.11, 0.295, -0.142], [0, 0.295, -0.18], [0.11, 0.295, -0.142], [0.165, 0.295, -0.07]], 0.006, { seg: 6, samples: 20 }), 'emissive', C.cyan);
  // Headphones: cups with glowing rings + band over the top
  for (const s of [-1, 1]) {
    m.add(cyl(0.075, 0.075, 0.05, 28), 'dark', C.black, { at: { p: [s * 0.19, 0.19, 0.01], r: [0, 0, Math.PI / 2] } });
    m.add(cyl(0.06, 0.06, 0.02, 28), 'white', C.white, { at: { p: [s * 0.218, 0.19, 0.01], r: [0, 0, Math.PI / 2] } });
    m.add(torus(0.064, 0.008, 8, 32), 'emissive', C.cyan, { at: { p: [s * 0.226, 0.19, 0.01], r: [0, Math.PI / 2, 0] } });
    m.add(torus(0.032, 0.006, 8, 24), 'emissive', C.cyan, { at: { p: [s * 0.23, 0.19, 0.01], r: [0, Math.PI / 2, 0] } });
  }
  const band = [];
  for (let i = 0; i <= 12; i++) {
    const a = lerp(-Math.PI / 2, Math.PI / 2, i / 12);
    band.push([Math.sin(a) * 0.2, 0.19 + Math.cos(a) * 0.195, 0.03]);
  }
  m.add(tube(band, 0.016, { seg: 8, samples: 30, rz: 0.03, n: 3 }), 'dark', C.black);
  return m;
}


export function top_dj_bomber() {
  const m = new Model('top_dj_bomber');
  const opts = { bulk: 1.16, hemFlare: 0.97, collarR: 0.098, collarH: 0.05, collarY: 1.47 };
  m.add(torso({ ...opts, disp: (th, v) => 1 + 0.03 * Math.pow(Math.abs(Math.sin(v * Math.PI * 9)), 0.6) * (v > 0.12 && v < 0.75 ? 1 : 0) }), 'white', C.white, {
    paint: (c) => (c.p.y < 0.8 || c.p.y > 1.42 ? ['dark', C.black] : null),
  });
  // Open front: black tee panel, cyan piping on both zip edges, equaliser graphic
  const ts = torsoSurface(opts);
  m.add(patch(ts, (u, v) => [lerp(0.8, 1.43, v), lerp(-0.4, 0.4, u) * lerp(1, 0.75, v)], { nu: 16, nv: 20, out: 0.022 }), 'dark', C.black);
  for (const s of [-1, 1]) {
    m.add(patch(ts, (u, v) => [lerp(0.8, 1.43, v), s * (0.43 * lerp(1, 0.75, v)) + (u - 0.5) * 0.06], { nu: 2, nv: 20, out: 0.03 }), 'emissive', C.cyan);
  }
  for (let i = 0; i < 9; i++) {
    const a = lerp(-0.26, 0.26, i / 8);
    const h = 0.025 + 0.06 * Math.abs(Math.sin(i * 2.1 + 0.4));
    const base = ts.at(1.04 + h / 2, a, 0.026);
    const g = box(0.016, h, 0.006, 0.002);
    m.add(g, 'emissive', i % 3 === 0 ? C.cyan : i % 2 ? C.pink : C.purple, { at: { p: base.p.toArray(), r: [0, -a * 0.9, 0] } });
  }
  const sOpts = { r: 0.086, taper: 0.88, cuff: 0.9, puff: 0.3 };
  m.add(sleeve({ ...sOpts, disp: (th, v) => 1 + 0.035 * Math.pow(Math.abs(Math.sin(v * Math.PI * 7)), 0.6) }), 'white', C.white, {
    mirror: true,
    paint: (c) => ((1.33 - c.p.y) / 0.47 > 0.9 ? ['dark', C.black] : null),
  });
  const ss = sleeveSurface(sOpts);
  m.add(patch(ss, (u, v) => [lerp(0.08, 0.86, v), Math.PI / 2 + (u - 0.5) * 0.3], { nu: 2, nv: 30, out: 0.014 }), 'emissive', C.cyan, { mirror: true });
  // Rib cuffs with cyan trim, chest headphone badge
  m.add(armBand(0.88, 0.072, 0.012), 'emissive', C.cyan, { mirror: true });
  const bp = torsoPoint(opts, 1.22, 0.5, 0.004);
  m.add(cyl(0.03, 0.03, 0.01, 18), 'emissive', C.cyan, { at: { p: bp.p.toArray(), r: [Math.PI / 2, 0.5, 0] } });
  m.add(cyl(0.022, 0.022, 0.012, 18), 'dark', C.black, { at: { p: bp.p.clone().addScaledVector(bp.n, 0.003).toArray(), r: [Math.PI / 2, 0.5, 0] } });
  hand(m, { slot: 'dark', color: C.black, style: 'glove' });
  return m;
}

export function bottom_dj_track() {
  const m = new Model('bottom_dj_track');
  m.add(pelvis({ loose: 1.08 }), 'white', C.white, { paint: (c) => (c.p.y > 0.93 ? ['dark', C.black] : null) });
  const gather = (th, v) => 1 + 0.035 * Math.sin(th * 5 + v * 22) * smooth(0.82, 1, v) + 0.015 * Math.sin(th * 3 + v * 9);
  const lOpts = { loose: 1.25, flare: 0.86, hemY: 0.19 };
  m.add(leg({ ...lOpts, disp: gather }), 'white', C.white, {
    mirror: true,
    paint: (c) => (c.p.y < 0.24 ? ['dark', C.black] : null),
  });
  const ls = legSurface(lOpts);
  for (const off of [-0.07, 0.07]) {
    m.add(patch(ls, (u, v) => [lerp(0.93, 0.27, v), Math.PI / 2 + off + (u - 0.5) * 0.08], { nu: 1, nv: 30, out: 0.014 }), 'emissive', C.cyan, { mirror: true });
  }
  for (const s of [-1, 1]) m.add(tube([[s * 0.03, 0.94, -0.14], [s * 0.035, 0.87, -0.146]], 0.005, { seg: 5, samples: 6 }), 'emissive', C.cyan);
  return m;
}

export function feet_led_hightops() {
  const m = new Model('feet_led_hightops');
  const sh = shoe({ len: 0.31, width: 0.125, soleH: 0.05, shaftH: 0.27, chunk: 1.12, shaftR: 0.068 });
  m.add(sh.sole, 'white', C.white, { mirror: true, paint: (c) => (Math.abs(c.p.y - 0.022) < 0.011 && Math.abs(c.n.y) < 0.6 ? ['emissive', C.cyan] : null) });
  m.add(sh.upper, 'dark', C.black, { mirror: true, paint: (c) => (c.p.z < sh.toeZ + 0.06 ? ['white', C.white] : null) });
  m.add(sh.shaft, 'dark', C.black, { mirror: true, paint: (c) => (c.p.y > 0.24 ? ['white', C.white] : Math.abs(c.n.x) > 0.6 && Math.abs(c.p.y - 0.16) < 0.014 ? ['emissive', C.cyan] : null) });
  for (let i = 0; i < 5; i++) {
    m.add(box(0.05, 0.007, 0.01, 0.003), 'white', '#ffffff', { at: { p: [BODY.legX, 0.11 + i * 0.03, -0.075 + i * 0.018], r: [0.5, 0, 0] }, mirror: true });
  }
  return m;
}
