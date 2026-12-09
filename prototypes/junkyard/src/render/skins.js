// Rider skins (junkyard-proto/v2-look/FABLE-RIDER-AND-TRAIL-LOOK-PLAN.md, section 2.1; stage L3). Pure data and
// colour maths: no three.js, no DOM. A skin is three colours and ink: the primary (the jacket, 45 to 55% of the
// figure), the secondary (the trousers), the accent (the hottest colour, on what moves most: gloves, the beanie's cuff,
// the board's base, boot soles, the back print). The paint trail and the air streak take the same three colours, so
// the rider and the colour on the snow belong together. tests/skins.test.mjs checks the rules numerically.
//
// The world is pale and quiet; the rider is the only saturated thing. Gold (GOLD) is reserved for "pop here": no
// skin colour may sit within GOLD_HUE_MIN degrees of its hue.

export const INK = '#1B1F3B';
export const GOLD = '#FFC21A';
export const GOLD_HUE_MIN = 12; // degrees

// The plan's three starter skins, nudged where its own rules said to: lemon sat 8 degrees from gold (moved to 57),
// violet's hue (261) was inside the snow shadow's range (195 to 265; moved to 272) and coral's saturation was 0.70 (now 0.76).
export const SKINS = {
  marmalade: { name: 'Marmalade', primary: '#FF5A1F', secondary: '#12C8B4', accent: '#FFF41E' },
  grapeSoda: { name: 'Grape Soda', primary: '#9A38F0', secondary: '#A6E61E', accent: '#FF3D52' },
  signal: { name: 'Signal', primary: '#E8262E', secondary: '#38F0B8', accent: '#FFF41E' },
};
export const DEFAULT_SKIN = 'marmalade'; // owner decision 5

// The five playable riders' colours (src/ui/riders.js; concept art in project-files characters/). Until a rider's rigged
// model is in the game, the run uses the procedural rider in these colours. They follow the rules above except where the
// rider's art needs otherwise, named in `except` (tests/riders.test.mjs checks the rest, and a contrast floor instead):
//   shadowHue  Dane's royal blue sits in the snow shadow's hues; it is kept darker than the shadow instead
//   secondary  Freya's trousers are white in her art; the ink outline separates them from the snow
export const RIDER_SKINS = {
  kai: { name: 'Kai', primary: '#FF5A1F', secondary: '#12C8B4', accent: '#FFF41E' },
  mia: { name: 'Mia', primary: '#FF2E88', secondary: '#12C8E6', accent: '#FF1EB4' },
  dane: { name: 'Dane', primary: '#2456F0', secondary: '#F2FF1E', accent: '#FF6A1E', except: ['shadowHue'] },
  luna: { name: 'Luna', primary: '#9A38F0', secondary: '#A6E61E', accent: '#D4FF1E' },
  freya: { name: 'Freya', primary: '#E0123C', secondary: '#F2F4FA', accent: '#FF8A1E', except: ['secondary'] },
};

// ---- colour maths (sRGB hex) ----
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}
export function hex([r, g, b]) {
  const c = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}
/** [hue degrees, saturation, value] (HSV). */
export function hsv(h) {
  const [r, g, b] = rgb(h), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hue = 0;
  if (d > 0) hue = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return [(hue + 360) % 360, mx ? d / mx : 0, mx];
}
const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
/** Relative luminance (WCAG). */
export function luminance(h) { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
/** The smaller angle between two hues (degrees). */
export const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** Mix two hex colours (t 0 = a). */
export const mixHex = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
/** Multiply a hex colour by k (per channel or one number). */
export const scaleHex = (a, k) => { const x = rgb(a), kk = Array.isArray(k) ? k : [k, k, k]; return hex(x.map((v, i) => v * kk[i])); };

/** The rider's part colours for a skin (riderModel.js RIDER_COLOURS, riderBoard.js C). */
export function riderColours(skin) {
  const { primary: p, secondary: s, accent: a } = skin;
  return {
    hoodie: p, hoodieRib: scaleHex(p, 0.82), hoodieShade: scaleHex(p, 0.9), patch: a, print: a,
    pants: s, pantsLight: mixHex(s, '#FFFFFF', 0.18),
    beanie: INK, beanieCuff: a, beanieRib: scaleHex(a, 0.86),
    gaiter: s, glove: a, string: a,
    boot: '#2A2E4A', bootPanel: s, sole: a, lace: INK,
    board: { red: p, redDeep: scaleHex(p, 0.8), white: a, base: a, strap: s }, // (the mustard strap sat 7 degrees from gold)
  };
}

/** The paint slots 0..2 (primary, secondary, accent) and the HUD's CSS variables for a skin. */
export function paintColours(skin) { return [skin.primary, skin.secondary, skin.accent]; }
export function hudVars(skin) {
  return { '--skin-primary': skin.primary, '--skin-secondary': skin.secondary, '--skin-accent': skin.accent, '--skin-ink': INK };
}

/** The skin named by ?skin= (or the default). */
/** Look plan 4.5: the scarf is the skin's accent, its last share the primary. */
export function tailColours(skin) { return { accent: skin.accent, primary: skin.primary }; }

export const skinOf = (name) => SKINS[name] || RIDER_SKINS[name] || SKINS[DEFAULT_SKIN];
