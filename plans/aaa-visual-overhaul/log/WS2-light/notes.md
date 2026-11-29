# WS2-light notes (lighting, shadows, post, grade): toy restyle

Direction: stylised toy world (vinyl-toy shapes, flat matte palette, soft toon light, warm key,
coloured shade, thin ink outlines, no HDR/filmic look). Style reference: the Toy world prompt
pack style block + BFCM study (global toon pass with noToon opt-out, ink outlines).

## Kept (plumbing from rounds 1-3)
- CSM (shadows.js): tiers 3x2048 / 2x1024 / 1x1024, staggered cascade updates, texel snapping,
  deterministic bilinear PCF patch, nearCascadeOnly for riders, fallback single-light chunk.
- Post chain (post.js): HalfFloat scene RT (MSAA 4 on high), emissive-only bloom chain, ONE
  final pass. Display curve still mirrored on the CPU (grade.js) and registered with the sky
  (sky/tonemap.js setDisplayCurve), so the sky lands on screen as WS1 authored it.
- Per-biome params blended across borders, apex boost, ?greykit=1, ?tonemap=agx.

## What changed this round
1. Global toon lighting: `lighting/toon.js`, hook key 'toon', chained from the registry
   onCreate for every lit material (standard/physical/lambert/phong, and the WS3 terrain /
   vista / water hooks built on them). Skipped when `material.userData.noToon`.
   - Replaces `irradiance = dotNL * directLight.color` inside the lights_*_pars chunks with a
     soft 3-band ramp of (N.L x shadow): shade 0 / mid 0.6 / lit 1, edges at 0.04 and 0.36,
     smoothed +-0.06. The shadow factor is recovered as max3(light colour) / max3(unshadowed
     sun) (uniform uApexToonKey), so cast shadows and the terminator share the bands and the
     PCF penumbra reads as a soft toy edge. CSM fade mode calls RE_Direct per cascade with the
     full light and blends after, so the ramp is per cascade before the blend (correct).
   - Coloured shade: after lights_fragment_end the ambient (hemi + IBL) keeps its brightness
     but takes a per-biome shade hue, weighted by (1 - ramp) so only shadowed faces shift:
     lavender on snow, plum on canyon rock, deep blue-violet in the chasm, violet at sunset.
     A hue blend, not a multiply (orange albedo has no blue to multiply). Self-lit surfaces
     (emissive >= ~0.4: ring tubes, signs) keep their hue (without this the gold ring went
     salmon).
   - Matte: sun specular x0.4 and clamped to 1.0, env specular clamped to 1.5 (killed the white
     grazing-angle sparkles on rider silhouettes).
   - Works on the PR #2 toy rider: its 'Wearables' material is a stock MeshStandardMaterial
     (maps + emissiveMap x2.4), so the hook applies as-is; LED faces still bloom via 'glow'.
     tests/ws2-toon.test.mjs guards the patch points against a three upgrade.
2. Ink outlines in the final pass (no extra pass, no normal buffer): the scene RT gets a
   DepthTexture (MSAA depth resolved by three's blit on high). 1/z is affine in screen space on
   any plane, so its second difference is ~0 on flat/gently curved ground (no grazing-angle
   false lines) and large on silhouettes and convex creases. One-sided (centre nearer than its
   neighbours) so the line sits on the front object. Width = 2 px at a 1080-high buffer, scaled
   with the buffer height (constant on screen when the AutoScaler drops resolution; below one
   texel it lightens instead of vanishing). Faded out 70 -> 280 m view distance so far terrain
   and vista never scribble. Colour #07080c in display space after the grade.
   Tiers: high 8 neighbours (9 nearest taps), medium 4 (5 taps), low off. Cost: no draw, no
   pass; ~5-9 texture taps per pixel in the existing final pass, plus the depth texture store
   on tile GPUs (~4 B/px/frame on medium). Low (the phone floor) keeps the plain final pass.
3. Tone and grade toward flat saturated colour: clarity 0, sharpen off (high), contrast 1.0,
   starburst/halo 0, light shafts 0 in every biome (shaft target not even allocated now),
   vignette 0.1. Bloom: high 4 levels (was 5), scatter 0.45 (tight); threshold still above the
   white point so only emissives (LED faces, ring glow, lamps) and the sun disc bloom.
   Same Neutral curve with white point 2.5, shared with the sky.
4. Rim: thin banded rim (smoothstep 0.5..0.8 of 1 - N.V) instead of a soft fresnel glow;
   strengths lowered (sun rim 0.35-0.45, sky edge 0.25).
5. Shadows softened for toy read: shadowSoftness 1.35-1.45 (PCF radius).
6. Light retune (warm key + cool coloured fill; the ramp lights whole faces at full sun, so
   sun intensities dropped ~25-35%): alpine sun #fff0c4 x2.3, hemi #d4d4dc x3.0, env .18 ->
   lit snow (234,228,227), shadow lavender (162,150,218). Canyon sun 2.5 hemi 1.6 shade plum.
   Chasm sun 5.0 hemi 2.0. Sunset sun 2.6 hemi 2.7.

## Budget (npm run budget, H1-H4, G-alpine-a, G-canyon-b; gate PASSED)
- gated calls high 31-66 / 200, medium 28-63 / 140, low 24-59 / 100.
- tris high 297-321k, medium 296-321k, low 296-321k / 350k (unchanged: no triangles added).
- post draws: high 8 (was 10-11), medium 5, low 1. Full-res-equivalent ~1.7 / 1.39 / 1.0.

## Shared-file changes
- None this round (core/materials.js chainHook 'own' capture and backend.js adoptRider /
  whenReady adoptTree are from earlier rounds).

## Open issues / next
- Lit snow is near-neutral cream; the pink/lavender cast in some views comes from WS3's snow
  albedo/terrain shadow tint and WS1's env. Retune once their toy palettes land (target lit
  #f1e9dc, shade #c3b1dd). Shadow on snow is still darker than #c3b1dd: raise hemi or shade
  brightness when the terrain albedo is final.
- WS3 terrain FRAG_LIGHT adds a soft wrap term on snow after the lights (softens the bands
  there); ask WS3 to drop it or band it for the toy look.
- Ink: convex creases only (concave folds would double silhouette width). Lines are aliased
  1-2 px (depth resolve takes one MSAA sample; FXAA runs before the ink on medium). If they
  shimmer in motion, try a 2-radius tap average for a soft edge.
- Transparent/depthWrite:false objects (sprites, abyss, flames) get no outline and do not hide
  outlines behind them.
- H4 lower 2/3 = legacy kicker deck MeshBasic (unlit, no toon): only WS4 can fix it.
- BFCM-style surface-ID outlines (per-object IDs) would need an MRT/ID buffer: not worth a
  second target on medium; depth outlines cover silhouettes and big creases.
- Ask WS1 to pass the biome id to the display curve (drop the sky._get wrapper).

## Tried / rejected (this round)
- Ambient shade as a multiply: cannot make orange rock plum; replaced by a hue blend.
- Shade hue on all ambient (lit faces too): lit snow went pink (250,235,249).
- Saturated luma-normalised shade colours (#5a6cff): blue channel x4-5, washed the gold ring
  pink; shade colours now dustier, and emissive surfaces exempt.
- Ink width 1.25 px: lines broke up into fragments at 941 px; 2 px reads as ink.
- Wide rim band (0.4..0.78): torus tubes turned pale; kept 0.5..0.8 and lower strengths.
