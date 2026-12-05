// A simple stand-in figure for scale in the look slice (the real rider is built in step 8): beanie, goggles,
// cream hoodie, charcoal pants, off-white boots, black gloves, a red board. Toon material and ink.
// Its shadow is a flat copy of the figure projected onto the snow along the sun (step 8 replaces it with the
// live rider shadow).
import * as THREE from 'three';
import { PropBuilder, lin } from './props/builder.js';
import { PALETTE } from '../config.js';
import { SHARED } from './shaderLib.js';

export function buildPlaceholderRider() {
  const pb = new PropBuilder();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // stance: board along local z (travel = -z), rider faces +x (toe edge), feet at z = +-0.24
  const board = new THREE.CapsuleGeometry(0.13, 1.25, 4, 12);
  board.rotateX(Math.PI / 2); board.scale(1, 0.12, 1); board.translate(0, 0.03, 0);
  pb.add(board, { colour: lin(PALETTE.board), cap: 0 });
  const boot = { colour: lin(PALETTE.boots), cap: 0 }, pant = { colour: lin(PALETTE.pants), cap: 0 };
  const hood = { colour: lin(PALETTE.hoodie), cap: 0 }, glove = { colour: lin('#17181d'), cap: 0 };
  for (const s of [-1, 1]) {
    pb.add(new THREE.BoxGeometry(0.13, 0.14, 0.3).translate(0.02, 0.1, s * 0.24), boot);
    // bent legs: hip -> knee -> ankle, baggy
    const hip = V(-0.02, 0.86, s * 0.12), knee = V(0.12, 0.5, s * 0.22), ankle = V(0.02, 0.17, s * 0.24);
    pb.rod(ankle, knee, 0.085, pant, 10, 0.095);
    pb.rod(knee, hip, 0.1, pant, 10, 0.11);
    pb.add(new THREE.SphereGeometry(0.1, 10, 8).translate(knee.x, knee.y, knee.z), pant);
    // arms out for balance
    const sh = V(0.0, 1.38, s * 0.2), el = V(0.06, 1.12, s * 0.42), wr = V(0.12, 0.98, s * 0.58);
    pb.rod(sh, el, 0.075, hood, 8, 0.07);
    pb.rod(el, wr, 0.07, hood, 8, 0.065);
    pb.add(new THREE.SphereGeometry(0.06, 8, 6).translate(wr.x + 0.02, wr.y - 0.04, wr.z + s * 0.03), glove);
  }
  // hoodie torso (oversized), hood bunched at the neck
  const torso = new THREE.CapsuleGeometry(0.2, 0.42, 6, 14);
  torso.scale(0.95, 1, 1.1); torso.rotateZ(-0.12); torso.translate(0.03, 1.12, 0);
  pb.add(torso, hood);
  pb.add(new THREE.TorusGeometry(0.11, 0.06, 8, 14).rotateX(Math.PI / 2).translate(-0.01, 1.47, 0), { colour: lin(PALETTE.hoodie).multiplyScalar(0.9), cap: 0 });
  // head: gaiter, goggles, beanie
  pb.add(new THREE.CylinderGeometry(0.1, 0.11, 0.12, 12).translate(0.02, 1.53, 0), { colour: lin('#2b2e3a'), cap: 0 });
  pb.add(new THREE.SphereGeometry(0.125, 14, 10).translate(0.03, 1.62, 0), { colour: lin('#d9b9a0'), cap: 0 });
  pb.add(new THREE.BoxGeometry(0.08, 0.07, 0.22).translate(0.13, 1.64, 0), { colour: lin('#2a3550'), cap: 0 });
  const beanie = new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  beanie.translate(0.02, 1.65, 0);
  pb.add(beanie, { colour: lin(PALETTE.beanie), cap: 0 });
  return pb.build();
}

/** Flatten a geometry onto a ground plane at height y along the sun direction (planar shadow). */
export function planarShadowGeometry(geo, groundY) {
  const g = geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  const p = g.getAttribute('position');
  const s = SHARED.uSunDir.value;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (y - groundY) / s.y;
    p.setXYZ(i, x - s.x * t, groundY + 0.015, z - s.z * t);
  }
  return g;
}
