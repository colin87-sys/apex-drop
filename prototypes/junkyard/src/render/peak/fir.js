// PEAK PARK AAA look: the snow-laden fir, v3 (the review loop; replaces fir v2's stacked rings). Pure geometry, no textures.
//
// A fir is tiers of separate boughs round a dark core: each bough a drooping, ridged leaf shape (narrow at the trunk, widest past its middle, a pointed
// tip hanging below its root) with its own underside. Every vertex carries what junk.js's JJ_AAA foliage branch needs, authored here instead of
// derived from facets:
//   normal   smooth and "pillowed": the bough's own roundness blended with the tree's cone, so a tree shades as one soft form with a lit and a
//            shaded side, and each bough still reads (no flat facets, no banding)
//   color    the needle green: lighter at the tips, deep toward the trunk and underneath (linear RGB)
//   junk.x   the class (foliage / bark, peak/propsShading.js)
//   junk.y   ambient occlusion: 1 in the open, lower toward the trunk, under a bough and low in the tree
//   junk.z   the snow load, 0..1: 1 along the bough's ridge, low at its edges and tip. The shader cuts it at about 0.5 through the detail texture's
//            height, so snow lies in a ragged band along each bough and the green shows as a fringe below it (no speckle: the mask is smooth)
// lod 0: the full tree (~400 triangles); lod 1: fewer tiers and boughs, no undersides (~110); lod 2: the far fir, three ragged cone skirts (14 triangles): a solid
// form with snow to a green fringe on every skirt (it was a card of two crossed triangles with painted stripes, which read as flat striped darts).
import * as THREE from 'three';
import { classValue } from './propsShading.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lin = (hex) => new THREE.Color(hex);

/** The tree's unit proportions (m at scale 1): the foliage from Y0 to H, radius R0 at its foot. */
export const FIR = { H: 9.4, Y0: 0.8, R0: 2.9 };

export function firV3Geometry({ lod = 0, green = '#2B6A5E', deep = '#12302F', tip = '#3F8A6C', bark = '#3B2C26', seed = 11 } = {}) {
  const r = rng(seed), G = lin(green), D = lin(deep), T = lin(tip), B = lin(bark);
  const pos = [], nrm = [], col = [], junk = [];
  const FOL = classValue('foliage'), BARK = classValue('bark');
  const v = (p, n, c, ao, snow, cls = FOL) => { pos.push(p[0], p[1], p[2]); const l = Math.hypot(n[0], n[1], n[2]) || 1; nrm.push(n[0] / l, n[1] / l, n[2] / l); col.push(c.r, c.g, c.b); junk.push(cls, ao, snow); };
  // a triangle of three vertex records [p, n, c, ao, snow, cls], wound so its face looks along `hint`
  const tri = (a, b, c, hint) => {
    const ux = b[0][0] - a[0][0], uy = b[0][1] - a[0][1], uz = b[0][2] - a[0][2], wx = c[0][0] - a[0][0], wy = c[0][1] - a[0][1], wz = c[0][2] - a[0][2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    const order = fx * hint[0] + fy * hint[1] + fz * hint[2] >= 0 ? [a, b, c] : [a, c, b];
    for (const q of order) v(...q);
  };
  const mix = (a, b, k) => a.clone().lerp(b, Math.min(1, Math.max(0, k)));
  const { H, Y0, R0 } = FIR;

  if (lod >= 2) {
    // the far fir (past PROPS.firLod[1], 240 m): three overlapping cone skirts (five sides, the top one four), 14 triangles. A solid form with a lit and a shaded side
    // like the low fir it takes over from, not a flat card: each skirt's hem is ragged (alternate corners reach out and hang lower), snow lies from
    // its top down to a green fringe at the hem and the needles go dark up under the skirt above (junk.js draws the three from junk.z, the way up a skirt)
    const rf = rng(seed + 5), span = H - Y0, hems = [0, 0.29, 0.58], tops = [0.5, 0.8, 1];
    for (let t = 0; t < 3; t++) {
      const yh = Y0 + span * hems[t], yt = Y0 + span * tops[t], Rt = (R0 * Math.pow(1 - hems[t], 0.88) + 0.16) * 0.8, rot = t * 2.39996 + rf() * 0.7, last = t === 2, sides = last ? 4 : 5;
      const ring = [];
      for (let i = 0; i < sides; i++) {
        const ang = rot + ((i + (rf() - 0.5) * 0.3) / sides) * Math.PI * 2, out = i % 2 ? 1.13 : 0.9, c = Math.cos(ang), s = Math.sin(ang);
        ring.push([[c * Rt * out, yh - (i % 2 ? 0.07 : -0.02) * span, s * Rt * out], [c * 0.8, 0.6, s * 0.8], mix(G, T, i % 2 ? 0.6 : 0.3), 0.95, 2.0]);
      }
      for (let i = 0; i < sides; i++) {
        const A = ring[i], Bq = ring[(i + 1) % sides], mx = A[1][0] + Bq[1][0], mz = A[1][2] + Bq[1][2];
        tri(A, Bq, [[0, yt, 0], [mx * 0.3, 0.92, mz * 0.3], mix(D, G, 0.7), last ? 1.0 : 0.6, last ? 2.42 : 3.0], [mx, 0.4, mz]); // (junk.z: 2 + the way up the skirt; the top one stops in its snow)
      }
    }
    return finish(pos, nrm, col, junk);
  }

  const tiers = lod === 0 ? 9 : 5, span = H - Y0 - 0.9;
  const radius = (u) => R0 * Math.pow(1 - u, 0.88) + 0.16;
  // the dark core: fills the gaps between boughs (no sky through the tree), shades the inside
  {
    const sides = lod === 0 ? 6 : 5, rc = R0 * (lod === 0 ? 0.3 : 0.46), yb = Y0 - 0.3, yt = H - 0.9;
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      const c = mix(D, G, 0.2);
      tri([[Math.cos(a0) * rc, yb, Math.sin(a0) * rc], [Math.cos(a0), 0.25, Math.sin(a0)], c, 0.45, lod === 0 ? 0 : 0.3], [[Math.cos(a1) * rc, yb, Math.sin(a1) * rc], [Math.cos(a1), 0.25, Math.sin(a1)], c, 0.45, lod === 0 ? 0 : 0.3],
        [[0, yt, 0], [Math.cos((a0 + a1) / 2) * 0.6, 0.8, Math.sin((a0 + a1) / 2) * 0.6], c, 0.6, lod === 0 ? 0.2 : 0.5], [Math.cos((a0 + a1) / 2), 0.3, Math.sin((a0 + a1) / 2)]);
    }
  }
  // the trunk (lod 0): a short five-sided stem under the lowest boughs
  if (lod === 0) {
    const sides = 5, yb = -0.5, yt = Y0 + 0.5, rb = 0.22, rt = 0.15;
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2, n0 = [Math.cos(a0), 0, Math.sin(a0)], n1 = [Math.cos(a1), 0, Math.sin(a1)], hint = [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)];
      const b0 = [[n0[0] * rb, yb, n0[2] * rb], n0, B, 0.6, 0, BARK], b1 = [[n1[0] * rb, yb, n1[2] * rb], n1, B, 0.6, 0, BARK];
      const t0 = [[n0[0] * rt, yt, n0[2] * rt], n0, B, 0.45, 0, BARK], t1 = [[n1[0] * rt, yt, n1[2] * rt], n1, B, 0.45, 0, BARK];
      tri(b0, b1, t1, hint); tri(b0, t1, t0, hint);
    }
  }
  for (let t = 0; t < tiers; t++) {
    // a tier's boughs leave the trunk at y and hang to about the root of the tier below the next: the tiers overlap, the core stays hidden
    const u = (t + 0.9) / (tiers + 0.55), y = Y0 + 0.25 + u * span, Rt = radius(u) * (0.92 + r() * 0.16);
    const M = Math.max(lod === 0 ? 5 : 4, Math.round((lod === 0 ? 8.2 : 6.0) * (1 - 0.42 * u))), rot = t * 2.39996 + r() * 0.7;
    const openness = 0.66 + 0.34 * u; // lower tiers sit under the ones above
    for (let i = 0; i < M; i++) {
      const ang = rot + ((i + (r() - 0.5) * 0.4) / M) * Math.PI * 2, cx = Math.cos(ang), cz = Math.sin(ang), tx = -cz, tz = cx;
      const len = Rt * (0.8 + r() * 0.4), lift = 0.04 * len, drop = (0.5 + r() * 0.22) * len + 0.25, yj = (r() - 0.5) * 0.5 * (span / tiers);
      const W = len * Math.tan(Math.PI / M) * (0.92 + r() * 0.22); // half width at the widest
      const spineY = (s) => y + yj + lift * Math.sin(Math.min(1, s * 2) * Math.PI * 0.5) - drop * Math.pow(s, 1.45);
      const P = (s, side, w) => [cx * len * s + tx * side * w, spineY(s) - Math.abs(side) * w * 0.42, cz * len * s + tz * side * w];
      // normals: the bough's roundness (up, out, and sideways at its edges) blended with the tree's cone
      const N = (s, side) => { const k = 0.45 + 0.5 * s; return [cx * k + tx * side * 0.55, 0.92 - 0.5 * s, cz * k + tz * side * 0.55]; };
      const tone = (s, edge) => mix(mix(D, G, 0.4 + 0.6 * s), T, edge * 0.55 + (s > 0.9 ? 0.3 : 0));
      const ao = (s, edge) => openness * (0.55 + 0.45 * Math.min(1, s * 1.5)) * (edge ? 0.94 : 1);
      const load = 1 - 0.1 * (1 - u); // (a touch more snow higher up)
      const up = [cx * 0.5, 1, cz * 0.5], dn = [cx * 0.1, -1, cz * 0.1];
      const s1 = lod === 0 ? 0.56 : 0.6, w1 = W;
      const S0 = [P(0.05, 0, 0), N(0.05, 0), tone(0.05, 0), ao(0.05, 0), 0.8 * load];
      const S1 = [P(s1, 0, 0), N(s1, 0), tone(s1, 0), ao(s1, 0), 1.0 * load];
      const S3 = [P(1, 0, 0), N(1, 0), tone(1, 1), ao(1, 1), 0.34 * load];
      const L1 = [P(s1, -1, w1), N(s1, -1), tone(s1, 1), ao(s1, 1), 0.36 * load], R1 = [P(s1, 1, w1), N(s1, 1), tone(s1, 1), ao(s1, 1), 0.36 * load];
      tri(S0, L1, S1, up); tri(S0, S1, R1, up); tri(L1, S3, S1, up); tri(S1, S3, R1, up);
      if (lod === 0) {
        // the underside: back in to the trunk, in the snow's bounce light
        // (its normals lean out and sideways like the top's, so the snow's bounce and the sky still shape it; lighter needles at the hem)
        const un = (side) => [cx * 0.7 + tx * side * 0.5, -0.62, cz * 0.7 + tz * side * 0.5], uc = mix(mix(D, G, 0.6), T, 0.35), ua = 0.7 * openness;
        const U0 = [[cx * len * 0.05, spineY(0.05) - 0.3 * len - 0.15, cz * len * 0.05], un(0), mix(D, G, 0.15), ua * 0.6, 0];
        const uL = [L1[0], un(-1), uc, ua, 0], uR = [R1[0], un(1), uc, ua, 0], uT = [S3[0], [cx, -0.3, cz], mix(G, T, 0.6), ua * 1.2, 0];
        tri(U0, uL, uR, dn); tri(uL, uT, uR, dn);
      }
    }
  }
  // the leader: a small spire on top, snow on its tip
  {
    const sides = lod === 0 ? 5 : 4, rb = 0.24, yb = H - 1.1, yt = H - 0.05;
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2 + 0.4, a1 = ((i + 1) / sides) * Math.PI * 2 + 0.4, am = (a0 + a1) / 2;
      tri([[Math.cos(a0) * rb, yb, Math.sin(a0) * rb], [Math.cos(a0), 0.5, Math.sin(a0)], mix(G, T, 0.4), 0.95, 0.3],
        [[Math.cos(a1) * rb, yb, Math.sin(a1) * rb], [Math.cos(a1), 0.5, Math.sin(a1)], mix(G, T, 0.4), 0.95, 0.3],
        [[0, yt, 0], [Math.cos(am) * 0.4, 0.9, Math.sin(am) * 0.4], mix(G, T, 0.6), 1, 0.7], [Math.cos(am), 0.4, Math.sin(am)]);
    }
  }
  return finish(pos, nrm, col, junk);
}

function finish(pos, nrm, col, junk) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('junk', new THREE.Float32BufferAttribute(junk, 3));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
