// Rocks (zone themes Z1, FABLE-ZONE-THEMES-PLAN 5.3): one InstancedMesh of a squashed, flat-shaded icosahedron
// (20 triangles) with a snow cap from the junk material, for every scattered rock (layout.ROCKS) and the chunks of
// every rock band (layout.ROCK_BANDS: a strip of overlapping boulders across a flank island, A-056's rock bands).
// One draw call for all of them. buildTrees() (render/trees.js) adds the mesh to the forest's list.
//
// Later stages place their own rocks through rockInstances(): the rock under a rock drop, the band under the rock
// gap (Z3b), the feature plan's dressing rocks (A3). Round 2 N5: the crags (the Shelf's face and buttresses), one
// mesh more in the same material (cragGeometry).
import * as THREE from 'three';
import { PropBuilder, lin } from './props/builder.js';
import { createJunkMaterial } from './junk.js';
import { ROCKS, ROCK_BANDS, FEATURE_ROCKS, FEATURE_BANDS, CRAGS } from '../park/layout.js';
import { buttressStations, faceGrid } from '../park/crags.js';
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

/**
 * Round 2 N5 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 6.4, primitive N7): the crags of layout.CRAGS as one faceted,
 * flat-shaded strip geometry (park/crags.js places the points): a face is a grid draped over the snow across its
 * line, a buttress a jittered six-sided ridge on its stations with its ends capped. Each triangle is wound to face
 * away from the crag's inside (the snow under a face, the spine of a buttress).
 */
export function cragGeometry(crags = CRAGS) {
  const pos = [], cap = [], r = rng(9091);
  const v = (p) => new THREE.Vector3(p[0], p[1], -p[2]);
  const tri = (a, b, c, out) => {
    const A = v(a), B = v(b), C = v(c);
    const n = new THREE.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A));
    const o = out instanceof THREE.Vector3 ? out : v(out).sub(A.clone().add(B).add(C).divideScalar(3)).negate();
    const [P, Q] = n.dot(o) >= 0 ? [B, C] : [C, B];
    pos.push(A.x, A.y, A.z, P.x, P.y, P.z, Q.x, Q.y, Q.z);
    cap.push(capNow, capNow, capNow);
  };
  let capNow = 1;
  for (const c of crags) {
    if (!c.above) {
      // a face is bare rock: a little snow only on its flattest facets (the cap shader keys on the normal)
      capNow = 0.25;
      const g = faceGrid(c);
      for (let j = 0; j + 1 < g.length; j++) for (let i = 0; i + 1 < g[j].length; i++) {
        const a = g[j][i], b = g[j][i + 1], d = g[j + 1][i], e = g[j + 1][i + 1];
        // outward: up, and down the hill (+pz is -z in the world)
        const out = new THREE.Vector3(0, 1, -1);
        tri(a, b, e, out); tri(a, e, d, out);
      }
      continue;
    }
    capNow = 1;
    const st = buttressStations(c), half = (c.thick || 2) / 2;
    const ring = st.map((s, i) => {
      const end = i === 0 || i === st.length - 1, top = end ? s.y1 - 1.2 : s.y1 + (r() - 0.5) * 0.6, mid = s.y0 + (top - s.y0) * (0.5 + (r() - 0.5) * 0.2);
      const w = end ? 0.7 : 1, j = () => (r() - 0.5) * 0.3;
      const at = (k, y) => [s.x + s.nx * (k * half * w + j()), y, s.z + s.nz * (k * half * w + j())];
      return { axis: [s.x, (s.y0 + top) / 2, s.z], pts: [at(-1, s.y0 - 0.4), at(-0.85, mid), at(-0.35, top), at(0.35, top + (r() - 0.5) * 0.3), at(0.85, mid), at(1, s.y0 - 0.4)] };
    });
    for (let i = 0; i + 1 < ring.length; i++) {
      const A = ring[i], B = ring[i + 1];
      const ax = [(A.axis[0] + B.axis[0]) / 2, (A.axis[1] + B.axis[1]) / 2, (A.axis[2] + B.axis[2]) / 2];
      for (let k = 0; k + 1 < A.pts.length; k++) { tri(A.pts[k], A.pts[k + 1], B.pts[k + 1], ax); tri(A.pts[k], B.pts[k + 1], B.pts[k], ax); }
    }
    for (const R of [ring[0], ring[ring.length - 1]]) {
      const o = R === ring[0] ? ring[1].axis : ring[ring.length - 2].axis;
      for (let k = 1; k + 1 < R.pts.length; k++) tri(R.pts[0], R.pts[k], R.pts[k + 1], o);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const pb = new PropBuilder();
  pb.add(g, { colour: lin(PALETTE.mountainRock), cap: 1, flat: true, ink: false });
  const geo = pb.build().geo, junk = geo.getAttribute('junk');
  for (let i = 0; i < junk.count; i++) junk.setZ(i, cap[i]);
  return geo;
}

/** The rocks of the park as one instanced mesh, and the crags as one mesh in the same material (none when the
 *  layout has neither). */
export function buildRocks(extra = []) {
  const list = [...ROCKS, ...ROCK_BANDS.flatMap(bandRocks), ...FEATURE_ROCKS, ...FEATURE_BANDS.flatMap(bandRocks), ...extra];
  const out = [];
  const mat = createJunkMaterial({ capThreshold: 0.5, name: 'Rock' });
  if (list.length) {
    const mesh = new THREE.InstancedMesh(rockGeometry(), mat, list.length);
    rockInstances(list).forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.name = 'rocks';
    out.push(mesh);
  }
  if (CRAGS.length) {
    const crag = new THREE.Mesh(cragGeometry(), mat);
    crag.geometry.computeBoundingSphere();
    crag.name = 'crags';
    out.push(crag);
  }
  return out;
}
