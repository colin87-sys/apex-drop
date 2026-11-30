// APEX DROP — boss jump set pieces for TORII RUN (plans/boss-jumps 4.6), modelled after the
// reference art: Myojin-style torii with a curved, upturned top beam and hanging lanterns, a
// five-tier pagoda with flared roofs, balconies, lit windows and a gold spire, a gatehouse roof
// over the lip, cherry trees and stone lanterns. Low-poly to match the game.
//
// Every builder returns a THREE.Group in local space: y up, x across the course, z along it
// (the rider travels toward -z). Its origin is at ground level in the middle of its footprint.

import * as THREE from 'three';

function shared(m) {
  m.userData = m.userData || {};
  m.userData.shared = true;
  return m;
}

const std = (color, extra = {}) => shared(new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...extra }));

export const JP = {
  vermilion: std(0xd83a1c, { roughness: 0.55 }),
  vermilionDark: std(0x9e2412, { roughness: 0.6 }),
  black: std(0x17161a, { roughness: 0.8 }),
  tile: std(0x56607a, { roughness: 0.7 }),
  trim: std(0xf4ead8, { roughness: 0.8 }),
  tileEdge: std(0x22252f, { roughness: 0.8 }),
  cream: std(0xf1e4c8, { roughness: 0.85 }),
  stone: std(0x8d8a86, { roughness: 0.95 }),
  stoneDark: std(0x5f5d5b, { roughness: 0.95 }),
  gold: std(0xf2b41d, { metalness: 0.5, roughness: 0.35, emissive: 0x6a4200, emissiveIntensity: 0.35 }),
  window: std(0xffd58a, { emissive: 0xffa53a, emissiveIntensity: 1.1 }),
  lantern: std(0xfff0c8, { emissive: 0xffa040, emissiveIntensity: 1.3 }),
  lanternMark: std(0xe2401c, { emissive: 0x801000, emissiveIntensity: 0.6 }),
  bark: std(0x4a2f24, { roughness: 0.95 }),
  blossom: std(0xffb3cf, { roughness: 0.9 }),
  blossomLight: std(0xffd3e3, { roughness: 0.9 }),
  rope: std(0x2a2420),
};

const G = {
  box: shared(new THREE.BoxGeometry(1, 1, 1)),
  cyl: shared(new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
  cylTaper: shared(new THREE.CylinderGeometry(0.44, 0.5, 1, 10)),
  sphere: shared(new THREE.SphereGeometry(0.5, 12, 8)),
  ico: shared(new THREE.IcosahedronGeometry(0.5, 0)),
  cone4: shared(new THREE.ConeGeometry(0.5, 1, 4, 1)),
  // Hip roof: a 4-sided frustum (wide eaves, narrow ridge), rotated so its faces square up
  roof: shared(new THREE.CylinderGeometry(0.16, 0.5 * Math.SQRT2, 1, 4, 1).rotateY(Math.PI / 4)),
  torus: shared(new THREE.TorusGeometry(0.5, 0.09, 6, 16)),
};

function put(g, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  g.add(m);
  return m;
}

/**
 * A beam along x from -len/2 to len/2 at height y whose ends sweep up by `rise` (the torii's
 * kasagi): N boxes following y + rise * |x / half|^3, each tilted to the curve.
 */
function curvedBeam(g, mat, len, y, rise, h, d, n = 14) {
  const half = len / 2;
  const f = (x) => y + rise * Math.abs(x / half) ** 3;
  for (let i = 0; i < n; i++) {
    const x0 = -half + (len * i) / n;
    const x1 = x0 + len / n;
    const y0 = f(x0);
    const y1 = f(x1);
    const m = put(g, G.box, mat, (x0 + x1) / 2, (y0 + y1) / 2, 0, Math.hypot(x1 - x0, y1 - y0) + 0.04, h, d);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  }
}

/** A paper lantern hanging from height y (its top), with dark caps and a red mark. */
function hangingLantern(g, x, y, z, s = 1, drop = 1.2) {
  put(g, G.cyl, JP.rope, x, y - drop / 2, z, 0.06, drop, 0.06);
  const cy = y - drop - 0.9 * s;
  put(g, G.cyl, JP.black, x, cy + 0.85 * s, z, 0.8 * s, 0.18 * s, 0.8 * s);
  put(g, G.sphere, JP.lantern, x, cy, z, 1.25 * s, 1.6 * s, 1.25 * s);
  put(g, G.box, JP.lanternMark, x, cy, z + 0.6 * s, 0.5 * s, 0.5 * s, 0.05);
  put(g, G.cyl, JP.black, x, cy - 0.85 * s, z, 0.8 * s, 0.18 * s, 0.8 * s);
}

/**
 * Myojin torii: tapered vermilion pillars on black feet, a straight tie beam (nuki) through
 * them, a central strut with a plaque, and the curved two-layer top beam (shimaki + black
 * kasagi) sweeping up at the ends. span = pillar centres, H = top of the kasagi at its middle.
 */
export function makeTorii({ span = 26, H = 15, r = 0.75, lanterns = 0 } = {}) {
  const g = new THREE.Group();
  const half = span / 2;
  const lean = 0.012; // pillars lean in a touch, like the real thing
  for (const side of [-1, 1]) {
    const p = put(g, G.cylTaper, JP.vermilion, side * half, H * 0.47, 0, r * 2, H * 0.94, r * 2);
    p.rotation.z = side * lean;
    put(g, G.cyl, JP.black, side * half, 0.7, 0, r * 2.4, 1.4, r * 2.4);
    put(g, G.cyl, JP.black, side * half, H * 0.73, 0, r * 2.15, 0.35, r * 2.15);
  }
  const nukiY = H * 0.72;
  put(g, G.box, JP.vermilion, 0, nukiY, 0, span + r * 5, r * 1.1, r * 1.2);
  // Central strut and plaque
  put(g, G.box, JP.vermilion, 0, (nukiY + H * 0.88) / 2, 0, r * 1.1, H * 0.16, r * 0.9);
  put(g, G.box, JP.black, 0, (nukiY + H * 0.88) / 2, r * 0.5, span * 0.12, H * 0.1, 0.12);
  put(g, G.box, JP.gold, 0, (nukiY + H * 0.88) / 2, r * 0.56, span * 0.1, H * 0.075, 0.06);
  // Top beam: shimaki (vermilion) under the black kasagi, both sweeping up at the ends
  const topLen = span + r * 9;
  curvedBeam(g, JP.vermilion, topLen - 1, H * 0.9, H * 0.05, r * 1.0, r * 1.4);
  curvedBeam(g, JP.black, topLen, H * 0.965, H * 0.07, r * 0.85, r * 1.9);
  for (let i = 0; i < lanterns; i++) {
    const x = -half + r * 3 + ((span - r * 6) * (i + 0.5)) / lanterns;
    hangingLantern(g, x, nukiY - r * 0.55, 0, Math.max(0.8, span / 26), 0.9);
  }
  return g;
}

/**
 * A pagoda roof (tier eave): dark tiled hip roof over a thin eave slab, with gold upturned tips
 * on its four corners. w = eave width; returns the y of its ridge.
 */
function roofTier(g, y, w, h) {
  put(g, G.box, JP.tileEdge, 0, y + 0.15, 0, w * 1.02, 0.45, w * 1.02);
  // Light trim along the eaves and the hips, so the roofs read from above in low sun
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) put(g, G.box, JP.trim, dx * w * 0.51, y + 0.42, dz * w * 0.51, dx ? 0.35 : w * 1.04, 0.22, dz ? 0.35 : w * 1.04);
  put(g, G.roof, JP.tile, 0, y + 0.35 + h / 2, 0, w, h, w);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tip = put(g, G.cone4, JP.gold, sx * w * 0.5, y + 0.7, sz * w * 0.5, w * 0.06, w * 0.11, w * 0.06);
      tip.rotation.set(sz * 0.7, 0, -sx * 0.7);
    }
  }
  return y + 0.35 + h;
}

/**
 * Five-tier pagoda (gojū-no-tō), H tall to the tip of its gold spire. Stone plinth, cream walls
 * with vermilion posts and lit windows, a balcony rail on each tier, flared tiled roofs that
 * step in as it rises, and the sorin: a gold spire of rings with a finial.
 */
export function makePagoda({ H = 40, tiers = 5 } = {}) {
  const g = new THREE.Group();
  const spire = H * 0.22;
  const body = H - spire;
  const W0 = H * 0.42;
  const plinth = Math.max(1.2, H * 0.035);
  put(g, G.box, JP.stone, 0, plinth / 2, 0, W0 * 1.35, plinth, W0 * 1.35);
  put(g, G.box, JP.stoneDark, 0, plinth + 0.2, 0, W0 * 1.2, 0.4, W0 * 1.2);
  let y = plinth + 0.4;
  const step = (body - plinth) / tiers;
  for (let k = 0; k < tiers; k++) {
    const w = W0 * (1 - k * 0.11);
    const wall = step * 0.55;
    // Walls: cream core, vermilion corner posts and a band, lit windows on each face
    put(g, G.box, JP.cream, 0, y + wall / 2, 0, w * 0.78, wall, w * 0.78);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, G.box, JP.vermilion, sx * w * 0.39, y + wall / 2, sz * w * 0.39, w * 0.07, wall, w * 0.07);
    put(g, G.box, JP.vermilion, 0, y + wall - 0.25, 0, w * 0.8, 0.5, w * 0.8);
    for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, 0], [1, 0, Math.PI / 2], [-1, 0, Math.PI / 2]]) {
      for (const o of [-0.18, 0.18]) {
        const wx = dx ? dx * w * 0.395 : o * w;
        const wz = dz ? dz * w * 0.395 : o * w;
        put(g, G.box, JP.window, wx, y + wall * 0.5, wz, w * 0.11, wall * 0.45, 0.12, 0, ry, 0);
      }
    }
    // Balcony rail just under the roof
    const ry = y + wall * 0.18;
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      put(g, G.box, JP.vermilionDark, dx * w * 0.47, ry + 0.6, dz * w * 0.47, dx ? 0.18 : w * 0.95, 0.22, dz ? 0.18 : w * 0.95);
    }
    put(g, G.box, JP.black, 0, ry, 0, w * 0.96, 0.25, w * 0.96);
    // Roof
    const roofW = w * 1.55;
    y = roofTier(g, y + wall, roofW, step * 0.4);
    y -= step * 0.05;
  }
  // Sorin: base, nine rings and a finial
  put(g, G.box, JP.gold, 0, y + 0.3, 0, W0 * 0.12, 0.6, W0 * 0.12);
  put(g, G.cyl, JP.gold, 0, y + spire / 2, 0, W0 * 0.025, spire, W0 * 0.025);
  for (let i = 0; i < 9; i++) {
    const rr = W0 * (0.09 - i * 0.004);
    put(g, G.torus, JP.gold, 0, y + spire * (0.15 + i * 0.065), 0, rr * 2, rr * 2, rr * 2, Math.PI / 2);
  }
  put(g, G.sphere, JP.gold, 0, y + spire * 0.86, 0, W0 * 0.05, W0 * 0.07, W0 * 0.05);
  put(g, G.cone4, JP.gold, 0, y + spire * 0.96, 0, W0 * 0.03, spire * 0.12, W0 * 0.03);
  // Festival lantern strings from the spire down to the ground at four corners far out: a glowing
  // tent that marks the pagoda from above and from the lip
  const top = new THREE.Vector3(0, y + spire * 0.5, 0);
  const R = W0 * 1.9;
  for (let c = 0; c < 4; c++) {
    const a = Math.PI / 4 + (c * Math.PI) / 2;
    const end = new THREE.Vector3(Math.cos(a) * R, 0.5, Math.sin(a) * R);
    const n = 9;
    let prev = top;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const p = top.clone().lerp(end, k);
      p.y -= Math.sin(k * Math.PI) * H * 0.06; // sag
      const mid = prev.clone().add(p).multiplyScalar(0.5);
      const seg = put(g, G.box, JP.rope, mid.x, mid.y, mid.z, 0.12, 0.12, prev.distanceTo(p) + 0.05);
      seg.lookAt(p.x, p.y, p.z);
      if (i < n) put(g, G.sphere, JP.lantern, p.x, p.y - 0.9, p.z, 1.3, 1.7, 1.3);
      prev = p;
    }
  }
  return g;
}

/**
 * The gatehouse over the lip: two vermilion posts either side of the ramp's top and a tiled hip
 * roof spanning it with gold ridge ends, plus a black name board. width = between the posts.
 */
export function makeGatehouse({ width = 22, H = 9 } = {}) {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    put(g, G.cylTaper, JP.vermilion, side * width / 2, H / 2, 0, 1.3, H, 1.3);
    put(g, G.cyl, JP.black, side * width / 2, 0.5, 0, 1.6, 1, 1.6);
  }
  put(g, G.box, JP.vermilion, 0, H - 0.4, 0, width + 2, 0.8, 1.2);
  put(g, G.box, JP.black, 0, H - 2.2, 0.7, width * 0.36, 1.8, 0.15);
  put(g, G.box, JP.gold, 0, H - 2.2, 0.8, width * 0.32, 1.4, 0.06);
  const roofW = width + 8;
  put(g, G.box, JP.tileEdge, 0, H + 0.3, 0, roofW, 0.5, 7);
  put(g, G.roof, JP.tile, 0, H + 1.9, 0, roofW, 3, 7.5);
  for (const side of [-1, 1]) {
    const tip = put(g, G.cone4, JP.gold, side * roofW * 0.5, H + 1.1, 0, 0.9, 2.2, 0.9);
    tip.rotation.z = -side * 0.8;
    put(g, G.cone4, JP.gold, side * roofW * 0.3, H + 3.6, 0, 0.7, 1.6, 0.7);
  }
  return g;
}

/** A cherry tree in bloom: a leaning trunk with two limbs and a cloud of pink blossom. */
export function makeCherry(scale = 1, seed = 0) {
  const g = new THREE.Group();
  const r = (k) => {
    const a = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
    return a - Math.floor(a);
  };
  const H = 5 * scale;
  const trunk = put(g, G.cylTaper, JP.bark, 0, H / 2, 0, 0.7 * scale, H, 0.7 * scale);
  trunk.rotation.z = (r(1) - 0.5) * 0.3;
  for (const side of [-1, 1]) {
    const limb = put(g, G.cylTaper, JP.bark, side * 1.2 * scale, H * 0.85, 0, 0.35 * scale, H * 0.5, 0.35 * scale);
    limb.rotation.z = -side * 0.8;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r(i + 3);
    const d = (i === 0 ? 0 : 2.2 + r(i) * 1.4) * scale;
    const s = (3.2 + r(i + 9) * 1.8) * scale;
    put(g, G.ico, i % 3 ? JP.blossom : JP.blossomLight, Math.cos(a) * d, H + 1.2 * scale + r(i + 5) * 1.6 * scale, Math.sin(a) * d, s, s * 0.8, s);
  }
  return g;
}

/** A stone lantern (tōrō) with a lit fire box. */
export function makeStoneLantern(scale = 1) {
  const g = new THREE.Group();
  const s = scale;
  put(g, G.box, JP.stoneDark, 0, 0.25 * s, 0, 1.4 * s, 0.5 * s, 1.4 * s);
  put(g, G.cyl, JP.stone, 0, 1.2 * s, 0, 0.5 * s, 1.6 * s, 0.5 * s);
  put(g, G.box, JP.stone, 0, 2.1 * s, 0, 1.2 * s, 0.3 * s, 1.2 * s);
  put(g, G.box, JP.window, 0, 2.65 * s, 0, 0.8 * s, 0.8 * s, 0.8 * s);
  put(g, G.roof, JP.stoneDark, 0, 3.4 * s, 0, 1.9 * s, 0.8 * s, 1.9 * s);
  put(g, G.sphere, JP.stone, 0, 3.95 * s, 0, 0.35 * s, 0.35 * s, 0.35 * s);
  return g;
}
