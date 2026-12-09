// PEAK PARK AAA look: sky, sun, haze, grade, lighting rig and mid mountains (owner: WP1). Pure data: loads in Node and in the tile worker.
// Read through LOOK.aaa.sky, LOOK.aaa.grade, LOOK.aaa.rig and LOOK.aaa.mountains (src/render/peak/profile.js spreads this file).
// WP0 values are inert: every switch keeps today's look (see src/render/peak/README.md).
export const SKY = {
  cirrusTaps: { low: 0, medium: 1, high: 2 },
  cloudBanks: true, // false: lookScene.js skips sky.js's 12 cloud quads (the plan: off when the panorama is on)
  glare: { halfDeg: 8 }, // the small additive sun glare (buildPeakGlare)
};
// the in-shader grade (shaderLib.js colorspace override, peak/grade.js): `identity: true` compiles jjGrade as `return c;` (WP0)
export const GRADE = {
  identity: true,
  exposure: 1.0,
  knee: 0.55,
  split: { shadow: [0.98, 1.0, 1.03], highlight: [1.02, 1.0, 0.97] },
  panorama: false, // false: the painted panorama gets JJ_NO_GRADE (it is already a finished image)
};
// the lighting rig (shaderLib.js SHARED uniforms uSunCol, uSkyAmb, uGndAmb, uSssCol): linear RGB, v0 numbers of PLAN.md 2.3
export const RIG = {
  sunCol: [1.85, 1.68, 1.50],
  skyAmb: [0.165, 0.215, 0.36],
  gndAmb: [0.20, 0.22, 0.27],
  sssCol: [0.03, 0.05, 0.10],
};
// the near shadow target (shadows.js options, through lighting.js peakShadowOpts): WP0 keeps RGBA8 + 32-bit depth
export const SHADOW = { colour: 'rgba8', depthBits: 32 };
// the procedural backdrop's layers on Peak Park (addendum A): false hides a layer; material: 'peak' asks peak/mountains.js for the new material
export const MOUNTAINS = {
  layers: { near: true, mid: true, far: true, town: true, forest: true, spindrift: true }, // ('far' is hidden anyway while the panorama is on)
  material: 'old',
};
