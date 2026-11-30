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

// ---------------------------------------------------------------------------------------------
// Ridge massifs (round 3): a whole crest line, not a lone spire. Several summits stand along a
// lateral line (local x), each with arêtes to its neighbours (they overlap, so the crest dips in
// notched cols between the summits) and a front and back arête down the valley side. The ridge
// shows the camera its broad side like the key art's range, while its footprint runs away from the
// course (so it stays clear of the corridor). Sampled on a rectangular grid whose columns pass
// through every summit (the front arêtes are exact creases) with the quad diagonal picked to follow
// the field, then flat shaded and coloured like massifGeo: snow above a ragged snow line, warm gold
// strata below, a snowy skirt and a band of chunky pines on the lower slopes.

export const RIDGE_COL = {
  rockLit: C(0xf2b860),
  rockAmber: C(0xdc8a48),
  rockDeep: C(0x7c4f86),
  rockShade: C(0x5a4aa8),
  snowShade: C(0x8f9cf0),
  snowWarm: C(0xfff1d6),
  snowMid: C(0xe2e4fb),
  snowLow: C(0xc3c8f4),
};

/** The cel key's world direction (lighting/params.js KEY_DEFAULTS: az 105 from -Z, elev 26). */
const KEY_L = new THREE.Vector3(Math.sin((105 * Math.PI) / 180) * Math.cos((26 * Math.PI) / 180), Math.sin((26 * Math.PI) / 180), -Math.cos((105 * Math.PI) / 180) * Math.cos((26 * Math.PI) / 180)).normalize();

/**
 * spec: { summits: [[x, h, Df, Db], ...] (local x, height, front / back arête lengths; sorted by x),
 *         seed, snow (snow line as a share of the highest summit), forest, treeH, forestTop, p, NZ }
 * Local frame: x lateral, +z toward the camera side (front), base at y = 0 (skirt sinks to -0.08 H).
 */
export function ridgeGeo(spec) {
  const { summits, seed = 1, snow = 0.5, forest = 80, treeH = 24, forestTop = 0.34, p = 1.2, NZ = 13, sub = 5, endL = [120, 120], carve = 0.3 } = spec;
  const rnd = (k) => hash3(seed, k, 23);
  const Hm = Math.max(...summits.map((q) => q[1]));
  const Dm = Math.max(...summits.map((q) => Math.max(q[2], q[3])));
  const n = summits.length;
  // per-arête side slopes: the crest arêtes (along x) fall to the front / back over ~D, the front
  // and back arêtes fall sideways over the gap to the neighbours (ribs), and at the two ends over
  // endL (the inner end is a steep buttress so the footprint stays clear of the course)
  const pyr = summits.map(([x, h, Df, Db], i) => {
    const gl = i > 0 ? x - summits[i - 1][0] : endL[0];
    const gr = i < n - 1 ? summits[i + 1][0] - x : endL[1];
    const k = 1.25 + 0.25 * rnd(i);
    const sc = (h / Math.min(Df, Db)) * k;
    const sl = (h / Math.min(Math.max(gl, gr) * 1.4, Math.min(Df, Db))) * k;
    const rid = [
      // to the neighbours: overlapping arêtes (the crest dips into a col); at the ends: endL
      { dx: -1, dz: 0, L: i > 0 ? gl * 3 : endL[0], side: sc, p: 1.0 },
      { dx: 1, dz: 0, L: i < n - 1 ? gr * 3 : endL[1], side: sc, p: 1.0 },
      { dx: 0, dz: 1, L: Df, side: sl, p },
      { dx: 0, dz: -1, L: Db, side: sl, p },
    ];
    // the ends: the crest arête and the front / back arêtes' flanks fall within endL
    for (const [e, ri] of [[0, 0], [n - 1, 1]]) {
      if (i !== e) continue;
      const se = (h / endL[ri]) * 1.1;
      rid[ri].side = Math.max(sc, se);
      rid[2].side = Math.max(rid[2].side, se);
      rid[3].side = Math.max(rid[3].side, se);
    }
    return { x, h, rid };
  });
  const base = -0.08 * Hm;
  // ridged value noise: gullies (noise zero crossings) carve couloirs and spurs into the faces so
  // they break into facets turned left and right (lit gold / indigo shade in the toon ramp)
  const vn = (x, z) => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx);
    const sz = fz * fz * (3 - 2 * fz);
    const h = (a, b) => hash3(a, b, seed) * 2 - 1;
    const a = h(ix, iz) + (h(ix + 1, iz) - h(ix, iz)) * sx;
    const b = h(ix, iz + 1) + (h(ix + 1, iz + 1) - h(ix, iz + 1)) * sx;
    return a + (b - a) * sz;
  };
  const gully = (x, z) => {
    const g1 = 1 - Math.abs(vn(x / 70, z / 95));
    const g2 = 1 - Math.abs(vn(x / 34 + 7.3, z / 46 - 3.1));
    return g1 * g1 * 0.7 + g2 * g2 * 0.3;
  };
  const field = (x, z) => {
    const y = crest(x, z);
    if (y <= 0) return y;
    // carve less at the crest line (keeps the summits) and more down the faces
    const k = Math.min(1, Math.abs(z) / (Dm * 0.25));
    return y * (1 - carve * k * gully(x, z));
  };
  const crest = (x, z) => {
    let y = base;
    for (const P of pyr) for (const r of P.rid) {
      const qx = x - P.x;
      const a = qx * r.dx + z * r.dz;
      if (a < 0) continue; // the opposite arête covers that side
      const b = Math.abs(qx * r.dz - z * r.dx);
      const t = Math.min(1, a / r.L);
      const w = P.h * Math.pow(1 - t, r.p) - r.side * b - r.side * Math.max(0, a - r.L);
      if (w > y) y = w;
    }
    return y;
  };
  // columns: every summit, `sub` between neighbours, three beyond each end
  const xs = [];
  const x0 = summits[0][0] - endL[0] * 1.15;
  const x1 = summits[n - 1][0] + endL[1] * 1.15;
  xs.push(x0, (x0 * 2 + summits[0][0]) / 3, (x0 + summits[0][0] * 2) / 3);
  for (let i = 0; i < n; i++) {
    xs.push(summits[i][0]);
    if (i < n - 1) for (let k = 1; k <= sub; k++) xs.push(summits[i][0] + ((summits[i + 1][0] - summits[i][0]) * k) / (sub + 1));
  }
  xs.push((x1 + summits[n - 1][0] * 2) / 3, (x1 * 2 + summits[n - 1][0]) / 3, x1);
  const zs = [];
  for (let j = 0; j < NZ; j++) {
    const t = (j / (NZ - 1)) * 2 - 1; // -1..1
    zs.push(Math.sign(t) * Math.pow(Math.abs(t), 1.15) * Dm * 1.3);
  }
  const NX = xs.length;
  const V = [];
  for (let j = 0; j < NZ; j++) {
    const row = [];
    for (let i = 0; i < NX; i++) {
      const edge = j === 0 || j === NZ - 1 || i === 0 || i === NX - 1;
      // a little jitter off the summit columns and the crest row keeps the faces hand-cut
      const onLine = summits.some((q) => q[0] === xs[i]) || zs[j] === 0;
      const jx = onLine || edge ? 0 : (hash3(seed, i, j) - 0.5) * 0.18 * (xs[Math.min(NX - 1, i + 1)] - xs[Math.max(0, i - 1)]);
      const x = xs[i] + jx;
      const z = zs[j];
      row.push([x, edge ? base : field(x, z), z]);
    }
    V.push(row);
  }
  const S = new Soup();
  const nrm = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const faceCol = (a, b, c, k) => {
    const cy = (a[1] + b[1] + c[1]) / 3;
    const cx = (a[0] + b[0] + c[0]) / 3;
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    nrm.crossVectors(e1, e2).normalize();
    if (nrm.y < 0) nrm.negate();
    const ny = nrm.y;
    // painted light: faces turned from the cel key get the deep shade paint (the toon ramp then
    // lands them in its halftone band as saturated indigo / plum, like the key art's range)
    const ndl = nrm.dot(KEY_L);
    const shade = ndl < 0.3;
    const warm = ndl > 0.72;
    const f = cy / Hm;
    const line = snow + 0.08 * Math.sin(cx * 0.021 + seed) + 0.07 * (hash3(seed, k, 5) - 0.5);
    const cz = (a[2] + b[2] + c[2]) / 3;
    // couloirs: the carved gullies show rock streaks through the snow below the summits
    const rib = f < 0.86 && f > 0.14 && gully(cx, cz) > 0.8 && Math.abs(cz) > Dm * 0.12;
    if (!rib && ((f > line && ny > 0.3) || f > line + 0.17)) {
      if (shade) return RIDGE_COL.snowShade;
      if (warm) return RIDGE_COL.snowWarm;
      // painted gradient down the lit snow: warm white at the top, periwinkle lower down
      return f > 0.78 ? KIT.snow : f > 0.6 ? RIDGE_COL.snowMid : RIDGE_COL.snowLow;
    }
    if (f < 0.12) return shade ? RIDGE_COL.snowShade : ny > 0.5 ? RANGE_COL.meadow : KIT.snowShade;
    if (ny > 0.8) return shade ? RIDGE_COL.snowShade : KIT.snowShade; // ledges hold snow
    const sb = cy / (Hm * 0.11) + 0.4 * Math.sin(cx * 0.013 + seed * 0.7);
    const fr = sb - Math.floor(sb);
    if (shade) return fr < 0.2 ? RIDGE_COL.rockDeep : RIDGE_COL.rockShade;
    if (fr < 0.14) return RIDGE_COL.rockDeep;
    return Math.floor(sb) % 2 ? RIDGE_COL.rockAmber : RIDGE_COL.rockLit;
  };
  let k = 0;
  for (let j = 0; j < NZ - 1; j++) {
    for (let i = 0; i < NX - 1; i++) {
      const a = V[j][i];
      const b = V[j][i + 1];
      const c = V[j + 1][i + 1];
      const d = V[j + 1][i];
      const inside = [(a[0] + c[0]) / 2, -Hm * 2, (a[2] + c[2]) / 2];
      const mid = field((a[0] + b[0] + c[0] + d[0]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4);
      // diagonal whose midpoint height is closest to the field: the crease follows the ridge
      if (Math.abs((a[1] + c[1]) / 2 - mid) <= Math.abs((b[1] + d[1]) / 2 - mid)) {
        S.tri(a, b, c, faceCol(a, b, c, k++), inside);
        S.tri(a, c, d, faceCol(a, c, d, k++), inside);
      } else {
        S.tri(a, b, d, faceCol(a, b, d, k++), inside);
        S.tri(b, c, d, faceCol(b, c, d, k++), inside);
      }
    }
  }
  // forest skirt: chunky 3-sided two-tone pines, denser toward the front (the side the camera sees)
  const xa = xs[1];
  const xb = xs[NX - 2];
  for (let t = 0; t < forest; t++) {
    const x = xa + (xb - xa) * hash3(seed, t, 201);
    const z = Dm * (1.25 * Math.pow(hash3(seed, t, 203), 0.6) * (hash3(seed, t, 205) < 0.8 ? 1 : -1));
    const y0 = field(x, z);
    if (y0 > Hm * forestTop || y0 < -0.04 * Hm) continue;
    pineCone(S, x, y0, z, treeH * (0.75 + 0.5 * hash3(seed, t, 207)), hash3(seed, t, 209) * 2.1, hash3(seed, t, 211) < 0.5 ? RANGE_COL.pine : RANGE_COL.pineDeep);
  }
  return S.finish();
}

function pineCone(S, x, y0, z, th, r0, body) {
  const tr = th * 0.3;
  const base = [];
  for (let q = 0; q < 3; q++) {
    const aa = r0 + (q / 3) * Math.PI * 2;
    base.push([x + Math.cos(aa) * tr, y0 - th * 0.12, z + Math.sin(aa) * tr]);
  }
  const apex = [x, y0 + th, z];
  const mid = base.map((b) => [b[0] + (apex[0] - b[0]) * 0.58, b[1] + (apex[1] - b[1]) * 0.58, b[2] + (apex[2] - b[2]) * 0.58]);
  const inn = [x, y0 + th * 0.3, z];
  for (let q = 0; q < 3; q++) {
    const q1 = (q + 1) % 3;
    S.quad(base[q], base[q1], mid[q1], mid[q], body, inn);
    S.tri(mid[q], mid[q1], apex, KIT.snow, inn);
  }
}

/** Base height for a ridge record { ls, summits } at instance origin S0: the lowest ground under it. */
export function ridgeBase(r, S0, height) {
  let b = Infinity;
  for (const [u, , Df, Db] of r.summits) {
    b = Math.min(b, height(S0 + r.ls, u), height(S0 + r.ls - Df * 0.7, u), height(S0 + r.ls + Db * 0.7, u));
  }
  return b;
}
