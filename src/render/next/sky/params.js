// APEX DROP next — per-biome sky, sun, cloud and fog parameters (owned by WS1).
//
// Schema: every key in SKY_DEFAULTS. A biome entry overrides any subset. Colours are sRGB hex
// strings, everything else is a number. All values blend linearly across biome borders
// (biomeInfo.blend), the sun as a normalised direction.
//
// Colours listed in DISPLAY_KEYS are DISPLAY-referred: the colour you want to see on screen
// (from the graffiti key art). sky/tonemap.js inverts the display curve at load to find the linear
// radiance that produces them. The other colours (sun, in-scatter, env ground) are
// light tints, converted sRGB -> linear as usual.
//
// Sun direction: sunAzimuth in degrees, 0 = straight down the track (-Z), +90 = right (+X);
// sunElevation in degrees above the horizon. The lighting builder (WS2) reads the resulting
// atmosphere.uSunDir, so this is THE sun for sky, shadows and specular.
//
// The hero cameras look about 4 to 12 degrees left of -Z (azimuth -4 to -12), so a sun at
// azimuth 33 / elevation 14.5 lands in the upper-right corner of H3-icechasm (target: 1455, 40),
// one at 30 / 11 in the upper right of H1-resort (target: 1510, 60) and one at -24 / 9.5 left of
// centre, half set behind the kicker deck in H4-sunset (at -42 it hid behind the left range).
//
// Per-biome parameters may later move into the biome files (WS5-WS8): they can export
// `sky: { ...overrides }` and sky/index.js merges it over the entry here (see resolveSkyParams).

export const DISPLAY_KEYS = [
  'zenith', 'skyMid', 'horizon', 'horizonSun', 'below', 'sunGlow', 'sunDiscColor', 'sunDiscShade',
  'raysColor', 'raysColor2', 'sunWarmColor', 'inkColor',
  'cloudHi', 'cloudLit', 'cloudShade', 'cloudDeep', 'cloudRim',
  'seaLit', 'seaShade', 'seaGap', 'mistColor', 'abyssColor',
  'cardLit', 'cardShade', 'panoMist', 'cirrusTop', 'cirrusUnder',
];

// Street-graffiti palette: deep ultramarine skies, pure white / gold-lit cloud tops, violet and
// indigo shade with a halftone dot screen, near-black violet ink. Shadows are coloured, never grey.

export const SKY_DEFAULTS = {
  // Sun
  sunAzimuth: 30,
  sunElevation: 35,
  sunColor: '#fff4dc', // direct sun colour (also drives the directional light colour)
  sunDisc: 18, // radiance of the hot core (the post's sun tap looks for it)
  sunSize: 0.9, // angular radius of the disc, degrees (round on screen at any FOV)
  sunCore: 0.45, // hot core radius as a share of the disc; the rest is sunDiscColor
  sunDiscColor: '#fff6d0', // disc outside the core (display-referred)
  sunDiscShade: '#ffc84a', // halftone dots over the lower half of the disc
  sunDiscDots: 0.0, // density of those dots
  sunRingDots: 0.0, // ring of halftone dots in the sky around the disc
  sunHalo: 0.35, // flat soft halo: how far it pulls the sky toward sunGlow
  sunHaloSize: 3.5, // halo radius in disc radii
  sunGlow: '#fff0d0', // halo colour (display-referred)
  coronaWide: 0.04, // broad sun glow in the gradient (also tints the fog toward the sun)
  coronaMid: 0.0, // tight glow (pow 60)

  // God-ray wedges fanning from the sun (drawn in the dome)
  raysCount: 16, // wedge slots around the sun (some are skipped at random)
  raysStrength: 0.0, // 0 off .. 1 full raysColor
  raysLength: 40, // degrees from the sun
  raysOverCloud: 0.3, // share of the strength over clouds and far ranges
  raysColor: '#ffe9a0',
  raysFan: 0, // 0: raysCount (3-6) broad uneven shafts falling away from the sun; 1: a full fan
  raysSpread: 70, // shafts: total angular spread of the bundle, degrees
  raysWidth: 1.0, // shafts: width scale
  raysColor2: '#ff8a1a', // fan: the alternate wedge colour
  sunWarm: 0.0, // warm wash around the sun in the sky gradient (0 off .. 1 full sunWarmColor)
  sunWarmSize: 12, // its angular size, degrees
  sunWarmColor: '#ffe6b0',

  // Sky gradient (display-referred)
  zenith: '#1d3fb8',
  skyMid: '#3566e0',
  horizon: '#6e9bf2', // horizon away from the sun
  horizonSun: '#9cc0fa', // horizon under the sun
  below: '#5a78d8', // below the horizon (haze over the valleys)
  midHeight: 0.22, // sin(elevation) where the mid colour sits
  horizonSharp: 7.0, // how quickly the horizon colour gives way to the mid colour
  horizonSunPow: 3.0, // azimuthal spread of the warm horizon under the sun (higher = narrower)
  horizonSunHeight: 0.18, // how far up the sky the sun-side warmth reaches (sin elevation)
  skyIntensity: 1.0,
  skyBrush: 0.0, // brushed-paint streaks in the gradient (0 off .. 0.15 strong)
  skyBrushX: 3, // streak repeats around the sky (horizontal scale of the noise)
  skyBrushY: 16, // vertical scale (higher = thinner streaks)

  // Ink and halftone (shared by clouds, cloud sea and far ranges)
  inkColor: '#16123a',
  inkOuter: 3.0, // silhouette ink width, px at 941 px viewport height (heavier on shaded sides)
  inkInner: 1.6, // puff-overlap ink width, px
  panoInk: 1.0, // far-range ink amount
  halftonePx: 5.5, // halftone dot cell, px (anchored to the dome, quantised)

  // Sculpted cumulus (sky/dome.js): two bands of puff stacks. A = far, low, small; B = near, huge.
  cloudAEl: 1.5, // base elevation, degrees
  cloudASpread: 2, // random spread of the bases, degrees
  cloudACells: 36, // cells around the sky (one cloud at most per cell)
  cloudACover: 0.0, // share of cells holding a cloud
  cloudASquash: 0.7, // height / width of the puffs (< 1 flattens)
  cloudASize: 0.4, // half width as a share of the cell
  cloudAHaze: 0.3, // pull toward the horizon colour
  cloudAOpacity: 1.0,
  cloudBEl: 9,
  cloudBSpread: 8,
  cloudBCells: 18,
  cloudBCover: 0.0,
  cloudBSquash: 0.85,
  cloudBSize: 0.4,
  cloudBHaze: 0.0,
  cloudBOpacity: 1.0,
  cloudTower: 1.0, // height of the middle row and crown
  cloudTail: 0.0, // wind-streaked base sheet length (0 off)
  cloudSculpt: 0.32, // share of each puff's own sphere normal in the shading (bulges)
  cloudHi: '#fff6dc', // highlight band
  cloudLit: '#f8cf8a', // sunlit (gold / peach)
  cloudShade: '#9c86d6', // shade (lavender-violet)
  cloudDeep: '#5a48b0', // halftone dots inside the shade
  cloudRim: '#fff2c0', // hard rim on the sun-facing silhouette
  cloudTopBias: 0.5, // + lights the tops whatever the sun does, - under-lights (sunset)
  cloudRimAmount: 0.8,
  cloudFront: 0.35, // light from the viewer's side: how lit a backlit cloud stays
  cloudSoft: 0.9, // silhouette AA, px
  cloudToon: 0.03, // width of the cel band edges (light-term units)
  cloudHiThreshold: 0.74, // light term above which the highlight band starts
  cloudTerminator: 0.22, // light term of the lit / shade edge
  cloudHalftone: 0.85, // halftone density

  // Swept cirrus streaks (sky/dome.js cirrusBand): tapered 3-strand brush strokes, behind the cumulus
  cirrusCover: 0.0, // share of cells holding a streak
  cirrusEl: 16, // base elevation, degrees
  cirrusSpread: 7, // random spread, degrees
  cirrusCells: 20, // cells around the sky
  cirrusLength: 0.9, // half length in cells
  cirrusThick: 0.45, // half thickness at the head, degrees
  cirrusSlant: 12, // stroke angle, degrees (+ rises to the right)
  cirrusOpacity: 1.0,
  cirrusTop: '#ffffff',
  cirrusUnder: '#b8a6f0',

  // Cloud sea / valley haze below the horizon: 3 rows of puffs at fixed distances
  seaAmount: 0.0, // 0 none .. 1 solid cloud sea in the dome below the horizon
  seaDepth: 600, // metres below the camera of the puff crowns
  seaCover: 0.9, // share of puffs present along a row
  seaPuff: 450, // puff radius, metres
  seaFar: 16000, // row distances, metres
  seaMid: 6500,
  seaNear: 2600,
  seaPuffy: 1.0, // 0 flat haze bands .. 1 round puffs
  seaHaze: 0.00004, // per metre: far rows melt into the horizon
  seaRim: 0.5,
  seaLit: '#ffffff',
  seaShade: '#a29ae6',
  seaGap: '#6a5ac8', // the body deeper below each row
  mistAmount: 0.0, // opacity of the parallax mist sheets (sky/mist.js)
  mistOffset: 55, // metres below the track deck of the top slice
  mistSpacing: 14, // metres between slices
  mistCover: 0.5,
  mistNear: 160, // fully transparent within this many metres of the camera
  mistFar: 420, // full strength from here
  mistColor: '#c8d4fa',
  // Instanced painted cloud cards on the cloud sea (sky/cards.js)
  cardDensity: 0.0, // share of world cells holding a card (0 = none)
  cardCell: 600, // world cell size, metres
  cardWidth: 300, // mean card width, metres
  cardAspect: 0.4, // height / width
  cardOffset: 40, // base below the track deck, metres
  cardJitter: 30, // random extra depth, metres
  cardNear: 150, // fade out closer than this
  cardLit: '#ffffff',
  cardShade: '#9c90e0',

  // Far ranges baked into the dome (sky/pano.js, tools/envgen/skypano.py)
  panoAmount: 1.0,
  panoGain: 2.0, // radiance gain (the strip is stored at half scale)
  panoHaze: 0.1, // aerial extinction per sqrt(km) at the camera's altitude (sky/pano.js)
  panoHazeHeight: 4000, // m: haze thins with altitude over this scale height
  panoMistTop: -600, // m relative to the camera: valley-mist top over the far ranges
  panoMistSoft: 250,
  panoMistAmount: 0.0,
  panoMist: '#9cb0f0',

  // Fog / aerial perspective (sky/aerial.js)
  fogDensity: 0.0006, // extinction per metre at the fog base
  fogHeightFalloff: 0.006, // per metre above the base
  fogBaseOffset: 25, // base height = track deck under the camera minus this
  fogStart: 40, // metres of clear air around the camera
  fogR: 0.9, // per-channel extinction scale (slight blue shift with distance)
  fogG: 0.95,
  fogB: 1.05,
  fogMax: 0.85, // cap on the fog amount (keeps silhouettes of very far ridges)
  inscatter: '#fff0d8', // sun in-scatter tint in the fog
  inscatterPower: 6.0,
  inscatterStrength: 0.15,
  abyssColor: '#5a30b8',
  abyssAmount: 0.0, // 0 off .. 1 full violet abyss tint below the deck (chasm)
  abyssDepth: 25, // metres below the track deck where the abyss tint starts
  abyssRange: 60, // metres over which it fades in

  // Image-based light generated from this sky (PMREM, once per biome)
  envIntensity: 0.5,
  envBelow: '#c8d4e4', // the lower hemisphere of the env map (ground bounce)
};

export const SKY_PARAMS = {
  // Resort: deep ultramarine to bright cyan-blue, sun upper right bursting god rays through huge
  // gold-topped cumulus banks with violet halftone undersides; jagged white / gold peaks.
  alpine: {
    sunAzimuth: 30,
    sunElevation: 11,
    sunColor: '#fff1d8',
    sunSize: 2.0,
    sunCore: 0.5,
    sunDiscColor: '#fffbe6',
    sunDiscShade: '#ffe27a',
    sunDiscDots: 0.0,
    sunHalo: 0.55,
    sunHaloSize: 4.0,
    sunGlow: '#ffd870',
    sunRingDots: 0.0,
    raysCount: 5,
    raysStrength: 0.8,
    raysLength: 40,
    raysOverCloud: 0.1,
    raysColor: '#ffd860',
    zenith: '#1c3cb4',
    skyMid: '#2f5ed8',
    horizon: '#6a98f0',
    horizonSun: '#a8c4f6',
    below: '#6a86e0',
    midHeight: 0.1,
    horizonSharp: 10,
    horizonSunHeight: 0.25,
    cloudACover: 0.75,
    cloudAEl: 2.2,
    cloudASpread: 2.0,
    cloudACells: 26,
    cloudASquash: 0.7,
    cloudASize: 0.46,
    cloudAHaze: 0.18,
    cloudBCover: 0.8,
    cloudBEl: 7,
    cloudBSpread: 5,
    cloudBCells: 12,
    cloudBSquash: 0.8,
    cloudBSize: 0.42,
    cloudTower: 1.2,
    cloudSculpt: 0.4,
    cloudHi: '#fff6da',
    cloudLit: '#f9c97e',
    cloudShade: '#9a82cc',
    cloudDeep: '#5c4aa8',
    cloudRim: '#fff1b0',
    cloudTopBias: 0.55,
    seaAmount: 0.0,
    mistAmount: 0.1,
    mistOffset: 60,
    mistColor: '#b4c4f6',
    fogDensity: 0.0003,
    fogHeightFalloff: 0.005,
    inscatter: '#fff2c8',
    inscatterStrength: 0.15,
    envIntensity: 0.5,
    envBelow: '#dfe4f5',
    panoHaze: 0.07,
    panoMistAmount: 0.0,
    cirrusCover: 0.45,
    cirrusEl: 22,
    cirrusSpread: 6,
    cirrusCells: 14,
    cirrusThick: 1.0,
    cirrusTop: '#ffffff',
    cirrusUnder: '#a8b0f0',
    cirrusLength: 0.5,
    cirrusSlant: 5,
    skyBrush: 0.08,
    fogMax: 0.7,
    coronaWide: 0.06,
    raysSpread: 150,
    raysWidth: 1.15,
    sunWarm: 0.6,
    sunWarmSize: 15,
    sunWarmColor: '#ffecbc',
  },
  // Canyon: high sun front-left, deep blue sky to bright cyan-blue, big cream cumulus with
  // lavender halftone undersides and wind-streaked bases, gold / orange / plum mesas.
  canyon: {
    sunAzimuth: -45,
    sunElevation: 57,
    sunColor: '#fff0d4',
    zenith: '#0a3cb8',
    skyMid: '#1a54d4',
    horizon: '#5c9cf6',
    horizonSun: '#86b8f8',
    below: '#7c78e0',
    midHeight: 0.12,
    horizonSharp: 9,
    cloudACover: 0.35,
    cloudAEl: 1.5,
    cloudASpread: 3,
    cloudACells: 30,
    cloudASquash: 0.7,
    cloudASize: 0.46,
    cloudAHaze: 0.1,
    cloudBCover: 0.6,
    cloudBEl: 6,
    cloudBSpread: 4,
    cloudBCells: 11,
    cloudBSquash: 0.78,
    cloudBSize: 0.46,
    cloudTower: 1.1,
    cloudSculpt: 0.4,
    cloudTail: 0.0,
    cloudHi: '#fff8e2',
    cloudLit: '#fbe0b0',
    cloudShade: '#ab98e2',
    cloudDeep: '#6c5ac8',
    cloudRim: '#ffffff',
    cloudTopBias: 1.1,
    seaAmount: 0.0,
    mistAmount: 0,
    fogDensity: 0.0001,
    fogHeightFalloff: 0.004,
    inscatter: '#fff0d8',
    inscatterStrength: 0.05,
    envIntensity: 0.35,
    envBelow: '#d9906a',
    panoHaze: 0.07,
    panoMistAmount: 0,
    sunGlow: '#fff4d0',
    cirrusCover: 0.85,
    cirrusEl: 17,
    cirrusSpread: 7,
    cirrusCells: 20,
    cirrusLength: 0.6,
    cirrusThick: 1.2,
    cirrusSlant: 7,
    cirrusTop: '#ffffff',
    cirrusUnder: '#a898f0',
    fogMax: 0.5,
    skyBrush: 0.07,
    cloudFront: 0.6,
    cloudTerminator: -0.05,
    cloudHalftone: 0.6,
    sunWarm: 0.35,
    sunWarmSize: 22,
    sunWarmColor: '#fff0c8',
  },
  // Ice chasm: low sun upper right, deep blue-violet sky to pink-violet at the horizon, pink and
  // gold lit cumulus with violet halftone shade, a cloud sea of the same puffs, violet abyss.
  chasm: {
    cardShade: '#8a6ae6',
    cardLit: '#ff9cc8',
    cardNear: 200,
    cardJitter: 40,
    cardOffset: 120,
    cardAspect: 0.36,
    cardWidth: 560,
    cardCell: 420,
    cardDensity: 0.9,
    sunAzimuth: 33,
    sunElevation: 14.5,
    sunColor: '#ffdcc0',
    sunSize: 1.6,
    sunCore: 0.5,
    sunDiscColor: '#fffbe0',
    sunHalo: 0.55,
    sunHaloSize: 3.5,
    sunGlow: '#ffd070',
    sunRingDots: 0.0,
    raysCount: 5,
    raysStrength: 0.75,
    raysLength: 44,
    raysOverCloud: 0.1,
    raysColor: '#ffcc66',
    zenith: '#2416bc',
    skyMid: '#5a3cd4',
    horizon: '#c26ee0',
    horizonSun: '#ffa8a8',
    below: '#7a4ad8',
    midHeight: 0.12,
    horizonSharp: 8.0,
    horizonSunPow: 2.0,
    horizonSunHeight: 0.2,
    cloudACover: 1.0,
    cloudAEl: 6.0,
    cloudASpread: 2.0,
    cloudACells: 22,
    cloudASquash: 0.8,
    cloudASize: 0.5,
    cloudAHaze: 0.05,
    cloudBCover: 0.85,
    cloudBEl: 7,
    cloudBSpread: 7,
    cloudBCells: 11,
    cloudBSquash: 0.7,
    cloudBSize: 0.48,
    cloudTower: 1.3,
    cloudSculpt: 0.4,
    cloudHi: '#ffe6a6',
    cloudLit: '#ff8cb8',
    cloudShade: '#7c5ee0',
    cloudDeep: '#4428b0',
    cloudRim: '#ffd6a0',
    cloudTopBias: 0.65,
    cloudRimAmount: 0.9,
    seaAmount: 1.0,
    seaDepth: 600,
    seaCover: 0.95,
    seaPuff: 520,
    seaPuffy: 1.0,
    seaLit: '#ff9cc8',
    seaShade: '#8a6ae6',
    seaGap: '#5a38c8',
    seaRim: 0.6,
    seaHaze: 0.00004,
    mistAmount: 0,
    mistColor: '#c09ae8',
    fogDensity: 0.0003,
    fogHeightFalloff: 0.004,
    fogR: 0.9,
    fogG: 0.95,
    fogB: 1.0,
    inscatter: '#ffcfae',
    inscatterPower: 5.0,
    inscatterStrength: 0.2,
    abyssColor: '#5a2ec0',
    abyssAmount: 1.0,
    abyssDepth: 18,
    abyssRange: 40,
    envIntensity: 0.4,
    envBelow: '#b4a0ec',
    panoMistAmount: 0,
    panoHaze: 0.1,
    cirrusCover: 0.0,
    cirrusEl: 22,
    cirrusSpread: 6,
    cirrusCells: 14,
    cirrusThick: 0.4,
    cirrusTop: '#ffd0ec',
    cirrusUnder: '#9a7ae8',
    sunDiscDots: 0.0,
    skyBrush: 0.07,
    cloudFront: 0.6,
    raysSpread: 150,
    raysWidth: 1.15,
    sunWarm: 0.55,
    sunWarmSize: 15,
    sunWarmColor: '#ffc4a8',
  },
  // Sunset stadium: a huge yellow sun low on the left with orange god-ray wedges and a halftone
  // lower half, orange horizon through hot magenta to deep violet, streaky pink-lit clouds with
  // violet halftone undersides, gold-lit / violet jagged ranges.
  sunset: {
    sunAzimuth: -24,
    sunElevation: 9.5,
    sunColor: '#ffb070',
    sunSize: 5.5,
    sunCore: 0.0, // no hot core: a flat yellow disc as in the key art (no post starburst)
    sunDiscColor: '#ffe62a',
    sunDiscShade: '#ff9a1a',
    sunDiscDots: 0.75,
    sunHalo: 0.4,
    sunHaloSize: 2.0,
    sunGlow: '#ffc23a',
    sunRingDots: 0.6,
    raysCount: 22,
    raysStrength: 0.8,
    raysLength: 48,
    raysOverCloud: 0.1,
    raysColor: '#ffdc3c',
    zenith: '#5a1ab8',
    skyMid: '#d8309c',
    horizon: '#ff6a1e',
    horizonSun: '#ffc02a',
    below: '#7c2aa8',
    midHeight: 0.2,
    horizonSharp: 4,
    horizonSunPow: 1.2,
    horizonSunHeight: 0.45,
    cloudACover: 0.7,
    cloudAEl: 3,
    cloudASpread: 3,
    cloudACells: 26,
    cloudASquash: 0.55,
    cloudASize: 0.46,
    cloudAHaze: 0.1,
    cloudBCover: 0.75,
    cloudBEl: 11,
    cloudBSpread: 14,
    cloudBCells: 16,
    cloudBSquash: 0.5,
    cloudBSize: 0.46,
    cloudTower: 0.6,
    cloudSculpt: 0.4,
    cloudTail: 0.0,
    cloudHi: '#ffd27a',
    cloudLit: '#ff5c96',
    cloudShade: '#8a2ab4',
    cloudDeep: '#4c1690',
    cloudRim: '#ffb070',
    cloudTopBias: -0.2,
    cloudRimAmount: 1.0,
    cloudFront: 0.2,
    seaAmount: 0.0,
    mistAmount: 0.1,
    mistOffset: 55,
    mistColor: '#a050c0',
    fogDensity: 0.0003,
    fogHeightFalloff: 0.005,
    fogR: 0.9,
    fogG: 0.95,
    fogB: 1.0,
    inscatter: '#ff9a50',
    inscatterPower: 4.0,
    inscatterStrength: 0.3,
    envIntensity: 0.35,
    envBelow: '#d6a8c4',
    panoHaze: 0.1,
    panoMist: '#9040b0',
    panoMistTop: -250,
    panoMistAmount: 0.0,
    cirrusCover: 0.75,
    cirrusEl: 13,
    cirrusSpread: 8,
    cirrusCells: 16,
    cirrusLength: 0.65,
    cirrusThick: 1.2,
    cirrusSlant: 6,
    cirrusTop: '#ff7ab4',
    cirrusUnder: '#ffb84a',
    skyBrush: 0.08,
    raysFan: 1,
    raysColor2: '#ff8c1e',
    sunWarm: 0.3,
    sunWarmSize: 18,
    sunWarmColor: '#ffb440',
  },

};

/** Defaults merged with the biome entry and optional overrides (e.g. from a biome kit). */
export function resolveSkyParams(id, overrides) {
  return { ...SKY_DEFAULTS, ...(SKY_PARAMS[id] || SKY_PARAMS.alpine), ...(overrides || {}) };
}
