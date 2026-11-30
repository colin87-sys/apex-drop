// APEX DROP next — per-biome light and grade parameters (owned by WS2).
//
// The visible sun's DIRECTION comes from sky/params.js via atmosphere.uSunDir; the cel KEY that
// lights the scene is derived from it (KEY_DEFAULTS below). The rest is colour and intensity. All colours are sRGB hex; lighting/index.js converts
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
// Graffiti cel style (lighting/toon.js, post.js ink + rim)
//   toon                       0 = plain N.L, 1 = full band ramp on the sun
//   toonEdge, toonEdge2        N.L x shadow values of the terminator and the optional 3rd band
//   toonMid                    brightness of the middle band (1 = plain 2-tone)
//   toonSoft                   half-width of the band edges (small = crisp terminator)
//   toonForm                   faint painted gradient across the lit band (0 = flat)
//   shade, shadeAmt            deep saturated hue the shade band takes (indigo on snow, plum on
//                              rock, violet at sunset) and how much (on the albedo's value;
//                              saturated albedos keep ~half their own hue)
//   shadeMul, shadeMulAmt      multiplier on the whole shade band (all lit materials, including
//                              WS3's terrain family): deeper, more saturated shadows
//   dotColor                   halftone dot colour (multiplier on the shaded colour)
//   dotCell                    dot grid cell in pixels at a 1080-high buffer
//   dotCov, dotFringe, dotAmt  dot coverage in shade (dots ONLY in the shade band), how much the
//                              coverage thins toward the terminator (0 = even), strength
//   toonSpec                   sun specular scale (matte paint)
//   ink                        outline strength; inkNear/inkFar fade it out with view distance
//                              so far terrain never turns into scribble
//   inkFarW, inkTaper          silhouette width far / near, tapering over [from, to] view metres
//   inkCrease                  thin crease lines (high tier, 1-texel taps) strength
//   rimColor                   hard coloured rim (post: screen-space silhouette band away from
//                              the sun and on top; material: band on curved forms)
//   rimPost, rimTerrain, rimTop  post rim strength, weight on terrain, weight of the top rim
//   rimNear, rimFar            post rim fade with view distance (riders and features only)
//   rim                        material rim strength (in rimColor)
//   rimSky                     view-facing sky-coloured edge light on lit, non-floor surfaces
// Key light (round 3). The sky's sun sits low and DOWN the track in every biome (azimuth within
// +-45 degrees of -Z), so with the light from the sun every feature, ring and rider face the
// camera sees is back-lit and lands in the shade band. Like the key art, the cel key is cheated:
// it comes from behind the camera's usual heading (up the track) on the sun's side, at a fixed
// WORLD direction (no swimming with the camera). The visible sun, the sky, the clouds' lit rims
// and the aerial glow keep the true sun (atmosphere.uSunDir); the cascades, the cel ramp, the
// terrain TOON_LIGHT (it reads the cascade light) and the rims use the key.
//   keySwing                   0 = light from the sky's sun, 1 = from the key below
//   keyAz                      key azimuth, degrees from down-track (-Z), on the sun's side
//   keyElev                    key elevation, degrees
// Hero rim (riders: adopted materials with no registry family, or userData.apexHero): a hard
// band on the rider's edges ONLY on the side away from the key (a one-sided kicker light).
//   rimHero, rimHeroStart      strength, band start on (1 - N.V)
export const KEY_DEFAULTS = {
  keySwing: 1.0,
  keyAz: 105,
  keyElev: 26,
  rimHero: 0.95,
  rimHeroStart: 0.5,
  // painted gradient on lit saturated paint toward grazing view (0 = flat lit band)
  toonGrad: 0.9,
  // Form gradient (round 4, toon.js 'form'): lit band graded relative to flat ground: formLit =
  // depth of the cool tint (formLo) toward the terminator, formWarm = warm highlight (formHi)
  // on faces turned to the key, formCore = core shade (formCoreCol) on faces turned away,
  // formAmt = overall (0 = off). Colours are multipliers (sRGB hex, converted to linear).
  formLit: 0.6,
  formCore: 0.5,
  formWarm: 0.7,
  formAmt: 1.0,
  // ground ramp: lit ground seen steeply down from the camera (the player's feet) takes formLo
  // at formGnd, fading out by the elevation sine formGndTo (~8 degrees down)
  formGnd: 0.7,
  formGndAt: -0.5,
  formGndTo: -0.14,
  // hero key (view space, before normalising): side-on, a little above and toward the camera
  heroSide: 0.85,
  heroUp: 0.55,
  heroFront: 0.3,
};

export const LIGHT_PARAMS = {
  alpine: {
    sunColor: '#f6f8ff', sunIntensity: 2.6,
    hemiSky: '#c8ccff', hemiGround: '#d4d0f0', hemiIntensity: 2.6,
    envIntensity: 0.2, hemiWithEnv: 0.65,
    contactTint: 0.12,
    clarity: 0,
    rim: 0.5,
    rimSky: 0.1,
    exposure: 1.28, shadowSoftness: 1.0,
    tone: [0.78, 0.0],
    lift: [0.0, 0.0, 0.02], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0],
    saturation: 1.28, contrast: 1.18, pivot: 0.42,
    shadowTint: '#3a3cff', shadowAmt: 0.08, highTint: '#ffffff', highAmt: 0.0, balance: 0.35,
    vignette: 0.12, vignetteColor: '#1a1a60',
    white: 2.5, emissive: 5,
    bloom: 0.55, bloomThreshold: 3.0,
    bloomScatter: 0.45,
    shafts: 0.0,
    starburst: 0,
    sunHalo: 0,
    toon: 1.0,
    toonEdge: 0.06,
    toonEdge2: 0.5,
    toonMid: 1.0,
    toonSoft: 0.018,
    toonForm: 0.1,
    toonSpec: 0.35,
    shade: '#6a5cf4',
    shadeAmt: 0.7,
    shadeMul: '#c8c0ff',
    shadeMulAmt: 0.5,
    dotColor: '#6a58d8',
    dotCell: 6.5,
    dotCov: 0.3,
    dotFringe: 0.6,
    dotAmt: 1.0,
    ink: 1.0,
    inkNear: 90,
    inkFar: 320,
    inkFarW: 0.5,
    inkTaper0: 12,
    inkTaper1: 120,
    inkCrease: 0.75,
    rimColor: '#ff3cc8',
    rimPost: 0.9,
    rimTerrain: 0.0,
    rimTop: 0.0,
    rimNear: 45,
    rimFar: 110,
    formLo: '#c4c0ff', formHi: '#ffe2b0', formCoreCol: '#7c70e8',
  },
  canyon: {
    sunColor: '#fff6e8', sunIntensity: 2.6,
    hemiSky: '#b0a0ff', hemiGround: '#c07850', hemiIntensity: 1.5,
    envIntensity: 0.3, hemiWithEnv: 0.65,
    contactTint: 0.1,
    clarity: 0,
    rim: 0.5,
    rimSky: 0.1,
    exposure: 1.12, shadowSoftness: 1.0,
    tone: [0.78, 0.0],
    lift: [0.01, 0.0, 0.025], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0],
    saturation: 1.28, contrast: 1.18, pivot: 0.42,
    shadowTint: '#8a30d0', shadowAmt: 0.16, highTint: '#fff0d8', highAmt: 0.02, balance: 0.32,
    vignette: 0.12, vignetteColor: '#3a1040',
    white: 2.5, emissive: 5,
    bloom: 0.5, bloomThreshold: 3.1,
    bloomScatter: 0.45,
    shafts: 0.0,
    starburst: 0,
    sunHalo: 0,
    toon: 1.0,
    toonEdge: 0.06,
    toonEdge2: 0.5,
    toonMid: 1.0,
    toonSoft: 0.018,
    toonForm: 0.1,
    toonSpec: 0.35,
    shade: '#a03cb4',
    shadeAmt: 0.65,
    shadeMul: '#d8a0e8',
    shadeMulAmt: 0.55,
    dotColor: '#7a2878',
    dotCell: 6.5,
    dotCov: 0.3,
    dotFringe: 0.6,
    dotAmt: 1.0,
    ink: 1.0,
    inkNear: 90,
    inkFar: 320,
    inkFarW: 0.5,
    inkTaper0: 12,
    inkTaper1: 120,
    inkCrease: 0.75,
    rimColor: '#22e6ff',
    rimPost: 0.9,
    rimTerrain: 0.0,
    rimTop: 0.0,
    rimNear: 45,
    rimFar: 110,
    formLo: '#e8a8c8', formHi: '#ffe0a8', formCoreCol: '#a060b8',
  },
  chasm: {
    sunColor: '#fff2ea', sunIntensity: 4.6,
    hemiSky: '#98a8ff', hemiGround: '#c4c8f4', hemiIntensity: 1.9,
    envIntensity: 0.3, hemiWithEnv: 0.65,
    contactTint: 0.12,
    clarity: 0,
    rim: 0.5,
    rimSky: 0.1,
    exposure: 1.12, shadowSoftness: 1.0,
    tone: [0.74, 0.0],
    lift: [0.0, 0.0, 0.03], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0],
    saturation: 1.28, contrast: 1.18, pivot: 0.42,
    shadowTint: '#4a40ff', shadowAmt: 0.1, highTint: '#ffffff', highAmt: 0.0, balance: 0.38,
    vignette: 0.12, vignetteColor: '#2a1060',
    white: 2.5, emissive: 5,
    bloom: 0.55, bloomThreshold: 3.0,
    bloomScatter: 0.45,
    shafts: 0.0,
    starburst: 0,
    sunHalo: 0,
    toon: 1.0,
    toonEdge: 0.06,
    toonEdge2: 0.5,
    toonMid: 1.0,
    toonSoft: 0.018,
    toonForm: 0.1,
    toonSpec: 0.35,
    shade: '#6a6cf4',
    shadeAmt: 0.65,
    shadeMul: '#c4c4ff',
    shadeMulAmt: 0.5,
    dotColor: '#5a48d0',
    dotCell: 6.5,
    dotCov: 0.3,
    dotFringe: 0.6,
    dotAmt: 1.0,
    ink: 1.0,
    inkNear: 90,
    inkFar: 320,
    inkFarW: 0.5,
    inkTaper0: 12,
    inkTaper1: 120,
    inkCrease: 0.75,
    rimColor: '#c6ff2e',
    rimPost: 0.9,
    rimTerrain: 0.0,
    rimTop: 0.0,
    rimNear: 45,
    rimFar: 110,
    formLo: '#bcc8ff', formHi: '#fff0d0', formCoreCol: '#7078f0',
  },
  sunset: {
    sunColor: '#ffd8c4', sunIntensity: 2.8,
    hemiSky: '#9a8cff', hemiGround: '#e0b0d8', hemiIntensity: 2.4,
    envIntensity: 0.3, hemiWithEnv: 0.65,
    contactTint: 0.12,
    clarity: 0,
    rim: 0.5,
    rimSky: 0.1,
    exposure: 1.15, shadowSoftness: 1.0,
    tone: [0.74, 0.0],
    lift: [0.015, 0.0, 0.035], gamma: [1.0, 1.0, 1.0], gain: [1.02, 1.0, 1.0],
    saturation: 1.28, contrast: 1.18, pivot: 0.42,
    shadowTint: '#7a30ff', shadowAmt: 0.16, highTint: '#ffd8b8', highAmt: 0.04, balance: 0.36,
    vignette: 0.12, vignetteColor: '#2a0c40',
    white: 2.5, emissive: 5,
    bloom: 0.8, bloomThreshold: 3.0,
    bloomScatter: 0.45,
    shafts: 0.0,
    starburst: 0,
    sunHalo: 0,
    toon: 1.0,
    toonEdge: 0.06,
    toonEdge2: 0.5,
    toonMid: 1.0,
    toonSoft: 0.018,
    toonForm: 0.1,
    toonSpec: 0.35,
    shade: '#8a4cf0',
    shadeAmt: 0.65,
    shadeMul: '#d0a8ff',
    shadeMulAmt: 0.55,
    dotColor: '#6a2ab8',
    dotCell: 6.5,
    dotCov: 0.3,
    dotFringe: 0.6,
    dotAmt: 1.0,
    ink: 1.0,
    inkNear: 90,
    inkFar: 320,
    inkFarW: 0.5,
    inkTaper0: 12,
    inkTaper1: 120,
    inkCrease: 0.75,
    rimColor: '#ff2e88',
    rimPost: 0.9,
    rimTerrain: 0.0,
    rimTop: 0.0,
    rimNear: 45,
    rimFar: 110,
    formLo: '#e4b4ff', formHi: '#ffd0a8', formCoreCol: '#9a5ce0',
  },
};

/** Tier knobs for the light/post systems (read beside core/quality.js TIERS). */
export const LIGHT_TIERS = {
  // ink: 3 = 8 full-width + 4 thin + 4 crease + 2 rim taps, 2 = 4 full-width + 4 thin + 1 rim
  // tap, 1 = 4 silhouette + 1 rim tap (cross, one width), 0 = off.
  // dotScale: halftone cell multiplier (low: coarser dots, fewer visible cells)
  high: { cascades: 3, mapSize: 2048, shadowFar: 240, splits: [0.06, 0.25, 1], fade: true, bloomLevels: 4, bloomToHalf: true, fxaa: false, sharpen: 0.0, ink: 3, dotScale: 1.0 },
  medium: { cascades: 2, mapSize: 1024, shadowFar: 150, splits: [0.16, 1], fade: false, bloomLevels: 3, bloomToHalf: false, fxaa: true, sharpen: 0.0, ink: 2, dotScale: 1.0 },
  low: { cascades: 1, mapSize: 1024, shadowFar: 55, splits: [1], fade: false, bloomLevels: 0, bloomToHalf: false, fxaa: true, sharpen: 0.0, ink: 1, dotScale: 1.3 },
};
