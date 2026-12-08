// FROZEN WOOD's big standing letters (DRESS r2): the Anton outlines of F R O Z E N W D (data/glyphs.js, precomputed from the font with tools/realmap/font_glyphs.mjs) extruded to each letter record's
// bounds with THREE.Shape + ExtrudeGeometry, and the reading order of the two words from the records' own positions. Pure geometry (no canvas, no font loading).
import * as THREE from 'three';
import { GLYPHS } from '../../park/layout/frozenwood/data/glyphs.js';

const _shapes = {};
/** The THREE.Shape list of one letter (contours with their holes), in font units, y up. */
export function glyphShapes(ch) {
  if (_shapes[ch]) return _shapes[ch];
  const g = GLYPHS[ch]; if (!g) throw new Error(`no outline for ${ch}`);
  const path = new THREE.ShapePath();
  for (const m of g.d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = m[2].trim() ? m[2].trim().split(/\s+/).map(Number) : [];
    if (m[1] === 'M') path.moveTo(n[0], n[1]); else if (m[1] === 'L') path.lineTo(n[0], n[1]);
    else if (m[1] === 'Q') path.quadraticCurveTo(n[0], n[1], n[2], n[3]); else if (m[1] === 'C') path.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]);
  }
  return (_shapes[ch] = path.toShapes());
}

/** One extruded letter centred on the origin, its width along +x, its height along +y, its front face toward +z: bw x bh x depth metres (the glyph's own bounds scaled to fit the record's box). */
export function letterGeometry(ch, bw, bh, depth) {
  const g = GLYPHS[ch], [x0, y0, x1, y1] = g.box, gw = x1 - x0, gh = y1 - y0, bev = 14, bt = 16;
  const sx = bw / (gw + 2 * bev), sy = bh / (gh + 2 * bev), dz = depth / sx - 2 * bt; // (the bevel grows the outline by `bev` all round: scaled back into the bounds)
  const geo = new THREE.ExtrudeGeometry(glyphShapes(ch), { depth: Math.max(dz, 1), bevelEnabled: true, bevelThickness: bt, bevelSize: bev, bevelSegments: 1, curveSegments: 6 });
  geo.translate(-(x0 + x1) / 2, -(y0 + y1) / 2, -(Math.max(dz, 1)) / 2);
  geo.scale(sx, sy, sx);
  return geo;
}

/** The letter records of the two words: [{ row, ch, word, idx }] in reading order, and the reading direction (render-frame horizontal unit vector, left to right) and the front normal (toward the reader) of each word. */
export function letterWords(rows) {
  const L = rows.filter((r) => r.kind === 'sign' && /^FrozenWood_/.test(r.name)).map((r) => ({ row: r, ch: r.name.slice(11, 12) }));
  const words = [{ word: 'FROZEN', items: L.filter((l) => l.row.pz < 705) }, { word: 'WOOD', items: L.filter((l) => l.row.pz >= 705) }];
  const P = (r) => new THREE.Vector3(r.px, 0, -r.pz);
  const out = [];
  for (const w of words) {
    const first = w.items.find((l) => l.ch === w.word[0]), last = w.items.find((l) => l.ch === w.word[w.word.length - 1] && l !== first);
    const dir = P(last.row).sub(P(first.row)).setY(0).normalize(); // first letter -> last letter: the reader's right
    const n = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(); // toward the reader (the reader looks along up x right)
    w.items.sort((a, b) => P(a.row).dot(dir) - P(b.row).dot(dir));
    w.items.forEach((l, i) => { l.word = w.word; l.idx = i; l.dir = dir; l.n = n; out.push(l); });
  }
  return out;
}
