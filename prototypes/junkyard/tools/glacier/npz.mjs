// A minimal numpy .npz reader (zip with stored or deflated .npy members; little-endian float32 / uint16 / uint32 arrays).
// The sidecar is data, not code: every offset and length is bounds-checked, nothing is evaluated.
import fs from 'node:fs';
import zlib from 'node:zlib';

export function readNpz(path) {
  const buf = fs.readFileSync(path), dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('npz: no end of central directory');
  const n = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const members = new Map();
  for (let k = 0; k < n; k++) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) throw new Error('npz: bad central directory');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = buf.toString('latin1', p + 46, p + 46 + nlen);
    members.set(name.replace(/\.npy$/, ''), { method, csize, usize, off });
    p += 46 + nlen + xlen + clen;
  }
  const cache = new Map();
  const get = (key) => {
    if (cache.has(key)) return cache.get(key);
    const m = members.get(key);
    if (!m) throw new Error('npz: no array ' + key);
    if (dv.getUint32(m.off, true) !== 0x04034b50) throw new Error('npz: bad local header');
    const start = m.off + 30 + dv.getUint16(m.off + 26, true) + dv.getUint16(m.off + 28, true);
    if (start + m.csize > buf.length) throw new Error('npz: member out of range');
    const raw = buf.subarray(start, start + m.csize);
    const data = m.method === 0 ? raw : m.method === 8 ? zlib.inflateRawSync(raw) : (() => { throw new Error('npz: method ' + m.method); })();
    if (data.length !== m.usize) throw new Error('npz: size mismatch ' + key);
    if (data[0] !== 0x93 || data.toString('latin1', 1, 6) !== 'NUMPY') throw new Error('npz: not an npy ' + key);
    const major = data[6], hlen = major === 1 ? data.readUInt16LE(8) : data.readUInt32LE(8), hs = major === 1 ? 10 : 12;
    const head = data.toString('latin1', hs, hs + hlen);
    const descr = /'descr':\s*'([^']+)'/.exec(head)?.[1], shape = /'shape':\s*\(([^)]*)\)/.exec(head)?.[1], fortran = /'fortran_order':\s*(True|False)/.exec(head)?.[1];
    if (fortran !== 'False') throw new Error('npz: fortran order ' + key);
    const dims = shape.split(',').map((s) => s.trim()).filter(Boolean).map(Number);
    const body = new Uint8Array(data.buffer.slice(data.byteOffset + hs + hlen, data.byteOffset + data.length)); // aligned copy
    const T = { '<f4': Float32Array, '<u2': Uint16Array, '<u4': Uint32Array }[descr];
    if (!T) throw new Error('npz: dtype ' + descr);
    const arr = new T(body.buffer);
    if (arr.length !== dims.reduce((a, b) => a * b, 1)) throw new Error('npz: shape mismatch ' + key);
    const out = { dims, data: arr };
    cache.set(key, out);
    return out;
  };
  return { keys: [...members.keys()], get };
}
