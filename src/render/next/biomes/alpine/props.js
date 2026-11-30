// APEX DROP next — alpine near props (WS5): writes scatter records (scatter.js) into the kit's
// merged Parts. Near trees use the full LOD0 pine (saw-tooth boughs, dripping snow caps, trunk,
// snow mound) so they cast the real hard shadow; a few hero trees and boulders near the piste
// carry graffiti from the course atlas (crown on the trunk, X sticker on the boughs, arrows and
// crowns on rocks). Poles are neon piste markers (pink / yellow bands, glowing cap) with violet
// fence runs between them.

import * as THREE from 'three';
import { CELL } from '../../course/atlas.js';
import { boxFaceDecal } from '../../course/decals.js';
import { box, cyl, octa } from '../../course/shapes.js';
import { put } from '../../course/features.js';
import { KIT, pineGeo, rockGeo, driftGeo } from './geo.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _B = new THREE.Matrix4();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/** World matrix of a scatter record (yaw about y, scale sc / sy / sc). */
export function recMatrix(rec, out = _m, sxMul = 1, syMul = 1) {
  _p.set(rec.x, rec.y, rec.z);
  _q.setFromAxisAngle(_up, rec.yaw);
  _s.set(rec.sc * sxMul, rec.sy * syMul, rec.sc * sxMul);
  return out.compose(_p, _q, _s);
}

/** Variant shape on the shared mid / far tree geometry (variant 0): width, height multipliers. */
export const VARIANT_SHAPE = [
  [1, 1],
  [1.2, 0.8],
  [0.78, 0.94],
];

const TAG_COLS = [KIT.pink, KIT.yellow, KIT.white];

export function writeTree(parts, rec, lod = 0) {
  const lit = parts.lit;
  if (lod === 0) lit.geo(pineGeo(rec.v, 0), recMatrix(rec), null);
  else {
    const vs = VARIANT_SHAPE[rec.v];
    lit.geo(pineGeo(0, 1), recMatrix(rec, _m, vs[0], vs[1]), null);
  }
  if (!rec.tag) return;
  // tag facing the track
  const face = rec.side < 0 ? '+x' : '-x';
  _B.makeTranslation(rec.x, rec.y, rec.z);
  const sc = rec.sc;
  if (rec.tag === 1) {
    const r = 0.42 * sc * (rec.v === 1 ? 1.2 : rec.v === 2 ? 0.82 : 1);
    boxFaceDecal(lit, _B, CELL.CROWN, TAG_COLS[Math.floor(rec.col * 37) % 3], face, 0, 1.1 * rec.sy, 0, r * 0.95, 0.5, r, 1.25 * sc, 1.0 * sc, 0, 0, 0.06);
  } else {
    const R = (rec.v === 1 ? 3.9 : rec.v === 2 ? 2.5 : 3.3) * sc;
    boxFaceDecal(lit, _B, CELL.XMARK, KIT.white, face, 0, 2.4 * rec.sy, 0, R * 0.62, 0.5, R * 0.6, 1.3 * sc, 1.3 * sc, 0, 0, 0.05);
  }
}

const ROCK_TAGS = [CELL.ARROW, CELL.CROWN, CELL.BOLT];

export function writeRock(parts, rec) {
  const lit = parts.lit;
  const g = rockGeo(rec.v);
  const yaw = rec.tag ? 0 : rec.yaw;
  _p.set(rec.x, rec.y, rec.z);
  _q.setFromAxisAngle(_up, yaw);
  _s.set(rec.sc, rec.sy, rec.sc);
  _m.compose(_p, _q, _s);
  lit.geo(g, _m, null);
  if (!rec.tag) return;
  const bb = g.boundingBox;
  const hx = (rec.side < 0 ? bb.max.x : -bb.min.x) * rec.sc * 0.86;
  const face = rec.side < 0 ? '+x' : '-x';
  _B.makeTranslation(rec.x, rec.y, rec.z);
  const cell = ROCK_TAGS[rec.tag - 1];
  const col = cell === CELL.ARROW ? KIT.white : cell === CELL.CROWN ? KIT.yellow : KIT.pink;
  const yc = (0.25 + 0.15) * rec.sy;
  boxFaceDecal(lit, _B, cell, col, face, 0, yc, 0, hx, 0.5, hx, 1.3 * rec.sc, 1.1 * rec.sc, rec.side < 0 ? 0.1 : -0.1, 0, 0.05);
}

export function writeDrift(parts, rec) {
  parts.lit.geo(driftGeo(rec.v), recMatrix(rec), null);
}

const POLE_H = 3.4;
export function writePole(parts, rec, next = null) {
  const lit = parts.lit;
  _B.makeTranslation(rec.x, rec.y, rec.z);
  const n = 5;
  const h = POLE_H / n;
  for (let k = 0; k < n; k++) {
    const col = (k + rec.v) % 2 ? KIT.pink : KIT.yellow;
    put(lit, cyl(0.13, 0.14, h, 6), _B, 0, -0.3 + h * (k + 0.5), 0, col);
  }
  put(parts.glow, octa(0.2), _B, 0, POLE_H - 0.2, 0, rec.v ? KIT.pink : KIT.yellow, 0, 0, 0, 1, 1.4, 1);
  put(lit, cyl(0.45, 0.6, 0.35, 6), _B, 0, 0.0, 0, KIT.snow);
  if (next && rec.fence && next.fence && next.side === rec.side) {
    // two violet fence slats between this pole and the next one
    for (const y of [0.75, 1.45]) {
      _a.set(rec.x, rec.y + y, rec.z);
      _b.set(next.x, next.y + y, next.z);
      slat(lit, _a, _b, y > 1 ? KIT.violet : KIT.white);
    }
  }
}

const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _M = new THREE.Matrix4();
function slat(lit, a, b, col) {
  _z.subVectors(b, a);
  const len = _z.length();
  _z.normalize();
  _y.set(0, 1, 0);
  _x.crossVectors(_y, _z).normalize();
  _y.crossVectors(_z, _x);
  _M.makeBasis(_x, _y, _z);
  _M.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  lit.geo(box(0.07, 0.26, len - 0.2), _M, col);
}
