// PEAK PARK AAA look: sky, sun, haze, grade, lighting rig and mid mountains (owner: WP1). Pure data: loads in Node and in the tile worker.
// Read through LOOK.aaa.sky, LOOK.aaa.grade, LOOK.aaa.rig and LOOK.aaa.mountains (src/render/peak/profile.js spreads this file).
// WP0 values are inert: every switch keeps today's look (see src/render/peak/README.md).
export const SKY = {
  cirrusTaps: { low: 0, medium: 1, high: 2 },
  cloudBanks: true, // false: lookScene.js skips sky.js's 12 cloud quads (the plan: off when the panorama is on)
  glare: { halfDeg: 8 }, // the small additive sun glare (buildPeakGlare)
};
// the in-shader grade (shaderLib.js colorspace override, peak/grade.js): `identity: true` compiles jjGrade as `return c;` (WP0)
// WP1 (PLAN_REV2 R2.2.1): exposure 1.0, the C1 rational shoulder from 0.70, no split toning (the rig's own colours carry the lavender)
export const GRADE = {
  identity: false,
  exposure: 1.0,
  knee: 0.70,
  split: { shadow: [1, 1, 1], highlight: [1, 1, 1] },
  panorama: false, // false: the painted panorama gets JJ_NO_GRADE (it is already a finished image)
};
// the lighting rig (shaderLib.js SHARED uniforms uSunCol, uSkyAmb, uGndAmb, uSssCol): linear RGB (PLAN_REV2 R2.2.1). With the grade above (knee 0.70) and the
// sun at 42 degrees, flat snow of albedo `snowAlbedo` through jjPeakLight comes out lit (228,222,234) and in shade (150,153,188) sRGB, ratio 2.27 (R2.1 rows 1-3).
//   snowAlbedo: the snow's linear albedo (WP2 snow, the WP1 skirt and cloud sea, WP5b snow caps)
//   rockTint:   the rock's linear albedo (a rock texture normalised to mean 1 is multiplied by it): a vertical face in shade comes out (50,55,85), the same
//               face in full sun about (94,97,133) before haze (R2.1 rock rows)
export const RIG = {
  sunCol: [0.77, 0.67, 0.67],
  skyAmb: [0.31, 0.315, 0.49],
  gndAmb: [0.30, 0.30, 0.40],
  sssCol: [0.02, 0.03, 0.05],
  snowAlbedo: [0.92, 0.92, 0.92],
  rockTint: [0.105, 0.124, 0.204],
};
// the near shadow target (shadows.js options, through lighting.js peakShadowOpts): WP0 keeps RGBA8 + 32-bit depth
export const SHADOW = { colour: 'rgba8', depthBits: 32 };
// the procedural backdrop's layers on Peak Park (addendum A): false hides a layer; material: 'peak' asks peak/mountains.js for the new material
export const MOUNTAINS = {
  layers: { near: true, mid: true, far: true, town: true, forest: true, spindrift: true }, // ('far' is hidden anyway while the panorama is on)
  material: 'old',
};
