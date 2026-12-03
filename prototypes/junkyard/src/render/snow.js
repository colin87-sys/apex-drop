// Snow surface mesh from the park height function.
//
// A 1 m grid over the park and its banks, and a coarse skirt beyond (4 m at the seam, growing to 16 m).
// Cells within 4 m of any feature are split into four 0.5 m cells;
// where a split cell meets an unsplit one, the edge midpoint is placed on the straight edge so there is no
// crack. Only cells whose half-metre points leave the 1 m surface by more than SPLIT_ERROR are split, which
// keeps the detail on shapes and saves triangles on flat snow beside rails and boxes. The mesh is cut into
// chunks along pz for frustum culling.
//
// Attributes: position (world), normal (from the height function), groom (0..1, stripes on kickers/mounds).
import * as THREE from 'three';
import { snowAt, featureDistance, groomAt, baseAt } from '../park/terrain.js';

// A cell near a feature is split when its midpoints sit this far off the 1 m surface.
const SPLIT_ERROR = 0.012;

// Rideable snow: a 1 m grid over this rectangle (the park plus a margin onto the banks). The skirt outside it
// uses SKIRT_STEP cells at the seam, growing outward; the inner mesh's outermost ring is placed on the straight
// skirt edges so the two never crack.
const INNER = { px0: -72, px1: 72, pz0: -22, pz1: 222 };
const SKIRT_STEP = 4;

function growAxis(lo, hi, from, to, step, maxStep = 16, grow = 1.25) {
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
  const pos = [], nrm = [], groom = [], idx = [];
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
      groom.push(px >= INNER.px0 && px <= INNER.px1 && pz >= INNER.pz0 && pz <= INNER.pz1 ? groomAt(px, pz) : 0);
      return id;
    },
    // corners in park order (xa,za), (xb,za), (xb,zb), (xa,zb): wound so the front face points up
    quad(a, b, c, d) { idx.push(a, b, c, a, c, d); },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('groom', new THREE.Float32BufferAttribute(groom, 1));
      g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    },
  };
}

/** Build the snow: chunks of the 1 m park grid (culled per chunk) plus one coarse skirt out to `reach`. */
export function buildSnowGeometries({ fine = true, reach = 380, chunkRows = 40 } = {}) {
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
  const chunks = [];
  for (let j0 = 0; j0 < nz - 1; j0 += chunkRows) {
    const j1 = Math.min(nz - 1, j0 + chunkRows);
    const B = makeBuilder(height);
    const V = (px, pz, lin = null) => B.vert(px, pz, lin || seam(px, pz));
    for (let j = j0; j < j1; j++) for (let i = 0; i < nx - 1; i++) {
      const xa = xs[i], xb = xs[i + 1], za = zs[j], zb = zs[j + 1];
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
// down the fall line on kickers and mounds. No outline.
import { SHARED, GLSL_COMMON, GLSL_SHADOW, withShared } from './shaderLib.js';
import { LIGHT } from '../config.js';

export function createSnowMaterial({ sparkle = true } = {}) {
  return new THREE.ShaderMaterial({
    name: 'Snow',
    fog: true,
    uniforms: withShared(),
    defines: { SPARKLE: sparkle ? 1 : 0, SPARKLE_CELL: LIGHT.SPARKLE_CELL.toFixed(4), SPARKLE_FADE: LIGHT.SPARKLE_FADE.toFixed(1), GROOM_SPACING: LIGHT.GROOM_SPACING.toFixed(3), GROOM_CONTRAST: LIGHT.GROOM_CONTRAST.toFixed(3) },
    vertexShader: /* glsl */ `
      attribute float groom;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vGroom;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vGroom = groom;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSnowSun, uSnowAway, uSnowShadow;
      uniform float uSparkle;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vGroom;
      #include <fog_pars_fragment>
      ${GLSL_COMMON}
      ${GLSL_SHADOW}
      void main() {
        vec3 n = normalize(vNormal);
        float ndl = dot(n, uSunDir);
        // facing the sun -> white, turned away -> pale blue
        float tone = smoothstep(-0.05, 0.62, ndl);
        // very fine, cool micro-variation so the white has some tooth and glints can read on it
        float grain = jjNoise3(vWorld * vec3(5.0, 5.0, 5.0)) * 0.6 + jjNoise3(vWorld * 1.3) * 0.4;
        vec3 sunCol = uSnowSun * (0.965 + 0.035 * grain);
        vec3 col = mix(uSnowAway, sunCol, tone);
        // cast shadows (only where the face is lit at all), hard edge
        float sh = jjShadow(vWorld, n, uSunDir);
        // on faces nearly edge-on to the sun the map is stretched into stair steps: fade the cast shadow out
        // there (those faces already take the pale-blue facing-away tone)
        float sun = mix(1.0, sh, smoothstep(0.05, 0.24, ndl));
        vec3 shadowCol = uSnowShadow * (0.97 + 0.05 * grain);
        col = mix(shadowCol, col, sun);
        // grooming: stripes down the fall line (vary across x), faded before they alias
        if (vGroom > 0.001) {
          float fw = fwidth(vWorld.x);
          float stripe = 0.5 + 0.5 * cos(6.2831853 * vWorld.x / GROOM_SPACING);
          float aa = 1.0 - smoothstep(GROOM_SPACING * 0.25, GROOM_SPACING * 0.6, fw);
          col *= 1.0 - GROOM_CONTRAST * vGroom * stripe * aa;
        }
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
          float fade = (1.0 - smoothstep(SPARKLE_FADE * 0.4, SPARKLE_FADE, dist)) * sizeFade * sun * tone * uSparkle;
          col += vec3(0.9, 0.95, 1.0) * g * fade * (0.6 + 0.8 * toward);
        }
        #endif
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
export { SHARED };
