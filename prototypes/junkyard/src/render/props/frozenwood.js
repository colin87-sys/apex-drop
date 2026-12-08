// FROZEN WOOD's own dressing, in the code-made flat colours of the other maps (PropBuilder); no game artwork, shapes from the spec's colliders only.
// Terrain-class surfaces are drawn by the snow tiles. Here: the roof bodies, every solid (boxes, hulls, poles), the 7,379 trees (solid capsules: a trunk rod and
// a flat cone crown) and the soft objects. One merged mesh per 160 m x 160 m cell (the 2-D cells), so a region out of view is culled whole and the far ones
// are hidden past PROPS_FAR (the lookScene rule for every real map). NOT GPU-instanced: PropBuilder merges per cell; the tree capsules are merged, not instanced.
import * as THREE from 'three';
import { PropBuilder, lin } from './builder.js';
import * as LAYOUT from '../../park/layout.js';
import { ROOFS, SOLIDS3D, SOFTS } from '../../park/layout.js';
import { groundAt } from '../../park/terrain.js';
import { decodeTrees } from '../../park/layout/frozenwood/trees.js';
import { buildFrozenDress, drawTree, famColour } from './frozenwoodDress.js';
import { VIS_FEAT } from '../../park/layout/frozenwood/data/visuals.real.js';
import { BOX_FACES } from '../../park/layout/frozenwood/build.js';
import { obbCorners } from '../../sim/convex.js';
import { toWorld, orientMap, orientConsistent, snowRoofGeos } from './orient.js';

const COL = { snow: '#EAF0FA', box: '#8C93A3', solid: '#6a6f7a', over: '#2F6DB5', rock: '#767E8E', trunk: '#5b4636', crown: '#2f5a45', soft: '#F2A33A', net: '#F26B1D' };
const m = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.12, cap: 0, ink: false, ...o });
const CELL = 160;
// map-frame triangles to render axes (x, y, -z): the winding is reversed by the reflection, which toWorld compensates (and orientMap makes outward first)
function geo(tri) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(toWorld(tri), 3)); g.computeVertexNormals(); return g;
}
const triOf = (verts, idx) => { const t = []; for (const i of idx) t.push(verts[i][0], verts[i][1], verts[i][2]); return t; };
const solidTri = (o) => { const b = o.body; if (b?.shape === 'obb') return triOf(obbCorners(b), BOX_FACES); if (b?.shape === 'hull') return Array.from(b.tv); return null; };

export function buildFrozenProps() {
  const builders = {};
  const TREE_ITEM = decodeTrees().item;
  const pick = (x, z) => (builders[`fw:${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`] ||= new PropBuilder());
  const draw = (tri, hex, o = {}) => { // split by the triangle's own cell so no merged mesh spans cells
    const by = new Map();
    for (let i = 0; i + 8 < tri.length; i += 9) {
      const k = `${Math.floor((tri[i] + tri[i + 3] + tri[i + 6]) / 3 / CELL)}:${Math.floor((tri[i + 2] + tri[i + 5] + tri[i + 8]) / 3 / CELL)}`;
      let a = by.get(k); if (!a) by.set(k, a = { x: (tri[i] + tri[i + 3] + tri[i + 6]) / 3, z: (tri[i + 2] + tri[i + 5] + tri[i + 8]) / 3, t: [] });
      for (let j = 0; j < 9; j++) a.t.push(tri[i + j]);
    }
    for (const a of by.values()) pick(a.x, a.z).add(geo(a.t), m(hex, o));
  };
  const DRESSED = /^(BLDG|LIFT|SIGN|PROP)-/; // the buildings, lift stations and towers, signs and props are drawn by frozenwoodDress (their collision hulls stay, undrawn)
  for (const r of ROOFS) if (r.tri && r.solid && !DRESSED.test(r.id)) draw(orientConsistent(r.tri), COL.box, { cap: 0.4, ink: true }); // (a solid roof: wound consistently, then outward by its volume)
  for (const s of SOLIDS3D) {
    if (s.extra?.ceil) continue; // a ceiling is the roof's own surface seen from below: collision only
    if (DRESSED.test(s.extra?.group || s.id) && s.name !== 'Tree') continue;
    const b = s.body;
    if (b?.shape === 'capsule') {
      const a = new THREE.Vector3(b.a[0], b.a[1], -b.a[2]), e = new THREE.Vector3(b.b[0], b.b[1], -b.b[2]);
      if (s.name === 'Tree') {
        const ti = +s.id.slice(5); // TREE-<i>: the frosted tree of its item (DRESS: birch, spruces, fir)
        drawTree(pick(b.a[0], b.a[2]), TREE_ITEM[ti] ?? 2, a, e, b.r, ti);
      } else pick(b.a[0], b.a[2]).rod(a, e, b.r, m(COL.solid, { ink: true }), 6);
      continue;
    }
    const t = solidTri(s); if (t) draw(orientMap(t), famColour(VIS_FEAT[s.extra?.group]) || (/^ROCK-/.test(s.extra?.group || '') ? COL.rock : COL.solid), { cap: 0.3, ink: true }); // (a box takes the colour family of its render mesh)
  }
  const SOFT_DRESSED = /^(SFENCE|WFENCE|POLES|RFENCE|CFENCE|GATE|NET|FLAG|SIGN)-/; // the soft objects' own collision boxes: the fences, nets, flags, poles and gates are drawn by frozenwoodDress
  for (const s of SOFTS) { if (SOFT_DRESSED.test(s.extra?.group || s.id)) continue; const t = solidTri(s); if (t) draw(orientMap(t), /net/.test(s.name) ? COL.net : COL.soft, { sway: 0.4 }); }
  for (const k of Object.keys(builders)) if (!builders[k].parts.length) delete builders[k];
  const dress = buildFrozenDress(LAYOUT, { groundAt });
  Object.assign(builders, dress.builders);
  return { builders, stats: dress.stats };
}

/** The open roof sheets (the snow bridges, the roofs that are not solid boxes): drawn with the terrain's own snow material (lookScene, two-sided), not as props. Terrain tiles sample snowAt(),
 *  which leaves the roofs out, so nothing else draws them. One geometry per 160 m x 160 m cell, culled whole. */
export function buildFrozenSnowRoofs() {
  const by = new Map();
  for (const r of ROOFS) {
    if (!r.tri || r.solid) continue;
    const t = r.tri;
    for (let i = 0; i + 8 < t.length; i += 9) {
      const k = Math.floor((t[i] + t[i + 3] + t[i + 6]) / 3 / CELL) + 4096 * Math.floor((t[i + 2] + t[i + 5] + t[i + 8]) / 3 / CELL);
      let a = by.get(k); if (!a) by.set(k, a = []);
      for (let j = 0; j < 9; j++) a.push(t[i + j]);
    }
  }
  return snowRoofGeos(by, 'fw');
}
