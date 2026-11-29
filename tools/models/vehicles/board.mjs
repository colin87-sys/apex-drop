// APEX DROP vehicle — Snowboard: navy/teal/orange jagged graphic, black bindings.
import {
  THREE, V3, TAU, Model, slab, loft, blob, box, cyl, rod, tube, torus, sphere, lathe, extrude,
  xf, mat4, col, mix, shade, tri, frac, hash, smooth, clamp, lerp, circlePts, gridSurface, orientOutward,
} from '../lib/kit.mjs';
import { C } from './palette.mjs';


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
export function buildBoard({ rig = false } = {}) {
  const m = new Model(rig ? 'board_rig' : 'board');
  if (rig) {
    // ?anim=2 rig: the nose and tail flex for butters and presses (BFCM's Front_Bend / Back_Bend)
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    m.bones = ['board', 'nose', 'tail'];
    m.bone = (p) => (p.z < 0 ? [['nose', sm(-0.26, -0.5, p.z)], ['board', 1]] : [['tail', sm(0.26, 0.5, p.z)], ['board', 1]]);
  }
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
