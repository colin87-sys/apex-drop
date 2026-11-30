// APEX DROP vehicle — Downhill MTB: teal frame, gold/orange fork, orange coil shock, knobby tyres.
import {
  THREE, V3, TAU, Model, slab, loft, blob, box, cyl, rod, tube, torus, sphere, lathe, extrude,
  xf, mat4, col, mix, shade, tri, frac, hash, smooth, clamp, lerp, circlePts, gridSurface, orientOutward,
} from '../lib/kit.mjs';
import { C } from './palette.mjs';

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

export function buildBike({ rig = false } = {}) {
  const m = new Model(rig ? 'bike_rig' : 'bike');
  // ?anim=2 rig (src/render/anim/vehicleRigs.js): the frame, a steering fork with the front wheel and the bars,
  // a spinning rear wheel, and cranks with pedals that stay level. m.bone is ignored when m.bones is null.
  if (rig) m.bones = ['bike', 'fork', 'wheelF', 'wheelR', 'crank', 'pedalL', 'pedalR'];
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

  m.bone = 'wheelF';
  wheel(m, fz, axleY);
  m.bone = 'wheelR';
  wheel(m, rz, axleY);
  m.bone = 'fork';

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
  m.add(rod(fp(0.43).toArray(), htTop.toArray(), 0.034, 16), 'primary', frameCol, { bone: 'bike' });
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
  m.bone = 'bike';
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
  m.bone = 'crank';
  m.add(cyl(0.085, 0.085, 0.008, 32), 'metal', C.gunmetal, { at: { p: [0.07, bb.y, bb.z], r: [0, 0, Math.PI / 2] } });
  m.add(torus(0.088, 0.006, 4, 32), 'dark', C.black, { at: { p: [0.07, bb.y, bb.z], r: [0, Math.PI / 2, 0] } });
  for (const s of [-1, 1]) {
    const pedZ = bb.z + s * 0.08;
    const pedY = bb.y - 0.05;
    m.add(rod([s * 0.08, bb.y, bb.z], [s * 0.14, pedY, pedZ], 0.012, 8), 'dark', C.black);
    const pedal = s < 0 ? 'pedalL' : 'pedalR';
    m.add(box(0.1, 0.018, 0.1, 0.006), 'dark', C.black, { at: { p: [s * 0.135, pedY - 0.01, pedZ] }, bone: pedal });
    for (const dx of [-0.035, 0.035]) for (const dz of [-0.04, 0.04]) {
      m.add(cyl(0.004, 0.004, 0.012, 4), 'metal', C.steel, { at: { p: [s * 0.135 + dx, pedY + 0.002, pedZ + dz] }, bone: pedal });
    }
  }
  // Chain: upper and lower runs to the cassette
  m.bone = 'bike';
  const cass = V3(0.07, axleY, rz);
  m.add(rod([0.07, bb.y + 0.085, bb.z], [0.07, cass.y + 0.05, cass.z], 0.005, 5), 'metal', C.gunmetal);
  m.add(rod([0.07, bb.y - 0.085, bb.z], [0.07, cass.y - 0.08, cass.z - 0.02], 0.005, 5), 'metal', C.gunmetal);
  m.add(cyl(0.05, 0.05, 0.03, 20), 'metal', C.steel, { at: { p: cass.toArray(), r: [0, 0, Math.PI / 2] }, bone: 'wheelR' });
  // Derailleur + chain guide
  m.add(box(0.02, 0.09, 0.04, 0.008), 'dark', C.black, { at: { p: [0.085, axleY - 0.09, rz + 0.02], r: [0.3, 0, 0] } });
  m.add(box(0.012, 0.06, 0.1, 0.01), 'dark', C.black, { at: { p: [0.085, bb.y + 0.05, bb.z + 0.02] } });
  // Brake calipers (orange-accented)
  m.add(box(0.03, 0.05, 0.04, 0.008), 'accent', C.orange, { at: { p: [-0.075, axleY + 0.06, fz + 0.06] }, bone: 'fork' });
  m.add(box(0.03, 0.05, 0.04, 0.008), 'accent', C.orange, { at: { p: [-0.075, axleY + 0.07, rz - 0.06] } });
  // Brake hose
  m.bone = 'fork';
  m.add(tube([[-0.27, barY + 0.04, barZ + 0.08], [-0.12, barY + 0.1, barZ + 0.06], [-0.07, crownHi.y, crownHi.z + 0.02], [-0.09, fp(0.25).y, fp(0.25).z + 0.03], [-0.075, axleY + 0.08, fz + 0.07]], 0.004, { seg: 5, samples: 30 }), 'dark', C.black);
  // Down-tube graphic block + frame number plate
  return m;
}

// ---------------------------------------------------------------------------
// WINGSUIT — wings, leg wing and twin jets that clip onto the rider's body
// (body local space: shoulders y~1.34, back at +Z).
// ---------------------------------------------------------------------------
