// Copied for the Junkyard Jam prototype.
// Source: tools/models/vehicles/board.mjs at commit 17a7216 (apex-drop): binding() and buildBoard({ rig: true }).
// Copied, not imported; edits here never flow back.
// Prototype edits: the plan's colours (a red deck with a white band and black stripes, a white underside with
// red tips, black bindings with mustard straps); fewer segments (the board is seen small from the chase camera);
// no screws. Built at runtime with the copied kit and skinned to the board, nose and tail bones, so the nose
// and tail flex in presses and butters.
import { V3, Model, slab, box, cyl, tube, gridSurface, orientOutward, lerp, smooth, tri } from '../../tools/kit/kit.mjs';

const C0 = {
  red: '#E5242E', redDeep: '#B7161F', white: '#F4F1EA', black: '#17181D', edge: '#2A2A30',
  rubber: '#2E3038', strap: '#E0A12B', steel: '#9CA3AE',
};

/** A binding: toes toward +X, centred on its own origin, baseplate resting at y = 0. */
function binding(m, at, C = C0) {
  const part = new Model('binding');
  part.add(box(0.25, 0.02, 0.125, 0.009), 'dark', C.black, { at: { p: [0.0, 0.01, 0] } });
  part.add(cyl(0.056, 0.058, 0.01, 14), 'metal', C.steel, { at: { p: [0, 0.021, 0] } });
  // heel cup and highback: one curved shell wrapping the heel, leaning forward
  const rows = [];
  const nh = 6, na = 8;
  for (let i = 0; i <= nh; i++) {
    const t = i / nh;
    const h = 0.012 + t * 0.215;
    const span = lerp(1.25, 0.72, Math.pow(t, 1.6));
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
    paint: (c) => (c.p.x < -0.11 && Math.abs(c.p.z) < 0.016 && c.p.y > 0.06 ? ['accent', C.strap] : null),
  });
  // ankle and toe straps: padded arches over the boot
  const strap = (x, width, h, thick) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      pts.push([x, 0.028 + Math.sin(a) * h, Math.cos(a) * 0.072]);
    }
    part.add(tube(pts, thick, { seg: 6, rz: width, samples: 14, front: [1, 0, 0], n: 3 }), 'accent', C.strap, {
      paint: (c) => (c.p.y > 0.028 + h * 0.75 && Math.abs(c.p.z) < 0.03 ? ['dark', C.black] : null),
    });
  };
  strap(-0.02, 0.034, 0.1, 0.013);
  strap(0.085, 0.02, 0.068, 0.01);
  m.merge(part, at);
}

/** The board: long axis on Z, toes toward +X. Bottom at y = 0, deck top ~0.02, bindings on top. */
export function buildBoard(colours = null) {
  // look plan L3: the skin's deck (primary), band and base (accent)
  const C = colours ? { ...C0, ...colours } : C0;
  const m = new Model('board_rig');
  m.ao = false; // the rider's builder bakes AO over the whole figure
  // the nose and tail flex for butters and presses
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  m.bones = ['board', 'nose', 'tail'];
  m.bone = (p) => (p.z < 0 ? [['nose', sm(-0.26, -0.5, p.z)], ['board', 1]] : [['tail', sm(0.26, 0.5, p.z)], ['board', 1]]);
  const L = 0.78;
  const hw = (z) => {
    const s = Math.abs(z) / L;
    return 0.126 - 0.012 * Math.cos(s * Math.PI * 0.5) + 0.016 * smooth(0.6, 0.9, s);
  };
  const yc = (z) => 0.011 + Math.pow(smooth(0.76, 1.0, Math.abs(z) / L), 1.4) * 0.085;
  const th = (z) => 0.02 - 0.006 * smooth(0.7, 1, Math.abs(z) / L);
  const deck = slab({ z0: -L, z1: L, hw, yc, th, nz: 44, nx: 8, nxBottom: 3, edge: 2, tipR: 0.13 });
  // top graphic: red with a white band between the bindings, two black pinstripes and black tips
  const top = (x, z) => {
    const s = z / L, as = Math.abs(s), xn = x / 0.13;
    if (as > 0.86 + 0.03 * tri(xn * 1.5, 1)) return C.black;
    const d = s + xn * 0.12;
    if (Math.abs(d) < 0.075) return C.white;
    if (Math.abs(Math.abs(d) - 0.12) < 0.018) return C.black;
    return as > 0.6 ? C.redDeep : C.red;
  };
  m.add(deck, 'primary', C.red, {
    paint: (c) => {
      if (c.n.y > 0.55) return ['primary', top(c.p.x, c.p.z)];
      if (c.n.y < -0.55) return Math.abs(c.p.z / L) > 0.8 ? ['accent', C.red] : ['white', C.base || C.white];
      return ['dark', C.edge];
    },
  });
  const deckTop = 0.022;
  // (stance fix: where the rig's bindFront / bindBack mounts are)
  binding(m, { p: [0.005, deckTop, -0.22], r: [0, 0.22, 0] }, C);
  binding(m, { p: [0.005, deckTop, 0.22], r: [0, 0.04, 0] }, C);
  return m;
}
