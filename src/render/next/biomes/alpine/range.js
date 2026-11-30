// APEX DROP next — alpine range (WS5): kit-sheet mountains and forested foothills that dress the
// vista. The WS3 vista panorama sits at r >= 900 m around the camera; these world-placed massifs
// stand between it and the valley (300 to 900 m out), so the far view reads as layered, jagged
// ranges with parallax: forested foothill bands in front, craggy snow-capped peaks behind them.
//
// Shape: a height field made of the union (max) of pyramids. Each pyramid is a summit with 3 to 5
// straight arêtes running down to the base; the side faces fall away steeper than the ridges, so
// the max of the wedges gives crisp ridge creases and big planar faces. The field is sampled on a
// polar grid whose spokes run exactly along the main summit's arêtes (crisp ridge lines for the
// post ink pass), then flat shaded so the shared toon ramp lights every facet as one hard band.
// Colour per face: snow above a jagged snow line (and on flat ledges), warm gold rock with darker
// strata below it, a snowy meadow skirt, and a band of chunky two-tone pine cones on the lower
// slopes (the forested foothills of the target, at ~9 triangles a tree).
//
// Placement (track-relative, one list per alpine instance): RANGE in scatter.js. Every massif keeps
// its whole footprint well clear of the course corridor at the same s (tested).

import * as THREE from 'three';
import { Soup, KIT, C, hash3 } from './geo.js';

export const RANGE_COL = {
  rockLit: C(0xebc585),
  rockAmber: C(0xd99a5c),
  rockDeep: C(0x8e6a8c),
  meadow: C(0xe4e4fa),
  pine: C(0x1d3f8e),
  pineDeep: C(0x15286a),
};

/** Ridge wedge height at q (relative to the summit c) for a ridge of direction (dx, dz), length L. */
function wedge(qx, qz, h, dx, dz, L, side, p) {
  let a = qx * dx + qz * dz;
  const b = Math.abs(qx * dz - qz * dx);
  if (a < 0) return h - side * Math.hypot(qx, qz);
  const t = Math.min(1, a / L);
  const over = Math.max(0, a - L);
  return h * Math.pow(1 - t, p) - side * b - side * over;
}

/**
 * spec: { H, R, n, seed, snow (snow line as a share of H), forest (number of pines), treeH,
 *         p (ridge profile exponent, < 1 convex hills, > 1 concave peaks), subs (sub-peaks),
 *         NA (spokes per ridge), NR (rings), forestTop (highest pine as a share of H),
 *         rock (false: a snowy forested hill with no rock bands) }
 * Returns a flat-shaded vertex-coloured BufferGeometry, base at y = 0 (the skirt sinks to -0.08 H).
 */
export function massifGeo(spec) {
  const { H, R, n = 4, seed = 1, snow = 0.55, forest = 90, treeH = 22, p = 1.15, subs = 2, NA = 4, NR = 9, forestTop = 0.42, rock = true } = spec;
  const rnd = (k) => hash3(seed, k, 17);
  const rot = rnd(1) * Math.PI * 2;
  const pyr = [];
  // main summit: n arêtes, uneven lengths
  const main = { x: 0, z: 0, h: H, ridges: [] };
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * Math.PI * 2;
    main.ridges.push({ dx: Math.cos(a), dz: Math.sin(a), L: R * (0.82 + 0.36 * rnd(10 + k)) });
  }
  pyr.push(main);
  // sub-peaks on a ridge or two: shoulders that break the silhouette
  for (let s = 0; s < subs; s++) {
    const r = main.ridges[Math.floor(rnd(20 + s) * n)];
    const t = 0.34 + 0.24 * rnd(30 + s);
    const off = (rnd(40 + s) - 0.5) * 0.3 * R;
    const sx = r.dx * r.L * t - r.dz * off;
    const sz = r.dz * r.L * t + r.dx * off;
    const sp = { x: sx, z: sz, h: H * Math.pow(1 - t, p) * (1.08 + 0.18 * rnd(50 + s)), ridges: [] };
    const m = 3;
    const r0 = rnd(60 + s) * Math.PI * 2;
    for (let k = 0; k < m; k++) {
      const a = r0 + (k / m) * Math.PI * 2;
      sp.ridges.push({ dx: Math.cos(a), dz: Math.sin(a), L: R * (0.45 + 0.25 * rnd(70 + s * 5 + k)) });
    }
    pyr.push(sp);
  }
  const sideK = 1.55 + 0.3 * rnd(3);
  const field = (x, z) => {
    let y = -0.08 * H;
    for (const P of pyr) {
      const side = (P.h / R) * sideK;
      for (const r of P.ridges) {
        const w = wedge(x - P.x, z - P.z, P.h, r.dx, r.dz, r.L, side, p);
        if (w > y) y = w;
      }
    }
    return y;
  };

  // polar grid around the main summit, spokes along the main arêtes
  const na = n * NA;
  const spokes = [];
  for (let i = 0; i < na; i++) spokes.push(rot + (i / na) * Math.PI * 2);
  const rings = [];
  const Rmax = R * 1.25;
  for (let j = 1; j <= NR; j++) rings.push(Rmax * Math.pow(j / NR, 1.25));
  const V = [];
  for (let j = 0; j < NR; j++) {
    const row = [];
    for (let i = 0; i < na; i++) {
      // a little radial wobble off the arêtes keeps the faces from looking machined
      const onRidge = i % NA === 0;
      const rr = rings[j] * (onRidge ? 1 : 0.98 + 0.04 * hash3(seed, i, j));
      const x = Math.cos(spokes[i]) * rr;
      const z = Math.sin(spokes[i]) * rr;
      const y = j === NR - 1 ? -0.08 * H : field(x, z);
      row.push([x, y, z]);
    }
    V.push(row);
  }
  const S = new Soup();
  const top = [0, H, 0];
  const inside = [0, -H, 0];
  const nrm = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const faceCol = (a, b, c, k) => {
    const cy = (a[1] + b[1] + c[1]) / 3;
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cz = (a[2] + b[2] + c[2]) / 3;
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    nrm.crossVectors(e1, e2).normalize();
    const ny = Math.abs(nrm.y);
    const f = cy / H;
    const th = Math.atan2(cz, cx);
    const line = snow + 0.07 * Math.sin(th * 5 + seed) + 0.06 * (hash3(seed, k, 5) - 0.5);
    if ((f > line && ny > 0.32) || f > line + 0.2) return f > line + 0.12 || ny > 0.6 ? KIT.snow : KIT.snowShade;
    if (f < 0.16 || !rock) return ny > 0.55 ? RANGE_COL.meadow : KIT.snowShade;
    if (ny > 0.78 && f < line) return KIT.snowShade; // ledges hold snow
    // painted strata: broad warm bands that tilt a little around the massif, one thin dark seam
    const sb = cy / (H * 0.14) + 0.35 * Math.sin(th * 2 + seed * 0.7);
    const fr = sb - Math.floor(sb);
    if (fr < 0.16) return RANGE_COL.rockDeep;
    return Math.floor(sb) % 2 ? RANGE_COL.rockAmber : RANGE_COL.rockLit;
  };
  let k = 0;
  for (let i = 0; i < na; i++) {
    const i1 = (i + 1) % na;
    const a = V[0][i];
    const b = V[0][i1];
    S.tri(a, b, top, faceCol(a, b, top, k++), inside);
  }
  for (let j = 0; j < NR - 1; j++) {
    for (let i = 0; i < na; i++) {
      const i1 = (i + 1) % na;
      const a = V[j][i];
      const b = V[j][i1];
      const c = V[j + 1][i1];
      const d = V[j + 1][i];
      // split along the shorter diagonal of the bent quad for a cleaner crease
      S.tri(a, d, c, faceCol(a, d, c, k++), inside);
      S.tri(a, c, b, faceCol(a, c, b, k++), inside);
    }
  }

  // forest band: chunky 3-sided pines on the lower slopes, two tones (pine body, snow tip)
  for (let t = 0; t < forest; t++) {
    const a = hash3(seed, t, 101) * Math.PI * 2;
    const rr = R * (rock ? 0.4 + 0.75 * Math.sqrt(hash3(seed, t, 103)) : 0.12 + 1.0 * Math.sqrt(hash3(seed, t, 103)));
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    const y0 = field(x, z);
    if (y0 > H * forestTop || y0 < -0.04 * H) continue;
    const th = treeH * (0.75 + 0.5 * hash3(seed, t, 107));
    const tr = th * 0.3;
    const r0 = hash3(seed, t, 109) * 2.1;
    const base = [];
    for (let q = 0; q < 3; q++) {
      const aa = r0 + (q / 3) * Math.PI * 2;
      base.push([x + Math.cos(aa) * tr, y0 - th * 0.12, z + Math.sin(aa) * tr]);
    }
    const apex = [x, y0 + th, z];
    const mid = base.map((b) => [b[0] + (apex[0] - b[0]) * 0.58, b[1] + (apex[1] - b[1]) * 0.58, b[2] + (apex[2] - b[2]) * 0.58]);
    const inn = [x, y0 + th * 0.3, z];
    const body = hash3(seed, t, 111) < 0.5 ? RANGE_COL.pine : RANGE_COL.pineDeep;
    for (let q = 0; q < 3; q++) {
      const q1 = (q + 1) % 3;
      S.quad(base[q], base[q1], mid[q1], mid[q], body, inn);
      S.tri(mid[q], mid[q1], apex, KIT.snow, inn);
    }
  }
  return S.finish();
}
