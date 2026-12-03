// Tag spots (plan, "Paint the yard"): twelve faint grey outline panels. When the rider passes within 2.5 m one
// sprays in over 0.5 s (the outline fades out, a piece fades in) with a mist of its colours. One mesh with the
// decal atlas; the fade is the vertex colour's green channel, which the decal shader multiplies into alpha.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createJunkMaterial } from './junk.js';
import { decalQuad } from './props/decals.js';
import { atlasRect, ATLAS_WORDS, WORD_STYLES } from './graffiti.js';
import { TAG_ZONES } from '../park/zones.js';
import { SOLIDS } from '../park/solids.js';
import { baseAt } from '../park/terrain.js';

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
  const parts = [];
  const tags = TAG_ZONES.map((t, i) => {
    const { centre, normal } = tagPlacement(t);
    const word = ATLAS_WORDS[(i * 5 + 3) % ATLAS_WORDS.length];
    const sprayed = done.includes(t.id);
    parts.push(decalQuad(centre, normal, TAG.W, TAG.H, atlasRect('TAG'), { colour: [1, sprayed ? 0 : 1, 1], junk: [0.2, 0.3, 0] }));
    parts.push(decalQuad(centre.clone().addScaledVector(normal, 0.01), normal, TAG.W, TAG.H, atlasRect(word), { colour: [1, sprayed ? 1 : 0, 1], junk: [0.2, 0.4, 0] }));
    return { ...t, index: i, word, centre, normal, t: sprayed ? TAG.SPRAY_TIME : -1, done: sprayed };
  });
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
    mesh, tags,
    doneIds: () => tags.filter((t) => t.done).map((t) => t.id),
    /** Start spraying a tag; returns it (with its colours for the mist), or null if it was done. */
    spray(id) {
      const t = tags.find((o) => o.id === id);
      if (!t || t.done) return null;
      t.done = true; t.t = 0;
      return { ...t, colours: WORD_STYLES[t.word].colours.concat([WORD_STYLES[t.word].halo]) };
    },
    update(dt) {
      for (const t of tags) {
        if (t.t < 0 || t.t >= TAG.SPRAY_TIME) continue;
        t.t = Math.min(TAG.SPRAY_TIME, t.t + dt);
        setFade(t.index, t.t / TAG.SPRAY_TIME);
      }
    },
  };
}
