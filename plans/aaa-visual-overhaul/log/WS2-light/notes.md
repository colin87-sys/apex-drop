# WS2-light notes (lighting, shadows, post, grade)

## Approach
- `lighting/index.js` NextLighting: hemisphere light + CSM sun, per-biome params blended across
  borders (biomeInfo.blend), apex boost (eased), ?greykit=1, ?tonemap=agx, tier/shed handling in
  resize(). Uses sky.environment for scene.environment when WS1 provides one (hemi scaled by
  hemiWithEnv, scene.environmentIntensity = envIntensity).
- `lighting/shadows.js` SunShadows: three CSM.js. Tier table in params.js LIGHT_TIERS
  (high 3x2048 to 240 m splits .06/.25/1 with fade; medium 2x1024 to 150 m; low 1x1024 55 m).
  Staggered: c0 every frame, c1 odd frames, c2 frames%4==2 (so <=2 cascades/frame), all on a
  camera cut (>6 m/frame) or fov change. shadow.autoUpdate=false + needsUpdate. CSM snaps texels.
  Every cascade camera enables SHADOW_ONLY_LAYER. Materials: registry.onCreate ->
  csm.setupMaterial + wrapExternalHook('csm'). Tier change: csm.remove() (NOT dispose, which
  deletes hooks) + new CSM + re-setup all registry materials.
  Fallback patch: CSM's chunk lit non-CSM materials once per cascade light (3x bright); patched
  to use light 0 only. nearCascadeOnly(root): overrides mesh.intersectsFrustum to reject the
  far-cascade frusta (identity test) -> local rider casts only in c0 (backend calls it).
  PCF radius per cascade (4/2.4/1.5 texels at 2048, scaled by mapSize) x shadowSoftness.
- `lighting/post.js` PostChain (no EffectComposer): HalfFloat scene RT (MSAA 4 on high) ->
  bloom prefilter 1/2 res (exposure, soft knee threshold, Karis 4-tap, clamp 48) -> dual-filter
  down chain -> tent up chain summing levels (high 5 levels up to 1/2; medium 3 levels up to 1/4;
  low no bloom) -> optional 1/4-res radial shafts (high, chasm/sunset) -> ONE final pass:
  FXAA (med/low) or luma-ratio sharpen (high), exposure, bloom/levels, shafts, procedural sun
  starburst (occlusion = bloom luma at sun uv), HDR tinted vignette, parametric Khronos-Neutral
  tone map (start, desat), split tone, saturation, contrast/pivot (gamma space), lift/gain/gamma,
  dither. Output gamma 2.2.
  Draws: high 11 (10 w/o shafts), medium 5, low 1. Full-res-equivalent ~1.75 / 1.39 / 1.0.
- `params.js` LIGHT_PARAMS per biome (sRGB hex; linearised once). Tune with
  /tmp/claude-0/setp.py style regex edits (script not committed).

## Shared-file changes (additive, backwards compatible)
- core/materials.js chainHook: keeps a pre-existing own onBeforeCompile as first hook 'own'
  (wearables.js vertex-colour emissive was being dropped -> rider emissive read white/pale).
  wrapExternalHook deletes the own property after capturing it so it is not captured twice.
- backend.js: adoptRider + 32-frame re-adopt call lighting.nearCascadeOnly(rider.root);
  whenReady() does adoptTree(scene) before precompile so shots see every material with
  aerial + CSM + greykit (legacy course adopts only every 16 frames).

## Round 2
- Lights scaled instead of exposure (keep exposure ~0.84-1.0). Shadows: deterministic bilinear
  PCF patched into ShaderChunk.shadowmap_pars_fragment (3x3 high, 2x2 medium/low), radii
  2.6/1.9/1.4 texels x softness. Contact shadow: lighting.adoptRider turns the legacy blob into
  a tight radial texture tinted hemiSky x contactTint. Fallback IBL: 64px PMREM per biome while
  sky.environment is null. Sun rim hook 'rim' (fresnel^2 x back-to-sun x wrap, not on floors;
  opt out material.userData.noRim). Clarity from the bloom chain's alpha (local luma average).
  Bloom: coarser levels x bloomScatter (.6), normalised by the weight sum.

## Round 3 (this round)
- Merged aaa/best/ws1-sky (sky dome/cards/mist, PMREM env, sky/tonemap.js display solver);
  ws3-terrain still at WS0 base. backend.js: ctx.sky is set BEFORE NextLighting (additive).
- Display curve: lighting/grade.js mirrors the FINAL pass on the CPU (exposure, Neutral with
  white point, split tone, sat, gamma 2.2, contrast, gain/lift/gamma). NextLighting registers it
  with sky/tonemap.js setDisplayCurve, per biome (wraps sky._get(id) to know which biome is
  compiling; WS1 could pass the id officially). Before this the sky solved against "linear"
  and my grade pushed it to electric blue (0,104,255). Now sky = WS1's hex within 1-2/255.
- Grade made invertible (the solver dies in dead zones): contrast is a two-sided power curve
  through the pivot (0 and 1 fixed, no crushed blacks); saturation floor c*0.25 (never zeroes
  a channel). Keep grades near identity (sat >= 1, gain 1, tiny lift): sat < 1 or non-neutral
  gain makes bright saturated sky colours unreachable -> solver returns 50+ radiance -> washed
  sky + bloom. Check: node plans/aaa-visual-overhaul/log/WS2-light/check-display.mjs.
- White point `white` 2.5 (after exposure): Neutral normalised to reach 1.0 there. Display white
  now costs ~2.5-2.9 instead of 20-60. Highlight desat capped at the white point (emissives past
  it keep their hue) but values > 3W..16W (sun disc) still burn to white. tone desat 0.04.
- Bloom threshold 3.0 (canyon 3.1), knee 0.15: the sky (max ~2.9) never blooms; the sun disc and
  emissives lifted by the 'glow' hook do. 'glow' = totalEmissiveRadiance *= mix(1, emissive(5),
  smoothstep(.8, 1.1, maxE)): only light-source emissives (x >= ~1: rider lights, gate lamps)
  are lifted; self-lit tints (.72 pickups/trims) keep their facet shading.
- Sun: starburst + new halo use the SKY sun colour pushed 50% to white (a pure sun hue added
  to an orange sky is invisible); `seen` = one tScene tap at the sun centre (disc ~50+), not the
  bloom. Starburst sunset 3.5 / chasm 4, halo 4 / 3, shorter ray tail.
- rimSky: view-facing sky-coloured fresnel^4 edge light on lit non-floor surfaces (0.6).
- Light retune vs target samples (sRGB): alpine sun 4.6, hemi #b2c2ec x1.95, env .24 -> lit
  snow (227,227,239) target (235,235,245), shadow (80,103,180) target (80,110,180).
  Sunset: sun #ffc8c8 x3.3, hemi #98a6ff x2.4, env .3, neutral split tone -> lavender snow
  (220,155,194) / shadow violet; was hot pink (249,147,163). Target lit (210-238,167-186,203).
  Chasm: sun #ffe2cc, hemi #8cb2f2 x1.6, env .34. Canyon: grade neutral, exposure .9.
- Budget unchanged (post 11 high / 5 medium); gate passes; tests pass.

## Not mine but judged on my full frames (tell the lead) — still true in round 3
- H4 lower 2/3 = legacy kicker deck MeshBasic chevrons #ffb800 on #2b1908 (world.js ~94/101):
  unlit dark brown = the "black sunset ramp" (fixFirst r1-1). Only WS4's kicker can fix it.
- Canyon albedo #d46a34 (sim groundBase): (205,90,46) on screen vs target dirt (214,138,92). Light
  colour cannot fix (albedo B ~0.03) and grade sat < 1 breaks the sky inversion. WS3 albedo.
- Chasm milky lavender comes mostly from WS1 aerial fog; sun disc is small/elliptical (WS1).
- The dotted black line across H1 snow, gem primitive, box NPCs: WS4 / WS9.

## Tried / rejected
- AgX (WS0 default): washes saturated paint and emissives pale; kept only as ?tonemap=agx.
- Strong grade saturation (1.2+) with Neutral: clips canyon/alpine to pure orange/blue. Grade is
  now near-neutral (sat ~1.0-1.04); colour comes from light colours (hemi/sun) instead.
- LDR vignette darkened the sun to grey in the chasm corner -> moved vignette into HDR.

## Tried / rejected (round 2)
- Lowering exposure to 0.6 to unclip snow: darkened/greyed WS1's sky. Scale lights instead.
- Rim with fresnel^3 and back^2 only: invisible below rim~10 on small riders; now fresnel^2.

## Tried / rejected (round 3)
- Emissive lift on every emissive > .15 (x4.5-7): pickups/gems went flat pale peach (lost facets
  and hue via highlight desat). Now only x >= ~1 emissives, and desat capped at the white point.
- Desat capped for everything: the sunset sun disc turned orange = sky colour, vanished.
- Canyon sat .84-.88 + green gain to turn the orange dirt tan: horizon unreachable, sky washed.

## Next
- Re-tune once WS3 terrain albedos/textures land (canyon especially) and WS4 replaces kickers.
- Alpine snow reads flat: try a stronger key/fill on slopes or a sun-facing sheen hook once WS3
  has normals/detail; sunset lit/shadow contrast could be stronger (sun 3.8 / hemi 2.1).
- Check biome border blends in motion (contact sheet T-*), apex in play, autoscaler shedding.
- Ask WS1 to pass the biome id to the display curve (drop the sky._get wrapper).
