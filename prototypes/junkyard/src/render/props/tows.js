// The two tow ropes: steel posts on the outer side of the path every ~24 m, a cross-arm with a pulley over the
// path, the rope between the pulleys sagging a little, and a gate at the bottom (two striped posts and a
// yellow TOW board) that the rider rides into. Built into the merged props mesh.
import * as THREE from 'three';
import { lin } from './builder.js';
import { groundAt } from '../../park/terrain.js';
import { TOWS_Q, towAt } from '../../sim/railQuery.js';
import { PALETTE } from '../../config.js';

const W = (x, y, z) => new THREE.Vector3(x, y, -z);
export const ROPE_HEIGHT = 2.5; // above the snow under the path
const POST_SPACING = 24;

/** The rope's height above the path at s (it sags between posts); used by the view to hang the handle. */
export function ropeSag(s) {
  const f = (s % POST_SPACING) / POST_SPACING;
  return -0.35 * Math.sin(Math.PI * f);
}

export function buildTows(pb) {
  const steel = lin('#5d6270'), rope = lin('#2a2d38'), yellow = lin(PALETTE.craneYellow), ink = lin(PALETTE.ink);
  for (const t of TOWS_Q) {
    const outward = Math.sign(t.gate[0]); // posts stand on the outer side
    const p = {};
    const n = Math.ceil(t.length / POST_SPACING);
    const ropePts = [];
    for (let i = 0; i <= n; i++) {
      const s = Math.min(t.length, i * POST_SPACING);
      towAt(t, s, p);
      // outer side: the perpendicular pointing away from the centre line
      let nx = p.dz, nz = -p.dx;
      if (nx * outward < 0) { nx = -nx; nz = -nz; }
      const bx = p.x + nx * 1.6, bz = p.z + nz * 1.6, g = groundAt(bx, bz);
      const top = p.y + ROPE_HEIGHT + 0.55;
      pb.rod(W(bx, g - 0.3, bz), W(bx, top, bz), 0.09, { colour: steel, rust: 0.4, cap: 1 }, 8);
      pb.rod(W(bx, top, bz), W(p.x - nx * 0.2, top, p.z - nz * 0.2), 0.06, { colour: steel, rust: 0.4, cap: 1 }, 6);
      // pulley
      const wheel = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12);
      wheel.rotateX(Math.PI / 2);
      wheel.rotateY(Math.atan2(p.dx, -p.dz));
      wheel.translate(p.x, p.y + ROPE_HEIGHT + 0.12, -p.z);
      pb.add(wheel, { colour: yellow, chip: 0.4, cap: 0 });
    }
    // the rope, sagging between posts
    for (let s = 0; s <= t.length; s += 2) {
      towAt(t, s, p);
      ropePts.push(W(p.x, p.y + ROPE_HEIGHT + ropeSag(s), p.z));
    }
    const curve = new THREE.CatmullRomCurve3(ropePts);
    pb.add(new THREE.TubeGeometry(curve, ropePts.length * 2, 0.025, 4, false), { colour: rope, cap: 0, ink: false, sway: 0.4 });
    // the gate: two striped posts either side of the path and a TOW board between them
    towAt(t, 0, p);
    const nx = p.dz, nz = -p.dx;
    for (const side of [-1, 1]) {
      const gx = p.x + nx * 2.4 * side, gz = p.z + nz * 2.4 * side, g = groundAt(gx, gz);
      for (let k = 0; k < 6; k++) {
        pb.rod(W(gx, g - 0.2 + k * 0.6, gz), W(gx, g + 0.4 + k * 0.6, gz), 0.1, { colour: k % 2 ? ink : yellow, cap: k === 5 ? 1 : 0 }, 8);
      }
    }
    const a = W(p.x - nx * 2.4, p.y + 3.1, p.z - nz * 2.4), b = W(p.x + nx * 2.4, p.y + 3.1, p.z + nz * 2.4);
    const board = new THREE.BoxGeometry(a.distanceTo(b), 0.7, 0.08);
    board.rotateY(Math.atan2(-(b.z - a.z), b.x - a.x));
    board.translate((a.x + b.x) / 2, a.y, (a.z + b.z) / 2);
    pb.add(board, { colour: yellow, chip: 0.5, cap: 1 });
  }
}
