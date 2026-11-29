// APEX DROP next — per-biome light and grade parameters (owned by WS2).
//
// Sun DIRECTION comes from sky/params.js via atmosphere.uSunDir (one sun for sky and light);
// everything here is colour and intensity. All colours are sRGB hex; lighting/index.js converts
// them to linear once and blends every number across biome borders with biomeInfo.blend.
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
//
// Grade (the single final pass, display-referred after the tone map)
//   tone                       [startCompression, desaturation] of the parametric Neutral curve
//   lift, gamma, gain          per-channel [r, g, b] (lift 0 / gamma 1 / gain 1 = identity)
//   saturation                 1 = identity
//   contrast, pivot            contrast around a pivot in gamma space
//   shadowTint, highTint       split-tone colours, with shadowAmt / highAmt and balance (luma)
//   vignette, vignetteColor    amount 0..1, tint of the darkened corners
//   bloom, bloomThreshold      bloom strength and threshold (linear, after exposure)
//   shafts                     sun light shafts strength (high tier only, 0 = off)
//   starburst                  procedural sun starburst strength (fades when the sun is hidden)
export const LIGHT_PARAMS = {
  alpine: {
    sunColor: '#ffe6c8', sunIntensity: 4.2,
    hemiSky: '#8ea2ff', hemiGround: '#d6def0', hemiIntensity: 1.9,
    envIntensity: 0.55, hemiWithEnv: 0.6,
    exposure: 0.86, shadowSoftness: 1.0,
    tone: [0.74, 0.12],
    lift: [0.0, 0.0, 0.012], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0],
    saturation: 1.04, contrast: 1.06, pivot: 0.42,
    shadowTint: '#4a5cff', shadowAmt: 0.08, highTint: '#fff4e0', highAmt: 0.04, balance: 0.35,
    vignette: 0.22, vignetteColor: '#1a2250',
    bloom: 0.55, bloomThreshold: 1.25,
    shafts: 0.0,
    starburst: 0.0,
  },
  canyon: {
    sunColor: '#ffe6c0', sunIntensity: 4.4,
    hemiSky: '#94b0ff', hemiGround: '#c8784a', hemiIntensity: 1.9,
    envIntensity: 0.5, hemiWithEnv: 0.6,
    exposure: 0.84, shadowSoftness: 1.0,
    tone: [0.74, 0.1],
    lift: [0.01, 0.0, 0.02], gamma: [1.0, 0.99, 1.0], gain: [1.01, 1.0, 0.99],
    saturation: 0.95, contrast: 1.06, pivot: 0.4,
    shadowTint: '#5a48d8', shadowAmt: 0.1, highTint: '#ffd9a8', highAmt: 0.05, balance: 0.32,
    vignette: 0.24, vignetteColor: '#3a1830',
    bloom: 0.5, bloomThreshold: 1.3,
    shafts: 0.0,
    starburst: 0.0,
  },
  chasm: {
    sunColor: '#ffd0a6', sunIntensity: 4.6,
    hemiSky: '#b4c4ff', hemiGround: '#d8c0ec', hemiIntensity: 2.4,
    envIntensity: 0.6, hemiWithEnv: 0.6,
    exposure: 1.0, shadowSoftness: 1.2,
    tone: [0.72, 0.12],
    lift: [0.01, 0.004, 0.025], gamma: [1.0, 1.0, 1.02], gain: [1.02, 1.0, 1.0],
    saturation: 1.04, contrast: 1.05, pivot: 0.42,
    shadowTint: '#7a4cff', shadowAmt: 0.12, highTint: '#ffcfae', highAmt: 0.06, balance: 0.38,
    vignette: 0.2, vignetteColor: '#2a1650',
    bloom: 0.75, bloomThreshold: 1.1,
    shafts: 0.55,
    starburst: 2.5,
  },
  sunset: {
    sunColor: '#ff9a5a', sunIntensity: 4.4,
    hemiSky: '#c4b6f0', hemiGround: '#e8c8d8', hemiIntensity: 2.2,
    envIntensity: 0.6, hemiWithEnv: 0.6,
    exposure: 1.0, shadowSoftness: 1.3,
    tone: [0.72, 0.1],
    lift: [0.02, 0.0, 0.03], gamma: [1.0, 0.98, 1.0], gain: [1.02, 1.0, 1.0],
    saturation: 1.0, contrast: 1.06, pivot: 0.42,
    shadowTint: '#7a3cff', shadowAmt: 0.08, highTint: '#ffb27a', highAmt: 0.08, balance: 0.36,
    vignette: 0.26, vignetteColor: '#2a0c40',
    bloom: 0.8, bloomThreshold: 1.05,
    shafts: 0.7,
    starburst: 3.0,
  },
};

/** Tier knobs for the light/post systems (read beside core/quality.js TIERS). */
export const LIGHT_TIERS = {
  high: { cascades: 3, mapSize: 2048, shadowFar: 240, splits: [0.06, 0.25, 1], fade: true, bloomLevels: 5, bloomToHalf: true, fxaa: false, sharpen: 0.35 },
  medium: { cascades: 2, mapSize: 1024, shadowFar: 150, splits: [0.16, 1], fade: false, bloomLevels: 3, bloomToHalf: false, fxaa: true, sharpen: 0.0 },
  low: { cascades: 1, mapSize: 1024, shadowFar: 55, splits: [1], fade: false, bloomLevels: 0, bloomToHalf: false, fxaa: true, sharpen: 0.0 },
};
