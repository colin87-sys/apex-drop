// Cut THREE LINES into two maps of their own (docs-plan/MAP_SPLIT_STREAMING.md 3.1): PEAK PARK (`peakpark`, the Peak Park line) and MAPLE & PETROV
// (`maplepetrov`, the other two). Reads the Three Lines data as the game builds it (JJ_MAP=threelines) and writes, per map, into
// src/park/layout/threelines/data/<map>/:
//   heightfield.b64.txt, diag.b64.txt  the composite's samples and per-cell diagonals cropped to the map's rectangle on the same grid (same encoding:
//                                      2-D predictor, zigzag, byte planes, deflate), so every height inside it reads the same
//   features.b64.txt                   the map's records; all three guide lines (the checks that keep one line's scenery off another line's guide read them
//                                      all, so no collider comes or goes); the map's spawns and lift gates; BOUNDS = the crop; ACTIVE = the map's lines;
//                                      GUIDANCE = Three Lines' route guidance (forest, rocks, maples, flags, arches, paint) kept for the map's lines, so
//                                      the decoration stands exactly where it stands on Three Lines
//   meshes.json                        the meshes the map's records use
//   dress.b64.txt                      the scene dressing of the map's lines (instances by the nearest guide; the hub's go to both maps); the mesh table
//                                      keeps its indices (a mesh no instance uses is stored empty), so the maple templates still point at their meshes
// and src/park/layout/threelines/data/split.meta.js (each map's heightfield frame, blob sizes, dressing counts, and the hashes of the source files: the
// test tests/mapSplit.test.mjs fails when Three Lines' data changed and this was not run again).
//   JJ_MAP=threelines node tools/threelines/split.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

if (process.env.JJ_MAP !== 'threelines') { console.error('run with JJ_MAP=threelines'); process.exit(1); }
const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, '../../src/park/layout/threelines/data');
const L = await import('../../src/park/layout/threelines/index.js');
const { HF } = await import('../../src/park/layout/threelines/data/heightfield.js');
const H = await import('../../src/park/heightfield.js');
const FR = await import('../../src/park/layout/threelines/data/features.real.js');
const { MESHES } = await import('../../src/park/layout/threelines/data/meshes.js');
const { META: DMETA } = await import('../../src/park/layout/threelines/data/dress.meta.js');
const { inflateZlib } = await import('../../src/park/inflate.js');
const { SOURCES, sourceHashes } = await import('./splitSources.mjs');

/** The maps: their lines and their ground (map x0, z0, x1, z1; snapped outward to the sample grid). */
export const VARIANTS = {
  peakpark: { lines: ['peak'], rect: [-1562, -1372, 300, 120] },
  maplepetrov: { lines: ['maple', 'petrov'], rect: [-250, -150, 549, 567] },
};

// ---- the owner line of a point: the hub inside 60 m, else the line whose final guide is nearest (all three) ----
const GUIDE = Object.entries(L.LINES).filter(([k]) => k !== 'main').map(([k, pts]) => [k, pts.filter((_, i) => i % 2 === 0)]);
function ownerOf(px, pz) {
  if (Math.hypot(px, pz) < 60) return 'hub';
  let best = null, bd = Infinity;
  for (const [k, pts] of GUIDE) for (const p of pts) { const d = (p[0] - px) ** 2 + (p[1] - pz) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}
const keep = (lines, px, pz) => { const o = ownerOf(px, pz); return o === 'hub' || lines.includes(o); };

// ---- heightfield and diagonal crop ----
const S = H.samples();
const diag = (() => { const z = Buffer.from(fs.readFileSync(path.join(DATA, 'diag.b64.txt'), 'utf8'), 'base64'); return inflateZlib(new Uint8Array(z), HF.nx * HF.nz); })();
function encodeSamples(out, nx, nz) {
  const n = nx * nz, planes = Buffer.alloc(n * 2);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    let pred = 0;
    if (i > 0) pred += out[k - 1];
    if (j > 0) pred += out[k - nx];
    if (i > 0 && j > 0) pred -= out[k - nx - 1];
    let r = (out[k] - pred) & 0xFFFF; if (r >= 0x8000) r -= 0x10000; // the residual in -32768..32767 (the decoder adds mod 2^16)
    const zz = ((r << 1) ^ (r >> 31)) & 0xFFFF;
    planes[k] = zz & 0xFF; planes[n + k] = zz >>> 8;
  }
  return zlib.deflateSync(planes, { level: 9 }).toString('base64');
}
function crop([x0, z0, x1, z1]) {
  const i0 = Math.max(0, Math.floor((x0 - HF.x0) / HF.spacing)), j0 = Math.max(0, Math.floor((z0 - HF.z0) / HF.spacing));
  const i1 = Math.min(HF.nx - 1, Math.ceil((x1 - HF.x0) / HF.spacing)), j1 = Math.min(HF.nz - 1, Math.ceil((z1 - HF.z0) / HF.spacing));
  const nx = i1 - i0 + 1, nz = j1 - j0 + 1, s = new Uint16Array(nx * nz), d = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { s[j * nx + i] = S[(j + j0) * HF.nx + i + i0]; d[j * nx + i] = diag[(j + j0) * HF.nx + i + i0]; }
  const sha = crypto.createHash('sha256').update(Buffer.from(s.buffer)).digest('hex');
  // (the frame stays the whole map's: heightfield.js finds the cell in the whole grid and shifts the index by `crop`, so heights read the same to the bit)
  const hf = { ...HF, nx, nz, sha256: sha, diag_sha256: crypto.createHash('sha256').update(d).digest('hex'), crop: [i0, j0] };
  return { hf, b64: encodeSamples(s, nx, nz), diag: zlib.deflateSync(Buffer.from(d), { level: 9 }).toString('base64') };
}

// ---- dressing: decode the raw binary, keep the instances of the map's lines ----
const dressRaw = (() => { const z = Buffer.from(fs.readFileSync(path.join(DATA, 'dress.b64.txt'), 'utf8'), 'base64'); return Buffer.from(inflateZlib(new Uint8Array(z), DMETA.raw)); })();
function readDress() {
  const b = dressRaw, dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 0; const nm = dv.getUint32(0, true), ni = dv.getUint32(4, true), np = dv.getUint32(8, true); p = 12;
  const palette = b.subarray(p, p + np * 3); p += np * 3; p = (p + 3) & ~3;
  const meshes = [];
  for (let i = 0; i < nm; i++) {
    const nv = dv.getUint32(p, true), nf = dv.getUint32(p + 4, true), big = dv.getUint32(p + 8, true), s = p; p += 12;
    const v = new Float32Array(b.buffer.slice(b.byteOffset + p, b.byteOffset + p + nv * 12)); p += nv * 12 + nf * 3 * (big ? 4 : 2); p = (p + 3) & ~3;
    const f = big ? new Uint32Array(b.buffer.slice(b.byteOffset + s + 12 + nv * 12, b.byteOffset + s + 12 + nv * 12 + nf * 12)) : new Uint16Array(b.buffer.slice(b.byteOffset + s + 12 + nv * 12, b.byteOffset + s + 12 + nv * 12 + nf * 6));
    meshes.push({ bytes: b.subarray(s, p), v, f });
  }
  const inst = [];
  for (let i = 0; i < ni; i++) { inst.push({ bytes: b.subarray(p, p + 56), mesh: dv.getUint32(p, true), m: new Float32Array(b.buffer.slice(b.byteOffset + p + 8, b.byteOffset + p + 56)) }); p += 56; }
  return { nm, np, palette, meshes, inst };
}
const DR = readDress();
/** The plan centre (map x, z) of an instance: its mesh's vertices through its matrix (as render/props/threelines.js places it). */
function instCentre(it) {
  const { v, f } = DR.meshes[it.mesh], m = it.m; let cx = 0, cz = 0;
  for (let i = 0; i < f.length; i++) { const j = f[i] * 3; cx += m[0] * v[j] + m[1] * v[j + 1] + m[2] * v[j + 2] + m[3]; cz += m[8] * v[j] + m[9] * v[j + 1] + m[10] * v[j + 2] + m[11]; }
  return [cx / f.length, cz / f.length];
}
const TEMPLATE_MESHES = new Set(Object.values(DMETA.templates).flatMap((t) => [...t.parts, ...(t.lo || [])].map((q) => q[0])));
function writeDress(lines) {
  const kept = DR.inst.filter((it) => { const [x, z] = instCentre(it); return keep(lines, x, z); });
  const used = new Set([...kept.map((it) => it.mesh), ...TEMPLATE_MESHES]);
  const parts = [], head = Buffer.alloc(12);
  head.writeUInt32LE(DR.nm, 0); head.writeUInt32LE(kept.length, 4); head.writeUInt32LE(DR.np, 8);
  parts.push(head, Buffer.from(DR.palette));
  let len = 12 + DR.palette.length; const pad = () => { const q = ((len + 3) & ~3) - len; if (q) { parts.push(Buffer.alloc(q)); len += q; } };
  pad();
  let tris = 0;
  for (let i = 0; i < DR.nm; i++) {
    const b = used.has(i) ? DR.meshes[i].bytes : Buffer.alloc(12); // (an unused mesh: nv 0, nf 0, big 0)
    parts.push(b); len += b.length; pad();
  }
  for (const it of kept) { parts.push(it.bytes); len += 56; tris += DR.meshes[it.mesh].f.length / 3; }
  const raw = Buffer.concat(parts), z = zlib.deflateSync(raw, { level: 9 });
  return { b64: z.toString('base64'), meta: { ...DMETA, raw: raw.length, deflated: z.length, instances: kept.length, lines: Object.fromEntries(Object.entries(DMETA.lines).filter(([k]) => lines.some((l) => k.startsWith(l)))), tris } };
}

// ---- features: the map's records, all guides, its spawns and gates, the kept guidance ----
function guidanceFor(lines) {
  const G = L.GUIDANCE, byLine = (a) => a.filter((q) => lines.includes(q.line)), byPos = (a) => a.filter((q) => keep(lines, q.px, q.pz));
  // the hub sign over the hub start: MAPLE & PETROV keeps it (its two panels, centred in the sign's whole width: its posts stand where they stand); PEAK
  // PARK starts on its own line's start under its exit arch and has no hub start, so no sign
  const sign = G.HUB_SIGN && lines.length > 1 ? { ...G.HUB_SIGN, slots: G.HUB_SIGN.panels.length, panels: byLine(G.HUB_SIGN.panels) } : null;
  return { HUB_SIGN: sign, EXIT_ARCHES: byLine(G.EXIT_ARCHES), FINISH_ARCHES: byLine(G.FINISH_ARCHES), PAINT: byLine(G.PAINT), ROUTE_FLAGS: byLine(G.ROUTE_FLAGS), FOREST: byPos(G.FOREST), ROCKS: byPos(G.ROCKS), MAPLES: byPos(G.MAPLES), KICK_FEEDS: byLine(G.KICK_FEEDS) };
}
const usedMeshes = (recs) => new Set(recs.flatMap((r) => r.parts.map((p) => p.mesh).filter(Boolean)));

const meta = { sources: sourceHashes(), maps: {} };
for (const [id, V] of Object.entries(VARIANTS)) {
  const dir = path.join(DATA, id);
  fs.mkdirSync(dir, { recursive: true });
  const c = crop(V.rect);
  fs.writeFileSync(path.join(dir, 'heightfield.b64.txt'), c.b64);
  fs.writeFileSync(path.join(dir, 'diag.b64.txt'), c.diag);
  const recs = FR.RECORDS.filter((r) => V.lines.includes(r.line));
  const hf = c.hf, bounds = [hf.x0 + hf.crop[0] * hf.spacing, hf.z0 + hf.crop[1] * hf.spacing, hf.x0 + (hf.crop[0] + hf.nx - 1) * hf.spacing, hf.z0 + (hf.crop[1] + hf.nz - 1) * hf.spacing];
  const F = { RECORDS: recs, FRAME: FR.FRAME, LINES: FR.LINES, SPAWNS: FR.SPAWNS.filter((s) => V.lines.includes(s.line)), LIFT_GATES: FR.LIFT_GATES.filter((g) => V.lines.includes(g.line)), PAD_R: FR.PAD_R, BLOCKS: FR.BLOCKS, BOUNDS: bounds, ACTIVE: V.lines, GUIDANCE: guidanceFor(V.lines) };
  const fjson = Buffer.from(JSON.stringify(F));
  fs.writeFileSync(path.join(dir, 'features.b64.txt'), zlib.deflateSync(fjson, { level: 9 }).toString('base64'));
  const um = usedMeshes(recs);
  fs.writeFileSync(path.join(dir, 'meshes.json'), JSON.stringify(Object.fromEntries(Object.entries(MESHES).filter(([k]) => um.has(k)))));
  const d = writeDress(V.lines);
  fs.writeFileSync(path.join(dir, 'dress.b64.txt'), d.b64);
  meta.maps[id] = { lines: V.lines, HF: hf, features: fjson.length, dress: d.meta };
  console.log(id, `ground ${hf.nx} x ${hf.nz}`, `records ${recs.length}`, `meshes ${um.size}`, `dress ${d.meta.instances} instances ${d.meta.tris} tris`, `forest ${F.GUIDANCE.FOREST.length}`);
}
fs.writeFileSync(path.join(DATA, 'split.meta.js'), `// GENERATED by tools/threelines/split.mjs: the data of PEAK PARK and MAPLE & PETROV, cut from THREE LINES (docs-plan/MAP_SPLIT_STREAMING.md). Do not edit.\nexport const SPLIT = ${JSON.stringify(meta)};\n`);
void SOURCES;
