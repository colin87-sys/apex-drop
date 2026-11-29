// APEX DROP — vehicle models (snowboard, skis, downhill MTB, rocket wingsuit).
// Matches the vehicle concept sheet: navy/teal/orange board with black bindings,
// orange/white/red skis, teal DH bike with gold/orange fork and orange coil,
// black wingsuit with teal/coral panels, cream piping and twin jets.

import {
  THREE, V3, TAU, Model, slab, loft, blob, box, cyl, rod, tube, torus, sphere, lathe, extrude,
  xf, mat4, col, mix, shade, tri, frac, hash, smooth, clamp, lerp, circlePts, gridSurface, orientOutward,
} from './lib/kit.mjs';

// ---------------------------------------------------------------------------
// Shared palette
// ---------------------------------------------------------------------------
const C = {
  navy: '#14285a',
  navyDeep: '#0d1a3d',
  teal: '#1cc3c4',
  tealDeep: '#0f8f95',
  orange: '#f47422',
  orangeHot: '#ff8a2a',
  black: '#17191d',
  rubber: '#23262c',
  steel: '#c9ced6',
  gunmetal: '#5d636d',
  white: '#f1eee6',
  red: '#dc3a27',
  maroon: '#5b1620',
  gold: '#d9a441',
  coral: '#ef7a5a',
  cream: '#e9dcc0',
  copper: '#b8743f',
};

// ---------------------------------------------------------------------------
// Snowboard binding (shared by the board). Built with toes pointing to +X,
// centred on its own origin, baseplate resting at y = 0.
// ---------------------------------------------------------------------------
function binding(m, at, { accent = C.teal } = {}) {
  const part = new Model('binding');
  // Baseplate + mounting disc
  part.add(box(0.25, 0.02, 0.125, 0.009), 'dark', C.black, { at: { p: [0.0, 0.01, 0] } });
  part.add(cyl(0.056, 0.058, 0.01, 24), 'metal', C.gunmetal, { at: { p: [0, 0.021, 0] } });
  for (const [dx, dz] of [[0.028, 0.028], [-0.028, 0.028], [0.028, -0.028], [-0.028, -0.028]]) {
    part.add(cyl(0.007, 0.007, 0.006, 8), 'metal', C.steel, { at: { p: [dx, 0.027, dz] } });
  }
  // Heel cup + highback: one curved shell wrapping the heel, leaning forward.
  const rows = [];
  const nh = 10;
  const na = 12;
  for (let i = 0; i <= nh; i++) {
    const t = i / nh;
    const h = 0.012 + t * 0.215;
    const span = lerp(1.25, 0.72, Math.pow(t, 1.6)); // half-angle of the wrap
    const r = 0.066 - 0.008 * t;
    const lean = t * 0.035;
    const row = [];
    for (let k = 0; k <= na; k++) {
      const a = Math.PI + lerp(-span, span, k / na);
      row.push(V3(-0.055 + Math.cos(a) * r + lean, h, Math.sin(a) * r * 1.02));
    }
    for (let k = na; k >= 0; k--) {
      const a = Math.PI + lerp(-span, span, k / na);
      row.push(V3(-0.055 + Math.cos(a) * (r - 0.011) + lean, h, Math.sin(a) * (r - 0.011)));
    }
    rows.push(row);
  }
  part.add(orientOutward(gridSurface(rows, { wrap: true, capStart: true, capEnd: true })), 'dark', C.black, {
    paint: (c) => {
      // teal spine stripe on the outside of the highback
      if (c.p.x < -0.11 && Math.abs(c.p.z) < 0.014 && c.p.y > 0.06) return ['accent', accent];
      if (c.p.y > 0.21) return ['dark', C.rubber];
      return null;
    },
  });
  // Ankle + toe straps: padded arches over the boot with ratchet buckles
  const strap = (x, width, h, thick, padCol, ladder) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      pts.push([x, 0.028 + Math.sin(a) * h, Math.cos(a) * 0.072]);
    }
    part.add(tube(pts, thick, { seg: 10, rz: width, samples: 26, front: [1, 0, 0], n: 3 }), 'dark', padCol, {
      paint: (c) => (c.p.y > 0.028 + h * 0.75 && Math.abs(c.p.z) < 0.03 ? ['dark', C.rubber] : null),
    });
    if (ladder) {
      part.add(box(0.026, 0.008, 0.045, 0.003), 'metal', C.steel, { at: { p: [x, 0.03 + h * 0.8, -0.05], r: [0.75, 0, 0] } });
      part.add(box(0.03, 0.016, 0.034, 0.005), 'metal', C.steel, { at: { p: [x, 0.03 + h * 0.97, 0.03], r: [-0.25, 0, 0] } });
      part.add(box(0.022, 0.006, 0.03, 0.003), 'accent', accent, { at: { p: [x, 0.041 + h * 0.97, 0.03], r: [-0.25, 0, 0] } });
    }
  };
  strap(-0.02, 0.034, 0.1, 0.013, C.black, true);
  strap(0.085, 0.02, 0.068, 0.01, C.black, true);
  m.merge(part, at);
}

// ---------------------------------------------------------------------------
// SNOWBOARD — long axis on Z, toes toward +X (rider stands across the board).
// Board bottom at y = 0, deck top ~0.02, binding baseplates on top.
// ---------------------------------------------------------------------------
export function buildBoard() {
  const m = new Model('board');
  const L = 0.78;
  const hw = (z) => {
    const s = Math.abs(z) / L;
    const sidecut = 0.126 - 0.012 * Math.cos(s * Math.PI * 0.5) * 1.0;
    return sidecut + 0.016 * smooth(0.6, 0.9, s);
  };
  const yc = (z) => {
    const s = Math.abs(z) / L;
    return 0.011 + Math.pow(smooth(0.76, 1.0, s), 1.4) * 0.085;
  };
  const th = (z) => 0.02 - 0.006 * smooth(0.7, 1, Math.abs(z) / L);

  const deck = slab({ z0: -L, z1: L, hw, yc, th, nz: 130, nx: 22, nxBottom: 3, edge: 2, tipR: 0.13 });
  // Graphic: navy base, bold teal lightning bands, orange jagged tips (concept sheet).
  const graphic = (x, z) => {
    const s = z / L; // -1..1 along the board
    const as = Math.abs(s);
    const xn = x / 0.13; // -1..1 across
    const teeth = 0.07 * tri(xn * 1.6 + (s > 0 ? 0.3 : 0.8), 1);
    if (as > 0.76 - teeth) return 'orange';
    const d = s * 2.1 + xn * 0.55 + 0.09 * tri(xn * 2.2 + s * 2.5, 1);
    const band = frac(d + 0.1);
    if (as > 0.6 && band > 0.02 && band < 0.16) return 'orange';
    if (as < 0.76 && band > 0.3 && band < 0.82 + 0.07 * tri(xn * 2.6, 1)) return band > 0.74 ? 'tealDeep' : 'teal';
    return 'navy';
  };
  m.add(deck, 'primary', C.navy, {
    paint: (c) => {
      if (c.n.y > 0.55) {
        const g = graphic(c.p.x, c.p.z);
        if (g === 'orange') return ['accent', C.orange];
        if (g === 'teal') return ['primary', C.teal];
        if (g === 'tealDeep') return ['primary', C.tealDeep];
        return ['primary', C.navy];
      }
      if (c.n.y < -0.55) {
        const s = c.p.z / L;
        if (Math.abs(s) > 0.84) return ['accent', C.orange];
        if (Math.abs(c.p.x) < 0.03) return ['primary', C.teal];
        return ['primary', C.navyDeep];
      }
      return ['dark', '#26314a'];
    },
  });
  // Bindings: toes toward +X, stance under the rider's feet (z = +/-0.135).
  const top = 0.022;
  binding(m, { p: [0.005, top, -0.15], r: [0, 0.14, 0] });
  binding(m, { p: [0.005, top, 0.15], r: [0, -0.14, 0] });
  return m;
}

// ---------------------------------------------------------------------------
// SKIS — two skis under the feet at x = +/-0.135, tips toward -Z.
// ---------------------------------------------------------------------------
function skiBinding(m, x, zToe, zHeel) {
  const y = 0.026;
  // Riser plate
  m.add(box(0.062, 0.014, zHeel - zToe + 0.08, 0.005), 'dark', C.black, { at: { p: [x, y + 0.007, (zToe + zHeel) / 2] } });
  // Toe piece: rounded housing with silver jaw and orange accent
  m.add(box(0.07, 0.042, 0.075, 0.016), 'dark', C.black, { at: { p: [x, y + 0.034, zToe - 0.02] } });
  m.add(box(0.074, 0.018, 0.03, 0.006), 'metal', C.steel, { at: { p: [x, y + 0.05, zToe + 0.015] } });
  m.add(box(0.05, 0.012, 0.03, 0.005), 'accent', C.orange, { at: { p: [x, y + 0.058, zToe - 0.035], r: [0.25, 0, 0] } });
  m.add(box(0.026, 0.026, 0.04, 0.006), 'metal', C.steel, { at: { p: [x, y + 0.04, zToe - 0.068], r: [-0.4, 0, 0] } });
  // Heel piece: tall block with lever and brake
  m.add(box(0.072, 0.06, 0.085, 0.016), 'dark', C.black, { at: { p: [x, y + 0.042, zHeel + 0.03] } });
  m.add(box(0.05, 0.02, 0.07, 0.006), 'metal', C.steel, { at: { p: [x, y + 0.078, zHeel + 0.05], r: [0.22, 0, 0] } });
  m.add(box(0.046, 0.014, 0.05, 0.005), 'accent', C.orange, { at: { p: [x, y + 0.064, zHeel + 0.0], r: [0.1, 0, 0] } });
  m.add(box(0.034, 0.03, 0.06, 0.008), 'dark', C.rubber, { at: { p: [x, y + 0.095, zHeel + 0.1], r: [0.55, 0, 0] } });
  // Brake arms
  for (const s of [-1, 1]) {
    m.add(rod([x + s * 0.03, y + 0.01, zHeel - 0.03], [x + s * 0.05, y - 0.01, zHeel + 0.06], 0.006, 6), 'metal', C.steel);
  }
}

export function buildSkis() {
  const m = new Model('skis');
  const L = 0.86;
  for (const x of [-0.135, 0.135]) {
    const hw = (z) => {
      const s = z / L;
      const base = 0.042 + 0.012 * Math.pow(Math.abs(s), 2);
      return base + (s < 0 ? 0.004 * smooth(0.7, 0.95, -s) : 0);
    };
    const yc = (z) => {
      const s = z / L;
      const tip = s < 0 ? Math.pow(smooth(0.72, 1, -s), 1.5) * 0.11 : Math.pow(smooth(0.82, 1, s), 1.5) * 0.06;
      return 0.009 + tip;
    };
    const th = (z) => 0.016 - 0.007 * smooth(0.6, 1, Math.abs(z / L));
    const ski = slab({ z0: -L, z1: L, hw, yc, th, nz: 140, nx: 10, edge: 3, tipR: 0.06 });
    const seed = x > 0 ? 3 : 7;
    m.add(ski, 'white', C.white, {
      at: { p: [x, 0, 0] },
      paint: (c) => {
        const lx = c.p.x - x;
        const s = c.p.z / L;
        if (c.n.y > 0.5) {
          const xn = lx / 0.05;
          const brush = hash(Math.floor(s * 60), seed) * 0.08;
          // orange tips with torn edge
          if (s < -0.6 + brush - 0.05 * tri(xn * 2, 1) || s > 0.7 - brush + 0.05 * tri(xn * 2, 1)) return ['accent', C.orange];
          // diagonal brush slashes in red / maroon / orange
          const d = s * 7 + xn * 0.9;
          const band = frac(d + hash(seed) * 0.5);
          const ragged = 0.08 * hash(Math.floor(s * 90), Math.floor(xn * 3), seed);
          const zone = Math.abs(s + 0.12) < 0.52;
          if (zone && band < 0.16 + ragged) return ['primary', C.red];
          if (zone && band > 0.16 + ragged && band < 0.22 + ragged && Math.abs(s) > 0.15) return ['dark', C.maroon];
          if (!zone && band < 0.22) return ['accent', C.orangeHot];
          if (Math.abs(s - 0.42) < 0.12 && band > 0.6 && band < 0.72) return ['primary', C.red];
          return ['white', C.white];
        }
        if (c.n.y < -0.5) return Math.abs(s) > 0.75 ? ['accent', C.orange] : ['dark', C.black];
        return c.p.y > yc(c.p.z) ? ['accent', C.orange] : ['dark', C.black];
      },
    });
    skiBinding(m, x, -0.19, 0.12);
  }
  return m;
}

// ---------------------------------------------------------------------------
// DOWNHILL MTB — front toward -Z, wheels on the ground, pedals under the feet.
// ---------------------------------------------------------------------------
function wheel(m, cz, cy) {
  const R = 0.325; // tyre centre radius
  const at = (g, opts = {}) => ({ ...opts, at: { p: [0, cy, cz], r: [0, Math.PI / 2, 0] } });
  // Tyre carcass: fat torus
  m.add(torus(R, 0.042, 12, 64), 'dark', C.rubber, at());
  // Knobs: 3 rows of blocks around the tread
  const knobs = 44;
  for (let i = 0; i < knobs; i++) {
    const a = (i / knobs) * TAU;
    for (const row of [-1, 0, 1]) {
      if (row !== 0 && i % 2 === 1) continue;
      if (row === 0 && i % 2 === 0) continue;
      const off = row * 0.03;
      const rr = R + 0.038 - Math.abs(row) * 0.012;
      const k = box(0.02, 0.018, 0.024, 0.004, 1);
      // place in wheel-local frame (wheel axis = Z before rotation)
      xf(k, { p: [Math.cos(a) * rr, Math.sin(a) * rr, off], r: [0, 0, a + Math.PI / 2] });
      m.add(k, 'dark', C.black, at());
    }
  }
  // Rim (black, double wall) + orange-free nipples
  m.add(torus(R - 0.042, 0.014, 6, 56), 'dark', C.black, at());
  // Hub + spokes
  m.add(cyl(0.024, 0.024, 0.1, 14), 'metal', C.gunmetal, { at: { p: [0, cy, cz], r: [0, 0, Math.PI / 2] } });
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    const side = i % 2 ? 1 : -1;
    const hubA = a + side * 0.18;
    const p0 = [side * 0.04, cy + Math.sin(hubA) * 0.022, cz + Math.cos(hubA) * 0.022];
    const p1 = [side * 0.008, cy + Math.sin(a) * (R - 0.05), cz + Math.cos(a) * (R - 0.05)];
    m.add(rod(p0, p1, 0.0022, 3), 'metal', C.steel);
  }
  // Disc rotor (left side) with drilled look via alternating colour
  const rotor = lathe([[0.05, -0.002], [0.1, -0.002], [0.1, 0.002], [0.05, 0.002], [0.05, -0.002]], 32);
  m.add(rotor, 'metal', C.steel, {
    at: { p: [-0.055, cy, cz], r: [0, 0, Math.PI / 2] },
    paint: (c) => {
      const a = Math.atan2(c.p.y - cy, c.p.z - cz);
      const rr = Math.hypot(c.p.y - cy, c.p.z - cz);
      return rr > 0.068 && rr < 0.088 && frac((a / TAU) * 18) < 0.35 ? ['dark', C.gunmetal] : null;
    },
  });
}

export function buildBike() {
  const m = new Model('bike');
  const axleY = 0.36;
  const fz = -0.64;
  const rz = 0.6;
  const frameCol = '#1a9e9b';
  const frameDeep = '#11787a';
  const frame = (g, opts = {}) =>
    m.add(g, 'primary', frameCol, {
      ...opts,
      paint: opts.paint || ((c) => (c.n.y < -0.6 ? ['primary', frameDeep] : null)),
    });

  wheel(m, fz, axleY);
  wheel(m, rz, axleY);

  // --- Fork geometry: head angle 63 deg -----------------------------------
  const ha = (63 * Math.PI) / 180;
  const fdir = V3(0, Math.sin(ha), Math.cos(ha)); // up & back from the front axle
  const fp = (t) => V3(0, axleY, fz).addScaledVector(fdir, t);
  const crownLo = fp(0.45);
  const crownHi = fp(0.62);
  const htTop = fp(0.66);
  // Lowers (orange) and gold stanchions on both legs
  for (const s of [-1, 1]) {
    const x = s * 0.075;
    const a = fp(0.0).setX(x);
    const b = fp(0.27).setX(x);
    const c2 = fp(0.47).setX(x);
    m.add(rod(a.toArray(), b.toArray(), 0.025, 14, 0.028), 'accent', C.orange);
    m.add(rod(fp(0.24).setX(x).toArray(), fp(0.28).setX(x).toArray(), 0.03, 14), 'dark', C.black);
    m.add(rod(b.toArray(), c2.toArray(), 0.019, 14), 'metal', C.gold);
    m.add(rod(fp(0.47).setX(x).toArray(), fp(0.64).setX(x).toArray(), 0.019, 14), 'metal', C.gold);
    // axle lug
    m.add(cyl(0.03, 0.03, 0.03, 12), 'accent', C.orange, { at: { p: [x, axleY, fz], r: [0, 0, Math.PI / 2] } });
  }
  // Fork brace arch on the lowers
  m.add(tube([fp(0.25).setX(-0.075).toArray(), fp(0.3).setX(0).add(V3(0, 0.02, -0.03)).toArray(), fp(0.25).setX(0.075).toArray()], 0.013, { seg: 8, samples: 12 }), 'accent', C.orange);
  // Crowns
  for (const cp of [crownLo, crownHi]) {
    m.add(box(0.2, 0.028, 0.06, 0.012), 'dark', C.black, { at: { p: cp.toArray(), r: [-(Math.PI / 2 - ha), 0, 0] } });
  }
  // Head tube
  m.add(rod(fp(0.43).toArray(), htTop.toArray(), 0.034, 16), 'primary', frameCol);
  // Stem + riser bar + grips
  const stem = htTop.clone().add(V3(0, 0.03, -0.02));
  m.add(box(0.05, 0.04, 0.07, 0.01), 'dark', C.black, { at: { p: stem.toArray() } });
  const barY = stem.y + 0.035;
  const barZ = stem.z - 0.02;
  // Wide riser bar swept back toward the rider so the grips meet the hands
  const sweep = (x) => Math.pow(Math.min(1, Math.abs(x) / 0.42), 1.6);
  const barPt = (x) => [x, barY + 0.022 * sweep(x), barZ + 0.13 * sweep(x)];
  const barPts = [-0.44, -0.34, -0.22, -0.1, 0, 0.1, 0.22, 0.34, 0.44].map(barPt);
  m.add(tube(barPts, 0.012, { seg: 10, samples: 30 }), 'dark', C.black);
  for (const s of [-1, 1]) {
    const g0 = barPt(s * 0.31);
    const g1 = barPt(s * 0.445);
    m.add(rod(g0, g1, 0.018, 12), 'dark', C.rubber, {
      paint: (c) => (Math.abs(Math.abs(c.p.x) - 0.315) < 0.01 ? ['accent', C.orange] : null),
    });
    // brake lever + master cylinder
    const l0 = barPt(s * 0.27);
    m.add(rod(l0, [s * 0.37, l0[1] - 0.015, l0[2] - 0.06], 0.006, 6), 'metal', C.gunmetal);
    m.add(box(0.03, 0.03, 0.03, 0.008), 'dark', C.black, { at: { p: l0 } });
  }

  // --- Frame ---------------------------------------------------------------
  const bb = V3(0, 0.34, 0.05);
  const htBot = fp(0.45);
  const htUp = fp(0.62);
  const seatJ = V3(0, 0.78, 0.2);
  // Down tube: big, slightly curved, boxy section
  const dt = [htBot.clone().add(V3(0, -0.01, 0.01)), V3(0, 0.52, -0.21), bb.clone().add(V3(0, 0.05, -0.04))];
  frame(loft(dt.map((p, i) => ({ c: p.toArray(), rx: 0.034, rz: lerp(0.05, 0.042, i / 2), n: 3.2 })), { seg: 16, steps: 8, front: [0, 1, 0] }));
  // Top tube sweeping down to the seat tube junction, with a strut to the down tube
  const tt = [htUp.clone().add(V3(0, -0.02, 0.02)), V3(0, 0.82, -0.14), V3(0, 0.76, 0.06), seatJ];
  frame(loft(tt.map((p, i) => ({ c: p.toArray(), rx: 0.028, rz: 0.034, n: 3 })), { seg: 14, steps: 8, front: [0, 1, 0] }));
  frame(loft([{ c: [0, 0.8, -0.1], rx: 0.02, rz: 0.03, n: 3 }, { c: [0, 0.64, -0.08], rx: 0.024, rz: 0.04, n: 3 }, { c: [0, 0.5, -0.12], rx: 0.03, rz: 0.04, n: 3 }], { seg: 12, steps: 4, front: [0, 0, -1] }));
  // Seat tube from BB up and back, seat post and saddle
  frame(loft([{ c: bb.clone().add(V3(0, 0.03, 0.03)).toArray(), rx: 0.034, rz: 0.04, n: 3 }, { c: [0, 0.6, 0.12], rx: 0.03, rz: 0.034, n: 2.6 }, { c: seatJ.toArray(), rx: 0.026, rz: 0.028, n: 2 }], { seg: 14, steps: 6, front: [0, 0, 1] }));
  m.add(rod(seatJ.toArray(), [0, 0.9, 0.27], 0.017, 12), 'dark', C.black);
  const saddle = blob(0.07, 0.022, 0.13, {
    seg: 20,
    rings: 10,
    disp: (d) => 1 - 0.45 * smooth(0.0, -0.9, d.z) * Math.abs(d.x),
  });
  m.add(saddle, 'dark', C.black, { at: { p: [0, 0.925, 0.26], r: [0.12, 0, 0] } });
  // BB shell + rear pivot
  m.add(cyl(0.04, 0.04, 0.11, 16), 'primary', frameCol, { at: { p: bb.toArray(), r: [0, 0, Math.PI / 2] } });
  const pivot = V3(0, 0.44, 0.12);
  m.add(cyl(0.03, 0.03, 0.13, 14), 'dark', C.black, { at: { p: pivot.toArray(), r: [0, 0, Math.PI / 2] } });
  // Rear triangle (swingarm): chain stays + seat stays on both sides, joined at the rocker
  const rocker = V3(0, 0.7, 0.24);
  for (const s of [-1, 1]) {
    const x = s * 0.06;
    frame(loft([{ c: [x * 0.7, pivot.y, pivot.z], rx: 0.02, rz: 0.03, n: 3 }, { c: [x, 0.42, 0.38], rx: 0.018, rz: 0.028, n: 3 }, { c: [x, axleY, rz - 0.02], rx: 0.016, rz: 0.024, n: 3 }], { seg: 12, steps: 6, front: [0, 1, 0] }));
    frame(loft([{ c: [x, axleY + 0.02, rz - 0.02], rx: 0.015, rz: 0.02, n: 3 }, { c: [x, 0.56, 0.42], rx: 0.017, rz: 0.024, n: 3 }, { c: [x * 0.6, rocker.y, rocker.z], rx: 0.018, rz: 0.026, n: 3 }], { seg: 12, steps: 6, front: [0, 1, 0] }));
    m.add(box(0.012, 0.05, 0.05, 0.008), 'dark', C.black, { at: { p: [x, axleY, rz] } });
  }
  // Rocker link
  m.add(box(0.1, 0.03, 0.09, 0.012), 'dark', C.black, { at: { p: rocker.toArray(), r: [0.4, 0, 0] } });
  // Coil shock: from the down tube up to the rocker, orange spring around a black body
  const sA = V3(0, 0.5, -0.06);
  const sB = rocker.clone().add(V3(0, -0.02, -0.04));
  m.add(rod(sA.toArray(), sB.toArray(), 0.02, 12), 'dark', C.black);
  const sDir = sB.clone().sub(sA);
  const sLen = sDir.length();
  sDir.normalize();
  const coilPts = [];
  const turns = 7;
  const up = V3(1, 0, 0);
  const side = V3().crossVectors(sDir, up).normalize();
  for (let i = 0; i <= turns * 12; i++) {
    const t = i / (turns * 12);
    const a = t * turns * TAU;
    const p = sA.clone().addScaledVector(sDir, sLen * (0.18 + t * 0.62));
    p.addScaledVector(up, Math.cos(a) * 0.036).addScaledVector(side, Math.sin(a) * 0.036);
    coilPts.push(p.toArray());
  }
  m.add(tube(coilPts, 0.0085, { seg: 6, samples: turns * 12 * 2, caps: [true, true] }), 'accent', C.orangeHot);
  m.add(rod(sA.clone().addScaledVector(sDir, sLen * 0.12).toArray(), sA.clone().addScaledVector(sDir, sLen * 0.2).toArray(), 0.04, 14), 'metal', C.gold);
  m.add(rod(sA.clone().addScaledVector(sDir, sLen * 0.78).toArray(), sA.clone().addScaledVector(sDir, sLen * 0.86).toArray(), 0.042, 14), 'dark', C.black);
  // Piggyback reservoir
  m.add(rod(sA.clone().addScaledVector(sDir, sLen * 0.55).add(V3(0.05, 0.02, 0)).toArray(), sA.clone().addScaledVector(sDir, sLen * 0.9).add(V3(0.05, 0.02, 0)).toArray(), 0.018, 10), 'metal', C.gunmetal);

  // --- Drivetrain -------------------------------------------------------------
  // Chainring, cranks and flat pedals under the feet (feet sit at y~0.30, z~+0.05 with body offset)
  m.add(cyl(0.085, 0.085, 0.008, 32), 'metal', C.gunmetal, { at: { p: [0.07, bb.y, bb.z], r: [0, 0, Math.PI / 2] } });
  m.add(torus(0.088, 0.006, 4, 32), 'dark', C.black, { at: { p: [0.07, bb.y, bb.z], r: [0, Math.PI / 2, 0] } });
  for (const s of [-1, 1]) {
    const pedZ = bb.z + s * 0.08;
    const pedY = bb.y - 0.05;
    m.add(rod([s * 0.08, bb.y, bb.z], [s * 0.14, pedY, pedZ], 0.012, 8), 'dark', C.black);
    m.add(box(0.1, 0.018, 0.1, 0.006), 'dark', C.black, { at: { p: [s * 0.135, pedY - 0.01, pedZ] } });
    for (const dx of [-0.035, 0.035]) for (const dz of [-0.04, 0.04]) {
      m.add(cyl(0.004, 0.004, 0.012, 4), 'metal', C.steel, { at: { p: [s * 0.135 + dx, pedY + 0.002, pedZ + dz] } });
    }
  }
  // Chain: upper and lower runs to the cassette
  const cass = V3(0.07, axleY, rz);
  m.add(rod([0.07, bb.y + 0.085, bb.z], [0.07, cass.y + 0.05, cass.z], 0.005, 5), 'metal', C.gunmetal);
  m.add(rod([0.07, bb.y - 0.085, bb.z], [0.07, cass.y - 0.08, cass.z - 0.02], 0.005, 5), 'metal', C.gunmetal);
  m.add(cyl(0.05, 0.05, 0.03, 20), 'metal', C.steel, { at: { p: cass.toArray(), r: [0, 0, Math.PI / 2] } });
  // Derailleur + chain guide
  m.add(box(0.02, 0.09, 0.04, 0.008), 'dark', C.black, { at: { p: [0.085, axleY - 0.09, rz + 0.02], r: [0.3, 0, 0] } });
  m.add(box(0.012, 0.06, 0.1, 0.01), 'dark', C.black, { at: { p: [0.085, bb.y + 0.05, bb.z + 0.02] } });
  // Brake calipers (orange-accented)
  m.add(box(0.03, 0.05, 0.04, 0.008), 'accent', C.orange, { at: { p: [-0.075, axleY + 0.06, fz + 0.06] } });
  m.add(box(0.03, 0.05, 0.04, 0.008), 'accent', C.orange, { at: { p: [-0.075, axleY + 0.07, rz - 0.06] } });
  // Brake hose
  m.add(tube([[-0.27, barY + 0.04, barZ + 0.08], [-0.12, barY + 0.1, barZ + 0.06], [-0.07, crownHi.y, crownHi.z + 0.02], [-0.09, fp(0.25).y, fp(0.25).z + 0.03], [-0.075, axleY + 0.08, fz + 0.07]], 0.004, { seg: 5, samples: 30 }), 'dark', C.black);
  // Down-tube graphic block + frame number plate
  return m;
}

// ---------------------------------------------------------------------------
// WINGSUIT — wings, leg wing and twin jets that clip onto the rider's body
// (body local space: shoulders y~1.34, back at +Z).
// ---------------------------------------------------------------------------
export function buildWingsuit() {
  const m = new Model('wingsuit');
  const Z = 0.06; // membrane plane, just behind the arm line
  for (const s of [1, -1]) {
    // Wing: root along the torso side (shoulder -> hip), tip out at the glove.
    const root0 = V3(0.2, 1.38, Z);
    const root1 = V3(0.18, 0.62, Z);
    const tip = V3(1.0, 1.2, Z + 0.06);
    const lead = (u) => {
      // leading edge from shoulder to wingtip, slight upward bow
      const p = root0.clone().lerp(tip, u);
      p.y += Math.sin(u * Math.PI) * 0.05;
      p.z += Math.sin(u * Math.PI) * 0.03;
      return p;
    };
    const trail = (u) => {
      // trailing edge from hip to wingtip, scalloped inward
      const p = root1.clone().lerp(tip, u);
      p.y += Math.sin(u * Math.PI) * 0.14 - 0.02;
      p.x -= Math.sin(u * Math.PI) * 0.04;
      return p;
    };
    const P = (u, v) => {
      const a = lead(u);
      const b = trail(u);
      const p = a.clone().lerp(b, v);
      p.z += Math.sin(v * Math.PI) * 0.02 * (1 - u);
      p.x *= s;
      return p;
    };
    const rows = [];
    const nu = 30;
    const nv = 22;
    const thick = 0.024;
    for (let i = 0; i <= nv; i++) {
      const v = i / nv;
      const row = [];
      for (let j = 0; j <= nu; j++) {
        const u = j / nu;
        const p = P(u, v);
        // quilted ribs fanning toward the tip
        const rib = Math.pow(Math.abs(Math.sin(v * Math.PI * 6)), 0.6);
        p.z += thick * 0.5 + 0.008 * rib * Math.sin(u * Math.PI);
        row.push(p);
      }
      for (let j = nu; j >= 0; j--) {
        const u = j / nu;
        const p = P(u, v);
        p.z -= thick * 0.5;
        row.push(p);
      }
      rows.push(row);
    }
    const g = orientOutward(gridSurface(rows, { wrap: true, capStart: false, capEnd: false }));
    m.add(g, 'primary', C.black, {
      paint: (c) => {
        // Recover (u, v) from the face uv: the ring runs top side then bottom side.
        const ru = c.u < 0.5 ? c.u * 2 : (1 - c.u) * 2;
        const v = c.v;
        // panels: teal leading section, coral middle, black near the trailing edge / body
        const k = v - 0.1 * ru;
        if (ru < 0.06) return ['dark', C.black];
        if (Math.abs(k - 0.3) < 0.025 || Math.abs(k - 0.68) < 0.025) return ['white', C.cream];
        if (v < 0.035 || v > 0.965) return ['white', C.cream];
        if (k < 0.3) return ['secondary', C.teal];
        if (k < 0.68) return ['accent', C.coral];
        return ['dark', '#22252b'];
      },
    });
    // Leading-edge piping tube
    const lpts = [];
    for (let i = 0; i <= 12; i++) lpts.push(P(i / 12, 0).toArray());
    m.add(tube(lpts, 0.014, { seg: 8, samples: 36 }), 'white', C.cream);
    // Wingtip glove
    const g2 = blob(0.05, 0.065, 0.035, { seg: 14, rings: 10 });
    m.add(g2, 'dark', C.black, { at: { p: [s * 1.02, 1.16, Z + 0.06], r: [0, 0, s * 0.4] } });
    m.add(box(0.05, 0.03, 0.05, 0.01), 'accent', C.orange, { at: { p: [s * 0.95, 1.2, Z + 0.06], r: [0, 0, s * 0.3] } });
    // Arm vent grille near the shoulder (sheet detail)
    m.add(box(0.16, 0.03, 0.012, 0.008), 'metal', C.gunmetal, { at: { p: [s * 0.5, 1.33, Z + 0.035], r: [0, 0, s * -0.22] } });
  }
  // Leg wing between the legs: crotch to both ankles, scalloped trailing edge
  {
    const rows = [];
    const nu = 20;
    const nv = 14;
    const P = (u, v) => {
      // u across (-1..1), v from crotch (0) to the tail (1)
      const x = lerp(-1, 1, u) * lerp(0.08, 0.17, v);
      const yTop = lerp(0.78, 0.26, v);
      const scallop = 0.08 * (1 - Math.pow(Math.abs(lerp(-1, 1, u)), 2)) * v;
      return V3(x, yTop + scallop, 0.04 + 0.03 * v);
    };
    for (let i = 0; i <= nv; i++) {
      const v = i / nv;
      const row = [];
      for (let j = 0; j <= nu; j++) {
        const p = P(j / nu, v);
        p.z += 0.012 + 0.006 * Math.pow(Math.abs(Math.sin((j / nu) * Math.PI * 5)), 0.6);
        row.push(p);
      }
      for (let j = nu; j >= 0; j--) {
        const p = P(j / nu, v);
        p.z -= 0.012;
        row.push(p);
      }
      rows.push(row);
    }
    const g = orientOutward(gridSurface(rows, { wrap: true }));
    m.add(g, 'secondary', C.teal, {
      paint: (c) => (c.v > 0.93 ? ['white', C.cream] : Math.abs(c.p.x) < 0.012 ? ['white', C.cream] : null),
    });
  }
  // Twin-jet pack on the upper back
  const jz = 0.25;
  m.add(box(0.2, 0.32, 0.07, 0.03), 'metal', C.steel, { at: { p: [0, 1.2, jz - 0.03] } });
  m.add(box(0.07, 0.26, 0.03, 0.012), 'dark', C.gunmetal, { at: { p: [0, 1.22, jz + 0.02] } });
  m.add(box(0.05, 0.06, 0.02, 0.008), 'emissive', '#59f3ff', { at: { p: [0, 1.28, jz + 0.04] } });
  for (const s of [-1, 1]) {
    const x = s * 0.1;
    // engine nacelle
    const prof = [[0.0, 0.2], [0.035, 0.195], [0.058, 0.17], [0.064, 0.1], [0.062, 0.0], [0.056, -0.06], [0.05, -0.08]];
    m.add(lathe(prof.map(([r, y]) => [r, y]), 24), 'metal', C.steel, {
      at: { p: [x, 1.1, jz + 0.02] },
      paint: (c) => (c.p.y > 1.27 ? ['dark', C.gunmetal] : Math.abs(c.p.y - 1.13) < 0.012 ? ['dark', C.gunmetal] : null),
    });
    // intake grille ring + copper nozzle
    m.add(torus(0.05, 0.008, 8, 24), 'dark', C.gunmetal, { at: { p: [x, 1.3, jz + 0.02], r: [Math.PI / 2, 0, 0] } });
    const noz = [[0.05, 0.0], [0.056, -0.01], [0.052, -0.06], [0.044, -0.06], [0.04, -0.01]];
    m.add(lathe(noz, 24), 'metal', C.copper, { at: { p: [x, 1.02, jz + 0.02] } });
    m.add(cyl(0.038, 0.038, 0.01, 18), 'emissive', '#ff8a3a', { at: { p: [x, 0.97, jz + 0.02] } });
    // shoulder strap (orange)
    m.add(tube([[x * 0.9, 1.34, jz - 0.04], [x * 1.4, 1.45, 0.12], [x * 1.6, 1.42, -0.02], [x * 1.5, 1.28, -0.16]], 0.012, { seg: 6, samples: 20, rz: 0.028 }), 'accent', C.orange);
  }
  // Waist belt to the pack
  m.add(box(0.36, 0.035, 0.03, 0.01), 'dark', C.black, { at: { p: [0, 1.0, jz - 0.05] } });
  return m;
}

