// World objects, drawn (junkyard-proto/v2-objects/FABLE-WORLD-OBJECTS-PLAN.md 4.4 and 6.2, stage W2): the rings,
// taps, trees and rocks to pass, gates, knock-over props, spray targets and scrap tokens of src/park/layout/objects.js.
//
// Readable at speed on a phone: every object has a dark ink outline or a saturated colour against the snow, and the
// "hit me" part of each one is painted the same way: a lime band on the face of every ring you fly through, hazard
// orange on every tap target.
//
// Cost (plan 4.4): the static objects are merged into the zone prop builders of mainline.js and park.js (no new draw
// call); trees join trees.js's instancing (OBJECT_TREES); the knock pieces and the scrap tokens are two small dynamic
// meshes for the whole park (two draw calls), and the aim halo on the armed ring a third (only while a ring is armed).
//
// Objects that already stand in the park (`existing`, or a tap on a layout bonk) are not drawn twice.
import * as THREE from 'three';
import { PropBuilder, lin } from './builder.js';
import { lattice, beam, rng } from './parts.js';
import { OBJECTS, OBJECT_BY_ID, goldDots } from '../../park/objects.js';
import { SCENERY_BOXES, ZONES } from '../../park/layout.js';
import { snowAt } from '../../park/terrain.js';
import { PALETTE as P, AIR, LIGHT } from '../../config.js';

const W = (x, y, z) => new THREE.Vector3(x, y, -z); // park axes -> world
const m = (hex, { rust = 0.1, chip = 0.2, cap = 1, ink = false, sway = 0, wobble } = {}) => ({ colour: lin(hex), rust, chip, cap, ink, sway, ...(wobble !== undefined ? { wobble } : {}) });
const mi = (hex, o = {}) => m(hex, { ...o, ink: true });
const C = {
  steel: '#2c2f36', steelMid: '#5d626c', black: '#1d1f24', white: '#f2f3f5', wood: '#7a5636', woodDark: '#4a3322',
  hazard: P.orange, yellow: '#F5C518', red: '#D2412F', blue: '#2F6DB5', concrete: '#9b9ea4', rock: '#5A6480', gold: '#FFC21A',
};

import { drawnHere, OBJECT_WOBBLE_IDS } from './objectIds.js';

export { drawnHere, OBJECT_WOBBLE_IDS };
const TREE_KINDS = new Set(['fir', 'birch']);

/** The trees of the objects (passes and tree gates), for trees.js's instancing: { px, pz, kind, scale, rot }. */
export const OBJECT_TREES = (() => {
  const out = [], r = rng(77);
  // trees.js's geometries are about 8.4 m (fir) and 9 m (birch) tall at scale 1
  const BASE = { fir: 8.4, birch: 9 };
  for (const o of OBJECTS) {
    if (!TREE_KINDS.has(o.kind) || !drawnHere(o)) continue;
    const pts = o.verb === 'gate' ? [o.a, o.b] : [o.at];
    for (const [px, pz] of pts) out.push({ px, pz, kind: o.kind, scale: (o.H || BASE[o.kind]) / BASE[o.kind], rot: r() * Math.PI * 2, obj: o.id });
  }
  return out;
})();

// ring sizes as drawn: the hole is the sensor's (innerR); the tube is drawn a little fatter for the inflatables
const RING_LOOK = {
  'R-YD3': { look: 'pipe', holder: 'trestle' },
  'R-CT1': { look: 'hoop', holder: 'backboard' },
};
// stage N2: the converted rings (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 2.4) and their looks
const PORTAL_LOOK = { 'W-YD1': 'slot', 'W-FK1': 'gantry', 'W-PL1': 'arch' };
const BAR_LOOK = { YD2: 'load', PL2: 'banner' };
/** A GOLD over drawn as part of another object's prop (a bar's top, the Culvert's crown, the arch's top tube). */
const goldPartOf = (id) => OBJECTS.find((q) => q.drawnBy === id && q.tier === 'gold') || null;
const ringOf = (o) => {
  const [x, z] = o.at, y = snowAt(x, z) + o.h, look = (RING_LOOK[o.id] || { look: 'tyre', holder: 'gantry' });
  const tube = look.look === 'inflatable' ? 0.6 : look.look === 'pipe' ? 0.55 : o.tube;
  return { x, y, z, ri: o.innerR, tube, R: o.innerR + tube, ...look };
};

/** World pivot for each wobbling object: rings swing from their hang point, posts tilt about their foot. */
export function objectPivot(id) {
  const o = OBJECT_BY_ID[id];
  if (!o) return null;
  if (o.verb === 'ring') {
    const g = ringOf(o);
    if (g.holder === 'trestle') return new THREE.Vector3(g.x, g.y - g.R, -g.z);
    return new THREE.Vector3(g.x, g.y + g.R + 1.6, -g.z);
  }
  if (o.verb === 'gate') { const [x, z] = o.at; return new THREE.Vector3(x, snowAt(x, z), -z); }
  if (o.kind === 'branch') { const t = OBJECT_BY_ID['P-BC1']; return new THREE.Vector3(t.at[0], snowAt(o.at[0], o.at[1]) + o.h1, -t.at[1]); }
  const [x, z] = o.at, y = snowAt(x, z);
  if (o.kind === 'bell') return new THREE.Vector3(x, y + o.h1 + 0.35, -z); // the bell swings from its arm
  return new THREE.Vector3(x, y - 0.2, -z);
}

// ---------------------------------------------------------------------------------------------------------
// Rings and their holders
// ---------------------------------------------------------------------------------------------------------
function ringProp(pb, o) {
  const g = ringOf(o), { x, y, z, R, ri, tube } = g, wz = -z;
  const lime = lin(P.lime), black = lin('#1d1f27');
  pb.wobble = o.id;
  if (g.look === 'pipe') {
    // a concrete pipe section, 2.4 m long, its axis down the hill: a lathe of the wall's cross-section
    const L = 2.4, Ro = ri + tube;
    const prof = [[ri, -L / 2], [Ro, -L / 2], [Ro, L / 2], [ri, L / 2], [ri, -L / 2]].map(([a, b]) => new THREE.Vector2(a, b));
    const lg = new THREE.LatheGeometry(prof, 22);
    lg.rotateX(Math.PI / 2); lg.translate(x, y, wz);
    const conc = lin(C.concrete), gold = lin(C.gold), crown = goldPartOf(o.id) ? y + Ro * 0.75 : Infinity;
    // N2: a GOLD over the pipe (OVER THE CULVERT): its crown is painted gold
    pb.add(lg, { colour: (p, n) => (Math.abs(n.z) > 0.7 ? lime : p.y > crown ? gold : conc), rust: 0.1, chip: 0.3, cap: 1, ink: true, flat: true });
  } else {
    const tor = new THREE.TorusGeometry(R, tube, 7, 22); // R: the tube's centre line (the hole is R - tube = innerR)
    tor.translate(x, y, wz);
    const base = {
      tyre: black, hoop: lin(C.hazard), hazard: lin(C.yellow), inflatable: lin(P.pink),
    }[g.look] || black;
    const alt = { hazard: black, inflatable: lin('#ffffff'), hoop: lin('#ffffff') }[g.look] || black.clone().multiplyScalar(1.5);
    const stripes = g.look === 'hazard' ? 10 : g.look === 'inflatable' ? 8 : g.look === 'hoop' ? 0 : 36;
    pb.add(tor, {
      colour: (p, n) => {
        const a = Math.atan2(p.y - y, p.x - x), rr = Math.hypot(p.x - x, p.y - y);
        // the lime band on both faces: the "fly through me" colour of every ring in the park
        if (Math.abs(n.z) > 0.2 && rr < ri + tube * 0.6) return lime; // the inner lining
        if (!stripes) return base;
        if (g.look === 'tyre') return rr > R - tube * 0.4 && Math.sin(a * stripes) > 0 ? alt : base;
        return Math.sin(a * stripes) > 0 ? alt : base;
      },
      rust: 0, chip: g.look === 'tyre' ? 0 : 0.2, cap: 1, ink: true,
    });
  }
  pb.wobble = null;
  // the holder
  const top = y + R + 1.6, side = x > 0 ? 1 : -1, span = R + 2.4;
  const steel = m(C.steelMid, { rust: 0.3 }), steelI = mi(C.steelMid, { rust: 0.3 });
  const chains = () => { for (const a of [0.7, 2.44]) beam(pb, W(x + Math.cos(a) * R, y + Math.sin(a) * R, z), W(x, top, z), 0.05, 0.05, m('#6f747d', { wobble: o.id })); };
  switch (g.holder) {
    case 'mast': {
      // a leaning lattice mast on the outside, its arm over the ring (C-018)
      const fx = x + side * span, fy = snowAt(fx, z) - 0.3;
      for (let k = 0; k < 3; k++) { const y0 = fy + ((top + 0.6 - fy) * k) / 3, y1 = fy + ((top + 0.6 - fy) * (k + 1)) / 3; pb.rod(W(fx - side * 0.8 * (y0 - fy) / (top + 0.6 - fy), y0, z), W(fx - side * 0.8 * (y1 - fy) / (top + 0.6 - fy), y1, z), 0.2, mi(k % 2 ? C.white : C.red, { rust: 0.3 }), 6); }
      beam(pb, W(fx - side * 0.8, top + 0.6, z), W(x, top + 0.2, z), 0.22, 0.22, mi(C.red, { rust: 0.3 }));
      chains();
      break;
    }
    case 'crane': {
      // hung from YD-CRANE1's jib: a hook block and the cable up to the jib
      const cr = SCENERY_BOXES.find((b) => b.id === 'YD-CRANE1');
      const jibY = cr ? snowAt(cr.c[0], cr.c[1]) - 0.3 + cr.H + 0.3 : top + 20;
      pb.box(x - 0.35, top, wz - 0.25, x + 0.35, top + 0.7, wz + 0.25, { ...m(C.yellow, { rust: 0.2 }), wobble: o.id });
      pb.rod(W(x, top + 0.7, z), W(x, jibY, z), 0.05, m(C.steel), 4);
      chains();
      break;
    }
    case 'trestle': {
      // two A-frame trestles under the pipe's ends
      for (const dz of [-0.8, 0.8]) for (const s of [-1, 1]) {
        const fx = x + s * (R - 0.2), fy = snowAt(fx, z + dz) - 0.3;
        beam(pb, W(fx, fy, z + dz), W(x + s * 0.6, y - R + 0.15, z + dz), 0.18, 0.18, m(C.yellow, { rust: 0.4 }));
      }
      for (const dz of [-0.8, 0.8]) beam(pb, W(x - R + 0.6, y - R + 0.05, z + dz), W(x + R - 0.6, y - R + 0.05, z + dz), 0.2, 0.2, m(C.yellow, { rust: 0.4 }));
      break;
    }
    case 'backboard': case 'gantry': case 'truss': {
      // two posts or truss towers outside the ring, a beam across the top, the ring hung below it
      const tower = g.holder === 'truss';
      for (const s of [-1, 1]) {
        const fx = x + s * span, fy = snowAt(fx, z) - 0.3;
        if (tower) lattice(pb, W(fx, fy, z), W(fx, top + 0.4, z), { size: 0.6, bay: 3.0, m: 0.04, chord: 0.07, opts: m('#c9ccd2', { rust: 0.05 }), braceOpts: m('#c9ccd2', { rust: 0.05 }), faces: [0] });
        else pb.rod(W(fx, fy, z), W(fx, top + 0.4, z), 0.16, g.holder === 'backboard' ? mi(C.blue, { rust: 0.2 }) : steelI, 8);
        // a sandbag or a concrete foot at the base
        pb.box(fx - 0.5, fy, wz - 0.5, fx + 0.5, fy + 0.7, wz + 0.5, m(C.concrete, { chip: 0.4 }));
      }
      if (tower) lattice(pb, W(x - span, top + 0.4, z), W(x + span, top + 0.4, z), { size: 0.6, bay: 3.0, m: 0.04, chord: 0.07, opts: m('#c9ccd2', { rust: 0.05 }), braceOpts: m('#c9ccd2', { rust: 0.05 }), faces: [0] });
      else beam(pb, W(x - span, top + 0.4, z), W(x + span, top + 0.4, z), 0.3, 0.3, g.holder === 'backboard' ? mi(C.blue, { rust: 0.2 }) : steelI);
      if (g.holder === 'backboard') {
        // a white backboard over the beam with the orange square (D-031)
        pb.box(x - 1.8, top + 0.55, wz - 0.06, x + 1.8, top + 2.9, wz + 0.06, mi('#f4f4f0', { chip: 0.2 }));
        pb.box(x - 0.7, top + 0.9, wz + 0.07, x + 0.7, top + 1.9, wz + 0.1, m(C.hazard, { cap: 0 }));
        pb.box(x - 0.55, top + 1.05, wz + 0.1, x + 0.55, top + 1.75, wz + 0.12, m('#f4f4f0', { cap: 0 }));
      }
      if (g.holder === 'gantry') for (let k = -2; k <= 2; k++) {
        // signal lamps along the gantry
        pb.box(x + k * 1.2 - 0.25, top + 0.6, wz - 0.25, x + k * 1.2 + 0.25, top + 1.2, wz + 0.25, m(k % 2 ? C.red : P.lime, { cap: 0 }));
      }
      if (tower) {
        // a banner on the top truss facing up the hill
        pb.box(x - span + 1, top + 0.9, wz + 0.32, x + span - 1, top + 1.8, wz + 0.36, m(P.pink, { cap: 0 }));
        for (let k = 0; k < 6; k++) pb.box(x - span + 1.6 + k * ((2 * span - 3.2) / 5) - 0.3, top + 1.15, wz + 0.37, x - span + 1.6 + k * ((2 * span - 3.2) / 5) + 0.3, top + 1.55, wz + 0.39, m('#ffffff', { cap: 0 }));
      }
      chains();
      break;
    }
    default: chains();
  }
}

// ---------------------------------------------------------------------------------------------------------
// Portals and bars (stage N2): a doorway in the air, a soft beam across a flight. The opening's inner faces are
// lime (fly through me, as the rings' lining); the top of a bar or an arch is gold (fly over me on a PERFECT POP).
// ---------------------------------------------------------------------------------------------------------
function portalProp(pb, o) {
  const [x, z] = o.at, y = snowAt(x, z), wz = -z, half = o.w / 2, look = PORTAL_LOOK[o.id] || 'gantry';
  const lime = m(P.lime, { cap: 0 }), steelI = mi(C.steelMid, { rust: 0.3 });
  const top = y + (o.h1 ?? o.h0 + 4) + 1.1; // the beam over the opening clears the rider's head (centre + 0.9 m)
  const leg = (s, r, opts) => { const fx = x + s * (half + r), fy = snowAt(fx, z) - 0.3; pb.rod(W(fx, fy, z), W(fx, top, z), r, opts, 8); return fx; };
  const strip = (fx, s, y0, y1) => pb.box(fx - s * 0.02 - 0.06, y0, wz - 0.2, fx - s * 0.02 + 0.06, y1, wz + 0.2, lime);
  switch (look) {
    case 'slot': {
      // the leaning lattice mast (C-018) on the outside, a steel post on the inside: no top, the slot is open above
      const so = x < 0 ? -1 : 1, mx = x + so * (half + 0.5), my = snowAt(mx, z) - 0.3, mt = y + o.h0 + 9;
      for (let k = 0; k < 3; k++) {
        const y0 = my + ((mt - my) * k) / 3, y1 = my + ((mt - my) * (k + 1)) / 3, lean = (yy) => so * 0.8 * (yy - my) / (mt - my);
        pb.rod(W(mx + lean(y0), y0, z), W(mx + lean(y1), y1, z), 0.2, mi(k % 2 ? C.white : C.red, { rust: 0.3 }), 6);
      }
      const px = x - so * (half + 0.3), py = snowAt(px, z) - 0.3, pt = y + o.h0 + 5.5;
      pb.rod(W(px, py, z), W(px, pt, z), 0.16, steelI, 8);
      pb.box(px - 0.02, pt - 1.2, wz - 0.03, px - so * 1.1, pt - 0.2, wz + 0.03, m(C.hazard, { cap: 0 })); // a pennant
      strip(mx - so * 0.2, so, y + o.h0, mt - 1);
      strip(px + so * 0.16, -so, y + o.h0, pt - 0.2);
      break;
    }
    case 'arch': {
      // an inflatable start arch: two fat pink legs and a top tube; the tube is the GOLD part (over it on a PERFECT POP)
      const gold = goldPartOf(o.id), R = 0.5, ty = gold ? snowAt(x, z) + (gold.h0 + gold.H) / 2 : top;
      for (const s of [-1, 1]) {
        const fx = x + s * (half + R), fy = snowAt(fx, z) - 0.3;
        const g = new THREE.CylinderGeometry(R, R * 1.1, ty - fy, 10, 1, true); g.translate(fx, (fy + ty) / 2, wz);
        pb.add(g, { ...m(P.pink, { rust: 0, chip: 0.1 }), ink: true });
        strip(fx - s * (R - 0.1), s, y + o.h0 - 0.8, ty - R);
      }
      const tube = new THREE.CylinderGeometry(R, R, 2 * (half + R) + 2 * R, 12, 1, true); tube.rotateZ(Math.PI / 2); tube.translate(x, ty, wz);
      const gc = lin(C.gold), wc = lin('#ffffff');
      pb.add(tube, { colour: (p) => (Math.sin((p.x - x) * 2.2) > 0 ? gc : wc), rust: 0, chip: 0.1, cap: 1, ink: true });
      break;
    }
    default: {
      // the signal gantry across the Fork table: two hazard legs, a beam, its lamps
      for (const s of [-1, 1]) { const fx = leg(s, 0.18, steelI); strip(fx - s * 0.18, s, y + o.h0 - 0.8, top - 0.2); pb.box(fx - 0.5, snowAt(fx, z) - 0.3, wz - 0.5, fx + 0.5, snowAt(fx, z) + 0.4, wz + 0.5, m(C.concrete, { chip: 0.4 })); }
      beam(pb, W(x - half - 0.4, top, z), W(x + half + 0.4, top, z), 0.35, 0.35, mi(C.yellow, { rust: 0.2 }));
      for (let k = -2; k <= 2; k++) pb.box(x + k * 0.9 - 0.2, top + 0.2, wz - 0.2, x + k * 0.9 + 0.2, top + 0.7, wz + 0.2, m(k % 2 ? C.red : P.lime, { cap: 0 }));
    }
  }
}

function barProp(pb, o) {
  const [x0, x1, z0, z1] = o.box, x = (x0 + x1) / 2, z = (z0 + z1) / 2, wz = -z, y = snowAt(x, z), b0 = y + o.h0, b1 = y + o.h1;
  // (Peak Park's banners, `twoFaced`: its AAA prop shading reads the junk `rust` slot as the material class (render/peak/propsShading.js), so the
  // cloth, blocks and gold are 'painted' (5 / 8) and the truss 'metal' (4 / 8); elsewhere the colours keep their rust as before)
  const cls = o.twoFaced ? (v) => (q) => ({ ...q, rust: v }) : () => (q) => q, painted = cls(5 / 8), metal = cls(4 / 8);
  const gold = painted(m(C.gold, { cap: 0 }));
  if (BAR_LOOK[o.bar] === 'load') {
    // the Load: a yellow steel beam on two slings from YD-CRANE1's hook block, the cable up to the jib; gold on top
    pb.box(x0, b0, -z1, x1, b1, -z0, mi(C.yellow, { rust: 0.3 }));
    for (let k = 0; k < 4; k++) pb.box(x0 + 0.4 + k * (x1 - x0 - 0.8) / 3 - 0.18, b0 - 0.01, -z1 - 0.01, x0 + 0.4 + k * (x1 - x0 - 0.8) / 3 + 0.18, b1 + 0.01, -z0 + 0.01, m(C.black, { cap: 0 }));
    pb.box(x0, b1, -z1, x1, b1 + 0.06, -z0, gold);
    const hook = b1 + 2.4, cr = SCENERY_BOXES.find((b) => b.id === 'YD-CRANE1');
    const jibY = cr ? snowAt(cr.c[0], cr.c[1]) - 0.3 + cr.H + 0.3 : hook + 12;
    for (const sx of [x0 + 0.3, x1 - 0.3]) pb.rod(W(sx, b1, z), W(x, hook, z), 0.04, m(C.steel), 4);
    pb.box(x - 0.35, hook, wz - 0.25, x + 0.35, hook + 0.7, wz + 0.25, m(C.yellow, { rust: 0.2 }));
    pb.rod(W(x, hook + 0.7, z), W(x, jibY, z), 0.05, m(C.steel), 4);
    return;
  }
  // the sponsor banner on two truss towers: pink cloth with white blocks, its top edge gold
  if (z1 - z0 > x1 - x0) {
    // a banner whose box is long in pz (Peak Park's run-out where the line heads along px): the same banner turned a quarter, blocks on both faces
    for (const s of [-1, 1]) {
      const fz = (s < 0 ? z0 : z1) + s * 0.5, fy = snowAt(x, fz) - 0.3;
      lattice(pb, W(x, fy, fz), W(x, b1 + 0.6, fz), { size: 0.6, bay: 3.0, m: 0.04, chord: 0.07, opts: metal(m('#c9ccd2', { rust: 0.05 })), braceOpts: metal(m('#c9ccd2', { rust: 0.05 })), faces: [0] });
      pb.box(x - 0.5, fy, -fz - 0.5, x + 0.5, fy + 0.7, -fz + 0.5, metal(m(C.concrete, { chip: 0.4 })));
    }
    pb.box(x0 + 0.3, b0, -z1, x1 - 0.3, b1 - 0.1, -z0, painted(mi(P.pink, { cap: 0 })));
    const n = 5, wb = (z1 - z0) / (2 * n);
    for (const [f0, f1] of [[x0 + 0.27, x0 + 0.29], [x1 - 0.29, x1 - 0.27]]) for (let k = 0; k < n; k++) pb.box(f0, b0 + 0.2, -(z0 + wb * (2 * k + 1.5)), f1, b1 - 0.3, -(z0 + wb * (2 * k + 0.5)), painted(m('#ffffff', { cap: 0 })));
    pb.box(x0 + 0.3, b1 - 0.1, -z1, x1 - 0.3, b1, -z0, gold);
    return;
  }
  for (const s of [-1, 1]) {
    const fx = (s < 0 ? x0 : x1) + s * 0.5, fy = snowAt(fx, z) - 0.3;
    lattice(pb, W(fx, fy, z), W(fx, b1 + 0.6, z), { size: 0.6, bay: 3.0, m: 0.04, chord: 0.07, opts: metal(m('#c9ccd2', { rust: 0.05 })), braceOpts: metal(m('#c9ccd2', { rust: 0.05 })), faces: [0] });
    pb.box(fx - 0.5, fy, wz - 0.5, fx + 0.5, fy + 0.7, wz + 0.5, metal(m(C.concrete, { chip: 0.4 })));
  }
  pb.box(x0, b0, -z1 + 0.3, x1, b1 - 0.1, -z0 - 0.3, painted(mi(P.pink, { cap: 0 })));
  const n = 5, wb = (x1 - x0) / (2 * n);
  for (let k = 0; k < n; k++) pb.box(x0 + wb * (2 * k + 0.5), b0 + 0.2, -z0 - 0.29, x0 + wb * (2 * k + 1.5), b1 - 0.3, -z0 - 0.27, painted(m('#ffffff', { cap: 0 })));
  // (a banner ridden under toward -pz, Peak Park's: the blocks on its other face too)
  if (o.twoFaced) for (let k = 0; k < n; k++) pb.box(x0 + wb * (2 * k + 0.5), b0 + 0.2, -z1 + 0.27, x0 + wb * (2 * k + 1.5), b1 - 0.3, -z1 + 0.29, painted(m('#ffffff', { cap: 0 })));
  pb.box(x0, b1 - 0.1, -z1 + 0.3, x1, b1, -z0 - 0.3, gold);
}

// ---------------------------------------------------------------------------------------------------------
// Taps: lamps, bells, a branch, side-hit markers (hazard orange on the part to hit)
// ---------------------------------------------------------------------------------------------------------
function tapProp(pb, o) {
  const [x, z] = o.at, y = snowAt(x, z), wz = -z, h1 = o.h1;
  const wob = OBJECT_WOBBLE_IDS.includes(o.id) ? o.id : null;
  pb.wobble = wob;
  const band = (yy, r) => { const g = new THREE.CylinderGeometry(r, r, 0.22, 10, 1, true); g.translate(x, yy, wz); pb.add(g, m(C.hazard, { cap: 0 })); };
  switch (o.kind) {
    case 'lamp': {
      // a striped post and a big orange hazard lamp on top
      pb.rod(W(x, y - 0.3, z), W(x, y + h1 - 0.45, z), 0.08, m(C.yellow, { rust: 0.2 }), 6);
      band(y + (h1 - 0.45) * 0.5, 0.1); // (the hazard band, orange)
      pb.box(x - 0.3, y + h1 - 0.45, wz - 0.3, x + 0.3, y + h1 - 0.35, wz + 0.3, m(C.black));
      const lamp = new THREE.CylinderGeometry(0.24, 0.3, 0.38, 10); lamp.translate(x, y + h1 - 0.16, wz);
      pb.add(lamp, mi(C.hazard, { cap: 0 }));
      break;
    }
    case 'bell': {
      // a bell hung from an arm, its post a step down the hill (the old hoop bonks' bell, mainline.js)
      const top = y + Math.max(h1 + 0.35, 1.2), px = x, pz = z + 0.9;
      pb.rod(W(px, snowAt(px, pz) - 0.3, pz), W(px, top, pz), 0.07, mi(C.steelMid), 6);
      pb.rod(W(px, top, pz), W(x, top, z), 0.05, m(C.steelMid), 5);
      const bell = new THREE.CylinderGeometry(0.18, 0.42, 0.55, 12, 1, true); bell.translate(x, top - 0.33, wz);
      pb.add(bell, mi('#E0B03A', { rust: 0.1, chip: 0.2 }));
      const cap = new THREE.SphereGeometry(0.18, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.translate(x, top - 0.06, wz);
      pb.add(cap, m('#E0B03A', { rust: 0.1, chip: 0.2 }));
      band(top - 0.62, 0.43);
      break;
    }
    case 'branch': {
      // a snow-loaded branch off the fir P-BC1 (C-010), an orange ribbon at its tip
      const t = OBJECT_BY_ID['P-BC1'], yb = y + h1;
      pb.rod(W(t.at[0], yb + 0.3, t.at[1]), W(x, yb, z), 0.12, mi('#3A3F52', { cap: 0 }), 6, 0.06);
      const r = rng(13);
      for (let k = 0; k < 4; k++) {
        const s = 0.3 + k * 0.22, bx = t.at[0] + (x - t.at[0]) * s, bz = t.at[1] + (z - t.at[1]) * s;
        const g = new THREE.IcosahedronGeometry(0.32 + r() * 0.12, 0); g.scale(1.4, 0.6, 1.2); g.translate(bx, yb + 0.25 - s * 0.2, -bz);
        pb.add(g, m('#F8F8FD', { cap: 1, chip: 0 }));
      }
      pb.box(x - 0.08, yb - 0.55, wz - 0.04, x + 0.08, yb, wz + 0.04, { ...m(C.hazard, { cap: 0 }), sway: 1 });
      break;
    }
    case 'stump': {
      const g = new THREE.CylinderGeometry(0.42, 0.5, h1 + 0.3, 9); g.translate(x, y + (h1 - 0.3) / 2, wz);
      pb.add(g, m(C.wood, { rust: 0, chip: 0.1, cap: 1 }));
      band(y + h1 - 0.25, 0.44);
      break;
    }
    case 'fence post': {
      pb.box(x - 0.12, y - 0.3, wz - 0.12, x + 0.12, y + h1, wz + 0.12, m(C.wood, { rust: 0 }));
      pb.box(x - 0.6, y + h1 - 0.35, wz - 0.02, x + 0.12, y + h1 - 0.2, wz + 0.02, m('#9a6b42', { cap: 0 }));
      band(y + h1 - 0.12, 0.15);
      break;
    }
    case 'cable drum': {
      // a wooden cable spool on its side, rim and core
      const r0 = h1 / 2;
      for (const dx of [-0.45, 0.45]) { const g = new THREE.CylinderGeometry(r0, r0, 0.1, 8); g.rotateZ(Math.PI / 2); g.translate(x + dx, y + r0, wz); pb.add(g, m(C.wood, { rust: 0 })); }
      const core = new THREE.CylinderGeometry(r0 * 0.55, r0 * 0.55, 0.8, 8, 1, true); core.rotateZ(Math.PI / 2); core.translate(x, y + r0, wz);
      pb.add(core, m(C.hazard, { cap: 0 }));
      break;
    }
    case 'rebar stake': {
      for (const [dx, dz] of [[-0.2, 0], [0.15, 0.12], [0.05, -0.18]]) {
        pb.rod(W(x + dx, y - 0.3, z + dz), W(x + dx * 0.6, y + h1 - 0.1, z + dz * 0.6), 0.03, m('#A4532A', { rust: 0.8 }), 4);
        pb.box(x + dx * 0.6 - 0.1, y + h1 - 0.15, -(z + dz * 0.6) - 0.1, x + dx * 0.6 + 0.1, y + h1 + 0.05, -(z + dz * 0.6) + 0.1, m(C.hazard, { cap: 0 }));
      }
      break;
    }
    case 'sapling': {
      pb.rod(W(x, y - 0.3, z), W(x, y + h1 + 0.4, z), 0.06, m('#3A3F52', { cap: 0 }), 5);
      const g = new THREE.IcosahedronGeometry(0.45, 0); g.scale(1.1, 0.8, 1.1); g.translate(x, y + h1 + 0.3, wz);
      pb.add(g, m('#F8F8FD', { cap: 1, chip: 0 }));
      band(y + 0.7, 0.08);
      break;
    }
    case 'rock': {
      const g = new THREE.DodecahedronGeometry(0.7, 0); g.scale(1, (h1 + 0.2) / 1.4, 0.9); g.rotateY(0.7); g.translate(x, y + (h1 - 0.2) / 2, wz);
      pb.add(g, m(C.rock, { rust: 0, chip: 0.1, cap: 1 }));
      // a paint splash on the uphill face
      pb.box(x - 0.3, y + h1 * 0.4, wz + 0.45, x + 0.3, y + h1 * 0.7, wz + 0.55, m(C.hazard, { cap: 0 }));
      break;
    }
    case 'log end': {
      const g = new THREE.CylinderGeometry(0.42, 0.45, 2.2, 10); g.rotateX(Math.PI / 2); g.translate(x, y + h1 - 0.42, wz - 0.6);
      pb.add(g, m(C.woodDark, { rust: 0, cap: 1 }));
      const end = new THREE.CircleGeometry(0.4, 10); end.translate(x, y + h1 - 0.42, wz + 0.52);
      pb.add(end, m(C.hazard, { cap: 0 }));
      break;
    }
    case 'road marker': {
      pb.box(x - 0.09, y - 0.3, wz - 0.09, x + 0.09, y + h1, wz + 0.09, mi(C.yellow));
      pb.box(x - 0.1, y + h1 * 0.45, wz - 0.1, x + 0.1, y + h1 * 0.6, wz + 0.1, m(C.black, { cap: 0 }));
      pb.box(x - 0.1, y + h1 - 0.3, wz + 0.09, x + 0.1, y + h1 - 0.1, wz + 0.11, m(C.hazard, { cap: 0 }));
      break;
    }
    default: {
      // anything else: a hazard post
      pb.rod(W(x, y - 0.3, z), W(x, y + h1, z), Math.min(0.2, o.r), mi(C.hazard), 8);
    }
  }
  pb.wobble = null;
}

// ---------------------------------------------------------------------------------------------------------
// Rocks, gates, spray targets
// ---------------------------------------------------------------------------------------------------------
function rockProp(pb, x, z, r, H, seed) {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const rr = rng(seed);
  g.scale(r * (1 + rr() * 0.2), H * 0.65, r * (0.9 + rr() * 0.2)); g.rotateY(rr() * 3); g.translate(x, snowAt(x, z) + H * 0.3, -z);
  pb.add(g, mi(C.rock, { rust: 0, chip: 0.15, cap: 1 }));
}

function featherFlag(pb, x, z, H, hex, wob) {
  const y = snowAt(x, z) - 0.2, wz = -z;
  pb.rod(W(x, y, z), W(x, y + H, z), 0.04, { ...m(C.steel, { ink: true }), wobble: wob }, 5);
  // the feather: a tall banner off the pole's downhill side, curved at the top
  const pts = [];
  const hgt = H * 0.72, w = 0.75;
  for (let i = 0; i <= 6; i++) { const t = i / 6, yy = y + H - 0.1 - hgt * (1 - t); pts.push([yy, w * (t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15 * 0.7)]); }
  const pos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [y0, w0] = pts[i], [y1, w1] = pts[i + 1];
    const q = [[x, y0, wz], [x + w0, y0, wz - 0.05], [x + w1, y1, wz - 0.05], [x, y1, wz]];
    for (const k of [0, 1, 2, 0, 2, 3]) pos.push(...q[k]);
    for (const k of [0, 2, 1, 0, 3, 2]) pos.push(...q[k]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  pb.add(g, { ...m(hex, { cap: 0, chip: 0 }), sway: 1, wobble: wob, flat: true });
}

function gateProp(pb, o) {
  const wob = OBJECT_WOBBLE_IDS.includes(o.id) ? o.id : null;
  switch (o.kind) {
    case 'flag': {
      // speed gates: a pink feather on the left post, a cyan one on the right
      const [a, b] = o.a[0] < o.b[0] ? [o.a, o.b] : [o.b, o.a];
      featherFlag(pb, a[0], a[1], o.H, P.pink, wob);
      featherFlag(pb, b[0], b[1], o.H, P.cyan, wob);
      break;
    }
    case 'stubby': {
      // banked-slalom stubbies (D-082): fat padded posts, red and blue gates in turn, white tops
      const n = Number(o.id.slice(-1)) || 1;
      for (const [x, z] of [o.a, o.b]) {
        const y = snowAt(x, z);
        const g = new THREE.CylinderGeometry(0.22, 0.28, 1.1, 10); g.translate(x, y + 0.45, -z);
        pb.add(g, { ...mi(n % 2 ? C.red : C.blue, { cap: 0 }), wobble: wob });
        const t = new THREE.CylinderGeometry(0.23, 0.23, 0.18, 10); t.translate(x, y + 0.92, -z);
        pb.add(t, { ...m('#ffffff', { cap: 0 }), wobble: wob });
      }
      break;
    }
    case 'scaffold': {
      // a scaffold frame over the track: two towers, a top bar, a hazard banner across it
      const yA = snowAt(o.a[0], o.a[1]) - 0.3, yB = snowAt(o.b[0], o.b[1]) - 0.3, top = Math.max(yA, yB) + 0.3 + o.H;
      for (const [x, z] of [o.a, o.b]) for (const dz of [-0.5, 0.5]) pb.rod(W(x, snowAt(x, z + dz) - 0.3, z + dz), W(x, top, z + dz), 0.05, mi(C.steelMid, { rust: 0.3 }), 6);
      for (const dz of [-0.5, 0.5]) pb.rod(W(o.a[0], top, o.a[1] + dz), W(o.b[0], top, o.b[1] + dz), 0.05, mi(C.steelMid, { rust: 0.3 }), 6);
      for (const [x, z] of [o.a, o.b]) beam(pb, W(x, snowAt(x, z) + 0.2, z - 0.5), W(x, top - 0.2, z + 0.5), 0.04, 0.04, m(C.yellow));
      for (let k = 0, x = Math.min(o.a[0], o.b[0]); x < Math.max(o.a[0], o.b[0]) - 0.01; x += 0.55, k++) {
        pb.box(x, top - 0.6, -(o.a[1] - 0.52), Math.min(x + 0.55, Math.max(o.a[0], o.b[0])), top - 0.1, -(o.a[1] - 0.55), m(k % 2 ? C.black : C.yellow, { cap: 0 }));
      }
      // scaffold planks on top
      pb.box(Math.min(o.a[0], o.b[0]) - 0.3, top + 0.05, -(o.a[1] - 0.6), Math.max(o.a[0], o.b[0]) + 0.3, top + 0.15, -(o.a[1] + 0.6), m(C.wood, { cap: 1 }));
      break;
    }
    case 'cairn': {
      // stacked stones with a little orange flag on top
      const r = rng(o.id.length * 7);
      for (const [x, z] of [o.a, o.b]) {
        let yy = snowAt(x, z) - 0.15;
        const sizes = [0.62, 0.46, 0.32];
        for (const s of sizes) {
          const g = new THREE.DodecahedronGeometry(s, 0); g.scale(1, 0.62, 1); g.rotateY(r() * 3); g.translate(x + (r() - 0.5) * 0.1, yy + s * 0.55, -z);
          pb.add(g, m(C.rock, { rust: 0, chip: 0.1, cap: 1, ink: s > 0.6 }));
          yy += s * 1.1;
        }
        pb.rod(W(x, yy - 0.1, z), W(x, yy + 0.7, z), 0.02, m(C.steel), 4);
        pb.box(x, yy + 0.4, -z - 0.01, x + 0.4, yy + 0.68, -z + 0.01, { ...m(C.hazard, { cap: 0 }), sway: 1 });
      }
      break;
    }
    case 'tape': {
      // the finish tape: two striped posts and a red-and-white tape across the run, moving in the wind
      for (const [x, z] of [o.a, o.b]) for (let k = 0, yy = snowAt(x, z) - 0.3; yy < snowAt(x, z) + o.H + 0.2; yy += 0.3, k++) {
        pb.rod(W(x, yy, z), W(x, yy + 0.3, z), 0.06, m(k % 2 ? C.red : '#ffffff', { ink: k === 0 }), 6);
      }
      const n = Math.round(Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) / 1.4);
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const p0 = [o.a[0] + (o.b[0] - o.a[0]) * t0, o.a[1] + (o.b[1] - o.a[1]) * t0], p1 = [o.a[0] + (o.b[0] - o.a[0]) * t1, o.a[1] + (o.b[1] - o.a[1]) * t1];
        const sag = (t) => 0.18 * Math.sin(Math.PI * t);
        beam(pb, W(p0[0], snowAt(...p0) + o.H - sag(t0), p0[1]), W(p1[0], snowAt(...p1) + o.H - sag(t1), p1[1]), 0.015, 0.14, { ...m(k % 2 ? C.red : '#ffffff', { cap: 0 }), sway: 1 });
      }
      break;
    }
    default: break; // fir pairs: trees.js
  }
}

function sprayProp(pb, o) {
  const [x, z] = o.at, y = snowAt(x, z), wz = -z;
  switch (o.kind) {
    case 'crowd': {
      // a plywood cut-out crowd on a low board, facing up the hill
      const r = rng(21);
      const shirts = [P.pink, P.cyan, C.yellow, P.lime, C.hazard, '#8E4F9E'];
      pb.box(x - 3, y - 0.2, wz - 0.1, x + 3, y + 0.5, wz + 0.1, mi('#c9a26b', { rust: 0 }));
      for (let k = 0; k < 6; k++) {
        const px = x - 2.5 + k, hgt = 1.4 + r() * 0.35;
        pb.box(px - 0.3, y + 0.5, wz + 0.02, px + 0.3, y + 0.5 + hgt * 0.62, wz + 0.1, mi(shirts[k], { cap: 0 }));
        const head = new THREE.CircleGeometry(0.22, 10); head.translate(px, y + 0.5 + hgt * 0.62 + 0.22, wz + 0.1);
        pb.add(head, m('#E9C9A0', { cap: 0 }));
        const back = new THREE.CircleGeometry(0.22, 10); back.rotateY(Math.PI); back.translate(px, y + 0.5 + hgt * 0.62 + 0.22, wz + 0.02);
        pb.add(back, m('#E9C9A0', { cap: 0 }));
        // arms up
        beam(pb, W(px - 0.28, y + 0.5 + hgt * 0.55, z - 0.06), W(px - 0.55, y + 0.5 + hgt + 0.15, z - 0.06), 0.1, 0.08, m(shirts[k], { cap: 0 }));
      }
      break;
    }
    case 'banner': {
      // a sponsor banner on two posts on the bank
      const hx = 2.2;
      for (const s of [-1, 1]) pb.rod(W(x, snowAt(x, z + s * hx) - 0.3, z + s * hx), W(x, y + 1.9, z + s * hx), 0.05, m(C.steel), 5);
      pb.box(x - 0.03, y + 0.7, wz - hx, x + 0.03, y + 1.8, wz + hx, mi(P.pink, { cap: 0 }));
      for (let k = 0; k < 4; k++) pb.box(x + (x < -100 ? 0.035 : -0.04), y + 1.0, wz - hx + 0.5 + k * 1.05, x + (x < -100 ? 0.05 : -0.035), y + 1.5, wz - hx + 1.15 + k * 1.05, m('#ffffff', { cap: 0 }));
      break;
    }
    case 'car': {
      // a snowed-in parked car
      const col = C.blue;
      pb.box(x - 0.9, y - 0.1, wz - 2.1, x + 0.9, y + 0.85, wz + 2.1, mi(col, { rust: 0.3, chip: 0.3 }));
      pb.box(x - 0.8, y + 0.85, wz - 1.1, x + 0.8, y + 1.45, wz + 0.9, mi(col, { rust: 0.3, chip: 0.3 }));
      pb.box(x - 0.81, y + 0.95, wz - 1.0, x + 0.81, y + 1.38, wz + 0.8, m('#1c2630', { cap: 0 }));
      const drift = new THREE.SphereGeometry(1.2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); drift.scale(1, 0.55, 2.2); drift.translate(x, y + 1.4, wz);
      pb.add(drift, m('#F8F8FD', { cap: 1, chip: 0 }));
      break;
    }
    default: pb.box(x - 1, y, wz - 0.05, x + 1, y + 1.5, wz + 0.05, mi(P.pink, { cap: 0 }));
  }
}

/**
 * Draw the static objects into the zone prop builders. `where` is 'garden' (park.js's builders) or 'mountain'
 * (mainline.js's); `pick(pz, px)` returns the builder for a park point.
 */
export function buildObjectProps(pick, where, only = null) {
  const inGarden = (o) => {
    const g = ZONES.find((q) => q.name === 'SCRAP GARDEN');
    return !!(g && o.at[1] >= g.pz[0] && o.at[1] < g.pz[1]); // (a map with no Garden: false, so its objects are drawn on the mountain)
  };
  let n = 0;
  OBJECTS.forEach((o, i) => {
    if (!drawnHere(o) || (where === 'garden') !== inGarden(o) || (only && only !== o.id)) return;
    const pb = pick(o.at[1], o.at[0]);
    switch (o.verb) {
      case 'ring': ringProp(pb, o); break;
      case 'portal': portalProp(pb, o); break;
      case 'under': if (o.bar) barProp(pb, o); break;
      case 'tap': tapProp(pb, o); break;
      case 'pass': if (o.kind === 'rock') rockProp(pb, o.at[0], o.at[1], o.r, o.H, i + 3); break;
      case 'gate': gateProp(pb, o); break;
      case 'spray': sprayProp(pb, o); break;
      default: return; // knock and scrap: the dynamic meshes
    }
    n++;
  });
  return n;
}

// ---------------------------------------------------------------------------------------------------------
// Dynamic: the knock pieces and the scrap tokens (one mesh each for the whole park), and the aim halo
// ---------------------------------------------------------------------------------------------------------
/** One knock piece's geometry, built at the origin (its foot), by kind. */
function knockPiece(kind, H, r, k) {
  const pb = new PropBuilder();
  const O = (x, y, z) => new THREE.Vector3(x, y, z);
  switch (kind) {
    case 'pallet': {
      // three pallets stacked, a strap of orange round them
      const ph = H / 3;
      for (let i = 0; i < 3; i++) {
        pb.box(-0.6, i * ph, -0.5, 0.6, i * ph + ph * 0.25, 0.5, mi(C.wood, { rust: 0 }));
        for (const x of [-0.5, 0, 0.5]) pb.box(x - 0.07, i * ph + ph * 0.25, -0.5, x + 0.07, i * ph + ph * 0.75, 0.5, m(C.woodDark, { rust: 0 }));
        pb.box(-0.6, i * ph + ph * 0.75, -0.5, 0.6, i * ph + ph, 0.5, m(C.wood, { rust: 0 }));
      }
      pb.box(-0.02, 0, -0.52, 0.12, H + 0.02, 0.52, m(C.hazard, { cap: 0 }));
      break;
    }
    case 'barrel': {
      const col = [C.blue, C.hazard, C.red][k % 3];
      const g = new THREE.CylinderGeometry(r, r, H, 10); g.translate(0, H / 2, 0); pb.add(g, mi(col, { rust: 0.5, chip: 0.4 }));
      for (const yy of [0.3, 0.7]) { const b = new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.06, 12, 1, true); b.translate(0, H * yy, 0); pb.add(b, m('#ffffff', { cap: 0 })); }
      break;
    }
    case 'cone': {
      const g = new THREE.ConeGeometry(r, H, 10, 1, true); g.translate(0, H / 2 + 0.04, 0); pb.add(g, mi(C.hazard, { cap: 0 }));
      const b = new THREE.CylinderGeometry(r * 0.52, r * 0.62, 0.12, 10, 1, true); b.translate(0, H * 0.55, 0); pb.add(b, m('#ffffff', { cap: 0 }));
      pb.box(-r * 1.2, 0, -r * 1.2, r * 1.2, 0.05, r * 1.2, m(C.hazard, { cap: 0 }));
      break;
    }
    case 'barrier': {
      // a plastic road barrier, red and white blocks
      for (let i = 0; i < 2; i++) pb.box(-r + i * r, 0, -0.22, i * r, H, 0.22, mi(i ? '#ffffff' : C.red, { cap: 1, chip: 0 }));
      break;
    }
    case 'aboard': {
      // an A-frame sponsor board: two panels leaning together, pink with a white stripe
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(2 * r + 0.4, H, 0.05); g.rotateX(s * 0.32); g.translate(0, H / 2 * Math.cos(0.32), s * H / 2 * Math.sin(0.32));
        pb.add(g, mi(k % 2 ? P.cyan : P.pink, { cap: 1, chip: 0.1 }));
        const st = new THREE.BoxGeometry(2 * r + 0.42, 0.18, 0.06); st.rotateX(s * 0.32); st.translate(0, H * 0.55 * Math.cos(0.32), s * H * 0.55 * Math.sin(0.32));
        pb.add(st, m('#ffffff', { cap: 0 }));
      }
      break;
    }
    case 'foam': {
      pb.box(-r * 1.5, 0, -r * 0.6, r * 1.5, H, r * 0.6, mi(k % 2 ? P.lime : P.pink, { cap: 1, chip: 0 }));
      pb.box(-r * 1.51, H * 0.4, -r * 0.61, r * 1.51, H * 0.6, r * 0.61, m('#ffffff', { cap: 0 }));
      break;
    }
    case 'tyres': {
      const n = Math.max(2, Math.round(H / 0.32));
      for (let i = 0; i < n; i++) { const g = new THREE.TorusGeometry(r * 0.75, r * 0.28, 5, 10); g.rotateX(Math.PI / 2); g.translate(0, 0.16 + i * (H - 0.16) / n, 0); pb.add(g, mi(i === n - 1 ? C.hazard : '#1d1f27', { cap: 1, chip: 0 })); }
      break;
    }
    default: pb.box(-r, 0, -r, r, H, r, mi(C.hazard));
  }
  return pb.build().geo;
}

function scrapToken(gold = false) {
  // a hex nut, big enough to read at speed, on edge. Stage N1 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.4): gold is
  // the PERFECT POP's colour, so only a GOLD arc's nuts are gold (and larger); a plain arc's are bright steel
  const pb = new PropBuilder(), R = gold ? 0.74 : 0.62;
  const g = new THREE.CylinderGeometry(R, R, 0.22, 6); g.rotateX(Math.PI / 2);
  const [face, side] = gold ? ['#FFD43A', '#E89A12'] : ['#E4EAF2', '#8E99AB'];
  pb.add(g, { colour: (p, n) => (Math.abs(n.z) > 0.9 ? lin(face) : lin(side)), rust: 0, chip: 0, cap: 0, ink: false, flat: true });
  return pb.build().geo;
}

function goldDot() {
  // a small gold diamond on the PERFECT POP flight (8 triangles)
  const pb = new PropBuilder();
  const g = new THREE.OctahedronGeometry(0.26, 0); g.scale(1, 1.3, 1);
  pb.add(g, { colour: () => lin('#FFC21A'), rust: 0, chip: 0, cap: 0, ink: false, flat: true });
  return pb.build().geo;
}

/** A merged dynamic mesh of many pieces, each with its own matrix, rewritten on the CPU when one moves. */
function pieceMesh(material, defs) {
  const geos = defs.map((d) => d.geo);
  const counts = geos.map((g) => g.getAttribute('position').count);
  const total = counts.reduce((a, b) => a + b, 0);
  const pos = new Float32Array(total * 3), nrm = new Float32Array(total * 3), col = new Float32Array(total * 3), junk = new Float32Array(total * 3), move = new Float32Array(total * 2);
  const pieces = [];
  let off = 0;
  defs.forEach((d, i) => {
    const g = geos[i], n = counts[i];
    col.set(g.getAttribute('color').array, off * 3);
    junk.set(g.getAttribute('junk').array, off * 3);
    pieces.push({ ...d, off, n, lp: g.getAttribute('position').array.slice(), ln: g.getAttribute('normal').array.slice(), mat: new THREE.Matrix4(), dirty: true });
    off += n;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('junk', new THREE.BufferAttribute(junk, 3));
  geo.setAttribute('move', new THREE.BufferAttribute(move, 2));
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  function write(p) {
    nm.getNormalMatrix(p.mat);
    for (let i = 0; i < p.n; i++) {
      v.fromArray(p.lp, i * 3).applyMatrix4(p.mat); v.toArray(pos, (p.off + i) * 3);
      v.fromArray(p.ln, i * 3).applyMatrix3(nm).normalize(); v.toArray(nrm, (p.off + i) * 3);
    }
    p.dirty = false;
  }
  function flush() {
    let any = false;
    for (const p of pieces) if (p.dirty) { write(p); any = true; }
    if (any) { geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; }
  }
  return { mesh, pieces, flush, triangles: total / 3 };
}

/**
 * pieceMesh split into chunks of CHUNK m of pz, each hidden past DYN_FAR from the camera, so only the knock
 * pieces and tokens near the rider are drawn (a draw call each for the one or two chunks in range).
 */
const CHUNK = 150, DYN_FAR = 200; // m: knock pieces and tokens are small; past 200 m they are a pixel
function chunkedMesh(scene, material, defs, name) {
  const by = new Map();
  for (const d of defs) { const k = Math.floor(d.z / CHUNK); if (!by.has(k)) by.set(k, []); by.get(k).push(d); }
  const parts = [...by.entries()].map(([k, list]) => {
    const pm = pieceMesh(material, list);
    pm.mesh.name = `${name}:${k}`;
    scene.add(pm.mesh);
    const box = new THREE.Box3();
    for (const d of list) box.expandByPoint(new THREE.Vector3(d.x, d.y, -d.z));
    box.expandByScalar(6);
    return { ...pm, box };
  });
  return {
    meshes: parts.map((q) => q.mesh),
    pieces: parts.flatMap((q) => q.pieces),
    triangles: parts.reduce((a, q) => a + q.triangles, 0),
    flush() { for (const q of parts) if (q.mesh.visible) q.flush(); },
    cull(camera) { if (camera) for (const q of parts) q.mesh.visible = q.box.distanceToPoint(camera.position) < Math.min(DYN_FAR, LIGHT.PROPS_FAR); },
  };
}

/** The knock pieces' rest places: { id, piece, kind, x, z, y, yaw, geo }. */
export function knockPieces() {
  const out = [];
  for (const o of OBJECTS) {
    if (o.verb !== 'knock') continue;
    o.pieces.forEach(([x, z], k) => {
      // a piece faces across the track, a little turned
      const yaw = ((k * 37 + o.id.length * 11) % 20 - 10) * 0.02;
      out.push({ id: o.id, piece: k, kind: o.kind, x, z, y: snowAt(x, z) - 0.04, yaw, geo: knockPiece(o.kind, o.H, o.r, k) });
    });
  }
  return out;
}

/** The scrap tokens: { id, k, x, y, z, gold } (park x, world y, park z). */
export function scrapTokens() {
  const out = [];
  for (const o of OBJECTS) if (o.verb === 'scrap') o.pts.forEach(([x, z, h], k) => out.push({ id: o.id, k, x, z, y: snowAt(x, z) + h + 0.9, gold: o.tier === 'gold' }));
  return out;
}

/** Stage N1: the gold dots on each GOLD arc's PERFECT POP flight (park/objects.js goldDots), { id, k, x, y, z, dot }.
 *  They ride in the tokens' mesh and are never taken (their id is the arc's id + ':dot'). */
export function goldDotPieces() {
  const out = [];
  for (const o of OBJECTS) goldDots(o).forEach(([x, y, z], k) => out.push({ id: `${o.id}:dot`, k, x, z, y, dot: true }));
  return out;
}

const KNOCK = { LIFE: 1.6, G: 15, UP: [2.5, 4.5], CARRY: 0.75, SPIN: 7 };
const RING_COL = { gold: new THREE.Color('#FFC21A'), white: new THREE.Color('#FFFFFF') };

/**
 * The objects' dynamic side: knock scatter, scrap pickup, the aim halo on the armed ring, and the hit FX (bursts
 * through effects.js's particles). `fx` is { emit, spray, mist, quality } from createEffects.
 */
export function createObjectFx(scene, material, fx) {
  const q = fx.quality || 1;
  // knocks
  const kdefs = knockPieces();
  const K = chunkedMesh(scene, material, kdefs, 'objects:knock');
  const rest = (p) => {
    p.mat.compose(new THREE.Vector3(p.x, p.y, -p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw), new THREE.Vector3(1, 1, 1));
    p.live = null; p.dirty = true;
  };
  K.pieces.forEach(rest);
  // scrap
  const sdefs = [...scrapTokens().map((t) => ({ ...t, geo: scrapToken(t.gold) })), ...goldDotPieces().map((d) => ({ ...d, geo: goldDot() }))];
  // the tokens are unlit, so they read against the snow in any light
  const S = chunkedMesh(scene, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }), sdefs, 'objects:scrap');
  // the aim halo: a thin additive ring that sits in the armed ring's hole
  const haloMat = new THREE.MeshBasicMaterial({ color: '#FFC21A', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 40), haloMat);
  halo.name = 'objects:aim'; halo.visible = false; halo.frustumCulled = false; halo.renderOrder = 4;
  scene.add(halo);
  let time = 0, lastZ = -Infinity;

  const reset = () => { K.pieces.forEach(rest); for (const t of S.pieces) { t.got = null; } };
  const qv = new THREE.Quaternion(), ev = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3();

  return {
    knock: K, scrap: S, halo,
    triangles: () => K.triangles + S.triangles,
    event(e, r) {
      if (e.type === 'respawn' || e.type === 'lift') { reset(); return; }
      if (e.type === 'knock') {
        const p = K.pieces.find((k) => k.id === e.id && k.piece === e.piece);
        if (!p || p.live) return;
        // the piece takes the rider's velocity (world: x, y, -z), a kick up and a spin
        const sp = Math.hypot(r.vx || 0, r.vz || 0);
        p.live = {
          t: 0, x: p.x, y: p.y, z: -p.z,
          vx: (r.vx || 0) * KNOCK.CARRY + (Math.random() - 0.5) * 3, vy: KNOCK.UP[0] + Math.random() * (KNOCK.UP[1] - KNOCK.UP[0]) + sp * 0.08, vz: -(r.vz || 0) * KNOCK.CARRY + (Math.random() - 0.5) * 3,
          rx: 0, ry: p.yaw, rz: 0, wx: (Math.random() - 0.5) * KNOCK.SPIN, wy: (Math.random() - 0.5) * KNOCK.SPIN, wz: (Math.random() - 0.5) * KNOCK.SPIN,
        };
        fx.spray(Math.round(10 * q), p.x, p.y + 0.4, -p.z, r.vx || 0, -(r.vz || 0), 3, 2.5, Math.PI, 0.24);
        return;
      }
      if (e.type === 'scrap') {
        // the token nearest the rider's centre
        let best = null, bd = Infinity;
        for (const t of S.pieces) if (t.id === e.id && !t.got) { const d = Math.hypot(t.x - r.x, t.z - r.z, t.y - (r.y + 0.9)); if (d < bd) { bd = d; best = t; } }
        if (best) { best.got = { t: 0 }; for (let i = 0; i < 8 * q; i++) fx.emit(1, best.x, best.y, -best.z, (Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 4, 0.4, 0.12, fx.gold[i % 3]); }
        return;
      }
      if (e.type === 'hoop' && e.through && !e.h1) {
        // a gold burst round the rim of the ring just threaded
        const o = OBJECT_BY_ID[e.id];
        if (!o) return;
        if (o.verb === 'portal') {
          // N2: a gold burst round the opening just passed (its sides, and its top if it has one)
          const [x, z] = o.at, y = snowAt(x, z), y0 = y + o.h0 - 0.8, y1 = y + (o.h1 ?? o.h0 + 3) + 0.9, half = o.w / 2;
          for (let i = 0; i < 36 * q; i++) {
            const t = (i % 12) / 11, side = i % 3;
            const px = side === 2 ? x - half + t * o.w : x + (side ? half : -half), py = side === 2 ? y1 : y0 + t * (y1 - y0);
            fx.emit(1, px, py, -z, (px - x) * 1.2, (py - (y0 + y1) / 2) * 0.6 + 1, -(r.vz || 0) * 0.3, 0.55, 0.16, fx.gold[i % 3]);
          }
          return;
        }
        const g = ringOf(o);
        for (let i = 0; i < 36 * q; i++) {
          const a = (i / 36) * Math.PI * 2;
          fx.emit(1, g.x + Math.cos(a) * g.R, g.y + Math.sin(a) * g.R, -g.z, Math.cos(a) * 3, Math.sin(a) * 3 + 1, -(r.vz || 0) * 0.3, 0.55, 0.16, fx.gold[i % 3]);
        }
        return;
      }
      if (e.type === 'graze' && e.how === 'close' && e.obj) {
        // snow falls off the tree (or puffs off the rock) the rider just skimmed
        const o = OBJECT_BY_ID[e.id];
        if (!o) return;
        const [x, z] = o.at, y = snowAt(x, z), tall = o.kind === 'rock' ? 1.2 : 4.5;
        for (let i = 0; i < 26 * q; i++) fx.emit(0, x + (Math.random() - 0.5) * 3, y + tall + Math.random() * 2.5, -z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 0.6, -0.5 - Math.random(), (Math.random() - 0.5) * 0.6, 1.1 + Math.random() * 0.5, 0.26);
        return;
      }
      if (e.type === 'gate') {
        const o = OBJECT_BY_ID[e.id];
        if (!o) return;
        for (const [x, z] of [o.a, o.b]) fx.spray(Math.round(8 * q), x, snowAt(x, z) + 0.3, -z, 0, 0, 1.5, 2, Math.PI, 0.2);
        return;
      }
      if (e.type === 'spray') {
        // the target gets splattered: a heavy white burst on it
        const o = OBJECT_BY_ID[e.id];
        if (!o) return;
        const [x, z] = o.at;
        fx.spray(Math.round(34 * q), x, snowAt(x, z) + 1.2, -z, (r.x - x) * -1, (r.z - z), 2.5, 1.5, Math.PI, 0.34);
        return;
      }
      if (e.type === 'bonk' && e.obj) {
        const o = OBJECT_BY_ID[e.id];
        if (!o) return;
        const [x, z] = o.at, y = snowAt(x, z) + (o.h1 || 1);
        for (let i = 0; i < 14 * q; i++) fx.emit(1, x, y, -z, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.35, 0.1, fx.gold[i % 3]);
      }
    },
    update(dt, r, camera) {
      time += dt;
      // the sim drops its knocked and collected sets when the rider jumps back up the hill (sim/objects.js)
      if (r.z < lastZ - 30) reset();
      lastZ = r.z;
      K.cull(camera); S.cull(camera);
      for (const p of K.pieces) {
        const L = p.live;
        if (!L || L.done) continue;
        L.t += dt;
        L.vy -= KNOCK.G * dt;
        L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt;
        L.rx += L.wx * dt; L.ry += L.wy * dt; L.rz += L.wz * dt;
        const ground = snowAt(L.x, -L.z) - 0.05;
        if (L.y < ground) { L.y = ground; L.vy = Math.abs(L.vy) * 0.3; L.vx *= 0.6; L.vz *= 0.6; L.wx *= 0.5; L.wy *= 0.5; L.wz *= 0.5; }
        if (L.t > KNOCK.LIFE) L.done = true; // it rests where it fell until a respawn or a lift
        p.mat.compose(pv.set(L.x, L.y, L.z), qv.setFromEuler(ev.set(L.rx, L.ry, L.rz)), sv.set(1, 1, 1));
        p.dirty = true;
      }
      K.flush();
      // tokens: spin near the camera (or the rider), pop up and vanish when taken
      const cx = camera ? camera.position.x : r.x, cz = camera ? camera.position.z : -r.z;
      for (const t of S.pieces) {
        const near = Math.hypot(t.x - cx, -t.z - cz) < 140;
        if (t.got) {
          if (t.got.t > 0.35) { if (!t.gone) { t.mat.makeScale(0, 0, 0); t.dirty = true; t.gone = true; } continue; }
          t.got.t += dt;
          const k = 1 - t.got.t / 0.35;
          t.mat.compose(pv.set(t.x, t.y + (1 - k) * 1.6, -t.z), qv.setFromAxisAngle(new THREE.Vector3(0, 1, 0), time * 18), sv.setScalar(Math.max(0.01, k * 1.4)));
          t.dirty = true;
          continue;
        }
        if (t.gone) t.gone = false;
        if (!near && t.parked) continue;
        t.mat.compose(pv.set(t.x, t.y + Math.sin(time * 3 + t.k) * 0.12, -t.z), qv.setFromAxisAngle(new THREE.Vector3(0, 1, 0), time * 3 + t.k * 0.6), sv.set(1, 1, 1));
        t.parked = !near;
        t.dirty = true;
      }
      S.flush();
      // the aim halo: the armed ring glows gold when the flight as it is now threads it, white within 1 m of it
      const g = r.hoop;
      let show = false;
      if (g && r.mode === 'AIR' && r.vz > 0.5 && r.z < g.z) {
        const T = (g.z - r.z) / r.vz;
        const ex = g.x - (r.x + (r.vx || 0) * T), ey = g.y - (r.y + 0.8 + (r.vy || 0) * T - 0.5 * AIR.GRAVITY * T * T);
        const miss = Math.hypot(ex, ey) - g.innerR;
        if (miss < 1) {
          show = true;
          halo.position.set(g.x, g.y, -g.z);
          halo.scale.setScalar(g.innerR * (1 + 0.05 * Math.sin(time * 14)));
          haloMat.color.copy(miss < -0.2 ? RING_COL.gold : RING_COL.white);
          haloMat.opacity = miss < -0.2 ? 0.95 : 0.55;
        }
      }
      halo.visible = show;
    },
    reset,
  };
}

