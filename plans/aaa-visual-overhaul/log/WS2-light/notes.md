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

## Round 2 (this round)
- Merge: aaa/best/ws1-sky and ws3-terrain still at WS0 base (3a5a6cf) -> nothing new merged.
- Light energy vs exposure: alpine/canyon now scale sun/hemi/env DOWN (~0.72x) instead of
  lowering exposure, so WS1's unlit sky keeps its brightness while lit snow leaves the tone-map
  shoulder (snow was clipped flat ~240). Rule: tune surfaces with light intensities, keep
  exposure ~0.84-0.95 so the sky stays as WS1 authored it.
- Shadows: replaced r187's noisy 5-tap Vogel+IGN PCF (speckled penumbrae, critic r1-4) with a
  deterministic hardware-bilinear filter, patched into ShaderChunk.shadowmap_pars_fragment:
  3x3 weighted taps on high, 2x2 on medium/low, chosen once per page from the first tier
  (programs are cached by params, not chunk text). Radii 2.6/1.9/1.4 texels x softness.
- Contact shadow: lighting.adoptRider(rider) (backend.adoptRider calls it, falls back to
  nearCascadeOnly): the legacy grey 2.4x3.2 m blob becomes a tight radial contact texture
  tinted hemiSky x contactTint every frame (no separate grey smudge).
- Fallback IBL: one 64px PMREM per biome of an analytic gradient (sky/params.js zenith/horizon,
  hemiGround, sun lobe), built once at start; used while sky.environment is null; swapped at
  blend 0.5. Gives riders/pickups a specular response.
- Sun rim/back light: chainHook 'rim' on every LIT adopted material (fresnel^2 x back-facing
  toward sun x wrap, excluded on up-facing floors via world normal y). Per-biome `rim`
  (alpine .9, canyon .8, chasm 2.2, sunset 3). Opt out: material.userData.noRim.
- Clarity: prefilter writes unthresholded luma in alpha, down/up chain carries it, final pass
  does c *= clamp((L/Lavg)^clarity, .72, 1.3) before bloom add. No extra taps. ~0.2-0.28.
- Bloom: upsample weights coarser levels by bloomScatter (0.6) -> tight glows, no milky sun
  halo; strength normalised by the level weight sum (high/medium now consistent); input clamp
  48 -> 6 so the sun disc cannot flood the chain. Starburst shorter (exp 16/7) and weaker
  (chasm .5, sunset .7).
- Grade: alpine/canyon contrast 1.1 pivot .45, tone shoulder .8; chasm cooler (neutral high
  tint, blue shadow tint, sat 1.14, contrast 1.16), canyon purple lift in the darks.
- Measured (sRGB): alpine lit snow (233,233,251) target (235,235,245); shadow (96,116,192)
  target (105,126,190). Budget unchanged (post 11 high / 5 medium).

## Not mine but judged on my full frames (tell the lead)
- H4 lower 2/3 = legacy kicker deck: MeshBasicMaterial chevron texture '#ffb800' on '#2b1908'
  (src/render/world.js ~94/101), UNLIT, so no light/ambient reaches it -> "crushed brown"
  (r1-1). Flags are MeshBasic too. WS4/WS3 (kicker_deck_foreground) must replace it.
- Canyon ground albedo #d46a34 (sim groundBase) is over-saturated; grade can't fix without
  greying the sky. Chasm pink haze + 4.7 deg sun disc are WS1 sky (pow(sd,900)*20).
- Nameplates are in-scene sprites: the sun shows through them and they get bloom (WS9/UI).
- H2 shot framing differs between runs (staging nondeterminism?) - lead/WS0.

## Round 1 results / measurements
- Budget gate passes; post adds 10-11 draws high, 5 medium. Gated 39-71 high, 34-66 medium.
- Legacy categories' counters overcount (gated excludes them); GL totals high-medium = 5 = post diff.
- Colour checks vs targets (sRGB means): alpine lit snow ~(205,196,218) matches target;
  shadow ~(70,95,225) vs target (100,115,185): still too saturated/dark blue.
  Sunset snow (184,116,186) vs target (181,140,178): slightly too magenta.
  Canyon dirt too orange: placeholder albedo #d46a34 is over-saturated (AgX used to hide it);
  WS3 should author ~#c8805a-ish; canyon saturation param set 0.95 meanwhile.
  Sunset kicker deck is dark-brown legacy albedo (WS4), lit lavender in greykit.

## Tried / rejected
- AgX (WS0 default): washes saturated paint and emissives pale; kept only as ?tonemap=agx.
- Strong grade saturation (1.2+) with Neutral: clips canyon/alpine to pure orange/blue. Grade is
  now near-neutral (sat ~1.0-1.04); colour comes from light colours (hemi/sun) instead.
- LDR vignette darkened the sun to grey in the chasm corner -> moved vignette into HDR.

## Tried / rejected (round 2)
- Lowering exposure to 0.6 to unclip snow: darkened/greyed WS1's sky. Scale lights instead.
- Rim with fresnel^3 and back^2 only: invisible below rim~10 on small riders; now fresnel^2.

## Next
- Re-tune every biome once WS1 sky/env and WS3 terrain albedo land (fallback env auto-off).
- Optional depth texture on the scene RT to keep the sky (except the sun core) out of bloom.
- Warm-hue desaturation knob if WS3 albedos stay over-saturated.
- Check biome border blends in motion (contact sheet T-*), apex in play, autoscaler shedding.
- Revisit per-biome numbers once WS1 sky/env and WS3 terrain albedos land.
