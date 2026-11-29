# WS2-light notes (lighting, shadows, post, grade): graffiti cel restyle

Direction (new, round 1): street-graffiti cel shading x chunky stylised hero shapes. Thick
weight-varied black ink, hard 2-tone cel, halftone dots in deep saturated coloured shade
(indigo snow / plum rock / violet sunset), hard coloured rim, bold saturated grade, pure white
lit snow. Targets: plans/aaa-visual-overhaul/targets/target_*.jpg. Baseline 2.6/10.

## Plumbing kept (from the earlier toy rounds)
- CSM (shadows.js) tiers 3x2048 / 2x1024 / 1x1024, staggered updates, deterministic PCF patch.
- Post chain (post.js): HalfFloat scene RT (MSAA 4 high) + DepthTexture, emissive-only bloom,
  ONE final pass. Display curve mirrored on the CPU (grade.js) and registered with the sky
  (sky/tonemap.js setDisplayCurve), so grade changes never alter the WS1 sky.
- Per-biome params blended with the WS11 weather-front swap; ?greykit=1, ?tonemap=agx.

## Round 1 (this round)
1. Cel (toon.js 'toon' hook): hard 2-tone ramp (toonEdge 0.06, toonSoft 0.018, toonMid 1 =
   2-tone; set toonMid < 1 for a 3rd band) of N.L x cascade shadow; faint lit-side painted
   gradient (toonForm 0.1). Exposes apexToonLit / apexToonK for the halftone.
   Shade hue now MAX-normalised (no blue blow-up) on the albedo's value x ambient level, weight
   shadeAmt x (1 - 0.7 x albedo saturation): white snow / grey rock take the full hue, neon paint
   keeps most of its own.
2. Halftone (toon.js 'halftone' hook, NEW): every lit material incl. WS3's terrain/vista/water
   (TOON_LIGHT family). 45-degree screen-space dot grid, cell = dotCell px x (buffer h / 1080) x
   tier dotScale (stable on screen under the AutoScaler). Coverage dotCov in shade + dotFringe on
   the lit side near the terminator (comic gradient on curved forms); dots = shade colour x
   dotColor multiplier; whole shade band x shadeMul. Dots fade to 40% from 60 to 400 m view
   distance. Emissive surfaces exempt. For WS3 materials the mask is rebuilt from the sun term
   BEFORE TOON_LIGHT rewrites reflectedLight, with their own tBandE / tVis (in main scope), so
   dots start exactly at their terminator. Hook is chained on a microtask so it runs after the
   creator's own hooks. Opt out: userData.noHalftone.
   ** WS3 coordination: toon.js exports HALFTONE (uniforms), HALFTONE_PARS, HALFTONE_K,
   halftoneApply(lit, k, edge) if WS3 prefers to call it inside TOON_LIGHT themselves (then set
   noHalftone). Nothing in terrain/ was edited. **
3. Ink (post.js final pass): silhouette radius 3.4 px @1080 near, tapering to 0.38x between
   12 and 120 m (heavy near, thin far); high adds 1-texel crease taps (second difference of 1/z =
   normal change reconstructed from depth), creases only inside ~0.35-0.8 x inkNear. Ink fade
   90 -> 320 m. Low tier now has ink 1 (cross taps; was off).
4. Rim: (a) post screen-space rim: one depth tap along the screen direction AWAY from the sun
   (+ a top tap on high); a band (inkWidth+rimWidth) px inside silhouettes takes the biome rim
   colour (alpine magenta #ff3cc8, canyon cyan #22e6ff, chasm lime #c6ff2e, sunset pink
   #ff2e88), fade 45 -> 110 m. Rim class from scene alpha: the 'rim' hook writes alpha 0 for
   OPAQUE non-premultiplied rim materials (riders, course, props); terrain (noRim) writes 1 and
   gets rimTerrain (0 now). (b) material rim: hard band smoothstep(0.66,0.70) on 1-N.V in the rim
   colour, stronger on the anti-sun side, strength 0.5.
5. Grade/light: near-white sun (alpine #f6f8ff), exposure up (alpine 1.28) -> lit snow ~(234,
   229,252); saturation 1.24, contrast 1.12 pivot 0.42, highlight desat 0, split-tone shadows
   blue/violet, vignette 0.12. shadowSoftness 1.0.

## Budget (round 1, gate PASSED)
- gated high 76-86 / 200, medium 61-71 / 140. Post draws unchanged: high 8, medium 5, low 1.
- Extra cost is ALU/taps only: high final pass 8 + 4 + 2 depth taps, medium/low 4 + 1; halftone
  ~15 ALU per lit fragment; no new passes, targets or draws.

## Shared-file changes
- None (core/, backend.js, terrain/ untouched).

## Open issues / next
- Saturated paint in shade still goes brownish (H4 kicker deck, H2 crate faces): add a
  "value down, chroma up" shade for saturated albedos (keep shade/lit value ratio ~0.6).
- Chasm clamps / ice in shade read near-pure blue; check after the shadeMul/shadowAmt pull-back.
- Dots on very large near shade planes (H4 kicker deck) read as a fine screen; consider dot size
  growing a little with view distance inverse (bigger near) or a coverage gradient.
- Halftone fringe on the lit side only exists on curved forms; terrain cast shadows are hard.
- Long lavender "trench" stripes (fx/trench.js, WS10) and other unlit decals get no dots.
- Rim tap at screen edges clamps; transparent fx push alpha toward 1 (no rim behind them).
- Temporal: dots are screen-space (shower-door by design); check the T-* contact sheets.
- God rays: shafts pass would make high 9 post draws; leave rays to WS1's painted sky for now.
- Ink is still aliased 1-2 px at taper end; consider a soft 2-tap edge if critic flags it.

## Tried / rejected
- Hue weight 0.45 on saturated albedos: red jacket went purple; 0.3 keeps it red.
- Shade hues '#4a3cf0' / '#4a48f8' at 0.8-0.85: electric pure blue; now '#6a5cf4' / '#6a6cf4' 0.65-0.7.
- Material rim 0.9 at smoothstep(0.6,0.64): cyan rail turned magenta along its length.
