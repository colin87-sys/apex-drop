// THREE LINES' own dressing, in the code-made flat colours of the other real maps (PropBuilder): the roof bodies (stairs, decks, platforms) and the drawn-only
// meshes (rail bodies, molders) of the built records, each the pack's real mesh through its matrix. Ride meshes (take-offs, pads) are drawn by the snow tiles;
// rails by the shared rail props. One merged mesh per 160 m x 160 m cell, culled whole (the lookScene rule for every real map).
import * as THREE from 'three';
import { PropBuilder, lin } from './builder.js';
import { ROOFS } from '../../park/layout.js';
import { VISUALS } from '../../park/layout/threelines/index.js';

const COL = { roof: '#8C93A3', visual: '#6a6f7a' };
const m = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.12, cap: 0, ink: false, ...o });
const CELL = 160;
function geo(tri) {
  const n = tri.length, pos = new Float32Array(n);
  for (let i = 0; i < n; i += 3) { pos[i] = tri[i]; pos[i + 1] = tri[i + 1]; pos[i + 2] = -tri[i + 2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

export function buildThreeLinesProps() {
  const builders = {};
  const pick = (x, z) => (builders[`tl:${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`] ||= new PropBuilder());
  const draw = (tri, hex, o = {}) => {
    const by = new Map();
    for (let i = 0; i + 8 < tri.length; i += 9) {
      const cx = (tri[i] + tri[i + 3] + tri[i + 6]) / 3, cz = (tri[i + 2] + tri[i + 5] + tri[i + 8]) / 3, k = `${Math.floor(cx / CELL)}:${Math.floor(cz / CELL)}`;
      let a = by.get(k); if (!a) by.set(k, a = { x: cx, z: cz, t: [] });
      for (let j = 0; j < 9; j++) a.t.push(tri[i + j]);
    }
    for (const a of by.values()) pick(a.x, a.z).add(geo(a.t), m(hex, o));
  };
  for (const r of ROOFS) if (r.tri) draw(Array.from(r.tri), COL.roof, { cap: 0.4, ink: true });
  for (const v of VISUALS) draw(Array.from(v.tri), COL.visual, { cap: 0.3, ink: true });
  for (const k of Object.keys(builders)) if (!builders[k].parts.length) delete builders[k];
  return { builders };
}
