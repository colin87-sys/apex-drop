// Vendored copy for the Junkyard Jam prototype.
// Source: src/render/anim/pose.js at commit 17a7216 (apex-drop). Copied, not imported; edits here never flow back.
// APEX DROP — runtime poses (rider animation plan, section 5.2). No three.js dependency: plain typed arrays so
// the animator runs in Node tests too.
//
// A Pose holds, for one vehicle's layout: a local quaternion (x, y, z, w) per bone (the 19 toy bones, then the
// vehicle's bones) and a translation per translating bone ('root', then the vehicle roots). Blends are nlerp
// with hemisphere correction; mirror swaps L/R bones and reflects across the body-space X = 0 plane
// (q -> (x, -y, -z, w), p -> (-x, y, z)), which turns a regular snowboard stance into goofy.
import { TOY_BONES } from './rig.js';
import { VEHICLE_RIGS } from './vehicleRigs.js';

const _layouts = new Map();

/** Channel layout for a vehicle: bone and translation names, indices and the L/R mirror map. */
export function layoutFor(vehicle) {
  if (_layouts.has(vehicle)) return _layouts.get(vehicle);
  const rig = VEHICLE_RIGS[vehicle];
  const bones = [...TOY_BONES, ...rig.bones.map((b) => b.name)];
  const troots = ['root', ...rig.roots];
  const swap = (n) => (/[LR]$/.test(n) && n !== 'root' ? n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L') : n);
  const L = {
    vehicle, bones, troots,
    nb: bones.length, nt: troots.length,
    index: Object.fromEntries(bones.map((b, i) => [b, i])),
    tindex: Object.fromEntries(troots.map((b, i) => [b, i])),
    mirrorB: Int16Array.from(bones.map((b) => bones.indexOf(swap(b)))),
    mirrorT: Int16Array.from(troots.map((b) => troots.indexOf(swap(b)))),
  };
  _layouts.set(vehicle, L);
  return L;
}

export class Pose {
  constructor(layout) {
    this.L = layout;
    this.q = new Float32Array(layout.nb * 4);
    this.t = new Float32Array(layout.nt * 3);
    this.identity();
  }

  identity() {
    this.q.fill(0);
    for (let i = 3; i < this.q.length; i += 4) this.q[i] = 1;
    this.t.fill(0);
    return this;
  }

  copy(p) {
    this.q.set(p.q);
    this.t.set(p.t);
    return this;
  }

  /** this = nlerp(this, p, w) per bone (w = 0 keeps this, 1 takes p); mask: optional Uint8Array per bone. */
  blend(p, w, mask = null) {
    if (w <= 0) return this;
    const a = this.q, b = p.q;
    for (let i = 0, n = this.L.nb; i < n; i++) {
      const ww = mask ? w * mask[i] / 255 : w;
      if (ww <= 0) continue;
      const o = i * 4;
      const s = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3] < 0 ? -ww : ww;
      const k = 1 - ww;
      const x = a[o] * k + b[o] * s, y = a[o + 1] * k + b[o + 1] * s, z = a[o + 2] * k + b[o + 2] * s, ww2 = a[o + 3] * k + b[o + 3] * s;
      const l = 1 / (Math.hypot(x, y, z, ww2) || 1);
      a[o] = x * l; a[o + 1] = y * l; a[o + 2] = z * l; a[o + 3] = ww2 * l;
    }
    const ta = this.t, tb = p.t;
    const wt = mask ? w * mask[0] / 255 : w; // translations follow the root's mask weight
    if (wt > 0) for (let i = 0; i < ta.length; i++) ta[i] += (tb[i] - ta[i]) * wt;
    return this;
  }

  /** Mirror in place (regular <-> goofy, switch riding). */
  mirror() {
    const L = this.L;
    const q = this.q, t = this.t;
    const tmp = _mirrorTmp(L);
    tmp.q.set(q); tmp.t.set(t);
    for (let i = 0; i < L.nb; i++) {
      const j = L.mirrorB[i] * 4, o = i * 4;
      q[o] = tmp.q[j]; q[o + 1] = -tmp.q[j + 1]; q[o + 2] = -tmp.q[j + 2]; q[o + 3] = tmp.q[j + 3];
    }
    for (let i = 0; i < L.nt; i++) {
      const j = L.mirrorT[i] * 3, o = i * 3;
      t[o] = -tmp.t[j]; t[o + 1] = tmp.t[j + 1]; t[o + 2] = tmp.t[j + 2];
    }
    return this;
  }

  getQ(bone, out = [0, 0, 0, 1]) {
    const o = this.L.index[bone] * 4;
    out[0] = this.q[o]; out[1] = this.q[o + 1]; out[2] = this.q[o + 2]; out[3] = this.q[o + 3];
    return out;
  }

  setQ(bone, x, y, z, w) {
    const o = this.L.index[bone] * 4;
    this.q[o] = x; this.q[o + 1] = y; this.q[o + 2] = z; this.q[o + 3] = w;
  }
}

const _mt = new Map();
function _mirrorTmp(L) {
  if (!_mt.has(L)) _mt.set(L, { q: new Float32Array(L.nb * 4), t: new Float32Array(L.nt * 3) });
  return _mt.get(L);
}

/** Per-bone mask weights (0..255) for a named mask. */
const _masks = new Map();
export function maskFor(layout, name) {
  const key = `${layout.vehicle}:${name}`;
  if (_masks.has(key)) return _masks.get(key);
  let m = null;
  if (name && name !== 'full') {
    m = new Uint8Array(layout.nb);
    const upper = new Set(['torso', 'chest', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'acc0']);
    const arms = new Set(['armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR']);
    layout.bones.forEach((b, i) => {
      if (name === 'upper') m[i] = upper.has(b) ? (b === 'torso' ? 128 : 255) : 0;
      else if (name === 'arms') m[i] = arms.has(b) ? 255 : 0;
      else if (name === 'head') m[i] = b === 'head' ? 255 : 0;
      else if (name === 'lower') m[i] = upper.has(b) ? 0 : 255;
    });
  }
  _masks.set(key, m);
  return m;
}
