// Step 2 grey-box park: every feature as a grey shape, rails as coloured lines. Built from the layout only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BONKS, RAILS } from '../park/layout.js';
import { SOLIDS, STAIR_SOLIDS } from '../park/solids.js';
import { RAIL_PATHS } from '../park/rails.js';
import { BONK_TARGETS, HOOP_ZONE, TOW_LINES, POP_ZONES } from '../park/zones.js';
import { groundAt } from '../park/terrain.js';
import { PALETTE } from '../config.js';

const RAIL_COLOUR = { pink: PALETTE.pink, cyan: PALETTE.cyan, lime: PALETTE.lime, orange: PALETTE.orange, craneYellow: PALETTE.craneYellow };

/** Box geometry spanning park rect [px0, px1] x [pz0, pz1] from y0 to y1. */
export function parkBox(px0, px1, pz0, pz1, y0, y1) {
  const g = new THREE.BoxGeometry(px1 - px0, y1 - y0, pz1 - pz0);
  g.translate((px0 + px1) / 2, (y0 + y1) / 2, -(pz0 + pz1) / 2);
  return g;
}

/** Stairs as a stepped solid from the dock top down to the snow. */
export function stairsGeometry(s) {
  const parts = [];
  const n = s.steps;
  for (let i = 0; i < n; i++) {
    const za = s.pz0 + (s.pz1 - s.pz0) * i / n, zb = s.pz0 + (s.pz1 - s.pz0) * (i + 1) / n;
    const y = s.topY + (s.bottomY - s.topY) * (i + 1) / n;
    parts.push(parkBox(s.px0, s.px1, za, zb, s.bottomY - 1.5, y));
  }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

export function buildGreybox() {
  const group = new THREE.Group();
  group.name = 'greybox';
  const grey = new THREE.MeshLambertMaterial({ color: '#9a9ca3' });
  const greyDark = new THREE.MeshLambertMaterial({ color: '#7b7e88' });
  const solids = [];
  for (const s of SOLIDS) solids.push(parkBox(s.px0, s.px1, s.pz0, s.pz1, s.bottom - 1, s.top).toNonIndexed());
  for (const s of STAIR_SOLIDS) solids.push(stairsGeometry(s));
  group.add(new THREE.Mesh(mergeGeometries(solids), grey));

  // pipes as grey tubes, everything else as coloured lines
  const pipes = [];
  for (const p of RAIL_PATHS) {
    const r = p.rail;
    const verts = [];
    for (let i = 0; i < p.pts.length; i += 3) verts.push(new THREE.Vector3(p.pts[i], p.pts[i + 1], -p.pts[i + 2]));
    if (r.shape === 'pipe') {
      const curve = new THREE.CatmullRomCurve3(verts.map((v) => v.clone().setY(v.y - r.d / 2)));
      pipes.push(new THREE.TubeGeometry(curve, 24, r.d / 2, 14, false).toNonIndexed());
    }
    const colour = r.shape === 'pipe' ? '#4b4f5a' : r.shape === 'ledge' || r.shape === 'angle' ? '#4b4f5a' : RAIL_COLOUR[r.colour] || '#333';
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(verts), new THREE.LineBasicMaterial({ color: colour }));
    line.name = `rail:${r.id}`;
    group.add(line);
    // posts down to the snow so the height reads
    if (r.shape !== 'pipe') {
      const pv = [];
      for (const c of p.ctrl) pv.push(new THREE.Vector3(c[0], c[1], -c[2]), new THREE.Vector3(c[0], groundAt(c[0], c[2]), -c[2]));
      group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pv), new THREE.LineBasicMaterial({ color: '#555' })));
    }
  }
  if (pipes.length) group.add(new THREE.Mesh(mergeGeometries(pipes), greyDark));

  // bonk targets, hoop
  const bonk = [];
  for (const b of BONK_TARGETS) {
    const def = BONKS.find((d) => d.id === b.id);
    const g = new THREE.CylinderGeometry(b.r, b.r, def.height, 12);
    g.translate(b.x, b.y0 + def.height / 2, -b.z);
    bonk.push(g.toNonIndexed());
  }
  group.add(new THREE.Mesh(mergeGeometries(bonk), greyDark));
  if (HOOP_ZONE) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(HOOP_ZONE.innerR + 0.45, 0.45, 10, 24), greyDark);
    hoop.position.set(HOOP_ZONE.x, HOOP_ZONE.y, -HOOP_ZONE.z);
    group.add(hoop);
  }

  // tow ropes (at 1.2 m) and gold pop zones on the kickers
  for (const t of TOW_LINES) {
    const v = t.pts.map(([x, y, z]) => new THREE.Vector3(x, y + 1.2, -z));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), new THREE.LineBasicMaterial({ color: '#2a2d38' })));
  }
  for (const z of POP_ZONES) {
    const v = [];
    const N = 8;
    for (let i = 0; i <= N; i++) { const px = z.px0 + (z.px1 - z.px0) * i / N; v.push(new THREE.Vector3(px, groundAt(px, z.pz1) + 0.03, -z.pz1)); }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), new THREE.LineBasicMaterial({ color: '#e0a800' })));
  }
  group.userData.rails = RAILS.length;
  return group;
}
