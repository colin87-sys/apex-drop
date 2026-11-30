// APEX DROP next — chunky toy primitives for the course (WS4).
//
// Every course object is a few big bevelled forms. These are built once and cached:
//   bevelBox(w, h, d, b)   box with 45-degree chamfered edges and corners (44 flat tris): the
//                          toon ramp lights each chamfer as its own band, so edges read bevelled
//   capsule / cyl / cone   low-segment round forms
//   starGeo(...)           five-point star prism with a bevel
//   chevronShape(...)      flat chevron prism (crate graphics, icons)
// partGeometry(part) turns a Part (multi-colour composition) into an indexed BufferGeometry for
// InstancedMesh pools (crates, hoops, pines ...).

import * as THREE from 'three';
import { Part } from './part.js';

const cache = new Map();
function cached(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

/** Box with chamfered edges, flat shaded, outward wound, centred on the origin. */
export function bevelBox(w, h, d, b = 0.08) {
  const key = `bb:${w}:${h}:${d}:${b}`;
  return cached(key, () => {
    const hx = w / 2;
    const hy = h / 2;
    const hz = d / 2;
    const bb = Math.min(b, hx * 0.45, hy * 0.45, hz * 0.45);
    // three points per corner: X-face, Y-face, Z-face
    const P = (sx, sy, sz, f) =>
      f === 0
        ? [sx * hx, sy * (hy - bb), sz * (hz - bb)]
        : f === 1
          ? [sx * (hx - bb), sy * hy, sz * (hz - bb)]
          : [sx * (hx - bb), sy * (hy - bb), sz * hz];
    const polys = [];
    const S = [-1, 1];
    // faces
    for (const s of S) {
      polys.push([P(s, -1, -1, 0), P(s, 1, -1, 0), P(s, 1, 1, 0), P(s, -1, 1, 0)]);
      polys.push([P(-1, s, -1, 1), P(1, s, -1, 1), P(1, s, 1, 1), P(-1, s, 1, 1)]);
      polys.push([P(-1, -1, s, 2), P(1, -1, s, 2), P(1, 1, s, 2), P(-1, 1, s, 2)]);
    }
    // edges
    for (const a of S) {
      for (const c of S) {
        polys.push([P(a, c, -1, 0), P(a, c, 1, 0), P(a, c, 1, 1), P(a, c, -1, 1)]); // along z
        polys.push([P(a, -1, c, 0), P(a, 1, c, 0), P(a, 1, c, 2), P(a, -1, c, 2)]); // along y
        polys.push([P(-1, a, c, 1), P(1, a, c, 1), P(1, a, c, 2), P(-1, a, c, 2)]); // along x
      }
    }
    // corners
    for (const x of S) for (const y of S) for (const z of S) polys.push([P(x, y, z, 0), P(x, y, z, 1), P(x, y, z, 2)]);
    return polysToGeometry(polys);
  });
}

/** Convex polygons (arrays of [x,y,z]) around the origin -> flat shaded outward geometry. */
function polysToGeometry(polys) {
  const pos = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const cen = new THREE.Vector3();
  for (const poly of polys) {
    cen.set(0, 0, 0);
    for (const p of poly) cen.add(a.fromArray(p));
    cen.multiplyScalar(1 / poly.length);
    // sort the polygon's points by angle around its centroid in its own plane
    a.fromArray(poly[0]);
    b.fromArray(poly[1]);
    c.fromArray(poly[2]);
    n.subVectors(b, a).cross(c.sub(a)).normalize();
    if (n.dot(cen) < 0) n.negate();
    const ux = new THREE.Vector3().subVectors(a.fromArray(poly[0]), cen).normalize();
    const uy = new THREE.Vector3().crossVectors(n, ux);
    const pts = poly
      .map((p) => {
        const v = new THREE.Vector3().fromArray(p).sub(cen);
        return { p, ang: Math.atan2(v.dot(uy), v.dot(ux)) };
      })
      .sort((x, y) => x.ang - y.ang)
      .map((q) => q.p);
    for (let k = 1; k < pts.length - 1; k++) pos.push(...pts[0], ...pts[k], ...pts[k + 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Plain box (12 tris) for thin trims where a chamfer would not show. */
export function box(w, h, d) {
  return cached(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
}

export function capsule(r, len, radial = 8, capSeg = 2) {
  return cached(`cap:${r}:${len}:${radial}:${capSeg}`, () => new THREE.CapsuleGeometry(r, len, capSeg, radial));
}

export function cyl(rTop, rBot, h, radial = 8, flat = true) {
  return cached(`cyl:${rTop}:${rBot}:${h}:${radial}:${flat}`, () => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, radial, 1, false);
    return flat ? g.toNonIndexed() : g;
  });
}

export function torus(R, r, radial = 6, tubular = 24) {
  return cached(`tor:${R}:${r}:${radial}:${tubular}`, () => new THREE.TorusGeometry(R, r, radial, tubular));
}

function flatNormals(g) {
  const ng = g.index ? g.toNonIndexed() : g;
  ng.computeVertexNormals();
  return ng;
}

export function cone(r, h, radial = 6) {
  return cached(`cone:${r}:${h}:${radial}`, () => flatNormals(new THREE.ConeGeometry(r, h, radial, 1)));
}

export function octa(r) {
  return cached(`oct:${r}`, () => flatNormals(new THREE.OctahedronGeometry(r, 0)));
}

export function icosa(r) {
  return cached(`ico:${r}`, () => flatNormals(new THREE.IcosahedronGeometry(r, 0)));
}

export function dodeca(r) {
  return cached(`dod:${r}`, () => flatNormals(new THREE.DodecahedronGeometry(r, 0)));
}

/** Five-point star prism in the XY plane, depth along z, centred. */
export function starGeo(rOut = 1, rIn = 0.45, depth = 0.3, bevel = 0.08) {
  return cached(`star:${rOut}:${rIn}:${depth}:${bevel}`, () => {
    const sh = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? rOut : rIn;
      const a = Math.PI / 2 + (k * Math.PI) / 5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (k === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: Math.max(0.01, depth - bevel * 2),
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 1,
    });
    g.translate(0, 0, -(depth - bevel * 2) / 2);
    g.deleteAttribute('uv');
    return g;
  });
}

/** Flat chevron (pointing +y) prism, width w, height h, stroke t, depth d. */
export function chevronGeo(w = 1, h = 0.6, t = 0.28, d = 0.06) {
  return cached(`chev:${w}:${h}:${t}:${d}`, () => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, -h / 2);
    sh.lineTo(0, h / 2 - t);
    sh.lineTo(w / 2, -h / 2);
    sh.lineTo(w / 2, -h / 2 + t);
    sh.lineTo(0, h / 2);
    sh.lineTo(-w / 2, -h / 2 + t);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -d / 2);
    g.deleteAttribute('uv');
    return g;
  });
}

/** Flat wedge (kicker icon) prism in XY: ramp curving up to the right. */
export function wedgeGeo(w = 1.2, h = 0.8, d = 0.08) {
  return cached(`wedge:${w}:${h}:${d}`, () => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, -h / 2);
    sh.lineTo(w / 2, -h / 2);
    sh.lineTo(w / 2, h / 2);
    sh.quadraticCurveTo(w * 0.1, -h * 0.35, -w / 2, -h / 2);
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 6 });
    g.translate(0, 0, -d / 2);
    g.deleteAttribute('uv');
    return g;
  });
}

/** Indexed BufferGeometry from a Part (keeps its vertex colours). */
export function partGeometry(part) {
  const d = part.build();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(d.nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(d.col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
  g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  g.userData.atlasUv = true;
  g.computeBoundingSphere();
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _t = new THREE.Vector3();

/** Matrix from position, Euler rotation (x, y, z) and scale. Reuses one scratch matrix. */
export function trs(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, out = _m) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _t.set(x, y, z);
  _s.set(sx, sy, sz);
  return out.compose(_t, _q, _s);
}

export { Part };
