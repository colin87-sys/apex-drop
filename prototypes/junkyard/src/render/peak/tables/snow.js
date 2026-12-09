// PEAK PARK AAA look: the terrain snow / rock material and the terrain shadow bake (owner: WP2). Pure data. Read through LOOK.aaa.snow.
// Plan: PLAN.md 2.5 + 3.5, PLAN_REV2.md R2.3. Colours here are LINEAR RGB unless named sRGB.
export const SNOW = {
  material: 'peak', // 'old': createPeakSnowMaterial returns snow.js's material (WP0); 'peak': the new one (peak/snowMaterial.js)
  // taps per tier (PLAN.md 3.5): detail 1 = one ripple-scale tap, 2 = + the fine grain; glitter layers 0..2; rock 'planar' (1 tap), 'biplanar' (2),
  // 'biplanar2' (2 + 2 at the far 35 m scale); trench 'tint' | 'deriv' (+ screen-derivative bump) | 'grad' (+ 2 ground-map taps, rim)
  detailTaps: { low: 1, medium: 2, high: 2 },
  glitterLayers: { low: 0, medium: 1, high: 2 },
  rock: { low: 'planar', medium: 'biplanar', high: 'biplanar2' },
  trench: { low: 'tint', medium: 'deriv', high: 'grad' },
  // R2.7: medium (and low) load the 512² `_md` copies of the 1024² textures
  md: { low: true, medium: true, high: false },
  anisotropy: { low: 1, medium: 2, high: 4 },
  rockTex: 'gen_rock_cliff', // WP7 (tools/peakpark/assets/make-tile.py; same layout: sRGB albedo + A height); 'rock' is WP2's procedural fallback
  // tiles (m): fine grain, wind ripple, macro, glitter cell, rock near and far
  tile: { grain: 1.7, ripple: 11, macro: 48, glitterCell: 0.03, rock: 8, rockFar: 35 },
  snowAlbedo: [0.865, 0.845, 0.985], // lit flat snow lands at about sRGB (228,222,234) under the R2.2.1 rig and the knee-0.70 grade
  shadeTint: [1.06, 1.03, 0.95], // albedo x this in shade: brings the shade core onto the reference's (150,153,188) under the R2.2.1 sky ambient
  packTint: '#B7D7EC', // groomed / built snow in shade (Shredders' packed tint), sRGB
  rockGain: [1.55, 1.5, 1.33], // texture albedo (mean sRGB 62,67,92) x this: rock in shade ~ (50,55,85), sunlit at distance 95-150
  gloss: { powder: 0.18, groomed: 0.28, crust: 0.12, groove: 0.3, rock: 0.35 },
  sss: { powder: 1.0, groomed: 0.6, trench: 0.8 },
  glitter: { fade: 75, slide: 0.012, presence: { powder: 0.62, groomed: 0.85 }, gain: 2.6 },
  tshadow: { baked: true, cell: 1.5, url: 'assets/peak/tshadow.bin' }, // the signed 1.5 m bake (peak/tshadow.js); false = today's runtime field
  // TEMPORARY (until WP1 lands the R2.2.1 rig in tables/sky.js): while LOOK.aaa.rig still holds WP0's v0 numbers, the snow material uses these
  // as its own uniforms. Once RIG changes this is ignored automatically; WP6 deletes it.
  rigOverride: { sunCol: [0.77, 0.67, 0.67], skyAmb: [0.31, 0.315, 0.49], gndAmb: [0.30, 0.30, 0.40], sssCol: [0.02, 0.03, 0.05] },
  // TEMPORARY (until WP5a's loadPeakTexture fetches files): the material loads its PNGs itself. WP6 sets false.
  selfLoad: true,
};
