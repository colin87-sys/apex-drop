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
 * dz, chamfered edges, each face its own strip (hard edges), stencil chevrons and a crown tag on
 * the front and back faces.
 */
function ringBand(p, ri, ro, dz, b, seg) {
  const lane = LANE.rings;
  const X = [
    [ri + b, dz, lane.body],
    [ro - b, dz, lane.light],
    [ro, dz - b, lane.deep],
    [ro, -dz + b, lane.deep],
    [ro - b, -dz, lane.body],
    [ri + b, -dz, lane.body],
    [ri, -dz + b, lane.light],
    [ri, dz - b, lane.light],
  ];
  for (let k = 0; k < 8; k++) {
    const A = X[k];
    const B = X[(k + 1) % 8];
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    p.grid(
      seg + 1,
      2,
      (i, j, out) => {
        const a = (i / seg) * Math.PI * 2;
        const r = j ? B[0] : A[0];
        return out.set(Math.cos(a) * r, Math.sin(a) * r, j ? B[1] : A[1]);
      },
      (i, j) => (j ? B[2] : A[2]),
      (i, out) => {
        const a = (i / seg) * Math.PI * 2;
        // a point inside the band's cross-section, pushed away from this face
        const cr = (ri + ro) / 2;
        const r = cr + (cr - mid[0]) * 0.01;
        return out.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      },
      null,
      false
    );
  }
  // graffiti on both faces: 8 stencil chevron panels around the band, one crown tag
  const n = 8;
  for (const f of [1, -1]) {
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + 0.07;
      const a1 = ((k + 1) / n) * Math.PI * 2 - 0.07;
      const crown = k === (f > 0 ? 1 : 5);
      decal(
        p,
        crown ? CELL.CROWN : CELL.CHEVRON2,
        crown ? PAL.pink : PAL.white,
        (u, v, out) => {
          const a = f > 0 ? a1 - (a1 - a0) * u : a0 + (a1 - a0) * u;
          const r = ri + b + 0.02 + (ro - ri - 2 * b - 0.04) * v;
          return out.set(Math.cos(a) * r, Math.sin(a) * r, f * (dz + 0.006));
        },
        (out) => out.set(Math.cos((a0 + a1) / 2) * (ri + ro) * 0.5, Math.sin((a0 + a1) / 2) * (ri + ro) * 0.5, 0),
        2,
        5
      );
    }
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
  G.hoop = P((p) => ringBand(p, 0.94, 1.3, 0.1, 0.03, 32));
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
  // sky target: a chunky hot pink glow star in a yellow gyro ring
  G.targetCore = P((p) => p.geo(starGeo(2.5, 1.1, 0.9, 0.2), M(0, 0, 0), PAL.glowPink));
  G.targetGyro = P((p) => {
    p.geo(torus(3.3, 0.3, 6, 24), M(0, 0, 0), PAL.yellow);
    for (let k = 0; k < 2; k++) p.geo(bevelBox(0.6, 0.8, 0.7, 0.1), M(k ? -3.3 : 3.3, 0, 0), PAL.plum);
  });
  G.thermal = P((p) => p.geo(torus(3.8, 0.24, 4, 24), M(0, 0, 0, Math.PI / 2), PAL.glowLime));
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
