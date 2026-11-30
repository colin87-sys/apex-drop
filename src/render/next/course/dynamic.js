// APEX DROP next — instanced, animated course items (WS4).
//
// Everything that moves, spins, bobs or disappears when collected is one InstancedMesh per item
// type, refilled every frame straight from the sim arrays (tens of instances, no allocation):
// stars, gems, crates (+ the repair crate), ring hoops + their glow bands, sky targets, thermal
// rings and the obstacle kinds (pine, rock, hoodoo, ice pillar). Each pool is one draw when it has
// instances and none when empty. Small shadow casters (crates, obstacles) cast into the near
// cascade only.

import * as THREE from 'three';
import { Part } from './part.js';
import { PAL, LANE } from './palette.js';
import { bevelBox, box, cyl, cone, torus, octa, icosa, dodeca, starGeo, partGeometry, trs } from './shapes.js';
import { CELL } from './atlas.js';
import { decal, boxFaceDecal } from './decals.js';

const HUGE = new THREE.Sphere(new THREE.Vector3(), 1e7);
const _m = new THREE.Matrix4();

export class DynPool {
  constructor(name, geometry, material, capacity, { castShadow = false } = {}) {
    this.name = name;
    this.capacity = capacity;
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = `course:${name}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true; // the huge sphere never culls; it lets nearCascadeOnly() work
    mesh.boundingSphere = HUGE;
    mesh.matrixAutoUpdate = false;
    this.mesh = mesh;
    this.n = 0;
  }

  begin() {
    this.n = 0;
  }

  push(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    if (this.n >= this.capacity) return;
    trs(x, y, z, rx, ry, rz, sx, sy, sz, _m);
    this.mesh.setMatrixAt(this.n++, _m);
  }

  end() {
    const m = this.mesh;
    m.count = this.n;
    m.visible = this.n > 0;
    if (this.n) {
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, this.n * 16);
      m.instanceMatrix.needsUpdate = true;
    }
  }

  get tris() {
    const g = this.mesh.geometry;
    return ((g.index ? g.index.count : g.attributes.position.count) / 3) * this.n;
  }
}

function P(cb) {
  const p = new Part();
  cb(p);
  return partGeometry(p);
}

const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => trs(x, y, z, rx, ry, rz, sx, sy, sz, new THREE.Matrix4());
const I4 = new THREE.Matrix4();

/** Copy of a non-indexed geometry with one colour per triangle from pick(triIndex, centroid). */
function facetColours(g, pick) {
  const src = g.index ? g.toNonIndexed() : g;
  const pos = src.attributes.position;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', pos);
  out.setAttribute('normal', src.attributes.normal);
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Vector3();
  for (let k = 0; k < pos.count; k += 3) {
    c.set(0, 0, 0);
    for (let q = 0; q < 3; q++) c.x += pos.getX(k + q) / 3, c.y += pos.getY(k + q) / 3, c.z += pos.getZ(k + q) / 3;
    const cl = pick(k / 3, c);
    for (let q = 0; q < 3; q++) col.set([cl.r, cl.g, cl.b], (k + q) * 3);
  }
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/**
 * Wide flat ring band of unit radius (scaled per ring): inner radius ri, outer ro, half depth
 * dz, chamfered edges. Drawn with the unlit course paint material (flat neon: the ring keeps the
 * same lime at every distance and on its shaded face). Faces: alternating lime / green panels
 * with cream stencil chevrons running around the band and a pink crown tag, an ink outer
 * chamfer (reads as a heavy outline face-on), an ink line inside the glowing inner edge.
 */
const RING_GREEN = new THREE.Color(0x2fb526);
function ringBand(p, ri, ro, dz, b, seg) {
  const lane = LANE.rings;
  const ring = (rows, r0, z0, r1, z1, col, inside) =>
    p.grid(
      rows.length,
      2,
      (i, j, out) => {
        const a = rows[i];
        const r = j ? r1 : r0;
        return out.set(Math.cos(a) * r, Math.sin(a) * r, j ? z1 : z0);
      },
      col,
      inside
    );
  const full = [];
  for (let i = 0; i <= seg; i++) full.push((i / seg) * Math.PI * 2);
  const midIn = (rr) => (i, out) => {
    const a = full[Math.min(i, seg)];
    const cr = (ri + ro) / 2;
    return out.set(Math.cos(a) * (cr + (cr - rr) * 0.01), Math.sin(a) * (cr + (cr - rr) * 0.01), 0);
  };
  const ink = () => PAL.ink;
  // outer chamfers (ink), outer wall (deep green), inner chamfers (green)
  ring(full, ro - b, dz, ro, dz - b, ink, midIn(ro));
  ring(full, ro, dz - b, ro, -dz + b, () => RING_GREEN, midIn(ro + 0.1));
  ring(full, ro, -dz + b, ro - b, -dz, ink, midIn(ro));
  ring(full, ri + b, -dz, ri, -dz + b, () => RING_GREEN, midIn(ri));
  ring(full, ri, -dz + b, ri, dz - b, () => lane.light, midIn(ri - 0.1));
  ring(full, ri, dz - b, ri + b, dz, () => RING_GREEN, midIn(ri));
  // flat faces: 8 panels per face, alternating lime / green, each with a cream double chevron
  const n = 8;
  const per = Math.max(2, Math.round(seg / n));
  for (const f of [1, -1]) {
    for (let k = 0; k < n; k++) {
      const rows = [];
      for (let i = 0; i <= per; i++) rows.push(((k + i / per) / n) * Math.PI * 2);
      const col = k % 2 ? RING_GREEN : lane.body;
      ring(f > 0 ? rows : rows.slice().reverse(), ri + b, f * dz, ro - b, f * dz, () => col, (i, out) => out.set(0, 0, -f));
      const a0 = (k / n) * Math.PI * 2 + 0.06;
      const a1 = ((k + 1) / n) * Math.PI * 2 - 0.06;
      const crown = k === (f > 0 ? 1 : 5);
      decal(
        p,
        crown ? CELL.CROWN : CELL.CHEVRON2,
        crown ? PAL.pink : PAL.cream,
        (u, v, out) => {
          const a = f > 0 ? a1 - (a1 - a0) * u : a0 + (a1 - a0) * u;
          const r = ri + b + 0.03 + (ro - ri - 2 * b - 0.06) * v;
          return out.set(Math.cos(a) * r, Math.sin(a) * r, f * (dz + 0.006));
        },
        (out) => out.set(Math.cos((a0 + a1) / 2) * (ri + ro) * 0.5, Math.sin((a0 + a1) / 2) * (ri + ro) * 0.5, 0),
        2,
        5
      );
    }
    // ink line just outside the glowing inner edge
    ring(f > 0 ? full : full.slice().reverse(), ri + b - 0.005, f * (dz + 0.004), ri + b + 0.03, f * (dz + 0.004), ink, (i, out) => out.set(0, 0, -f));
  }
}

/** The item geometries (vertex coloured, atlas uvs). Built once. */
export function makeItemGeometries() {
  const G = {};
  // collectible star: yellow faces, hot pink bevel sides
  G.star = P((p) => {
    const sg = starGeo(1.15, 0.5, 0.46, 0.12);
    const capsEnd = sg.groups && sg.groups.length ? sg.groups[0].count : 0;
    p.geo(
      facetColours(sg, (t, c) => (t * 3 < capsEnd ? (c.x + c.y > 0.2 ? PAL.yellowLight : PAL.yellow) : PAL.pink)),
      M(0, 0, 0),
      null
    );
  });
  // gem: tall neon crystal, yellow upper facets with one white highlight, orange / pink below
  G.gem = P((p) => {
    p.geo(
      facetColours(octa(0.6), (t, c) => {
        if (c.y > 0) {
          if (c.x < 0 && c.z > 0) return PAL.white;
          return c.x * c.z > 0 ? PAL.yellowLight : PAL.yellow;
        }
        return c.x * c.z > 0 ? PAL.orangeLight : PAL.pink;
      }),
      M(0, 0, 0, 0, 0, 0, 0.9, 1.6, 0.9),
      null
    );
  });
  // smash crate: burnt orange body in a deep plank frame, stencil chevrons, hazard foot, crown
  G.crate = P((p) => {
    const lane = LANE.smash;
    p.geo(bevelBox(2.2, 2.2, 2.2, 0.16), M(0, 0, 0), lane.body);
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.geo(bevelBox(0.36, 2.34, 0.36, 0.08), M(x * 0.99, 0, z * 0.99), lane.deep);
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) p.geo(box(2.0, 0.32, 0.32), M(0, y * 1.0, z * 1.0), lane.deep);
      for (const x of [-1, 1]) p.geo(box(0.32, 0.32, 2.0), M(x * 1.0, y * 1.0, 0), lane.deep);
    }
    for (const f of ['+z', '-z', '+x', '-x']) {
      boxFaceDecal(p, I4, CELL.CHEVRON2, PAL.white, f, 0, 0, 0, 1.1, 1.1, 1.1, 1.45, 1.15, 0, 0.12, 0.02);
      boxFaceDecal(p, I4, CELL.HAZARD, PAL.white, f, 0, 0, 0, 1.1, 1.1, 1.1, 1.5, 0.3, 0, -0.62, 0.02);
    }
    boxFaceDecal(p, I4, CELL.SPLAT, PAL.cyan, '+x', 0, 0, 0, 1.1, 1.1, 1.1, 0.8, 0.8, 0.45, -0.25, 0.035);
    boxFaceDecal(p, I4, CELL.BOLT, PAL.yellow, '-z', 0, 0, 0, 1.1, 1.1, 1.1, 0.6, 0.75, 0.5, 0.3, 0.035);
    boxFaceDecal(p, I4, CELL.CROWN, PAL.white, '+y', 0, 0, 0, 1.1, 1.1, 1.1, 1.4, 1.3, 0, 0, 0.02);
  });
  // repair crate: lime with white plus signs
  G.repair = P((p) => {
    p.geo(bevelBox(2.2, 2.2, 2.2, 0.2), M(0, 0, 0), LANE.rings.body);
    const faces = [
      [0, 0, 0],
      [0, Math.PI / 2, 0],
      [0, Math.PI, 0],
      [0, -Math.PI / 2, 0],
      [-Math.PI / 2, 0, 0],
    ];
    for (const [rx, ry] of faces) {
      const n = new THREE.Vector3(0, 0, 1.12).applyEuler(new THREE.Euler(rx, ry, 0));
      p.geo(bevelBox(1.3, 0.4, 0.08, 0.04), M(n.x, n.y, n.z, rx, ry, 0), PAL.white);
      p.geo(bevelBox(0.4, 1.3, 0.08, 0.04), M(n.x, n.y, n.z, rx, ry, 0), PAL.white);
    }
  });
  // sky ring: wide lime band (unit radius; the hole stays at the sim radius)
  G.hoop = P((p) => ringBand(p, 0.94, 1.32, 0.1, 0.045, 48));
  // glowing inner edge: the inner wall of the band plus a thin bright line on both faces
  G.ringGlow = P((p) => {
    const ri = 0.935;
    const seg = 32;
    p.grid(
      seg + 1,
      2,
      (i, j, out) => {
        const a = (i / seg) * Math.PI * 2;
        return out.set(Math.cos(a) * ri, Math.sin(a) * ri, j ? 0.075 : -0.075);
      },
      () => PAL.glowLime,
      (i, out) => {
        const a = (i / seg) * Math.PI * 2;
        return out.set(Math.cos(a) * 2, Math.sin(a) * 2, 0);
      }
    );
    for (const f of [1, -1]) {
      p.grid(
        seg + 1,
        2,
        (i, j, out) => {
          const a = (i / seg) * Math.PI * 2;
          const r = j ? 0.985 : 0.935;
          return out.set(Math.cos(a) * r, Math.sin(a) * r, f * 0.104);
        },
        () => PAL.glowLime,
        (i, out) => out.set(0, 0, -f)
      );
    }
  });
  // sky target: a glowing cyan-white crystal core in a yellow gyro ring with ink hazard blocks
  // (no pink star: that shape belongs to the star wall lane)
  G.targetCore = P((p) => {
    p.geo(octa(1.5), M(0, 0, 0, 0, 0, 0, 1, 1.5, 1), PAL.glowCyan);
  });
  G.targetGyro = P((p) => {
    p.geo(torus(3.3, 0.34, 6, 28), M(0, 0, 0), PAL.yellow);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      p.geo(bevelBox(0.95, 0.95, 0.95, 0.12), M(Math.cos(a) * 3.3, Math.sin(a) * 3.3, 0, 0, 0, a), PAL.ink);
    }
  });
  // thermal: a lime updraft band (unlit paint) with white stencil chevrons pointing up and ink
  // edges, so a thermal close to the camera reads as a designed marker, not a pale hoop
  G.thermal = P((p) => {
    const r = 3.8;
    const hh = 0.42;
    const seg = 28;
    const rowsA = [];
    for (let i = 0; i <= seg; i++) rowsA.push((i / seg) * Math.PI * 2);
    const band = (y0, y1, rr, col, out1) =>
      p.grid(
        seg + 1,
        2,
        (i, j, out) => out.set(Math.cos(rowsA[i]) * rr, j ? y1 : y0, Math.sin(rowsA[i]) * rr),
        () => col,
        (i, out) => out.set(Math.cos(rowsA[i]) * rr * (out1 ? 0.5 : 2), (y0 + y1) / 2, Math.sin(rowsA[i]) * rr * (out1 ? 0.5 : 2))
      );
    band(-hh, hh, r, LANE.rings.body, true);
    band(-hh, hh, r - 0.02, RING_GREEN, false);
    band(hh, hh + 0.12, r + 0.005, PAL.ink, true);
    band(-hh - 0.12, -hh, r + 0.005, PAL.ink, true);
    const n = 10;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + 0.1;
      const a1 = ((k + 1) / n) * Math.PI * 2 - 0.1;
      decal(
        p,
        CELL.CHEVRON,
        PAL.white,
        (u, v, out) => {
          const a = a1 - (a1 - a0) * u;
          return out.set(Math.cos(a) * (r + 0.03), -hh + 0.05 + (2 * hh - 0.1) * v, Math.sin(a) * (r + 0.03));
        },
        (out) => out.set(0, 0, 0),
        2,
        4
      );
    }
  });
  // obstacles: indigo spruce with snow tiers, plum rock with a snow cap, banded hoodoo, crystal
  G.pine = P((p) => {
    p.geo(cyl(0.3, 0.42, 1.6, 6), M(0, 0.8, 0), PAL.bark);
    p.geo(cone(2.0, 2.6, 7), M(0, 2.3, 0), PAL.pineDeep);
    p.geo(cone(1.3, 0.7, 7), M(0, 3.25, 0), PAL.snow);
    p.geo(cone(1.55, 2.2, 7), M(0, 3.6, 0, 0, 0.4, 0), PAL.pine);
    p.geo(cone(0.95, 0.6, 7), M(0, 4.45, 0, 0, 0.4, 0), PAL.snow);
    p.geo(cone(1.05, 1.9, 7), M(0, 4.8, 0, 0, 0.8, 0), PAL.pineDeep);
    p.geo(cone(0.52, 0.8, 7), M(0, 5.75, 0, 0, 0.8, 0), PAL.snow);
  });
  G.rock = P((p) => {
    p.geo(dodeca(1.45), M(0, 1.0, 0, 0, 0, 0, 1.2, 0.85, 1.1), PAL.plum);
    p.geo(icosa(1.0), M(0.1, 1.95, 0, 0, 0.5, 0, 1.25, 0.32, 1.1), PAL.snow);
  });
  G.hoodoo = P((p) => {
    p.geo(cyl(1.45, 1.7, 1.5, 7), M(0, 0.75, 0), PAL.rust);
    p.geo(cyl(1.15, 1.4, 1.3, 7), M(0, 2.15, 0, 0, 0.3, 0), PAL.ochre);
    p.geo(cyl(0.95, 1.1, 1.0, 7), M(0, 3.3, 0, 0, 0.6, 0), PAL.rust);
    p.geo(cyl(1.5, 1.25, 0.5, 7), M(0, 4.05, 0), PAL.plum);
  });
  G.icePillar = P((p) => {
    p.geo(cyl(0.9, 1.2, 2.6, 6), M(0, 1.3, 0), PAL.ice);
    p.geo(cone(0.9, 1.6, 6), M(0, 3.4, 0), PAL.iceLight);
    p.geo(cone(0.7, 1.8, 5), M(1.0, 0.8, 0.2, 0, 0.5, -0.45), PAL.iceDeep);
  });
  return G;
}
