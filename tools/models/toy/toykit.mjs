// APEX DROP — toy-rider part kit.
//
// A ToyModel collects geometry like kit.mjs's Model, but instead of material slots every face gets a
// PALETTE PART (primary, secondary, ..., visor, glow) plus a shade step, and every vertex gets skin
// weights for the shared rig in src/render/toy/rig.js. compile() welds, computes weights, bakes AO
// and returns one primitive; writeToyGLB() stores it with one material named "Wearables".
//
// Weight tags (opts.rig on add()):
//   'head'   rigid to head             'torso'  hips <-> torso by height (collar stays torso)
//   'pelvis' hips (+ a little thigh)   'leg'    hips <-> hip <-> knee along the leg (side from x)
//   'foot'   rigid to knee (side)      'arm'    torso <-> arm <-> elbow along the arm (side from x)
//   'hand'   rigid to elbow (side)     or any bone name for a rigid bind.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { xf, col, smooth, V3, bakeAO } from '../lib/kit.mjs';
import { TOY_BONES, toyBindWorld, toyBonePoint } from '../../../src/render/toy/rig.js';
import { TOY_PARTS } from '../../../src/render/toy/palette.js';

export const BIND = toyBindWorld();
export const BONE_INDEX = Object.fromEntries(TOY_BONES.map((b, i) => [b, i]));
export const PART_INDEX = Object.fromEntries(TOY_PARTS.map((p, i) => [p, i]));

/** Bind-pose landmarks (world space) for authoring. L = rider's left = -X. */
export const J = (() => {
  const p = (b) => V3(...BIND[b].p);
  const at = (b, x, y, z) => V3(...toyBonePoint(BIND, b, x, y, z));
  return {
    hips: p('hips'),
    torso: p('torso'),
    neck: p('head'),
    head: at('head', 0, 0.24, 0),
    hipL: p('hipL'), hipR: p('hipR'),
    kneeL: p('kneeL'), kneeR: p('kneeR'),
    ankleL: at('kneeL', 0, -0.3, 0), ankleR: at('kneeR', 0, -0.3, 0),
    shoulderL: p('armL'), shoulderR: p('armR'),
    elbowL: p('elbowL'), elbowR: p('elbowR'),
    wristL: at('elbowL', 0, -0.2, 0), wristR: at('elbowR', 0, -0.2, 0),
    handL: at('elbowL', 0, -0.255, 0), handR: at('elbowR', 0, -0.255, 0),
    /** point along a bone in its local frame (y down the limb is negative) */
    at,
    /** unit direction of a limb bone (local -Y) in world */
    down: (b) => {
      const a = toyBonePoint(BIND, b, 0, 0, 0), c = toyBonePoint(BIND, b, 0, -1, 0);
      return V3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
    },
    /** world rotation (Euler) of a bone, to orient geometry along a limb */
    euler: (b) => new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().fromArray(Array.from(BIND[b].m))),
  };
})();

const side = (x) => (x < 0 ? 'L' : 'R');

function chainWeights(p, tag) {
  // returns [[bone, w], ...]
  if (BONE_INDEX[tag] !== undefined) return [[tag, 1]];
  const s = side(p.x);
  switch (tag) {
    case 'head': return [['head', 1]];
    case 'hand': return [['elbow' + s, 1]];
    case 'foot': return [['knee' + s, 1]];
    case 'pelvis': {
      const hip = J['hip' + s];
      const legw = smooth(hip.y + 0.0, hip.y - 0.14, p.y) * smooth(0.02, 0.09, Math.abs(p.x)) * 0.7;
      return [['hips', 1 - legw], ['hip' + s, legw]];
    }
    case 'torso': {
      const wt = smooth(0.9, 1.04, p.y);
      // shoulder caps follow the arm a little
      const sh = J['shoulder' + s];
      const cap = smooth(sh.y - 0.12, sh.y - 0.02, p.y) * smooth(Math.abs(sh.x) - 0.06, Math.abs(sh.x) + 0.02, Math.abs(p.x)) * 0.45;
      return [['hips', (1 - wt) * (1 - cap)], ['torso', wt * (1 - cap)], ['arm' + s, cap]];
    }
    case 'leg': {
      const hip = J['hip' + s], knee = J['knee' + s];
      const wHip = smooth(hip.y + 0.04, hip.y - 0.08, p.y);
      const wKnee = smooth(knee.y + 0.05, knee.y - 0.05, p.y);
      return [['hips', 1 - wHip], ['hip' + s, wHip * (1 - wKnee)], ['knee' + s, wKnee]];
    }
    case 'arm': {
      const sh = J['shoulder' + s], el = J['elbow' + s];
      const d1 = J.down('arm' + s);
      const t1 = p.clone().sub(sh).dot(d1);
      const t2 = p.clone().sub(el).dot(J.down('elbow' + s));
      const wArm = smooth(-0.06, 0.03, t1);
      const wElb = smooth(-0.04, 0.04, t2);
      return [['torso', 1 - wArm], ['arm' + s, wArm * (1 - wElb)], ['elbow' + s, wElb]];
    }
    default:
      throw new Error(`unknown rig tag ${tag}`);
  }
}

export class ToyModel {
  constructor(name, { kind = 'part' } = {}) {
    this.name = name;
    this.kind = kind;
    this.pos = [];
    this.nrm = [];
    this.attr = []; // per vertex: part, shade, tag
    this.screen = null;
    this.triCount = 0;
    this.palette = {};
    this.extras = {};
    this.ao = { strength: 0.6, radius: 0.08, rays: 24 };
  }

  /**
   * add(geo, part, opts)
   *   part: palette part name ('primary', 'secondary', 'tertiary', 'trim', 'dark', 'robot', 'white',
   *         'detail1'..'detail3', 'visor', 'glow', 'glow2', 'sole', 'metal', 'skin')
   *   opts.shade: -2..2 (darker .. lighter step of the part colour)
   *   opts.rig: weight tag (see header). Default 'torso'.
   *   opts.at / opts.mirror / opts.flat: as Model.add
   *   opts.paint(ctx) -> [part, shade] | null per face (ctx = {p, n})
   */
  add(geo, part, opts = {}) {
    if (!geo) return this;
    if (PART_INDEX[part] === undefined) throw new Error(`unknown part ${part}`);
    let g = geo;
    if (opts.at) g = xf(g, opts.at);
    if (opts.flat) {
      g = g.index ? g.toNonIndexed() : g;
      g.deleteAttribute('normal');
      g.computeVertexNormals();
    } else if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const nrm = g.getAttribute('normal');
    const index = g.index ? g.index.array : null;
    const nTri = index ? index.length / 3 : pos.count / 3;
    const passes = opts.mirror ? [1, -1] : [1];
    const tag = opts.rig || 'torso';
    const P = [V3(), V3(), V3()], N = [V3(), V3(), V3()];
    const ctx = { p: V3(), n: V3(), mirrored: false };
    for (const sx of passes) {
      for (let f = 0; f < nTri; f++) {
        for (let k = 0; k < 3; k++) {
          const vi = index ? index[f * 3 + k] : f * 3 + k;
          P[k].set(pos.getX(vi) * sx, pos.getY(vi), pos.getZ(vi));
          N[k].set(nrm.getX(vi) * sx, nrm.getY(vi), nrm.getZ(vi));
        }
        let pt = part, sh = opts.shade || 0;
        if (opts.paint) {
          ctx.p.copy(P[0]).add(P[1]).add(P[2]).multiplyScalar(1 / 3);
          ctx.n.copy(N[0]).add(N[1]).add(N[2]).normalize();
          ctx.mirrored = sx < 0;
          const r = opts.paint(ctx);
          if (r) { if (r[0]) pt = r[0]; if (r[1] !== undefined) sh = r[1]; }
        }
        if (PART_INDEX[pt] === undefined) throw new Error(`unknown part ${pt}`);
        const order = sx < 0 ? [0, 2, 1] : [0, 1, 2];
        for (const k of order) {
          this.pos.push(P[k].x, P[k].y, P[k].z);
          this.nrm.push(N[k].x, N[k].y, N[k].z);
          this.attr.push(pt, sh, tag);
        }
        this.triCount++;
      }
    }
    return this;
  }

  /** Head only: the visor screen surface. geo must carry a 'uv' attribute spanning 0..1 across the face. */
  setScreen(geo, opts = {}) {
    let g = geo;
    if (opts.at) g = xf(g, opts.at);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    this.screen = g;
    this.triCount += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    return this;
  }

  /** Default colours for this piece's parts (hex). Runtime colourways may override some. */
  setPalette(map) {
    Object.assign(this.palette, map);
    return this;
  }

  compile() {
    const map = new Map();
    const pos = [], nrm = [], part = [], shade = [], tags = [], idx = [];
    const n = this.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const [pt, sh, tag] = this.attr.slice(i * 3, i * 3 + 3);
      const px = this.pos[i * 3], py = this.pos[i * 3 + 1], pz = this.pos[i * 3 + 2];
      const nx = this.nrm[i * 3], ny = this.nrm[i * 3 + 1], nz = this.nrm[i * 3 + 2];
      const key = `${Math.round(px * 1e5)},${Math.round(py * 1e5)},${Math.round(pz * 1e5)},${Math.round(nx * 127)},${Math.round(ny * 127)},${Math.round(nz * 127)},${pt},${sh},${tag}`;
      let id = map.get(key);
      if (id === undefined) {
        id = pos.length / 3;
        map.set(key, id);
        pos.push(px, py, pz);
        const l = Math.hypot(nx, ny, nz) || 1;
        nrm.push(nx / l, ny / l, nz / l);
        part.push(PART_INDEX[pt]);
        shade.push(sh);
        tags.push(tag);
      }
      idx.push(id);
    }
    const vc = pos.length / 3;
    // skin weights
    const joints = new Uint8Array(vc * 4), weights = new Float32Array(vc * 4);
    const p = V3();
    for (let i = 0; i < vc; i++) {
      p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      const ws = chainWeights(p, tags[i]).filter(([, w]) => w > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = ws.reduce((a, [, w]) => a + w, 0) || 1;
      ws.forEach(([b, w], k) => { joints[i * 4 + k] = BONE_INDEX[b]; weights[i * 4 + k] = w / sum; });
      if (!ws.length) { joints[i * 4] = BONE_INDEX.torso; weights[i * 4] = 1; }
    }
    // baked AO (grey) into colours
    const colors = new Array(vc * 3).fill(1);
    const prim = { slot: 'toy', positions: pos, normals: nrm, colors, indices: idx };
    if (this.ao && this.ao.strength > 0) bakeAO([prim], this.ao);
    // glow / visor parts are not darkened
    for (let i = 0; i < vc; i++) {
      const pn = TOY_PARTS[part[i]];
      if (pn === 'glow' || pn === 'glow2') colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = 1;
    }
    let screen = null;
    if (this.screen) {
      const g = this.screen.index ? this.screen : mergeVertices(this.screen);
      const sp = g.getAttribute('position'), sn = g.getAttribute('normal'), su = g.getAttribute('uv');
      screen = {
        positions: Array.from(sp.array), normals: Array.from(sn.array), uvs: Array.from(su.array),
        indices: Array.from(g.index.array),
      };
    }
    return { positions: pos, normals: nrm, colors, part, shade, joints, weights, indices: idx, screen, palette: this.palette, extras: this.extras, kind: this.kind };
  }
}

export { col };
