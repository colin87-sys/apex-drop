// APEX DROP — toy rider runtime: load skinned parts, merge them into one SkinnedMesh with one shared
// palette material, and bind it to the game's procedural joints (see rig.js).
//
//   const parts = await Promise.all(urls.map(loadToyPart));
//   const rider = buildToyRider(parts, { joints, root, colourway });
//   root.add(rider.group);           // root = the object the joints are posed in (rider.js bodyGroup)
//   rider.setExpression('happy');
//
// The body is ONE draw call (stock MeshStandardMaterial named 'Wearables', palette textures +
// vertex-colour AO). The visor screen is a second tiny skinned mesh with the eye expression atlas.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TOY_BONES, TOY_REST, TOY_BIND_ROT } from './rig.js';
import { GRID_H, TEX_H, TOY_PARTS, TOY_SLOTS, getToyMaterial, resolvePartColours, paletteData } from './palette.js';
import { getEyeAtlas, EXPRESSIONS } from './eyes.js';

let _loader = null;
const _partCache = new Map();

/** Load + normalise one toy part .glb. Cached per URL. */
export function loadToyPart(url) {
  if (_partCache.has(url)) return _partCache.get(url);
  _loader = _loader || new GLTFLoader();
  const p = new Promise((resolve, reject) => {
    _loader.load(url, (gltf) => {
      try { resolve(extractToyPart(gltf.scene, url)); } catch (e) { reject(e); }
    }, undefined, reject);
  }).catch((e) => { _partCache.delete(url); throw e; });
  _partCache.set(url, p);
  return p;
}

function parseExtra(v) {
  if (typeof v !== 'string') return v || null;
  try { return JSON.parse(v); } catch { return null; }
}

/** Convert a skinned glTF scene into { body, screen, palette, screenInfo } with joints in TOY_BONES order. */
export function extractToyPart(scene, label = 'part') {
  scene.updateMatrixWorld(true);
  let body = null, screen = null, palette = {}, screenInfo = null;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const geo = remapSkin(o, label);
    const isScreen = /screen/i.test(o.name) || /screen/i.test(o.material?.name || '');
    const ud = o.userData || {};
    if (ud.toyPalette) palette = { ...palette, ...parseExtra(ud.toyPalette) };
    if (ud.toyScreen) screenInfo = parseExtra(ud.toyScreen);
    if (isScreen) screen = geo;
    else body = body ? mergeGeometries([body, geo]) : geo;
  });
  if (!body) throw new Error(`toy part ${label}: no body mesh`);
  return { body, screen, palette, screenInfo };
}

function remapSkin(mesh, label) {
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  const n = src.getAttribute('position').count;
  // bake the mesh's own node transform (normally identity) into the geometry
  const m = mesh.matrixWorld;
  const pos = src.getAttribute('position').clone();
  const nrm = src.getAttribute('normal')?.clone();
  pos.applyMatrix4(m);
  if (nrm) nrm.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(m));
  g.setAttribute('position', toFloat(pos, 3));
  if (nrm) g.setAttribute('normal', toFloat(nrm, 3)); else g.computeVertexNormals();
  const uv = src.getAttribute('uv');
  g.setAttribute('uv', uv ? toFloat(uv, 2) : new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  const col = src.getAttribute('color');
  const c = new Float32Array(n * 3).fill(1);
  if (col) for (let i = 0; i < n; i++) { c[i * 3] = col.getX(i); c[i * 3 + 1] = col.getY(i); c[i * 3 + 2] = col.getZ(i); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  // joints: glTF skin order -> TOY_BONES order by bone name
  const si = src.getAttribute('skinIndex'), sw = src.getAttribute('skinWeight');
  const map = [];
  const bones = mesh.isSkinnedMesh ? mesh.skeleton.bones : [];
  bones.forEach((b, i) => { map[i] = TOY_BONES.indexOf(b.name); });
  const J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  const headIdx = TOY_BONES.indexOf('head');
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      const bi = si ? si.getComponent(i, k) : 0;
      const w = sw ? sw.getComponent(i, k) : k === 0 ? 1 : 0;
      const t = map[bi] ?? -1;
      J[i * 4 + k] = t >= 0 ? t : headIdx;
      W[i * 4 + k] = t >= 0 || !si ? w : 0;
      sum += W[i * 4 + k];
    }
    if (sum <= 0) { W[i * 4] = 1; J[i * 4] = headIdx; sum = 1; }
    for (let k = 0; k < 4; k++) W[i * 4 + k] /= sum;
  }
  if (!si) console.warn(`toy part ${label}: ${mesh.name} has no skin`);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  // _part (palette row) derived from the uv, for instanced/batched renderers
  const part = new Uint8Array(n);
  const uva = g.getAttribute('uv');
  for (let i = 0; i < n; i++) part[i] = Math.max(0, Math.min(GRID_H - 1, Math.floor(uva.getY(i) * GRID_H)));
  g.setAttribute('_part', new THREE.Uint8BufferAttribute(part, 1));
  g.setIndex(src.index ? Array.from(src.index.array) : null);
  return g;
}

function toFloat(attr, size) {
  const a = new Float32Array(attr.count * size);
  for (let i = 0; i < attr.count; i++) for (let k = 0; k < size; k++) a[i * size + k] = attr.getComponent(i, k);
  return new THREE.Float32BufferAttribute(a, size);
}

/** Move a piece's palette uvs into its slot's block of rows (head 0, top 1, bottom 2, feet 3). */
function toSlot(geo, slot) {
  const g = geo.clone();
  const uv = g.getAttribute('uv');
  const part = g.getAttribute('_part');
  for (let i = 0; i < uv.count; i++) {
    const row = Math.max(0, Math.min(GRID_H - 1, Math.floor(uv.getY(i) * GRID_H)));
    uv.setY(i, (slot * GRID_H + row + 0.5) / TEX_H);
    part.setX(i, slot * GRID_H + row);
  }
  return g;
}

/** Concatenate geometries that share the same attribute set (indexed). */
export function mergeGeometries(list) {
  const geos = list.filter(Boolean);
  const out = new THREE.BufferGeometry();
  const names = Object.keys(geos[0].attributes);
  let vtot = 0, itot = 0;
  for (const g of geos) { vtot += g.getAttribute('position').count; itot += g.index ? g.index.count : g.getAttribute('position').count; }
  for (const name of names) {
    const a0 = geos[0].getAttribute(name);
    const arr = new a0.array.constructor(vtot * a0.itemSize);
    let o = 0;
    for (const g of geos) {
      const a = g.getAttribute(name);
      if (a) arr.set(a.array, o);
      o += g.getAttribute('position').count * a0.itemSize;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, a0.itemSize, a0.normalized));
  }
  const idx = new Uint32Array(itot);
  let io = 0, vo = 0;
  for (const g of geos) {
    const n = g.getAttribute('position').count;
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; }
    else for (let i = 0; i < n; i++) idx[io++] = i + vo;
    vo += n;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

/** Put the joints into the toy bind pose (positions from TOY_REST, A-pose rotations). */
export function applyToyBindPose(joints) {
  for (const b of TOY_BONES) {
    const j = joints[b];
    if (!j) continue;
    j.position.fromArray(TOY_REST[b]);
    const r = TOY_BIND_ROT[b] || [0, 0, 0];
    j.rotation.set(r[0], r[1], r[2]);
  }
}

/** Toy rest positions without the A-pose (what gameplay poses rotate from). */
export function applyToyRestPositions(joints) {
  for (const b of TOY_BONES) if (joints[b]) joints[b].position.fromArray(TOY_REST[b]);
}

const _mergedCache = new Map();

/**
 * Build a rider from loaded parts.
 *   joints: { hips, torso, head, hipL, kneeL, ... } Object3Ds posed in `root` space
 *   root:   the common ancestor the rider group will be added to (joint poses are relative to it)
 *   colourway: null | 'signature' | { primary, secondary, accent, emissive, metal }
 */
export function buildToyRider(parts, { joints, root, colourway = null, key = null, expression = null } = {}) {
  const cacheKey = key;
  let body = cacheKey && _mergedCache.get(cacheKey);
  if (!body) {
    body = mergeGeometries(parts.map((p, slot) => toSlot(p.body, slot)));
    if (cacheKey) _mergedCache.set(cacheKey, body);
  }
  const slotColours = (cw) => parts.map((p) => resolvePartColours(p.palette || {}, cw && !cw.signature ? cw : null));
  const colours = slotColours(colourway);
  const material = getToyMaterial(colours);

  // bones riding on the procedural joints
  const saved = TOY_BONES.map((b) => joints[b] && { p: joints[b].position.clone(), r: joints[b].rotation.clone() });
  applyToyBindPose(joints);
  root.updateMatrixWorld(true);
  const bones = TOY_BONES.map((b) => {
    const bone = new THREE.Bone();
    bone.name = `toy_${b}`;
    joints[b].add(bone);
    return bone;
  });
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  const group = new THREE.Group();
  group.name = 'ToyRider';
  root.add(group);
  group.updateMatrixWorld(true);
  const mesh = new THREE.SkinnedMesh(body, material);
  mesh.name = 'toy:body';
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  group.add(mesh);
  group.updateMatrixWorld(true);
  mesh.bind(skeleton, mesh.matrixWorld);

  let screenMesh = null, screenMat = null;
  const headPart = parts.find((p) => p.screen);
  if (headPart) {
    const info = headPart.screenInfo || {};
    screenMat = makeScreenMaterial(info.colour || colours[parts.indexOf(headPart)].glow, expression || info.eyes || 'dot');
    screenMesh = new THREE.SkinnedMesh(headPart.screen, screenMat);
    screenMesh.name = 'toy:screen';
    screenMesh.frustumCulled = false;
    group.add(screenMesh);
    group.updateMatrixWorld(true);
    screenMesh.bind(skeleton, screenMesh.matrixWorld);
  }

  // restore the caller's pose (positions keep the toy proportions)
  TOY_BONES.forEach((b, i) => { if (saved[i]) joints[b].rotation.copy(saved[i].r); });
  applyToyRestPositions(joints);

  return {
    group, mesh, screen: screenMesh, skeleton, material, colours,
    palette: paletteData(colours),
    setExpression(name) { if (screenMat) setScreenExpression(screenMat, name); },
    setColourway(cw) {
      mesh.material = getToyMaterial(slotColours(cw));
    },
    dispose() {
      root.remove(group);
      bones.forEach((b) => b.parent && b.parent.remove(b));
      // per-rider GPU resources: the bone texture and the screen's own atlas copy (geometry and the
      // palette material are shared through caches and stay)
      skeleton.dispose();
      screenMat?.map?.dispose();
      screenMat?.dispose();
    },
  };
}

function makeScreenMaterial(colour, expression) {
  const atlas = getEyeAtlas();
  const tex = atlas.texture.clone();
  tex.needsUpdate = true;
  const m = new THREE.MeshBasicMaterial({ name: 'ToyScreen', map: tex, color: new THREE.Color(colour).multiplyScalar(2.2) });
  m.userData.atlas = atlas;
  setScreenExpression(m, expression);
  return m;
}

export function setScreenExpression(material, name) {
  const atlas = material.userData.atlas;
  const i = Math.max(0, EXPRESSIONS.indexOf(name));
  const t = material.map;
  t.repeat.set(1 / atlas.cols, 1 / atlas.rows);
  t.offset.set((i % atlas.cols) / atlas.cols, 1 - (Math.floor(i / atlas.cols) + 1) / atlas.rows);
  material.userData.expression = EXPRESSIONS[i];
}

/** Static posed copy (CPU skinned) as a plain BufferGeometry with _part kept, for instancing far riders. */
export function bakePosedGeometry(skinnedMesh) {
  const src = skinnedMesh.geometry;
  const out = new THREE.BufferGeometry();
  const n = src.getAttribute('position').count;
  const pos = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  skinnedMesh.skeleton.update();
  for (let i = 0; i < n; i++) {
    skinnedMesh.getVertexPosition(i, v);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const k of ['uv', 'color', '_part']) if (src.getAttribute(k)) out.setAttribute(k, src.getAttribute(k).clone());
  out.setIndex(src.index.clone());
  out.computeVertexNormals();
  return out;
}

export { TOY_PARTS };
