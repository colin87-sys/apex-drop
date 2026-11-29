// APEX DROP vehicle — Wingsuit: black suit, teal/coral panels, cream piping, twin jets.
import {
  THREE, V3, TAU, Model, slab, loft, blob, box, cyl, rod, tube, torus, sphere, lathe, extrude,
  xf, mat4, col, mix, shade, tri, frac, hash, smooth, clamp, lerp, circlePts, gridSurface, orientOutward,
} from '../lib/kit.mjs';
import { C } from './palette.mjs';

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
  addJetPack(m);
  return m;
}

/**
 * Twin-jet pack. `o` maps a point authored in the legacy rider's body space; the default leaves it there.
 * The toy pack (buildWingsuitPack) re-centres it on the skeleton v2 chest joint.
 */
function addJetPack(m, o = (p) => p) {
  const at = (p, r) => ({ at: { p: o(p), ...(r ? { r } : {}) } });
  const jz = 0.25;
  m.add(box(0.2, 0.32, 0.07, 0.03), 'metal', C.steel, at([0, 1.2, jz - 0.03]));
  m.add(box(0.07, 0.26, 0.03, 0.012), 'dark', C.gunmetal, at([0, 1.22, jz + 0.02]));
  m.add(box(0.05, 0.06, 0.02, 0.008), 'emissive', '#59f3ff', at([0, 1.28, jz + 0.04]));
  for (const s of [-1, 1]) {
    const x = s * 0.1;
    // engine nacelle
    const prof = [[0.0, 0.2], [0.035, 0.195], [0.058, 0.17], [0.064, 0.1], [0.062, 0.0], [0.056, -0.06], [0.05, -0.08]];
    m.add(lathe(prof.map(([r, y]) => [r, y]), 24), 'metal', C.steel, {
      ...at([x, 1.1, jz + 0.02]),
      paint: (c) => (c.p.y > o([0, 1.27, 0])[1] ? ['dark', C.gunmetal] : Math.abs(c.p.y - o([0, 1.13, 0])[1]) < 0.012 ? ['dark', C.gunmetal] : null),
    });
    // intake grille ring + copper nozzle
    m.add(torus(0.05, 0.008, 8, 24), 'dark', C.gunmetal, at([x, 1.3, jz + 0.02], [Math.PI / 2, 0, 0]));
    const noz = [[0.05, 0.0], [0.056, -0.01], [0.052, -0.06], [0.044, -0.06], [0.04, -0.01]];
    m.add(lathe(noz, 24), 'metal', C.copper, at([x, 1.02, jz + 0.02]));
    m.add(cyl(0.038, 0.038, 0.01, 18), 'emissive', '#ff8a3a', at([x, 0.97, jz + 0.02]));
    // shoulder strap (orange)
    m.add(tube([[x * 0.9, 1.34, jz - 0.04], [x * 1.4, 1.45, 0.12], [x * 1.6, 1.42, -0.02], [x * 1.5, 1.28, -0.16]].map(o), 0.012, { seg: 6, samples: 20, rz: 0.028 }), 'accent', C.orange);
  }
  // Waist belt to the pack
  m.add(box(0.36, 0.035, 0.03, 0.01), 'dark', C.black, at([0, 1.0, jz - 0.05]));
}

/**
 * Toy riders (?anim=2): the jet pack only, in the chest joint's space (the membrane is skinned to the rider,
 * src/render/toy/wingMembrane.js). The legacy rider keeps wingsuit.glb with its rigid wings.
 */
export function buildWingsuitPack() {
  const m = new Model('wingsuit_pack');
  // legacy pack centre ~ (0, 1.17, 0.25) -> toy chest-local (0, 0.0, 0.24), a touch smaller
  const k = 0.86;
  addJetPack(m, ([x, y, z]) => [x * k, (y - 1.19) * k + 0.02, (z - 0.25) * k + 0.235]);
  return m;
}
