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
import { bevelBox, box, chevronGeo, cyl, cone, torus, octa, icosa, dodeca, starGeo, partGeometry, trs } from './shapes.js';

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

/** The item geometries (vertex coloured). Built once. */
export function makeItemGeometries() {
  const G = {};
  G.star = P((p) => p.geo(starGeo(1.15, 0.5, 0.46, 0.12), M(0, 0, 0), PAL.gold));
  G.gem = P((p) => {
    const g = octa(0.6);
    const pos = g.attributes.position;
    // top facets gold, bottom facets deep gold: a two-tone faceted gem
    const tmp = new THREE.BufferGeometry();
    tmp.setAttribute('position', pos);
    tmp.setAttribute('normal', g.attributes.normal);
    const col = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k += 3) {
      const up = pos.getY(k) + pos.getY(k + 1) + pos.getY(k + 2) > 0;
      const c = up ? PAL.gold : PAL.goldDeep;
      for (let q = 0; q < 3; q++) col.set([c.r, c.g, c.b], (k + q) * 3);
    }
    tmp.setAttribute('color', new THREE.BufferAttribute(col, 3));
    p.geo(tmp, M(0, 0, 0, 0, 0, 0, 1, 1.35, 1), null);
  });
  G.crate = P((p) => {
    p.geo(bevelBox(2.2, 2.2, 2.2, 0.2), M(0, 0, 0), LANE.smash.body);
    for (let f = 0; f < 4; f++) {
      const ry = (f * Math.PI) / 2;
      const nx = Math.sin(ry);
      const nz = Math.cos(ry);
      const off = 1.1 + 0.02;
      for (const y of [-0.64, 0.64]) p.geo(box(1.75, 0.13, 0.06), M(nx * off, y, nz * off, 0, ry, 0), LANE.smash.deep);
      p.geo(chevronGeo(1.2, 0.72, 0.3, 0.07), M(nx * (off + 0.01), 0, nz * (off + 0.01), 0, ry, 0), PAL.cream);
    }
    p.geo(chevronGeo(1.2, 0.72, 0.3, 0.07), M(0, 1.12, 0, -Math.PI / 2, 0, 0), PAL.cream);
  });
  G.repair = P((p) => {
    p.geo(bevelBox(2.2, 2.2, 2.2, 0.2), M(0, 0, 0), PAL.cream);
    const faces = [
      [0, 0, 0],
      [0, Math.PI / 2, 0],
      [0, Math.PI, 0],
      [0, -Math.PI / 2, 0],
      [-Math.PI / 2, 0, 0],
    ];
    for (const [rx, ry] of faces) {
      const n = new THREE.Vector3(0, 0, 1.12).applyEuler(new THREE.Euler(rx, ry, 0));
      p.geo(bevelBox(1.3, 0.4, 0.08, 0.04), M(n.x, n.y, n.z, rx, ry, 0), LANE.rings.body);
      p.geo(bevelBox(0.4, 1.3, 0.08, 0.04), M(n.x, n.y, n.z, rx, ry, 0), LANE.rings.body);
    }
  });
  G.hoop = P((p) => {
    p.geo(torus(1, 0.082, 6, 24), M(0, 0, 0), LANE.rings.body);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      p.geo(bevelBox(0.22, 0.27, 0.25, 0.05), M(Math.cos(a), Math.sin(a), 0, 0, 0, a), PAL.cream);
    }
  });
  G.ringGlow = P((p) => p.geo(torus(0.86, 0.045, 4, 24), M(0, 0, 0), PAL.glowEmerald));
  G.targetCore = P((p) => p.geo(icosa(2.1), M(0, 0, 0), PAL.glowPink));
  G.targetGyro = P((p) => {
    p.geo(torus(3.3, 0.26, 6, 24), M(0, 0, 0), PAL.gold);
    for (let k = 0; k < 2; k++) p.geo(bevelBox(0.5, 0.7, 0.6, 0.1), M(k ? -3.3 : 3.3, 0, 0), PAL.cream);
  });
  G.thermal = P((p) => p.geo(torus(3.8, 0.24, 4, 24), M(0, 0, 0, Math.PI / 2), PAL.glowEmerald));
  G.pine = P((p) => {
    p.geo(cyl(0.3, 0.42, 1.6, 6), M(0, 0.8, 0), PAL.bark);
    p.geo(cone(2.0, 2.6, 7), M(0, 2.3, 0), PAL.pine);
    p.geo(cone(1.55, 2.2, 7), M(0, 3.6, 0, 0, 0.4, 0), PAL.pineDeep);
    p.geo(cone(1.05, 1.9, 7), M(0, 4.8, 0, 0, 0.8, 0), PAL.pine);
    p.geo(cone(0.52, 0.8, 7), M(0, 5.75, 0, 0, 0.8, 0), PAL.cream);
  });
  G.rock = P((p) => p.geo(dodeca(1.45), M(0, 1.0, 0, 0, 0, 0, 1.2, 0.85, 1.1), PAL.slate));
  G.hoodoo = P((p) => {
    p.geo(cyl(1.45, 1.7, 1.5, 7), M(0, 0.75, 0), PAL.rust);
    p.geo(cyl(1.15, 1.4, 1.3, 7), M(0, 2.15, 0, 0, 0.3, 0), PAL.ochre);
    p.geo(cyl(0.95, 1.1, 1.0, 7), M(0, 3.3, 0, 0, 0.6, 0), PAL.rust);
    p.geo(cyl(1.5, 1.25, 0.5, 7), M(0, 4.05, 0), PAL.plum);
  });
  G.icePillar = P((p) => {
    p.geo(cone(1.3, 3.8, 5), M(0, 1.8, 0), PAL.ice);
    p.geo(cone(0.7, 1.6, 5), M(0.9, 0.7, 0.2, 0, 0.5, -0.35), PAL.iceDeep);
  });
  return G;
}
