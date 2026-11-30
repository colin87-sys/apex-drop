# Low tier triangle budget (iPhone 15-class floor)

## Problem
With the harness counting every shadow cascade in the measured frame (tools/visual/lib/harness.mjs),
low failed the 350k triangle cap on 14 of 16 shots (349k-399k gated). On low H2-canyon the local
rider alone was ~76k main + ~75k shadow, the near shell ring ~78k and the far shell ~41k.

## Changes (low only; high and medium are unchanged: same counts, pixel diffs are fx noise only)
- `core/quality.js`: two tier knobs, `riderShadowProxy` (low true) and `shellNearDs` (low 4, else 2).
- `riders/shadowProxy.js` (new), wired in `backend.js` (adoptRider + every render):
  each casting mesh of the local rider stops casting and gets a shadow-only child
  (SHADOW_ONLY_LAYER, identity transform, so it follows the rig's slots and squash and hides with
  its source). Its geometry is the source clustered on a 7 cm world grid (vertex clustering: one
  vertex per occupied cell, triangles that span three cells, deduplicated, drawn double-sided).
  Low's single cascade has ~12 cm texels, so the cast silhouette is unchanged.
  Rider shadow pass: ~75k -> ~6k triangles, same draw count. Meshes the rig swaps in later
  (async outfit / vehicle loads) are picked up next frame; dropped ones are released; turning the
  knob off (auto-scaler back above low) restores every source mesh's castShadow.
  src/render/rider.js is not touched.
- `terrain/index.js`: the near shell ring builds 4 m rows on low (2 m elsewhere): 78k -> 39k
  triangles. The track ring keeps 1 m rows and the Rift column warp (columns are unchanged).
  If the auto-scaler changes tier at runtime the near shell ring is rebuilt at the new spacing
  (streams back nearest-first; the far shell covers it meanwhile).

## Result (gated triangles, low)
max 399k -> 290k (G-canyon-a); every low shot 259k-290k. Calls unchanged (max 52/100).

## Trade-off on low
- Near shell walls are sampled every 4 m along s: slightly softer shading on the canyon walls
  right beside the track (H2-canyon left wall); no cracks seen against the track skirts.
- Rider shadow: thin parts below ~7 cm (bike spokes, cables) may drop out of the cast shadow;
  at low's shadow resolution they did not resolve before either. H1, H2, G-alpine-a and
  G-chasm-a still show the grounded rider shadow.

## Tests
tests/low-tier.test.mjs: tier knobs, clustering reduction/extent, proxy swap/restore, 4 m shell rows.
