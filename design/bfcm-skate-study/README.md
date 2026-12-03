# BFCM Skate study: art direction and swappable outfits

What we learned from taking apart `bfcm.shopify.com/skate`, and what Apex Drop's
outfit and theme system should copy from it.

**Short version:** their riders look great because the *system* is simple, not
because the models are detailed. Every rider is a small set of chunky, low-detail
parts skinned to one shared skeleton, drawn with **one material** whose colours
come from a **palette lookup**, with faces drawn as glowing **LED screens** on a
helmet. That is a look we can actually hit in Blender, unlike the photoreal
concept sheets.

## How this was captured

- REA (`rea-agents@6.10.1`, MIT) installed in an isolated scratch directory with
  `npm install --ignore-scripts`; `rea setup` was **not** run, so no agent or
  system config was touched. I read the README, the installer and the published
  package before running it: no install hooks, no telemetry or analytics
  endpoints in `dist/`. Two things to know: the README's popularity numbers
  (e.g. "400,000 stars") look inflated, and `rea setup` rewrites agent MCP
  config if you ever run it, so review its plan first.
- REA drove a headless Chromium over a loopback DevTools port:
  `list-browser-targets`, `capture-web-screenshot` and `analyze-web-bundle`
  (19 scripts captured, 17 parsed, ~1M AST nodes; bundler inferred as Vite;
  source maps are **not** public, they 404).
- Only what any visitor's browser downloads was inspected: the page, its JS
  chunks and the `.glb` files it loads. I read the glTF JSON headers of the 31
  part files and the wearables catalogue in the bundle, and rendered the parts
  in clay to study shapes.
- Their screenshots, clay renders and silhouettes are kept in the private
  project files (`bfcm-skate-study/`), **not in this public repo**, since they
  are Shopify's artwork. Only our own renders are committed here.

## 1. Art direction

| Aspect | What they do | Why it works |
|---|---|---|
| **Proportions** | Helmet head is about 30% of body height. Slim torso and limbs, chunky hands and shoes, oversized garments (hoodie cuffs, baggy cargo). Rest pose is an A-pose with clear gaps between arms, torso and legs. | Reads at tiny sizes. Every rider is recognisable from its outline alone. |
| **Heads** | All 8 heads share one base: rounded helmet, headphone ear cups, neck ring, a big visor. Each adds **one hero feature**: cat ears, mohawk spike, shark fin, horns, antennae, bear ears, cap brim. | One feature per head = instant identity in silhouette, and cheap to model. |
| **Faces** | No modelled faces. The visor is a glowing screen; eyes are drawn by a shader. 15 eye styles (dot, ring, line, sleepy, happy, sad, angry, shard, wink, cross, heart, star, hypno, bars, laugh), each head has a default style, colour, spacing and glow. Mood can change at runtime. | Lots of personality and emotion with no facial rig, no textures and no uncanny valley. |
| **Shapes** | Soft, rounded, slightly lumpy primitives. Detail is in a few big folds and pockets, not in small parts. | Survives toon shading and outlines; no noisy micro detail. |
| **Palette** | 104 named swatches. Saturated but slightly dusty: lavender/purple (`#ac7bdb`, `#c3b1dd`), electric blue (`#4f6be0`, `#3363d7`), orange (`#d74f19`), turquoise water, cream concrete (`#f1e9dc`) and near-black ink (`#07080c`). | A fixed swatch list keeps every random combo on-brand. |
| **Surface** | Mostly flat colour. Graphics (logos, chevrons, prints) come from **one shared atlas**; wear comes from one grayscale "scratch" mask. No per-garment textures at all. | Tiny downloads, consistent look, prints swap without new art. |
| **Lighting / render** | A global toon lighting pass (materials opt out with `noToon`), ink outlines from a per-object surface-ID buffer, banded and halftone glass, procedural hatching, scratches and chips, card-based hedges, painted clouds over an equirectangular sky. | Hand-drawn feel from cheap geometry. The style hides low poly counts. |

## 2. How the swappable components work

This is the part worth copying almost exactly.

### 2.1 One skeleton for everything

- Every wearable `.glb` (8 heads, 5 tops, 5 bottoms, 5 shoes, the board) is a
  **single skinned mesh bound to the same 36-joint armature** (`Armature_V1`):
  body joints, IK targets and board joints (`Deck`, `Front_Bend`, `Back_Axle`...).
- **All 168 animations live in one `clips.glb`** (704 KB) with no meshes:
  pushes, ollies, kickflips, grinds, grabs, landings, idles. Any part plays any
  clip because they share the skeleton.
- NPCs use a smaller 21-joint subset with their own 3 clips (idle, wave, talk).

### 2.2 Merge to one mesh, one material, one draw call

- Each part file has exactly one material, named `Wearables`, with **no
  textures and no baked colour**.
- At runtime the chosen parts are merged into one skinned geometry
  (`mergeWearables`; it refuses pieces whose vertex attributes differ).
  A full rider is **one draw call**.
- Part budgets: 1,400 to 4,000 triangles, 25 to 130 KB each, compressed with
  `EXT_meshopt_compression`.

### 2.3 Colour by palette lookup, not by material

- The mesh carries extra vertex attributes: `COLOR_1`, three UV sets and, on
  printed garments, `_PRINT_1` / `_PRINT_2`. One UV set points each face at a
  **cell in a 16x16 colour grid**.
- Each garment declares named **parts** (`Primary`, `Secondary`, `Tertiary`,
  `Detail 1..n`, `Robot grey`) and which grid cells belong to each part. A cell
  can carry a **shade step** (0 = base, +1, +3, -1) so one picked colour gives a
  light/dark ramp automatically.
- A **colourway** is just data: `{ p1: "c23", p2: "c36", ... }`, mapping parts
  to palette swatches (or a hex). The runtime builds the cell to RGB table and
  the mesh is recoloured with **no new geometry, texture or material**.
- Result: 15 garment meshes give **52 colourways** (19 tops, 17 bottoms, 16
  shoes). With 8 heads and 8 board decks that is about **330,000 outfits from
  24 meshes**.

### 2.4 Decals and wear from shared atlases

- A second UV set maps into one shared `Logos_and_Patterns` atlas (KTX2 with a
  WebP fallback) for chest prints and deck graphics; a third samples a tiling
  scratch mask that darkens edges and adds grunge.
- The **board is one mesh** with named islands (deck, front wheels, back
  wheels). Each of the 8 decks is a row of 8 colours plus scale/offset numbers
  into the atlas.

### 2.5 Catalogue, networking and unlocks

- The catalogue is plain JSON in the bundle: slot, mesh file, parts and
  colourways. Each colourway has a small integer **wire id**, so a whole outfit
  syncs over the network as five numbers (`head, top, bottom, feet, board`).
  Unknown ids fall back to item 0, so old clients never break.
- "Random" picks one non-locked item per slot. Some items are locked behind
  quests ("Find the BFCM letters", "Beat the time trial").
- Per-mesh metadata rides in glTF `extras`: the garment's colour cells, print
  and ink settings, and for heads the face-screen geometry (an ellipsoid or
  sphere shell around joint 10, the screen box and band, eye count).

## 3. How our current approach compares

![Our current rider sets as black silhouettes](ours-silhouettes.png)

*Our 8 first rider sets, black silhouettes, front view.*

| | BFCM Skate | Apex Drop today |
|---|---|---|
| Body | Skinned to one shared skeleton | Rigid, unskinned meshes stacked at fixed seam heights (head mounted at Y 1.44) |
| Animation | 168 shared clips, knees and elbows bend | When the `.glb` outfit is loaded the rider is a **static statue**; the procedural body is hidden |
| Materials | 1 per part, 1 draw call per rider | 3 to 7 named materials per part, up to 7 draw calls per rider after merging |
| Colour | Palette cells + shade steps, data-only colourways | Material colours, pooled per colourway |
| Detail | Big shapes; graphics from one atlas | Modelled small detail (zip teeth, tape, plates) that the critic keeps asking for more of |
| Faces | Screen face with 15 expressions | Modelled faces and visors, no expression |
| Silhouette | Big helmet head, slim body, A-pose gaps | Boxy torso as wide as the shoulders, arms glued to sides, head partly sunk into the collar: sets differ mainly in colour, not outline |
| Target | Stylised toy-robot skater | Photoreal concept sheets, which the critic loops cannot converge on |

Note: the existing `handoff.md` says an earlier REA pass found "7 standardized
material names" on the BFCM site. That is not what the site does; it uses one
material and the palette lookup described above.

## 4. Recommendations for our outfits and themes

1. **Change the target, not the polish.** Retire the photoreal sheets as the bar
   for riders. Adopt a "toy-robot extreme-sports rider" style: helmet head about
   30% of height, slim body, chunky gloves and boots, oversized outerwear.
   Re-score the critic on a new rubric (below) instead of photoreal likeness.
2. **One base, one hero feature per head.** Build one helmet base (shell, ear
   cups, neck ring, visor) and give each theme a single big readable feature:
   Shark = dorsal fin, Yeti = horns + fur crest, Viking = horns, Samurai =
   kabuto crest, Cat = ears, Crown = flame crown, TV = antennae + box. Drop the
   small add-ons.
3. **Screen faces for character.** Replace modelled faces with a glowing visor
   and shader-drawn eyes. Tie expressions to gameplay: happy on landed tricks,
   angry when shoved, cross-eyes on a wipeout, heart when drafting a friend.
   This is where "more character" comes from, for almost no modelling cost.
4. **One shared rig.** Make one Blender master armature for the rider (body plus
   vehicle joints for board, skis, bike and wingsuit). Skin every head, top,
   bottom and boot to it (weight-transfer from a body proxy). This fixes the
   static-statue problem and lets every outfit reuse every animation.
5. **One material, palette lookup.** Replace the 7 `mat_*` slots with one
   `Wearables` material and a palette grid. In Blender, assign faces to named
   parts (`primary`, `secondary`, `trim`, `detail_1..n`, `visor`) and bake
   those to the grid UV. Colourways become JSON. Target: one draw call per
   rider, new colourways with zero art work.
6. **Graphics from an atlas, not geometry.** Chest logos, chevrons, deck and ski
   top-sheets, bike frame decals: one shared atlas plus a scratch mask. Delete
   modelled tape, zip teeth and plates.
7. **Silhouette-first critic rubric.** Every set must be identifiable as a
   black silhouette at 64 px tall, from front and 3/4. Score: silhouette
   distinctness, head-to-body ratio, gaps between limbs, colour blocking (3 big
   areas, not 10 small ones), then polish.
8. **Budgets:** 1.5k to 4k triangles and under 130 KB per part, meshopt
   compressed; whole rider under 15k triangles, 1 draw call.
9. **Same system for vehicles.** One mesh per vehicle type with named islands;
   themes are colour rows plus atlas graphics, like their 8 decks on one board.
10. **Render style.** A toon lighting ramp plus ink outlines would make simple
    shapes read as intentional. This fits the toon/outline work already planned
    in the visual overhaul, but riders should not wait for it.

### Suggested order

1. Lock the style: one helmet base with 3 hero features, one hoodie, one pant,
   one boot, all skinned to a new shared rig, rendered with a screen face. Gate
   with the silhouette rubric.
2. Swap the 7-material pipeline for the palette grid and port 2 existing themes
   (Shark, Yeti) as colourways plus hero features.
3. Add the shared clip library, then roll the remaining 8 themes.
4. Vehicles: board first (islands plus deck graphics), then skis, bike and
   wingsuit.
