// APEX DROP next — alpine (resort / snowpark) scenery kit runtime (WS5).
//
// Draws (whatever is in view; zero when the camera is far from every alpine instance):
//   near   1 (+1 per shadow cascade on high / medium)  MergedLayer, kit lit material: LOD0 pines
//          (LOD1 on medium / low) on the flanks within ~200 m ahead, boulders, drifts, piste
//          poles and fences. Built per 30 m chunk by core/assets.js sliceJob, added and removed
//          FIFO as the camera moves (course/layer.js MergedLayer).
//   The set pieces (lodge, chalets, lift towers / stations / cables, snowcats) load from ~1 km
//   out, one sliced job each, into a second merged layer:
//   pieces 1 (+1 per cascade on high)  MergedLayer, kit lit material: the set pieces.
//   glow   1  MergedLayer, unlit: lodge / station windows, tower lamps, snowcat light bar,
//          neon pole caps.
//   mid    1  InstancedMesh, LOD1 pine: flank pines past the near chunks + far groves to ~380 m.
//   far    1  InstancedMesh, LOD2 pine (~20 tris): everything else out to ~1.3 km.
//   chairs 1  InstancedMesh: chairlift chairs riding the cable loops (matrices on the CPU,
//          ~60 chairs, only while a lift is within range).
//   range  1  MergedLayer, rangeMat (no shadow): vista-dressing massifs + forested hills (range.js),
//          shown only while the alpine far layer is up (transition.farId), sunk with its fade.
//          Low tier: merged into the pieces layer instead (no extra draw).
// Ink lines, cel bands, the indigo halftone shade and the rim come from the shared toon hook
// (lighting/toon.js) and the post pass; the graffiti from the course atlas (course/atlas.js).

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../../core/materials.js';
import { sliceJob } from '../../core/assets.js';
import { courseAtlas } from '../../course/atlas.js';
import { GLOW_GAIN } from '../../course/palette.js';
import { MergedLayer } from '../../course/layer.js';
import { Part } from '../../course/part.js';
import { pineGeo, chairGeo } from './geo.js';
import { scatterAlpineGen, ALPINE_LEN, CYCLE_LEN, NEAR_D, LODGE, CHALETS, LIFTS, SNOWCATS, RANGE, RIDGES } from './scatter.js';
import { massifGeo, ridgeGeo, ridgeBase } from './range.js';
import { writeTree, writeRock, writeDrift, writePole, VARIANT_SHAPE, recMatrix } from './props.js';
import { buildLodge, buildLift, buildSnowcat } from './setpieces.js';

const CHUNK = 30;
const BEHIND = 50; // near chunks kept behind the camera (m)
// per tier: near window ahead (m), mid band end, far band end, near tree LOD, cast shadows,
// merged capacity (vertices)
const TIER = {
  high: { near: 200, mid: 380, far: 1400, nearLod: 0, cast: true, castPieces: true, cap: 260000, chairEvery: 1, marks: 1150, rangeForest: 1, rangeNR: 9 },
  medium: { near: 130, mid: 240, far: 1100, nearLod: 1, cast: true, castPieces: false, cap: 130000, chairEvery: 2, marks: 760, rangeForest: 0.7, rangeNR: 8 },
  low: { near: 90, mid: 200, far: 760, nearLod: 1, cast: false, castPieces: false, cap: 90000, chairEvery: 0, marks: 430, rangeForest: 0.3, rangeNR: 6, rangeInPieces: true },
};
const LANDMARK_BEHIND = 140;
/** How far the range sinks while the alpine far layer is hidden at a biome border (m). */
const RANGE_SINK = 1400;
/** The range rises from RANGE_RISE[2] m below as the camera goes from local s [0] to [1]. */
// (scaled with the biome: plans/course-pacing Phase B)
const RANGE_RISE = [Math.round((150 * ALPINE_LEN) / 840), Math.round((380 * ALPINE_LEN) / 840), 700];
const CHAIR_SPACING = 15;
const CHAIR_SPEED = 2.4; // m/s

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3(0, 1, 0);
const _z = new THREE.Vector3();

/** Instanced band pool fed from several sorted stores (concatenated index ranges). */
class MultiBand {
  constructor(name, geometry, material, capacity) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = `alpine:${name}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    this.mesh = mesh;
    this.capacity = capacity;
    this.sig = '';
  }
  /** ranges: [[store, a, b], ...] */
  fill(ranges) {
    let sig = '';
    for (const r of ranges) sig += `${r[0].id}:${r[1]}:${r[2]};`;
    if (sig === this.sig) return;
    this.sig = sig;
    const M = this.mesh.instanceMatrix.array;
    const Cc = this.mesh.instanceColor.array;
    let n = 0;
    for (const [st, a, b] of ranges) {
      const k = Math.min(b - a, this.capacity - n);
      if (k <= 0) continue;
      M.set(st.m.subarray(a * 16, (a + k) * 16), n * 16);
      Cc.set(st.c.subarray(a * 3, (a + k) * 3), n * 3);
      n += k;
    }
    const mesh = this.mesh;
    mesh.count = n;
    mesh.visible = n > 0;
    if (n) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, n * 16);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.addUpdateRange(0, n * 3);
      mesh.instanceColor.needsUpdate = true;
    }
  }
}

let _storeId = 0;
/** Sorted-by-s instance store (matrices + colours) of one alpine instance's trees. */
function makeStore(recs, lod) {
  recs.sort((a, b) => a.s - b.s);
  const n = recs.length;
  const st = { id: ++_storeId, s: new Float64Array(n), m: new Float32Array(n * 16), c: new Float32Array(n * 3), n };
  for (let i = 0; i < n; i++) {
    const r = recs[i];
    st.s[i] = r.s;
    const vs = VARIANT_SHAPE[r.v];
    // mid / far LODs share variant 0's geometry; variants come from the non-uniform scale
    // silhouette variety on the shared mid / far geometry: per-tree width jitter on top of the
    // variant shape, and a depth fade toward blue-violet with a little teal / indigo hue jitter
    const jit = (r.col * 97.31) % 1;
    recMatrix(r, _m, vs[0] * (0.84 + 0.32 * jit), vs[1] * (lod === 2 ? 1.02 : 1) * (0.94 + 0.14 * ((jit * 7.7) % 1)));
    _m.toArray(st.m, i * 16);
    const fd = Math.min(1, Math.max(0, (r.d - 40) / 360));
    const fade = fd * fd * (3 - 2 * fd);
    const hue = (jit * 3.3) % 1;
    st.c[i * 3] = r.col * (1 - 0.2 * fade);
    st.c[i * 3 + 1] = r.col * (1 - 0.16 * fade) * (0.94 + 0.12 * hue);
    st.c[i * 3 + 2] = r.col * (1 + 0.04 * fade);
  }
  return st;
}
function lower(st, s) {
  let lo = 0;
  let hi = st.n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (st.s[mid] < s) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export class AlpineKit {
  constructor(ctx) {
    this.ctx = ctx;
    this.id = 'alpine';
    this.root = new THREE.Group();
    this.root.name = 'kit:alpine';
    this.root.userData.budget = 'scenery';
    ctx.scene.add(this.root);
    this.T = null;
    this.insts = new Map(); // cycle -> instance
    this.tierId = null;
    this.time = 0;

    const atlas = courseAtlas();
    this.lit = makeMaterial('standard', { vertexColors: true, roughness: 0.86, metalness: 0, map: atlas, alphaTest: 0.5 });
    this.lit.name = 'alpine:lit';
    // range: same look, but the aerial haze sees it closer than it is (like the WS3 vista), so the
    // massifs keep their cel bands and snow caps instead of washing out at 500-850 m
    this.rangeMat = makeMaterial('standard', { vertexColors: true, roughness: 0.9, metalness: 0 });
    this.rangeMat.name = 'alpine:range';
    chainHook(this.rangeMat, 'alpineRangeHaze', (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvApWorldPos = cameraPosition + (vApWorldPos - cameraPosition) * 0.35;');
      // each massif carries its anchor (world x, z) in uv: one farther than the WS3 vista ring
      // (r 900 m around the camera) sinks whole, so no front spur pokes out of the vista alone
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y -= smoothstep(860.0, 930.0, distance(uv, cameraPosition.xz)) * 1500.0;');
    });
    this.glowMat = makeMaterial('basic', { vertexColors: true, map: atlas, alphaTest: 0.5 });
    this.glowMat.color.setScalar(GLOW_GAIN);
    this.glowMat.name = 'alpine:glow';

    this.mid = new MultiBand('pineMid', pineGeo(0, 1), this.lit, 2600);
    this.far = new MultiBand('pineFar', pineGeo(0, 2), this.lit, 5200);
    this.root.add(this.mid.mesh, this.far.mesh);

    const chairs = new THREE.InstancedMesh(chairGeo(), this.lit, 160);
    chairs.name = 'alpine:chairs';
    chairs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    chairs.count = 0;
    chairs.visible = false;
    chairs.frustumCulled = false;
    chairs.castShadow = false;
    chairs.matrixAutoUpdate = false;
    this.chairs = chairs;
    this.root.add(chairs);
    this._makeLayers();
  }

  _tier() {
    const t = this.ctx.tier || {};
    const id = TIER[t.id] ? t.id : 'high';
    return { id, cfg: TIER[id], density: t.foliageDensity ?? 1, dist: t.drawDistance ?? 1 };
  }

  _makeLayers() {
    const { cfg } = this._tier();
    if (this.near) {
      this.root.remove(this.near.mesh, this.glow.mesh, this.pieces.mesh, this.range.mesh);
      this.range.geometry.dispose();
      this.near.geometry.dispose();
      this.glow.geometry.dispose();
      this.pieces.geometry.dispose();
    }
    this.near = new MergedLayer({ name: 'alpineNear', maxVerts: cfg.cap, maxIdx: cfg.cap, material: this.lit, castShadow: cfg.cast });
    this.near.mesh.name = 'alpine:near';
    // set pieces in their own layer: they load from ~1 km out and only cast on high
    this.pieces = new MergedLayer({ name: 'alpinePieces', maxVerts: 110000, maxIdx: 110000, material: this.lit, castShadow: cfg.castPieces });
    this.pieces.mesh.name = 'alpine:pieces';
    this.root.add(this.pieces.mesh);
    // vista dressing: massifs + forested foothills (no shadow, follows the far-layer hand-off)
    this.range = new MergedLayer({ name: 'alpineRange', maxVerts: 90000, maxIdx: 90000, material: this.rangeMat, castShadow: false, receiveShadow: false });
    this.range.mesh.name = 'alpine:range';
    this.range.mesh.matrixAutoUpdate = true;
    this.root.add(this.range.mesh);
    this.glow = new MergedLayer({ name: 'alpineGlow', maxVerts: 12000, maxIdx: 12000, material: this.glowMat });
    this.glow.mesh.name = 'alpine:glow';
    this.root.add(this.near.mesh, this.glow.mesh);
  }

  setTerrain(T) {
    if (T === this.T) return;
    this.T = T;
    this._reset();
    this._sync(this._camS());
  }

  _reset() {
    for (const inst of this.insts.values()) inst.dead = true;
    this.insts.clear();
    this.near.clear();
    this.pieces.clear();
    this.range.clear();
    this.glow.clear();
    this.mid.fill([]);
    this.far.fill([]);
    this.chairs.count = 0;
    this.chairs.visible = false;
  }

  _camS() {
    return -this.ctx.camera.position.z;
  }

  _height(s, u) {
    const g = this.ctx.ground;
    if (g && g.heightAt) return g.heightAt(s, u);
    return this.T.groundY(s, u);
  }

  update(game, dt) {
    if (game) this.time = game.time || this.time + (dt || 0);
    if (!this.T && game && game.terrain) this.setTerrain(game.terrain);
    this._sync(this._camS());
  }

  frame(frame) {
    if (!this.T) return;
    const camS = frame && frame.cameraPos ? -frame.cameraPos.z : this._camS();
    if (frame && frame.time !== undefined) this.time = frame.time;
    this._sync(camS);
    this._rangeVis(frame && frame.transition);
    this._bands(camS);
    this._animateChairs(camS);
  }

  // -------------------------------------------------------------------------------------------
  // Streaming

  _sync(camS) {
    if (!this.T) return;
    const tier = this._tier();
    if (tier.id !== this.tierId) {
      const had = this.tierId !== null;
      this.tierId = tier.id;
      if (had) {
        this._reset();
        this._makeLayers();
      }
    }
    const far = TIER[tier.id].far * tier.dist;
    // alpine instances in range: cycle k covers [k * CYCLE, k * CYCLE + ALPINE_LEN]
    const k0 = Math.max(0, Math.floor((camS - ALPINE_LEN - 200) / CYCLE_LEN));
    const k1 = Math.max(0, Math.floor((camS + far + 50) / CYCLE_LEN));
    for (let k = k0; k <= k1; k++) {
      const S0 = k * CYCLE_LEN;
      const inRange = camS > S0 - far - 50 && camS < S0 + ALPINE_LEN + 200;
      if (inRange && !this.insts.has(k)) this._spawn(k, tier);
    }
    for (const [k, inst] of this.insts) {
      if (camS > inst.S0 + ALPINE_LEN + 260 || camS < inst.S0 - far - 400) this._drop(k, inst);
      else if (inst.ready) this._window(inst, camS, tier);
    }
  }

  _spawn(k, tier) {
    const inst = { cycle: k, S0: k * CYCLE_LEN, ready: false, dead: false, chunks: new Map(), marks: new Map(), lifts: [], stores: null };
    this.insts.set(k, inst);
    const T = this.T;
    const height = (s, u) => this._height(s, u);
    const self = this;
    sliceJob(
      `alpine:scatter:${k}`,
      (function* () {
        const data = yield* scatterAlpineGen(T, height, k, tier.density);
        if (inst.dead) return;
        // bucket near props by chunk; far trees go to the instanced stores
        const byChunk = new Map();
        const add = (rec, kind) => {
          const ci = Math.floor(rec.s / CHUNK);
          let b = byChunk.get(ci);
          if (!b) byChunk.set(ci, (b = []));
          b.push([kind, rec]);
        };
        const flank = [];
        const grove = [];
        for (const t of data.trees) {
          if (t.d < NEAR_D || t.hero) {
            add(t, 'tree');
            flank.push(t);
          } else grove.push(t);
        }
        yield;
        for (const r of data.rocks) add(r, 'rock');
        for (const r of data.drifts) add(r, 'drift');
        for (let i = 0; i < data.poles.length; i++) add({ ...data.poles[i], next: data.poles[i + 1] || null }, 'pole');
        inst.byChunk = byChunk;
        inst.stores = {
          flankMid: makeStore(flank.slice(), 1),
          grove: makeStore(grove.slice(), 1),
          flankFar: null,
        };
        yield;
        inst.stores.groveFar = makeStore(grove, 2);
        inst.stores.flankFar = makeStore(flank, 2);
        inst.ready = true;
        self._window(inst, self._camS(), self._tier());
        self._buildRange(inst, TIER[tier.id]);
      })()
    );
  }

  _drop(k, inst) {
    inst.dead = true;
    for (const c of inst.chunks.values()) this._removeEntry(c);
    for (const c of inst.marks.values()) this._removeEntry(c);
    this._dropRange(inst);
    this.insts.delete(k);
  }

  _removeEntry(c) {
    c.dead = true;
    if (c.lit) (c.layer || this.near).remove(c.lit);
    if (c.glow) this.glow.remove(c.glow);
    c.lit = c.glow = null;
  }

  /** Keep near chunks and set pieces in their windows (build ahead, drop behind). */
  _window(inst, camS, tier) {
    const cfg = TIER[tier.id];
    const a = camS - BEHIND;
    const b = camS + cfg.near * Math.max(0.6, tier.dist);
    const c0 = Math.floor(Math.max(a, inst.S0) / CHUNK);
    const c1 = Math.floor(Math.min(b, inst.S0 + ALPINE_LEN) / CHUNK);
    for (const [ci, c] of inst.chunks) {
      if (ci < c0 || ci > c1) {
        this._removeEntry(c);
        inst.chunks.delete(ci);
      }
    }
    for (let ci = c0; ci <= c1; ci++) {
      if (inst.chunks.has(ci)) continue;
      const items = inst.byChunk.get(ci);
      const c = { ci, dead: false, lit: null, glow: null, built: false };
      inst.chunks.set(ci, c);
      if (!items) {
        c.built = true;
        continue;
      }
      this._buildChunk(inst, c, items, cfg.nearLod);
    }
    // set pieces: load from far out, drop once well behind
    const pieces = this._pieces(inst);
    for (const pc of pieces) {
      const sA = inst.S0 + pc.s0;
      const sB = inst.S0 + pc.s1;
      const want = camS > sA - cfg.marks && camS < sB + LANDMARK_BEHIND;
      const have = inst.marks.get(pc.key);
      if (want && !have) {
        const c = { key: pc.key, dead: false, lit: null, glow: null, built: false, layer: this.pieces };
        inst.marks.set(pc.key, c);
        this._buildPiece(inst, c, pc);
      } else if (!want && have) {
        this._removeEntry(have);
        inst.marks.delete(pc.key);
      }
    }
  }

  _pieces(inst) {
    if (inst.pieceList) return inst.pieceList;
    const L = [];
    L.push({ key: 'lodge', s0: LODGE.ls - 12, s1: LODGE.ls + 12, kind: 'lodge', data: LODGE });
    CHALETS.forEach((c, i) => L.push({ key: `chalet${i}`, s0: c.ls - 8, s1: c.ls + 8, kind: 'chalet', data: c }));
    LIFTS.forEach((l, i) => L.push({ key: `lift${i}`, s0: l.pts[0][0], s1: l.pts[l.pts.length - 1][0], kind: 'lift', data: l }));
    SNOWCATS.forEach((c, i) => L.push({ key: `cat${i}`, s0: c.ls - 4, s1: c.ls + 4, kind: 'cat', data: c }));
    inst.pieceList = L;
    return L;
  }

  _buildChunk(inst, c, items, nearLod) {
    const self = this;
    sliceJob(
      `alpine:chunk:${inst.cycle}:${c.ci}`,
      (function* () {
        const parts = { lit: new Part(), glow: new Part() };
        let n = 0;
        for (const [kind, rec] of items) {
          if (c.dead || inst.dead) return;
          if (kind === 'tree') writeTree(parts, rec, nearLod);
          else if (kind === 'rock') writeRock(parts, rec);
          else if (kind === 'drift') writeDrift(parts, rec);
          else if (kind === 'pole') writePole(parts, rec, rec.next);
          if (++n % 2 === 0) yield;
        }
        yield;
        if (c.dead || inst.dead) return;
        const lit = parts.lit.empty ? null : parts.lit.build();
        yield;
        const glow = parts.glow.empty ? null : parts.glow.build();
        yield;
        if (c.dead || inst.dead) return;
        self._commit(c, lit, glow);
      })()
    );
  }

  _buildPiece(inst, c, pc) {
    const self = this;
    const T = this.T;
    const height = (s, u) => this._height(s, u);
    sliceJob(
      `alpine:piece:${inst.cycle}:${pc.key}`,
      (function* () {
        yield;
        if (c.dead || inst.dead) return;
        const parts = { lit: new Part(), glow: new Part() };
        const d = pc.data;
        if (pc.kind === 'lodge') yield* buildLodge(parts, T, height, { s: inst.S0 + d.ls, u: d.u, len: d.len, dep: d.dep, floors: 2, side: -1, seed: inst.cycle + 1 });
        else if (pc.kind === 'chalet') yield* buildLodge(parts, T, height, { s: inst.S0 + d.ls, u: d.u, len: d.len, dep: d.dep, floors: 1, side: d.side, seed: inst.cycle + 3 + d.ls });
        else if (pc.kind === 'cat') yield* buildSnowcat(parts, T, height, d, inst.S0);
        else if (pc.kind === 'lift') {
          const { path } = yield* buildLift(parts, T, height, d, inst.S0);
          if (c.dead || inst.dead) return;
          inst.lifts.push(liftPath(path, inst.S0 + pc.s0, inst.S0 + pc.s1, d.id));
        }
        yield;
        if (c.dead || inst.dead) return;
        const lit = parts.lit.empty ? null : parts.lit.build();
        yield;
        const glow = parts.glow.empty ? null : parts.glow.build();
        yield;
        if (c.dead || inst.dead) return;
        self._commit(c, lit, glow);
      })()
    );
  }

  /** Vista dressing for one alpine instance: one massif per slice step into the range layer. */
  _buildRange(inst, cfg) {
    const self = this;
    const T = this.T;
    const height = (s, u) => this._height(s, u);
    inst.range = [];
    // low tier: the range shares the set-piece layer (no extra draw; plain kit haze)
    const layer = cfg.rangeInPieces ? this.pieces : this.range;
    inst.rangeLayer = layer;
    sliceJob(
      `alpine:range:${inst.cycle}`,
      (function* () {
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const up = new THREE.Vector3(0, 1, 0);
        const sc = new THREE.Vector3(1, 1, 1);
        const p = new THREE.Vector3();
        // low tier: the range rides in the set-piece layer (no anchor sink), so it keeps only the
        // near foothills (ridges would poke spurs through the vista ring, and cost triangles)
        const count = RANGE.length + (layer === self.range ? RIDGES.length : 0);
        for (let i = 0; i < count; i++) {
          yield;
          if (inst.dead) return;
          let geo;
          let s;
          let base;
          let u = 0;
          if (i < RANGE.length) {
            const [ls, uu, H, R, n, kind] = RANGE[i];
            u = uu;
            s = inst.S0 + ls;
            base = height(s, u);
            for (let a = 0; a < 8; a++) base = Math.min(base, height(s + Math.cos(a * 0.785) * 0.8 * R, u + Math.sin(a * 0.785) * 0.8 * R));
            const hill = kind === 'hill';
            geo = massifGeo({
              H,
              R,
              n,
              seed: inst.cycle * 131 + i * 17 + 5,
              snow: hill ? 0.7 : 0.5,
              p: hill ? 0.85 : 1.18,
              subs: hill ? 1 : 2,
              forest: Math.round((hill ? 260 : 70) * cfg.rangeForest),
              treeH: hill ? 24 : 26,
              forestTop: hill ? 0.72 : 0.36,
              rock: !hill,
              NR: cfg.rangeNR,
            });
          } else {
            // crest-line ridge: summits carry their own lateral offsets (u), origin on the centreline
            const r = RIDGES[i - RANGE.length];
            s = inst.S0 + r.ls;
            base = ridgeBase(r, inst.S0, height);
            geo = ridgeGeo({
              summits: r.summits,
              endL: r.endL,
              seed: inst.cycle * 131 + i * 17 + 5,
              snow: r.snow ?? 0.45,
              forest: Math.round(110 * (r.forest ?? 1) * cfg.rangeForest),
              treeH: 26,
              forestTop: r.snow ? 0.42 : 0.34,
              NZ: cfg.rangeNR + 4,
              sub: cfg.rangeNR > 8 ? 5 : cfg.rangeNR > 6 ? 4 : 3,
            });
          }
          yield;
          if (inst.dead) return;
          if (layer === self.range) {
            // anchor for the vista-ring sink (rangeMat): the massif's centre / the ridge's middle summit
            const ax = T.centerX(s) + (i < RANGE.length ? u : RIDGES[i - RANGE.length].summits[1][0]);
            const uv = geo.attributes.uv;
            for (let k = 0; k < uv.count; k++) uv.setXY(k, ax, -s);
            geo.userData.atlasUv = true;
          }
          const part = new Part();
          p.set(T.centerX(s) + u, base, -s);
          q.setFromAxisAngle(up, 0);
          m.compose(p, q, sc);
          part.geo(geo, m, null);
          geo.dispose();
          yield;
          if (inst.dead) return;
          if (inst.dropRange) return;
          const e = layer.add(part.build());
          if (e) inst.range.push(e);
        }
      })()
    );
  }

  _dropRange(inst) {
    inst.dropRange = true;
    if (inst.range) for (const e of inst.range) inst.rangeLayer.remove(e);
    inst.range = null;
  }

  /** Show the range only while the alpine far layer is up; sink it with the hand-off fade. */
  _rangeVis(tr) {
    const mesh = this.range.mesh;
    if (!tr || !tr.farId) return;
    const on = tr.farId === 'alpine' && tr.farVis > 0.002;
    if (!on) {
      // low tier (range in the set-piece layer): drop it for good once the camera has left
      const camS = this._camS();
      for (const inst of this.insts.values()) if (inst.rangeLayer === this.pieces && inst.range && camS > inst.S0 + ALPINE_LEN / 2) this._dropRange(inst);
    }
    if (!on) {
      mesh.visible = false;
      return;
    }
    const v = tr.farVis;
    const e = v * v * (3 - 2 * v);
    // and rise out of the valley floor as the camera comes down the upper slope (while the
    // massifs are still behind the vista ring), so no peak tip pokes through the far range
    let rise = 0;
    const camS = this._camS();
    for (const inst of this.insts.values()) {
      if (!inst.range) continue;
      const t = Math.min(1, Math.max(0, (camS - inst.S0 - RANGE_RISE[0]) / (RANGE_RISE[1] - RANGE_RISE[0])));
      rise = Math.max(rise, t * t * (3 - 2 * t));
    }
    mesh.position.y = -(1 - e) * RANGE_SINK - (1 - rise) * RANGE_RISE[2];
    mesh.visible = this.range.entries.length > 0;
  }

  _commit(c, lit, glow) {
    if (lit) c.lit = (c.layer || this.near).add(lit);
    if (glow) c.glow = this.glow.add(glow);
    // a chunk that did not fit stays 'unbuilt': the instanced mid pool draws its trees instead
    c.built = !lit || !!c.lit;
  }

  // -------------------------------------------------------------------------------------------
  // Instanced mid / far pines

  _bands(camS) {
    const tier = this._tier();
    const cfg = TIER[tier.id];
    const midEnd = camS + cfg.mid * tier.dist;
    const farEnd = camS + cfg.far * tier.dist;
    const back = camS - 40;
    const midR = [];
    const farR = [];
    for (const inst of this.insts.values()) {
      if (!inst.ready || !inst.stores) continue;
      const st = inst.stores;
      // flank pines: drawn by the merged near layer inside built chunks, by the mid pool in the
      // gaps (chunk still building) and beyond the near window
      let s = back;
      const spans = [];
      const cs = [...inst.chunks.values()].filter((c) => c.built).map((c) => c.ci).sort((x, y) => x - y);
      for (const ci of cs) {
        const a = ci * CHUNK;
        if (a > s) spans.push([s, Math.min(a, midEnd)]);
        s = Math.max(s, a + CHUNK);
      }
      if (s < midEnd) spans.push([s, midEnd]);
      for (const [a, b] of spans) {
        if (b <= a) continue;
        const ia = lower(st.flankMid, a);
        const ib = lower(st.flankMid, b);
        if (ib > ia) midR.push([st.flankMid, ia, ib]);
      }
      const fa = lower(st.flankFar, Math.max(midEnd, back));
      const fb = lower(st.flankFar, farEnd);
      if (fb > fa) farR.push([st.flankFar, fa, fb]);
      // groves: mid out to midEnd, far beyond
      const ga = lower(st.grove, back);
      const gb = lower(st.grove, midEnd);
      if (gb > ga) midR.push([st.grove, ga, gb]);
      const gc = lower(st.groveFar, Math.max(midEnd, back));
      const gd = lower(st.groveFar, farEnd);
      if (gd > gc) farR.push([st.groveFar, gc, gd]);
    }
    this.mid.fill(midR);
    this.far.fill(farR);
  }

  // -------------------------------------------------------------------------------------------
  // Chairs

  _animateChairs(camS) {
    const every = TIER[this._tier().id].chairEvery;
    let n = 0;
    if (!every) {
      // low tier: static lift (no chair draw; the kit stays at 5 draws)
      this.chairs.count = 0;
      this.chairs.visible = false;
      return;
    }
    const cap = 160;
    const M = this.chairs.instanceMatrix.array;
    for (const inst of this.insts.values()) {
      for (const L of inst.lifts) {
        if (camS < L.sA - 1100 || camS > L.sB + 150) continue;
        const count = Math.floor(L.total / (CHAIR_SPACING * every));
        const off = (this.time * CHAIR_SPEED + L.id * 7.3) % L.total;
        for (let k = 0; k < count && n < cap; k++) {
          const d = (off + k * (L.total / count)) % L.total;
          L.at(d, _p, _t);
          _z.set(_t.x, 0, _t.z).normalize();
          _x.crossVectors(_y, _z).normalize();
          _m.makeBasis(_x, _y, _z);
          _m.setPosition(_p);
          _m.toArray(M, n * 16);
          n++;
        }
      }
    }
    this.chairs.count = n;
    this.chairs.visible = n > 0;
    if (n) {
      this.chairs.instanceMatrix.clearUpdateRanges();
      this.chairs.instanceMatrix.addUpdateRange(0, n * 16);
      this.chairs.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this._reset();
    this.ctx.scene.remove(this.root);
    this.near.geometry.dispose();
    this.pieces.geometry.dispose();
    this.range.geometry.dispose();
    this.rangeMat.dispose();
    this.glow.geometry.dispose();
    this.mid.mesh.dispose();
    this.far.mesh.dispose();
    this.chairs.dispose();
  }
}

/** Closed polyline with arc-length lookup. */
function liftPath(pts, sA, sB, id) {
  const cum = [0];
  const n = pts.length;
  for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + pts[i - 1].distanceTo(pts[i % n]));
  const total = cum[n];
  return {
    id,
    sA,
    sB,
    total,
    at(d, out, tan) {
      let lo = 0;
      let hi = n;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] <= d) lo = mid;
        else hi = mid;
      }
      const a = pts[lo];
      const b = pts[(lo + 1) % n];
      const t = (d - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo]);
      out.copy(a).lerp(b, t);
      tan.subVectors(b, a);
      return out;
    },
  };
}

