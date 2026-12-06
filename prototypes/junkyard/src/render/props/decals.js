// Graffiti, the chain-link fence and (from step 11) the tag spots, as quads that sample the one decal atlas
// (src/render/graffiti.js). All of them merge into one geometry: one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { atlasRect } from '../graffiti.js';

const UP = new THREE.Vector3(0, 1, 0);

// which word goes on which wall container ("index:level")
export const WALL_WORDS = {
  // park v2: the start wall is gone; its four pieces are on the two upright gate containers
  GATE: { '0:0': 'YARD DOGS', '0:1': 'POW', '1:0': 'FROST', '1:1': 'ICE' },
  WALL_LEFT: { '0:0': 'SCRAP', '1:1': 'BONK', '2:0': 'SLUSH', '3:1': '404' },
};

/** A quad centred at `centre`, facing `normal`, w x h, mapping the atlas rect `r` ([u0, v0, u1, v1]). */
export function decalQuad(centre, normal, w, h, r, { junk = [0.25, 0.45, 0], colour = [1, 1, 1] } = {}) {
  const n = normal.clone().normalize();
  let right = new THREE.Vector3().crossVectors(UP, n);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  const up = new THREE.Vector3().crossVectors(n, right).normalize();
  const c = (sx, sy) => centre.clone().addScaledVector(right, sx * w / 2).addScaledVector(up, sy * h / 2);
  const P = [c(-1, -1), c(1, -1), c(1, 1), c(-1, -1), c(1, 1), c(-1, 1)];
  const [u0, v0, u1, v1] = r;
  const uv = [u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1];
  return quadGeometry(P, n, uv, junk, colour);
}

function quadGeometry(P, n, uv, junk, colour) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(P.flatMap(() => colour), 3));
  g.setAttribute('junk', new THREE.Float32BufferAttribute(P.flatMap(() => junk), 3));
  return g;
}

/** Remap a geometry's 0..1 uv into an atlas rect and give it decal colour and junk attributes. */
export function toAtlas(geo, key, junk = [0.25, 0.45, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const [u0, v0, u1, v1] = atlasRect(key);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const j = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) j.set(junk, i * 3);
  g.setAttribute('junk', new THREE.BufferAttribute(j, 3));
  return g;
}

/** Every decal: graffiti places from the prop builders, plus fence panels. Returns one geometry. */
export function buildDecalGeometry(decals, fences, extra = []) {
  const parts = [...extra];
  for (const d of decals) {
    const word = d.word || WALL_WORDS[d.wall]?.[`${d.index}:${d.level}`];
    if (!word) continue;
    // the slot is 2:1 (the title too): fit it inside the face, stretching it at most to maxAspect
    const w = Math.min(d.width, d.height * (d.maxAspect || 2.4)), h = Math.min(d.height, w / 2);
    parts.push(decalQuad(d.centre, d.normal, w, h, atlasRect(word)));
  }
  const [fu0, fv0, fu1, fv1] = atlasRect('FENCE');
  for (const f of fences) {
    // the panel runs a -> b, h tall; the tile repeats once per 1.3 m (two half tiles per uv rect would bleed,
    // so the panel is split into whole-tile quads)
    const len = f.a.distanceTo(f.b), n = Math.max(1, Math.round(len / 1.3));
    const d = f.b.clone().sub(f.a);
    const normal = new THREE.Vector3(-d.z, 0, d.x).normalize();
    for (let i = 0; i < n; i++) {
      const p0 = f.a.clone().addScaledVector(d, i / n), p1 = f.a.clone().addScaledVector(d, (i + 1) / n);
      const P = [p0, p1, p1.clone().setY(p1.y + f.h), p0, p1.clone().setY(p1.y + f.h), p0.clone().setY(p0.y + f.h)];
      const vTop = fv0 + (fv1 - fv0) * Math.min(1, f.h / 1.3);
      parts.push(quadGeometry(P, normal, [fu0, fv0, fu1, fv0, fu1, vTop, fu0, fv0, fu1, vTop, fu0, vTop], [0.4, 0, 0.8], [1, 1, 1]));
    }
  }
  return mergeGeometries(parts);
}
