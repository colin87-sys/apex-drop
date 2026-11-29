# WS3-terrain notes (track surface, mid-ground shell, vista, water) - toy diorama round

## Direction
Stylised 3D toy diorama: flat matte palette blocks, soft toon lighting, coloured shadows
(lavender on snow, plum on rock, deep blue in shade), layered haze instead of texture.
No grain, no detail textures, no specular, no HDR sparkle. Structure from round 1 is kept:
ring-buffer streaming (track / shellNear / shellFar, one draw per layer), CSM shadows with
staggered updates, the aerial fog chunk, quality tiers + AutoScaler, budget instrumentation.

## Approach
- **Toon ramp, self-made** (`material.js` TOON_LIGHT, shared by terrain, vista and water).
  The MeshStandard lighting still runs (so CSM, the aerial chunk and the lights stay as they are),
  then the output is rebuilt:
  - sun ratio tK = lum(directDiffuse) / lum(diffuse * sunColor / pi), which covers N.L and the CSM shadow;
  - band = smoothstep(tBandE.x, tBandE.y, tK) picks between a *lit* palette colour and a
    *shadow* palette colour (not a darkened lit colour; this gives the coloured shadows);
  - lit = litAlb * (sun * 0.72 + irradiance) * form, shadow = shdAlb * sky hue (0.2) * lit level;
  - specular is zeroed, AO is applied softly (mix(1, ao, 0.55)), and tLevel is exported for overlays.
  - `makeToonStandard()` sets `userData.noRim` / `noToon` **before** registry registration, so
    the lighting module's rim hook is not chained onto terrain (setting it afterwards is too late).
- **Palette slots** `uTPal[48]`: 4 biomes x (ground, groomed, berm, rock, veg, ice) x (lit, shadow).
  Canyon rock uses `uTBands[8]`: 4 world-height bands (rust / ochre / cream / plum) of 7.5 m
  with a gentle wave. These are flat colours; `tTone` adds only +-3.5% per-vertex block variation.
- **Track**: per-pixel |u| masks. Groomed piste |u| < 16.5 (cream-lit, lavender shadow),
  berm 16.5-18.7, then the off-piste ground colour. Mask edges are wide enough that the vertex-
  interpolated classification never draws grid staircases.
- **Ice** (chasm): pale cyan Voronoi facets on side UVs, each facet with its own tone and a small
  normal tilt. AO is relaxed on ice so the walls stay light.
- **Snow vs rock** on the alpine and sunset flanks: classified from a 12 m smoothed slope normal,
  so rock appears as broad blocks, not as speckle.
- **Abyss**: flat violet layers scaled by tLevel. The painted cloud sea (`abyss.js`) uses two lookups
  with crisp edges.
- **Water**: flat deep and shallow bands, a crisp foam line, and streaks from the 128 px noise.

## What changed
- `material.js` rewritten. strataTexture is gone and the noise texture is 128 px (was 256).
  Snow corduroy, glints, tyre prints, pebbles, parallax ice and biplanar detail were removed.
- `vista.js` rewritten. There is no detail texture, no Bayer dither and no texture load. In a biome
  change the outgoing range sinks below the horizon and the incoming one rises (SINK 2200 m,
  smoothstep), so the cross-fade costs 2 draws only during the blend. The toon band is soft (0-0.32).
  There are 2-3 haze depth layers toward `apexSkyBase(dir)` (WS1 aerial), plus low-valley haze.
- `tools/envgen/terrain-vista.mjs` rewritten. Instead of the eroded heightfield, the vista is
  built from chunky forms: faceted n-gon peaks (log-sum-exp bevel), rounded domes and tiered
  superellipse mesas. They are smax-unioned and laid out in rings per biome, and each form is
  tagged with a depth layer (near / mid / far). The polar mesh is 352x64 (about 44.7k tris, was
  57k). Normals use a wide stencil (30-140 m) so toon band edges do not staircase. Generator
  output is vista.bin only.
- `public/assets/env/*/vista-detail.png` deleted: about 8 MB on disk and about 21 MB of GPU texture memory.
- `heights.js`: smoother flanks (fewer and larger octaves, ridged noise reduced). Far columns now
  dive to -700 m at 650-1100 m, under the vista silhouette.
- `water.js` and `abyss.js` restyled as above. abyss.js hides itself when the sim has rifts.

## PR #7 Rift support (feature-detected, sim untouched)
- `HeightModel.rift = typeof terrain.riftAt === 'function' && typeof terrain.voidDepth === 'function'`.
  - In rift mode, groundY comes from the sim, and inside the lip it is exact.
  - Outside the lip, the flank height is blended toward edgeY - voidDepth by void openness.
  - The legacy chasmDepth / gap forcing is off.
  - With the API absent, behaviour is the same as before (tests cover both).
- **Dense u-samples at the walls without changing topology**: `ChunkBuilder` keeps its fixed
  index template, and on rows where riftFloor > 0.5 it warps the column positions toward equal
  arc length of the height profile (0.2 m fine grid, lambda up to 0.72, density cap 30).
  - This applies per warp segment: track [-20,20], near [-60,-20] and [20,60], far [-60,60].
    Segments with no void are skipped, so rows outside rifts are bit-identical to before.
  - Neighbouring rows' heights are interpolated at this row's u for dh/ds and AO.
  - Result: at least 10 columns on each wall, and the near-shell error fell from 10.4 m to 3.9 m.
  - Still one draw per layer, no extra triangles.
- Only voidDepth / riftFloor / deckY are called per sample. riftAt() allocates an object, so it is
  used only for detection. The code is generic over Rift v1 (uc -5, 3.2 m smoothstep walls) and the
  current branch tip v2 (uc 0, sloped quadratic walls, softened rim).
- Verified in a throwaway worktree that merged origin/claude/project-thread-dy7a68 (removed afterwards).
  H3 and G-chasm-b showed a deep faceted ice canyon with crisp walls and violet depth haze.

## Budget (gated; budgets.json: high 200 calls / 1.5M tris, medium 140, low 100 / 350k)
BUDGET GATE PASSED (7 shots x 3 tiers). Gated calls: high 33-68/200, medium 28-63/140,
low 24-59/100. Triangles 284k-309k on every tier (low 309k/350k worst, G-canyon-b and H2).
Before this round on high: H1 306k, H2 321k, G-canyon-b 321k, so this round saves about 12k on every shot
(the vista dropped from about 57k to 44.7k, and the shell/track grids are unchanged). No passes were added, and about 21 MB of VRAM was freed.

## Open issues
- **Chasm walls go indigo in shadow / below the deck.** This is the WS1 aerial abyss tint
  (uAbyssColor below deck) plus the WS2 chasm grade (contrast / saturation), not the terrain palette.
  The ice shadow is already light ('#8aaced'). WS1 and WS2 should lighten the below-deck tint for
  the toy direction.
- **Ice arch** (riftAt().arch) is not drawn by terrain. It is a set piece and belongs to the course owner.
- **Distant photoreal crags** in H3 and G-chasm-b come from the sky-dome backdrop (WS1), not from the vista.
- The vista still shows faint seam bands at the layer boundaries in some backlit shots. A wider
  stencil or a per-form flat normal would fully facet them.
- The H4 camera sits inside the legacy kicker deck (shot staging, known; not terrain).
- Ink outlines and the global toon post pass depend on WS2. Terrain relies on its own band and does
  not draw outlines (no extra pass on medium / low).
- Rift column warp costs about 7-22 ms per shell chunk build, time-sliced at 1.5 ms per frame. On
  low tier this is worth checking on a real phone during fast flight over long rifts.
