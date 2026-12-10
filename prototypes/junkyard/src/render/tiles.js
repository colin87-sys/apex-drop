// Park v2 snow: the three-level tile tree (docs-plan/PLAN-v2.md section 7). The drawn terrain is cut into 256 m
// blocks (level 2, all built at load); each block over the rideable mountain splits into four 128 m blocks
// (level 1, built time-sliced behind the title), and each of those into four 64 m tiles (level 0, streamed
// around the rider, at most CACHE kept). Every frame each block picks a level from its distance to the camera;
// a parent is replaced by its four children only when all four are built, with HYSTERESIS metres of slack.
// Level 0 refines tile by tile (dense park, stage 6): a refined level-1 block draws each of its 64 m quarters as
// its level-0 tile when that tile is within L0_RANGE and built, else as a level-1 quarter mesh (the same 4 m grid
// cut to 64 m, built once the block is near the rider). Before its quarters exist the block refines whole, as before.
//
// Draw calls: the blocks that never refine (off the rideable mountain) are merged, four rows of blocks to a mesh;
// a row of rideable level-2 blocks is one merged mesh while none of them refines. Level-1 blocks and level-0
// tiles stay single meshes, so the ones out of view are culled (MERGE_L1 merges a block's four level-1 children:
// fewer calls, but about 40% more snow triangles drawn).
//
//   const terrain = createTerrain(scene, material);
//   terrain.prebuild(px, pz, 100)       // behind a wipe or the loading screen: build what is around a point now
//   terrain.update(camera, rider, ms)   // every frame: choose the levels, queue tiles, build for a few ms
//   terrain.stats                       // { queued, built, cached, snowTris, snowCalls, sliceMax, ... }
//
// Perf plan v2-perf2, stage 3.2: with `worker: true` the pieces are built in a module worker (tileWorker.js), at most
// WORKER_JOBS at a time, nearest first, and a finished piece is uploaded on a frame that did not miss (or once it has
// waited WORKER_WAIT frames), one a frame as before. prebuild stays synchronous. If the worker cannot start or fails,
// the time-sliced path takes over.
import * as THREE from 'three';
import { buildCoarse, buildTile, runToEnd, mergePieces, LEVELS, FAR_BLOCK } from './tilebuild.js';
import { limitsAt } from '../park/terrain.js';
import { PARK, TILE_RANGE } from '../park/layout.js';
import { MAP_ID } from '../park/map.js';

export const TILES = {
  // level-2 blocks of 256 m: px -512 to 512, pz -512 to 3584 (the Glacier: px -768 to 512, its heightmap's extent; pz as map 1; 540 INDY: its own, layout/indy540)
  X0: TILE_RANGE.X0, Z0: TILE_RANGE.Z0, COLS: TILE_RANGE.COLS, ROWS: TILE_RANGE.ROWS, // (the layout names them: map 1 -512 / 4 columns, the Glacier -768 / 5)
  L0_RANGE: 110, // m from the camera: level-0 tiles (plan 150, its fallback 110; QUALITY[tier].l0Range sets it)
  L1_RANGE: 340, // level-1 blocks (plan 520; 400 in step 4; 340 with the dense park's fields, V2-CHANGES stage 6)
  HYSTERESIS: 20,
  QUEUE_RANGE: 170, // tiles within this of the rider are queued
  CACHE: 40, // level-0 tiles kept
  MERGE_L1: false, // draw a refined block's four level-1 children as one mesh (fewer calls, more triangles)
  FAR_ROWS: 4, // level-2 blocks off the mountain: merged this many rows to a mesh
  BUDGET_MS: 3, // building per frame
  BUDGET_MS_ROOM: 5, // when the last frame took under ROOM_MS
  ROOM_MS: 12,
  RIDEABLE_MARGIN: 40, // a block within this of the limits is rideable (refines past level 2)
  WORKER_JOBS: 2, // pieces in the worker at once
  WORKER_WAIT: 4, // frames a finished piece waits for a frame that did not miss
  MISS_MS: 25, // a frame over this missed (1.5 x 16.7 ms)
  WORKER_TIMEOUT_MS: 4000, // no answer from the worker for this long: build on the main thread
};

const L2 = LEVELS[2].size, L1 = LEVELS[1].size, L0 = LEVELS[0].size;
const _lim = [0, 0];

/** Does the rectangle come within `m` of the rideable mountain? */
function rideable(x0, z0, size, m = TILES.RIDEABLE_MARGIN) {
  if (z0 + size < PARK.PZ_MIN - m || z0 > PARK.PZ_MAX + m) return false;
  for (let z = Math.max(z0, PARK.PZ_MIN) - 0; z <= Math.min(z0 + size, PARK.PZ_MAX) + 1e-6; z += 8) {
    const [l, r] = limitsAt(z, _lim);
    if (x0 <= r + m && x0 + size >= l - m) return true;
  }
  const [l, r] = limitsAt(Math.min(Math.max(z0, PARK.PZ_MIN), PARK.PZ_MAX), _lim);
  return x0 <= r + m && x0 + size >= l - m;
}

/** Horizontal distance from a park point to a square piece. */
function distTo(px, pz, x0, z0, size) {
  const dx = Math.max(x0 - px, 0, px - (x0 + size)), dz = Math.max(z0 - pz, 0, pz - (z0 + size));
  return Math.hypot(dx, dz);
}

function toGeometry(a) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3));
  g.setAttribute('groom', new THREE.BufferAttribute(a.groom, 1));
  g.setAttribute('ao', new THREE.BufferAttribute(a.ao, 1));
  g.setAttribute('surface', new THREE.BufferAttribute(a.surface, 1));
  g.setIndex(new THREE.BufferAttribute(a.index, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  // once on the GPU the arrays are not needed here: dropping them keeps the cache's 40 tiles off the JavaScript
  // heap, so the garbage collector has less to walk (its pauses land in the build slices)
  for (const attr of [...Object.values(g.attributes), g.index]) attr.onUpload(freeArray);
  return g;
}
function freeArray() { this.array = null; }

export function createTerrain(scene, material, opts = {}) {
  const T = { ...TILES, ...opts };
  const TILE_OPTS = opts.tile || {}; // level-0 build options (tilebuild.js buildTile; PEAK PARK's AAA snow: wideNormal), the same on the worker
  const group = new THREE.Group();
  group.name = 'snow';
  scene.add(group);
  const meshes = new Set();
  const mesh = (a, name, level) => {
    const m = new THREE.Mesh(toGeometry(a), material);
    m.name = name;
    m.matrixAutoUpdate = false;
    m.visible = false;
    m.userData.tris = a.triangles;
    m.userData.level = level;
    group.add(m);
    return m;
  };
  const drop = (m) => { if (!m) return; group.remove(m); m.geometry.dispose(); };

  // the tree: level-2 blocks; the rideable ones with four level-1 children of four level-0 tiles each
  const blocks = [];
  for (let r = 0; r < T.ROWS; r++) for (let c = 0; c < T.COLS; c++) {
    const x0 = T.X0 + c * L2, z0 = T.Z0 + r * L2;
    const b = { level: 2, row: r, x0, z0, size: L2, mesh: null, kidsMesh: null, refined: false, kids: [] };
    if (rideable(x0, z0, L2)) {
      for (let k = 0; k < 4; k++) {
        const kx = x0 + (k % 2) * L1, kz = z0 + Math.floor(k / 2) * L1;
        const n = { level: 1, x0: kx, z0: kz, size: L1, mesh: null, arrays: null, refined: false, ride: rideable(kx, kz, L1), key: `${kx},${kz}`, tiles: [], quads: [null, null, null, null] };
        for (let t = 0; t < 4; t++) {
          const tx = kx + (t % 2) * L0, tz = kz + Math.floor(t / 2) * L0;
          n.tiles.push({ level: 0, node: n, q: t, x0: tx, z0: tz, key: `${tx},${tz}`, on: false });
        }
        b.kids.push(n);
      }
    }
    blocks.push(b);
  }
  const nodes = blocks.flatMap((b) => b.kids);
  // level 2 now (about 60 ms): the rideable blocks one by one, the rest merged in bands of FAR_ROWS rows
  const far = new Map(), rowArrays = new Map();
  for (const b of blocks) {
    const a = runToEnd(buildCoarse(2, b.x0, b.z0, b.kids.length ? {} : FAR_BLOCK));
    if (b.kids.length) {
      b.mesh = mesh(a, `snow:2:${b.x0},${b.z0}`, 2);
      if (!rowArrays.has(b.row)) rowArrays.set(b.row, []);
      rowArrays.get(b.row).push(a);
    } else { const band = Math.floor(b.row / T.FAR_ROWS); if (!far.has(band)) far.set(band, []); far.get(band).push(a); }
  }
  const farMeshes = [...far.entries()].map(([band, list]) => mesh(mergePieces(list), `snow:2:far${band}`, 2));
  const rows = [...rowArrays.entries()].map(([row, list]) => ({ row, mesh: mesh(mergePieces(list), `snow:2:row${row}`, 2), blocks: blocks.filter((b) => b.row === row && b.kids.length) }));

  const cache = new Map(); // tile key -> { mesh, used }
  let job = null; // the piece being built: { piece, gen, t0 }
  // the worker path: pieces in the worker or finished and waiting (by key), finished pieces in arrival order
  const pending = new Map(), done = [];
  let worker = null, nextId = 1, oldestSent = 0; // oldestSent: when the oldest piece still in the worker was sent
  const keyOf = (p) => (p.level === 0 ? `t:${p.tile.key}` : p.q !== undefined ? `q:${p.node.key}:${p.q}` : `n:${p.node.key}`);
  if (T.worker && typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./tileWorker.js', import.meta.url), { type: 'module', name: `jj-map:${MAP_ID}` }) // the worker has no page URL or storage: its name carries the map (park/map.js);
      const ids = new Map();
      worker.onmessage = (e) => {
        const p = ids.get(e.data.id);
        ids.delete(e.data.id);
        oldestSent = ids.size ? performance.now() : 0;
        if (!p) return;
        if (e.data.error) { console.warn('tile worker:', e.data.error); fallBack(); return; }
        done.push({ piece: p, arrays: e.data.arrays, frame: frameNo });
      };
      // handled here (the main thread builds instead): preventDefault keeps it from reaching the page as an uncaught error, which the page's
      // start guard (index.html) would show as "this map did not start" (Safari: a worker file it could not fetch, "Importing a module script failed")
      worker.onerror = (e) => { e.preventDefault?.(); console.warn('tile worker failed; building on the main thread', e.message || e); fallBack(); };
      worker.send = (p) => {
        const id = nextId++;
        if (!ids.size) oldestSent = performance.now();
        ids.set(id, p);
        pending.set(keyOf(p), p);
        if (p.level === 0) worker.postMessage({ id, kind: 'tile', x0: p.tile.x0, z0: p.tile.z0, opts: TILE_OPTS });
        else if (p.q !== undefined) worker.postMessage({ id, kind: 'coarse', level: 1, x0: p.node.tiles[p.q].x0, z0: p.node.tiles[p.q].z0, opts: { size: L0 } });
        else worker.postMessage({ id, kind: 'coarse', level: 1, x0: p.node.x0, z0: p.node.z0 });
      };
    } catch (e) { console.warn('tile worker unavailable', e); worker = null; }
  }
  function fallBack() {
    if (worker) { try { worker.terminate(); } catch { /* gone */ } }
    worker = null; oldestSent = 0;
    pending.clear(); done.length = 0;
  }
  /** Is a finished piece still missing (prebuild may have built it meanwhile)? */
  const stillWanted = (p) => (p.level === 0 ? !cache.has(p.tile.key) : p.q !== undefined ? !p.node.quads[p.q] : !p.node.mesh);
  const stats = { queued: 0, built: 0, cached: 0, snowTris: 0, snowCalls: 0, sliceMax: 0, sliceLast: 0, buildMsMax: 0, uploads: 0, frameBuildMs: 0, tris: [0, 0, 0], calls: [0, 0, 0] };
  let frameNo = 0;

  function evict() {
    if (cache.size <= T.CACHE) return;
    // least recently drawn first, never one drawn this frame or the last
    const list = [...cache.entries()].sort((a, b) => a[1].used - b[1].used);
    for (const [key, c] of list) {
      if (cache.size <= T.CACHE) break;
      if (c.used >= frameNo - 1) continue;
      drop(c.mesh); cache.delete(key);
    }
  }
  function finishL1(n, arrays) {
    n.mesh = mesh(arrays, `snow:1:${n.key}`, 1);
    if (T.MERGE_L1) n.arrays = arrays;
    const b = blocks.find((q) => q.kids.includes(n));
    if (T.MERGE_L1 && b.kids.every((k) => k.arrays)) {
      b.kidsMesh = mesh(mergePieces(b.kids.map((k) => k.arrays)), `snow:1:${b.x0},${b.z0}:all`, 1);
      for (const k of b.kids) k.arrays = null;
    }
  }
  function finishTile(t, arrays) {
    cache.set(t.key, { mesh: mesh(arrays, `snow:0:${t.key}`, 0), used: frameNo });
    evict();
  }
  function finishQuad(n, q, arrays) {
    const t = n.tiles[q];
    n.quads[q] = mesh(arrays, `snow:1:${t.key}:q`, 1);
  }
  const quadsDone = (n) => n.quads.every(Boolean);
  const buildQuad = (n, q) => buildCoarse(1, n.tiles[q].x0, n.tiles[q].z0, { size: L0 });
  function finishPiece(p, arrays) {
    if (p.level === 1 && p.q !== undefined) finishQuad(p.node, p.q, arrays);
    else if (p.level === 1) finishL1(p.node, arrays); else finishTile(p.tile, arrays);
    stats.built++;
    stats.uploads++;
  }
  const tileDone = (t) => cache.has(t.key);
  const nodeReady = (n) => n.tiles.every(tileDone);
  const sameJob = (p) => job && job.piece.level === p.level && job.piece.q === p.q && (p.level === 1 ? job.piece.node === p.node : job.piece.tile === p.tile);

  /** Build everything within `radius` of (px, pz) now (behind a wipe or the loading screen). */
  function prebuild(px, pz, radius = 100) {
    for (const n of nodes) {
      if (!n.mesh && distTo(px, pz, n.x0, n.z0, n.size) < Math.max(radius, T.L1_RANGE)) {
        if (sameJob({ level: 1, node: n })) job = null;
        finishPiece({ level: 1, node: n }, runToEnd(buildCoarse(1, n.x0, n.z0)));
      }
      if (!n.ride || distTo(px, pz, n.x0, n.z0, n.size) > radius) continue;
      for (let q = 0; q < 4; q++) {
        if (n.quads[q]) continue;
        if (sameJob({ level: 1, node: n, q })) job = null;
        finishPiece({ level: 1, node: n, q }, runToEnd(buildQuad(n, q)));
      }
      for (const t of n.tiles) {
        if (tileDone(t)) { cache.get(t.key).used = frameNo; continue; }
        if (sameJob({ level: 0, tile: t })) job = null;
        finishPiece({ level: 0, tile: t }, runToEnd(buildTile(t.x0, t.z0, TILE_OPTS)));
      }
    }
  }

  // the next piece to build: level-0 tiles near the rider (ahead first), then the remaining level-1 blocks
  function nextPiece(px, pz, hx, hz) {
    let best = null, bs = Infinity;
    stats.queued = 0;
    // a near block's level-1 quarters first (small: a quarter of a level-1 block), so it can refine tile by tile
    let bq = null, bqd = Infinity;
    for (const n of nodes) {
      if (!n.ride || !n.mesh || quadsDone(n)) continue;
      const d = distTo(px, pz, n.x0, n.z0, n.size);
      if (d > T.QUEUE_RANGE) continue;
      const q = n.quads.findIndex((m, i) => !m && !pending.has(`q:${n.key}:${i}`));
      if (q < 0) continue;
      stats.queued++;
      if (d < bqd) { bqd = d; bq = { level: 1, node: n, q }; }
    }
    if (bq) return bq;
    for (const n of nodes) {
      if (!n.ride || !n.mesh) continue;
      if (distTo(px, pz, n.x0, n.z0, n.size) > T.QUEUE_RANGE) continue;
      for (const t of n.tiles) {
        if (tileDone(t) || pending.has(`t:${t.key}`)) continue;
        const d = distTo(px, pz, t.x0, t.z0, L0);
        if (d > T.QUEUE_RANGE) continue;
        stats.queued++;
        const cx = t.x0 + L0 / 2 - px, cz = t.z0 + L0 / 2 - pz;
        const along = cx * hx + cz * hz;
        // ahead first; the last tiles of a block before a fresh block (a block refines when all four exist)
        const score = d - 0.6 * Math.max(0, along) + (along < -40 ? 60 : 0) - 8 * n.tiles.filter(tileDone).length;
        if (score < bs) { bs = score; best = { level: 0, tile: t }; }
      }
    }
    let bn = null, bd = Infinity;
    for (const n of nodes) { if (n.mesh || pending.has(`n:${n.key}`)) continue; stats.queued++; const d = distTo(px, pz, n.x0, n.z0, n.size); if (d < bd) { bd = d; bn = n; } }
    if (best) return best;
    return bn ? { level: 1, node: bn } : null;
  }

  /** The worker path: upload one finished piece (on a frame that did not miss), keep WORKER_JOBS pieces in the worker. */
  function pumpWorker(px, pz, hx, hz, lastFrameMs) {
    const t0 = performance.now();
    let uploaded = false;
    stats.frameSliceMax = 0;
    while (done.length && !uploaded) {
      const d = done[0];
      if (lastFrameMs > T.MISS_MS && frameNo - d.frame < T.WORKER_WAIT) break;
      done.shift();
      pending.delete(keyOf(d.piece));
      if (!stillWanted(d.piece)) continue;
      finishPiece(d.piece, d.arrays);
      uploaded = true;
    }
    // a worker that started but never answers (a host that blocks it): after WORKER_TIMEOUT_MS build here instead
    if (oldestSent && performance.now() - oldestSent > T.WORKER_TIMEOUT_MS) { console.warn('tile worker silent; building on the main thread'); fallBack(); }
    let inWorker = 0;
    for (const p of pending.values()) if (!done.some((d) => d.piece === p)) inWorker++;
    while (worker && inWorker < T.WORKER_JOBS) {
      const p = nextPiece(px, pz, hx, hz);
      if (!p) break;
      worker.send(p);
      inWorker++;
    }
    if (!pending.size) nextPiece(px, pz, hx, hz); // (stats.queued)
    stats.frameBuildMs = performance.now() - t0;
    stats.worker = !!worker;
    return uploaded;
  }

  function pump(px, pz, hx, hz, budget) {
    const t0 = performance.now();
    let uploaded = false;
    stats.frameSliceMax = 0;
    while (performance.now() - t0 < budget) {
      if (!job) {
        const p = nextPiece(px, pz, hx, hz);
        if (!p) break;
        job = { piece: p, gen: p.level === 1 ? (p.q !== undefined ? buildQuad(p.node, p.q) : buildCoarse(1, p.node.x0, p.node.z0)) : buildTile(p.tile.x0, p.tile.z0, TILE_OPTS), t0: performance.now() };
      }
      const s0 = performance.now();
      const r = job.gen.next();
      const sl = performance.now() - s0;
      stats.sliceLast = sl;
      if (sl > stats.sliceMax) stats.sliceMax = sl;
      if (sl > stats.frameSliceMax) stats.frameSliceMax = sl;
      if (r.done) {
        finishPiece(job.piece, r.value);
        stats.buildMsMax = Math.max(stats.buildMsMax, performance.now() - job.t0);
        job = null;
        uploaded = true;
        break; // one upload per frame
      }
    }
    stats.frameBuildMs = performance.now() - t0;
    return uploaded;
  }

  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4();

  /** Choose the levels for the camera, queue and build. Returns true when a piece was uploaded this frame. */
  function update(camera, focus = null, lastFrameMs = 16) {
    frameNo++;
    const cx = camera.position.x, cz = -camera.position.z;
    const drawn = [...farMeshes];
    for (const m of group.children) m.visible = false;
    for (const m of farMeshes) m.visible = true;
    for (const b of blocks) {
      if (!b.kids.length) continue;
      const d2 = distTo(cx, cz, b.x0, b.z0, b.size);
      const canRefine = b.kids.every((k) => k.mesh);
      if (b.refined && (d2 > T.L1_RANGE + T.HYSTERESIS || !canRefine)) b.refined = false;
      else if (!b.refined && canRefine && d2 < T.L1_RANGE) b.refined = true;
    }
    for (const r of rows) {
      if (r.blocks.every((b) => !b.refined)) { r.mesh.visible = true; drawn.push(r.mesh); continue; }
      for (const b of r.blocks) if (!b.refined) { b.mesh.visible = true; drawn.push(b.mesh); }
    }
    for (const b of blocks) {
      if (!b.refined) continue;
      for (const n of b.kids) {
        if (n.ride && quadsDone(n)) {
          // tile by tile
          for (const t of n.tiles) {
            const d0 = distTo(cx, cz, t.x0, t.z0, L0), ready = tileDone(t);
            if (t.on && (d0 > T.L0_RANGE + T.HYSTERESIS || !ready)) t.on = false;
            else if (!t.on && ready && d0 < T.L0_RANGE) t.on = true;
          }
          n.refined = n.tiles.some((t) => t.on);
          continue;
        }
        for (const t of n.tiles) t.on = false;
        const d1 = distTo(cx, cz, n.x0, n.z0, n.size);
        const ready = n.ride && nodeReady(n);
        if (n.refined && (d1 > T.L0_RANGE + T.HYSTERESIS || !ready)) n.refined = false;
        else if (!n.refined && ready && d1 < T.L0_RANGE) n.refined = true;
        if (n.refined) for (const t of n.tiles) t.on = true;
      }
      if (b.kidsMesh && !b.kids.some((n) => n.refined)) { b.kidsMesh.visible = true; drawn.push(b.kidsMesh); continue; }
      for (const n of b.kids) {
        if (!n.refined) { n.mesh.visible = true; drawn.push(n.mesh); continue; }
        for (const t of n.tiles) {
          if (!t.on) { const m = n.quads[t.q]; m.visible = true; drawn.push(m); continue; }
          const c = cache.get(t.key); c.used = frameNo; c.mesh.visible = true; drawn.push(c.mesh);
        }
      }
    }
    // the rider's position and heading order the queue (the camera when there is no rider)
    const fx = focus ? focus.x : cx, fz = focus ? focus.z : cz;
    const hx = focus ? Math.sin(focus.heading || 0) : 0, hz = focus ? Math.cos(focus.heading || 0) : 1;
    const uploaded = worker ? pumpWorker(fx, fz, hx, hz, lastFrameMs) : pump(fx, fz, hx, hz, lastFrameMs < T.ROOM_MS ? T.BUDGET_MS_ROOM : T.BUDGET_MS);
    // what the camera will draw of the snow (the renderer culls the same way)
    camera.updateMatrixWorld();
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv);
    stats.tris = [0, 0, 0]; stats.calls = [0, 0, 0];
    for (const m of drawn) {
      if (!m.visible || !frustum.intersectsSphere(m.geometry.boundingSphere)) continue;
      stats.tris[m.userData.level] += m.userData.tris; stats.calls[m.userData.level]++;
    }
    stats.snowTris = stats.tris[0] + stats.tris[1] + stats.tris[2];
    stats.snowCalls = stats.calls[0] + stats.calls[1] + stats.calls[2];
    stats.cached = cache.size; stats.drawn = drawn.length;
    stats.l1Built = nodes.filter((n) => n.mesh).length; stats.l1Total = nodes.length;
    return uploaded;
  }

  /** The grid step drawn at a park point (the hole check): 1 (level 0), 4 (level 1), 16 or 32 (level 2). */
  function stepAt(px, pz) {
    for (const b of blocks) {
      if (px < b.x0 || px >= b.x0 + b.size || pz < b.z0 || pz >= b.z0 + b.size) continue;
      if (!b.kids.length) return { step: FAR_BLOCK.step, x0: b.x0, z0: b.z0 };
      if (!b.refined) return { step: LEVELS[2].step, x0: b.x0, z0: b.z0 };
      for (const n of b.kids) {
        if (px < n.x0 || px >= n.x0 + n.size || pz < n.z0 || pz >= n.z0 + n.size) continue;
        if (!n.refined) return { step: LEVELS[1].step, x0: n.x0, z0: n.z0 };
        const t = n.tiles.find((q) => px >= q.x0 && px < q.x0 + L0 && pz >= q.z0 && pz < q.z0 + L0);
        return t.on ? { step: 1, x0: t.x0, z0: t.z0 } : { step: LEVELS[1].step, x0: t.x0, z0: t.z0 };
      }
    }
    return null;
  }

  return { group, update, prebuild, stats, stepAt, blocks, cache, config: T, get worker() { return !!worker; } };
}
