// PEAK PARK AAA look: sky, sun, haze, grade, lighting rig and mid mountains (owner: WP1). Pure data: loads in Node and in the tile worker.
// Read through LOOK.aaa.sky, LOOK.aaa.grade, LOOK.aaa.rig and LOOK.aaa.mountains (src/render/peak/profile.js spreads this file).
// WP0 values are inert: every switch keeps today's look (see src/render/peak/README.md).
// WP1 (PLAN_REV2 R2.2.2-3): every colour is the sRGB the screen should show (peak/sky.js undoes the grade's shoulder before it writes the uniforms)
export const SKY = {
  cirrusTaps: { low: 0, medium: 1, high: 2 },
  cloudBanks: false, // false: lookScene.js skips sky.js's 12 cloud quads (the plan: off when the panorama is on)
  // the dome: four stops by elevation (R2.1 sky row); at and below the horizon the haze colour
  stops: { zenith: '#5E7CBE', at25: '#84A5DF', at4: '#BED3FB' },
  // the haze (SHARED.uHazeCol / uHazeSunCol at run time, the fog colour, the panorama foot): LOOK.haze stays Three Lines' (profile test)
  haze: { col: '#CDD3F0', sunCol: '#EEEAF6' },
  // the sun: a small disc above 1.0 (the grade's shoulder rolls it off), a tight warm-white glow (R2.1 "sky near sun" (243,241,253))
  sun: { discDeg: 0.55, disc: 3.0, glow: '#F3F1FD', glowTight: 0.7, glowWide: 0.16 },
  // thin cirrus streaks, brighter toward the sun; texture 'gen_cirrus' (WP7) when it loads, else skyTex.js sharedCirrus()
  cirrus: { tex: 'gen_cirrus', amount: 0.16, toSun: 1.4, cut: [0.55, 0.95], scale: [0.3, 0.55] },
  glare: { halfDeg: 8, gain: 0.3, k: 0.25 }, // the small additive sun glare (buildPeakGlare): gain * exp2(-k r^2), r in degrees, on the far plane, depth tested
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
  sunCol: [0.755, 0.70, 0.67], // round 5: a warm white (R > G > B). With G = B the sun itself was pink, and every lit snow slope, the skirt and the cloud deck with it
  skyAmb: [0.31, 0.315, 0.49],
  gndAmb: [0.30, 0.30, 0.40],
  sssCol: [0.02, 0.03, 0.05],
  snowAlbedo: [0.92, 0.92, 0.92],
  rockTint: [0.105, 0.124, 0.204],
};
// the near shadow target (shadows.js options, through lighting.js peakShadowOpts): WP0 keeps RGBA8 + 32-bit depth
export const SHADOW = { colour: 'r8', depthBits: 16 }; // WP1 (R2.2.9): nothing samples the colour; 16-bit depth over the 1,040 m light range is 1.6 cm a step
// the procedural backdrop's layers on Peak Park (addendum A): false hides a layer; material: 'peak' asks peak/mountains.js for the new material
// WP1 (PLAN_REV2 R2.2.4-7): the mid and far rings, the town and the spindrift go; the near ring stays as a lit snow skirt out to 2.5 km; a cloud sea fills
// the valleys below it. `?aaa=-mountains` gives back the old rings.
export const MOUNTAINS = {
  layers: { near: true, mid: false, far: false, town: false, forest: false, spindrift: false }, // ('far' is hidden anyway while the panorama is on)
  material: 'peak',
  // backdrop/build.js `only`: the one layer built (28,800 triangles) and the parts not built at all
  // forest: false (horizon round 3): no forest cards on the skirt. From the lower mountain they stood 0.9 to 2.6 km off as rows of dark two-triangle darts
  // on bare snow, right in front of the painted cloud sea; the skirt is open snow now and the painting carries the distance
  // sink: from `from` to `to` m outside the play rect the ring's ground eases down to y (under the cloud deck), so its outer edge never shows as a cut
  only: { layers: [{ name: 'near', r0: 0, r1: 2500, nR: 36, q: 1.1, nS: 400 }], town: false, spindrift: false, forest: false, sink: { from: 1500, to: 2500, y: -1000 } },
  // the skirt material (peak/mountains.js "PeakRange")
  skirt: {
    rockSlope: [0.30, 0.42], // rock where 1 - N.y + (h - 0.5) * 0.2 passes this (h: the shared rock texture's height)
    rockTex: 'gen_rock_cliff', // (LOOK.aaa.snow.rockTex wins when WP2 sets it)
    rockTile: [163, 610], // m per repeat of the one or two planar rock taps (the skirt is seen from 300 m and more: the texture's blocks as crags)
    taps: { low: 1, medium: 1, high: 2 }, // (low: one tap too: without it the far rock was a flat grey patch)
    panoShade: '#9BACE4', // (155,172,228): the panorama's shaded-snow mid-tone; the skirt's shade turns to it toward the rim
    shadeMix: [600, 2400], // m outside the play rect: terrain shade at the first, the panorama's at the second
    // (the next two only act if `only.forest` is turned back on)
    forestAbove: 110, // m above the cloud deck: forest cards lower than this are dropped (none stands in the mist)
    groves: { size: 120, keep: 0.45 }, // the forest cards stand in groves about `size` m across (noise under `keep`: open snow), not as an even scatter of dots
    // the skirt's foot in the cloud sea (m above the deck): the snow starts turning to the mist's lit white at `tint`, is still opaque at fade[0] and
    // gone by fade[1] (the painted sea shows); `billow`: m the edge moves with the cloud texture's height, `tile`: m per repeat of that texture
    mist: { tint: 170, fade: [100, 20], billow: 70, tile: 900 },
    // the far snow's form (shading normal only), let in between from[0] and from[1] m outside the play rect: drift: broad rolls from the cloud texture's
    // normal (same tap as the mist edge; bias: mip bias that softens its creases), ripple: sastrugi from the play snow's ripple normal at `tile` m
    form: { from: [150, 500], drift: { amount: 3.0, bias: 2.0 }, ripple: { tile: 260, amount: 1.5 } },
  },
  // the cloud sea ("PeakCloudSea"): a mist apron under the skirt, fixed round the play rect, opaque to fade[0] m outside it and gone by fade[1] (the painted
  // sea shows past it); form: V.y range over which the billows' relief comes in; rimBreak: m the rim moves with the texture's height. (r: unused since)
  // view: V.y range over which the apron comes in at all: toward the horizon (under about 11 degrees down) it is not drawn and the painted sea shows; it
  // only fills in under the painting's foot (-18 degrees), where it is looked down on from the upper mountain
  cloudSea: { on: true, r: 15000, y: -880, tex: 'cloud_sea', tile: [900, 2600], relief: 1.0, crease: 0.8, haze: 0.55, taps: { low: 0, medium: 1, high: 2 },
    fade: [2400, 3800], form: [0.08, 0.30], rimBreak: 900, view: [0.20, 0.34] },
};
