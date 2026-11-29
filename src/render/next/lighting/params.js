// APEX DROP next — per-biome light and grade parameters (owned by WS2).
//
// Sun DIRECTION comes from sky/params.js via atmosphere.uSunDir (one sun for sky and light);
// everything here is colour and intensity. All colours are sRGB hex; lighting/index.js converts
// them to linear once and blends every number across biome borders with the WS11 weather
// front's swap weight (core/transition.js: a short cross-fade at the densest point of the front).
//
// Light
//   sunColor, sunIntensity     the directional sun (CSM cascades share it)
//   hemiSky, hemiGround        hemisphere light: sky colour is what shadowed, up-facing surfaces
//                              receive (the coloured shadows), ground colour is the bounce
//   hemiIntensity              hemisphere strength without an env map
//   envIntensity               scene.environmentIntensity when the sky provides scene.environment
//   hemiWithEnv                hemisphere multiplier while an env map is present (IBL takes over)
//   exposure                   linear pre-tone-map exposure
//   shadowSoftness             PCF radius scale (1 = default)
//   contactTint                local rider contact shadow colour = hemiSky x this (dark, tinted)
//   rim                        sun rim/back-light strength on lit, non-floor surfaces
//   rimSky                     view-facing sky-coloured edge light on lit, non-floor surfaces
//   clarity                    local contrast vs the bloom chain's multi-scale average (0 = off)
//
// Grade (the single final pass, display-referred after the tone map)
//   tone                       [startCompression, desaturation] of the parametric Neutral curve
//   lift, gamma, gain          per-channel [r, g, b] (lift 0 / gamma 1 / gain 1 = identity)
//   saturation                 1 = identity
//   contrast, pivot            contrast around a pivot in gamma space
//   shadowTint, highTint       split-tone colours, with shadowAmt / highAmt and balance (luma)
//   vignette, vignetteColor    amount 0..1, tint of the darkened corners
//   white                      display white point (linear, after exposure): the tone curve
//                              reaches 1.0 here, so the display-referred sky stays below it
//   emissive                   gain on strong emissives (> ~0.5), lifting them past the white
//                              point so they bloom (weak emissive tints are left alone)
//   bloom, bloomThreshold      bloom strength and threshold (linear, after exposure; keep the
//                              threshold just above `white`: only the sun and emissives bloom)
//   bloomScatter               weight of each coarser bloom level (low = tight glow, no haze)
//   shafts                     sun light shafts strength (high tier only, 0 = off)
//   starburst                  procedural sun starburst strength (fades when the sun is hidden)
//   sunHalo                    soft warm halo around the visible sun disc (0 = off)
//
// Toy style (lighting/toon.js, post.js ink)
//   toon                       0 = plain N.L, 1 = full band ramp on the sun
//   toonEdge, toonEdge2        N.L x shadow values of the terminator and the mid->lit band edge
//   toonMid                    brightness of the mid band (0..1 of the sun)
//   toonSoft                   half-width of the smoothed band edges
//   shade, shadeAmt            hue that shadowed ambient takes (lavender on snow, plum on rock,
//                              deep blue in shade) and how much (hue blend, brightness kept)
//   toonSpec                   sun specular scale (matte clay)
//   ink                        outline strength; inkNear/inkFar fade it out with view distance
//                              so far terrain never turns into scribble
export const LIGHT_PARAMS = {
  alpine: {
    sunColor: '#fff0c4', sunIntensity: 2.3,
    hemiSky: '#d4d4dc', hemiGround: '#d8d4e6', hemiIntensity: 3.0,
    envIntensity: 0.18, hemiWithEnv: 0.65,
    contactTint: 0.14,
    clarity: 0,
    rim: 0.4,
    rimSky: 0.25,
    exposure: 0.86, shadowSoftness: 1.35,
    tone: [0.8, 0.04],
    lift: [0.0, 0.0, 0.012], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0],
    saturation: 1.06, contrast: 1.0, pivot: 0.45,
    shadowTint: '#4a5cff', shadowAmt: 0.08, highTint: '#fff4e0', highAmt: 0.04, balance: 0.35,
    vignette: 0.1, vignetteColor: '#1a2250',
    white: 2.5, emissive: 5,
    bloom: 0.55, bloomThreshold: 3.0,
    bloomScatter: 0.45,
    shafts: 0.0,
    starburst: 0,
    sunHalo: 0,
    toon: 0.9,
    toonEdge: 0.04,
    toonEdge2: 0.36,
    toonMid: 0.6,
    toonSoft: 0.06,
    toonSpec: 0.4,
    ink: 0.85,
    inkNear: 70,
    inkFar: 280,
    shade: '#b9a3ea',
    shadeAmt: 0.75,
  },
  canyon: {
    sunColor: '#fff2e0', sunIntensity: 2.5,
    hemiSky: '#a8a0e8', hemiGround: '#b87a58', hemiIntensity: 1.6,
    envIntensity: 0.35, hemiWithEnv: 0.65,
    contactTint: 0.12,
    clarity: 0,
    rim: 0.4,
    rimSky: 0.25,
    exposure: 0.9, shadowSoftness: 1.35,
    tone: [0.8, 0.04],
    lift: [0.012, 0.0, 0.02], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0],
    saturation: 1.0, contrast: 1.0, pivot: 0.45,
    shadowTint: '#6a4cc8', shadowAmt: 0.1, highTint: '#ffd9a8', highAmt: 0.03, balance: 0.32,
    vignette: 0.1, vignetteColor: '#3a1830',
    white: 2.5, emissive: 5,
    bloom: 0.5, bloomThreshold: 3.1,
    bloomScatter: 0.45,
    shafts: 0.0,
    starburst: 0,
    sunHalo: 0,
    toon: 0.9,
    toonEdge: 0.04,
    toonEdge2: 0.36,
    toonMid: 0.6,
    toonSoft: 0.06,
    toonSpec: 0.4,
    ink: 0.85,
    inkNear: 70,
    inkFar: 280,
    shade: '#a060b0',
    shadeAmt: 0.5,
  },
  chasm: {
    sunColor: '#ffe2cc', sunIntensity: 5.0,
    hemiSky: '#8cb2f2', hemiGround: '#c4d2ee', hemiIntensity: 2.0,
    envIntensity: 0.34, hemiWithEnv: 0.65,
    contactTint: 0.14,
    clarity: 0,
    rim: 0.35,
    rimSky: 0.25,
    exposure: 0.95, shadowSoftness: 1.4,
    tone: [0.72, 0.04],
    lift: [0.0, 0.0, 0.015], gamma: [1.0, 1.0, 1.02], gain: [1.02, 1.0, 1.0],
    saturation: 1.14, contrast: 1.0, pivot: 0.45,
    shadowTint: '#4a6cff', shadowAmt: 0.1, highTint: '#fff2e6', highAmt: 0.04, balance: 0.38,
    vignette: 0.1, vignetteColor: '#2a1650',
    white: 2.5, emissive: 5,
    bloom: 0.5, bloomThreshold: 3.0,
    bloomScatter: 0.45,
    shafts: 0.0,
    starburst: 0,
    sunHalo: 0,
    toon: 0.9,
    toonEdge: 0.04,
    toonEdge2: 0.36,
    toonMid: 0.6,
    toonSoft: 0.06,
    toonSpec: 0.4,
    ink: 0.85,
    inkNear: 70,
    inkFar: 280,
    shade: '#8f9cff',
    shadeAmt: 0.5,
  },
  sunset: {
    sunColor: '#ffc8c8', sunIntensity: 2.6,
    hemiSky: '#98a6ff', hemiGround: '#e8c8d8', hemiIntensity: 2.7,
    envIntensity: 0.3, hemiWithEnv: 0.65,
    contactTint: 0.14,
    clarity: 0,
    rim: 0.45,
    rimSky: 0.25,
    exposure: 1.0, shadowSoftness: 1.45,
    tone: [0.72, 0.04],
    lift: [0.012, 0.006, 0.024], gamma: [1.0, 1.0, 1.0], gain: [1.02, 1.0, 1.0],
    saturation: 1.0, contrast: 1.0, pivot: 0.42,
    shadowTint: '#8a74ff', shadowAmt: 0.06, highTint: '#ffd4b8', highAmt: 0.05, balance: 0.36,
    vignette: 0.1, vignetteColor: '#2a0c40',
    white: 2.5, emissive: 5,
    bloom: 0.8, bloomThreshold: 3.0,
    bloomScatter: 0.45,
    shafts: 0.0,
    starburst: 0,
    sunHalo: 0,
    toon: 0.9,
    toonEdge: 0.04,
    toonEdge2: 0.36,
    toonMid: 0.6,
    toonSoft: 0.06,
    toonSpec: 0.4,
    ink: 0.85,
    inkNear: 70,
    inkFar: 280,
    shade: '#b08cf0',
    shadeAmt: 0.5,
  },
};

/** Tier knobs for the light/post systems (read beside core/quality.js TIERS). */
export const LIGHT_TIERS = {
  // ink: 2 = 8-neighbour depth outlines, 1 = 4-neighbour (cross), 0 = off (low: phones at the
  // floor keep the plain final pass; the depth texture also costs a store on tile GPUs)
  high: { cascades: 3, mapSize: 2048, shadowFar: 240, splits: [0.06, 0.25, 1], fade: true, bloomLevels: 4, bloomToHalf: true, fxaa: false, sharpen: 0.0, ink: 2 },
  medium: { cascades: 2, mapSize: 1024, shadowFar: 150, splits: [0.16, 1], fade: false, bloomLevels: 3, bloomToHalf: false, fxaa: true, sharpen: 0.0, ink: 1 },
  low: { cascades: 1, mapSize: 1024, shadowFar: 55, splits: [1], fade: false, bloomLevels: 0, bloomToHalf: false, fxaa: true, sharpen: 0.0, ink: 0 },
};
