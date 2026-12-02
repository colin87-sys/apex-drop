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
  tile: std(0x67708a, { roughness: 0.75 }),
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
export function makeTorii({ span = 26, H = 15, r = 0.75, lanterns = 0, plaque = true } = {}) {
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
  if (plaque) put(g, G.box, JP.vermilion, 0, (nukiY + H * 0.88) / 2, 0, r * 1.1, H * 0.16, r * 0.9);
  if (plaque) put(g, G.box, JP.black, 0, (nukiY + H * 0.88) / 2, r * 0.5, span * 0.12, H * 0.1, 0.12);
  if (plaque) put(g, G.box, JP.gold, 0, (nukiY + H * 0.88) / 2, r * 0.56, span * 0.1, H * 0.075, 0.06);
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

/** Square frustum (top width = ratio x bottom width), unit height and bottom width, cached. */
const frusta = new Map();
function frustum(ratio) {
  if (!frusta.has(ratio)) frusta.set(ratio, shared(new THREE.CylinderGeometry(0.5 * Math.SQRT2 * ratio, 0.5 * Math.SQRT2, 1, 4, 1).rotateY(Math.PI / 4)));
  return frusta.get(ratio);
}

/**
 * One flared temple roof of width w (eaves) and height h at y: a shallow skirt and a steeper top
 * (so the profile reads concave), gold fascia round the eaves, upturned gold corner hooks, a row
 * of vermilion brackets under the eaves and a lantern hanging at each corner.
 */
function templeRoof(g, y, w, h, wallW) {
  // Brackets (the dougong band) under the eaves
  const nb = 7;
  for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, 0], [1, 0, Math.PI / 2], [-1, 0, Math.PI / 2]]) {
    for (let i = 0; i < nb; i++) {
      const o = (i / (nb - 1) - 0.5) * wallW * 0.95;
      put(g, G.box, JP.vermilion, dx ? dx * wallW * 0.56 : o, y - 0.25, dz ? dz * wallW * 0.56 : o, wallW * 0.035, 0.45, wallW * 0.1, 0, ry, 0);
    }
  }
  put(g, G.box, JP.vermilionDark, 0, y + 0.05, 0, wallW * 1.2, 0.4, wallW * 1.2);
  // Gold fascia at the eaves, the skirt, then the steep top
  put(g, G.box, JP.gold, 0, y + 0.3, 0, w * 1.01, 0.32, w * 1.01);
  const hs = h * 0.32;
  put(g, frustum(0.72), JP.tile, 0, y + 0.45 + hs / 2, 0, w, hs, w);
  const ht = h - hs;
  put(g, frustum(0.18), JP.tile, 0, y + 0.45 + hs + ht / 2, 0, w * 0.72, ht, w * 0.72);
  // Gold ridge lines down the four hips
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const hook = put(g, G.cone4, JP.gold, sx * w * 0.515, y + 0.75, sz * w * 0.515, w * 0.03, w * 0.08, w * 0.03);
      hook.rotation.set(sz * 0.35, 0, -sx * 0.35);
      // Lantern hanging under the corner
      const lx = sx * w * 0.42, lz = sz * w * 0.42;
      put(g, G.cyl, JP.rope, lx, y - 0.9, lz, 0.08, 1.6, 0.08);
      put(g, G.cyl, JP.lantern, lx, y - 2.4, lz, w * 0.05, w * 0.08, w * 0.05);
      put(g, G.cyl, JP.black, lx, y - 2.4 + w * 0.045, lz, w * 0.04, 0.25, w * 0.04);
    }
  }
  return y + 0.45 + h;
}

/**
 * Three-tier pagoda after the reference model: a battered stone plinth with steps front and back,
 * a vermilion balcony round each storey, cream walls framed by vermilion posts with glowing
 * lattice windows, wide flared slate roofs with gold eaves and hooks, corner lanterns, and a tall
 * gold sorin (rings and a finial). H is the height to the tip of the spire.
 */
export function makePagoda({ H = 40, tiers = 3 } = {}) {
  const g = new THREE.Group();
  const spire = H * 0.26;
  const plinth = H * 0.07;
  const body = H - spire - plinth;
  const W0 = H * 0.36;
  // Plinth: battered stone (wider at the foot), a cap course and steps up the front and back
  put(g, frustum(0.86), JP.stone, 0, plinth / 2, 0, W0 * 1.45, plinth, W0 * 1.45);
  put(g, G.box, JP.stoneDark, 0, plinth + 0.15, 0, W0 * 1.3, 0.3, W0 * 1.3);
  for (const sz of [-1, 1]) {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const sh = plinth * (1 - i / n);
      put(g, G.box, JP.stone, 0, sh / 2, sz * (W0 * 0.66 + (i + 1) * plinth * 0.22), W0 * 0.3, sh, plinth * 0.22);
    }
  }
  let y = plinth + 0.3;
  const step = body / tiers;
  for (let k = 0; k < tiers; k++) {
    const w = W0 * (1 - k * (tiers > 3 ? 0.1 : 0.17));
    const wall = step * 0.62;
    const rail = Math.min(1.5, wall * 0.28);
    // Balcony round the storey: deck, posts and a top rail
    const bw = w * (k === 0 ? 1.22 : 1.1);
    put(g, G.box, JP.vermilionDark, 0, y + 0.2, 0, bw, 0.4, bw);
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      put(g, G.box, JP.vermilion, dx * bw * 0.49, y + 0.4 + rail, dz * bw * 0.49, dx ? 0.25 : bw, 0.25, dz ? 0.25 : bw);
      put(g, G.box, JP.vermilion, dx * bw * 0.49, y + 0.4 + rail * 0.5, dz * bw * 0.49, dx ? 0.14 : bw, 0.12, dz ? 0.14 : bw);
      for (let i = 0; i <= 6; i++) {
        const o = (i / 6 - 0.5) * bw;
        put(g, G.box, JP.vermilion, dx ? dx * bw * 0.49 : o, y + 0.4 + rail * 0.5, dz ? dz * bw * 0.49 : o, 0.2, rail, 0.2);
      }
    }
    // Walls: cream, vermilion posts at the corners and between the windows, a beam at the top
    const ww = w * 0.86;
    put(g, G.box, JP.cream, 0, y + wall / 2, 0, ww, wall, ww);
    for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, 0], [1, 0, Math.PI / 2], [-1, 0, Math.PI / 2]]) {
      for (let i = 0; i < 4; i++) {
        const o = (i / 3 - 0.5) * ww;
        put(g, G.box, JP.vermilion, dx ? dx * ww * 0.51 : o, y + wall / 2, dz ? dz * ww * 0.51 : o, ww * 0.035, wall, ww * 0.035);
      }
      for (let i = 0; i < 3; i++) {
        const o = (i - 1) * ww * 0.333;
        const wx = dx ? dx * ww * 0.505 : o;
        const wz = dz ? dz * ww * 0.505 : o;
        put(g, G.box, JP.window, wx, y + wall * 0.6, wz, ww * 0.17, wall * 0.42, 0.15, 0, ry, 0);
        // lattice
        put(g, G.box, JP.vermilionDark, wx, y + wall * 0.6, wz, 0.12, wall * 0.42, 0.2, 0, ry, 0);
        put(g, G.box, JP.vermilionDark, wx, y + wall * 0.6, wz, ww * 0.17, 0.12, 0.2, 0, ry, 0);
      }
      put(g, G.box, JP.vermilion, dx ? dx * ww * 0.51 : 0, y + wall - 0.2, dz ? dz * ww * 0.51 : 0, dx ? 0.3 : ww * 1.04, 0.4, dz ? 0.3 : ww * 1.04);
      put(g, G.box, JP.vermilion, dx ? dx * ww * 0.51 : 0, y + 0.3 + rail, dz ? dz * ww * 0.51 : 0, dx ? 0.3 : ww * 1.04, 0.3, dz ? 0.3 : ww * 1.04);
    }
    const roofH = step - wall;
    y = templeRoof(g, y + wall + 0.5, w * 1.7, roofH * 1.25, ww);
    y -= roofH * 0.75;
  }
  // Sorin: square base, a mast, rings that shrink as they rise, a ball finial and a point
  put(g, G.box, JP.gold, 0, y + 0.6, 0, W0 * 0.16, 1.2, W0 * 0.16);
  put(g, G.cyl, JP.gold, 0, y + spire / 2, 0, W0 * 0.03, spire, W0 * 0.03);
  for (let i = 0; i < 9; i++) {
    const rr = W0 * (0.1 - i * 0.004);
    put(g, G.torus, JP.gold, 0, y + spire * (0.14 + i * 0.075), 0, rr * 2, rr * 2, rr * 0.9, Math.PI / 2);
  }
  put(g, G.sphere, JP.gold, 0, y + spire * 0.86, 0, W0 * 0.08, W0 * 0.08, W0 * 0.08);
  put(g, G.cone4, JP.gold, 0, y + spire * 0.96, 0, W0 * 0.03, spire * 0.1, W0 * 0.03);
  return g;
}

/**
 * TORII RUN's tall gate pagoda (sim/boss.js bossPagoda, local metres over its ground, x across the
 * course, -z down it): two great vermilion pillars outside the riding line carry a wide lower
 * roof over an open gate; on it an open storey (posts only outside the line) under the top roof,
 * whose far slope is PRO's landing; a gold spire `tipZ` down the course from the ridge. Returns
 * { g, top } where top holds the top roof's meshes (ghosted while you fly through under it).
 */
const AIM_RED = new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff2a1a, emissiveIntensity: 1.2, roughness: 0.5 });
AIM_RED.userData.shared = true;

export function makeGatePagoda(d) {
  const g = new THREE.Group();
  const P = d.pillar;
  // the open gate: two pillars each side (front and back), a tie beam, lanterns
  for (const sx of [-1, 1]) {
    const cx = sx * (P.u0 + P.u1) / 2;
    const w = P.u1 - P.u0;
    for (const sz of [-1, 1]) put(g, G.cylTaper, JP.vermilion, cx, d.lowUnder / 2, sz * P.depth * 0.32, w * 0.55, d.lowUnder, w * 0.55);
    put(g, G.box, JP.stone, cx, 1.2, 0, w * 1.15, 2.4, P.depth * 0.95);
    put(g, G.box, JP.vermilionDark, cx, d.lowUnder * 0.55, 0, w * 0.4, 1.4, P.depth * 0.7);
    for (const sz of [-1, 1]) put(g, G.cyl, JP.lantern, cx - sx * w * 0.55, d.lowUnder - 4, sz * P.depth * 0.32, 1.8, 3, 1.8);
  }
  // lower roof: wide flared eaves over the gate
  const lr = d.lowRoof;
  put(g, G.box, JP.vermilionDark, 0, d.lowUnder + 0.3, 0, lr.half * 1.7, 0.6, lr.depth * 0.75);
  put(g, G.box, JP.gold, 0, d.lowUnder + 0.7, 0, lr.half * 2.02, 0.35, lr.depth * 1.01);
  const hl = d.lowTop - d.lowUnder - 0.85;
  put(g, frustum(0.78), JP.tile, 0, d.lowUnder + 0.85 + hl / 2, 0, lr.half * 2, hl, lr.depth);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const hook = put(g, G.cone4, JP.gold, sx * lr.half * 1.01, d.lowUnder + 1.1, sz * lr.depth * 0.505, 1.4, 3.6, 1.4);
    hook.rotation.set(sz * 0.35, 0, -sx * 0.5);
  }
  // the open storey: posts outside the riding line, a balcony rail outside them, glowing lanterns
  const tr = d.topRoof;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) put(g, G.box, JP.vermilion, sx * (d.open + d.post / 2), (d.lowTop + d.ceil) / 2, sz * tr.depth * 0.36, d.post, d.ceil - d.lowTop, d.post);
    put(g, G.box, JP.vermilion, sx * (d.open + d.post / 2), d.lowTop + 1.2, 0, d.post * 0.6, 0.3, tr.depth * 0.75);
    put(g, G.box, JP.window, sx * (d.open + d.post * 1.2), (d.lowTop + d.ceil) / 2, 0, 0.3, (d.ceil - d.lowTop) * 0.5, tr.depth * 0.55);
  }
  // top roof: its own group (ghosted from under it); the ridge is PRO's touchdown
  const top = new THREE.Group();
  g.add(top);
  put(top, G.box, JP.vermilionDark, 0, d.ceil + 0.2, 0, tr.half * 1.6, 0.5, tr.depth * 0.8);
  put(top, G.box, JP.gold, 0, d.ceil + 0.45, 0, tr.half * 2.02, 0.32, tr.depth * 1.01);
  const ht = d.ridge - d.ceil - 0.6;
  put(top, frustum(0.18), JP.tile, 0, d.ceil + 0.6 + ht / 2, 0, tr.half * 2, ht, tr.depth);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const hook = put(top, G.cone4, JP.gold, sx * tr.half * 1.01, d.ceil + 0.9, sz * tr.depth * 0.505, 1.2, 3, 1.2);
    hook.rotation.set(sz * 0.35, 0, -sx * 0.5);
  }
  // the spire (sorin), split in two: a gold mast with rings either side of the riding line, `tipU`
  // out, joined at the top by a gold bar with a bell. PRO rides the roof between the masts and
  // under the bar; LEGEND passes just over the bar.
  const sp = d.tip - d.ridge;
  const z = -d.tipZ;
  const tu = d.aim ? 0 : d.tipU || 0;
  if (d.aim) {
    // the aiming game (sim/boss.js BOSS_OPTS.pagodaAim): a heart pillar on the line in the open
    // storey, banded in glowing red (fly round it), and one thick gold mast on the line over the
    // roof, red at its foot (PRO rides round it), its gold tip LEGEND's
    const hr = d.aim.heart;
    const hh = d.ceil - d.lowTop;
    put(g, G.cyl, JP.vermilion, 0, d.lowTop + hh / 2, 0, hr * 2, hh, hr * 2);
    for (const f of [0.2, 0.5, 0.8]) put(g, G.cyl, AIM_RED, 0, d.lowTop + hh * f, 0, hr * 2 + 0.3, 0.7, hr * 2 + 0.3);
    const mr = d.aim.mast;
    put(g, G.cyl, AIM_RED, 0, d.ridge + 2, z, mr * 2 + 0.4, 4, mr * 2 + 0.4);
    put(g, G.cyl, JP.gold, 0, d.ridge + sp / 2, z, mr * 2, sp, mr * 2);
    for (let i = 0; i < 5; i++) put(g, G.torus, JP.gold, 0, d.ridge + sp * (0.35 + i * 0.1), z, mr * 2 + 1.6 - i * 0.2, mr * 2 + 1.6 - i * 0.2, 1.8, Math.PI / 2);
    const point = put(g, G.cone4, JP.gold, 0, d.tip + 0.6, z, mr * 1.2, 1.6, mr * 1.2);
    return { g, top, point };
  }
  for (const sx of tu ? [-1, 1] : [0]) {
    const cx = sx * tu;
    put(g, G.box, JP.gold, cx, d.ridge - 0.4, z, 2.2, 1.6, 2.2);
    put(g, G.cyl, JP.gold, cx, d.ridge + sp / 2, z, 0.8, sp, 0.8);
    for (let i = 0; i < 7; i++) put(g, G.torus, JP.gold, cx, d.ridge + sp * (0.12 + i * 0.09), z, 2.4 - i * 0.15, 2.4 - i * 0.15, 1.8, Math.PI / 2);
    put(g, G.sphere, JP.gold, cx, d.tip - 2.2, z, 1.8, 1.8, 1.8);
    put(g, G.cone4, JP.gold, cx, d.tip + 0.2, z, 0.7, 1.6, 0.7);
  }
  const point = tu ? put(g, G.box, JP.gold, 0, d.tip - 0.5, z, tu * 2 + 0.8, 0.9, 0.9) : put(g, G.cone4, JP.gold, 0, d.tip - 0.6, z, 0.8, 1.4, 0.8);
  if (tu) put(g, G.sphere, JP.gold, 0, d.tip - 2, z, 1.3, 1.6, 1.3); // the bell
  return { g, top, point };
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
