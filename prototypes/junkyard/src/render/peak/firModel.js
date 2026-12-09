// PEAK PARK AAA look, WP7 (PLAN_REV2.md R2.5): the generated fir (Tripo image-to-3D, tools/peakpark/assets/glb2bin.mjs) for WP5b's trees.
//
//   const fir = await loadGenFir({ tier });   // { lod0, lod1, map } or null when the binary is missing / broken
//   lod0, lod1: THREE.BufferGeometry, non-indexed, attributes position (base at y = 0, height 1 m, centred in x/z), normal, uv; 598 / 90 triangles
//   map: THREE.Texture (sRGB base colour, one 1024^2 atlas shared by both LODs; `_md` 512^2 on low/medium, R2.7), through loadPeakTexture: a
//        placeholder at once, KTX2 (ETC1S) or the PNG swapped in when it loads, so a material can be made before the image arrives
// Files: public/assets/peak/gen_fir.bin (format in glb2bin.mjs: 'GFIR', v1, quantised u16 positions / i8 normals / u16 uvs) and gen_fir[_md].{ktx2,png}.
// No GLTF loader is shipped. The geometry is the same object on every call (cached); scale and place it per instance.
import * as THREE from 'three';
import { loadPeakTexture } from './textures.js';

let pending = null;

/** Parse a gen_fir.bin ArrayBuffer -> [BufferGeometry per LOD]. Exported for tests and tools. */
export function parseGenFir(ab) {
  const dv = new DataView(ab);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'GFIR') throw new Error('gen_fir.bin: bad magic');
  const version = dv.getUint32(4, true), lods = dv.getUint32(8, true);
  if (version !== 1) throw new Error(`gen_fir.bin: version ${version}`);
  const mn = [0, 1, 2].map((i) => dv.getFloat32(12 + i * 4, true)), mx = [0, 1, 2].map((i) => dv.getFloat32(24 + i * 4, true));
  let o = 36;
  const out = [];
  for (let l = 0; l < lods; l++) {
    const n = dv.getUint32(o, true); o += 4;
    const p = new Float32Array(n * 3), nr = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++, o += 14) { // 14 bytes per vertex
      for (let c = 0; c < 3; c++) p[i * 3 + c] = mn[c] + (dv.getUint16(o + c * 2, true) / 65535) * (mx[c] - mn[c]);
      let x = dv.getInt8(o + 6) / 127, y = dv.getInt8(o + 7) / 127, z = dv.getInt8(o + 8) / 127;
      const len = Math.hypot(x, y, z) || 1; nr[i * 3] = x / len; nr[i * 3 + 1] = y / len; nr[i * 3 + 2] = z / len;
      uv[i * 2] = dv.getUint16(o + 10, true) / 65535; uv[i * 2 + 1] = dv.getUint16(o + 12, true) / 65535;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeBoundingBox(); g.computeBoundingSphere();
    g.name = `gen_fir_lod${l}`;
    out.push(g);
  }
  return out;
}

/** -> Promise<{ lod0, lod1, map } | null>. opts: { tier } (default: the page's tier), { url } (default assets/peak/gen_fir.bin). */
export function loadGenFir({ tier, url = 'assets/peak/gen_fir.bin' } = {}) {
  if (pending) return pending;
  const map = loadPeakTexture('gen_fir', { colour: true, repeat: false, md: true, tier, fallback: [70, 92, 80, 255] });
  pending = fetch(url)
    .then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.arrayBuffer(); })
    .then((ab) => { const [lod0, lod1] = parseGenFir(ab); return { lod0, lod1, map }; })
    .catch((e) => { console.warn('gen_fir:', e?.message || e); return null; });
  return pending;
}
