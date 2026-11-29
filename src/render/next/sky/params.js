// APEX DROP next — per-biome sky, sun, cloud and fog parameters (owned by WS1).
//
// Schema: every key in SKY_DEFAULTS. A biome entry overrides any subset. Colours are sRGB hex
// strings, everything else is a number. All values blend linearly across biome borders
// (biomeInfo.blend), the sun as a normalised direction.
//
// Colours listed in DISPLAY_KEYS are DISPLAY-referred: the colour you want to see on screen
// (from the toy palette). sky/tonemap.js inverts the display curve at load to find the linear
// radiance that produces them. The other colours (sun, in-scatter, env ground) are
// light tints, converted sRGB -> linear as usual.
//
// Sun direction: sunAzimuth in degrees, 0 = straight down the track (-Z), +90 = right (+X);
// sunElevation in degrees above the horizon. The lighting builder (WS2) reads the resulting
// atmosphere.uSunDir, so this is THE sun for sky, shadows and specular.
//
// The hero cameras look about 4 to 12 degrees left of -Z (azimuth -4 to -12), so a sun at
// azimuth 33 / elevation 14.5 lands in the upper-right corner of H3-icechasm (target: 1455, 40),
// and one at -47 / 10.5 sits left of frame just above the kicker deck in H4-sunset (clear of the
// legacy lane flag that hides x 270-390).
//
// Per-biome parameters may later move into the biome files (WS5-WS8): they can export
// `sky: { ...overrides }` and sky/index.js merges it over the entry here (see resolveSkyParams).

export const DISPLAY_KEYS = [
  'zenith', 'skyMid', 'horizon', 'horizonSun', 'below', 'sunGlow',
  'cloudLit', 'cloudShade', 'cloudRim', 'seaLit', 'seaShade', 'seaGap', 'mistColor', 'abyssColor',
  'cardLit', 'cardShade', 'panoMist',
];

// Toy-world palette (dusty saturated): ink #07080c, cream #f1e9dc (snow lit), lavender #c3b1dd
// (snow shadow), sky #4f6be0 .. #9fb4ee, deep blue #3363d7, warm orange #d74f19, violet #ac7bdb.
// Shadows are coloured, never grey.

export const SKY_DEFAULTS = {
  // Sun
  sunAzimuth: 30,
  sunElevation: 35,
  sunColor: '#fff4dc', // direct sun colour (also drives the directional light colour)
  sunDisc: 18, // radiance of the flat disc (just enough for WS2's post to find it)
  sunSize: 0.9, // angular radius of the disc, degrees (round on screen at any FOV)
  sunHalo: 0.35, // flat soft halo: how far it pulls the sky toward sunGlow
  sunHaloSize: 3.5, // halo radius in disc radii
  sunGlow: '#fff0d0', // halo colour (display-referred)
  coronaWide: 0.04, // broad sun glow in the gradient (also tints the fog toward the sun)
  coronaMid: 0.0, // tight glow (pow 60): off in the toy look

  // Sky gradient (display-referred, smooth, no noise)
  zenith: '#3f5fd6',
  skyMid: '#5b78e2',
  horizon: '#a6b9ee', // horizon away from the sun
  horizonSun: '#c4cff2', // horizon under the sun
  below: '#b4c0ee', // below the horizon (haze over the valleys)
  midHeight: 0.22, // sin(elevation) where the mid colour sits
  horizonSharp: 7.0, // how quickly the horizon colour gives way to the mid colour
  horizonSunPow: 3.0, // azimuthal spread of the warm horizon under the sun (higher = narrower)
  horizonSunHeight: 0.18, // how far up the sky the sun-side warmth reaches (sin elevation)
  skyIntensity: 1.0,

  // Painted clouds (sky/dome.js): two bands of puff clusters. A = far, low, small; B = nearer.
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
  cloudBHaze: 0.08,
  cloudBOpacity: 1.0,
  cloudLit: '#f6f0e6', // sunlit top
  cloudShade: '#b3b8e8', // cool coloured underside
  cloudRim: '#fff6ea', // sun-facing edge
  cloudTopBias: 0.5, // + lights the tops whatever the sun does, - under-lights (sunset)
  cloudRimAmount: 0.4,
  cloudFront: 0.45, // light from the viewer's side: how lit a backlit cloud stays
  cloudSoft: 1.2, // silhouette softness in pixels
  cloudToon: 0.12, // width of the lit/shade step (small = hard toon step)

  // Cloud sea / valley haze below the horizon: 3 rows of puffs at fixed distances
  seaAmount: 0.0, // 0 none .. 1 solid cloud sea in the dome below the horizon
  seaDepth: 600, // metres below the camera of the puff crowns
  seaCover: 0.9, // share of puffs present along a row
  seaPuff: 450, // puff radius, metres
  seaFar: 16000, // row distances, metres
  seaMid: 6500,
  seaNear: 2600,
  seaPuffy: 1.0, // 0 flat haze bands .. 1 round puffs
  seaHaze: 0.00008, // per metre: far rows melt into the horizon
  seaRim: 0.5,
  seaLit: '#ffffff',
  seaShade: '#b8b4e4',
  seaGap: '#8a74c8', // the body deeper below each row
  mistAmount: 0.0, // opacity of the parallax mist sheets (sky/mist.js)
  mistOffset: 55, // metres below the track deck of the top slice
  mistSpacing: 14, // metres between slices
  mistCover: 0.5,
  mistNear: 160, // fully transparent within this many metres of the camera
  mistFar: 420, // full strength from here
  mistColor: '#e6eefa',
  // Instanced painted cloud cards on the cloud sea (sky/cards.js)
  cardDensity: 0.0, // share of world cells holding a card (0 = none)
  cardCell: 600, // world cell size, metres
  cardWidth: 300, // mean card width, metres
  cardAspect: 0.4, // height / width
  cardOffset: 40, // base below the track deck, metres
  cardJitter: 30, // random extra depth, metres
  cardNear: 150, // fade out closer than this
  cardLit: '#ffffff',
  cardShade: '#a9b4d6',

  // Far ranges baked into the dome (sky/pano.js, tools/envgen/skypano.py)
  panoAmount: 1.0,
  panoGain: 2.0, // radiance gain (the strip is stored at half scale)
  panoHaze: 0.3, // aerial extinction per sqrt(km) at the camera's altitude (sky/pano.js)
  panoHazeHeight: 4000, // m: haze thins with altitude over this scale height
  panoMistTop: -600, // m relative to the camera: valley-mist top over the far ranges
  panoMistSoft: 250,
  panoMistAmount: 0.6,
  panoMist: '#dfe8f8',

  // Fog / aerial perspective (sky/aerial.js)
  fogDensity: 0.0009, // extinction per metre at the fog base
  fogHeightFalloff: 0.006, // per metre above the base
  fogBaseOffset: 25, // base height = track deck under the camera minus this
  fogStart: 30, // metres of clear air around the camera
  fogR: 0.85, // per-channel extinction scale (slight blue shift with distance)
  fogG: 0.95,
  fogB: 1.1,
  fogMax: 1.0, // cap on the fog amount (keeps silhouettes of very far ridges)
  inscatter: '#fff0d8', // sun in-scatter tint in the fog
  inscatterPower: 6.0,
  inscatterStrength: 0.25,
  abyssColor: '#6a4cb0',
  abyssAmount: 0.0, // 0 off .. 1 full violet abyss tint below the deck (chasm)
  abyssDepth: 25, // metres below the track deck where the abyss tint starts
  abyssRange: 60, // metres over which it fades in

  // Image-based light generated from this sky (PMREM, once per biome)
  envIntensity: 0.5,
  envBelow: '#c8d4e4', // the lower hemisphere of the env map (ground bounce)
};

export const SKY_PARAMS = {
  // Resort: clean blue gradient, sun high front-right, a few small painted cumulus low on the
  // horizon, flat lavender-blue haze bands in the valleys, cream / lavender snowy far ranges.
  alpine: {
    sunAzimuth: 52,
    sunElevation: 33,
    sunColor: '#fff1d8',
    sunSize: 1.0,
    zenith: '#3a5ad4',
    skyMid: '#5574e0',
    horizon: '#a2b6ee',
    horizonSun: '#b8c8f2',
    below: '#b0bdee',
    midHeight: 0.12,
    horizonSharp: 9,
    cloudACover: 0.5,
    cloudAEl: 1.2,
    cloudASpread: 1.5,
    cloudACells: 40,
    cloudASquash: 0.6,
    cloudASize: 0.38,
    cloudAHaze: 0.3,
    cloudBCover: 0.35,
    cloudBEl: 12,
    cloudBSpread: 10,
    cloudBCells: 22,
    cloudBSquash: 0.8,
    cloudBSize: 0.36,
    cloudBHaze: 0.06,
    cloudLit: '#f7f1e8',
    cloudShade: '#aeb6ea',
    cloudRim: '#ffffff',
    cloudTopBias: 0.6,
    seaAmount: 0.9,
    seaDepth: 260,
    seaCover: 0.8,
    seaPuff: 380,
    seaPuffy: 0.6,
    seaLit: '#e8eaf8',
    seaShade: '#c4caf2',
    seaGap: '#aab6ec',
    seaRim: 0.0,
    seaHaze: 0.00006,
    mistAmount: 0.5,
    mistOffset: 60,
    mistColor: '#dfe3f8',
    fogDensity: 0.0008,
    fogHeightFalloff: 0.005,
    inscatter: '#fff2dc',
    inscatterStrength: 0.2,
    envIntensity: 0.5,
    envBelow: '#dfe4f5',
    panoHaze: 0.3,
    panoMistTop: -300,
    panoMist: '#d4dcf6',
    sunGlow: '#eef0fa',
  },
  // Canyon: high sun front-left, cloudless clean blue, warm dusty haze low down and blue-violet
  // haze on the far banded mesas.
  canyon: {
    sunAzimuth: -45,
    sunElevation: 57,
    sunColor: '#fff0d4',
    zenith: '#3363d7',
    skyMid: '#5274e2',
    horizon: '#a4b6ee',
    horizonSun: '#bcc4ee',
    below: '#c9a2a0',
    midHeight: 0.2,
    horizonSharp: 8,
    seaAmount: 0.0,
    mistAmount: 0,
    mistColor: '#cfc4d2',
    fogDensity: 0.0007,
    fogHeightFalloff: 0.004,
    fogR: 0.8,
    fogG: 0.92,
    fogB: 1.12,
    inscatter: '#ffe4c0',
    inscatterStrength: 0.15,
    envIntensity: 0.35,
    envBelow: '#d9906a',
    panoHaze: 0.32,
    panoMistAmount: 0,
    panoMist: '#c9c0d8',
    sunGlow: '#e8ecfa',
  },
  // Ice chasm: low sun upper right, peach/pink horizon to periwinkle above, a painted cumulus
  // bank lit pink on the horizon and a cloud sea of the same puffs below, violet abyss.
  chasm: {
    cardShade: '#ad9fe0',
    cardLit: '#fde6e0',
    cardNear: 120,
    cardJitter: 35,
    cardOffset: 22,
    cardAspect: 0.42,
    cardWidth: 420,
    cardCell: 420,
    cardDensity: 0.85,
    sunAzimuth: 33,
    sunElevation: 14.5,
    sunColor: '#ffdcc0',
    sunSize: 0.85,
    sunHalo: 0.45,
    sunHaloSize: 4.0,
    sunGlow: '#fff0dc',
    zenith: '#5468d6',
    skyMid: '#8e98e4',
    horizon: '#e6b2cc',
    horizonSun: '#f8caa8',
    below: '#b8a4e0',
    midHeight: 0.16,
    horizonSharp: 9.0,
    horizonSunPow: 2.0,
    horizonSunHeight: 0.14,
    cloudACover: 0.7,
    cloudAEl: 0.6,
    cloudASpread: 2.5,
    cloudACells: 22,
    cloudASquash: 0.85,
    cloudASize: 0.46,
    cloudAHaze: 0.22,
    cloudBCover: 0.3,
    cloudBEl: 7,
    cloudBSpread: 7,
    cloudBCells: 16,
    cloudBSquash: 0.75,
    cloudBSize: 0.4,
    cloudBHaze: 0.04,
    cloudLit: '#fde8e2',
    cloudShade: '#a99ede',
    cloudRim: '#ffc6b4',
    cloudTopBias: 0.45,
    cloudRimAmount: 0.6,
    seaAmount: 1.0,
    seaDepth: 600,
    seaCover: 0.95,
    seaPuff: 520,
    seaPuffy: 1.0,
    seaLit: '#fde4e0',
    seaShade: '#ae9fe0',
    seaGap: '#8768c6',
    seaRim: 0.6,
    seaHaze: 0.00007,
    mistAmount: 0,
    mistColor: '#efdcec',
    fogDensity: 0.0006,
    fogHeightFalloff: 0.004,
    fogR: 0.85,
    fogG: 0.9,
    fogB: 1.05,
    inscatter: '#ffcfae',
    inscatterPower: 5.0,
    inscatterStrength: 0.35,
    abyssColor: '#7a52c0',
    abyssAmount: 1.0,
    abyssDepth: 18,
    abyssRange: 40,
    envIntensity: 0.4,
    envBelow: '#c2b4e6',
    panoMistAmount: 0,
    panoHaze: 0.28,
  },
  // Sunset stadium: sun on the horizon left of frame, orange/gold horizon to violet top, broken
  // flat painted clouds lit pink at the edges and gold underneath, lavender haze bands.
  sunset: {
    sunAzimuth: -47,
    sunElevation: 10.5,
    sunColor: '#ffb070',
    sunSize: 1.3,
    sunHalo: 0.55,
    sunHaloSize: 3.6,
    sunGlow: '#ffd890',
    zenith: '#5a4cc0',
    skyMid: '#b67ad0',
    horizon: '#ee8c66',
    horizonSun: '#f8b048',
    below: '#a67cc8',
    midHeight: 0.14,
    horizonSharp: 5,
    horizonSunPow: 1.6,
    horizonSunHeight: 0.35,
    cloudACover: 0.7,
    cloudAEl: 3,
    cloudASpread: 3,
    cloudACells: 26,
    cloudASquash: 0.5,
    cloudASize: 0.46,
    cloudAHaze: 0.12,
    cloudBCover: 0.9,
    cloudBEl: 12,
    cloudBSpread: 18,
    cloudBCells: 28,
    cloudBSquash: 0.55,
    cloudBSize: 0.48,
    cloudBHaze: 0.0,
    cloudLit: '#f6a088',
    cloudShade: '#8e64c0',
    cloudRim: '#ffc6a8',
    cloudTopBias: -0.45,
    cloudRimAmount: 0.8,
    cloudFront: 0.1,
    cloudToon: 0.2,
    seaAmount: 0.8,
    seaDepth: 220,
    seaCover: 0.8,
    seaPuff: 380,
    seaPuffy: 0.6,
    seaLit: '#eeaac4',
    seaShade: '#b88cc8',
    seaGap: '#9c78c2',
    seaRim: 0.3,
    mistAmount: 0.5,
    mistOffset: 55,
    mistColor: '#d6a8d0',
    fogDensity: 0.001,
    fogHeightFalloff: 0.005,
    fogR: 0.9,
    fogG: 0.95,
    fogB: 1.05,
    inscatter: '#ff9a50',
    inscatterPower: 4.0,
    inscatterStrength: 0.45,
    envIntensity: 0.35,
    envBelow: '#d6a8c4',
    panoHaze: 0.3,
    panoMist: '#c898c8',
    panoMistTop: -250,
    panoMistAmount: 0.7,
  },
};

/** Defaults merged with the biome entry and optional overrides (e.g. from a biome kit). */
export function resolveSkyParams(id, overrides) {
  return { ...SKY_DEFAULTS, ...(SKY_PARAMS[id] || SKY_PARAMS.alpine), ...(overrides || {}) };
}
