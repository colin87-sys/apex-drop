// Small geometry helpers shared by the prop builders: oriented beams, lattice trusses, surfaces from rows of
// points, and park-to-world conversion. Everything is built in world space (x = px, y up, z = -pz).
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Park axes (px, y, pz) to world. */
export const W = (px, y, pz) => new THREE.Vector3(px, y, -pz);
const UP = new THREE.Vector3(0, 1, 0);

/** A box from a to b (world), w wide and h tall across the line ("up" keeps h vertical-ish). */
export function beamGeometry(a, b, w, h, up = UP) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const z = d.clone().normalize();
  let x = new THREE.Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-6) x = new THREE.Vector3(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  const g = new THREE.BoxGeometry(w, h, len);
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(a.clone().add(b).multiplyScalar(0.5));
  return g.applyMatrix4(m);
}
export function beam(pb, a, b, w, h, opts, up) { return pb.add(beamGeometry(a, b, w, h, up), opts); }

/**
 * A square lattice truss from a to b: four chords at the corners of a `size` square (one corner pair on top),
 * braces zig-zagging on each face every `bay` metres, and cross ties. `top` puts the top face's centre on the
 * a-b line instead of the truss's centre. Members are `m` thick. `faces` limits the braced faces.
 */
export function lattice(pb, a, b, { size = 0.7, bay = 0.8, m = 0.06, chord = 0.09, top = false, opts, braceOpts = opts, up = UP, faces = [0, 1, 2, 3] }) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const z = d.clone().normalize();
  let x = new THREE.Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-6) x = new THREE.Vector3(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  const h = size / 2;
  const off = top ? y.clone().multiplyScalar(-h) : V();
  const corner = (sx, sy) => x.clone().multiplyScalar(sx * h).add(y.clone().multiplyScalar(sy * h)).add(off);
  const C = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];
  for (const c of C) beam(pb, a.clone().add(c), b.clone().add(c), chord, chord, opts, y);
  const n = Math.max(1, Math.round(len / bay));
  for (let i = 0; i <= n; i++) {
    const p = a.clone().addScaledVector(z, (len * i) / n);
    const q = a.clone().addScaledVector(z, (len * Math.min(n, i + 1)) / n);
    for (const f of faces) {
      const c0 = C[f], c1 = C[(f + 1) % 4];
      // cross tie at every node, a brace to the next node (alternating direction)
      beam(pb, p.clone().add(c0), p.clone().add(c1), m, m, braceOpts, z);
      if (i < n) {
        const [s0, s1] = i % 2 ? [c0, c1] : [c1, c0];
        beam(pb, p.clone().add(s0), q.clone().add(s1), m, m, braceOpts, z);
      }
    }
  }
  return { x, y, z, len };
}

/** A surface through rows of world points (each row the same length); `outward(p, n)` > 0 picks the winding. */
export function gridGeometry(rows, { closed = false, outward = null } = {}) {
  const nu = rows[0].length, nv = rows.length;
  const pos = [];
  for (const r of rows) for (const p of r) pos.push(p.x, p.y, p.z);
  const idx = [];
  const cols = closed ? nu : nu - 1;
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < cols; i++) {
    const i1 = (i + 1) % nu;
    const a = j * nu + i, b = j * nu + i1, c = (j + 1) * nu + i1, d = (j + 1) * nu + i;
    idx.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (outward) {
    // flip when the middle face's normal disagrees with the hint
    const n = g.getAttribute('normal'), m = Math.floor(pos.length / 6);
    const p = V(pos[m * 3], pos[m * 3 + 1], pos[m * 3 + 2]), nn = V(n.getX(m), n.getY(m), n.getZ(m));
    if (outward(p, nn) < 0) {
      for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      g.setIndex(idx);
      g.computeVertexNormals();
    }
  }
  return g;
}

/** Seeded random. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
