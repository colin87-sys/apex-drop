// Scenery streaming (docs-plan/MAP_SPLIT_STREAMING.md 3.2). A map's scenery is kept as recipes, one per 160 m cell: the steps that add its parts to a
// PropBuilder (render/props/builder.js), cheap to keep. A cell's meshes are built from its recipe when the rider comes near and thrown away when the
// rider is far, so only the scenery around the rider is on the GPU, and none of it twice: the JavaScript copy of each mesh is dropped once uploaded.
//
//   - the merged mesh: built within LOAD m of the lead point (the rider 2 s ahead), dropped past UNLOAD m. It is drawn to LIGHT.PROPS_FAR (320 m)
//     from the camera, as before, so a cell is ready 120 m before it shows.
//   - the ink hull (the outline): built within INK_LOAD m, dropped past INK_UNLOAD m. It fades to nothing by LIGHT.OUTLINE_FADE_END (70 m).
//   - building is a job sliced into steps (one recipe step, one copy, a few thousand vertices of the outline pass), run for at most BUDGET_MS a frame
//     (BUDGET_MS_ROOM when the last frame had room), nearest cell first; a cell's mesh is cut into pieces of at most PIECE_VERTS vertices, and at
//     most one new piece is shown a frame (its upload).
//   - the result is the mesh the old path built (PropBuilder.build: mergeGeometries, addOutlineNormals over the cell's whole ink set), vertex for vertex.
//   - PEAK PARK AAA (peak/propsShading.js peakStreamOpts; PLAN.md 3.3): opts.ink false builds no ink hull at all; opts.compact stores the merge in
//     compact buffers: Int8 normalised normals, Uint8 normalised colour and junk, `move` left out when it is all zero (the material's default is 0):
//     24 bytes a vertex in place of 56 (the small attributes padded to 4 lanes). Off (every other map) the buffers are the old ones, byte for byte.
//
//   const s = createPropStream({ scene, recipes, junkMat, inkMat, castLayer })   // recipes: Map key -> { x0, z0, size, ops: [(pb) => ...] }
//   s.prebuild(px, pz)               // behind the loading screen: everything the start needs, now
//   s.update(camera, focus, dtMs)    // every frame
//   s.stats                          // { cells, main, ink, pieces, building, built, dropped, sliceMax, mb }
import * as THREE from 'three';
import { PropBuilder } from './props/builder.js';
import { LIGHT } from '../config.js';

export const STREAM = {
  LOAD: 440, UNLOAD: 560, INK_LOAD: 150, INK_UNLOAD: 250,
  LEAD_S: 2, LEAD_MAX: 80, // the lead point: the rider's travel this many seconds ahead, at most this far
  MARGIN: 24, // a cell's parts may stand this far outside its square (a centroid picks the cell)
  BUDGET_MS: 3, BUDGET_MS_ROOM: 5, ROOM_MS: 12,
  PIECE_VERTS: 120000,
};
const ATTRS = ['position', 'normal', 'color', 'junk', 'move'];

function freeArray() { this.array = null; }

/** Outline normals (outline.js addOutlineNormals) over a list of geometries taken as one: normals summed over coincident positions (to the mm), in the
 *  same order, with an integer hash in place of string keys. A generator: yields every few thousand vertices. Returns a Float32Array of all of them. */
function* outlineNormals(parts) {
  let n = 0; for (const g of parts) n += g.getAttribute('position').count;
  let cap = 1; while (cap < n * 2) cap <<= 1;
  const keys = new Int32Array(cap * 3), slot = new Int32Array(cap).fill(-1), ids = new Int32Array(n), acc = new Float64Array(n * 3);
  let next = 0, v = 0;
  for (const g of parts) {
    const p = g.getAttribute('position').array, q = g.getAttribute('normal').array, c = p.length / 3;
    for (let i = 0; i < c; i++, v++) {
      const x = Math.round(p[i * 3] * 1000), y = Math.round(p[i * 3 + 1] * 1000), z = Math.round(p[i * 3 + 2] * 1000);
      let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (cap - 1), id;
      for (;;) {
        const s = slot[h];
        if (s < 0) { id = next++; slot[h] = id; keys[h * 3] = x; keys[h * 3 + 1] = y; keys[h * 3 + 2] = z; break; }
        if (keys[h * 3] === x && keys[h * 3 + 1] === y && keys[h * 3 + 2] === z) { id = s; break; }
        h = (h + 1) & (cap - 1);
      }
      ids[v] = id;
      acc[id * 3] += q[i * 3]; acc[id * 3 + 1] += q[i * 3 + 1]; acc[id * 3 + 2] += q[i * 3 + 2];
      if ((v & 8191) === 8191) yield;
    }
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const id = ids[i], x = acc[id * 3], y = acc[id * 3 + 1], z = acc[id * 3 + 2], l = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
    if ((i & 16383) === 16383) yield;
  }
  return out;
}

/** The parts cut into pieces of at most `max` vertices (a part never split), in order: [[part, ...], ...]. */
function pieces(parts, max) {
  const out = []; let cur = [], nv = 0;
  for (const g of parts) {
    const c = g.getAttribute('position').count;
    if (cur.length && nv + c > max) { out.push(cur); cur = []; nv = 0; }
    cur.push(g); nv += c;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** The compact copy of one attribute's values into `dst` (4 lanes an item, the 4th 0: Metal / ANGLE want 4-byte strides, a 3-byte one is converted on the CPU)
 *  from item `at`: normals to Int8 (x 127), colour and junk to Uint8 (x 255), clamped. */
const COMPACT = { normal: [Int8Array, 127, -127], color: [Uint8Array, 255, 0], junk: [Uint8Array, 255, 0] };
function packInto(dst, src, at, k, size) {
  const [, s, lo] = COMPACT[k], hi = s, n = src.length / size;
  for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) { const v = Math.round(src[i * size + c] * s); dst[(at + i) * 4 + c] = v < lo ? lo : v > hi ? hi : v; }
}

/** One piece's geometry: the parts' attributes copied end to end (mergeGeometries for non-indexed parts); `extra`: [name, Float32Array, itemSize, offset].
 *  compact: the PLAN 3.3 layout (above). */
function* merge(list, extra, compact = false) {
  let n = 0; for (const g of list) n += g.getAttribute('position').count;
  const geo = new THREE.BufferGeometry(), arrays = {};
  const packed = (k) => compact && COMPACT[k];
  for (const k of ATTRS) { const s = list[0].getAttribute(k).itemSize; arrays[k] = packed(k) ? new COMPACT[k][0](n * 4) : new Float32Array(n * s); }
  let o = 0, moving = false;
  for (const g of list) {
    for (const k of ATTRS) {
      const a = g.getAttribute(k);
      if (packed(k)) packInto(arrays[k], a.array, o, k, a.itemSize);
      else arrays[k].set(a.array, o * a.itemSize);
      if (compact && k === 'move' && !moving) for (let i = 0; i < a.array.length; i++) if (a.array[i] !== 0) { moving = true; break; }
    }
    o += g.getAttribute('position').count;
    yield;
  }
  for (const k of ATTRS) {
    if (compact && k === 'move' && !moving) continue;
    const size = list[0].getAttribute(k).itemSize;
    // (packed: an item of `size` lanes on a 4-byte stride, so `color` stays a vec3 and no program variant is added)
    geo.setAttribute(k, packed(k) ? new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(arrays[k], 4), size, 0, true) : new THREE.BufferAttribute(arrays[k], size));
  }
  if (extra) geo.setAttribute(extra[0], new THREE.BufferAttribute(extra[1].subarray(extra[3] * 3, (extra[3] + n) * 3), extra[2]));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

/** `upload(geometry)`: puts a geometry on the GPU now (lookScene: one draw into a 1 x 1 target), so its JavaScript copy goes at once, not when it is
 *  first drawn (a cell is built up to 120 m before it shows, an outline 80 m). Without it (tests) the copies stay. */
export function createPropStream({ scene, recipes, junkMat, inkMat, castLayer, upload = null, opts = {} }) {
  const S = { ...STREAM, ...opts };
  const cells = [...recipes.entries()].map(([key, r]) => ({ key, ...r, main: null, ink: null, job: null }));
  const shown = []; // [{ cell, kind, mesh }] built, waiting to be shown (one a frame)
  const stats = { cells: cells.length, main: 0, ink: 0, pieces: 0, building: null, built: 0, dropped: 0, sliceMax: 0, mb: 0 };
  let lead = null, last = null;

  const distTo = (c, x, z) => {
    const x0 = c.x0 - S.MARGIN, z0 = c.z0 - S.MARGIN, x1 = c.x0 + c.size + S.MARGIN, z1 = c.z0 + c.size + S.MARGIN;
    return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  };

  function* job(c, wantMain, wantInk) {
    const pb = new PropBuilder();
    for (const op of c.ops) { op(pb); yield; }
    const made = { main: wantMain ? [] : null, ink: wantInk && pb.inkParts.length ? [] : null };
    if (made.main) for (const list of pieces(pb.parts, S.PIECE_VERTS)) made.main.push(yield* merge(list, null, !!S.compact));
    if (made.ink) {
      const on = yield* outlineNormals(pb.inkParts);
      let at = 0;
      for (const list of pieces(pb.inkParts, S.PIECE_VERTS)) { made.ink.push(yield* merge(list, ['oNormal', on, 3, at])); for (const g of list) at += g.getAttribute('position').count; }
    }
    return made;
  }

  const meshOf = (c, kind, geo, i) => {
    const m = new THREE.Mesh(geo, kind === 'main' ? junkMat : inkMat);
    m.name = `props:main:${c.key}${kind === 'ink' ? ':ink' : ''}${i ? `#${i}` : ''}`;
    if (kind === 'main') { m.layers.enable(castLayer); m.userData.far = true; }
    m.matrixAutoUpdate = false;
    m.visible = false;
    m.userData.box = geo.boundingBox;
    m.userData.streamed = true; // (its arrays go once uploaded: lookScene's one-time passes over the scene leave it alone; this stream draws it)
    const store = (k) => { const a = geo.getAttribute(k); return a.isInterleavedBufferAttribute ? a.data : a; };
    m.userData.bytes = Object.keys(geo.attributes).reduce((s, k) => s + store(k).array.byteLength, 0);
    m.userData.verts = geo.getAttribute('position').count;
    m.userData.mb = m.userData.bytes / 2 ** 20;
    for (const k of Object.keys(geo.attributes)) store(k).onUpload(freeArray); // the GPU keeps it; the recipe rebuilds it
    return m;
  };
  const finish = (c, made, now) => {
    for (const kind of ['main', 'ink']) {
      if (!made[kind]) continue;
      if (c[kind]) drop(c, kind);
      c[kind] = [];
      made[kind].forEach((g, i) => { const m = meshOf(c, kind, g, i); c[kind].push(m); if (now) { scene.add(m); upload?.(g); stats.pieces++; } else shown.push(m); });
      stats[kind]++;
    }
    stats.built++;
  };
  const drop = (c, kind) => {
    for (const m of c[kind] || []) { scene.remove(m); m.geometry.dispose(); const i = shown.indexOf(m); if (i >= 0) shown.splice(i, 1); else { stats.pieces--; stats.mb -= m.userData.mb; } }
    if (c[kind]) { stats[kind]--; stats.dropped++; }
    c[kind] = null;
  };
  const want = (c, x, z, rx, rz) => {
    const d = distTo(c, x, z), r = distTo(c, rx, rz), near = Math.min(d, r);
    return { main: d < S.LOAD || (c.main && near < S.UNLOAD), ink: S.ink !== false && (d < S.INK_LOAD || (c.ink && near < S.INK_UNLOAD)), d };
  };

  return {
    stats,
    cells,
    /** Build now, whole, every cell the point needs (the loading screen). */
    prebuild(px, pz) {
      for (const c of cells) {
        const w = want(c, px, pz, px, pz), needMain = w.main && !c.main, needInk = w.ink && !c.ink && c.hasInk !== false;
        if (!needMain && !needInk) continue;
        if (c.job) { c.job = null; stats.building = null; }
        const it = job(c, needMain, needInk); let r;
        do r = it.next(); while (!r.done);
        if (needInk && !r.value.ink) c.hasInk = false;
        finish(c, r.value, true);
        for (const m of [...(r.value.main ? c.main : []), ...(r.value.ink ? c.ink : [])]) stats.mb += m.userData.mb;
      }
    },
    update(camera, focus, dtMs = 16) {
      const t0 = performance.now();
      // the lead point: the focus moved on by its own speed (smoothed), LEAD_S ahead
      if (last && dtMs > 0) {
        const vx = (focus.x - last.x) / (dtMs / 1000), vz = (focus.z - last.z) / (dtMs / 1000), ok = Math.hypot(vx, vz) < 80; // (a respawn or a lift is a jump, not a speed)
        lead = lead ? { vx: ok ? lead.vx * 0.9 + vx * 0.1 : 0, vz: ok ? lead.vz * 0.9 + vz * 0.1 : 0 } : { vx: 0, vz: 0 };
      }
      last = { x: focus.x, z: focus.z };
      const sp = lead ? Math.hypot(lead.vx, lead.vz) : 0, ahead = Math.min(S.LEAD_MAX, sp * S.LEAD_S);
      const px = focus.x + (sp > 0.1 ? (lead.vx / sp) * ahead : 0), pz = focus.z + (sp > 0.1 ? (lead.vz / sp) * ahead : 0);
      // drop what is far; pick the nearest cell that lacks what it wants
      let best = null;
      for (const c of cells) {
        const w = want(c, px, pz, focus.x, focus.z);
        if (c.main && !w.main) drop(c, 'main');
        if (c.ink && !w.ink) drop(c, 'ink');
        const needMain = w.main && !c.main, needInk = w.ink && !c.ink && c.hasInk !== false;
        if ((needMain || needInk) && (!best || w.d < best.d)) best = { c, d: w.d, needMain, needInk };
      }
      // the running job: kept while its cell still wants what it builds, else dropped
      const J = stats.building && cells.find((c) => c.job === stats.building);
      if (J) { const w = want(J, px, pz, focus.x, focus.z); if ((J.job.main && !w.main) || (J.job.ink && !w.ink) || (best && best.c !== J && best.d < w.d - 100)) { J.job = null; stats.building = null; } }
      if (!stats.building && best) { best.c.job = { it: job(best.c, best.needMain, best.needInk), main: best.needMain, ink: best.needInk }; stats.building = best.c.job; }
      const budget = dtMs < S.ROOM_MS ? S.BUDGET_MS_ROOM : S.BUDGET_MS;
      const c = stats.building && cells.find((q) => q.job === stats.building);
      if (c) {
        let r;
        while (performance.now() - t0 < budget) { r = c.job.it.next(); if (r.done) break; }
        if (r && r.done) { if (!r.value.ink && c.job.ink) c.hasInk = false; finish(c, r.value, false); c.job = null; stats.building = null; }
      }
      // one new piece shown a frame (its upload)
      const m = shown.shift();
      if (m) { scene.add(m); upload?.(m.geometry); stats.pieces++; stats.mb += m.userData.mb; }
      // drawn as before: the scenery to PROPS_FAR from the camera, the outline to OUTLINE_FADE_END
      for (const q of cells) {
        for (const x of q.main || []) if (x.parent) x.visible = x.userData.box.distanceToPoint(camera.position) < LIGHT.PROPS_FAR;
        for (const x of q.ink || []) if (x.parent) x.visible = x.userData.box.distanceToPoint(camera.position) < LIGHT.OUTLINE_FADE_END;
      }
      stats.sliceMax = Math.max(stats.sliceMax, performance.now() - t0);
      stats.sliceLast = performance.now() - t0;
    },
  };
}
