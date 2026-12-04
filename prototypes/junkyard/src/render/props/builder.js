// Collects prop geometry with per-vertex colour and junk parameters, then merges it into one geometry for
// the junk material (src/render/junk.js) and its ink hull.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addOutlineNormals } from '../outline.js';
import { OBJECT_WOBBLE_IDS } from './objectIds.js';
import { WOBBLE_SLOTS } from '../shaderLib.js';

const _c = new THREE.Color();

/** Things that wobble when bonked (their slot in the shared uWobble uniform array is index + 1). */
// (YDH1: the Plumb's hung block swings when tapped; then the world objects' rings, tap targets and gates: objects.js)
export const WOBBLE_IDS = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'H1', 'YDH1', ...OBJECT_WOBBLE_IDS];
if (WOBBLE_IDS.length > WOBBLE_SLOTS) throw new Error(`${WOBBLE_IDS.length} wobble ids for ${WOBBLE_SLOTS} slots (shaderLib.js)`);

export class PropBuilder {
  constructor() { this.parts = []; this.inkParts = []; this.wobble = null; }

  /**
   * add(geo, opts): colour (hex or THREE.Color, or fn(p, n) -> THREE.Color per vertex), rust, chip, cap (0..1),
   * ink (default true: part of the outline hull), matrix (Matrix4 applied first), sway (0..1: flags, chains,
   * ropes move in the wind), wobble (a WOBBLE_IDS id: tilts about its pivot when bonked; defaults to this.wobble).
   */
  add(geo, { colour = '#888888', rust = 0, chip = 0, cap = 1, ink = true, matrix = null, flat = false, sway = 0, wobble = this.wobble } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (matrix) g.applyMatrix4(matrix);
    if (flat || !g.getAttribute('normal')) g.computeVertexNormals();
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3), junk = new Float32Array(n * 3);
    const pos = g.getAttribute('position'), nrm = g.getAttribute('normal');
    const p = new THREE.Vector3(), nn = new THREE.Vector3();
    const fixed = typeof colour === 'function' ? null : _c.set(colour).clone();
    for (let i = 0; i < n; i++) {
      let c = fixed;
      if (!c) { p.fromBufferAttribute(pos, i); nn.fromBufferAttribute(nrm, i); c = colour(p, nn); }
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      junk[i * 3] = rust; junk[i * 3 + 1] = chip; junk[i * 3 + 2] = cap;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('junk', new THREE.BufferAttribute(junk, 3));
    const slot = wobble ? WOBBLE_IDS.indexOf(wobble) + 1 : 0;
    const mv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { mv[i * 2] = sway; mv[i * 2 + 1] = slot; }
    g.setAttribute('move', new THREE.BufferAttribute(mv, 2));
    this.parts.push(g);
    if (ink) this.inkParts.push(g);
    return this;
  }

  /** Box from min/max corners in world space. */
  box(x0, y0, z0, x1, y1, z1, opts) {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.add(g, opts);
  }

  /** Cylinder between two world points. */
  rod(a, b, r, opts = {}, seg = 10, rEnd = r) {
    const d = new THREE.Vector3().subVectors(b, a);
    const g = new THREE.CylinderGeometry(rEnd, r, d.length(), seg, 1, false);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
      new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    return this.add(g, opts);
  }

  /** Merged geometry (and the ink subset, with outline normals). */
  build() {
    const geo = mergeGeometries(this.parts);
    geo.computeBoundingSphere();
    let ink = null;
    if (this.inkParts.length) {
      ink = mergeGeometries(this.inkParts);
      addOutlineNormals(ink);
      ink.computeBoundingSphere();
    }
    return { geo, ink };
  }
}

/** Linear colour from hex. */
export const lin = (hex) => new THREE.Color(hex);
