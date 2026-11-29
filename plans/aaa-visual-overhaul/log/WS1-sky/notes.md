# WS1-sky notes (sky and atmosphere) - toy-world direction

## Direction
Restyled from photoreal to the stylised toy diorama (Toy world prompt pack style block): clean
gradient sky, painted flat-shaded clouds, soft round sun with a flat halo, far ranges as 2-3 flat
layered silhouettes, distance fading into palette haze in clear steps. No noise, no grain, no
texture detail anywhere in the sky. Palette: ink #07080c, cream #f1e9dc, lavender #c3b1dd,
sky #4f6be0..#9fb4ee, deep blue #3363d7, orange #d74f19, violet #ac7bdb. Shadows coloured.

## Kept (plumbing unchanged)
- One-draw dome (`sky/dome.js`), shared `apexSkyBase` gradient (also the fog colour), the
  aerial-perspective chunk (`sky/aerial.js`), per-biome blend in `sky/index.js`, PMREM env per
  biome change, display-referred colours inverted through WS2's registered display curve
  (`sky/tonemap.js` + `setDisplayCurve`), baked far-range strip sampled in the dome (`sky/pano.js`),
  instanced world-anchored cards, mist sheets. Sun directions unchanged (shadows/framing).

## What changed (this round)
- `sky/dome.js` rewritten. Everything is an analytic signed distance; no texture taps except
  the far-range strip (the old fBm cirrus/cumulus, 7-step cloud-sea slab, limb darkening and dither
  are gone).
  - Painted clouds: two bands (A far/low/small, B nearer/bigger) of cells around the sky; each
    cell may hold one cloud = smooth union of 5 round puffs with a flat base. Only the cell and its
    nearer neighbour are evaluated (cloud half width <= cell). AA edge from fwidth (cloudSoft px).
    Toon shading from a blend of the puff sphere normal and a whole-cloud dome normal (0.78), so
    one clean terminator crosses the cloud instead of a stripe per puff. Light is "painted": it
    always keeps a front component (cloudFront) so a backlit cloud still shows a lit side;
    cloudTopBias lifts the tops (alpine) or under-lights (sunset, negative). Rim tone on the
    sun-facing edge (cloudRim), band haze toward the horizon colour.
  - Cloud sea / valley haze: 3 rows at fixed distances (seaFar/Mid/Near) and a depth below the
    camera; each row is a chain of round puffs (seaPuffy 0 = flat haze bands) with the body
    below filled (shade -> gap colour). Rows sort against the far-range layers by distance.
  - Sun: flat disc (sunDisc 18 radiance, no limb), flat soft halo out to sunHaloSize radii mixed
    toward sunGlow. Image-plane distance kept (round at any FOV).
  - SKY_LQ (medium/low): band A and the far sea row skipped. SKY_ENV: no clouds/sea/disc.
- `sky/cards.js`: painted puff cards (same 5-puff union, AA silhouette, toon lit top / cool
  underside, soft fade at the base so the sea has no hard flat bottoms). Fixed: the per-card seed
  was an interpolated varying fed to a sin hash, which made puff layout vary per pixel (stipple);
  now an integer snapped in the fragment shader.
- `sky/mist.js`: one low-frequency octave -> big soft flat banks instead of wisps; less in-scatter.
- `sky/pano.js`: haze grows with sqrt(distance) (panoHaze is now per sqrt(km)), so the three
  layers land on even haze steps (~55 / 70 / 85 %) instead of near-clear / gone.
- `tools/envgen/skypano.py` rewritten (seconds per biome instead of ~25 s): no raycast, no rock
  albedo, no shadows/AO. Per biome 3 layers at one distance each (alpine ~7.5/16/34 km). Peaks:
  rounded cones drawn tallest first (lower ones in front), lit / shadow face split by a slanted
  ridge line from the summit (side from the biome sun azimuth), scalloped cream/lavender snow cap
  over a periwinkle base, faces flatten into a rolling base fill near the foot. Canyon: flat-topped
  mesas with an optional lower tier, 3.4 bands (near), 2.2 (mid), one tone (far), pale cap, plum
  shadow wall on the side away from the sun. Sunset ranges stay low toward the sun (H4).
  Distance map is one constant per layer. Same strip layout (2560x256, az -105..105, el -10..12).
- `sky/params.js`: new schema (cloudA*/cloudB* bands, cloudLit/Shade/Rim, cloudTopBias/Front/
  Toon/Soft, seaFar/Mid/Near/Puff/Puffy/Rim, sunHalo/HaloSize); removed cirrus/cumulus/corona-
  tight/underLight/seaThick/seaRelief. All four biomes retuned to the palette:
  - alpine: #3a5ad4 zenith -> #a2b6ee horizon, a few small cream puffs with lavender undersides,
    flat lavender-blue valley haze bands; canyon: #3363d7 -> #a4b6ee, cloudless, dusty below;
    chasm: periwinkle -> pink/peach horizon, pink-lit cumulus bank + puff sea, violet abyss
    #7a52c0; sunset: violet #5a4cc0 top -> #b67ad0 -> orange #ee8c66 / gold #f8b048 at the sun,
    broken flat clouds lit salmon/peach underneath and on the sun edge, violet bodies.
  - Fog: inscatter 0.15-0.45 (was 0.4-1.0) so distance is haze, not glare; per-channel extinction
    flattened (0.85/0.95/1.1) so the haze keeps the palette hue; corona glows ~off.

## Budget (this round, gated, all within budgets.json)
sky = 1-2 main draws (dome + cards in chasm or mist in alpine/sunset), 0 shadow, 2.2-3.6k tris
(unchanged geometry; low tier adds nothing). Gate passed high 33-64, medium 28-59, low 24-55;
low tris 296-321k / 350k (legacy meshes). Dome per-pixel cost went down (no fBm taps, no slab
march): ~10-30 length() evaluations in cloud/sea bands, early-outs by elevation elsewhere.

## Open issues / next
- WS2's post still adds a strong starburst + bloom around the sun (H3): HDR look the style block
  avoids. The disc keeps radiance 18 only so WS2's "is the sun visible" tap (luma 4..16) works;
  WS2 can drop the starburst and the disc stays a flat cream disc with my flat halo.
- WS3's vista (1-6 km) is still photoreal and covers most of my far layers in the hero shots;
  re-tune pano heights/haze once it is restyled (my layers must stay hazier than its far edge).
- Fog is continuous: "clear depth layers" come from the pano layers, sea rows and mist banks.
  A soft stepped fog amount was not tried (would contour continuous terrain).
- Card cloud sea can read as a wall of pale shapes very close to the camera (H3 edges): maybe a
  stronger near fade or smaller near cards.
- Ink outlines: none on sky elements (outlines belong to WS2's pass, and a far-haze layer with an
  ink line would fight the depth fade). Revisit when the key art lands.
- Clouds never move except via biome blend (no wind drift): fine for key art; add a slow
  azimuth drift (uTime) if it reads static in motion.
- Sun directions and hero framing unchanged; if the key art moves the sun, re-run skypano.py
  (lit sides follow sun_az in the biome classes - keep in sync with params.js).
