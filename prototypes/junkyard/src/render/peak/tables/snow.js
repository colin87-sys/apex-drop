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
  anisotropy: { low: 1, medium: 2, high: 4 },
  // the surface rule (issue 12 of the review): groomed, rock and deep snow are the game's own (src/park surfaceMap.js: groomed where the map's R >= 0.49,
  // rock where G > 0.3, else deep; a built shape is groomed). The look only softens the edges: the groomed weight ramps from `soft` below the
  // threshold (0.6 m outside the piste on the 2 m map, whose groomed texels hold 0.51) to `over` above it; the rock weight +-rockSoft round its
  // threshold. One ramp for the shader (snowMaterial.js) and for powderAt (peak/powder.js: the sink, the trench, the spray).
  surface: { soft: 0.13, over: 0.01, rockSoft: 0.11 },
  rockTex: 'gen_rock_cliff', // WP7 (tools/peakpark/assets/make-tile.py; same layout: sRGB albedo + A height); 'rock' is WP2's procedural fallback
  // tiles (m): fine grain, wind ripple, macro, glitter cell, rock near and far
  // (rock 13 m: the texture's blocks then read as 1.5-3 m crags out to a few hundred metres through its own mips, with no stand-in pattern for
  //  the far field; closer than 10 m the snow grain's normal gives the rock its fine tooth)
  tile: { grain: 1.7, ripple: 11, macro: 48, glitterCell: 0.03, rock: 13, rockFar: 41 },
  snowAlbedo: [0.792, 0.796, 0.926], // lit flat snow: a white with a faint cool tint, G within a few levels of R (round 5: it read pink while G sat 8 under R)
  groomedTint: [0.982, 0.986, 0.996], // the packed layer's albedo against powder: a touch greyer-blue (never less green than red: that is pink)
  shadeTint: [1.06, 1.03, 0.95], // albedo x this in shade: brings the shade core onto the reference's (150,153,188) under the R2.2.1 sky ambient
  packTint: '#B7D7EC', // groomed / built snow in shade (Shredders' packed tint), sRGB
  wideNormal: { e: 3, mix: 0.7 }, // level-0 ground normals (tilebuild.js): this share from a height difference over +-e m, so the low-poly source ground's facets shade as soft folds
  rockOnGroomed: 0, // share of the slope rule's rock kept where the game's map says groomed (0: a kicker's side wall is snow; rock the map itself marks is not affected)
  rockTuck: [0.72, 0.76, 0.9], // snow lodged in rock (a crack, a ledge, the band beside an outcrop): albedo x this, the rock's own lavender shade on it
  rockGain: [1.36, 1.42, 1.33], // texture albedo (mean sRGB 62,67,92) x this: rock in shade ~ (50,55,85), sunlit at distance 95-150
  // the powder trench's shading (ground map A = sink / maxSink): its full strength from depth `full` (a planing board sinks 0.08 m: A 0.2, which the
  // old ramp to 0.45 drew at a third), `shade` of the sun taken off inside it, the albedo `dark` lower, the wall normals' strength x `bump`
  // (round 5: at speed the trench was a faint pale lane, lost behind the spray)
  trenchLook: { full: 0.2, shade: 0.5, dark: 0.12, bump: 2.0 },
  gloss: { powder: 0.18, groomed: 0.28, crust: 0.12, groove: 0.3, rock: 0.5 },
  sss: { powder: 1.0, groomed: 0.6, trench: 0.8 },
  glitter: { fade: 75, slide: 0.012, presence: { powder: 0.62, groomed: 0.85 }, gain: 2.6 },
  tshadow: { baked: true, cell: 1.5, url: 'assets/peak/tshadow.bin' }, // the signed 1.5 m bake (peak/tshadow.js); false = today's runtime field
};
