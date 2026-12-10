// Scenery streaming (render/propStream.js, docs-plan/MAP_SPLIT_STREAMING.md 3.2), on PEAK PARK: every cell's streamed meshes are the old merged mesh and
// ink hull vertex for vertex (PropBuilder.build), and riding the line keeps only the cells near the rider.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'peakpark';
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true }) }) };
const THREE = await import('three');
const { PropBuilder } = await import('../src/render/props/builder.js');
const { buildThreeLinesProps } = await import('../src/render/props/threelines.js');
const { createPropStream, STREAM } = await import('../src/render/propStream.js');
const { LINES } = await import('../src/park/layout/threelines/index.js');
const { recipes } = buildThreeLinesProps();
const mats = () => ({ junkMat: new THREE.MeshBasicMaterial(), inkMat: new THREE.MeshBasicMaterial(), castLayer: 3 });
const cat = (ms, k) => { const arrs = ms.map((m) => m.geometry.getAttribute(k).array); const out = new Float32Array(arrs.reduce((a, b) => a + b.length, 0)); let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; } return out; };
const same = (a, b) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

test('streamed cells are the old meshes, vertex for vertex', () => {
  const s = createPropStream({ scene: new THREE.Scene(), recipes, ...mats(), opts: { LOAD: 1e9, UNLOAD: 1e9, INK_LOAD: 1e9, INK_UNLOAD: 1e9, PIECE_VERTS: 50000 } });
  s.prebuild(0, 0);
  let pieces = 0;
  for (const c of s.cells) {
    const pb = new PropBuilder(); for (const op of c.ops) op(pb);
    const { geo, ink } = pb.build();
    for (const k of ['position', 'normal', 'color', 'junk', 'move']) assert.ok(same(geo.getAttribute(k).array, cat(c.main, k)), `${c.key} ${k}`);
    if (ink) for (const k of ['position', 'normal', 'oNormal']) assert.ok(same(ink.getAttribute(k).array, cat(c.ink, k)), `${c.key} ink ${k}`);
    else assert.equal(c.ink, null);
    pieces += c.main.length;
  }
  assert.ok(pieces > s.cells.length, 'some cells cut into pieces');
});

test('riding the line keeps only the cells near the rider, and builds in short slices', () => {
  const scene = new THREE.Scene(), s = createPropStream({ scene, recipes, ...mats() });
  const P = LINES.peak, cam = new THREE.Camera();
  s.prebuild(P[0][0], P[0][1]);
  let maxMain = 0, missing = 0;
  for (let i = 0; i < P.length; i += 1) {
    // a rider at about 20 m/s: 1 m of guide every 3 frames of 16 ms
    for (let f = 0; f < 3; f++) {
      cam.position.set(P[i][0], 0, -P[i][1]);
      s.update(cam, { x: P[i][0], z: P[i][1] }, 16);
    }
    maxMain = Math.max(maxMain, s.stats.main);
    // every cell within the draw distance (320 m) of the rider is built
    for (const c of s.cells) { const d = Math.hypot(Math.max(c.x0 - P[i][0], 0, P[i][0] - c.x0 - c.size), Math.max(c.z0 - P[i][1], 0, P[i][1] - c.z0 - c.size)); if (d < 320 - STREAM.MARGIN && !c.main) missing++; }
  }
  console.log(`# most cells built at once ${maxMain} of ${s.cells.length}; longest slice ${s.stats.sliceMax.toFixed(1)} ms`);
  assert.ok(s.stats.sliceMax < 25, `a slice took ${s.stats.sliceMax.toFixed(1)} ms`);
  assert.equal(missing, 0, 'a cell in view was not built');
  assert.ok(maxMain < s.cells.length, `at most ${maxMain} of ${s.cells.length} cells built at once`);
  const end = P[P.length - 1];
  assert.ok(s.cells.every((c) => !c.main || Math.hypot(Math.max(c.x0 - end[0], 0, end[0] - c.x0 - c.size), Math.max(c.z0 - end[1], 0, end[1] - c.z0 - c.size)) < STREAM.UNLOAD + STREAM.MARGIN + 100), 'far cells dropped');
});

// PEAK PARK AAA (peak/propsShading.js peakStreamOpts, PLAN.md 3.3): compact buffers and no ink. The same vertices: positions exact, the small
// attributes quantised (Int8 / Uint8 on a 4-byte stride), `move` left out when all zero, under half the bytes a vertex.
test('compact streamed cells: the same vertices in under half the bytes, no ink hulls', () => {
  const s = createPropStream({ scene: new THREE.Scene(), recipes, ...mats(), opts: { LOAD: 1e9, UNLOAD: 1e9, INK_LOAD: 1e9, INK_UNLOAD: 1e9, PIECE_VERTS: 50000, compact: true, ink: false } });
  s.prebuild(0, 0);
  let bytes = 0, verts = 0;
  const near = (a, b, tol) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
  const unpack = (ms, k, size, scale) => { const out = []; for (const m of ms) { const a = m.geometry.getAttribute(k); assert.ok(a.isInterleavedBufferAttribute && a.data.stride === 4 && a.normalized, `${k} packed`); for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) out.push(a.data.array[i * 4 + c] / scale); } return out; };
  for (const c of s.cells) {
    assert.equal(c.ink, null, `${c.key}: no ink hull`);
    const pb = new PropBuilder(); for (const op of c.ops) op(pb);
    const { geo } = pb.build();
    assert.ok(same(geo.getAttribute('position').array, cat(c.main, 'position')), `${c.key} position`);
    assert.ok(near(geo.getAttribute('normal').array, unpack(c.main, 'normal', 3, 127), 0.5 / 127 + 1e-6), `${c.key} normal`);
    for (const k of ['color', 'junk']) assert.ok(near(geo.getAttribute(k).array.map((v) => Math.min(1, Math.max(0, v))), unpack(c.main, k, 3, 255), 0.5 / 255 + 1e-6), `${c.key} ${k}`);
    const moving = geo.getAttribute('move').array.some((v) => v !== 0);
    for (const m of c.main) { assert.equal(!!m.geometry.getAttribute('move'), moving, `${c.key} move kept only when it moves`); bytes += m.userData.bytes; verts += m.userData.verts; }
  }
  console.log(`# compact: ${(bytes / verts).toFixed(1)} bytes a vertex (56 before)`);
  assert.ok(bytes / verts <= 28, `${(bytes / verts).toFixed(1)} bytes a vertex`);
});
