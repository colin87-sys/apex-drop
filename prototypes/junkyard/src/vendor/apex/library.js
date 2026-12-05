// Vendored copy for the Junkyard Jam prototype.
// Source: src/render/anim/library.js at commit 17a7216 (apex-drop). Copied, not imported; edits here never flow back.
// APEX DROP — clip library: loads the packed per-vehicle clip packs (tools/anim/pack-clips.mjs) and samples
// clips into Poses (rider animation plan, section 5.2). Packs load per vehicle on first use.
import { layoutFor } from './pose.js';

export const ANIM_BASE_PATH = './assets/anim/';
const _packs = new Map();

/** Decode a pack (index JSON + Int16 data) into clips with Float32 frames in the vehicle's layout. */
export function decodePack(index, int16) {
  const L = layoutFor(index.vehicle);
  const bi = index.bones.map((b) => L.index[b]);
  const ti = index.troots.map((b) => L.tindex[b]);
  const clips = new Map();
  const qs = 1 / 32767, ps = 1 / index.posScale;
  for (const c of index.clips) {
    const F = c.frames;
    const q = new Float32Array(F * L.nb * 4);
    const t = new Float32Array(F * L.nt * 3);
    // identity defaults for channels a pack doesn't carry
    for (let f = 0; f < F; f++) for (let b = 0; b < L.nb; b++) q[(f * L.nb + b) * 4 + 3] = 1;
    let o = c.offset;
    c.rot.forEach((n, k) => {
      const b = bi[k];
      for (let f = 0; f < F; f++) {
        const src = o + (n === 1 ? 0 : f * 4);
        const dst = (f * L.nb + b) * 4;
        let x = int16[src] * qs, y = int16[src + 1] * qs, z = int16[src + 2] * qs, w = int16[src + 3] * qs;
        const l = 1 / (Math.hypot(x, y, z, w) || 1);
        q[dst] = x * l; q[dst + 1] = y * l; q[dst + 2] = z * l; q[dst + 3] = w * l;
      }
      o += n * 4;
    });
    c.pos.forEach((n, k) => {
      const b = ti[k];
      for (let f = 0; f < F; f++) {
        const src = o + (n === 1 ? 0 : f * 3);
        const dst = (f * L.nt + b) * 3;
        t[dst] = int16[src] * ps; t[dst + 1] = int16[src + 1] * ps; t[dst + 2] = int16[src + 2] * ps;
      }
      o += n * 3;
    });
    clips.set(c.name, { ...c, fps: index.fps, layout: L, q, t });
  }
  return { index, layout: L, clips };
}

/** Load a pack by name ('board', 'ski', 'bike', 'wing', 'char', 'react'). Cached; resolves to the decoded pack. */
export function loadPack(name, base = ANIM_BASE_PATH) {
  if (_packs.has(name)) return _packs.get(name);
  const p = Promise.all([
    fetch(`${base}anim_${name}.json`).then((r) => { if (!r.ok) throw new Error(`anim pack ${name}: ${r.status}`); return r.json(); }),
    fetch(`${base}anim_${name}.bin`).then((r) => { if (!r.ok) throw new Error(`anim pack ${name}: ${r.status}`); return r.arrayBuffer(); }),
  ]).then(([index, buf]) => decodePack(index, new Int16Array(buf)))
    .catch((e) => { _packs.delete(name); throw e; });
  _packs.set(name, p);
  return p;
}

/** Synchronous access once loaded (null until then). */
const _ready = new Map();
export function packIfReady(name) {
  if (_ready.has(name)) return _ready.get(name);
  if (!_packs.has(name)) loadPack(name).then((pk) => _ready.set(name, pk)).catch(() => {});
  return null;
}
export function registerPack(name, pack) {
  _ready.set(name, pack);
  _packs.set(name, Promise.resolve(pack));
}

/**
 * Sample a clip at time t (seconds) into `out` (a Pose in the clip's layout, or a wider layout with the same
 * rider bones: only the clip's own channels are written). Loops wrap; one-shots clamp. Linear between frames.
 */
export function sampleClip(clip, t, out) {
  const F = clip.frames;
  const dur = clip.duration;
  let tt = t;
  if (clip.loop && dur > 0) tt = ((t % dur) + dur) % dur;
  else tt = Math.max(0, Math.min(dur, t));
  const x = F > 1 ? (tt / (dur || 1)) * (F - 1) : 0;
  const f0 = Math.min(F - 1, Math.floor(x));
  const f1 = Math.min(F - 1, f0 + 1);
  const k = x - f0;
  const L = clip.layout;
  const oq = out.q, ot = out.t, cq = clip.q, ct = clip.t;
  const same = out.L === L;
  for (let b = 0; b < L.nb; b++) {
    const dst = same ? b : out.L.index[L.bones[b]];
    if (dst === undefined) continue;
    const a = (f0 * L.nb + b) * 4, c = (f1 * L.nb + b) * 4, d = dst * 4;
    let x0 = cq[a], y0 = cq[a + 1], z0 = cq[a + 2], w0 = cq[a + 3];
    let x1 = cq[c], y1 = cq[c + 1], z1 = cq[c + 2], w1 = cq[c + 3];
    if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
    const qx = x0 + (x1 - x0) * k, qy = y0 + (y1 - y0) * k, qz = z0 + (z1 - z0) * k, qw = w0 + (w1 - w0) * k;
    const l = 1 / (Math.hypot(qx, qy, qz, qw) || 1);
    oq[d] = qx * l; oq[d + 1] = qy * l; oq[d + 2] = qz * l; oq[d + 3] = qw * l;
  }
  for (let b = 0; b < L.nt; b++) {
    const dst = same ? b : out.L.tindex[L.troots[b]];
    if (dst === undefined) continue;
    const a = (f0 * L.nt + b) * 3, c = (f1 * L.nt + b) * 3, d = dst * 3;
    ot[d] = ct[a] + (ct[c] - ct[a]) * k;
    ot[d + 1] = ct[a + 1] + (ct[c + 1] - ct[a + 1]) * k;
    ot[d + 2] = ct[a + 2] + (ct[c + 2] - ct[a + 2]) * k;
  }
  return out;
}
