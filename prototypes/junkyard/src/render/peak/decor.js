// PEAK PARK: our own Tripo decorations (project files peakpark-decor-tripo/): houses, eagles, red pillars, gate frames, helipads, parked cars, a
// prayer-flag pole and the snow fence runs that Shredders' Peak Park has and ours did not (GAP_TABLE.md).
//
//   const decor = await buildPeakDecor({ scene, castLayer });   // null when off (?decor=0), not Peak Park, or the binary is missing
//   decor.update(camera);                                        // every frame (lookScene.js): which instances draw, and at which LOD
//
// Models: public/assets/peak/tripo_decor.bin (tools/peakpark/assets/decor2bin.mjs: 8 models, two LODs each, quantised) and one shared 1024^2 atlas,
// tripo_decor[_md].ktx2 / _md.png through loadPeakTexture (a placeholder at once, the compressed texture swapped in when it arrives).
// Placements: src/park/layout/threelines/data/peakDecor.js (tools/peakpark/decor-place.mjs). Each piece stands on the snow at the lowest ground
// under its footprint, a little sunk.
// Drawing: one InstancedMesh per model and LOD (at most 16 draws, 8 more in the near shadow map for LOD0), one material: junk.js's PEAK PARK AAA
// program with the atlas as base colour (JJ_DECOR_MAP), so the decorations take the same sun, shadows, terrain shadow, haze and grade as the rest
// of the scenery. An instance draws at LOD0 within NEAR m of the camera, LOD1 to FAR m (LIGHT.PROPS_FAR, as the streamed scenery), else not at all;
// the instance lists are rewritten only when an instance changes band (hysteresis HYST m).
import * as THREE from 'three';
import { loadPeakTexture, fetchBinary } from './textures.js';
import { PERF } from './tables/perf.js';
import { classValue } from './propsShading.js';
import { createJunkMaterial } from '../junk.js';
import { groundAt } from '../../park/terrain.js';
import { LIGHT } from '../../config.js';
import { DECOR_MODELS, DECOR_ITEMS } from '../../park/layout/threelines/data/peakDecor.js';

export const DECOR = { NEAR: 110, FAR: LIGHT.PROPS_FAR ?? 320, HYST: 8, SINK: 0.15, SINK_FENCE: 0.06 };

/** Parse tripo_decor.bin (format: tools/peakpark/assets/decor2bin.mjs) -> Map name -> [BufferGeometry LOD0, LOD1] (indexed; position, normal, uv). */
export function parseDecorBin(ab) {
  const dv = new DataView(ab);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'TDEC') throw new Error('tripo_decor.bin: bad magic');
  if (dv.getUint32(4, true) !== 1) throw new Error(`tripo_decor.bin: version ${dv.getUint32(4, true)}`);
  const n = dv.getUint32(8, true), out = new Map();
  let o = 12;
  const pad = () => { o = (o + 3) & ~3; };
  for (let m = 0; m < n; m++) {
    const len = dv.getUint8(o); o += 1;
    let name = ''; for (let i = 0; i < len; i++) name += String.fromCharCode(dv.getUint8(o + i));
    o += len; pad();
    const mn = [0, 1, 2].map((i) => dv.getFloat32(o + i * 4, true)), mx = [0, 1, 2].map((i) => dv.getFloat32(o + 12 + i * 4, true)); o += 24;
    const lods = dv.getUint32(o, true); o += 4;
    const geos = [];
    for (let l = 0; l < lods; l++) {
      const nv = dv.getUint32(o, true), ni = dv.getUint32(o + 4, true); o += 8;
      const p = new Float32Array(nv * 3), nr = new Int8Array(nv * 3), uv = new Uint16Array(nv * 2);
      for (let i = 0; i < nv; i++, o += 16) {
        for (let c = 0; c < 3; c++) p[i * 3 + c] = mn[c] + (dv.getUint16(o + c * 2, true) / 65535) * (mx[c] - mn[c]);
        for (let c = 0; c < 3; c++) nr[i * 3 + c] = dv.getInt8(o + 6 + c);
        uv[i * 2] = dv.getUint16(o + 10, true); uv[i * 2 + 1] = dv.getUint16(o + 12, true);
      }
      const idx = new Uint16Array(ni);
      for (let i = 0; i < ni; i++, o += 2) idx[i] = dv.getUint16(o, true);
      pad();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nr, 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.name = `decor:${name}:lod${l}`;
      geos.push(g);
    }
    out.set(name, geos);
  }
  return out;
}

/** Is the decoration layer on for this page? Peak Park only (the map whose data has peakDecor), ?decor=0 turns it off. */
export function decorWanted(params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '')) {
  return params.get('decor') !== '0';
}

/** The world placement of every item: { model, matrix (THREE.Matrix4), x, z (three.js world), r (footprint radius) }. Ground from `ground(px, pz)`. */
export function decorPlacements(ground = groundAt) {
  const out = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const it of DECOR_ITEMS) {
    const M = DECOR_MODELS[it[0]], [, px, pz, yaw] = it;
    const fence = M.name === 'fence';
    const s = it[4] ?? M.s, sy = fence ? s : (M.sy ?? M.s);
    // the lowest snow under the footprint (centre, corners, edge middles), so no piece floats on a slope
    const c = Math.cos(yaw), sn = Math.sin(yaw), hx = M.foot[0] * s, hz = M.foot[1] * s;
    let y = Infinity;
    for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const lx = a * hx, lz = b * hz; // local (x, z) -> three (x c + z s, -x s + z c); map pz = -three z
      y = Math.min(y, ground(px + lx * c + lz * sn, pz - (-lx * sn + lz * c)));
    }
    y -= fence ? DECOR.SINK_FENCE : DECOR.SINK;
    q.setFromAxisAngle(up, yaw);
    m.compose(new THREE.Vector3(px, y, -pz), q, new THREE.Vector3(s, sy, s));
    out.push({ model: M.name, matrix: m.clone(), x: px, z: -pz, y, r: Math.hypot(hx, hz) });
  }
  return out;
}

export async function buildPeakDecor({ scene, castLayer = null, tier } = {}) {
  if (!decorWanted() || !DECOR_ITEMS.length) return null;
  let geos;
  try { geos = parseDecorBin(await fetchBinary(new URL(PERF.texturePath + 'tripo_decor.bin', document.baseURI).href)); } catch (e) { console.warn('peak decor:', e?.message || e); return null; }
  // high loads the 1024^2 atlas, low and medium the 512^2 one (PERF.mdTiers), the image fallback always the 512^2 PNG
  const map = loadPeakTexture('tripo_decor', { colour: true, repeat: false, md: true, tier, fallback: [150, 140, 130, 255] });
  const mat = createJunkMaterial({ name: 'Decor', decorMap: map, aaa: true });
  // every vertex: white colour (the atlas is the base colour), class 'painted' (prop_detail's fine grain, no rock or wood remap), no added snow cap
  // (the models carry their own snow)
  mat.defaultAttributeValues = { ...mat.defaultAttributeValues, color: [1, 1, 1], junk: [classValue('painted'), 1, 0] };
  const items = decorPlacements();
  const group = new THREE.Group();
  group.name = 'peak:decor';
  const sets = [];
  for (const [name, [g0, g1]] of geos) {
    const mine = items.filter((it) => it.model === name);
    if (!mine.length) continue;
    const lods = [g0, g1].map((g, l) => {
      const im = new THREE.InstancedMesh(g, mat, mine.length);
      im.name = `decor:${name}:lod${l}`;
      im.count = 0;
      im.frustumCulled = false; // (the instance list is already cut to FAR m round the camera; a moving bound would cost more than it saves)
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (l === 0 && castLayer !== null) im.layers.enable(castLayer);
      im.userData.decor = true;
      group.add(im);
      return im;
    });
    sets.push({ name, items: mine, band: new Int8Array(mine.length).fill(-1), lods });
  }
  scene.add(group);
  const stats = { instances: items.length, drawn: [0, 0], tris: 0 };
  const cam = new THREE.Vector3();
  function update(camera) {
    camera.getWorldPosition(cam);
    let tris = 0; stats.drawn = [0, 0];
    for (const S of sets) {
      let changed = false;
      for (let i = 0; i < S.items.length; i++) {
        const it = S.items[i], d = Math.hypot(it.x - cam.x, it.z - cam.z) - it.r, b0 = S.band[i];
        // the band with hysteresis: 0 near, 1 far, 2 hidden
        const near = DECOR.NEAR + (b0 === 0 ? DECOR.HYST : 0), far = DECOR.FAR + (b0 !== 2 && b0 >= 0 ? DECOR.HYST : 0);
        const b = d < near ? 0 : d < far ? 1 : 2;
        if (b !== b0) { S.band[i] = b; changed = true; }
      }
      if (changed) for (let l = 0; l < 2; l++) {
        const im = S.lods[l]; let k = 0;
        for (let i = 0; i < S.items.length; i++) if (S.band[i] === l) im.setMatrixAt(k++, S.items[i].matrix);
        im.count = k; im.instanceMatrix.needsUpdate = true;
        im.visible = k > 0;
      }
      for (let l = 0; l < 2; l++) { stats.drawn[l] += S.lods[l].count; tris += S.lods[l].count * S.lods[l].geometry.index.count / 3; }
    }
    stats.tris = tris;
  }
  group.userData.stats = stats;
  return { group, update, stats, material: mat };
}
