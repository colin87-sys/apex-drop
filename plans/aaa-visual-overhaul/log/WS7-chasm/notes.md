# WS7-chasm notes (ice chasm scenery kit)

## Files
- `src/render/next/biomes/chasm.js` kit entry (createKit): pools, streaming, tier knobs.
- `src/render/next/biomes/chasm/geo.js` all prop geometry in code (Facets builder: flat-shaded
  tri soup with colour, atlas uv, `aKit` = [decal selector, self-glow]).
- `src/render/next/biomes/chasm/material.js` ONE MeshStandard (course atlas map + alphaTest +
  vertex colour) on the shared toon/halftone/rim/form hooks + `chasmKit` hook.
- `src/render/next/biomes/chasm/place.js` deterministic placement per 60 m chunk.
- `tests/ws7-chasm.test.mjs` corridor clearance, determinism, geometry sanity, per-tier draws.

## Approach
- Instance params ride in `instanceColor` (SBandPool's colour slot), NOT a tint:
  x = decal selector (panel geometry carries all tag variants; non-matching decal tris collapse
  in the vertex shader -> one draw for all panel variants), y = glow gain, z = palette
  (1 = violet abyss remap of the ice colours + a lit core).
- `uKitKeep`: after the global toon shade recolour, saturated ice gets 75% of its own hue back
  (shade on ice = deep electric blue / violet, not lavender). Hook inserted at aomap_fragment
  (after the toon END block). Emissive = albedo x per-vertex glow (pale bevels, fracture lines,
  neon tags keep hue in shade).
- Cliff detection: `findCliff` scans the visual height field (ctx.ground.heightAt) across the
  flank for the steepest rise, so it follows WS3's walls (and would follow a PR #7 Rift wall).
- In the sky-chasm gaps WS3 drops the whole flank 42 m with the track, so the plateau is BELOW
  the flight line. Panels there stand up to deck + 20..30 (upper ledge +9..18 more), so walls
  tower over the wingsuit corridor like the target.
- Props (tier draws): panel L0/L1, cluster L0/L1 (L0 casts), shard (leaning blades on the edge +
  upright spires in the cloud sea), rock, abyss (cluster L1 geometry, violet), arch.
  high 8 main + 3 shadow, medium 8 + 2, low 5 + 0 (LOD0s and rocks off; a LOD that is "off"
  sets until = -behind so its behind band is empty too).
- Streaming: chunks [s-120, s+1150] in chasm weight > 0.3, sliceJob one chunk per step (~1.7 ms);
  `update(game, 0)` (shot staging) builds in range synchronously. Prune behind s-180.
- Corridor: every prop keeps |u| - radius >= 20.5 (tested); gap abyss crystals under the
  corridor stay < deck - 15; the arch is overhead (underside >= deck + 28 over |u| <= 16.5,
  placed ~65 m before each gap's far end at deck + 34).

## Round 1 (this round)
- Built the whole kit from nothing: ice wall panels (17 m modules on the cliff face, flat centre
  facet + angled wings = V grooves, painted value ramp ice -> deep blue -> violet -> indigo,
  wavy snow cornice with drooping lip, 12-icicle fringe, pale glowing fracture strips, tag
  variants: lime crown + pink splat + cream chevrons / sprayed pink X (geometry strokes over an
  ink outline, drips) + lime splat / cream chevrons (L/R mirrored to point downhill) + pink crown
  / wildstyle + star sticker + pink splat / plain), stepped upper ledges, crystal clusters
  (hero + 5 satellites + snow mound; far LOD 3 crystals), leaning shards, cloud-sea spires,
  floating rocks, violet abyss crystals, ice arch.
- Budget (gated, worst of the 4 chasm shots): high 78/200 calls 510k tris; medium 67/140 439k;
  low 46/100 286k/350k. Kit cost ~ +11 calls/+100k (high), +10/+70k (medium), +5/+30k (low).

## Tried / learned
- vColor is a vec4 in three 0.187 (color_vertex): the replacement must write vec4.
- First pass put the walls at the plateau top in the gaps: the camera was above them (flat
  canyon from above). Raising panels in gaps fixed the framing.
- Too many floating rocks read as floating gems/spam; cut to ~1 per 100 m beside the corridor.
- First violet remap was magenta-pink; now g*0.55+b*0.25 for red (violet).

## Next (ideas, not judged yet)
- Arch reads thin at 90 m: make it chunkier (thicker blocks, vertical legs down into the walls
  like the target's gateway), lighter lavender-blue.
- Left wall in H3 is lit and still reads light cyan at its top rows; target walls are deep
  blue with halftone even lit. Consider a cooler/deeper top or less form highlight on panels.
- Foreground crystals in the H3 corners are WS4's course crystals (not ours); our clusters are
  on shelves/tops. Maybe big hero clusters at the gap entry, outside |u| 20.5.
- Dark rock ledges with moss + magenta flower clumps (PLAN WS7 list), feather flags.
- Ink: snow cornices from below have weak ink; check post crease thresholds vs facet angles.
- Fake ring light spill (lime tint) on nearby ice (vertex tint by distance to ring) - PLAN.
