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

## Next
- Shadow colour: less saturated blue in alpine (raise hemi G/R or add a little shadowTint lift).
- Local rider contact/blob shadow (low tier) needs (s,u) of rider; remote rider blobs are WS9.
- Fallback env (PMREM of the sky gradient) if WS1 env is late? Coordinate; currently none, so
  glossy materials have no reflections.
- Check biome border blends in motion (contact sheet T-*), apex in play, autoscaler shedding.
- Revisit per-biome numbers once WS1 sky/env and WS3 terrain albedos land.
