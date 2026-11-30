// APEX DROP next — sunset stadium kit (WS8): instanced prototypes.
//
// Chunky toy forms built once with the course Part builder (vertex colour + uvs into the shared
// course graffiti atlas), then handed to SBandPools as plain indexed geometry:
//   pine0 / pine1   stacked faceted spruce (LOD0 ~90 tris, LOD1 ~24 tris); warm rim from the toon hook
//   flag            pole + swallowtail banner with an ink stencil emblem; the banner sways in the
//                   vertex shader (weight = distance from the pole), colour per instance
//   crowd           one upright card (1 x 1.7 m) for the cheering robot crowd; the figure, its
//                   variant and its bob come from the crowd material (crowd.js)
// Nothing here runs per frame.

import * as THREE from 'three';
import { Part } from '../../course/part.js';
import { CELL, cellUv } from '../../course/atlas.js';
import { partGeometry, cone, cyl, trs } from '../../course/shapes.js';
import { SP } from './palette.js';

const _M = new THREE.Matrix4();
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => trs(x, y, z, rx, ry, rz, sx, sy, sz, _M).clone();

// the low sky sun sits down the track on the left: facets turned toward it get a hot orange
// sunset rim painted in (instances keep a near-fixed yaw so the rim stays on the sun side)
const SUN_SIDE = new THREE.Vector3(-0.8, 0.3, -0.6).normalize();
const _n = new THREE.Vector3();
function warmRim(geo, yaw, col) {
  const g = geo.clone();
  const nrm = g.attributes.normal;
  const c = new Float32Array(nrm.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < nrm.count; i += 3) {
    _n.fromBufferAttribute(nrm, i).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    const d = _n.dot(SUN_SIDE);
    tmp.copy(col);
    if (d > 0.5) tmp.lerp(SP.rimHot, 0.5);
    else if (d > 0.22) tmp.lerp(SP.rimHot, 0.16);
    for (let k = 0; k < 3; k++) c.set([tmp.r, tmp.g, tmp.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** Faceted spruce, origin at the trunk foot. Unit ~9 m tall (scaled per instance). */
function pine(lod) {
  const p = new Part();
  p.geo(cyl(0.22, 0.38, 2.2, lod ? 4 : 6), M(0, 1.1, 0), SP.bark);
  const tiers = lod
    ? [
        [2.6, 4.6, 1.6, SP.pineDeep],
        [1.7, 4.4, 4.6, SP.pine],
      ]
    : [
        [2.9, 3.2, 1.5, SP.pineDeep],
        [2.4, 3.0, 3.1, SP.pineDeep],
        [1.85, 2.8, 4.7, SP.pine],
        [1.25, 2.5, 6.2, SP.pine],
        [0.62, 1.9, 7.6, SP.pineLight],
      ];
  let k = 0;
  for (const [r, h, y, col] of tiers) {
    // each tier a slightly twisted faceted cone so the silhouette reads as layered boughs
    p.geo(warmRim(cone(r, h, lod ? 5 : 7), k * 0.45, col), M(0, y + h / 2, 0, 0, k * 0.45, 0), null);
    k++;
  }
  return partGeometry(p);
}

/**
 * Flag: pole from y=0 to y=H, banner from the pole top down to H - 1.5, length 2.4 along +x,
 * swallowtail notch at the free end. The banner is white (the instance colour paints it) with an
 * ink stencil emblem on both faces; the pole is ink (stays dark under any instance colour).
 */
function flag(emblem) {
  const p = new Part();
  const H = 6.0;
  const L = 2.5;
  const BH = 1.45;
  p.geo(cyl(0.06, 0.08, H, 5), M(0, H / 2, 0), SP.pole);
  p.geo(cyl(0.13, 0.13, 0.14, 6), M(0, H + 0.05, 0), SP.pole);
  const rows = 3;
  const cols = 7;
  const y0 = H - 0.12;
  const pos = (i, j, out) => {
    const a = j / (cols - 1);
    const b = i / (rows - 1);
    let x = 0.08 + a * L;
    if (j === cols - 1 && i === 1) x -= 0.55; // swallowtail notch
    // slight taper toward the free end
    const t = 1 - a * 0.22;
    const y = y0 - BH * 0.5 + (b - 0.5) * BH * t;
    return out.set(x, y, 0);
  };
  p.grid(rows, cols, pos, () => SP.white, null);
  // emblem on both faces (decal grid matches the banner's column spacing so it bends with it)
  for (const side of [1, -1]) {
    const ew = 1.15;
    const eh = 0.95;
    const cx = 0.08 + L * 0.42;
    const cy = y0 - BH * 0.5;
    const ec = 4;
    p.grid(
      2,
      ec,
      (i, j, out) => out.set(cx + (j / (ec - 1) - 0.5) * ew * side, cy + (i - 0.5) * eh, 0.03 * side),
      () => SP.ink,
      (i, out) => out.set(cx, cy, -side),
      (i, j) => cellUv(emblem, j / (ec - 1), i, [0, 0])
    );
  }
  const g = partGeometry(p);
  return g;
}

/** Upright crowd card: 1.0 x 1.7 m, origin at the bottom centre, facing +z. uv spans 0..1. */
function crowdCard() {
  const g = new THREE.PlaneGeometry(1.0, 1.7, 1, 1);
  g.translate(0, 0.85, 0);
  g.deleteAttribute('normal');
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  return g;
}

let _protos = null;
export function protos() {
  if (_protos) return _protos;
  _protos = {
    pine0: pine(0),
    pine1: pine(1),
    flag: flag(CELL.BOLT),
    crowd: crowdCard(),
  };
  return _protos;
}
