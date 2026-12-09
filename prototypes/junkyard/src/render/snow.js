// The snow material, and today's one-piece snow mesh (kept for the grey-box view, ?view=grey). The look scene
// draws the streamed tiles of src/render/tiles.js with this material.
//
// Today's mesh:
// A 1 m grid over the park and its banks, and a coarse skirt beyond (4 m at the seam, growing to 16 m).
// Cells within 4 m of any feature are split into four 0.5 m cells;
// where a split cell meets an unsplit one, the edge midpoint is placed on the straight edge so there is no
// crack. Only cells whose half-metre points leave the 1 m surface by more than SPLIT_ERROR are split, which
// keeps the detail on shapes and saves triangles on flat snow beside rails and boxes. The mesh is cut into
// chunks along pz for frustum culling.
//
// Attributes: position (world), normal (from the height function), groom (0..1: corduroy over the whole
// rideable park, strongest on kickers and mounds), ao (1 = open snow, lower in creases and where props sit).
import * as THREE from 'three';
import { snowAt, featureDistance, groomAt, baseAt } from '../park/terrain.js';
import { GARDEN } from '../park/layout.js';
import { snowAo, corduroyAt } from './tilebuild.js';

export { snowAo };

// The contact shadow and the corduroy weight are the tile builder's (src/render/tilebuild.js).

// A cell near a feature is split when its midpoints sit this far off the 1 m surface.
const SPLIT_ERROR = 0.02;
const LOD_ERROR = 0.04; // m: a 2 m block may differ from the true snow by this much at its edge midpoints and centre
const LOD_FEATURE = 3; // m: blocks this close to a feature stay at 1 m (4 m blocks: 2 m further)
const LOD_ERROR4 = 0.04; // m: the same test for a 4 m block, at 25 points
const LOD4 = true; // the 4 m level (step 12)

// Rideable snow: a 1 m grid over this rectangle (the park plus a margin onto the banks). The skirt outside it
// uses SKIRT_STEP cells at the seam, growing outward; the inner mesh's outermost ring is placed on the straight
// skirt edges so the two never crack.
// Park v2, until the streaming tiles of step 3: the fine grid covers the Scrap Garden (today's park moved by
// GARDEN.DZ), the skirt the rest within `reach`.
const INNER = { px0: -72, px1: 72, pz0: -22 + GARDEN.DZ, pz1: 222 + GARDEN.DZ };
const SKIRT_STEP = 4;

function growAxis(lo, hi, from, to, step, maxStep = 24, grow = 1.45) {
  // regular `step` cells from `from` to `to`, growing outward to lo and hi
  const v = [];
  for (let x = from; x <= to + 1e-9; x += step) v.push(x);
  let s = step, x = to;
  while (x < hi) { s = Math.min(maxStep, s * grow); x += s; v.push(x); }
  s = step; x = from;
  const low = [];
  while (x > lo) { s = Math.min(maxStep, s * grow); x -= s; low.push(x); }
  return [...low.reverse(), ...v];
}

function makeBuilder(height) {
  const pos = [], nrm = [], groom = [], ao = [], idx = [];
  const map = new Map();
  const e = 0.3;
  return {
    pos, idx,
    // `lin` = [ax, az, bx, bz]: place the vertex on the straight edge between those two corners
    vert(px, pz, lin = null) {
      const key = `${Math.round(px * 4)},${Math.round(pz * 4)}${lin ? 'L' : ''}`;
      let id = map.get(key);
      if (id !== undefined) return id;
      id = pos.length / 3;
      map.set(key, id);
      let y;
      if (lin) {
        const ha = height(lin[0], lin[1]), hb = height(lin[2], lin[3]);
        const L = Math.hypot(lin[2] - lin[0], lin[3] - lin[1]) || 1;
        const t = Math.hypot(px - lin[0], pz - lin[1]) / L;
        y = ha + (hb - ha) * t;
      } else y = height(px, pz);
      pos.push(px, y, -pz);
      const hx = height(px + e, pz) - height(px - e, pz), hz = height(px, pz + e) - height(px, pz - e);
      const nxw = -hx / (2 * e), nzw = hz / (2 * e); // world normal (x = px, z = -pz)
      const l = Math.hypot(nxw, 1, nzw);
      nrm.push(nxw / l, 1 / l, nzw / l);
      const inner = px >= INNER.px0 && px <= INNER.px1 && pz >= INNER.pz0 && pz <= INNER.pz1;
      groom.push(inner ? Math.max(groomAt(px, pz), corduroyAt(px, pz)) : 0);
      ao.push(inner ? snowAo(px, pz, height) : 1);
      return id;
    },
    // corners in park order (xa,za), (xb,za), (xb,zb), (xa,zb): wound so the front face points up
    quad(a, b, c, d) { idx.push(a, b, c, a, c, d); },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('groom', new THREE.Float32BufferAttribute(groom, 1));
      g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1));
      g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    },
  };
}

/** Build the snow: chunks of the 1 m park grid (culled per chunk) plus one coarse skirt out to `reach`. */
export function buildSnowGeometries({ fine = true, lod = true, reach = 380, chunkRows = 40 } = {}) {
  const height = (px, pz) => snowAt(px, pz);
  const xs = [], zs = [];
  for (let x = INNER.px0; x <= INNER.px1; x++) xs.push(x);
  for (let z = INNER.pz0; z <= INNER.pz1; z++) zs.push(z);
  const nx = xs.length, nz = zs.length;
  const split = new Uint8Array((nx - 1) * (nz - 1));
  if (fine) {
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const xa = xs[i], xb = xs[i + 1], za = zs[j], zb = zs[j + 1];
      const cx = (xa + xb) / 2, cz = (za + zb) / 2;
      if (featureDistance(cx, cz) >= 4.7) continue;
      // only where the half-metre points actually leave the 1 m surface (shapes, not flat snow beside a rail)
      const a = height(xa, za), b = height(xb, za), c = height(xb, zb), d = height(xa, zb);
      const err = Math.max(
        Math.abs(height(cx, cz) - (a + b + c + d) / 4), Math.abs(height(cx, za) - (a + b) / 2),
        Math.abs(height(cx, zb) - (c + d) / 2), Math.abs(height(xa, cz) - (a + d) / 2), Math.abs(height(xb, cz) - (b + c) / 2));
      if (err > SPLIT_ERROR) split[j * (nx - 1) + i] = 1;
    }
  }
  const isSplit = (i, j) => i >= 0 && j >= 0 && i < nx - 1 && j < nz - 1 && split[j * (nx - 1) + i] === 1;
  // the outermost ring sits on the skirt's straight SKIRT_STEP edges
  const seam = (px, pz) => {
    const S = SKIRT_STEP;
    if (px === INNER.px0 || px === INNER.px1) {
      const a = INNER.pz0 + Math.floor((pz - INNER.pz0) / S) * S;
      return (pz - INNER.pz0) % S === 0 ? null : [px, a, px, a + S];
    }
    if (pz === INNER.pz0 || pz === INNER.pz1) {
      const a = INNER.px0 + Math.floor((px - INNER.px0) / S) * S;
      return (px - INNER.px0) % S === 0 ? null : [a, pz, a + S, pz];
    }
    return null;
  };
  // LOD: 2 m blocks where four 1 m cells add nothing (smooth snow away from the features: the drop-ins, the
  // terraces' flat middles, the banks), checked against the true height at the block's edge midpoints and
  // centre. Fine cells beside a coarse block put the midpoint of the shared edge on the coarse edge's line, so
  // the two never crack. Blocks touching the outer ring or a half-metre cell stay fine.
  const nbx = Math.floor((nx - 1) / 2), nbz = Math.floor((nz - 1) / 2);
  const coarse = new Uint8Array(nbx * nbz);
  const isCoarse = (bi, bj) => bi >= 0 && bj >= 0 && bi < nbx && bj < nbz && coarse[bj * nbx + bi] === 1;
  if (lod) {
    for (let bj = 1; bj < nbz - 1; bj++) for (let bi = 1; bi < nbx - 1; bi++) {
      const i = bi * 2, j = bj * 2;
      let ok = true;
      for (let jj = j - 1; jj <= j + 2 && ok; jj++) for (let ii = i - 1; ii <= i + 2; ii++) if (isSplit(ii, jj)) { ok = false; break; }
      if (!ok) continue;
      const xa = xs[i], za = zs[j], xb = xa + 2, zb = za + 2, xm = xa + 1, zm = za + 1;
      if (featureDistance(xm, zm) < LOD_FEATURE) continue;
      const a = height(xa, za), b = height(xb, za), c = height(xb, zb), d = height(xa, zb);
      const err = Math.max(
        Math.abs(height(xm, zm) - (a + c) / 2), Math.abs(height(xm, za) - (a + b) / 2), Math.abs(height(xm, zb) - (c + d) / 2),
        Math.abs(height(xa, zm) - (a + d) / 2), Math.abs(height(xb, zm) - (b + c) / 2));
      if (err > LOD_ERROR) continue;
      // the grooming stripes on kickers and mounds need the 1 m vertices (the corduroy weight is smooth)
      if (Math.max(groomAt(xm, zm), groomAt(xa, za), groomAt(xb, zb), groomAt(xa, zb), groomAt(xb, za)) > 0.01) continue;
      coarse[bj * nbx + bi] = 1;
    }
  }
  // A second level: 4 m blocks where four 2 m blocks are coarse and the 4 m quad stays within LOD_ERROR of the
  // snow at 25 points. Any vertex of a smaller cell lying on a 4 m block's edge is placed on that edge's line.
  const n4x = Math.floor(nbx / 2), n4z = Math.floor(nbz / 2);
  const coarse4 = new Uint8Array(n4x * n4z);
  const isCoarse4 = (ci, cj) => ci >= 0 && cj >= 0 && ci < n4x && cj < n4z && coarse4[cj * n4x + ci] === 1;
  if (lod && LOD4) {
    for (let cj = 1; cj < n4z - 1; cj++) for (let ci = 1; ci < n4x - 1; ci++) {
      const bi = ci * 2, bj = cj * 2;
      if (!(isCoarse(bi, bj) && isCoarse(bi + 1, bj) && isCoarse(bi, bj + 1) && isCoarse(bi + 1, bj + 1))) continue;
      const xa = xs[bi * 2], za = zs[bj * 2];
      if (featureDistance(xa + 2, za + 2) < LOD_FEATURE + 2) continue;
      const a = height(xa, za), b = height(xa + 4, za), c = height(xa + 4, za + 4), d = height(xa, za + 4);
      let err = 0;
      for (let v = 0; v <= 4 && err <= LOD_ERROR4; v++) for (let u = 0; u <= 4; u++) {
        const fu = u / 4, fv = v / 4;
        // the quad is split along a-c: the triangle (a, b, c) or (a, c, d)
        const lin = fu >= fv ? a + (b - a) * fu + (c - b) * fv : a + (c - d) * fu + (d - a) * fv;
        err = Math.max(err, Math.abs(height(xa + u, za + v) - lin));
      }
      if (err > LOD_ERROR4) continue;
      coarse4[cj * n4x + ci] = 1;
    }
  }
  // a fine vertex at the midpoint of a coarse block's edge sits on that edge's line
  const snap = (px, pz) => {
    const ox = px - INNER.px0, oz = pz - INNER.pz0;
    if (ox % 4 !== 0 && oz % 4 === 0) {
      const ci = Math.floor(ox / 4), cj = oz / 4, x0 = px - (ox % 4);
      if (isCoarse4(ci, cj) || isCoarse4(ci, cj - 1)) return [x0, pz, x0 + 4, pz];
    } else if (ox % 4 === 0 && oz % 4 !== 0) {
      const ci = ox / 4, cj = Math.floor(oz / 4), z0 = pz - (oz % 4);
      if (isCoarse4(ci, cj) || isCoarse4(ci - 1, cj)) return [px, z0, px, z0 + 4];
    }
    if (ox % 2 === 1 && oz % 2 === 0) {
      const bi = (ox - 1) / 2, bj = oz / 2;
      if (isCoarse(bi, bj) || isCoarse(bi, bj - 1)) return [px - 1, pz, px + 1, pz];
    } else if (ox % 2 === 0 && oz % 2 === 1) {
      const bi = ox / 2, bj = (oz - 1) / 2;
      if (isCoarse(bi, bj) || isCoarse(bi - 1, bj)) return [px, pz - 1, px, pz + 1];
    }
    return null;
  };
  const chunks = [];
  for (let j0 = 0; j0 < nz - 1; j0 += chunkRows) {
    const j1 = Math.min(nz - 1, j0 + chunkRows);
    const B = makeBuilder(height);
    const V = (px, pz, lin = null) => B.vert(px, pz, lin || seam(px, pz) || snap(px, pz));
    for (let j = j0; j < j1; j++) for (let i = 0; i < nx - 1; i++) {
      const xa = xs[i], xb = xs[i + 1], za = zs[j], zb = zs[j + 1];
      if (isCoarse4(i >> 2, j >> 2) && i < n4x * 4 && j < n4z * 4) {
        if (i % 4 === 0 && j % 4 === 0) B.quad(V(xa, za), V(xa + 4, za), V(xa + 4, za + 4), V(xa, za + 4));
        continue;
      }
      if (isCoarse(i >> 1, j >> 1) && i < nbx * 2 && j < nbz * 2) {
        // one quad for the whole block, emitted by its first cell
        if (i % 2 === 0 && j % 2 === 0) B.quad(V(xa, za), V(xa + 2, za), V(xa + 2, za + 2), V(xa, za + 2));
        continue;
      }
      const A = V(xa, za), Bv = V(xb, za), C = V(xb, zb), D = V(xa, zb);
      if (!isSplit(i, j)) { B.quad(A, Bv, C, D); continue; }
      const xm = (xa + xb) / 2, zm = (za + zb) / 2;
      // edge midpoints sit on the straight edge when the neighbour across it is not split
      const mTop = V(xm, za, isSplit(i, j - 1) ? null : [xa, za, xb, za]);
      const mBot = V(xm, zb, isSplit(i, j + 1) ? null : [xa, zb, xb, zb]);
      const mL = V(xa, zm, isSplit(i - 1, j) ? null : [xa, za, xa, zb]);
      const mR = V(xb, zm, isSplit(i + 1, j) ? null : [xb, za, xb, zb]);
      const c = V(xm, zm);
      B.quad(A, mTop, c, mL); B.quad(mTop, Bv, mR, c); B.quad(c, mR, C, mBot); B.quad(mL, c, mBot, D);
    }
    chunks.push(B.geometry());
  }
  // skirt
  const sx = growAxis(-reach, reach, INNER.px0, INNER.px1, SKIRT_STEP);
  const sz = growAxis(INNER.pz0 - reach + 60, INNER.pz1 + reach - 40, INNER.pz0, INNER.pz1, SKIRT_STEP);
  const K = makeBuilder(height);
  for (let j = 0; j < sz.length - 1; j++) for (let i = 0; i < sx.length - 1; i++) {
    const xa = sx[i], xb = sx[i + 1], za = sz[j], zb = sz[j + 1];
    if (xa >= INNER.px0 && xb <= INNER.px1 && za >= INNER.pz0 && zb <= INNER.pz1) continue;
    K.quad(K.vert(xa, za), K.vert(xb, za), K.vert(xb, zb), K.vert(xa, zb));
  }
  const skirt = K.geometry();
  skirt.userData.skirt = true;
  chunks.push(skirt);
  return chunks;
}

/** Helper: park -> world position. */
export const toWorld = (px, y, pz, out = new THREE.Vector3()) => out.set(px, y, -pz);
export { baseAt };

// ---- Snow material ----
// Two soft tones by angle to the sun (white facing it, #C9D8FA turned away), cast shadows in #9DB4F0 with a
// hard edge, sparkle from a 3 cm hash grid (strongest looking toward the sun, gone by 30 m), grooming stripes
// down the fall line on kickers and mounds. No outline. The `surface` attribute (1 powder) drops the corduroy
// and gives the powder a little more tooth; a mesh without it reads as groomed.
import { SHARED, GLSL_COMMON, GLSL_SHADOW, GLSL_HAZE, GLSL_TSHADOW, withShared } from './shaderLib.js';
import { LOOK } from './look.js';
const tshadowOn = () => !!LOOK?.haze && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tshadow') === '0');
import { LIGHT, PAINT } from '../config.js';
import { SURFACE_MAP } from '../park/layout.js';

// Three Lines: Shredders' own surface map (park/layout/threelines/surfaceMap.js) as a 2 m RG texture (R groomed, G rock), one for every snow material.
// The real terrain layers it stands for: groomed = layer 1, a grey-white (mean 0.955) wind-packed snow photo on a 100 m tile with a lumpy bump; deep snow =
// layer 0, pure white with a fine 1 m snow normal; rock = layer 3, a dark cliff face (mean #554E45). Off on every other map.
let SURF_TEX = null;
// ?surf=0 draws the snow as before (one surface), for side-by-side checks; the ride's frictions are unchanged by it
const SURF_ON = !!SURFACE_MAP && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('surf') === '0');
function surfaceUniforms() {
  if (!SURF_ON) return {};
  const T = SURFACE_MAP.tex;
  if (!SURF_TEX) {
    SURF_TEX = new THREE.DataTexture(T.data, T.nx, T.nz, THREE.RGFormat, THREE.UnsignedByteType);
    SURF_TEX.magFilter = THREE.LinearFilter; SURF_TEX.minFilter = THREE.LinearFilter; SURF_TEX.generateMipmaps = false;
    SURF_TEX.wrapS = SURF_TEX.wrapT = THREE.ClampToEdgeWrapping; SURF_TEX.needsUpdate = true;
  }
  // texel (i, j) is the point px = x0 + i cell, pz = z0 + j cell (row 0 south): uv = (p - (origin - cell / 2)) / (n cell)
  return { uSurfMap: { value: SURF_TEX }, uSurfRect: { value: new THREE.Vector4(T.x0 - T.cell / 2, T.z0 - T.cell / 2, 1 / (T.nx * T.cell), 1 / (T.nz * T.cell)) } };
}

export function createSnowMaterial({ sparkle = true, cheapShadow = false, doubleFace = false, tier = 'medium' } = {}) {
  const SN = LOOK?.snow, mot = SN && tier !== 'low' ? SN.mottle : null;
  const packCol = SN ? (() => { const c = new THREE.Color(SN.pack); return [c.r, c.g, c.b].map((v) => v.toFixed(4)).join(','); })() : '1.0,1.0,1.0';
  return new THREE.ShaderMaterial({
    ...(doubleFace ? { side: THREE.DoubleSide } : {}),
    name: 'Snow',
    fog: true,
    uniforms: withShared(surfaceUniforms()),
    defines: { ...(SURF_ON && !doubleFace ? { JJ_SURFMAP: 1 } : {}), SPARKLE: sparkle ? 1 : 0, SPARKLE_CELL: LIGHT.SPARKLE_CELL.toFixed(4), SPARKLE_FADE: (SN && tier !== 'low' ? SN.sparkleFade : LIGHT.SPARKLE_FADE).toFixed(1), GROOM_SPACING: LIGHT.GROOM_SPACING.toFixed(3), GROOM_CONTRAST: (LIGHT.GROOM_CONTRAST * (SN ? SN.cordContrast : 1)).toFixed(3), PAINT_NEAR0: PAINT.NEAR[0].toFixed(1), PAINT_NEAR1: PAINT.NEAR[1].toFixed(1),
      ...(cheapShadow ? { JJ_SHADOW_CHEAP: 1 } : {}), ...(LOOK?.haze ? { JJ_HAZE: 1 } : {}), ...(tshadowOn() ? { JJ_TSHADOW: 1 } : {}), ...(SN ? { JJ_SNOWLOOK: 1, CORD_WOBBLE: SN.cordWobble.toFixed(3), PACK_MIX: SN.packMix.toFixed(3), AGAINST: (SN.against ?? 0.45).toFixed(3) } : {}), ...(mot ? { JJ_MOTTLE: 1, MOT_BIG: mot.big.toFixed(2), MOT_SMALL: mot.small.toFixed(2), MOT_TBIG: mot.tiltBig.toFixed(3), MOT_TSMALL: mot.tiltSmall.toFixed(3), MOT_FADE: mot.fade.toFixed(1), ...(tier === 'high' ? { MOT_FINE: 1 } : {}) } : {}), ...(doubleFace ? { DOUBLE_FACE: 1 } : {}), ...(LOOK?.rock?.notBuilt ? { ROCK_NOT_BUILT: 1 } : {}), ...(LOOK?.rock?.patch ? { ROCK_PATCH: 1 } : {}) },
    vertexShader: /* glsl */ `
      attribute float groom;
      attribute float ao;
      attribute float surface;
      varying float vSurface;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vGroom;
      varying float vAo;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vGroom = groom;
        vAo = ao;
        vSurface = surface;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSnowSun, uSnowAway, uSnowShadow, uRock, uRockShade;
      uniform vec2 uRockSlope;
      uniform vec4 uRockClear;
      uniform float uSparkle, uGroundOn;
      uniform sampler2D uGround;
      uniform vec4 uGroundRect;
      uniform vec3 uTrackTint, uInk;
      #ifdef JJ_SNOWLOOK
      const vec3 PACK_COL = vec3(${packCol});
      #endif
      uniform vec3 uPaint[4];
      uniform vec2 uStripe;
      #ifdef JJ_SURFMAP
      uniform sampler2D uSurfMap;
      uniform vec4 uSurfRect;
      #endif
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vGroom;
      varying float vAo;
      varying float vSurface;
      #include <fog_pars_fragment>
      ${GLSL_COMMON}
      ${GLSL_SHADOW}
      ${GLSL_HAZE}
      #ifdef JJ_TSHADOW
      ${GLSL_TSHADOW}
      #endif
      void main() {
        vec3 n = normalize(vNormal);
        #ifdef DOUBLE_FACE
        if (!gl_FrontFacing) n = -n; // an open snow sheet seen from below (a roof mesh: lookScene.js)
        #endif
        // corduroy: ridges down the fall line (they vary across x), lit as a tilt of the normal so the sun side of
        // each ridge is white and the far side pale blue; faded out before they alias
        float cord = 0.0;
        #ifdef JJ_SNOWLOOK
        // built park snow only: vGroom is max(feature groom, the 0.7 park-wide weight), so what lies above 0.7 is a kicker, mound or rail bed
        float built = clamp((vGroom - 0.7) / 0.3, 0.0, 1.0);
        float gw = built;
        #else
        float gw = vGroom;
        #endif
        if (gw > 0.001 && vSurface < 0.999) {
          float fw = fwidth(vWorld.x);
          float aa = 1.0 - smoothstep(GROOM_SPACING * 0.18, GROOM_SPACING * 0.55, fw);
          float xs = vWorld.x / GROOM_SPACING;
          #ifdef JJ_SNOWLOOK
          // the spacing drifts: not a ruler (two incommensurate sines, no noise call: the snow shader's budget is +1 noise on medium, spent on the mottling)
          xs += CORD_WOBBLE * 1.5 * (sin(vWorld.x * 0.21 + vWorld.z * 0.05) * 0.6 + sin(vWorld.x * 0.083 - vWorld.z * 0.031 + 1.7) * 0.4) * aa;
          #endif
          float ph = fract(xs);
          // rounded ridge with a narrow groove
          float slope = ph < 0.8 ? cos(3.14159 * ph / 0.8) * 0.9 : -sin(3.14159 * (ph - 0.8) / 0.2) * 0.9;
          cord = slope * gw * aa * (1.0 - vSurface);
        }
        vec3 nl = normalize(n + vec3(cord * GROOM_CONTRAST * 4.0, 0.0, 0.0));
        // the two grain octaves (also the white's tooth below): fetched here so the surface map's edges and the powder's fine relief can use them
        float g5 = jjNoise3(vWorld * vec3(5.0, 5.0, 5.0)), g13 = jjNoise3(vWorld * 1.3);
        float grain = g5 * 0.6 + g13 * 0.4;
        // Shredders' surface under this point: groomed (piste and park), deep snow (everything off it) and rock; built features are always groomed Snow
        float grm = 1.0, deepW = 0.0, rockW = 0.0, bt = 0.0;
        #ifdef JJ_SNOWLOOK
        bt = built;
        #endif
        #ifdef JJ_SURFMAP
        {
          vec2 sm = texture2D(uSurfMap, vec2((vWorld.x - uSurfRect.x) * uSurfRect.z, (-vWorld.z - uSurfRect.y) * uSurfRect.w)).rg;
          // the game's thresholds (0.49 groomed, 0.3 rock), the edge softened over a few decimetres and broken by the grain so it is not a ruled line
          grm = max(smoothstep(0.40, 0.58, sm.r + (g13 - 0.5) * 0.16), bt);
          rockW = smoothstep(0.24, 0.42, sm.g + (g13 - 0.5) * 0.12) * (1.0 - bt);
          deepW = 1.0 - grm;
          // groomed: its layer is a packed-snow photo and a scratched bump map on a 100 m tile, so 5 to 10 cm per texel: fine scuffs and chatter, which
          // the clip shows on every piste at rider height. As a tilt of the shading normal from the two grain octaves (20 cm and 75 cm), faded by 45 m.
          // Deep snow's layer is pure white with a millimetre-scale normal (1 m tile): smooth at any riding distance, so it gets none.
          float dC = length(vWorld - cameraPosition), near = (1.0 - smoothstep(18.0, 45.0, dC)) * (0.45 + 0.55 * smoothstep(1.5, 6.0, dC)); // (softer right under the camera)
          float aaG = 1.0 - smoothstep(0.08, 0.3, fwidth(vWorld.x) + fwidth(vWorld.z));
          nl = normalize(nl + vec3((g5 - 0.5) * 0.55 + (g13 - 0.5) * 0.25, 0.0, (g13 - 0.5) * 0.35 - (g5 - 0.5) * 0.3) * grm * (1.0 - bt) * near * aaG);
        }
        #endif
        #ifdef JJ_MOTTLE
        {
          // wind and track mottling on open snow: two scales of noise, long across the fall line (x), tilting the shading normal so the low sun finds soft streaks
          float dcam = length(vWorld - cameraPosition);
          float mw = (1.0 - built) * (1.0 - smoothstep(MOT_FADE * 0.35, MOT_FADE, dcam));
          if (mw > 0.002) {
            float m1 = jjNoise3(vec3(vWorld.x / (MOT_BIG * 3.0), 0.0, vWorld.z / MOT_BIG)) - 0.5;
            float tilt = m1 * MOT_TBIG;
            #ifdef MOT_FINE
            // the fine track scale: tier high only (medium's budget is one noise call)
            float m2 = jjNoise3(vec3(vWorld.x / (MOT_SMALL * 3.0), 3.7, vWorld.z / MOT_SMALL)) - 0.5;
            tilt += m2 * MOT_TSMALL * (1.0 - smoothstep(MOT_FADE * 0.1, MOT_FADE * 0.4, dcam));
            #endif
            tilt *= 2.0 * mw * (0.55 + 0.45 * grm); // (deep snow: smoother, wind-filled; the groomed layer's lumpy 100 m bump reads stronger)
            nl = normalize(nl + vec3(0.0, 0.0, tilt) + vec3(0.0, tilt * 0.4, 0.0));
          }
        }
        #endif
        float ndl = dot(nl, uSunDir);
        // facing the sun -> white, turned away -> pale blue. Flat snow (ndl 0.37) sits near white; the ramp is
        // steep just below that so rolls, kicker sides and mound flanks read as form
        float tone = smoothstep(0.04, 0.62, ndl);
        // park v2 fidelity: looking toward the sun the snow is backlit and reads lavender-blue (the video's
        // look), looking away it stays white; this gives the white run its form against white features
        vec3 toCam = normalize(vWorld - cameraPosition);
        float against = smoothstep(0.1, 0.85, dot(normalize(vec3(toCam.x, 0.0, toCam.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))));
        #ifdef AGAINST
        tone *= 1.0 - AGAINST * against;
        #else
        tone *= 1.0 - 0.45 * against;
        #endif
        // very fine, cool micro-variation so the white has some tooth and glints can read on it
        // powder: softer, lumpier tooth (wind ripples at a few metres) on top of the grain
        float drift = vSurface > 0.001 ? vSurface * (jjNoise3(vWorld * vec3(0.35, 0.6, 0.9)) - 0.5) : 0.0;
        vec3 sunCol = uSnowSun * (0.965 + 0.035 * grain + 0.03 * drift);
        #ifdef JJ_SURFMAP
        // groomed: the packed layer's albedo (its photo averages 0.955 of the deep snow's pure white), a little cooler; deep snow stays the white
        sunCol *= mix(vec3(1.0), vec3(0.945, 0.952, 0.975), grm * (1.0 - bt));
        {
          // the packed layer's darker flecks (its photo: 5 % of texels under 0.88): the 20 cm grain octave's peaks, faded before they shimmer
          float fpx = fwidth(vWorld.x) + fwidth(vWorld.z);
          float fleckW = smoothstep(0.70, 0.80, g5) * (1.0 - smoothstep(0.06, 0.2, fpx)) * grm * (1.0 - bt);
          sunCol *= 1.0 - 0.07 * fleckW;
        }
        #endif
        vec3 col = mix(uSnowAway, sunCol, tone);
        #ifdef JJ_SURFMAP
        col *= mix(1.0, 0.975, grm * (1.0 - bt) * (1.0 - tone)); // (the packed snow's away side a touch deeper too)
        #endif
        // cast shadows (only where the face is lit at all), hard edge
        float ndlFlat = dot(n, uSunDir);
        float sh = jjShadow(vWorld, n, uSunDir);
        // on faces nearly edge-on to the sun the map is stretched into stair steps: fade the cast shadow out
        // there (those faces already take the pale-blue facing-away tone)
        float sun = mix(1.0, sh, smoothstep(0.05, 0.24, ndlFlat));
        #ifdef JJ_TSHADOW
        sun *= mix(1.0, jjTerrainShadow(vWorld), smoothstep(0.02, 0.12, ndlFlat));
        #endif
        vec3 shadowCol = uSnowShadow * (0.97 + 0.05 * grain);
        // in shadow the corduroy still shows, faintly, as sky light on the ridges
        shadowCol *= 1.0 + 0.05 * cord;
        col = mix(shadowCol, col, sun);
        #ifdef JJ_SNOWLOOK
        // packed snow on built features reads a little bluer than the field
        col = mix(col, PACK_COL * clamp(dot(col, vec3(0.333)) / 0.8, 0.0, 1.15), PACK_MIX * built);
        #endif
        // board tracks: the track map darkens toward the track blue, a little more on the shadow side of the groove
        // (look plan L1) and the paint: the ground map's G field thresholded into flat colour with an ink edge, the
        // stripe band inside it, two tones (lit, and a violet shade in shadow); no new texture fetch or noise call
        float body = 0.0;
        if (uGroundOn > 0.5) {
          vec2 guv = (vec2(-vWorld.z, vWorld.x) - uGroundRect.xy) * uGroundRect.z;
          float edgeK = smoothstep(0.0, uGroundRect.w, min(min(guv.x, 1.0 - guv.x), min(guv.y, 1.0 - guv.y)));
          if (edgeK > 0.0) {
            vec4 gm = texture2D(uGround, guv) * edgeK;
            col *= mix(vec3(1.0), uTrackTint * uTrackTint / (uSnowSun * uSnowSun), gm.r);
            if (gm.g > 0.02) {
              float f = gm.g + (grain - 0.5) * 0.28;
              float aa = fwidth(f) + 0.004;
              float inkBand = max(0.13, 2.0 * fwidth(f));
              body = smoothstep(0.30 - aa, 0.30 + aa, f);
              float ink = smoothstep(0.30 - inkBand - aa, 0.30 - inkBand + aa, f) - body;
              float band = smoothstep(0.62 - aa, 0.62 + aa, f) * step(0.62, fract((vWorld.x + vWorld.z) * 2.6)) * uStripe.x;
              int slot = int(clamp(gm.b / max(edgeK, 1e-3) * 4.0, 0.0, 3.0));
              int nextSlot = uStripe.y > 0.5 ? 3 : (slot == 2 ? 0 : slot + 1);
              vec3 pa = slot == 0 ? uPaint[0] : slot == 1 ? uPaint[1] : slot == 2 ? uPaint[2] : uPaint[3];
              vec3 pb = nextSlot == 0 ? uPaint[0] : nextSlot == 1 ? uPaint[1] : nextSlot == 2 ? uPaint[2] : uPaint[3];
              vec3 pc = mix(pa, pb, band) * mix(vec3(0.55, 0.50, 0.72), vec3(1.0), sun * smoothstep(-0.05, 0.2, ndlFlat));
              // coin's feedback: right under the camera the paint thins to a tint (it would fill the bottom of the
              // screen when the camera rides low behind a descent)
              float nearK = 0.55 + 0.45 * smoothstep(PAINT_NEAR0, PAINT_NEAR1, distance(vWorld, cameraPosition));
              col = mix(col, pc, body * nearK);
              col = mix(col, uInk, clamp(ink, 0.0, 1.0) * 0.92 * nearK);
            }
          }
        }
        #ifdef JJ_MOTTLE
        // review pass 2: old board tracks crossing the snow you ride on (the real frames are full of them): three families of thin wavy grooves
        // mostly down the fall line, broken into runs, each a soft blue line with a bright lip on the sun side. Sines only (no noise, no texture);
        // faded out by 55 m and wherever a groove gets thinner than a pixel (no shimmer). Tier low: off.
        {
          float tw = (1.0 - smoothstep(25.0, 55.0, length(vWorld - cameraPosition))) * (1.0 - body);
          #ifdef JJ_SURFMAP
          tw *= 0.12 + 0.88 * grm; // the clip: the pistes are scored with old tracks, the deep snow beyond the fences is near untouched
          #endif
          if (tw > 0.01) {
            vec2 p = vec2(vWorld.x, -vWorld.z);
            float groove = 0.0, lip = 0.0;
            for (int k = 0; k < 3; k++) {
              float fk = float(k), sp = 6.5 + fk * 2.3;
              float u = (p.x + (3.2 + 1.3 * fk) * sin(p.y * (0.17 + fk * 0.045) + fk * 2.1) + 2.0 * sin(p.y * 0.053 + fk) + p.y * (fk - 1.0) * 0.22) / sp; // S-turns about 30 m long
              float cell = floor(u), d = (fract(u) - 0.5) * sp;            // metres across from this groove's centre
              float runs = smoothstep(0.0, 0.4, sin(p.y * (0.085 + 0.015 * fk) + cell * 2.7 + fk * 4.0));
              float aa = fwidth(d) + 1e-4, w = 0.07;
              float vis = 1.0 - smoothstep(0.03, 0.09, aa);             // thinner than a pixel: gone
              groove = max(groove, (1.0 - smoothstep(w, w + aa, abs(d))) * runs * vis);
              lip = max(lip, (1.0 - smoothstep(0.0, aa + 0.03, abs(d - w - 0.05))) * runs * vis);
            }
            col = mix(col, uSnowShadow, groove * 0.38 * tw);
            col = mix(col, uSnowSun * 1.04, lip * 0.25 * tw * sun);
          }
        }
        #endif
        // rock where the real slope is too steep to hold snow (look.js; the smoothstep stays at 0 on a map without a profile): lit and shade tones, broken by the grain
        {
          float steep = 1.0 - n.y;
          float rk = smoothstep(uRockSlope.x, uRockSlope.y, steep + (grain - 0.5) * 0.015);
          vec3 rockCol = mix(uRockShade, uRock, clamp(tone * sun, 0.0, 1.0)) * (0.9 + 0.2 * grain);
          #ifdef JJ_SNOWLOOK
          {
            // review pass 2: crisp faceted rock instead of soft dark smudges: the facet's own normal (screen derivatives, no texture) decides
            // where the rock is and how it is lit, in three flat toon tones, with a narrow edge
            vec3 fn = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (fn.y < 0.0) fn = -fn;
            float fsteep = 1.0 - fn.y;
            rk = smoothstep(uRockSlope.x - 0.02, uRockSlope.x + 0.02, max(steep, fsteep) + (grain - 0.5) * 0.04);
            float fl = dot(fn, uSunDir) * sun;
            float band = fl > 0.35 ? 1.0 : fl > 0.08 ? 0.55 : 0.0;
            rockCol = mix(uRockShade * 0.85, uRock * 1.15, band) * (0.94 + 0.12 * grain);
          }
          #endif
          #ifdef JJ_SURFMAP
          // Shredders paints its rock (layer 3, a dark cliff face): where it is painted, rock; the slope rule above stays only for near-vertical faces
          rk = max(rk, rockW);
          rockCol *= mix(vec3(1.0), vec3(0.74, 0.72, 0.72), rockW);
          #endif
          #ifdef ROCK_NOT_BUILT
          rk *= 1.0 - smoothstep(0.3, 0.7, vGroom); // the Yard: rock only off the groomed park (kickers, quarters, pipe walls and the piste stay snow)
          #endif
          #ifdef ROCK_PATCH
          rk *= smoothstep(0.47, 0.5, jjNoise3(vec3(vWorld.x * 0.045, vWorld.y * 0.09, vWorld.z * 0.045)) * 0.75 + grain * 0.25); // the Yard: long cut walls break into outcrops and snow
          #endif
          if (uRockClear.y > 0.0) { // a built course (look.js rock.clear): snow, fading back to rock over 15 m outside the corridor
            float outC = max(abs(vWorld.x - uRockClear.x) - uRockClear.y, max(uRockClear.z - vWorld.z, vWorld.z - uRockClear.w));
            rk *= smoothstep(0.0, 15.0, outC);
          }
          #ifdef DOUBLE_FACE
          rk = 0.0; // a built snow body's walls stay snow (cut, shadowed), not cliff rock ...
          // ... but not a flat lavender slab: layered, cut snow (horizontal strata, a few dirty flecks), darker toward the foot like the cut walls of the Glacier's kickers
          float wall = 1.0 - smoothstep(0.25, 0.65, n.y);
          float strata = smoothstep(0.42, 0.62, jjNoise3(vec3(vWorld.x * 0.35, vWorld.y * 2.6, vWorld.z * 0.35)));
          float fleck = smoothstep(0.84, 0.9, jjNoise3(vWorld * 4.3));
          col *= 1.0 - wall * (0.06 * strata + 0.04);
          col = mix(col, rockCol, wall * fleck * 0.18);
          #endif
          col = mix(col, rockCol, rk);
        }
        // contact shadow at the foot of props and in creases: toward the cast-shadow blue, never grey
        col = mix(uSnowShadow * 0.96, col, clamp(vAo, 0.0, 1.0));
        #if SPARKLE
        {
          vec3 toP = vWorld - cameraPosition;
          float dist = length(toP);
          vec3 vd = toP / dist;
          vec2 cell = floor(vWorld.xz / SPARKLE_CELL);
          float h = jjHash12(cell);
          // a random facet per cell; it glints when it mirrors the sun into the eye
          float h2 = jjHash12(cell + 17.31);
          float h3 = jjHash12(cell - 9.7);
          vec3 facet = normalize(n + vec3(h2 - 0.5, 0.0, h3 - 0.5) * 0.9);
          float mirror = dot(reflect(vd, facet), uSunDir);
          float toward = max(0.0, dot(normalize(vd.xz + 1e-4), normalize(uSunDir.xz + 1e-4)));
          float thresh = mix(0.9985, 0.985, toward);
          float g = smoothstep(thresh, 1.0, mirror) * step(0.55, h);
          float px = fwidth(vWorld.x) + fwidth(vWorld.z);
          float sizeFade = 1.0 - smoothstep(SPARKLE_CELL * 0.8, SPARKLE_CELL * 2.5, px);
          float fade = (1.0 - smoothstep(SPARKLE_FADE * 0.4, SPARKLE_FADE, dist)) * sizeFade * sun * tone * uSparkle * (1.0 - body)
            #ifdef JJ_SNOWLOOK
            * (0.35 + 0.65 * toward)
            #endif
            ; // paint does not glitter
          col += vec3(0.9, 0.95, 1.0) * g * fade * (0.6 + 0.8 * toward);
        }
        #endif
        gl_FragColor = vec4(col, 1.0);
        #ifdef JJ_HAZE
        gl_FragColor.rgb = jjHaze(gl_FragColor.rgb, vWorld);
        #else
        #include <fog_fragment>
        #endif
        #include <colorspace_fragment>
      }`,
  });
}
export { SHARED };
