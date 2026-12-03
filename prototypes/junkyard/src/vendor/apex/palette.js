// Vendored copy for the Junkyard Jam prototype.
// Source: src/render/toy/palette.js at commit 17a7216 (apex-drop). Copied, not imported; edits here never flow back.
// APEX DROP — toy-rider palette system.
//
// Every rider vertex carries a palette PART id (_PART) and a shade step. Its UV points at a cell of a
// small palette grid: row = part, column = shade step. Colours, roughness/metalness and glow come from
// tiny DataTextures built from data, so a colourway is just a { part: hex } map: no new geometry,
// material code or art. The material is a stock MeshStandardMaterial (map + emissiveMap +
// roughnessMap/metalnessMap + vertexColors for baked AO), so other renderers can adopt it and chain
// their own shader hooks.

import * as THREE from 'three';

/** Row order = _PART value. Never reorder (GLBs store these indices); append new parts at the end. */
export const TOY_PARTS = [
  'primary', 'secondary', 'tertiary', 'trim', 'dark', 'robot', 'white', 'detail1',
  'detail2', 'detail3', 'visor', 'glow', 'glow2', 'sole', 'metal', 'skin',
];
/** Shade steps -2..+2 map to grid columns 0..4. */
export const TOY_SHADES = [-2, -1, 0, 1, 2];
export const GRID_W = 8;
/** Rows per piece. Each worn piece (head, top, bottom, feet) gets its own block of rows. */
export const GRID_H = 16;
export const TOY_SLOTS = ['head', 'top', 'bottom', 'feet'];
export const TEX_H = GRID_H * TOY_SLOTS.length;

/** Surface response per part: roughness, metalness, glow (emissive strength multiplier, 0 = none). */
export const PART_SURFACE = {
  primary: { rough: 0.72, metal: 0.0 },
  secondary: { rough: 0.74, metal: 0.0 },
  tertiary: { rough: 0.7, metal: 0.0 },
  trim: { rough: 0.6, metal: 0.0 },
  dark: { rough: 0.78, metal: 0.0 },
  robot: { rough: 0.42, metal: 0.25 },
  white: { rough: 0.66, metal: 0.0 },
  detail1: { rough: 0.6, metal: 0.0 },
  detail2: { rough: 0.6, metal: 0.0 },
  detail3: { rough: 0.6, metal: 0.0 },
  visor: { rough: 0.12, metal: 0.1 },
  glow: { rough: 0.4, metal: 0.0, glow: 1 },
  glow2: { rough: 0.4, metal: 0.0, glow: 1 },
  sole: { rough: 0.85, metal: 0.0 },
  metal: { rough: 0.3, metal: 0.85 },
  skin: { rough: 0.6, metal: 0.0 },
};

/** Fallback colours so a part never renders black. */
export const DEFAULT_PART_COLOURS = {
  primary: '#4f6be0', secondary: '#f1e9dc', tertiary: '#ff7a2f', trim: '#1c1f27', dark: '#17181d',
  robot: '#9aa3b2', white: '#f2efe8', detail1: '#ffcf3a', detail2: '#2fd0c8', detail3: '#e8425a',
  visor: '#0d1118', glow: '#4ef2ff', glow2: '#ff5ad8', sole: '#2a2c33', metal: '#c9ced6', skin: '#e3a985',
};

/** UV of a (part, shade) cell centre. */
export function paletteUV(partIndex, shade = 0, slot = 0) {
  const c = Math.max(0, Math.min(4, Math.round(shade) + 2));
  return [(c + 0.5) / GRID_W, (slot * GRID_H + partIndex + 0.5) / TEX_H];
}

const _srgb = new THREE.Color();
function shadeColour(hex, step) {
  const c = _srgb.set(hex);
  let r = c.r, g = c.g, b = c.b; // linear
  if (step < 0) {
    const k = step === -1 ? 0.74 : 0.52;
    r *= k; g *= k; b *= k;
  } else if (step > 0) {
    const t = step === 1 ? 0.2 : 0.42;
    r += (1 - r) * t; g += (1 - g) * t; b += (1 - b) * t;
  }
  c.setRGB(r, g, b);
  return c;
}

/**
 * Resolve a rider's part colours: piece defaults, then the colourway overrides.
 * colourway: null/'signature' keeps the designed colours; otherwise { primary, secondary, accent, emissive, metal }.
 */
export function resolvePartColours(pieceDefaults = {}, colourway = null) {
  const out = { ...DEFAULT_PART_COLOURS, ...pieceDefaults };
  if (colourway && !colourway.signature) {
    if (colourway.primary) out.primary = colourway.primary;
    if (colourway.secondary) out.secondary = colourway.secondary;
    if (colourway.accent) out.tertiary = colourway.accent;
    if (colourway.emissive) out.glow = colourway.emissive;
    if (colourway.metal) out.metal = colourway.metal;
  }
  return out;
}

/**
 * Plain-data palette (for instanced/batched renderers). slotColours: one { part: hex } map per slot.
 * rgb: Float32Array [slot][part][shade] linear RGB; glow: per part. The geometry's _part attribute is
 * slot * GRID_H + part.
 */
export function paletteData(slotColours) {
  const S = TOY_SLOTS.length, P = TOY_PARTS.length, K = TOY_SHADES.length;
  const rgb = new Float32Array(S * P * K * 3);
  const glow = new Float32Array(P);
  for (let si = 0; si < S; si++) {
    const pc = slotColours[si] || {};
    TOY_PARTS.forEach((p, row) => {
      TOY_SHADES.forEach((sh, ci) => {
        const c = shadeColour(pc[p] || DEFAULT_PART_COLOURS[p], sh);
        rgb.set([c.r, c.g, c.b], ((si * P + row) * K + ci) * 3);
      });
      glow[row] = PART_SURFACE[p].glow || 0;
    });
  }
  return { rgb, glow, parts: TOY_PARTS, shades: TOY_SHADES, slots: TOY_SLOTS };
}

/** Build the palette textures (one block of rows per slot): base colour, emissive, roughness(G)/metalness(B). */
export function makePaletteTextures(slotColours) {
  const col = new Uint8Array(GRID_W * TEX_H * 4);
  const emi = new Uint8Array(GRID_W * TEX_H * 4);
  const rm = new Uint8Array(GRID_W * TEX_H * 4);
  const tmp = new THREE.Color();
  for (let si = 0; si < TOY_SLOTS.length; si++) TOY_PARTS.forEach((p, prow) => {
    const partColours = slotColours[si] || {};
    const row = si * GRID_H + prow;
    const surf = PART_SURFACE[p];
    for (let ci = 0; ci < GRID_W; ci++) {
      const s = TOY_SHADES[Math.min(ci, 4)];
      const c = shadeColour(partColours[p] || DEFAULT_PART_COLOURS[p], s);
      tmp.copy(c).convertLinearToSRGB();
      const o = (row * GRID_W + ci) * 4;
      col.set([tmp.r * 255, tmp.g * 255, tmp.b * 255, 255].map(Math.round), o);
      const g = surf.glow || 0;
      emi.set([tmp.r * 255 * g, tmp.g * 255 * g, tmp.b * 255 * g, 255].map(Math.round), o);
      rm.set([255, Math.round(surf.rough * 255), Math.round(surf.metal * 255), 255], o);
    }
  });
  const mk = (data, srgb) => {
    const t = new THREE.DataTexture(data, GRID_W, TEX_H, THREE.RGBAFormat);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(col, true), emissiveMap: mk(emi, true), roughMetalMap: mk(rm, false) };
}

const _materialCache = new Map();
/**
 * Shared stock material for one palette. Riders with the same resolved colours share it.
 * Glow parts emit in HDR (emissiveIntensity > 1) so bloom picks them up.
 */
export function getToyMaterial(slotColours) {
  const key = JSON.stringify(slotColours.map((pc) => TOY_PARTS.map((p) => (pc || {})[p])));
  let m = _materialCache.get(key);
  if (m) return m;
  const tex = makePaletteTextures(slotColours);
  m = new THREE.MeshStandardMaterial({
    name: 'Wearables',
    map: tex.map,
    emissiveMap: tex.emissiveMap,
    emissive: new THREE.Color(1, 1, 1),
    emissiveIntensity: 2.4,
    roughnessMap: tex.roughMetalMap,
    metalnessMap: tex.roughMetalMap,
    roughness: 1,
    metalness: 1,
    vertexColors: true,
  });
  m.userData.toyPalette = paletteData(slotColours);
  _materialCache.set(key, m);
  return m;
}
