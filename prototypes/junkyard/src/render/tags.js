// Tag spots (plan, "Paint the yard"): twelve faint grey outline panels. When the rider passes within 2.5 m one
// sprays in over 0.5 s (the outline fades out, a piece fades in) with a mist of its colours. One mesh with the
// decal atlas; the fade is the vertex colour's green channel, which the decal shader multiplies into alpha.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createJunkMaterial } from './junk.js';
import { decalQuad } from './props/decals.js';
import { atlasRect, ATLAS_WORDS, WORD_STYLES } from './graffiti.js';
import { TAG_ZONES, LINE_TAG_ZONES } from '../park/zones.js';
import { SOLIDS } from '../park/solids.js';
import { baseAt } from '../park/terrain.js';
import { TAGS } from '../config.js';

// fun pass 1f: each lane's tag glow colour (the lane's paint)
const LANE_GLOW = { yard: '#F2B91E', main: '#FF2E88', courts: '#19D3F3' };

export const TAG = { W: 2.6, H: 1.3, SPRAY_TIME: 0.5 };
const NORMALS = { east: [1, 0, 0], west: [-1, 0, 0], north: [0, 0, 1], south: [0, 0, -1] };

/** Where each panel sits: centre (world) and normal. */
export function tagPlacement(t) {
  const n = new THREE.Vector3(...NORMALS[t.facing]);
  // a box face: hang the panel from the box's top; otherwise stand it on the base snow
  const inside = SOLIDS.find((s) => {
    const px = t.x - n.x * 0.3, pz = t.z + n.z * 0.3;
    return px > s.px0 && px < s.px1 && pz > s.pz0 && pz < s.pz1;
  });
  const y = inside ? inside.top - 1.3 : baseAt(t.x, t.z) + (t.height || 1.35);
  const centre = new THREE.Vector3(t.x, y, -t.z).addScaledVector(n, 0.05);
  return { centre, normal: n };
}

export function createTags(scene, atlas, { done = [] } = {}) {
  const parts = [], glowParts = [], postParts = [];
  const tags = [...TAG_ZONES, ...LINE_TAG_ZONES].map((t, i) => {
    const { centre, normal } = tagPlacement(t);
    const word = ATLAS_WORDS[(i * 5 + 3) % ATLAS_WORDS.length];
    // the lines' tags start fresh every run (fun pass 1f); the Garden's stay sprayed in the save
    const sprayed = !t.lane && done.includes(t.id);
    const k = t.scale || 1, W = TAG.W * k, H = TAG.H * k;
    parts.push(decalQuad(centre, normal, W, H, atlasRect('TAG'), { colour: [1, sprayed ? 0 : 1, 1], junk: [0.2, 0.3, 0] }));
    parts.push(decalQuad(centre.clone().addScaledVector(normal, 0.01), normal, W, H, atlasRect(word), { colour: [1, sprayed ? 1 : 0, 1], junk: [0.2, 0.4, 0] }));
    if (t.lane) {
      // a glowing frame behind the panel, and a post down to the snow (the board stands beside the line)
      const g = decalQuad(centre.clone().addScaledVector(normal, -0.03), normal, W + 0.7, H + 0.7, [0, 0, 1, 1]);
      const c = new THREE.Color(LANE_GLOW[t.lane]);
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [c.r, c.g, c.b]).flat(), 3));
      g.userData.tag = i;
      glowParts.push(g);
      const foot = baseAt(t.x, t.z) - 0.3, top = centre.y - H / 2;
      if (top - foot > 0.2) {
        const post = new THREE.BoxGeometry(0.16, top - foot, 0.16).translate(centre.x - normal.x * 0.1, (top + foot) / 2, centre.z - normal.z * 0.1);
        const n = post.attributes.position.count;
        post.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0.11, 0.12, 0.18]).flat(), 3));
        post.setAttribute('junk', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0.5, 0.2, 1]).flat(), 3));
        postParts.push(post.toNonIndexed());
      }
    }
    return { ...t, index: i, word, centre, normal, t: sprayed ? TAG.SPRAY_TIME : -1, done: sprayed };
  });
  // glow: one additive mesh; a tag's frame goes dark (black adds nothing) once it is sprayed
  let glow = null, glowCol = null;
  const glowBase = new Map();
  if (glowParts.length) {
    glowParts.forEach((g, k) => glowBase.set(g.userData.tag, k));
    const gg = mergeGeometries(glowParts.map((g) => { const h = new THREE.BufferGeometry(); h.setAttribute('position', g.getAttribute('position')); h.setAttribute('color', g.getAttribute('color')); return h; }));
    glowCol = gg.getAttribute('color');
    glowCol.setUsage(THREE.DynamicDrawUsage);
    glow = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true }));
    glow.name = 'tags:glow';
    glow.renderOrder = 1;
    scene.add(glow);
  }
  const glowColours = glowCol ? glowCol.array.slice() : null;
  const setGlow = (i, on) => {
    const k = glowBase.get(i);
    if (k === undefined) return;
    for (let v = 0; v < 6; v++) for (let c = 0; c < 3; c++) glowCol.array[(k * 6 + v) * 3 + c] = on ? glowColours[(k * 6 + v) * 3 + c] : 0;
    glowCol.needsUpdate = true;
  };
  if (postParts.length) {
    const posts = new THREE.Mesh(mergeGeometries(postParts), createJunkMaterial({ name: 'TagPosts' }));
    posts.name = 'tags:posts';
    scene.add(posts);
  }
  let time = 0;
  const geo = mergeGeometries(parts);
  const col = geo.getAttribute('color');
  col.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(geo, createJunkMaterial({ map: atlas, name: 'Tags', side: THREE.DoubleSide }));
  mesh.name = 'tags';
  mesh.renderOrder = 2;
  scene.add(mesh);

  const setFade = (i, k) => {
    // six vertices for the outline quad, then six for the piece
    for (let v = 0; v < 6; v++) { col.setY(i * 12 + v, 1 - k); col.setY(i * 12 + 6 + v, k); }
    col.needsUpdate = true;
  };
  return {
    mesh, tags, glow,
    doneIds: () => tags.filter((t) => t.done).map((t) => t.id),
    /** Start spraying a tag; returns it (with its colours for the mist), or null if it was done. */
    spray(id) {
      const t = tags.find((o) => o.id === id);
      if (!t || t.done) return null;
      t.done = true; t.t = 0;
      setGlow(t.index, false);
      return { ...t, colours: WORD_STYLES[t.word].colours.concat([WORD_STYLES[t.word].halo]) };
    },
    /** Fun pass 1f: a new run: the lines' tags back to their outlines and glowing. */
    resetLines() {
      for (const t of tags) if (t.lane && t.done) { t.done = false; t.t = -1; setFade(t.index, 0); setGlow(t.index, true); }
    },
    update(dt) {
      time += dt;
      if (glow) glow.material.opacity = 0.45 + 0.35 * Math.sin(time * Math.PI * 2 * TAGS.GLOW_HZ);
      for (const t of tags) {
        if (t.t < 0 || t.t >= TAG.SPRAY_TIME) continue;
        t.t = Math.min(TAG.SPRAY_TIME, t.t + dt);
        setFade(t.index, t.t / TAG.SPRAY_TIME);
      }
    },
  };
}
