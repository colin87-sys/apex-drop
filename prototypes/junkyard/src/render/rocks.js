// Rocks (zone themes Z1, FABLE-ZONE-THEMES-PLAN 5.3): one InstancedMesh of a squashed, flat-shaded icosahedron
// (20 triangles) with a snow cap from the junk material, for every scattered rock (layout.ROCKS) and the chunks of
// every rock band (layout.ROCK_BANDS: a strip of overlapping boulders across a flank island, A-056's rock bands).
// One draw call for all of them. buildTrees() (render/trees.js) adds the mesh to the forest's list.
//
// Later stages place their own rocks through rockInstances(): the Shelf's horns, the rock under a rock drop, the
// band under the rock gap (Z3b), the feature plan's dressing rocks (A3).
import * as THREE from 'three';
import { PropBuilder, lin } from './props/builder.js';
import { createJunkMaterial } from './junk.js';
import { ROCKS, ROCK_BANDS, FEATURE_ROCKS, FEATURE_BANDS } from '../park/layout.js';
import { ROCK_SINK } from '../park/scatter.js';
import { snowAt } from '../park/terrain.js';
import { PALETTE } from '../config.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The rock: a unit icosahedron with its corners pushed in and out a little, so no two faces line up. */
export function rockGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.getAttribute('position'), r = rng(4242), v = new THREE.Vector3();
  const moved = new Map();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!moved.has(key)) moved.set(key, 0.82 + r() * 0.3);
    v.multiplyScalar(moved.get(key));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const pb = new PropBuilder();
  pb.add(g, { colour: lin(PALETTE.mountainRock), cap: 1, flat: true, ink: false });
  return pb.build().geo;
}

/**
 * Instance transforms for the rocks: [{ px, pz, scale (radius, m), squash (height over radius), rot, stretch? }].
 * The ball is sunk ROCK_SINK of its radius into the snow (scatter.js rockTop is its height above the snow).
 */
export function rockInstances(list) {
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return list.map((k) => {
    q.setFromAxisAngle(up, k.rot || 0);
    s.set(k.scale * (k.stretch || 1), k.scale * k.squash, k.scale);
    p.set(k.px, snowAt(k.px, k.pz) - k.scale * ROCK_SINK, -k.pz);
    return new THREE.Matrix4().compose(p, q, s);
  });
}

/** A rock band as boulders: overlapping chunks 2.5 to 5 m across along its length, set into the slope. */
export function bandRocks(b) {
  const r = rng(b.pz * 131 + b.px * 7), out = [];
  for (let x = b.px - b.len / 2; x < b.px + b.len / 2; x += 2.6 + r() * 2) {
    const scale = Math.min(b.w / 2, 2.5 + r() * 2.5);
    out.push({ px: x, pz: b.pz + (r() - 0.5) * (b.w - scale), scale, squash: (b.h / scale) * (0.6 + r() * 0.5), rot: r() * Math.PI * 2, stretch: 1.2 + r() * 0.5 });
  }
  return out;
}

/** The rocks of the park as one instanced mesh (none when the layout has no rocks). */
export function buildRocks(extra = []) {
  const list = [...ROCKS, ...ROCK_BANDS.flatMap(bandRocks), ...FEATURE_ROCKS, ...FEATURE_BANDS.flatMap(bandRocks), ...extra];
  if (!list.length) return [];
  const mesh = new THREE.InstancedMesh(rockGeometry(), createJunkMaterial({ capThreshold: 0.5, name: 'Rock' }), list.length);
  rockInstances(list).forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = 'rocks';
  return [mesh];
}
