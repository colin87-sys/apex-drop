// GENERATED data reader for tools/threelines/dress_pack.py: the real scene dressing beside the three lines (trees, fences, buildings, lift, flags), read
// from the game's scene bundles (tools/threelines/scene_dress.py), moved by each line's block into the map frame. Render only. dress.b64.txt is one
// deflated binary: header (meshes, instances, palette), palette (rgb), meshes (float32 xyz, uint16/uint32 faces), instances (mesh, colour, 3x4 matrix).
import '../../../realmap.js';
import { inflateZlib } from '../../../inflate.js';
import '../../../blobsReady.js';
import { blob } from '../../../blob.js';
import { META as FULL_META } from './dress.meta.js';
import { SPLIT_MAP } from './split.js';

// a cut map (data/split.js) reads its own dressing file, with its own sizes
const META = SPLIT_MAP ? SPLIT_MAP.dress : FULL_META;

let cache = null;
/** { meshes: [{ v: Float32Array, f: Uint16Array|Uint32Array }], inst: [{ mesh, colour: [r, g, b] 0..1, m: Float32Array(12) row-major 3x4 }], palette } */
export function dressData() {
  if (cache) return cache;
  const Z = blob('tl.dress', new URL('./dress.b64.txt', import.meta.url));
  const bin = atob(Z), zz = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) zz[i] = bin.charCodeAt(i);
  const raw = inflateZlib(zz, META.raw), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), dv = new DataView(buf);
  let p = 0;
  const nm = dv.getUint32(p, true), ni = dv.getUint32(p + 4, true), np = dv.getUint32(p + 8, true); p += 12;
  const pal = []; for (let i = 0; i < np; i++) { pal.push([raw[p] / 255, raw[p + 1] / 255, raw[p + 2] / 255]); p += 3; }
  p = (p + 3) & ~3;
  const meshes = [];
  for (let i = 0; i < nm; i++) {
    const nv = dv.getUint32(p, true), nf = dv.getUint32(p + 4, true), big = dv.getUint32(p + 8, true); p += 12;
    const v = new Float32Array(buf, p, nv * 3); p += nv * 12;
    const f = big ? new Uint32Array(buf, p, nf * 3) : new Uint16Array(buf, p, nf * 3); p += nf * 3 * (big ? 4 : 2);
    p = (p + 3) & ~3;
    meshes.push({ v, f });
  }
  const inst = [];
  for (let i = 0; i < ni; i++) { const mesh = dv.getUint32(p, true), ci = dv.getUint16(p + 4, true); p += 8; inst.push({ mesh, colour: pal[ci], m: new Float32Array(buf, p, 12) }); p += 48; }
  return (cache = { meshes, inst, palette: pal });
}
export const DRESS_META = META;
