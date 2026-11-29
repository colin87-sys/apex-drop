// APEX DROP next — per-biome sky, sun, cloud and fog parameters (owned by WS1).
//
// Schema: every key in SKY_DEFAULTS. A biome entry overrides any subset. Colours are sRGB hex
// strings, everything else is a number. All values blend linearly across biome borders
// (biomeInfo.blend), the sun as a normalised direction.
//
// Colours listed in DISPLAY_KEYS are DISPLAY-referred: the colour you want to see on screen
// (picked from the targets). sky/tonemap.js inverts the active tone map at load to find the linear
// radiance that produces them. The other colours (sun, under-light, in-scatter, env ground) are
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
  'zenith', 'skyMid', 'horizon', 'horizonSun', 'below',
  'cloudLit', 'cloudShade', 'seaLit', 'seaShade', 'seaGap', 'mistColor', 'abyssColor', 'cardLit', 'cardShade',
];

export const SKY_DEFAULTS = {
  // Sun
  sunAzimuth: 30,
  sunElevation: 35,
  sunColor: '#fff4dc', // direct sun colour (also drives the directional light colour)
  sunDisc: 60, // HDR radiance of the disc (blooms)
  sunSize: 0.55, // angular radius of the disc, degrees
  coronaWide: 0.18, // broad Mie glow (pow 6)
  coronaMid: 0.45, // tighter glow (pow 60)
  coronaTight: 2.2, // halo hugging the disc (pow 900)
  starburst: 0.0, // 0..1 ray streaks around a low sun

  // Sky gradient (rendered in linear HDR before WS2's tone map)
  zenith: '#0b3fb0',
  skyMid: '#2a78e0',
  horizon: '#b9d6f2', // horizon away from the sun
  horizonSun: '#e8eef5', // horizon under the sun
  below: '#c8d8ea', // below the horizon (haze over the valleys)
  midHeight: 0.22, // sin(elevation) where the mid colour sits
  horizonSharp: 7.0, // how quickly the horizon colour gives way to the mid colour
  horizonSunPow: 3.0, // azimuthal spread of the warm horizon under the sun (higher = narrower)
  horizonSunHeight: 0.18, // how far up the sky the sun-side warmth reaches (sin elevation)
  skyIntensity: 1.0,

  // Clouds painted in the dome
  cirrusCover: 0.62, // 0 none .. 1 overcast (threshold on noise)
  cirrusOpacity: 0.35,
  cirrusScale: 1.0,
  cirrusStretch: 5.0,
  cirrusAngle: 20, // wind direction of the streaks, degrees
  cumulusCover: 0.62,
  cumulusOpacity: 0.9,
  cumulusTop: 0.09, // sin(elevation) of the tallest cumulus tops
  cumulusScale: 1.0,
  cloudLit: '#ffffff', // sunlit side
  cloudShade: '#9fb2cf', // shadowed side
  cloudUnder: '#ffb070', // under-light from a low sun (sunset)
  underLight: 0.0, // 0..1
  cloudSilver: 0.6, // forward-scatter silver lining near the sun

  // Cloud sea / valley mist below the horizon (dome: ray-plane, mist.js: parallax slices)
  seaAmount: 0.0, // 0 none .. 1 solid cloud sea in the dome below the horizon
  seaDepth: 160, // metres below the camera of the dome cloud sea
  seaCover: 0.45,
  seaScale: 1.0,
  seaLit: '#ffffff',
  seaShade: '#a9b4d6',
  seaGap: '#6d7fae', // what shows between clouds
  mistAmount: 0.5, // opacity of the parallax mist slices
  mistOffset: 55, // metres below the track deck of the top slice
  mistSpacing: 14, // metres between slices
  mistCover: 0.5,
  mistNear: 160, // fully transparent within this many metres of the camera
  mistFar: 420, // full strength from here
  mistColor: '#e6eefa',
  // Instanced cumulus cards on the cloud sea / mist banks in the valleys (sky/cards.js)
  cardDensity: 0.0, // share of world cells holding a card (0 = none)
  cardCell: 600, // world cell size, metres
  cardWidth: 300, // mean card width, metres
  cardAspect: 0.4, // height / width
  cardOffset: 40, // base below the track deck, metres
  cardJitter: 30, // random extra depth, metres
  cardNear: 150, // fade out closer than this
  cardLit: '#ffffff',
  cardShade: '#a9b4d6',

  // Fog / aerial perspective (sky/aerial.js)
  fogDensity: 0.0009, // extinction per metre at the fog base
  fogHeightFalloff: 0.006, // per metre above the base
  fogBaseOffset: 25, // base height = track deck under the camera minus this
  fogStart: 30, // metres of clear air around the camera
  fogR: 0.7, // per-channel extinction scale: blue-shift with distance (aerial perspective)
  fogG: 0.9,
  fogB: 1.25,
  fogMax: 1.0, // cap on the fog amount (keeps silhouettes of very far ridges)
  inscatter: '#fff0d8', // sun in-scatter tint in the fog
  inscatterPower: 6.0,
  inscatterStrength: 0.6,
  abyssColor: '#5a4a9a',
  abyssAmount: 0.0, // 0 off .. 1 full violet abyss tint below the deck (chasm)
  abyssDepth: 25, // metres below the track deck where the abyss tint starts
  abyssRange: 60, // metres over which it fades in

  // Image-based light generated from this sky (PMREM, once per biome)
  envIntensity: 0.7,
  envBelow: '#c8d4e4', // the lower hemisphere of the env map (ground bounce)
};

export const SKY_PARAMS = {
  // Resort: deep azure, sun high front-right, a few small cumulus low on the horizon, a mist
  // bank in the valley, blue haze on the far ridges.
  alpine: {
    cardShade: '#b8c8e8',
    cardLit: '#f4f8ff',
    cardNear: 250,
    cardJitter: 30,
    cardOffset: 50,
    cardAspect: 0.18,
    cardWidth: 420,
    cardCell: 600,
    cardDensity: 0.35,
    cumulusScale: 1.7,
    sunAzimuth: 52,
    sunElevation: 33,
    sunColor: '#fff1d8',
    sunDisc: 50,
    coronaWide: 0.12,
    coronaMid: 0.3,
    zenith: '#0a56d4',
    skyMid: '#1a7ce7',
    horizon: '#9cc8fa',
    horizonSun: '#b4d8fc',
    below: '#a8c4ea',
    midHeight: 0.16,
    horizonSharp: 9.0,
    skyIntensity: 1.0,
    cirrusCover: 0.7,
    cirrusOpacity: 0.3,
    cumulusCover: 0.64,
    cumulusOpacity: 0.95,
    cumulusTop: 0.055,
    cloudLit: '#f4f6fc',
    cloudShade: '#a8bde0',
    seaAmount: 0.7,
    seaDepth: 220,
    seaCover: 0.58,
    seaLit: '#e8eefa',
    seaShade: '#bccbe8',
    seaGap: '#a8bce4',
    mistAmount: 0.55,
    mistOffset: 60,
    mistColor: '#dfe8f8',
    fogDensity: 0.0008,
    fogHeightFalloff: 0.005,
    fogR: 0.55,
    fogG: 0.8,
    fogB: 1.3,
    inscatter: '#fff2dc',
    inscatterStrength: 0.45,
    envIntensity: 0.55,
    envBelow: '#dfe8f5',
  },
  // Canyon: high sun front-left, cloudless saturated blue, warm dusty haze low down and
  // blue-violet haze on the far mesas.
  canyon: {
    sunAzimuth: -45,
    sunElevation: 57,
    sunColor: '#fff0d4',
    sunDisc: 50,
    coronaWide: 0.1,
    coronaMid: 0.25,
    zenith: '#2a6ee0',
    skyMid: '#4a98f6',
    horizon: '#b4d8fc',
    horizonSun: '#cfe4fb',
    below: '#b9a9b6',
    midHeight: 0.2,
    horizonSharp: 14.0,
    skyIntensity: 1.0,
    cirrusCover: 0.98,
    cirrusOpacity: 0.0,
    cumulusCover: 0.99,
    cumulusOpacity: 0.0,
    seaAmount: 0.0,
    mistAmount: 0.1,
    mistOffset: 70,
    mistColor: '#cfc4d2',
    fogDensity: 0.0007,
    fogHeightFalloff: 0.004,
    fogR: 0.6,
    fogG: 0.8,
    fogB: 1.25,
    inscatter: '#ffe4c0',
    inscatterStrength: 0.4,
    envIntensity: 0.35,
    envBelow: '#d9906a',
  },
  // Ice chasm: low sun upper right with a starburst, pastel peach/pink horizon to blue above, a
  // thick pink-lit cumulus sea, violet abyss below.
  chasm: {
    cardShade: '#a8a4d8',
    cardLit: '#fff0e8',
    cardNear: 120,
    cardJitter: 35,
    cardOffset: 22,
    cardAspect: 0.42,
    cardWidth: 420,
    cardCell: 420,
    cardDensity: 0.7,
    sunAzimuth: 33,
    sunElevation: 14.5,
    sunColor: '#ffdcc0',
    sunDisc: 90,
    sunSize: 0.35,
    coronaWide: 0.3,
    coronaMid: 0.9,
    coronaTight: 4.0,
    starburst: 0.4,
    zenith: '#5a78d0',
    skyMid: '#91a9da',
    horizon: '#e2b4cc',
    horizonSun: '#ffd0b0',
    below: '#b8a8d8',
    midHeight: 0.18,
    horizonSharp: 9.0,
    horizonSunPow: 2.0,
    horizonSunHeight: 0.12,
    skyIntensity: 1.0,
    cirrusCover: 0.6,
    cirrusOpacity: 0.4,
    cumulusCover: 0.5,
    cumulusOpacity: 1.0,
    cumulusTop: 0.12,
    cloudLit: '#fff0e8',
    cloudShade: '#a8a4d8',
    cloudUnder: '#ffb39a',
    underLight: 0.35,
    cloudSilver: 1.0,
    seaAmount: 1.0,
    seaDepth: 140,
    seaCover: 0.38,
    seaScale: 1.2,
    seaLit: '#fff0ea',
    seaShade: '#a8a0d0',
    seaGap: '#6c64b0',
    mistAmount: 0.75,
    mistOffset: 48,
    mistSpacing: 12,
    mistCover: 0.42,
    mistNear: 90,
    mistFar: 260,
    mistColor: '#efdcec',
    fogDensity: 0.0011,
    fogHeightFalloff: 0.004,
    fogR: 0.75,
    fogG: 0.8,
    fogB: 1.15,
    inscatter: '#ffcfae',
    inscatterPower: 5.0,
    inscatterStrength: 0.8,
    abyssColor: '#5a3e8e',
    abyssAmount: 1.0,
    abyssDepth: 18,
    abyssRange: 40,
    envIntensity: 0.4,
    envBelow: '#c2b4e6',
  },
  // Sunset stadium: sun on the horizon left of frame, orange -> pink -> magenta -> violet sky,
  // streaked under-lit cloud, lavender mist bands between the ridges.
  sunset: {
    cardShade: '#8c6aa8',
    cardLit: '#f0b4c8',
    cardNear: 250,
    cardOffset: 55,
    cardAspect: 0.2,
    cardWidth: 450,
    cardCell: 600,
    cardDensity: 0.4,
    sunAzimuth: -47,
    sunElevation: 10.5,
    sunColor: '#ffb070',
    sunDisc: 80,
    sunSize: 0.75,
    coronaWide: 0.35,
    coronaMid: 0.6,
    coronaTight: 5.0,
    starburst: 0.5,
    zenith: '#6a4a9a',
    skyMid: '#c86aa0',
    horizon: '#f07a80',
    horizonSun: '#ffb060',
    below: '#a87aa8',
    midHeight: 0.15,
    horizonSharp: 4.5,
    horizonSunPow: 1.6,
    horizonSunHeight: 0.35,
    skyIntensity: 1.0,
    cirrusCover: 0.36,
    cirrusOpacity: 1.0,
    cirrusScale: 0.6,
    cirrusStretch: 7.0,
    cirrusAngle: -8,
    cumulusCover: 0.56,
    cumulusOpacity: 0.85,
    cumulusTop: 0.07,
    cloudLit: '#ffa060',
    cloudShade: '#8a3c8a',
    cloudUnder: '#ff7a3c',
    underLight: 1.0,
    cloudSilver: 1.2,
    seaAmount: 0.45,
    seaDepth: 200,
    seaCover: 0.5,
    seaLit: '#f0b4c8',
    seaShade: '#8c6aa8',
    seaGap: '#7a5a96',
    mistAmount: 0.6,
    mistOffset: 55,
    mistColor: '#d6a8d0',
    fogDensity: 0.001,
    fogHeightFalloff: 0.005,
    fogR: 0.8,
    fogG: 0.85,
    fogB: 1.1,
    inscatter: '#ff9a50',
    inscatterPower: 4.0,
    inscatterStrength: 1.0,
    envIntensity: 0.35,
    envBelow: '#d6a8c4',
  },
};

/** Defaults merged with the biome entry and optional overrides (e.g. from a biome kit). */
export function resolveSkyParams(id, overrides) {
  return { ...SKY_DEFAULTS, ...(SKY_PARAMS[id] || SKY_PARAMS.alpine), ...(overrides || {}) };
}
