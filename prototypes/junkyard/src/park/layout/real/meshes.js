// A real map's meshes at runtime (shared by the Glacier and 540 INDY): decode a mesh of the map's data/meshes.js, and instance a record's parts into the map frame.
// makeMeshes({ MESHES, PATCHES }) binds one map's data; the active map's frame (heightfield.js: HF) is the one used.
// world = matrix x [v, 1] (row-major 4 x 4) in Float64, then to the map frame (heightfield.js: worldToMap, y - HF.y0), and only then Float32:
// world x is about 4,000 m (Float32 would resolve 0.5 mm), map coordinates are under 2,000 m (0.1 mm).
import { makePatch } from '../../heightPatch.js';
import { inflateZlib } from '../../inflate.js';
import { HF } from '../../heightfield.js';

const OX = HF.origin[0], OZ = HF.origin[1], UX = HF.u[0], UZ = HF.u[1], RX = HF.r[0], RZ = HF.r[1], Y0 = HF.meshY0 ?? HF.y0; // meshY0: Three Lines, whose samples are raised under BOTTOM (tools/threelines/peak_whole.py)
const bytes = (b64, n) => {
  const bin = atob(b64), z = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i);
  return new Uint8Array(inflateZlib(z, n)); // a fresh, aligned copy
};

export function makeMeshes({ MESHES, PATCHES }) {
  const cache = new Map();
  /** One mesh in its own local units: { v: Float32Array (nv x 3), f: Uint16Array | Uint32Array (nt x 3), nv, nt }. Decoded once. */
  function decodeMesh(key) {
    let m = cache.get(key);
    if (m) return m;
    const d = MESHES[key];
    if (!d) throw new Error('no mesh ' + key);
    const v = new Float32Array(bytes(d.v, d.nv * 12).buffer), fb = bytes(d.f, d.nt * 3 * (d.wide ? 4 : 2)).buffer;
    m = { v, f: d.wide ? new Uint32Array(fb) : new Uint16Array(fb), nv: d.nv, nt: d.nt };
    cache.set(key, m);
    return m;
  }


  /** The triangles of mesh `key` through `matrix` (16 numbers, row-major), in the map frame: Float32Array, 9 numbers per triangle. */
  function instanceTriangles(key, matrix, out = null, at = 0) {
    const m = decodeMesh(key), M = matrix;
    const px = new Float64Array(m.nv), py = new Float64Array(m.nv), pz = new Float64Array(m.nv);
    for (let i = 0; i < m.nv; i++) {
      const x = m.v[i * 3], y = m.v[i * 3 + 1], z = m.v[i * 3 + 2];
      const wx = M[0] * x + M[1] * y + M[2] * z + M[3], wy = M[4] * x + M[5] * y + M[6] * z + M[7], wz = M[8] * x + M[9] * y + M[10] * z + M[11];
      const dx = wx - OX, dz = wz - OZ;
      px[i] = dx * RX + dz * RZ; pz[i] = dx * UX + dz * UZ; py[i] = wy - Y0;
    }
    const tri = out || new Float32Array(m.nt * 9);
    for (let t = 0; t < m.nt; t++) {
      for (let k = 0; k < 3; k++) {
        const i = m.f[t * 3 + k], o = at + t * 9 + k * 3;
        tri[o] = px[i]; tri[o + 1] = py[i]; tri[o + 2] = pz[i];
      }
    }
    return tri;
  }

  /** The mesh parts of a record that are snow (role 'collider'), as one Float32Array of map-frame triangles (or the roles asked). */
  function recordTriangles(rec, roles = ['collider']) {
    const parts = (rec.mesh_parts || []).filter((p) => roles.includes(p.role));
    let n = 0;
    for (const p of parts) n += MESHES[p.mesh].nt;
    const tri = new Float32Array(n * 9);
    let at = 0;
    for (const p of parts) { instanceTriangles(p.mesh, p.matrix, tri, at); at += MESHES[p.mesh].nt * 9; }
    return tri;
  }

  const pcache = new Map();
  /** A timber pad's height patch (E2) in the map frame. The spec's field: cell (i, j) centre at s = origin_s + (i + 0.5) ds along forward_xz and t = origin_t
   *  + (j + 0.5) dt to the LEFT (world left = (-fz, fx)), world (x, z) = centre_xz + s f + t left. The forward and left vectors are carried through the
   *  world-to-map frame, so the patch keeps the spec's own orientation whichever way the frame turns (u = -t when the engine's u points right). */
  function patchSurfaceOf(id) {
    let o = pcache.get(id);
    if (o) return o;
    const d = PATCHES[id];
    if (!d) throw new Error('no patch ' + id);
    const w = bytes(d.y, d.ns * d.nt * 4), y = new Float32Array(w.buffer);
    const [fx, fz] = d.forward_xz, lxw = -fz, lzw = fx;
    const mapY = new Float32Array(y.length);
    for (let i = 0; i < y.length; i++) mapY[i] = y[i] - Y0; // NaN stays NaN
    const cx = d.centre_xz[0] - OX, cz = d.centre_xz[1] - OZ;
    o = makePatch({
      id, ox: cx * RX + cz * RZ, oz: cx * UX + cz * UZ,
      fx: fx * RX + fz * RZ, fz: fx * UX + fz * UZ, lx: lxw * RX + lzw * RZ, lz: lxw * UX + lzw * UZ,
      s0: d.origin_s, t0: d.origin_t, ds: d.ds, dt: d.dt, ns: d.ns, nt: d.nt, y: mapY,
    });
    pcache.set(id, o);
    return o;
  }

  /** A mesh through `matrix` as vertices in the map frame (Float64 [[x, y, z]]) and its index list: for hulls and oriented solids (E4). */
  function instanceMesh(key, matrix) {
    const m = decodeMesh(key), M = matrix, verts = new Array(m.nv);
    for (let i = 0; i < m.nv; i++) {
      const x = m.v[i * 3], y = m.v[i * 3 + 1], z = m.v[i * 3 + 2];
      const wx = M[0] * x + M[1] * y + M[2] * z + M[3], wy = M[4] * x + M[5] * y + M[6] * z + M[7], wz = M[8] * x + M[9] * y + M[10] * z + M[11];
      const dx = wx - OX, dz = wz - OZ;
      verts[i] = [dx * RX + dz * RZ, wy - Y0, dx * UX + dz * UZ];
    }
    return { verts, idx: m.f, nt: m.nt };
  }
  return { decodeMesh, instanceTriangles, recordTriangles, patchSurfaceOf, instanceMesh };
}
